/**
 * LE CROQUIS DE LA FICHE DE SÉCURITÉ — en règles pures.
 *
 * **Ce que la loi demande, et rien d'autre ne bloque.** L'art. R. 717-85-16 du
 * code rural, relu dans la notice MSA 12350 : « une carte ou un croquis du
 * chantier indiquant les accès et voies de circulation ainsi que les végétaux
 * à traiter ». Ces trois-là sont obligatoires (`OBLIGATOIRES_DU_CROQUIS`) ; le
 * reste de la légende vient de l'exemple rempli de la MSA (ligne électrique,
 * zone de stockage, point où le téléphone capte, point de rencontre des
 * secours…), plus la maison qu'il a demandée le 14 octobre 2026 (« un carré
 * automatique pour la maison »).
 *
 * **Sa règle du 14 octobre : « il ne doit pas pouvoir valider le croquis sans
 * ces éléments ».** `manquesDuCroquis` est la seule réponse à « que manque-t-il
 * au croquis ? » : l'éditeur, la fiche et le minimum légal s'en servent tous,
 * jamais une copie.
 *
 * **Le dessin est gardé en repères, pas en image** : il se reprend, se déplace
 * et se corrige, et le PDF le redessine net (`fiche-securite-pdf.ts`). Les
 * coordonnées sont celles d'une feuille de 400 sur 300, quelle que soit la
 * taille de l'écran qui l'a dessiné.
 */

import { estUnIdentifiant } from "./identifiant";

export const LARGEUR_DU_CROQUIS = 400;
export const HAUTEUR_DU_CROQUIS = 300;

/** Un trait se pose en deux appuis (départ, arrivée) ; un repère en un seul ; le crayon suit le doigt. */
export type GenreDOutil = "crayon" | "trait" | "repere";

export const OUTILS_DU_CROQUIS = [
  { t: "crayon", libelle: "Crayon", court: "Crayon", genre: "crayon" },
  { t: "acces", libelle: "Accès au chantier", court: "Accès", genre: "trait" },
  { t: "voie", libelle: "Voie de circulation", court: "Voie", genre: "trait" },
  { t: "abattre", libelle: "Arbre à abattre", court: "À abattre", genre: "repere" },
  { t: "tailler", libelle: "Arbre à tailler", court: "À tailler", genre: "repere" },
  { t: "maison", libelle: "Maison", court: "Maison", genre: "repere" },
  { t: "danger", libelle: "Zone de danger", court: "Danger", genre: "repere" },
  { t: "stockage", libelle: "Stockage et broyage", court: "Stockage", genre: "repere" },
  { t: "ligne", libelle: "Ligne électrique", court: "Ligne élec.", genre: "trait" },
  { t: "reseau", libelle: "Le téléphone capte", court: "Réseau tél.", genre: "repere" },
  { t: "secours", libelle: "Rendez-vous des secours", court: "Secours", genre: "repere" },
  // La limite de parcelle se pose par deux coins opposés et se dessine en
  // rectangle, bords parallèles au cadre — sa demande du 14 octobre : « que ça
  // fasse un carré propre ».
  { t: "limite", libelle: "Limite de parcelle", court: "Limite", genre: "trait" },
  { t: "ruisseau", libelle: "Ruisseau", court: "Ruisseau", genre: "trait" },
] as const;

export type TypeDeMarque = (typeof OUTILS_DU_CROQUIS)[number]["t"];

export type Marque =
  | { t: "crayon"; pts: number[] }
  | { t: "acces" | "voie" | "ligne" | "limite" | "ruisseau"; x: number; y: number; x2: number; y2: number }
  | { t: "abattre" | "tailler" | "maison" | "stockage" | "reseau" | "secours"; x: number; y: number }
  | { t: "danger"; x: number; y: number; mot: string };

export type FondDuCroquis = "photo" | "blanc" | "import";

export type Croquis = {
  /** `null` tant qu'aucun fond n'est choisi : le croquis n'est pas commencé. */
  fond: FondDuCroquis | null;
  /** La photo du chantier, ou le croquis papier importé, sous le dessin. */
  fondPhotoId: string | null;
  marques: Marque[];
};

