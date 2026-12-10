/**
 * LE TEXTE ENCADRÉ, COMPOSÉ LETTRE PAR LETTRE — sa planche du 8 décembre 2026
 * (`appli/logo-a-sa-place.html`), lot 3.
 *
 * Il écrit quelques mots où il veut sur l'en-tête, dans l'une des polices de
 * la mise en forme, droit ou **arqué** (*« pouvoir arquer le texte si j'ai
 * envie »*). Le souligné et le surligné suivent l'arc.
 *
 * **Une seule composition pour l'écran et pour le papier.** La planche
 * laissait le navigateur poser les lettres sur un chemin (`textPath`) ; le PDF
 * ne sait pas le faire, et deux poseurs auraient fini par placer les lettres
 * différemment (`CLAUDE.md` §3). Ici chaque lettre reçoit sa place et son
 * angle, et les deux côtés les recopient. Ce qui diffère est la seule mesure
 * d'une lettre, qu'on leur demande : la chasse de la même police, lue par le
 * navigateur ou par `fontkit`, sans crénage des deux côtés.
 *
 * Les unités sont des **cadratins** (la taille de la police vaut 1), l'axe
 * vertical descend comme à l'écran, et l'origine est la ligne de base de la
 * première ligne. La boîte (`Mesure`) se multiplie par la taille.
 */
import { tourner, type Alignement, type Mesure } from "./places-du-papier";

/** L'écart entre deux lignes de base. */
const INTERLIGNE = 1.2;
/** Au bout du curseur, la ligne la plus longue fait presque le tour du cercle. */
const ARC_MAX = 1.8 * Math.PI;
/** En deçà, le texte reste droit : un arc d'un demi-pour-cent ne se voit pas. */
const ARC_NUL = 0.005;
/** La cellule d'une lettre, au-dessus et au-dessous de sa ligne de base. */
const HAUT_LETTRE = 0.84;
const BAS_LETTRE = 0.24;
/** Le souligné, sous la ligne de base, comme dans les descriptions du devis. */
const SOUS_LA_LIGNE = 0.13;
export const EPAISSEUR_SOULIGNE = 0.06;
/** Le surligneur déborde un peu de chaque côté de la ligne. */
const DEBORD_SURLIGNE = 0.08;
/** L'air entre ce qui est écrit et le cadre qu'on prend du doigt. */
const AIR = 0.04;
/** Un arc se trace en morceaux de moins d'un vingtième de radian. */
const PAS_D_ARC = 0.05;

export type Point = { x: number; y: number };

/** Une lettre : sa ligne de base commence en (x, y), tournée de `angle` radians. */
export type Lettre = { c: string; x: number; y: number; angle: number; largeur: number };

export type LigneComposee = {
  lettres: Lettre[];
  /** Le trait du souligné, s'il en faut un. */
  sous: Point[] | null;
  /** Le contour du surligné, fermé, s'il en faut un. */
  fond: Point[] | null;
};

export type TexteCompose = { lignes: LigneComposee[]; mesure: Mesure };

export type FormeDuTexte = { aligne: Alignement; arc: number; souligne: boolean; surligne: boolean };

/**
 * Compose `texte` : `largeur(c)` rend la chasse d'un caractère en cadratins,
 * dans la police et la graisse du texte.
 */
export function composerLeTexte(texte: string, forme: FormeDuTexte, largeur: (c: string) => number): TexteCompose {
  const lignes = texte.split("\n").map((l) => {
    const signes = Array.from(l);
    const chasses = signes.map((c) => largeur(c));
    return { texte: l, signes, chasses, longueur: chasses.reduce((s, w) => s + w, 0) };
  });
  const plusLongue = Math.max(0.5, ...lignes.map((l) => l.longueur));
  const c = forme.arc / 100;
  const composees =
    Math.abs(c) < ARC_NUL ? lignesDroites(lignes, plusLongue, forme) : lignesArquees(lignes, plusLongue, c, forme);
  return { lignes: composees, mesure: mesurer(composees) };
}

