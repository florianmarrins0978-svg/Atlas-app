import { blancMalEclaire } from "./page-photographiee";
import { normaliserEnMots } from "./recherche-client";
import { etiqueter, seuilOtsu, type ImageRvba } from "./redresser-ticket";
import {
  bornerFond,
  bornerTete,
  bornerTexte,
  HAUTEUR_PAGE,
  LARGEUR_PAGE,
  OPACITE_FOND_DU_JOUR,
  TEXTE_TAILLE_MAX,
  TEXTE_TAILLE_MIN,
  TEXTES_AU_PLUS,
  type Mesure,
  type PlaceDuTexte,
  type PlacesDuPapier,
  type StyleDuTexte,
} from "./places-du-papier";

/**
 * LE LOGO D'UN DEVIS PHOTOGRAPHIÉ : le découper, et le poser où la photo le
 * montre. Sa plainte du 16 décembre 2026 (*« la photo n'a pas pris le logo, sa
 * place, le fond »*), sa planche validée le même soir
 * (`appli/soignee/photo-reprend-le-logo.html`).
 *
 * **Le modèle désigne l'endroit, la découpe trouve l'encre.** Le cadre que
 * l'IA rend est approximatif (il recouvre le vrai logo à 45 % en moyenne avec
 * gpt-4o) ; la découpe part de là, cherche ce qui s'écarte du papier, et
 * grandit tant que le logo touche son bord. Sur le banc, 11 logos sur 11 sont
 * sortis entiers, quel que soit le modèle (`docs/essais-photo-reprend-le-logo.md`,
 * étape 4). C'est la règle de `appli/scripts/photo-reprend-le-logo/decouper.py`,
 * reprise pas à pas : le banc l'a éprouvée, une variante ne le serait pas.
 *
 * **L'encre est ce qui s'écarte du PAPIER autour, pas ce qui est sombre** : un
 * logo jaune sur blanc, ou blanc sur une page rose, compte.
 *
 * **Rien ne remplace son logo sans son geste** : ce qui sort d'ici se MONTRE,
 * à côté de « Prendre ce logo » et « Garder le mien ». Un échec se voit et se
 * refuse d'un doigt.
 *
 * Règle pure, sur des pixels ; `test-logo-de-la-photo.ts` l'éprouve sur des
 * pages fabriquées.
 */

/** Un cadre sur la page : gauche, haut, droite, bas, en fractions de sa largeur et de sa hauteur. */
export type CadreDeLaPage = [number, number, number, number];

/**
 * Le fond de page qu'une photo montre : son cadre quand il porte le dessin du
 * logo, « aucun » quand la page n'en a pas, `null` quand on ne sait pas ou
 * qu'il porte un autre dessin (rien ne le découpe).
 */
export type FondDeLaPhoto = CadreDeLaPage | "aucun" | null;

/** Moins d'un demi-centième de page de côté : ce n'est pas un cadre, c'est un point. */
const COTE_MIN = 0.005;

/**
 * Un cadre relu, ou `null`. Une valeur qui déborde à peine de la page
 * (« 1003 millièmes ») y est ramenée ; un cadre retourné, vide ou qui n'est
 * pas fait de quatre nombres ne se relit pas. La même lecture pour la réponse
 * de l'IA et pour ce que l'écran renvoie au serveur.
 */
export function cadreDeLaPage(brut: unknown): CadreDeLaPage | null {
  if (!Array.isArray(brut) || brut.length !== 4) return null;
  if (!brut.every((v) => typeof v === "number" && Number.isFinite(v) && v >= -0.05 && v <= 1.05)) return null;
  const [g, h, d, b] = (brut as number[]).map((v) => Math.min(1, Math.max(0, v)));
  return d - g >= COTE_MIN && b - h >= COTE_MIN ? [g!, h!, d!, b!] : null;
}

/** Ce que la lecture ou la base rend, relu comme un objet : un tableau ou un nombre n'en est pas un. */
export const objet = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Un cadre que le modèle rend en millièmes de la page, relu comme `cadreDeLaPage`. */
export function cadreEnMilliemes(brut: unknown): CadreDeLaPage | null {
  return Array.isArray(brut) ? cadreDeLaPage(brut.map((n) => (typeof n === "number" ? n / 1000 : n))) : null;
}

/** Le logo découpé : son image (le papier transparent), et son cadre sur la page. */
export type LogoDecoupe = { image: ImageRvba; cadre: CadreDeLaPage };

