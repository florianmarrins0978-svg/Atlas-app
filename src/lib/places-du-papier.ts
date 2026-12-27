import { estUnIdentifiant } from "./identifiant";
import { taillePourLogo } from "./allure-documents";
import { enHexa, familleDe, SES_COULEURS } from "./mise-en-forme";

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

/**
 * Le numéro de page vit sous cette ligne : rien ne s'y pose, et l'écran qui
 * place les logos coupe sa page là.
 */
export const HAUT_DU_PIED_DE_PAGE = HAUTEUR_PAGE - 50;

/** Il ne rapetisse pas sous cette hauteur : plus petit, il ne se lit plus. */
const HAUTEUR_MIN = 16;

/**
 * La visibilité du logo d'en-tête : du très pâle au logo plein, où il part
 * (c'est le devis d'aujourd'hui). Le curseur va de 0 à 100.
 */
const OPACITE_MIN = 0.15;
const OPACITE_MAX = 1;

/**
 * Celle du fond va du presque invisible au franchement marqué (sa demande du
 * 8 décembre : *« encore plus visible »* que les trois intensités d'avant, dont
 * la plus forte valait 0,2). Il part en filigrane.
 */
const OPACITE_FOND_MIN = 0.03;
const OPACITE_FOND_MAX = 0.6;
export const OPACITE_FOND_DU_JOUR = 0.12;

/**
 * Une image posée (le logo, le fond) grandit jusqu'à trois pages par son plus
 * grand côté et peut sortir du papier, qui la coupe. Elle en garde toujours un
 * morceau (`morceauGarde`), pour qu'on puisse la reprendre du doigt.
 *
 * Le logo en a eu besoin le 9 décembre 2026 : *« si je veux couper mon logo en
 * deux parce que je veux le mettre trop en haut, je dois pouvoir »*. Son image
 * porte parfois deux ou trois centimètres de vide autour du dessin ; arrêtée
 * au bord du papier, la boîte laissait le dessin loin du bord.
 *
 * C'est le plus grand côté qui se borne, pas la largeur : borné sur sa
 * largeur, un fond debout montait à douze pages de haut, et sa place sortait
 * de ce que la base relit (`PORTEE`).
 */
const COTE_MAX_IMAGE = 3 * LARGEUR_PAGE;

/**
 * Ce qu'une image garde sur la page, dans un sens : 60 points, ou sa moitié
 * si elle est plus petite. Une garde fixe empêchait un logo de 34 points de
 * haut de toucher le bord du papier ; la moitié, c'est *« couper mon logo en
 * deux »*, à toutes les tailles.
 */
const morceauGarde = (cote: number) => Math.min(60, cote / 2);

/**
 * Au-delà, ce n'est pas une place qu'il a pu donner : la base a été écrite
 * par autre chose que l'écran. Les bornes tiennent toute place à moins de
 * 2 200 points du papier (le centre d'une boîte de trois pages au plus, qui
 * garde un morceau sur la page) ; deux fois `COTE_MAX_IMAGE` les couvre.
 */
const PORTEE = 2 * COTE_MAX_IMAGE;

const FOND_LARGEUR_MIN = 60;

/** Le texte grandit par sa taille, en points ; il s'écrit en 120 signes au plus. */
export const TEXTE_TAILLE_MIN = 6;
export const TEXTE_TAILLE_MAX = 60;
export const TEXTE_LONGUEUR_MAX = 120;

/**
 * **Six textes au plus** (sa demande du 26 décembre 2026 : toute phrase en
 * couleur de son devis reprise, *« si un autre devis arrive avec une phrase en
 * couleur à un autre endroit, il faut qu'il puisse la capter »*). Les devis
 * lus pour la planche en portaient deux ; six laissent de la marge sans que la
 * liste de « Placer mon logo » déborde l'écran.
 */
export const TEXTES_AU_PLUS = 6;

/**
 * Le texte qu'il n'a pas encore réglé : la police du document, à 11 points,
 * dans l'encre. **Aucun mot d'exemple** : la planche en montrait deux lignes,
 * mais un texte inventé partirait sur ses devis (`docs/AGENT.md` §3). Vide, il
 * ne se pose pas sur le papier.
 */
export const STYLE_DU_TEXTE_DU_JOUR: StyleDuTexte = {
  valeur: "",
  famille: "",
  taille: 11,
  gras: false,
  italique: false,
  souligne: false,
  surligne: false,
  aligne: "gauche",
  couleur: SES_COULEURS[0].hexa,
  arc: 0,
};

/**
 * La place d'une image : son coin haut gauche, sa largeur et son angle, comme
 * si elle était droite. Elle tourne autour de son centre ; sa hauteur suit
 * toujours son rapport (`largeur / hauteur` du fichier).
 */
export type PlaceImage = { x: number; t: number; w: number; a: number; intensite: number };

/** Le logo d'en-tête : sa place, et l'interrupteur « En tête de page ». */
export type PlaceDuLogo = PlaceImage & { visible: boolean };

/**
 * LES GENRES DE PAGE d'un document, ceux qu'il choisit pour le fond (sa
 * planche du 16 décembre 2026, `appli/soignee/fond-sur-quelles-pages.html`) :
 * les pages du document lui-même (devis, facture, avoir, contrat), puis les
 * deux annexes du devis, ses conditions générales et le formulaire de
 * rétractation. L'attestation d'assurance n'en est pas : elle part telle que
 * l'assureur l'a émise, sans fond.
 */
export const GENRES_DE_PAGE = ["document", "conditions", "retractation"] as const;
export type GenreDePage = (typeof GENRES_DE_PAGE)[number];
export type PagesDuFond = Record<GenreDePage, boolean>;

