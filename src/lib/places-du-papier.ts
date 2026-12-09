import { taillePourLogo } from "./allure-documents";

/**
 * LES PLACES DU PAPIER : le logo à sa place, sa planche du 8 décembre 2026
 * (`appli/logo-a-sa-place.html`), codée sur son « coder cette planche-là » du 9.
 *
 * *« Le logo, je veux pouvoir le mettre où je veux, le grossir, le tourner »*,
 * puis *« je veux que le logo soit vraiment sur les bords »*. Le logo d'en-tête
 * se glisse, grandit, tourne à deux doigts et pâlit ; ce qu'il touche dans
 * l'en-tête passe dessous, le reste ne bouge pas.
 *
 * **Une seule règle, pour l'écran ET pour le PDF.** L'écran « Placer mon
 * logo » déplace des morceaux de la vraie page avec ces fonctions, et
 * `document-commun.ts` compose la page avec les mêmes : deux écritures de la
 * règle finiraient par montrer au patron un en-tête que son client ne reçoit
 * pas (`CLAUDE.md` §3).
 *
 * **Les mesures sont en points, comptées depuis le HAUT GAUCHE de la page**,
 * comme l'écran les voit. Le PDF compte depuis le bas : c'est lui qui convertit.
 *
 * **Rien de réglé, c'est le devis d'aujourd'hui** : `null` en base, et la
 * place du jour (`placeDuJour`) est celle que le logo avait avant ce lot.
 */

/** A4, et la marge de `@page{margin:1.1cm}` du modèle. */
export const LARGEUR_PAGE = 595.28;
export const HAUTEUR_PAGE = 841.89;
export const MARGE_PAGE = 31.2; // 1,1 cm

/** Ce qu'un logo garde autour de lui : un bloc à moins de dix points passe dessous. */
export const ECART_EN_TETE = 10;

/** Entre son logo et celui des services à la personne, côte à côte en tête. */
export const ECART_ENTRE_LOGOS = 12;

/**
 * Le logo reste dans l'en-tête : le haut de sa boîte ne descend pas plus bas.
 * C'est la borne de la planche, qu'il a jouée.
 */
const HAUT_MAX_EN_TETE = 240;

/**
 * Et le bas de sa boîte ne passe pas le milieu de la page. Un logo debout,
 * grandi à toute la largeur, mesurait 2 381 points : le nom partait hors du
 * papier (9 décembre 2026, `test-places-du-papier.ts`). Un logo en largeur, le
 * seul que la planche ait posé, n'y perd rien.
 */
const BAS_MAX_EN_TETE = HAUTEUR_PAGE / 2;

/** Il ne rapetisse pas sous cette hauteur : plus petit, il ne se lit plus. */
const HAUTEUR_MIN = 16;

/**
 * La visibilité du logo d'en-tête : du très pâle au logo plein, où il part
 * (c'est le devis d'aujourd'hui). Le curseur va de 0 à 100.
 */
const OPACITE_MIN = 0.15;
const OPACITE_MAX = 1;

/**
 * La place d'une image : son coin haut gauche, sa largeur et son angle, comme
 * si elle était droite. Elle tourne autour de son centre ; sa hauteur suit
 * toujours son rapport (`largeur / hauteur` du fichier).
 */
export type PlaceImage = { x: number; t: number; w: number; a: number; intensite: number };

/** Le logo d'en-tête : sa place, et l'interrupteur « En tête de page ». */
export type PlaceDuLogo = PlaceImage & { visible: boolean };

/**
 * Ce qui s'enregistre (`entreprises.doc_places`, figé sur la facture émise).
 * Le fond de page et le texte encadré s'y ajouteront, chacun sous sa clé.
 */
export type PlacesDuPapier = { tete: PlaceDuLogo };

/** Une boîte droite : celle qu'occupe une image, tournée ou non. */
export type Boite = { x: number; t: number; w: number; h: number };