type LigneAPoser = { texte: string; signes: string[]; chasses: number[]; longueur: number };

function lignesDroites(lignes: LigneAPoser[], plusLongue: number, forme: FormeDuTexte): LigneComposee[] {
  return lignes.map((l, i) => {
    const y = i * INTERLIGNE;
    const x0 = { gauche: 0, centre: (plusLongue - l.longueur) / 2, droite: plusLongue - l.longueur }[forme.aligne];
    let x = x0;
    const lettres = l.signes.map((s, k) => {
      const lettre = { c: s, x, y, angle: 0, largeur: l.chasses[k] };
      x += l.chasses[k];
      return lettre;
    });
    const ecrite = l.texte.trim() !== "";
    const x1 = x0 + l.longueur;
    return {
      lettres,
      sous: forme.souligne && ecrite ? [{ x: x0, y: y + SOUS_LA_LIGNE }, { x: x1, y: y + SOUS_LA_LIGNE }] : null,
      fond:
        forme.surligne && ecrite
          ? [
              { x: x0 - DEBORD_SURLIGNE, y: y - HAUT_LETTRE },
              { x: x1 + DEBORD_SURLIGNE, y: y - HAUT_LETTRE },
              { x: x1 + DEBORD_SURLIGNE, y: y + BAS_LETTRE },
              { x: x0 - DEBORD_SURLIGNE, y: y + BAS_LETTRE },
            ]
          : null,
    };
  });
}

/**
 * **Vers le haut** (arc positif, un arc-en-ciel), le centre du cercle est sous
 * le texte, et les lignes suivantes s'en rapprochent ; **vers le bas** (un
 * sourire), il est au-dessus, et elles s'en éloignent. Le dedans d'un
 * arc-en-ciel garde toujours un rayon, et aucune ligne ne fait le tour.
 *
 * Le cercle est centré en (0, 0) le temps du calcul ; `mesurer` ramène tout à
 * la boîte. Une lettre se pose comme le fait un `textPath` : le milieu de sa
 * chasse sur l'arc, tournée selon la tangente à cet endroit.
 */
function lignesArquees(lignes: LigneAPoser[], plusLongue: number, c: number, forme: FormeDuTexte): LigneComposee[] {
  const haut = c > 0;
  let R = plusLongue / (Math.abs(c) * ARC_MAX);
  if (haut)
    lignes.forEach((l, i) => {
      R = Math.max(R, i * INTERLIGNE + 0.8, l.longueur / (1.9 * Math.PI) + i * INTERLIGNE);
    });
  const rayon = (i: number) => (haut ? R - i * INTERLIGNE : R + i * INTERLIGNE);
  const angles = lignes.map((l, i) => l.longueur / rayon(i));
  const large = Math.max(...angles);
  // Le dehors de la lettre : loin du centre en haut, vers lui en bas.
  const dehors = haut ? 1 : -1;
  const point = (rho: number, f: number): Point =>
    haut ? { x: rho * Math.sin(f), y: -rho * Math.cos(f) } : { x: rho * Math.sin(f), y: rho * Math.cos(f) };
  const arc = (rho: number, de: number, a: number): Point[] => {
    const n = Math.max(1, Math.ceil(Math.abs(a - de) / PAS_D_ARC));
    return Array.from({ length: n + 1 }, (_, k) => point(rho, de + ((a - de) * k) / n));
  };

  return lignes.map((l, i) => {
    const rho = rayon(i);
    const a = angles[i];
    const debut = { gauche: -large / 2, centre: -a / 2, droite: large / 2 - a }[forme.aligne];
    let parcouru = 0;
    const lettres = l.signes.map((s, k) => {
      const w = l.chasses[k];
      const f = debut + (parcouru + w / 2) / rho;
      parcouru += w;
      const milieu = point(rho, f);
      // La tangente, dans le sens de la lecture : de gauche à droite, en haut
      // comme en bas.
      const angle = haut ? f : -f;
      return {
        c: s,
        x: milieu.x - (Math.cos(angle) * w) / 2,
        y: milieu.y - (Math.sin(angle) * w) / 2,
        angle,
        largeur: w,
      };
    });
    const ecrite = l.texte.trim() !== "";
    const marge = DEBORD_SURLIGNE / rho;
    const dedans = rho - dehors * BAS_LETTRE;
    const dessus = rho + dehors * HAUT_LETTRE;
    return {
      lettres,
      sous: forme.souligne && ecrite ? arc(rho - dehors * SOUS_LA_LIGNE, debut, debut + a) : null,
      fond:
        forme.surligne && ecrite
          ? [...arc(dessus, debut - marge, debut + a + marge), ...arc(dedans, debut + a + marge, debut - marge)]
          : null,
    };
  });
}