/** Sous ce seuil, l'écart au papier est du grain de photo, pas de l'encre. */
const SEUIL_ENCRE = 60;
/** Deux morceaux d'un même logo sont à moins de ce rayon (2,4 % de la largeur de page). */
const RAYON_RELATIF = 0.024;
/** Quand le logo touche le bord de la zone, elle grandit de 15 % de la page de ce côté. */
const CROISSANCE = 0.15;
/**
 * Au delà de 12 % de la page, ou plus de huit fois plus long que large, ce
 * n'est pas un logo. L'allongement se mesure sur sa VRAIE forme, en pixels de
 * la page (qui garde les proportions du papier) : en fractions de page, un A4
 * l'étire de √2, et un nom écrit en lettres, six fois et demie plus long que
 * haut, passait pour une ligne de date. Le banc ne l'a pas vu, ses onze logos
 * ne dépassant pas 1,8 (`test-logo-de-la-photo.ts`, « un logo large »).
 */
const AIRE_MAX = 0.12;
const ALLONGEMENT_MAX = 8;

type Zone = { x0: number; y0: number; x1: number; y1: number };
type Groupe = Zone & { papier: [number, number, number] };

/** La médiane, comme la calcule le banc : les deux du milieu moyennés quand le compte est pair. */
function mediane(valeurs: number[]): number {
  const t = [...valeurs].sort((a, b) => a - b);
  const m = t.length >> 1;
  return t.length % 2 ? t[m]! : (t[m - 1]! + t[m]!) / 2;
}

/** Le masque épaissi d'un carré de `taille` pixels (impair), centré : ce qui rapproche les morceaux. */
function epaissir(masque: Uint8Array, w: number, h: number, taille: number): Uint8Array {
  const r = taille >> 1;
  const lignes = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let compte = 0;
    const base = y * w;
    for (let x = 0; x < Math.min(w, r); x++) compte += masque[base + x]!;
    for (let x = 0; x < w; x++) {
      if (x + r < w) compte += masque[base + x + r]!;
      if (x - r - 1 >= 0) compte -= masque[base + x - r - 1]!;
      lignes[base + x] = compte > 0 ? 1 : 0;
    }
  }
  const sortie = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) {
    let compte = 0;
    for (let y = 0; y < Math.min(h, r); y++) compte += lignes[y * w + x]!;
    for (let y = 0; y < h; y++) {
      if (y + r < h) compte += lignes[(y + r) * w + x]!;
      if (y - r - 1 >= 0) compte -= lignes[(y - r - 1) * w + x]!;
      sortie[y * w + x] = compte > 0 ? 1 : 0;
    }
  }
  return sortie;
}

/**
 * Le logo dans une zone de la page : l'encre qui s'écarte du papier du bord de
 * la zone, rassemblée en taches ; la tache qui a le plus d'encre dans le cadre
 * de l'IA, puis ses voisines, de proche en proche.
 */