/** Un bloc de l'en-tête : le nom et les coordonnées à gauche, les références à droite. */
export type Bloc = { x0: number; x1: number; t0: number; t1: number };

const RAD = Math.PI / 180;
const borne = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);

/**
 * La boîte droite qu'occupe une image tournée. C'est elle qui touche
 * l'en-tête, se borne et s'aimante : un logo penché prend plus de place que
 * son image droite.
 */
export function boite(r: { x: number; t: number; w: number; h: number; a?: number }): Boite {
  // Droit, c'est lui-même, au bit près : le logo du jour ne doit pas bouger
  // d'un millionième de point en passant par le centre.
  if (!r.a) return { x: r.x, t: r.t, w: r.w, h: r.h };
  const c = Math.abs(Math.cos((r.a ?? 0) * RAD));
  const s = Math.abs(Math.sin((r.a ?? 0) * RAD));
  const w = r.w * c + r.h * s;
  const h = r.w * s + r.h * c;
  const mx = r.x + r.w / 2;
  const my = r.t + r.h / 2;
  return { x: mx - w / 2, t: my - h / 2, w, h };
}

/** Un angle ramené entre -180 et 180 degrés. */
function angleRamene(d: number): number {
  return ((((d + 180) % 360) + 360) % 360) - 180;
}

/** À l'endroit et au quart de tour, il s'aimante : cinq degrés suffisent au doigt. */
export function aimanterAngle(d: number): number {
  const r = angleRamene(d);
  for (const c of [-180, -90, 0, 90, 180]) if (Math.abs(r - c) < 5) return c === -180 ? 180 : c;
  return r;
}

/**
 * La place du logo AUJOURD'HUI, celle d'avant ce lot : en haut à gauche, sur
 * la marge, à la taille de `taillePourLogo`. Elle se calcule sur les pixels du
 * fichier, comme `document-commun.ts` le faisait : le devis d'un patron qui
 * n'a rien placé ne doit pas bouger d'un point.
 */
export function placeDuJour(largeur: number, hauteur: number): PlaceDuLogo {
  return { x: MARGE_PAGE, t: MARGE_PAGE, w: taillePourLogo(largeur, hauteur).largeur, a: 0, intensite: 1, visible: true };
}

/**
 * Les bornes du logo d'en-tête. **Sa demande du 8 décembre : « je veux que le
 * logo soit vraiment sur les bords, il faut me laisser le zoomer encore
 * plus ».** Il va jusqu'au bord du papier et jusqu'à toute sa largeur ; il
 * reste en haut de la page. Le rapport de l'image ne change jamais.
 */
export function bornerTete<T extends PlaceImage>(r: T, rapport: number): T {
  let w = borne(r.w, HAUTEUR_MIN * rapport, LARGEUR_PAGE);
  let b = boite({ ...r, w, h: w / rapport });
  // Sa boîte, tournée comprise, tient dans la largeur et dans la moitié haute.
  const reduction = Math.min(1, LARGEUR_PAGE / b.w, BAS_MAX_EN_TETE / b.h);
  if (reduction < 1) {
    w *= reduction;
    b = boite({ ...r, w, h: w / rapport });
  }
  return {
    ...r,
    w,
    x: r.x + borne(b.x, 0, LARGEUR_PAGE - b.w) - b.x,
    t: r.t + borne(b.t, 0, Math.min(HAUT_MAX_EN_TETE, BAS_MAX_EN_TETE - b.h)) - b.t,
  };
}

/** Le logo d'aujourd'hui, à un demi-centième près : ni texte, ni fond, ni rien de déplacé. */
export function estDuJour(tete: PlaceDuLogo, largeur: number, hauteur: number): boolean {
  const n = placeDuJour(largeur, hauteur);
  return (
    tete.visible &&
    (["x", "t", "w", "a", "intensite"] as const).every((c) => Math.abs(tete[c] - n[c]) < 0.005)
  );
}

/**
 * Le logo tel que le document le pose : sa place réglée, bornée au rapport de
 * l'image qu'il porte AUJOURD'HUI (il a pu en changer depuis), ou la place du
 * jour. La hauteur suit.
 */