/**
 * LE FOND DE PAGE (sa planche du 8 décembre, lot 2) : une image derrière tout
 * le document. `autre` dit laquelle : `false`, son logo (le premier, celui
 * qu'il a aujourd'hui) ; `true`, l'image qu'il a prise pour le fond
 * (`entreprises.fond_storage_key`). `pages` dit sur quels genres de page il
 * va ; **absent, sur toutes** : c'est le fond d'avant le 16 décembre, et celui
 * de toute facture déjà émise.
 */
export type PlaceDuFond = PlaceImage & { visible: boolean; autre: boolean; pages?: PagesDuFond };

/** Ses choix de pages ; un fond qui n'en a pas encore va sur toutes. */
export function pagesDuFond(place: PlaceDuFond): PagesDuFond {
  return place.pages ?? { document: true, conditions: true, retractation: true };
}

/**
 * Le fond va-t-il sur une page de ce genre ? La seule réponse, pour le papier
 * comme pour l'aperçu : allumé, et ce genre-là n'est pas éteint.
 */
export function fondSurLaPage(place: PlaceDuFond | null | undefined, genre: GenreDePage): boolean {
  return !!place?.visible && pagesDuFond(place)[genre];
}

export type Alignement = "gauche" | "centre" | "droite";
/** Le même alignement, écrit pour un écran. */
export const ALIGNEMENT_CSS: Record<Alignement, "left" | "center" | "right"> = { gauche: "left", centre: "center", droite: "right" };

/**
 * LE TEXTE ENCADRÉ (lot 3) : ce qu'il écrit, et comment. `famille` est la clé
 * d'une famille de la mise en forme (`FAMILLES_MISE_EN_FORME`), ou `""` pour
 * celle du document ; `taille` en points ; `arc` de -100 (creusé) à 100
 * (bombé), 0 droit.
 */
export type StyleDuTexte = {
  valeur: string;
  famille: string;
  taille: number;
  gras: boolean;
  italique: boolean;
  souligne: boolean;
  surligne: boolean;
  aligne: Alignement;
  couleur: string;
  arc: number;
};

/**
 * Sa place : le coin haut gauche de sa boîte droite et son angle. Sa largeur
 * et sa hauteur ne s'enregistrent pas : elles se MESURENT sur ce qu'il a écrit
 * (`texte-de-la-page.ts`), la même mesure pour l'écran et pour le papier.
 */
export type PlaceDuTexte = StyleDuTexte & { x: number; t: number; a: number; visible: boolean };

/**
 * Ce qui s'enregistre (`entreprises.doc_places`, figé sur la facture émise).
 *
 * `tete` est le sien, le premier (`entreprises.logo_storage_key`), absent tant
 * qu'il n'a pas de logo ; `autres`, ceux qu'il a ajoutés (`logos_documents`),
 * sous l'identifiant de leur ligne. **Un logo en plus n'est posé que s'il a sa
 * place ici et qu'elle est allumée** : la facture émise fige donc aussi QUELS
 * logos elle portait, et un logo ajouté après son envoi n'y entre pas. Leur
 * ordre est celui de la table, jamais celui des clés. `fond`, le fond de
 * page : absent, il n'y en a pas. `textes`, ses phrases, dans l'ordre où il les
 * a posées ou où la photo de son devis les a lues : absent, il n'y en a pas ;
 * éteint, un texte reste dans la liste pour être rallumé. `supprimes`, ceux
 * qu'il a supprimés, du brouillon seulement (`TexteSupprime`).
 */
export type PlacesDuPapier = {
  tete?: PlaceDuLogo;
  autres?: Record<string, PlaceDuLogo>;
  fond?: PlaceDuFond;
  textes?: PlaceDuTexte[];
  supprimes?: TexteSupprime[];
};

/**
 * UN TEXTE SUPPRIMÉ GARDE « REMETTRE » JUSQU'À « VALIDER » (sa planche du
 * 27 décembre 2026, `appli/soignee/supprimer-un-texte.html`, « oui ça me
 * va », et sa règle du 24 décembre : *« Il faut pouvoir faire marche arrière à
 * chaque fois »*). Supprimé, il quitte `textes`, donc la page et les six
 * places : rien de ce qui pose un texte ne le voit. Il attend ici, avec `rang`,
 * la ligne où il revient, même si l'écran se ferme entre-temps : le brouillon
 * se garde. « Valider » le jette (`sansLesSupprimes`) : un papier validé n'en
 * porte jamais.
 */
export type TexteSupprime = { rang: number; texte: PlaceDuTexte };

/** Ses textes tels que « Placer mon logo » les tient : ceux de la page, et ceux qu'il a supprimés. */
export type SesTextes = { textes: PlaceDuTexte[]; supprimes: TexteSupprime[] };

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
 * Ce qui est posé, déplacé pour que sa boîte `b` (tournée comprise) garde un
 * morceau sur la page : il sort par le haut, la gauche ou la droite, et son
 * haut ne descend pas sous `hautMax`. Un texte sous les lignes ne remonte pas
 * au-dessus de `hautMin` : la moitié haute est à l'en-tête. **Une seule règle pour les images et le
 * texte** : le texte l'a prise le 14 décembre 2026, quand il a voulu le sortir
 * du papier comme son logo.
 */
function garderUnMorceau<T extends { x: number; t: number }>(r: T, b: Boite, hautMax: number, hautMin = morceauGarde(b.h) - b.h): T {
  return {
    ...r,
    x: r.x + borne(b.x, morceauGarde(b.w) - b.w, LARGEUR_PAGE - morceauGarde(b.w)) - b.x,
    t: r.t + borne(b.t, hautMin, hautMax) - b.t,
  };
}