function groupe(page: ImageRvba, z: Zone, cadre: Zone, rayon: number): Groupe | null {
  const zw = z.x1 - z.x0;
  const zh = z.y1 - z.y0;
  if (zw < 8 || zh < 8) return null;
  const { data, largeur: W } = page;
  const px = (x: number, y: number, k: number) => data[((z.y0 + y) * W + z.x0 + x) * 4 + k]!;

  // Le papier : le bord de la zone (ses quatre côtés, les coins comptés deux fois).
  const bord: [number[], number[], number[]] = [[], [], []];
  const prendre = (x: number, y: number) => {
    for (let k = 0; k < 3; k++) bord[k]!.push(px(x, y, k));
  };
  for (let x = 0; x < zw; x++) prendre(x, 0);
  for (let x = 0; x < zw; x++) prendre(x, zh - 1);
  for (let y = 0; y < zh; y++) prendre(0, y);
  for (let y = 0; y < zh; y++) prendre(zw - 1, y);
  const papier: [number, number, number] = [mediane(bord[0]), mediane(bord[1]), mediane(bord[2])];

  const n = zw * zh;
  const ecart = new Float32Array(n);
  const borne = new Float32Array(n);
  for (let y = 0; y < zh; y++) {
    for (let x = 0; x < zw; x++) {
      const i = y * zw + x;
      const r = px(x, y, 0) - papier[0];
      const g = px(x, y, 1) - papier[1];
      const b = px(x, y, 2) - papier[2];
      ecart[i] = Math.sqrt(r * r + g * g + b * b);
      borne[i] = Math.min(255, ecart[i]!);
    }
  }
  // Le seuil se cale sur la zone : une ombre de main y fait un « gris » entre
  // le papier et l'encre, et le séparer de l'encre demande de le voir.
  const seuil = Math.max(SEUIL_ENCRE, seuilOtsu(borne));
  const encre = new Uint8Array(n);
  for (let i = 0; i < n; i++) encre[i] = ecart[i]! > seuil ? 1 : 0;
  const epais = epaissir(encre, zw, zh, rayon);

  // Les taches se numérotent sur une image réduite (400 pixels au plus) : c'est
  // la mémoire et le temps d'un téléphone.
  const pas = Math.max(1, Math.trunc(Math.max(zw, zh) / 400));
  const pw = Math.ceil(zw / pas);
  const ph = Math.ceil(zh / pas);
  const reduit = new Uint8Array(pw * ph);
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) reduit[y * pw + x] = epais[y * pas * zw + x * pas]!;
  const { etiquettes: reduites, n: taches } = etiqueter(reduit, pw, ph);
  if (taches === 0) return null;
  const tache = (x: number, y: number) => (epais[y * zw + x] ? reduites[Math.trunc(y / pas) * pw + Math.trunc(x / pas)]! : 0);

  const dedans = {
    x0: Math.max(0, cadre.x0 - z.x0),
    y0: Math.max(0, cadre.y0 - z.y0),
    x1: Math.max(0, cadre.x1 - z.x0),
    y1: Math.max(0, cadre.y1 - z.y0),
  };
  const dansLeCadre = new Float64Array(taches + 1);
  const total = new Float64Array(taches + 1);
  const cadres = new Map<number, [number, number, number, number]>();
  for (let y = 0; y < zh; y++) {
    for (let x = 0; x < zw; x++) {
      if (!encre[y * zw + x]) continue;
      const t = tache(x, y);
      if (!t) continue;
      total[t]!++;
      if (x >= dedans.x0 && x < dedans.x1 && y >= dedans.y0 && y < dedans.y1) dansLeCadre[t]!++;
      const c = cadres.get(t);
      if (!c) cadres.set(t, [x, y, x + 1, y + 1]);
      else {
        if (x < c[0]) c[0] = x;
        if (y < c[1]) c[1] = y;
        if (x + 1 > c[2]) c[2] = x + 1;
        if (y + 1 > c[3]) c[3] = y + 1;
      }
    }
  }
  // La tache qui a le plus d'encre dans le cadre ; à égalité, le plus d'encre
  // en tout ; à égalité encore, la dernière (l'ordre du banc).
  let k = 0;
  for (let t = 1; t <= taches; t++) {
    if (dansLeCadre[t]! > dansLeCadre[k]! || (dansLeCadre[t] === dansLeCadre[k] && total[t]! >= total[k]!)) k = t;
  }
  if (!total[k]) return null;

  // Un logo en plusieurs morceaux (un fleuron posé au dessus de la couronne) :
  // un morceau dont le CADRE touche celui du logo à moins d'un demi-rayon le
  // rejoint, de proche en proche. L'adresse, la date, le titre restent plus loin.
  const bx = [...cadres.get(k)!] as [number, number, number, number];
  const pris = new Set([k]);
  const ecartAuLogo = (c: [number, number, number, number]) => Math.max(0, c[0] - bx[2], bx[0] - c[2], c[1] - bx[3], bx[1] - c[3]);
  const ordre = [...cadres.keys()].sort((a, b) => a - b);
  for (let ajoute = true; ajoute; ) {
    ajoute = false;
    for (const t of ordre) {
      const c = cadres.get(t)!;
      if (pris.has(t) || ecartAuLogo(c) > rayon >> 1) continue;
      pris.add(t);
      ajoute = true;
      bx[0] = Math.min(bx[0], c[0]);
      bx[1] = Math.min(bx[1], c[1]);
      bx[2] = Math.max(bx[2], c[2]);
      bx[3] = Math.max(bx[3], c[3]);
    }
  }
  return { x0: bx[0] + z.x0, y0: bx[1] + z.y0, x1: bx[2] + z.x0, y1: bx[3] + z.y0, papier };
}