export function teteDuDocument(
  places: PlacesDuPapier | null | undefined,
  largeur: number,
  hauteur: number
): PlaceDuLogo & { h: number } {
  if (!places) {
    const jour = placeDuJour(largeur, hauteur);
    // La hauteur de `taillePourLogo`, au bit près : c'est elle qui pousse le nom
    // aujourd'hui.
    return { ...jour, h: taillePourLogo(largeur, hauteur).hauteur };
  }
  const rapport = largeur / hauteur;
  const t = bornerTete(places.tete, rapport);
  return { ...t, h: t.w / rapport };
}

/**
 * Ce que la base rend, relu. **Une valeur qui ne se relit pas retombe sur
 * aujourd'hui** (`null`) : une place abîmée ne doit jamais priver son client
 * du devis, ni lui donner un logo hors de la page. Seules les clés connues
 * passent ; l'angle se ramène, l'intensité se borne à ce que le curseur
 * atteint.
 */
export function lirePlaces(brut: unknown): PlacesDuPapier | null {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) return null;
  const tete = (brut as { tete?: unknown }).tete;
  if (!tete || typeof tete !== "object" || Array.isArray(tete)) return null;
  const { x, t, w, a, intensite, visible } = tete as Record<string, unknown>;
  const nombres = [x, t, w, a, intensite];
  if (!nombres.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  if (typeof visible !== "boolean") return null;
  const [nx, nt, nw, na, ni] = nombres as number[];
  // Hors de la page, ce n'est pas une place qu'il a pu donner : la base a été
  // écrite par autre chose que l'écran.
  if (nw <= 0 || nw > LARGEUR_PAGE * 2 || Math.abs(nx) > LARGEUR_PAGE * 2 || Math.abs(nt) > HAUTEUR_PAGE) return null;
  return {
    tete: { x: nx, t: nt, w: nw, a: angleRamene(na), intensite: borne(ni, OPACITE_MIN, OPACITE_MAX), visible },
  };
}

/**
 * Ce qui s'écrit en base : **la place du jour s'écrit `null`**, comme l'allure
 * par défaut. Ses documents suivent alors la règle d'aujourd'hui si elle
 * bouge un jour, et « Remettre le logo comme aujourd'hui » n'a rien à garder.
 */
export function placesAEcrire(places: PlacesDuPapier | null, largeur: number, hauteur: number): PlacesDuPapier | null {
  const lues = lirePlaces(places);
  if (!lues) return null;
  return estDuJour(lues.tete, largeur, hauteur) ? null : lues;
}

/**
 * LA RÈGLE DE L'EN-TÊTE.
 *
 * Un bloc que le logo touche (dix points autour) passe dessous, avec l'écart
 * qu'il garde aujourd'hui sous la marge ; celui qu'il ne touche pas reste en
 * haut. Les logos sont pris de haut en bas : un bloc passé sous le premier
 * peut toucher un second posé plus bas, et passe alors sous lui aussi.
 *
 * Rend le décalage de chaque bloc, et `bas` : le trait de l'en-tête se pose
 * 8 points dessous, et le corps suit. `basDesPoses` est la part des logos
 * seuls (`null` sans logo) : le PDF mesure ses blocs en les écrivant, et n'a
 * besoin que d'elle.
 *
 * **Le logo du jour rend exactement l'en-tête d'aujourd'hui** : il touche le
 * nom, qui descend de sa hauteur et de dix points (`basDesLogos - 10`), et
 * laisse les références en haut.
 */