/** Les quatre coins de la cellule d'une lettre. */
function coinsDe(l: Lettre): Point[] {
  const ux = Math.cos(l.angle);
  const uy = Math.sin(l.angle);
  // Le haut de la lettre, perpendiculaire à sa ligne de base.
  const hx = uy;
  const hy = -ux;
  const en = (le: number, h: number) => ({ x: l.x + ux * le + hx * h, y: l.y + uy * le + hy * h });
  return [en(0, HAUT_LETTRE), en(l.largeur, HAUT_LETTRE), en(l.largeur, -BAS_LETTRE), en(0, -BAS_LETTRE)];
}

/**
 * La boîte de tout ce qui se peint : les cellules des lettres, le souligné, le
 * surligné. C'est elle qu'on prend du doigt, qui touche l'en-tête, et sur
 * laquelle s'alignent l'écran et le papier.
 */
function mesurer(lignes: LigneComposee[]): Mesure {
  const points: Point[] = [];
  for (const l of lignes) {
    for (const lettre of l.lettres) points.push(...coinsDe(lettre));
    if (l.sous) points.push(...l.sous.map((p) => ({ x: p.x, y: p.y + EPAISSEUR_SOULIGNE / 2 })));
    if (l.fond) points.push(...l.fond);
  }
  // Une ligne sans lettre a encore sa hauteur : le cadre ne s'écrase pas.
  if (points.length === 0) points.push({ x: 0, y: -HAUT_LETTRE }, { x: 0.5, y: BAS_LETTRE });
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x0 = Math.min(...xs) - AIR;
  const y0 = Math.min(...ys) - AIR;
  return { x0, y0, w: Math.max(...xs) + AIR - x0, h: Math.max(...ys) + AIR - y0 };
}

/** Un contour ou un trait en chemin SVG, dans les unités de la composition. */
export function enChemin(points: Point[], ferme: boolean): string {
  const rond = (v: number) => Math.round(v * 10000) / 10000;
  return points.map((p, k) => `${k ? "L" : "M"}${rond(p.x)} ${rond(p.y)}`).join(" ") + (ferme ? " Z" : "");
}

/**
 * Où tombe un point de la composition sur la page, en points depuis le haut
 * gauche : la boîte est posée en (x, t), à sa taille, et tournée de `a` degrés
 * autour de son centre, comme un logo. Le PDF y pose chaque lettre ; l'écran
 * fait la même chose en tournant la boîte entière.
 */
export function surLaPage(r: { x: number; t: number; a: number; taille: number }, u: Mesure, p: Point): Point {
  const w = u.w * r.taille;
  const h = u.h * r.taille;
  const d = tourner((p.x - u.x0) * r.taille - w / 2, (p.y - u.y0) * r.taille - h / 2, r.a);
  return { x: r.x + w / 2 + d.x, y: r.t + h / 2 + d.y };
}

/** Ce qui s'écrit quand il n'a encore rien écrit : à l'écran seulement, pâli. */
export const TEXTE_VIDE = "Votre texte";