export function croquisVide(): Croquis {
  return { fond: null, fondPhotoId: null, marques: [] };
}

export const genreDe = (t: TypeDeMarque): GenreDOutil => OUTILS_DU_CROQUIS.find((o) => o.t === t)!.genre;
export const estUnArbre = (m: Marque) => m.t === "abattre" || m.t === "tailler";

/** La légende : les outils posés sur ce croquis, dans l'ordre de la boîte à outils, sans le crayon. L'écran et le PDF la lisent ici. */
export function outilsDeLaLegende(croquis: Croquis) {
  const poses = new Set(croquis.marques.map((m) => m.t));
  return OUTILS_DU_CROQUIS.filter((o) => o.t !== "crayon" && poses.has(o.t));
}

/** Les trois éléments que la loi exige sur le croquis. */
export const OBLIGATOIRES_DU_CROQUIS = [
  { mot: "Accès", test: (m: Marque) => m.t === "acces" },
  { mot: "Voie de circulation", test: (m: Marque) => m.t === "voie" },
  { mot: "Arbres à traiter", test: estUnArbre },
] as const;

/** Ce qui manque au croquis pour être conforme, en minuscules, prêt à écrire dans une phrase. */
export function manquesDuCroquis(croquis: Croquis): string[] {
  return OBLIGATOIRES_DU_CROQUIS.filter((o) => !croquis.marques.some(o.test)).map((o) => o.mot.toLowerCase());
}

/** Le numéro qu'un arbre porte sur le croquis : celui des arbres dangereux de la fiche. */
export function numeroDeLArbre(marques: readonly Marque[], rang: number): number {
  return marques.slice(0, rang + 1).filter(estUnArbre).length;
}
export function numeroDeLaZone(marques: readonly Marque[], rang: number): number {
  return marques.slice(0, rang + 1).filter((m) => m.t === "danger").length;
}

/**
 * **LE DOIGT SE POSE DANS LA FEUILLE, JAMAIS À CÔTÉ** (26 décembre 2026).
 *
 * Sur un téléphone en hauteur, le dessin (400 sur 300) ne remplit pas sa boîte :
 * il reste une marge dessus et dessous, de la même teinte que le fond. Un arbre
 * touché là se posait à y = -62, à moitié hors du dessin, invisible dans
 * l'aperçu, imprimé hors du cadre ; et au-delà de la tolérance de `croquisRecu`,
 * le serveur refusait TOUTE la fiche, à chaque enregistrement, d'une phrase qui
 * ne disait pas quoi faire. Tout point du doigt, posé ou déplacé, passe donc par
 * ici : hors de la feuille, il revient à son bord.
 */
export function pointDansLaFeuille(p: { x: number; y: number }): { x: number; y: number } {
  return {
    x: Math.min(LARGEUR_DU_CROQUIS, Math.max(0, Math.round(p.x))),
    y: Math.min(HAUTEUR_DU_CROQUIS, Math.max(0, Math.round(p.y))),
  };
}

/**
 * Tout le croquis dans la feuille : chaque point passe par `pointDansLaFeuille`.
 * Le serveur l'applique à ce qu'il reçoit (`croquisRecu`) et à ce qu'il montre
 * (`versFiche`) : un croquis d'avant le 26 décembre 2026 a pu garder un repère
 * dans la bande hors feuille, que l'aperçu et le PDF rognent et que le doigt,
 * ramené au bord, ne reprenait plus. Il se montre au bord, comme un repère neuf ;
 * celui d'une fiche signée reste en base tel qu'il a été signé.
 */
export function croquisDansLaFeuille(croquis: Croquis): Croquis {
  const dedans = (x: number, y: number) => pointDansLaFeuille({ x, y });
  return {
    ...croquis,
    marques: croquis.marques.map((m): Marque => {
      if (m.t === "crayon") return { t: "crayon", pts: m.pts.flatMap((v, i) => (i % 2 ? [] : Object.values(dedans(v, m.pts[i + 1])))) };
      if ("x2" in m) {
        const a = dedans(m.x, m.y), b = dedans(m.x2, m.y2);
        return { ...m, x: a.x, y: a.y, x2: b.x, y2: b.y };
      }
      return { ...m, ...dedans(m.x, m.y) };
    }),
  };
}