export function regleDeLEnTete(
  poses: Boite[],
  gauche: Bloc,
  droite: Bloc
): { dG: number; dD: number; bas: number; basDesPoses: number | null } {
  const triees = [...poses].sort((a, b) => a.t - b.t);
  const touche = (r: Boite, b: Bloc) =>
    r.x < b.x1 + ECART_EN_TETE &&
    r.x + r.w > b.x0 - ECART_EN_TETE &&
    r.t < b.t1 + ECART_EN_TETE &&
    r.t + r.h > b.t0 - ECART_EN_TETE;
  const pousse = (b: Bloc) =>
    triees.reduce(
      (d, r) => (touche(r, { ...b, t0: b.t0 + d, t1: b.t1 + d }) ? Math.max(d, r.t + r.h + ECART_EN_TETE - MARGE_PAGE) : d),
      0
    );
  const dG = pousse(gauche);
  const dD = pousse(droite);
  let basDesPoses: number | null = null;
  for (const r of triees) basDesPoses = Math.max(basDesPoses ?? -Infinity, r.t + r.h + ECART_EN_TETE);
  const bas = Math.max(gauche.t1 + dG, droite.t1 + dD, basDesPoses ?? -Infinity);
  return { dG, dD, bas, basDesPoses };
}

/**
 * LE LOGO DES SERVICES À LA PERSONNE suit le sien (R7232-19 l'exige sur la
 * pièce, la planche ne le montrait pas) : à sa droite, au même haut, à la
 * taille d'aujourd'hui, comme avant ce lot. Le sien au bord droit, il passe à
 * gauche ; plus de place des deux côtés, il passe dessous. Sans logo
 * d'entreprise en tête, il prend la première place du jour.
 *
 * Il n'a pas de réglage : il reste plein et droit, c'est une marque.
 */
export function placeDesServices(
  tete: Boite | null,
  taille: { largeur: number; hauteur: number }
): Boite & { a: 0 } {
  const { largeur: w, hauteur: h } = taille;
  if (!tete) return { x: MARGE_PAGE, t: MARGE_PAGE, w, h, a: 0 };
  const aDroite = tete.x + tete.w + ECART_ENTRE_LOGOS;
  if (aDroite + w <= LARGEUR_PAGE - MARGE_PAGE) return { x: aDroite, t: tete.t, w, h, a: 0 };
  const aGauche = tete.x - ECART_ENTRE_LOGOS - w;
  if (aGauche >= MARGE_PAGE) return { x: aGauche, t: tete.t, w, h, a: 0 };
  return { x: borne(tete.x, 0, LARGEUR_PAGE - w), t: tete.t + tete.h + ECART_ENTRE_LOGOS, w, h, a: 0 };
}

// ─── Les gestes de l'écran « Placer mon logo » ─────────────────────────────
// Purs, comme la règle : l'écran ne fait que lire le doigt et peindre.

/** Le centre d'une image, droite ou tournée (elle tourne autour de lui). */
export function centreDe(r: { x: number; t: number; w: number; h: number }): { x: number; y: number } {
  return { x: r.x + r.w / 2, y: r.t + r.h / 2 };
}