/**
 * Les bornes d'une image posée : son plus grand côté, sa boîte qui garde un
 * morceau sur la page, et le plus bas que son haut puisse descendre, propre à
 * chacune. Le rapport de l'image ne change jamais.
 */
function bornerImage<T extends PlaceImage>(
  r: T,
  rapport: number,
  largeurMin: number,
  hautMax: (hauteurDeLaBoite: number) => number
): T {
  const w = borne(r.w, largeurMin, COTE_MAX_IMAGE * Math.min(1, rapport));
  const b = boite({ ...r, w, h: w / rapport });
  return garderUnMorceau({ ...r, w }, b, hautMax(b.h));
}

/**
 * Les bornes du logo d'en-tête. **Ses demandes du 8 décembre (« je veux que
 * le logo soit vraiment sur les bords, il faut me laisser le zoomer encore
 * plus ») et du 9 (« couper mon logo en deux »).** Il sort du papier par le
 * haut, la gauche ou la droite ; il reste dans l'en-tête, le bas de sa boîte
 * au-dessus du milieu de la page.
 */
export function bornerTete<T extends PlaceImage>(r: T, rapport: number): T {
  return bornerImage(r, rapport, HAUTEUR_MIN * rapport, (h) => Math.min(HAUT_MAX_EN_TETE, BAS_MAX_EN_TETE - h));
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
  if (!places?.tete) {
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
  // Le fond et chaque texte, seuls aussi : abîmé, il n'est pas posé, et le
  // reste demeure où il l'a mis.
  const fond = lireFond((brut as { fond?: unknown }).fond);
  const textes = lireTextes(brut as { textes?: unknown; texte?: unknown });
  const supprimes = lireSupprimes((brut as { supprimes?: unknown }).supprimes);
  const lues: PlacesDuPapier = {
    ...(tete ? { tete } : {}),
    ...(Object.keys(autres).length ? { autres } : {}),
    ...(fond ? { fond } : {}),
    ...(textes.length ? { textes } : {}),
    ...(supprimes.length ? { supprimes } : {}),
  };
  return Object.keys(lues).length ? lues : null;
}

/**
 * Ses textes relus, chacun seul : celui qui ne se relit pas tombe sans emporter
 * les autres.
 *
 * **L'unique texte d'avant le 27 décembre 2026 se lit comme le premier.** Il
 * s'écrivait sous la clé `texte` ; une facture émise fige ses places telles
 * quelles et ne se réécrit jamais (`trg_facture_immuable`, migration 0018) :
 * cette lecture vit donc aussi longtemps que ses factures. Les réglages, eux,
 * passent à `textes` au premier geste qui les réécrit.
 */
function lireTextes(brut: { textes?: unknown; texte?: unknown }): PlaceDuTexte[] {
  const bruts = Array.isArray(brut.textes) ? brut.textes : brut.texte === undefined ? [] : [brut.texte];
  return bruts.flatMap((t) => lireTexte(t) ?? []).slice(0, TEXTES_AU_PLUS);
}

/**
 * Ses textes supprimés relus, chacun seul. **Aucun plafond** : chacun garde
 * « Remettre » jusqu'à « Valider », qui les jette tous (sa règle : *« pouvoir
 * faire marche arrière à chaque fois »*). Un rang va de 0 à `TEXTES_AU_PLUS` :
 * six textes posés, le dernier rang est « après eux ».
 */
function lireSupprimes(brut: unknown): TexteSupprime[] {
  if (!Array.isArray(brut)) return [];
  return brut.flatMap((s) => {
    if (!s || typeof s !== "object") return [];
    const { rang, texte } = s as Record<string, unknown>;
    const lu = lireTexte(texte);
    return lu && typeof rang === "number" && Number.isInteger(rang) && rang >= 0 && rang <= TEXTES_AU_PLUS ? [{ rang, texte: lu }] : [];
  });
}

/**
 * « Supprimer le texte » : il quitte la page et ses six places, et attend
 * « Remettre » à sa ligne (`TexteSupprime`). **Les lignes gardent leur ordre** :
 * à rang égal, `lignesDesTextes` suit l'ordre de la liste, alors il s'y range
 * après ceux qui attendaient au-dessus de lui et avant ceux d'en dessous, qui
 * remontent d'un rang avec les lignes. **Un texte sans aucun mot part sans
 * attendre** : il n'a rien à rendre (`placesAEcrire` y passe aussi).
 */
export function supprimerUnTexte({ textes, supprimes }: SesTextes, i: number): SesTextes {
  const texte = textes[i];
  if (!texte) return { textes, supprimes };
  const dessus = supprimes.filter((s) => s.rang <= i);
  const dessous = supprimes.filter((s) => s.rang > i).map((s) => ({ ...s, rang: s.rang - 1 }));
  return {
    textes: textes.filter((_, j) => j !== i),
    supprimes: [...dessus, ...(texte.valeur.trim() ? [{ rang: i, texte }] : []), ...dessous],
  };
}

/**
 * « Remettre » : le texte revient à sa ligne, tel qu'il était (mots, police,
 * couleur, place, allumé ou éteint). Refusé quand les six places sont prises :
 * il attend qu'une se libère. Ceux qui attendaient sous sa ligne restent sous
 * lui, d'un rang plus bas. `rang` : sa ligne, pour le reprendre sous le doigt.
 */
export function remettreUnTexte({ textes, supprimes }: SesTextes, j: number): (SesTextes & { rang: number }) | null {
  const s = supprimes[j];
  if (!s || textes.length >= TEXTES_AU_PLUS) return null;
  const rang = Math.min(s.rang, textes.length);
  const sousLui = (x: TexteSupprime, k: number) => x.rang > rang || (x.rang === rang && k > j);
  return {
    textes: [...textes.slice(0, rang), s.texte, ...textes.slice(rang)],
    supprimes: supprimes.flatMap((x, k) => (k === j ? [] : [sousLui(x, k) ? { ...x, rang: x.rang + 1 } : x])),
    rang,
  };
}

/** Les lignes de « Placer mon logo », dans l'ordre : chaque supprimé avant le texte de son rang, ou en fin. */
export type LigneDeTexte = { texte: number } | { supprime: number };
export function lignesDesTextes({ textes, supprimes }: SesTextes): LigneDeTexte[] {
  const lignes: LigneDeTexte[] = [];
  for (let i = 0; i <= textes.length; i++) {
    supprimes.forEach((s, j) => {
      if (Math.min(s.rang, textes.length) === i) lignes.push({ supprime: j });
    });
    if (i < textes.length) lignes.push({ texte: i });
  }
  return lignes;
}

/** « Valider » : ce qu'il a supprimé part pour de bon (`TexteSupprime`). */
export function sansLesSupprimes(places: PlacesDuPapier | null): PlacesDuPapier | null {
  if (!places?.supprimes) return places;
  const reste: PlacesDuPapier = { ...places };
  delete reste.supprimes;
  return Object.keys(reste).length ? reste : null;
}

/** Ce que l'écran envoie pour désigner un logo en plus : un identifiant, ou rien. */
export function estUnIdentifiantDeLogo(id: unknown): id is string {
  return typeof id === "string" && estUnIdentifiant(id);
}

/** Une image plus grande que les bornes ne la laissent, ou plus loin du papier. */
function horsDePortee(x: number, t: number, w: number): boolean {
  return w <= 0 || w > COTE_MAX_IMAGE || Math.abs(x) > PORTEE || Math.abs(t) > PORTEE;
}

/** Une place de logo relue, ou `null`. Seules les clés connues passent. */
function lirePlace(brut: unknown): PlaceDuLogo | null {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) return null;
  const { x, t, w, a, intensite, visible } = brut as Record<string, unknown>;
  const nombres = [x, t, w, a, intensite];
  if (!nombres.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  if (typeof visible !== "boolean") return null;
  const [nx, nt, nw, na, ni] = nombres as number[];
  if (horsDePortee(nx, nt, nw)) return null;
  return { x: nx, t: nt, w: nw, a: angleRamene(na), intensite: borne(ni, OPACITE_MIN, OPACITE_MAX), visible };
}

/** Le fond, relu : comme un logo, avec sa visibilité à lui, l'image qu'il porte et ses pages. */
function lireFond(brut: unknown): PlaceDuFond | null {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) return null;
  const { x, t, w, a, intensite, visible, autre } = brut as Record<string, unknown>;
  const nombres = [x, t, w, a, intensite];
  if (!nombres.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  if (typeof visible !== "boolean" || typeof autre !== "boolean") return null;
  const [nx, nt, nw, na, ni] = nombres as number[];
  if (horsDePortee(nx, nt, nw)) return null;
  const lu = { x: nx, t: nt, w: nw, a: angleRamene(na), intensite: borne(ni, OPACITE_FOND_MIN, OPACITE_FOND_MAX), visible, autre };
  if (!("pages" in brut)) return lu;
  const pages = lirePages((brut as { pages: unknown }).pages);
  return pages ? { ...lu, pages } : null;
}

/**
 * Ses choix de pages, relus : les trois genres, chacun un booléen, ou `null`.
 * **Un choix à moitié lu ne se complète pas** : compléter « partout » remettrait
 * le fond sur une page d'où il l'a retiré. Le fond entier n'est alors pas posé,
 * comme une place illisible.
 */
function lirePages(brut: unknown): PagesDuFond | null {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) return null;
  const o = brut as Record<string, unknown>;
  if (!GENRES_DE_PAGE.every((g) => typeof o[g] === "boolean")) return null;
  return { document: o.document as boolean, conditions: o.conditions as boolean, retractation: o.retractation as boolean };
}

