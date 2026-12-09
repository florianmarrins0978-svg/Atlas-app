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

/** Entre deux logos posés côte à côte en tête : les siens, et celui des services à la personne. */
export const ECART_ENTRE_LOGOS = 12;

/**
 * **Quatre logos au plus, le sien compris** (sa demande du 9 décembre 2026 :
 * *« faut aussi la possibilité d'ajouter plusieurs logo »*, planche du même
 * jour). Au-delà, le rail qui les choisit ne tient plus sur la largeur d'un
 * téléphone.
 */
export const LOGOS_AU_PLUS = 4;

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
 *
 * `tete` est le sien, le premier (`entreprises.logo_storage_key`) ; `autres`,
 * ceux qu'il a ajoutés (`logos_documents`), sous l'identifiant de leur ligne.
 * **Un logo en plus n'est posé que s'il a sa place ici et qu'elle est
 * allumée** : la facture émise fige donc aussi QUELS logos elle portait, et un
 * logo ajouté après son envoi n'y entre pas. Leur ordre est celui de la table,
 * jamais celui des clés.
 */
export type PlacesDuPapier = { tete: PlaceDuLogo; autres?: Record<string, PlaceDuLogo> };

/** La taille d'une image en pixels, telle que le PDF la lit. */
export type TailleImage = { largeur: number; hauteur: number };

/**
 * Un de ses logos, tel que les écrans le montrent : `id` est celui de sa ligne
 * dans `logos_documents`, `null` pour le sien (le premier) ; `cle`, celle de
 * son image dans le stockage.
 */
export type LogoPose = { id: string | null; cle: string };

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
  return poseDuLogo(places.tete, largeur, hauteur);
}

/** Une place, bornée au rapport de l'image qu'elle porte aujourd'hui ; la hauteur suit. */
function poseDuLogo(place: PlaceDuLogo, largeur: number, hauteur: number): PlaceDuLogo & { h: number } {
  const rapport = largeur / hauteur;
  const t = bornerTete(place, rapport);
  return { ...t, h: t.w / rapport };
}

/**
 * Un logo en plus tel que le document le pose, ou `null` : éteint, ou sans
 * place (ajouté après l'envoi d'une facture, par exemple), il ne se pose pas.
 */
export function autreDuDocument(
  place: PlaceDuLogo | undefined,
  largeur: number,
  hauteur: number
): (PlaceDuLogo & { h: number }) | null {
  return place?.visible ? poseDuLogo(place, largeur, hauteur) : null;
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
  const tete = lirePlace((brut as { tete?: unknown }).tete);
  if (!tete) return null;
  // Les logos en plus : chacun se relit seul, et celui qui ne se relit pas
  // tombe sans emporter les autres (il ne sera simplement pas posé).
  const brutes = (brut as { autres?: unknown }).autres;
  const autres: Record<string, PlaceDuLogo> = {};
  if (brutes && typeof brutes === "object" && !Array.isArray(brutes)) {
    for (const [id, place] of Object.entries(brutes)) {
      if (Object.keys(autres).length >= LOGOS_AU_PLUS - 1) break;
      const lue = estUnIdentifiantDeLogo(id) ? lirePlace(place) : null;
      if (lue) autres[id] = lue;
    }
  }
  return Object.keys(autres).length ? { tete, autres } : { tete };
}

/** L'identifiant d'une ligne de `logos_documents` : rien d'autre ne sert de clé. */
const IDENTIFIANT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ce que l'écran envoie pour désigner un logo en plus : un identifiant, ou rien. */
export function estUnIdentifiantDeLogo(id: unknown): id is string {
  return typeof id === "string" && IDENTIFIANT.test(id);
}

/** Une place de logo relue, ou `null`. Seules les clés connues passent. */
function lirePlace(brut: unknown): PlaceDuLogo | null {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) return null;
  const { x, t, w, a, intensite, visible } = brut as Record<string, unknown>;
  const nombres = [x, t, w, a, intensite];
  if (!nombres.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  if (typeof visible !== "boolean") return null;
  const [nx, nt, nw, na, ni] = nombres as number[];
  // Hors de la page, ce n'est pas une place qu'il a pu donner : la base a été
  // écrite par autre chose que l'écran.
  if (nw <= 0 || nw > LARGEUR_PAGE * 2 || Math.abs(nx) > LARGEUR_PAGE * 2 || Math.abs(nt) > HAUTEUR_PAGE) return null;
  return { x: nx, t: nt, w: nw, a: angleRamene(na), intensite: borne(ni, OPACITE_MIN, OPACITE_MAX), visible };
}