/**
 * Le logo découpé de la page autour du `cadre` que l'IA a lu, ou `null` :
 * aucune encre là, ou ce qui en sort ne ressemble à aucun logo (un quart de
 * page, une ligne de date).
 *
 * La page est DÉJÀ droite (`pageRedressee`, ou la première page d'un PDF) :
 * tout y est papier, et la feuille ne se cherche pas une seconde fois, où une
 * ombre passerait pour le bord du papier.
 */
export function decouperLeLogo(page: ImageRvba, cadre: CadreDeLaPage): LogoDecoupe | null {
  const { largeur: W, hauteur: H, data } = page;
  const lu = {
    x0: Math.trunc(cadre[0] * W),
    y0: Math.trunc(cadre[1] * H),
    x1: Math.trunc(cadre[2] * W),
    y1: Math.trunc(cadre[3] * H),
  };
  const w = lu.x1 - lu.x0;
  const h = lu.y1 - lu.y0;
  const zone: Zone = {
    x0: Math.max(0, Math.trunc(lu.x0 - w * 0.5)),
    y0: Math.max(0, Math.trunc(lu.y0 - h * 0.5)),
    x1: Math.min(W, Math.trunc(lu.x1 + w * 0.5)),
    y1: Math.min(H, Math.trunc(lu.y1 + h * 0.5)),
  };
  const rayon = Math.max(3, Math.trunc(RAYON_RELATIF * W)) | 1;
  const px = Math.trunc(CROISSANCE * W);
  const py = Math.trunc(CROISSANCE * H);

  // Tant que le logo touche le bord de sa zone, la zone grandit de ce côté :
  // le cadre de l'IA peut n'en serrer que la moitié.
  let g: Groupe | null = null;
  for (let tour = 0; tour < 6; tour++) {
    g = groupe(page, zone, lu, rayon);
    if (!g) return null;
    let bouge = false;
    if (g.x0 <= zone.x0 + rayon && zone.x0 > 0) {
      zone.x0 = Math.max(0, zone.x0 - px);
      bouge = true;
    }
    if (g.y0 <= zone.y0 + rayon && zone.y0 > 0) {
      zone.y0 = Math.max(0, zone.y0 - py);
      bouge = true;
    }
    if (g.x1 >= zone.x1 - rayon && zone.x1 < W) {
      zone.x1 = Math.min(W, zone.x1 + px);
      bouge = true;
    }
    if (g.y1 >= zone.y1 - rayon && zone.y1 < H) {
      zone.y1 = Math.min(H, zone.y1 + py);
      bouge = true;
    }
    if (!bouge) break;
  }
  if (!g) return null;

  const trouve: CadreDeLaPage = [g.x0 / W, g.y0 / H, g.x1 / W, g.y1 / H];
  const lw = g.x1 - g.x0;
  const lh = g.y1 - g.y0;
  if ((trouve[2] - trouve[0]) * (trouve[3] - trouve[1]) > AIRE_MAX) return null;
  if (lw / lh > ALLONGEMENT_MAX || lh / lw > ALLONGEMENT_MAX) return null;

  // Le papier devient transparent, et la couleur se « démêle » du papier : un
  // bord adouci garde sa teinte au lieu de tirer au blanc. Un papier blanc mal
  // éclairé retrouve d'abord son blanc, et l'encre avec lui.
  const blanc = blancMalEclaire(g.papier);
  const papier = blanc ? [255, 255, 255] : g.papier;
  const sortie = new Uint8ClampedArray(lw * lh * 4);
  const pix = [0, 0, 0];
  for (let y = 0; y < lh; y++) {
    for (let x = 0; x < lw; x++) {
      const i = ((g.y0 + y) * W + g.x0 + x) * 4;
      let somme = 0;
      for (let k = 0; k < 3; k++) {
        pix[k] = blanc ? Math.min(255, Math.max(0, (data[i + k]! * 255) / g.papier[k]!)) : data[i + k]!;
        somme += (pix[k]! - papier[k]!) ** 2;
      }
      const alpha = Math.min(1, Math.max(0, (Math.sqrt(somme) - 25) / (110 - 25)));
      const s = (y * lw + x) * 4;
      for (let k = 0; k < 3; k++) {
        const c = alpha > 0.02 ? (pix[k]! - (1 - alpha) * papier[k]!) / Math.max(alpha, 0.02) : pix[k]!;
        sortie[s + k] = Math.floor(Math.min(255, Math.max(0, c)));
      }
      sortie[s + 3] = Math.floor(alpha * 255);
    }
  }
  return { image: { data: sortie, largeur: lw, hauteur: lh }, cadre: trouve };
}