const ALIGNEMENTS: readonly Alignement[] = ["gauche", "centre", "droite"];

/**
 * Le texte, relu. **Rien de ce qu'il a écrit ne se corrige en silence** : une
 * valeur qui n'est pas un texte, une famille inconnue, une couleur illisible,
 * et c'est le texte entier qui n'est pas posé. Seule la taille et l'arc se
 * bornent, comme le doigt les borne.
 */
function lireTexte(brut: unknown): PlaceDuTexte | null {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) return null;
  const o = brut as Record<string, unknown>;
  const nombres = [o.x, o.t, o.a, o.taille, o.arc];
  if (!nombres.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  const [x, t, a, taille, arc] = nombres as number[];
  if (Math.abs(x) > LARGEUR_PAGE * 2 || Math.abs(t) > HAUTEUR_PAGE) return null;
  if (typeof o.valeur !== "string" || o.valeur.length > TEXTE_LONGUEUR_MAX) return null;
  if (typeof o.famille !== "string" || (o.famille !== "" && !familleDe(o.famille))) return null;
  const couleur = typeof o.couleur === "string" ? enHexa(o.couleur) : undefined;
  if (!couleur) return null;
  if (!ALIGNEMENTS.includes(o.aligne as Alignement)) return null;
  const drapeaux = [o.visible, o.gras, o.italique, o.souligne, o.surligne];
  if (!drapeaux.every((d) => typeof d === "boolean")) return null;
  const [visible, gras, italique, souligne, surligne] = drapeaux as boolean[];
  return {
    x,
    t,
    a: angleRamene(a),
    visible,
    valeur: o.valeur,
    famille: o.famille,
    taille: borne(taille, TEXTE_TAILLE_MIN, TEXTE_TAILLE_MAX),
    gras,
    italique,
    souligne,
    surligne,
    aligne: o.aligne as Alignement,
    couleur,
    arc: Math.round(borne(arc, -100, 100)),
  };
}