/**
 * **LA FORME DE CHAQUE MARQUE, ÉCRITE UNE FOIS** : l'écran (`Croquis.tsx`) et le
 * PDF (`fiche-securite-pdf.ts`) la peignent chacun dans ses couleurs (un document
 * ne suit pas les thèmes de l'écran), aux mêmes mesures sur la feuille de 400
 * sur 300. Écrites deux fois, elles avaient divergé (26 décembre 2026) : la
 * maison barrée à l'écran ne l'était pas sur le papier.
 */
export const FORME_DES_MARQUES = {
  crayon: { epaisseur: 3.5 },
  acces: { epaisseur: 5, tirets: [10, 7] },
  voie: { epaisseur: 8, opacite: 0.8 },
  ligne: { epaisseur: 3, tirets: [14, 4, 2, 4] },
  limite: { epaisseur: 2, tirets: [3, 5] },
  ruisseau: { epaisseur: 6 },
  /** `chiffre` : la taille du numéro ; sa ligne d'écriture est `sousLeCentre` plus bas que le centre. */
  arbre: { rayon: 15, bordPlein: 2, bordCreux: 4, chiffre: 17, sousLeCentre: 6 },
  maison: { largeur: 68, hauteur: 52, bord: 2, fond: 0.35, diagonales: 1, opaciteDesDiagonales: 0.35 },
  danger: { rayon: 46, bord: 3, tirets: [7, 5], fond: 0.12, taille: 14, sousLeCentre: 64 },
  stockage: { largeur: 72, hauteur: 44, bord: 2.5, tirets: [6, 4], fond: 0.13 },
  /** Trois barres posées sur la même ligne, `[décalage, hauteur]`, depuis le coin bas gauche (centre moins 14, centre plus 14). */
  reseau: { barres: [[0, 10], [10, 18], [20, 26]], largeur: 7, demiCote: 14 },
  secours: { cote: 30, croix: 8, epaisseurDeLaCroix: 4 },
} as const;

/** Ce qu'une zone de danger porte écrit sous elle : son mot, sinon « Zone » et son numéro. */
export function motDeLaZone(marques: readonly Marque[], rang: number): string {
  const m = marques[rang];
  return (m.t === "danger" && m.mot.trim()) || `Zone ${numeroDeLaZone(marques, rang)}`;
}

/** La limite de parcelle : le rectangle aux bords parallèles au cadre, entre deux coins opposés. */
export function rectangleDeLaLimite(m: { x: number; y: number; x2: number; y2: number }) {
  return { x: Math.min(m.x, m.x2), y: Math.min(m.y, m.y2), largeur: Math.abs(m.x2 - m.x), hauteur: Math.abs(m.y2 - m.y) };
}

/** Un ruisseau ondule entre ses deux appuis : la même ligne qu'un trait, pliée, en courbes. */
export function cheminDuRuisseau(m: { x: number; y: number; x2: number; y2: number }): string {
  const dx = m.x2 - m.x, dy = m.y2 - m.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, pas = Math.max(2, Math.round(l / 28));
  let d = `M${m.x} ${m.y}`;
  for (let i = 1; i <= pas; i++) {
    const t0 = (i - 0.5) / pas, t1 = i / pas, a = i % 2 ? 9 : -9;
    d += ` Q${r1(m.x + dx * t0 + nx * a)} ${r1(m.y + dy * t0 + ny * a)} ${r1(m.x + dx * t1)} ${r1(m.y + dy * t1)}`;
  }
  return d;
}
const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * **CE QUE LE TÉLÉPHONE ENVOIE SE VÉRIFIE** — la même règle que le reste de la
 * fiche (`contenuRecu`). Un croquis faux rendrait la fiche et son PDF
 * illisibles ; un croquis démesuré remplirait la base. Les bornes sont larges :
 * un croquis dessiné au doigt ne les approche pas.
 */