/**
 * La page d'aujourd'hui : le sien à la place du jour, et aucun autre allumé.
 * C'est ce que « Remettre le logo comme aujourd'hui » rend, et ce qui le cache.
 */
export function commeAujourdhui(places: PlacesDuPapier | null, largeur: number, hauteur: number): boolean {
  if (!places) return true;
  return estDuJour(places.tete, largeur, hauteur) && Object.values(places.autres ?? {}).every((p) => !p.visible);
}

/**
 * Ce qui s'écrit en base : **la place du jour s'écrit `null`**, comme l'allure
 * par défaut. Ses documents suivent alors la règle d'aujourd'hui si elle
 * bouge un jour, et « Remettre le logo comme aujourd'hui » n'a rien à garder.
 *
 * **Sauf s'il a des logos en plus, même éteints** : éteints, ils restent dans
 * « Mon logo », et leur place se garde pour le jour où il les rallume.
 */
export function placesAEcrire(places: PlacesDuPapier | null, largeur: number, hauteur: number): PlacesDuPapier | null {
  const lues = lirePlaces(places);
  if (!lues) return null;
  return !lues.autres && estDuJour(lues.tete, largeur, hauteur) ? null : lues;
}

/**
 * LE LOGO QU'IL AJOUTE se pose à droite du dernier logo allumé, à son haut, à
 * la taille du jour (`taillePourLogo`, celle que tout logo prend sans
 * réglage) ; s'il ne tient plus avant la marge, contre elle. Sans logo
 * allumé, il prend la place du jour. `allumes` : les boîtes des logos posés,
 * dans leur ordre.
 */
export function placeDUnNouveau(allumes: Boite[], largeur: number, hauteur: number): PlaceDuLogo {
  const dernier = allumes[allumes.length - 1];
  if (!dernier) return placeDuJour(largeur, hauteur);
  const { largeur: w } = taillePourLogo(largeur, hauteur);
  const x = Math.max(MARGE_PAGE, Math.min(dernier.x + dernier.w + ECART_ENTRE_LOGOS, LARGEUR_PAGE - MARGE_PAGE - w));
  return bornerTete({ x, t: dernier.t, w, a: 0, intensite: 1, visible: true }, largeur / hauteur);
}

/**
 * Les boîtes des logos posés, dans leur ordre (le sien, puis les autres) :
 * celles qui poussent l'en-tête, et après lesquelles un logo ajouté se pose.
 * Un logo éteint, sans place, ou dont l'image ne se lit pas (`taille` nulle)
 * ne compte pas, comme dans le PDF.
 */
export function boitesAllumees(
  places: PlacesDuPapier | null,
  tailles: { id: string | null; taille: TailleImage | null }[]
): Boite[] {
  const boites: Boite[] = [];
  for (const { id, taille } of tailles) {
    if (!taille) continue;
    const pose =
      id === null
        ? (places?.tete.visible ?? true)
          ? teteDuDocument(places, taille.largeur, taille.hauteur)
          : null
        : autreDuDocument(places?.autres?.[id], taille.largeur, taille.hauteur);
    if (pose) boites.push(boite(pose));
  }
  return boites;
}

/**
 * Un logo ajouté entre dans ses places à `place`. Sans places encore (le sien
 * à la place du jour), le sien s'écrit à `teteSiAucune`, sa place du jour :
 * la page ne bouge pas, et le nouveau a désormais où se tenir.
 */
export function avecUnLogoEnPlus(
  places: PlacesDuPapier | null,
  teteSiAucune: PlaceDuLogo,
  id: string,
  place: PlaceDuLogo
): PlacesDuPapier {
  return { tete: places?.tete ?? teteSiAucune, autres: { ...places?.autres, [id]: place } };
}

/**
 * **Changé, un logo garde sa place et sa hauteur ; sa largeur suit l'image**
 * (la planche). Garder la largeur aurait fait d'un logo large remplacé par un
 * carré un carré quatre fois plus haut, qui pousse tout l'en-tête.
 */