/**
 * La page d'aujourd'hui : le sien à la place du jour, aucun autre allumé, ni
 * fond ni texte. C'est ce que « Remettre le logo comme aujourd'hui » rend, et
 * ce qui le cache.
 */
export function commeAujourdhui(places: PlacesDuPapier | null, largeur: number, hauteur: number): boolean {
  if (!places) return true;
  return (
    (!places.tete || estDuJour(places.tete, largeur, hauteur)) &&
    Object.values(places.autres ?? {}).every((p) => !p.visible) &&
    !places.fond?.visible &&
    !(places.textes ?? []).some((t) => t.visible)
  );
}

/**
 * Ce qui s'écrit en base : **la place du jour s'écrit `null`**, comme l'allure
 * par défaut. Ses documents suivent alors la règle d'aujourd'hui si elle
 * bouge un jour, et « Remettre le logo comme aujourd'hui » n'a rien à garder.
 *
 * **Sauf s'il a des logos en plus, même éteints** : éteints, ils restent dans
 * « Mon logo », et leur place se garde pour le jour où il les rallume.
 */
export function placesAEcrire(places: PlacesDuPapier | null, taille: TailleImage | null): PlacesDuPapier | null {
  const lues = lirePlaces(places);
  if (!lues) return null;
  // **Un texte éteint sans aucun mot ne se garde pas** : il n'a rien à
  // rendre, et chaque « Ajouter un texte » éteint aussitôt laisserait sa ligne
  // vide dans « Placer mon logo », jusqu'à remplir les six. Il part comme un
  // texte supprimé sans mot (`supprimerUnTexte`) : ceux qui attendent sous lui
  // remontent avec les lignes.
  const { textes: tous, supprimes: attendus, ...reste } = lues;
  let ses: SesTextes = { textes: tous ?? [], supprimes: attendus ?? [] };
  for (let i = ses.textes.length - 1; i >= 0; i--) {
    if (!ses.textes[i].visible && !ses.textes[i].valeur.trim()) ses = supprimerUnTexte(ses, i);
  }
  const supprimes = ses.supprimes.length ? { supprimes: ses.supprimes } : {};
  const gardees: PlacesDuPapier = { ...reste, ...(ses.textes.length ? { textes: ses.textes } : {}) };
  // **Un fond ou un texte, même éteints, se gardent** : ce qu'il a écrit et
  // l'image qu'il a choisie l'attendent pour le jour où il les rallume.
  // **La page du jour se décide sans ses supprimés** : « Valider » les jette
  // (`sansLesSupprimes`), et le papier validé doit être celui que ce même
  // geste écrirait sans eux.
  if (gardees.autres || gardees.fond || gardees.textes) return { ...gardees, ...supprimes };
  const duJour = !gardees.tete || (!!taille && estDuJour(gardees.tete, taille.largeur, taille.hauteur));
  const page = duJour ? {} : gardees;
  return Object.keys({ ...page, ...supprimes }).length ? { ...page, ...supprimes } : null;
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
        ? (places?.tete?.visible ?? true)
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
  return { ...places, tete: places?.tete ?? teteSiAucune, autres: { ...places?.autres, [id]: place } };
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
  if (id === null) {
    // Le fond qui porte son logo change d'image avec lui : même largeur, même centre.
    const fond =
      places.fond && !places.fond.autre
        ? fondAvecUneAutreImage(places.fond, avant.largeur / avant.hauteur, apres.largeur / apres.hauteur, false)
        : places.fond;
    return {
      ...places,
      ...(places.tete ? { tete: apresLeChangement(places.tete, avant, apres) } : {}),
      ...(fond ? { fond } : {}),
    };
  }
  const place = places.autres?.[id];
  return place ? { ...places, autres: { ...places.autres, [id]: apresLeChangement(place, avant, apres) } } : places;
}

/**
 * Ce que deviennent ses places quand un logo part.
 *
 * - un logo en plus (`retire`, son identifiant) : sa place part avec lui ;
 * - le sien (`retire` à `null`) : le suivant (`promu`) devient le premier, là
 *   où il était. Sans suivant, c'est la page d'aujourd'hui (`null`), au fond
 *   et aux textes près (supprimés compris) : ils ne dépendent d'aucun logo,
 *   et restent.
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
  if (!lues) return null;
  // Tout ce qui n'est pas un logo reste : ôter les logos, plutôt que nommer
  // ce qui reste, garde aussi ce qu'une page apprendra à porter.
  const autour: PlacesDuPapier = { ...lues };
  delete autour.tete;
  delete autour.autres;
  if (retire !== null) {
    if (!lues.autres) return lues;
    const autres = sauf(lues.autres, retire);
    return { ...autour, ...(lues.tete ? { tete: lues.tete } : {}), ...(Object.keys(autres).length ? { autres } : {}) };
  }
  const tete = promu ? lues.autres?.[promu] : undefined;
  if (!promu || !tete || !lues.autres) return Object.keys(autour).length ? autour : null;
  const autres = sauf(lues.autres, promu);
  return { ...autour, tete, ...(Object.keys(autres).length ? { autres } : {}) };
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
 *
 * **`ensemble` : les deux blocs sont une seule bande** (le devis en cases, sa
 * planche du 27 décembre 2026 : « DEVIS » à gauche, le client à droite, sur la
 * même ligne) ; ce qui pousse l'un pousse l'autre d'autant, jusqu'à ce que
 * plus aucun logo ne touche ni l'un ni l'autre.
 */