/**
 * UNE PAGE SANS FOND ÉTEINT LE SIEN (sa planche validée le 27 décembre 2026 :
 * *« quand la photo n'en a pas, la reprise propose la page sans fond »*, et sa
 * réponse : *« 2 oui »*). Comme ses phrases, cela entre dans le brouillon que
 * la lecture écrit, qu'il prenne le logo de la photo ou garde le sien, et
 * « Valider » le décide. Éteint, son fond garde sa place et son image : il se
 * rallume sur « Placer mon logo » tel qu'il était. `eteint` dit si un fond
 * allumé s'est éteint : une page qui n'en avait pas n'a rien perdu.
 */
export function avecLeFondDeLaPhoto(
  places: PlacesDuPapier | null,
  fond: FondDeLaPhoto
): { places: PlacesDuPapier | null; eteint: boolean } {
  if (fond !== "aucun" || !places?.fond?.visible) return { places, eteint: false };
  return { places: { ...places, fond: { ...places.fond, visible: false } }, eteint: true };
}

/**
 * Ses places après « Prendre ce logo » : le sien à la place que la photo
 * montre, à sa largeur ; et, si la photo porte ce même dessin en fond de page,
 * le fond à sa place, en filigrane, sur son logo. La hauteur suit toujours
 * l'image (`rapport`), et les bornes sont celles de « Placer mon logo ».
 *
 * **Sans fond à prendre, la page reste celle qu'il a** : une photo sans fond
 * l'a déjà éteint à la lecture (`avecLeFondDeLaPhoto`), et un fond qu'on ne
 * sait pas lire, ou qui porte un autre dessin, ne change rien. Ses logos en
 * plus et ses textes restent où il les a mis.
 */
export function placesDeLaPhoto(
  lues: PlacesDuPapier | null,
  rapport: number,
  logo: CadreDeLaPage,
  fond: CadreDeLaPage | null
): PlacesDuPapier {
  const tete = bornerTete(
    { x: logo[0] * LARGEUR_PAGE, t: logo[1] * HAUTEUR_PAGE, w: (logo[2] - logo[0]) * LARGEUR_PAGE, a: 0, intensite: 1, visible: true },
    rapport
  );
  if (!fond) return { ...(lues ?? {}), tete };
  const place = bornerFond(
    {
      x: fond[0] * LARGEUR_PAGE,
      t: fond[1] * HAUTEUR_PAGE,
      w: (fond[2] - fond[0]) * LARGEUR_PAGE,
      a: 0,
      intensite: OPACITE_FOND_DU_JOUR,
      visible: true,
      autre: false,
    },
    rapport
  );
  // Les pages où il l'a voulu (sa planche du 16 décembre) restent les siennes.
  return { ...(lues ?? {}), tete, fond: lues?.fond?.pages ? { ...place, pages: lues.fond.pages } : place };
}

/**
 * UNE PHRASE DE SON DEVIS, POSÉE OÙ LA PHOTO LA MONTRE (sa demande du
 * 26 décembre 2026 : *« il y a également une phrase en vert sous les lignes
 * du devis. Et je pense que cette phrase-là, il faut la reprendre aussi »*).
 *
 * **Sa taille se tire de la LARGEUR du cadre**, mesurée dans la police même du
 * papier (`u`) : le cadre que l'IA rend serre la phrase, et c'est sur la
 * largeur que l'œil juge une phrase reprise, centrée sous un tableau. Elle se
 * pose au milieu du cadre, puis dans les bornes de « Placer mon logo » : en
 * haut dans l'en-tête, en bas sous les lignes (`bornerTexte`).
 *
 * **Une phrase que les bornes déplacent se dit** (`deplacee`) : entre le bas
 * de l'en-tête et le milieu de la page, ses devis écrivent le client et les
 * lignes, et la phrase remonte dans l'en-tête. Déplacée de plus que sa propre
 * hauteur, elle n'est plus là où il l'avait.
 */