export const MARQUES_MAX = 300;
export const POINTS_MAX_PAR_TRAIT = 4_000;
export const POINTS_MAX_DU_CROQUIS = 40_000;
export const LONGUEUR_MAX_D_UNE_ZONE = 80;

const TYPES = new Set<string>(OUTILS_DU_CROQUIS.map((o) => o.t));
// La tolérance de 50 au-delà du bord ne sert plus aux croquis neufs : l'éditeur
// ne pose plus rien hors de la feuille (`pointDansLaFeuille`). Elle reste pour
// ceux d'avant le 26 décembre 2026, qui ont pu garder un repère dans cette bande :
// refusé, leur croquis bloquerait l'enregistrement de toute la fiche, la panne
// même que la correction retire. Accepté, il est ramené au bord
// (`croquisDansLaFeuille`) : rien ne reste hors de la feuille.
const dansLeCadre = (n: unknown, max: number): n is number => typeof n === "number" && Number.isFinite(n) && n >= -50 && n <= max + 50;

export function croquisRecu(brut: unknown): { ok: true; croquis: Croquis } | { ok: false; raison: string } {
  if (brut === undefined || brut === null) return { ok: true, croquis: croquisVide() };
  const refus = { ok: false as const, raison: "Le croquis reçu n’a pas la bonne forme." };
  if (typeof brut !== "object" || Array.isArray(brut)) return refus;
  const b = brut as Record<string, unknown>;
  if (b.fond !== null && b.fond !== "photo" && b.fond !== "blanc" && b.fond !== "import") return refus;
  if (b.fondPhotoId !== null && !(typeof b.fondPhotoId === "string" && estUnIdentifiant(b.fondPhotoId))) return refus;
  if (!Array.isArray(b.marques) || b.marques.length > MARQUES_MAX) return refus;
  const marques: Marque[] = [];
  let points = 0;
  for (const m of b.marques) {
    if (typeof m !== "object" || m === null || !TYPES.has((m as { t: unknown }).t as string)) return refus;
    const x = m as Record<string, unknown>;
    const t = x.t as TypeDeMarque;
    const genre = genreDe(t);
    if (genre === "crayon") {
      const pts = x.pts;
      if (!Array.isArray(pts) || pts.length < 4 || pts.length > POINTS_MAX_PAR_TRAIT || pts.length % 2 !== 0) return refus;
      if (!pts.every((v, i) => dansLeCadre(v, i % 2 ? HAUTEUR_DU_CROQUIS : LARGEUR_DU_CROQUIS))) return refus;
      points += pts.length;
      marques.push({ t: "crayon", pts: pts as number[] });
    } else if (genre === "trait") {
      if (![x.x, x.x2].every((v) => dansLeCadre(v, LARGEUR_DU_CROQUIS)) || ![x.y, x.y2].every((v) => dansLeCadre(v, HAUTEUR_DU_CROQUIS))) return refus;
      marques.push({ t, x: x.x, y: x.y, x2: x.x2, y2: x.y2 } as Marque);
    } else {
      if (!dansLeCadre(x.x, LARGEUR_DU_CROQUIS) || !dansLeCadre(x.y, HAUTEUR_DU_CROQUIS)) return refus;
      if (t === "danger") {
        const mot = x.mot ?? "";
        if (typeof mot !== "string" || mot.length > LONGUEUR_MAX_D_UNE_ZONE) return refus;
        marques.push({ t: "danger", x: x.x as number, y: x.y as number, mot });
      } else {
        marques.push({ t, x: x.x, y: x.y } as Marque);
      }
    }
  }
  if (points > POINTS_MAX_DU_CROQUIS) return { ok: false, raison: "Le croquis est trop chargé : retirez quelques traits de crayon." };
  return { ok: true, croquis: croquisDansLaFeuille({ fond: (b.fond as FondDuCroquis | null) ?? null, fondPhotoId: (b.fondPhotoId as string | null) ?? null, marques }) };
}