export function regleDeLEnTete(
  poses: Boite[],
  gauche: Bloc,
  droite: Bloc,
  ensemble = false
): { dG: number; dD: number; bas: number; basDesPoses: number | null } {
  const triees = [...poses].sort((a, b) => a.t - b.t);
  const touche = (r: Boite, b: Bloc) =>
    r.x < b.x1 + ECART_EN_TETE &&
    r.x + r.w > b.x0 - ECART_EN_TETE &&
    r.t < b.t1 + ECART_EN_TETE &&
    r.t + r.h > b.t0 - ECART_EN_TETE;
  const pousse = (b: Bloc, depart = 0) =>
    triees.reduce(
      (d, r) => (touche(r, { ...b, t0: b.t0 + d, t1: b.t1 + d }) ? Math.max(d, r.t + r.h + ECART_EN_TETE - MARGE_PAGE) : d),
      depart
    );
  let dG = pousse(gauche);
  let dD = pousse(droite);
  // Chaque tour ne fait que descendre, et jamais sous le plus bas des logos :
  // la bande trouve sa place en autant de tours au plus qu'il y a de logos.
  if (ensemble) {
    for (let d = Math.max(dG, dD), avant = -1; d !== avant; ) {
      avant = d;
      d = Math.max(pousse(gauche, d), pousse(droite, d));
      dG = dD = d;
    }
  }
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
  // Les siens peuvent sortir du papier par le haut ; lui reste entier dessus.
  const t = Math.max(t0, 0);
  const aDroite = x1 + ECART_ENTRE_LOGOS;
  if (aDroite + w <= LARGEUR_PAGE - MARGE_PAGE) return { x: aDroite, t, w, h, a: 0 };
  const aGauche = x0 - ECART_ENTRE_LOGOS - w;
  if (aGauche >= MARGE_PAGE) return { x: aGauche, t, w, h, a: 0 };
  return { x: borne(x0, 0, LARGEUR_PAGE - w), t: t1 + ECART_ENTRE_LOGOS, w, h, a: 0 };
}

// ─── Les gestes de l'écran « Placer mon logo » ─────────────────────────────
// Purs, comme la règle : l'écran ne fait que lire le doigt et peindre.

/** Le centre d'une image, droite ou tournée (elle tourne autour de lui). */
export function centreDe(r: { x: number; t: number; w: number; h: number }): { x: number; y: number } {
  return { x: r.x + r.w / 2, y: r.t + r.h / 2 };
}

/**
 * Un déplacement tourné de `a` degrés : dans le sens des aiguilles sur l'écran,
 * où y descend ; dans le sens inverse sur le papier d'un PDF, où y monte
 * (`orientation-image.ts`).
 */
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
  return grandir(r0, voulue, rapport, pince, bornerTete);
}

/** Le fond, agrandi comme un logo, dans ses bornes à lui. */
export function grandirFond<T extends PlaceImage>(r0: T, voulue: number, rapport: number, pince: boolean): T {
  return grandir(r0, voulue, rapport, pince, bornerFond);
}

function grandir<T extends PlaceImage>(
  r0: T,
  voulue: number,
  rapport: number,
  pince: boolean,
  borner: (r: T, rapport: number) => T
): T {
  const w = borner({ ...r0, w: voulue }, rapport).w;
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
  return borner({ ...r0, w, x: m.x - w / 2, t: m.y - h / 2 }, rapport);
}

/**
 * Les repères que l'aimant allume : le milieu de la largeur, les deux marges,
 * et pour le fond le milieu de la hauteur.
 */
export type Guides = { centre?: boolean; gauche?: boolean; droite?: boolean; milieu?: boolean };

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

/** Ce que règle un curseur de visibilité : un logo, ou le fond. */
export type Gamme = "logo" | "fond";
const GAMMES: Record<Gamme, [number, number]> = {
  logo: [OPACITE_MIN, OPACITE_MAX],
  fond: [OPACITE_FOND_MIN, OPACITE_FOND_MAX],
};

/** La visibilité que donne le curseur, de 0 à 100. */
export function opaciteDuCurseur(v: number, gamme: Gamme = "logo"): number {
  const [a, b] = GAMMES[gamme];
  return a + ((b - a) * borne(v, 0, 100)) / 100;
}

/** Où se pose le curseur pour une visibilité. */
export function curseurDeLOpacite(o: number, gamme: Gamme = "logo"): number {
  const [a, b] = GAMMES[gamme];
  return Math.round(((o - a) / (b - a)) * 100);
}

// ─── Le fond de page (lot 2) ───────────────────────────────────────────────

/**
 * Le fond, à sa première pose : au milieu de la largeur, derrière le tableau,
 * en filigrane. Il porte son logo, sauf s'il a pris une image pour lui.
 */
export function fondDuJour(rapport: number, autre = false): PlaceDuFond {
  const w = 360;
  const h = w / rapport;
  return { x: (LARGEUR_PAGE - w) / 2, t: 440 - h / 2, w, a: 0, intensite: OPACITE_FOND_DU_JOUR, visible: true, autre };
}

/** Les bornes du fond : de 60 points de large à trois pages, et il descend jusqu'au bas du papier. */
export function bornerFond<T extends PlaceImage>(r: T, rapport: number): T {
  return bornerImage(r, rapport, FOND_LARGEUR_MIN, (h) => HAUTEUR_PAGE - morceauGarde(h));
}

/**
 * Le fond tel que le document le pose, borné au rapport de l'image qu'il
 * porte aujourd'hui, ou `null` : éteint, il n'est pas sur le papier.
 */