export function texteDeLaPhoto(style: StyleDuTexte, cadre: CadreDeLaPage, u: Mesure): { texte: PlaceDuTexte; deplacee: boolean } {
  const largeur = (cadre[2] - cadre[0]) * LARGEUR_PAGE;
  const taille = Math.min(Math.max(largeur / u.w, TEXTE_TAILLE_MIN), TEXTE_TAILLE_MAX);
  const x = ((cadre[0] + cadre[2]) / 2) * LARGEUR_PAGE - (u.w * taille) / 2;
  const t = ((cadre[1] + cadre[3]) / 2) * HAUTEUR_PAGE - (u.h * taille) / 2;
  const texte = bornerTexte({ ...style, taille, x, t, a: 0, visible: true }, u);
  return { texte, deplacee: Math.abs(texte.t - t) > u.h * texte.taille };
}

/**
 * Ses textes après la lecture d'une photo : **les siens restent, tels qu'il
 * les a laissés, et les phrases lues s'y ajoutent**. « Valider » applique tout
 * le brouillon à la fois (couleurs comprises) : remplacer ses textes lui
 * ferait choisir entre les couleurs de la photo et son slogan (sa règle du
 * 24 décembre 2026 : *« pouvoir faire marche arrière à chaque fois »*).
 *
 * Une phrase qu'il a déjà, même retirée ou supprimée en attendant « Valider »
 * (`TexteSupprime`), ne revient pas : photographier deux fois son devis ne la
 * double pas, et ne rallume pas ce qu'il a éteint ni ne rend ce qu'il a ôté. Une
 * phrase que ses documents impriment déjà (`dejaImprimees` : son bas de page,
 * qu'une photo d'avant le 27 décembre 2026 remplissait) ne se pose pas non
 * plus : elle sortirait deux fois. Les mots se comparent sans casse, accents
 * ni ponctuation (`normaliserEnMots`) : une seconde photo qui lit le point
 * final ne la double pas. Ce qui dépasse `TEXTES_AU_PLUS` ne se pose pas, et
 * se rend (`deTrop`) : la lecture le dit, et ne l'encadre pas sur sa photo.
 */
export function avecLesTextesDeLaPhoto(
  places: PlacesDuPapier | null,
  lus: PlaceDuTexte[],
  dejaImprimees: readonly string[]
): { places: PlacesDuPapier | null; ajoutes: number; deTrop: PlaceDuTexte[] } {
  const siens = places?.textes ?? [];
  const supprimes = (places?.supprimes ?? []).map((s) => s.texte.valeur);
  const deja = new Set([...siens.map((t) => t.valeur), ...supprimes, ...dejaImprimees].map(normaliserEnMots));
  const neufs = lus.filter((t) => {
    const mots = normaliserEnMots(t.valeur);
    if (deja.has(mots)) return false;
    deja.add(mots);
    return true;
  });
  const pris = neufs.slice(0, Math.max(0, TEXTES_AU_PLUS - siens.length));
  return {
    places: pris.length ? { ...(places ?? {}), textes: [...siens, ...pris] } : places,
    ajoutes: pris.length,
    deTrop: neufs.slice(pris.length),
  };
}

/**
 * CE QUE LA LECTURE A TROUVÉ, ENCADRÉ SUR SA PHOTO : l'étape « Lu » de sa
 * planche du 27 décembre 2026 (« Logo », « Phrase », « 3 cases », « 6 colonnes »,
 * « TVA par taux », « 5 totaux »). Comme sur la planche, chaque cadre dit son
 * nom du côté où la page est libre : le premier, dans l'ordre de `COTES`, où
 * le nom reste sur la photo sans toucher un autre cadre ni un nom déjà posé ;
 * si aucun ne l'est, celui qui en couvre le moins.
 */
export const COTES = ["haut", "bas", "gauche", "droite"] as const;
export type CoteDuNom = (typeof COTES)[number];
export type CadreLu = { nom: string; cadre: CadreDeLaPage; cote: CoteDuNom };

/** La page que son téléphone a peinte, en pixels : sa largeur et sa hauteur. */
export type PageMontree = { largeur: number; hauteur: number };

/**
 * La page telle que l'écran la montre, en pixels, à sa vraie proportion (une
 * capture, une feuille redressée, la première page d'un PDF ne sont pas en A4)
 * et dans la colonne du téléphone le plus étroit (360, moins ses deux marges
 * de 22) : un nom qui y tient tient aussi sur un téléphone plus large, où il
 * prend une moindre part de la page.
 */
const LARGEUR_MONTREE = 360 - 2 * 22;
const pageAlEcran = (page: PageMontree) => ({ largeur: LARGEUR_MONTREE, hauteur: (LARGEUR_MONTREE * page.hauteur) / page.largeur });

