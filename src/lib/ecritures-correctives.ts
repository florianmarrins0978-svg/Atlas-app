import { jourNumerique } from "./jour";
import { avantLeDossier, dansLeDossier, type FenetreDuDossier } from "./pour-mon-comptable";

/**
 * CE QU'UN DOSSIER SUIVANT CORRIGE D'UN DOSSIER ARRÊTÉ (migration 0237).
 *
 * Sa décision du 15 décembre 2026 : un règlement retiré après l'arrêt du
 * dossier qui l'a rangé s'annule au dossier suivant, daté du jour du retrait.
 * Le dossier arrêté ne change pas : son comptable l'a, et l'importe tel quel.
 *
 * Trois écritures, et seulement celles-là :
 *
 * | | ce qui avait été rangé | ce que le dossier suivant écrit |
 * |---|---|---|
 * | `especes-annulees` | un règlement en espèces, à la caisse | la caisse rend les espèces, le client les redoit |
 * | `virement-retire` | un virement relié à une facture | le virement quitte le client pour le compte d'attente |
 * | `virement-note` | le même virement, retiré | il sort du compte d'attente pour la facture qu'il paie |
 *
 * La TVA suit le règlement, comme au FEC qui l'avait rangé : aux encaissements,
 * celle qu'il rendait due repasse en attente quand il part, et redevient due
 * quand il revient. Un chèque ou une carte notés à la main n'ont rien écrit au
 * FEC (c'est leur ligne de banque qui écrit) : leur retrait ne corrige rien.
 *
 * Un virement retiré va au compte d'attente, pas à la banque : l'argent est
 * bien arrivé, le relevé le dit. Ce qui ne se sait plus, c'est ce qu'il paie.
 */
export type GenreDeCorrection = "especes-annulees" | "virement-retire" | "virement-note";

export type Correction = {
  genre: GenreDeCorrection;
  /** Le jour du geste : l'écriture en porte la date. */
  jour: string;
  saisieLe: Date;
  facture: string;
  client: string;
  /** En centimes : le règlement en espèces, ou la ligne de banque entière du virement. */
  montant: number;
  /** En centimes : la TVA qu'il rendait due aux encaissements. */
  tva: number;
  /** Ce qui avait été rangé : le règlement en espèces, ou la ligne de banque. */
  jourDOrigine: string;
  saisieDOrigine: Date | null;
  cleVirement: string | null;
};

/** Les corrections que ce dossier reçoit : celles saisies pendant lui, comme toute saisie. */
export function correctionsDuDossier(toutes: readonly Correction[], fenetre: FenetreDuDossier): Correction[] {
  return toutes.filter((c) => dansLeDossier(fenetre, c.jour, c.saisieLe));
}

/**
 * Ce que la caisse du dossier doit reprendre de ce qui le précède : des
 * espèces rangées par un dossier d'avant, puis retirées, et dont l'annulation
 * n'est pas encore passée. Elles sont sorties des règlements (le retrait les
 * déplace), mais la caisse les a encore jusqu'à leur annulation.
 */
export function especesEncoreEnCaisse(toutes: readonly Correction[], fenetre: FenetreDuDossier): number {
  return toutes
    .filter((c) => c.genre === "especes-annulees" && avantLeDossier(fenetre, c.jourDOrigine, c.saisieDOrigine) && !avantLeDossier(fenetre, c.jour, c.saisieLe))
    .reduce((s, c) => s + c.montant, 0);
}

/** Ce qui sort de la caisse dans ce dossier : les espèces annulées, au jour de leur annulation. */
export function sortiesDeCaisse(duDossier: readonly Correction[]): { jour: string; montant: number }[] {
  return duDossier.filter((c) => c.genre === "especes-annulees").map((c) => ({ jour: c.jour, montant: -c.montant }));
}

/**
 * Un « oui » sur la ligne d'un dossier arrêté ne passe que si son virement a
 * été mis au compte d'attente et n'en est pas encore sorti. Sinon, l'arrêté
 * l'a rangé autrement (un motif, ou déjà cette facture) : le relier écrirait
 * une sortie d'attente que rien n'a remplie.
 */
export function attendSaFacture(toutes: readonly Correction[], cleVirement: string): boolean {
  const de = (genre: GenreDeCorrection) => toutes.filter((c) => c.cleVirement === cleVirement && c.genre === genre).length;
  return de("virement-retire") > de("virement-note");
}

/** Le libellé de l'écriture : ce qu'elle corrige, et de quand. */
export function libelleDeLaCorrection(c: Pick<Correction, "genre" | "jourDOrigine" | "facture" | "client">): string {
  const du = jourNumerique(c.jourDOrigine);
  if (c.genre === "especes-annulees") return `Annulation du règlement en espèces du ${du}, ${c.client}`;
  if (c.genre === "virement-retire") return `Virement du ${du} retiré de la facture ${c.facture}, ${c.client}`;
  return `Virement du ${du} noté sur la facture ${c.facture}, ${c.client}`;
}