export function fondDuDocument(
  place: PlaceDuFond | undefined,
  largeur: number,
  hauteur: number
): (PlaceDuFond & { h: number }) | null {
  if (!place?.visible) return null;
  const rapport = largeur / hauteur;
  const f = bornerFond(place, rapport);
  return { ...f, h: f.w / rapport };
}

/**
 * **Une autre image pour le fond : même largeur, même centre, son propre
 * rapport** (la planche). C'est aussi ce que fait « Mon logo », qui le
 * rend à son logo.
 */
export function fondAvecUneAutreImage(place: PlaceDuFond, rapportAvant: number, rapportApres: number, autre: boolean): PlaceDuFond {
  const c = centreDe({ ...place, h: place.w / rapportAvant });
  const h = place.w / rapportApres;
  return bornerFond({ ...place, autre, x: c.x - place.w / 2, t: c.y - h / 2 }, rapportApres);
}

/**
 * L'aimant du fond : le milieu de la largeur et celui de la hauteur, et les
 * quatre bords du papier. Les marges ne l'attirent pas : c'est l'en-tête
 * qu'elles bordent, pas lui.
 */
export function aimanterFond<T extends PlaceImage>(r: T, rapport: number, seuil: number): { place: T; guides: Guides } {
  const guides: Guides = {};
  const b = boite({ ...r, h: r.w / rapport });
  let dx = 0;
  let dt = 0;
  if (Math.abs(b.x + b.w / 2 - LARGEUR_PAGE / 2) < seuil) {
    dx = LARGEUR_PAGE / 2 - b.w / 2 - b.x;
    guides.centre = true;
  }
  if (Math.abs(b.t + b.h / 2 - HAUTEUR_PAGE / 2) < seuil) {
    dt = HAUTEUR_PAGE / 2 - b.h / 2 - b.t;
    guides.milieu = true;
  }
  if (Math.abs(b.x) < seuil) dx = -b.x;
  if (Math.abs(b.x + b.w - LARGEUR_PAGE) < seuil) dx = LARGEUR_PAGE - b.w - b.x;
  if (Math.abs(b.t) < seuil) dt = -b.t;
  if (Math.abs(b.t + b.h - HAUTEUR_PAGE) < seuil) dt = HAUTEUR_PAGE - b.h - b.t;
  return { place: { ...r, x: r.x + dx, t: r.t + dt }, guides };
}

// ─── Le texte encadré (lot 3) ──────────────────────────────────────────────

/**
 * Ce que mesure le texte composé à un point de taille (`texte-de-la-page.ts`) :
 * sa boîte vaut `w × h` fois la taille, et `(x0, y0)` est son coin dans la
 * composition. Une seule mesure, pour l'écran et pour le papier.
 */
export type Mesure = { x0: number; y0: number; w: number; h: number };

/** Sa boîte droite, à sa taille : celle qui touche l'en-tête, se borne et s'aimante. */
export function boiteDuTexte(r: PlaceDuTexte, u: Mesure): { x: number; t: number; w: number; h: number; a: number } {
  return { x: r.x, t: r.t, w: u.w * r.taille, h: u.h * r.taille, a: r.a };
}

/**
 * **En haut, il est de l'en-tête ; en bas, il est sous les lignes** (sa demande
 * du 26 décembre 2026 : *« une phrase en vert sous les lignes du devis […] il
 * faut la reprendre aussi »*). Le milieu de sa boîte le dit. En haut, il pousse
 * l'en-tête comme un logo (`regleDeLEnTete`) ; en bas, il se pose sous le
 * total (`sousLeTotal`). Le milieu de la page n'est qu'aux lignes.
 */
export function estSousLesLignes(b: Boite): boolean {
  return b.t + b.h / 2 > HAUTEUR_PAGE / 2;
}

/**
 * SES TEXTES SOUS LES LIGNES SE POSENT SOUS LE TOTAL (sa réponse du
 * 27 décembre 2026 : *« La phrase sous le total mais de toute façon
 * l'utilisateur peux la déplacer et la mettre où il voudra »*).
 *
 * Ils sont de la page qui porte le total. **Sous le total, c'est sous le
 * pied qui le suit** (`basDuPied`, en points depuis le haut) : ses modalités,
 * ses mentions et le cadre de signature viennent après le total, et une
 * phrase posée entre eux passerait dessus. Plus bas que le pied, ils gardent
 * la place qu'il leur a donnée ; plus haut, ils descendent ensemble sous lui,
 * à `ECART_EN_TETE`, sans changer de place entre eux : deux phrases l'une
 * sous l'autre ne se recouvrent jamais.
 * Ils ne passent jamais sur le numéro de page (`HAUT_DU_PIED_DE_PAGE`) ;
 * `tiennent` dit s'ils ont trouvé leur place sous le total, sans quoi le
 * total les emmène à la page suivante (`document-commun.ts`).
 */
export function sousLeTotal(boites: readonly Boite[], basDuPied: number): { decalage: number; tiennent: boolean } {
  const enBas = boites.filter(estSousLesLignes);
  if (enBas.length === 0) return { decalage: 0, tiennent: true };
  const voulu = Math.max(0, basDuPied + ECART_EN_TETE - Math.min(...enBas.map((b) => b.t)));
  const reste = Math.max(0, HAUT_DU_PIED_DE_PAGE - Math.max(...enBas.map((b) => b.t + b.h)));
  return { decalage: Math.min(voulu, reste), tiennent: voulu <= reste };
}

/**
 * Les bornes du texte : de 6 à 60 points, jamais plus large que le papier, et
 * il se pose comme le logo (`garderUnMorceau`) : hors du papier par le haut,
 * la gauche ou la droite s'il le veut (*« le sortir du cadre s'il faut, pour
 * n'en voir que la moitié »*, 14 décembre 2026). En haut, il reste dans
 * l'en-tête ; en bas, entre le milieu de la page et le numéro de page.
 */