/** Un déplacement tourné de `a` degrés, dans le sens des aiguilles (l'écran). */
export function tourner(dx: number, dy: number, a: number): { x: number; y: number } {
  const c = Math.cos(a * RAD);
  const s = Math.sin(a * RAD);
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

/** Le doigt (x, y) est-il sur l'image, à `marge` près ? Lu dans le repère de l'image tournée. */
export function dansLImage(r: { x: number; t: number; w: number; h: number; a: number }, x: number, y: number, marge = 0): boolean {
  const c = centreDe(r);
  const l = tourner(x - c.x, y - c.y, -r.a);
  return Math.abs(l.x) <= r.w / 2 + marge && Math.abs(l.y) <= r.h / 2 + marge;
}

/**
 * Le coin bas droit du logo, tourné avec lui, ramené sur la page s'il en sort
 * (`marge` du bord) : c'est là que se pose la poignée qui l'agrandit.
 */
export function coinVisible(r: { x: number; t: number; w: number; h: number; a: number }, marge: number): { x: number; y: number } {
  const m = centreDe(r);
  const d = tourner(r.w / 2, r.h / 2, r.a);
  return { x: borne(m.x + d.x, marge, LARGEUR_PAGE - marge), y: borne(m.y + d.y, marge, HAUTEUR_PAGE - marge) };
}

/** Centré sur la largeur du papier, à un demi-point près. */
function estCentre(r: { x: number; w: number }): boolean {
  return Math.abs(r.x + r.w / 2 - LARGEUR_PAGE / 2) < 0.5;
}

/**
 * Le logo agrandi (ou rapetissé) jusqu'à la largeur `voulue`.
 *
 * Pincé à deux doigts, il grandit autour de son centre. Centré sur la page, il
 * le reste et garde son haut. Sinon il grandit depuis son coin opposé, tourné
 * avec lui ; droit, ce coin est celui d'en haut à gauche. **La taille se borne
 * AVANT de placer** : placé d'après la taille voulue, un logo centré arrivé à
 * son plafond se décentrait (vu en jouant la planche).
 */
export function grandirTete<T extends PlaceImage>(r0: T, voulue: number, rapport: number, pince: boolean): T {
  const w = bornerTete({ ...r0, w: voulue }, rapport).w;
  const h = w / rapport;
  const h0 = r0.w / rapport;
  const m0 = centreDe({ ...r0, h: h0 });
  let m: { x: number; y: number };
  if (pince) m = m0;
  else if (estCentre(r0)) {
    m = { x: LARGEUR_PAGE / 2, y: boite({ ...r0, h: h0 }).t + boite({ ...r0, w, h }).h / 2 };
  } else {
    const d0 = tourner(-r0.w / 2, -h0 / 2, r0.a);
    const d = tourner(w / 2, h / 2, r0.a);
    m = { x: m0.x + d0.x + d.x, y: m0.y + d0.y + d.y };
  }
  return bornerTete({ ...r0, w, x: m.x - w / 2, t: m.y - h / 2 }, rapport);
}

/** Les repères que l'aimant allume : le milieu de la page, et les deux marges. */
export type Guides = { centre?: boolean; gauche?: boolean; droite?: boolean };

/**
 * Ce qui s'aimante, c'est la boîte qu'occupe le logo : tourné, c'est elle qui
 * touche la marge ou le bord. Le milieu de la page, les deux marges, et le
 * bord du papier (sa demande : *« vraiment sur les bords »*) l'attirent à
 * `seuil` points.
 */
export function aimanterTete<T extends PlaceImage>(r: T, rapport: number, seuil: number): { place: T; guides: Guides } {
  const guides: Guides = {};
  const b = boite({ ...r, h: r.w / rapport });
  let dx = 0;
  let dt = 0;
  const droite = LARGEUR_PAGE - MARGE_PAGE;
  if (Math.abs(b.x + b.w / 2 - LARGEUR_PAGE / 2) < seuil) {
    dx = LARGEUR_PAGE / 2 - b.w / 2 - b.x;
    guides.centre = true;
  }
  if (Math.abs(b.x - MARGE_PAGE) < seuil) {
    dx = MARGE_PAGE - b.x;
    guides.gauche = true;
  }
  if (Math.abs(droite - (b.x + b.w)) < seuil) {
    dx = droite - b.w - b.x;
    guides.droite = true;
  }
  if (Math.abs(b.x) < seuil) dx = -b.x;
  if (Math.abs(b.x + b.w - LARGEUR_PAGE) < seuil) dx = LARGEUR_PAGE - b.w - b.x;
  if (Math.abs(b.t) < seuil) dt = -b.t;
  return { place: { ...r, x: r.x + dx, t: r.t + dt }, guides };
}

/** La visibilité que donne le curseur, de 0 à 100. */
export function opaciteDuCurseur(v: number): number {
  return OPACITE_MIN + ((OPACITE_MAX - OPACITE_MIN) * borne(v, 0, 100)) / 100;
}

/** Où se pose le curseur pour une visibilité. */
export function curseurDeLOpacite(o: number): number {
  return Math.round(((o - OPACITE_MIN) / (OPACITE_MAX - OPACITE_MIN)) * 100);
}