/** Les champs qui disent au serveur la page que son téléphone montre : écrits et lus sous les mêmes noms. */
const CHAMPS_DE_LA_PAGE = { largeur: "largeurDeLaPage", hauteur: "hauteurDeLaPage" } as const;

/** Le téléphone joint à sa photo la page qu'il montre. */
export function joindreLaPage(formulaire: FormData, page: PageMontree): void {
  formulaire.set(CHAMPS_DE_LA_PAGE.largeur, String(page.largeur));
  formulaire.set(CHAMPS_DE_LA_PAGE.hauteur, String(page.hauteur));
}

/** La page que le formulaire dit montrée ; `null` : son téléphone n'a pas su la peindre. */
export function pageRecue(formulaire: FormData): PageMontree | null {
  const l = Number(formulaire.get(CHAMPS_DE_LA_PAGE.largeur));
  const h = Number(formulaire.get(CHAMPS_DE_LA_PAGE.hauteur));
  return Number.isFinite(l) && Number.isFinite(h) && l > 0 && h > 0 ? { largeur: l, hauteur: h } : null;
}
/** Le cadre dessiné déborde de 5 points de ce qui a été lu, comme sur la planche. */
export const MARGE_DU_CADRE: readonly [number, number] = [5 / LARGEUR_PAGE, 5 / HAUTEUR_PAGE];
/** Sa pastille : 12 pixels de texte, à peu près 7 pixels la lettre, 8 de chaque côté, 20 de haut ; 3 pixels du cadre, 6 de côté. */
const NOM = { lettre: 7, bords: 16, hauteur: 20, ecart: 3, ecartDeCote: 6 };

const seCroisent = (a: CadreDeLaPage, b: CadreDeLaPage) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const commun = (a: CadreDeLaPage, b: CadreDeLaPage) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/** Le cadre tel qu'il se dessine, sa marge comprise. */
export const cadreDessine = ([g, h, d, b]: CadreDeLaPage): CadreDeLaPage => [
  g - MARGE_DU_CADRE[0],
  h - MARGE_DU_CADRE[1],
  d + MARGE_DU_CADRE[0],
  b + MARGE_DU_CADRE[1],
];

/** Où se pose le nom d'un cadre de ce côté, en part de la page. */
export function placeDuNomLu(nom: string, cadre: CadreDeLaPage, cote: CoteDuNom, page: PageMontree): CadreDeLaPage {
  const [g, h, d, b] = cadreDessine(cadre);
  const ecran = pageAlEcran(page);
  const l = (nom.length * NOM.lettre + NOM.bords) / ecran.largeur;
  const t = NOM.hauteur / ecran.hauteur;
  const ey = NOM.ecart / ecran.hauteur;
  const ex = NOM.ecartDeCote / ecran.largeur;
  const milieu = (h + b) / 2;
  if (cote === "haut") return [g, h - ey - t, g + l, h - ey];
  if (cote === "bas") return [g, b + ey, g + l, b + ey + t];
  if (cote === "gauche") return [g - ex - l, milieu - t / 2, g - ex, milieu + t / 2];
  return [d + ex, milieu - t / 2, d + ex + l, milieu + t / 2];
}

export function cadresLus(trouves: readonly { nom: string; cadre: CadreDeLaPage }[], page: PageMontree): CadreLu[] {
  const nomsPoses: CadreDeLaPage[] = [];
  return trouves.map((t, i) => {
    const autres = [...trouves.filter((_, j) => j !== i).map((o) => cadreDessine(o.cadre)), ...nomsPoses];
    const essais = COTES.map((cote) => {
      const boite = placeDuNomLu(t.nom, t.cadre, cote, page);
      const surLaPhoto = boite[0] >= 0 && boite[1] >= 0 && boite[2] <= 1 && boite[3] <= 1;
      return { cote, surLaPhoto, couvert: autres.reduce((n, o) => n + (seCroisent(boite, o) ? commun(boite, o) : 0), 0) };
    });
    const possibles = essais.some((e) => e.surLaPhoto) ? essais.filter((e) => e.surLaPhoto) : essais;
    // Le premier côté libre, sinon le moins couvert : `reduce` garde le premier à égalité.
    const choisi = possibles.reduce((a, e) => (e.couvert < a.couvert ? e : a));
    nomsPoses.push(placeDuNomLu(t.nom, t.cadre, choisi.cote, page));
    return { ...t, cote: choisi.cote };
  });
}