export function bornerTexte(r: PlaceDuTexte, u: Mesure): PlaceDuTexte {
  const rapport = u.w / u.h;
  let taille = borne(r.taille, TEXTE_TAILLE_MIN, TEXTE_TAILLE_MAX);
  let b = boite({ ...r, w: u.w * taille, h: (u.w * taille) / rapport });
  const enBas = estSousLesLignes(b);
  const hauteurMax = enBas ? HAUT_DU_PIED_DE_PAGE - HAUTEUR_PAGE / 2 : BAS_MAX_EN_TETE;
  const reduction = Math.min(1, LARGEUR_PAGE / b.w, hauteurMax / b.h);
  if (reduction < 1) {
    taille *= reduction;
    b = boite({ ...r, w: u.w * taille, h: (u.w * taille) / rapport });
  }
  return enBas
    ? garderUnMorceau({ ...r, taille }, b, HAUT_DU_PIED_DE_PAGE - b.h, HAUTEUR_PAGE / 2)
    : garderUnMorceau({ ...r, taille }, b, Math.min(HAUT_MAX_EN_TETE, BAS_MAX_EN_TETE - b.h));
}

/** Ce qui se pose sur le papier : allumé ET écrit. Un texte vide ne pousse rien. */
export function texteDuDocument(
  place: PlaceDuTexte | undefined,
  u: Mesure
): (PlaceDuTexte & { w: number; h: number }) | null {
  if (!place?.visible || !place.valeur.trim()) return null;
  const r = bornerTexte(place, u);
  return { ...r, w: u.w * r.taille, h: u.h * r.taille };
}

/**
 * Sa première place : à droite du premier logo posé, à mi-hauteur de lui ;
 * sans logo, sur les marges. `rang` textes déjà posés : il passe sous eux,
 * d'une ligne chacun, pour ne pas en cacher un. Éteint : il s'allume par son
 * interrupteur.
 */
export function texteNeuf(style: StyleDuTexte, u: Mesure, premier: Boite | null, rang: number): PlaceDuTexte {
  const h = u.h * style.taille;
  const x = premier ? premier.x + premier.w + ECART_ENTRE_LOGOS : MARGE_PAGE;
  const t = (premier ? premier.t + premier.h / 2 - h / 2 : MARGE_PAGE) + rang * (h + ECART_EN_TETE);
  return bornerTexte({ ...style, x, t, a: 0, visible: false }, u);
}

/**
 * **Ce qui change l'écrit garde son ancre** : le bord qu'il suit (gauche,
 * milieu ou droite de son alignement), en haut, tourné avec lui. Un mot ajouté
 * allonge la ligne de ce côté-là, sans faire sauter la boîte. L'arc, lui, se
 * courbe autour du milieu de la boîte (`"milieu"`).
 */
export function restylerTexte(
  r0: PlaceDuTexte,
  u0: Mesure,
  r1: PlaceDuTexte,
  u1: Mesure,
  ancrage: Alignement | "milieu"
): PlaceDuTexte {
  const w0 = u0.w * r0.taille;
  const h0 = u0.h * r0.taille;
  const w1 = u1.w * r1.taille;
  const h1 = u1.h * r1.taille;
  const ancre = (w: number, h: number) =>
    tourner({ gauche: -w / 2, centre: 0, droite: w / 2, milieu: 0 }[ancrage], ancrage === "milieu" ? 0 : -h / 2, r0.a);
  const c0 = centreDe({ x: r0.x, t: r0.t, w: w0, h: h0 });
  const d0 = ancre(w0, h0);
  const d1 = ancre(w1, h1);
  return bornerTexte({ ...r1, a: r0.a, x: c0.x + d0.x - d1.x - w1 / 2, t: c0.y + d0.y - d1.y - h1 / 2 }, u1);
}

/** Le texte vu comme une image : sa largeur, et le rapport de sa boîte. */
function enImage(r: PlaceDuTexte, u: Mesure): PlaceImage {
  return { x: r.x, t: r.t, w: u.w * r.taille, a: r.a, intensite: 1 };
}

/** Le texte agrandi : sa taille suit la largeur voulue, comme un logo. */
export function grandirTexte(r0: PlaceDuTexte, u: Mesure, voulue: number, pince: boolean): PlaceDuTexte {
  const borner = (i: PlaceImage) => enImage(bornerTexte({ ...r0, x: i.x, t: i.t, a: i.a, taille: i.w / u.w }, u), u);
  const i = grandir(enImage(r0, u), voulue, u.w / u.h, pince, borner);
  return { ...r0, x: i.x, t: i.t, a: i.a, taille: i.w / u.w };
}

/**
 * L'aimant du texte : le milieu de la largeur, les côtés et le haut du papier,
 * comme le fond (la planche). Les marges, elles, n'attirent que les logos.
 * **Le milieu de la hauteur ne l'attire pas** : c'est la ligne qui sépare
 * l'en-tête de ce qui est sous les lignes (`estSousLesLignes`), et un texte du
 * bas aimanté dessus sauterait dans l'en-tête. Le bas du papier, il ne
 * l'atteint pas : le numéro de page est dessous.
 */
export function aimanterTexte(r: PlaceDuTexte, u: Mesure, seuil: number): { place: PlaceDuTexte; guides: Guides } {
  const { place, guides } = aimanterFond(enImage(r, u), u.w / u.h, seuil);
  const b = boite(boiteDuTexte(r, u));
  return {
    place: { ...r, x: place.x, t: Math.abs(b.t) < seuil ? r.t - b.t : r.t },
    guides: { ...(guides.centre ? { centre: true } : {}) },
  };
}