export function apresLeChangement(place: PlaceDuLogo, avant: TailleImage, apres: TailleImage): PlaceDuLogo {
  const h = (place.w * avant.hauteur) / avant.largeur;
  const rapport = apres.largeur / apres.hauteur;
  return bornerTete({ ...place, w: h * rapport }, rapport);
}

/**
 * Ses places après le changement d'image d'un logo : le sien (`id` à `null`)
 * ou un logo en plus. Sans places (le sien à la place du jour), rien à
 * garder : la place du jour suit la nouvelle image.
 */
export function apresLeChangementDe(
  places: PlacesDuPapier | null,
  id: string | null,
  avant: TailleImage,
  apres: TailleImage
): PlacesDuPapier | null {
  if (!places) return null;
  if (id === null) return { ...places, tete: apresLeChangement(places.tete, avant, apres) };
  const place = places.autres?.[id];
  return place ? { ...places, autres: { ...places.autres, [id]: apresLeChangement(place, avant, apres) } } : places;
}

/**
 * Ce que deviennent ses places quand un logo part.
 *
 * - un logo en plus (`retire`, son identifiant) : sa place part avec lui ;
 * - le sien (`retire` à `null`) : le suivant (`promu`) devient le premier, là
 *   où il était. Sans suivant, c'est la page d'aujourd'hui (`null`).
 *
 * Un suivant sans place (une base écrite par autre chose que l'écran) n'en a
 * pas à donner : tout revient à aujourd'hui, et les autres s'éteignent.
 */
export function apresLeRetrait(
  places: PlacesDuPapier | null,
  retire: string | null,
  promu: string | null
): PlacesDuPapier | null {
  const lues = lirePlaces(places);
  if (retire !== null) {
    if (!lues?.autres) return lues;
    const reste = sauf(lues.autres, retire);
    return Object.keys(reste).length ? { tete: lues.tete, autres: reste } : { tete: lues.tete };
  }
  const tete = promu ? lues?.autres?.[promu] : undefined;
  if (!promu || !tete || !lues?.autres) return null;
  const reste = sauf(lues.autres, promu);
  return Object.keys(reste).length ? { tete, autres: reste } : { tete };
}

/** Les places des autres, sans celle-là. */
function sauf(autres: Record<string, PlaceDuLogo>, id: string): Record<string, PlaceDuLogo> {
  return Object.fromEntries(Object.entries(autres).filter(([cle]) => cle !== id));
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
 * LE LOGO DES SERVICES À LA PERSONNE suit les siens (R7232-19 l'exige sur la
 * pièce, la planche ne le montrait pas) : à droite du groupe qu'ils forment,
 * au haut du plus haut, à la taille d'aujourd'hui, comme avant ce lot. Un seul
 * logo, c'est lui le groupe. Le groupe au bord droit, il passe à gauche ; plus
 * de place des deux côtés, il passe dessous. Sans logo d'entreprise en tête,
 * il prend la première place du jour.
 *
 * Il n'a pas de réglage : il reste plein et droit, c'est une marque.
 */
export function placeDesServices(siens: Boite[], taille: { largeur: number; hauteur: number }): Boite & { a: 0 } {
  const { largeur: w, hauteur: h } = taille;
  if (!siens.length) return { x: MARGE_PAGE, t: MARGE_PAGE, w, h, a: 0 };
  const x0 = Math.min(...siens.map((b) => b.x));
  const t0 = Math.min(...siens.map((b) => b.t));
  const x1 = Math.max(...siens.map((b) => b.x + b.w));
  const t1 = Math.max(...siens.map((b) => b.t + b.h));
  const aDroite = x1 + ECART_ENTRE_LOGOS;
  if (aDroite + w <= LARGEUR_PAGE - MARGE_PAGE) return { x: aDroite, t: t0, w, h, a: 0 };
  const aGauche = x0 - ECART_ENTRE_LOGOS - w;
  if (aGauche >= MARGE_PAGE) return { x: aGauche, t: t0, w, h, a: 0 };
  return { x: borne(x0, 0, LARGEUR_PAGE - w), t: t1 + ECART_ENTRE_LOGOS, w, h, a: 0 };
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
