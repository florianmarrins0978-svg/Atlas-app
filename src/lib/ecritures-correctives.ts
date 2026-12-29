import { cleDuMoyen, type CleDuMoyen, type MouvementDeCaisse } from "./dossier-du-comptable";
import type { MoyenDePaiement } from "./acomptes-facture";
import type { CeQueLOnFacture } from "./cadre-de-facturation";
import { avantLeDossier, dansLeDossier, type Arret, type FenetreDuDossier } from "./pour-mon-comptable";

/**
 * UN RÈGLEMENT RETIRÉ APRÈS L'ARRÊT DU DOSSIER QUI L'A RANGÉ (migration 0252).
 *
 * Sa décision du 15 décembre 2026 : il ne se refuse pas, il s'annule au
 * dossier suivant, daté du jour du retrait. Le dossier arrêté ne change pas :
 * son comptable l'a, et l'a peut-être importé.
 *
 * **L'annulation reprend l'argent là où il est maintenant**
 * (`annulationDuReglement`) : le client redoit, et le compte de son moyen rend
 * (530, 5112, 5115, 512, 471) ; quand une ligne de banque rangée l'avait
 * apporté, l'argent bien arrivé attend au 471 ce qu'il paie.
 *
 * Le compte d'attente se vide quand la ligne reçoit sa vraie réponse : le
 * règlement qu'elle apporte alors entre par lui (`entreeDuReglement`). La TVA
 * suit, aux encaissements : celle que le règlement rendait due repasse en
 * attente, et redevient due avec le suivant.
 *
 * **Avant le 16 décembre 2026, seuls les espèces et les lignes de banque
 * écrivaient un encaissement** (`REGLE_DU_REGLEMENT_NOTE`) : un chèque noté
 * à la main dans un dossier arrêté avant elle n'y est pas, et son retrait n'a
 * rien à annuler. Sa ligne de banque l'écrit quand elle arrive
 * (`entreParSaLigne`), comme le faisait l'ancienne règle.
 */

/**
 * L'instant où le règlement noté est devenu la seule source d'un encaissement
 * (commit 1fb10651c, « Faire du paiement noté la seule source d'un
 * encaissement », poussé sur `main` à cet instant). Un dossier arrêté avant
 * lui n'écrivait que les espèces et les lignes de banque. Son espace a pu
 * servir l'ancien code quelques minutes de plus : un dossier arrêté dans ces
 * minutes se lirait à tort de la nouvelle règle, ce qu'aucune trace ne permet
 * de distinguer.
 */
export const REGLE_DU_REGLEMENT_NOTE = new Date("2026-12-16T06:42:04Z");

/** Ce qu'un dossier arrêté écrivait d'un règlement noté rangé chez lui, sans compter sa ligne de banque. */
function ecritLeReglement(arret: Arret, moyen: MoyenDePaiement | null): boolean {
  return arret.arreteLe >= REGLE_DU_REGLEMENT_NOTE || moyen === "especes";
}

/**
 * Ce que le dossier arrêté qui range la ligne de banque d'un règlement en a
 * fait (`arret`, rien si elle n'est rangée nulle part), et si l'argent de
 * cette ligne attend au 471 pour lui (`ligneDuReglement`).
 */
export type LigneDuReglement = { arret: Arret | null; enAttente: boolean };

/**
 * La ligne de banque qui apporte un règlement, lue pour lui. Rangée par un
 * dossier arrêté, son argent l'attend au 471 quand l'arrêté ne l'a pas écrite
 * pour ce règlement : l'annulation d'un règlement qu'elle apportait l'y a mis
 * (`ligneEnAttente`), ou le règlement lui a été relié après l'arrêt. Une ligne
 * figée ne reçoit de « oui » qu'en attente (`refusDuOuiApresLArret`) : celle
 * reliée après est une ligne que son comptable a rejetée, qu'elle reclasse en
 * la voyant « corrigée ». L'arrêté l'avait rangée autrement (un motif, une
 * catégorie), et le compte du moyen compterait deux fois son argent.
 *
 */
export function ligneDuReglement(
  ligne: { arret: Arret | null; virementId: string; relieeLe: Date | null } | null,
  corrections: readonly Pick<Correction, "virementId" | "compte">[]
): LigneDuReglement {
  if (ligne === null || ligne.arret === null) return { arret: null, enAttente: false };
  return { arret: ligne.arret, enAttente: relieeApresLArret(ligne.arret, ligne.relieeLe) || ligneEnAttente(corrections, ligne.virementId) };
}

/**
 * Le lien d'une ligne rangée à son règlement, posé après l'arrêt qui la
 * range : l'arrêté ne le porte pas. Il entre par le 471 (`ligneDuReglement`),
 * et « Annuler » le défait sans rien retoucher de l'arrêté.
 * Un virement relié sans date gardée l'a été avant l'arrêt : la date de la
 * réponse se garde depuis que la question existe.
 */
export function relieeApresLArret(arret: Arret | null, relieeLe: Date | null): boolean {
  return arret !== null && relieeLe !== null && relieeLe > arret.arreteLe;
}

/** L'ancienne règle écrivait l'encaissement par la ligne ; la nouvelle, seulement sa remise (`montantRemis`). */
const ecritLEncaissement = (ligne: Arret) => ligne.arreteLe < REGLE_DU_REGLEMENT_NOTE;

/**
 * **Par où entre un règlement du dossier en cours** : le compte de son moyen,
 * comme tout règlement noté. Sauf quand sa ligne de banque est déjà dans un
 * dossier arrêté :
 *
 * | sa ligne rangée | il entre |
 * |---|---|
 * | son argent attend au 471 (un règlement annulé avant lui, ou relié après l'arrêt) | par le 471, qu'il vide |
 * | arrêtée sous la règle : elle a écrit sa remise, depuis le compte du moyen | par le compte de son moyen, qui la couvre |
 * | arrêtée avant la règle : elle a écrit l'encaissement | pas du tout (`null`) : il entrerait deux fois |
 */
export function entreeDuReglement(moyen: MoyenDePaiement | null, ligne: LigneDuReglement): CleDuMoyen | null {
  if (ligne.arret === null) return cleDuMoyen(moyen);
  if (ligne.enAttente) return "aClasser";
  return ecritLEncaissement(ligne.arret) ? null : cleDuMoyen(moyen);
}

/**
 * **L'annulation d'un règlement retiré** : ce qu'elle reprend, et où l'argent
 * attend maintenant (`compte`). Rien (`null`) quand aucun dossier arrêté ne l'a
 * écrit. Le client redoit ce qu'un dossier arrêté lui a compté ; quand seule
 * sa ligne de banque l'avait écrit, sous la règle, elle n'en avait écrit que
 * la remise : le compte de son moyen la reprend (`reprise`), et le client,
 * à qui rien n'a été compté, ne redoit rien.
 *
 * | rangé, et écrit (`arret`) | sa ligne | l'annulation |
 * |---|---|---|
 * | oui | rangée nulle part | le client redoit, le compte du moyen rend |
 * | oui | rangée | le client redoit, l'argent bien arrivé attend au 471 |
 * | non | rangée sous la règle, sans attente | le compte du moyen reprend la remise, le 471 l'attend |
 * | non | rangée avant la règle, sans attente | le client redoit (la ligne avait écrit l'encaissement), le 471 attend |
 * | non | rangée, son argent déjà au 471 | rien : le règlement qui l'en sortait n'est écrit nulle part |
 */
export function annulationDuReglement(
  arret: Arret | null,
  moyen: MoyenDePaiement | null,
  ligne: LigneDuReglement
): { compte: CleDuMoyen; reprise: CleDuMoyen | null } | null {
  if (arret !== null && (ecritLeReglement(arret, moyen) || ligne.arret !== null)) {
    return { compte: ligne.arret !== null ? "aClasser" : cleDuMoyen(moyen), reprise: null };
  }
  if (arret !== null || ligne.arret === null || ligne.enAttente) return null;
  return { compte: "aClasser", reprise: ecritLEncaissement(ligne.arret) ? null : cleDuMoyen(moyen) };
}

/**
 * **Remis, un règlement rangé par un dossier arrêté rentre au dossier en
 * cours quand l'arrêté ne le porte plus** : retiré avant l'arrêt, celui-ci
 * l'a manqué ; retiré après, son annulation l'a repris au dossier suivant.
 * Retiré après l'arrêt sans annulation (avant la migration 0252, ou sous
 * l'ancienne règle qui ne l'écrivait pas), il reste à sa première saisie :
 * l'arrêté le porte, ou sa ligne l'écrira (`entreParSaLigne`). L'annulation
 * est celle de CE rangement : sa saisie d'origine est celle du règlement.
 */
export function rentreAuDossierEnCours(
  arret: Arret | null,
  retrait: { reglementId: string; retireLe: Date; saisiLe: Date },
  corrections: readonly Pick<Correction, "reglementId" | "saisieDOrigine">[]
): boolean {
  if (arret === null) return false;
  if (retrait.retireLe < arret.arreteLe) return true;
  return corrections.some((c) => c.reglementId === retrait.reglementId && c.saisieDOrigine.getTime() === retrait.saisiLe.getTime());
}

/**
 * Un règlement rangé par un dossier arrêté sous l'ancienne règle, qui ne l'a
 * pas écrit : sa ligne de banque l'écrit quand elle arrive, par la banque. Sans
 * cela, la ligne ferait passer à la banque un chèque que le 5112 n'a jamais
 * reçu, et sa TVA ne deviendrait jamais due au FEC.
 */
export function entreParSaLigne(arret: Arret | null, moyen: MoyenDePaiement | null): boolean {
  return arret !== null && !ecritLeReglement(arret, moyen);
}

/** Une annulation notée, telle que le dossier qui la reçoit la lit. Montants en centimes. */
export type Correction = {
  reglementId: string;
  /** Le jour du geste : l'écriture en porte la date. */
  jour: string;
  saisieLe: Date;
  facture: string;
  client: string;
  moyen: MoyenDePaiement | null;
  numero: string | null;
  compte: CleDuMoyen;
  /**
   * Le compte qui reprend l'argent à la place du client : la remise qu'une
   * ligne rangée avait faite d'un règlement qu'aucun dossier arrêté n'a écrit
   * (`annulationDuReglement`). Rien : le client, qui redoit.
   */
  reprise: CleDuMoyen | null;
  montant: number;
  /** La TVA qu'il rendait due aux encaissements ; celle qu'il avait figée, pour un acompte. */
  tva: number;
  /**
   * Ce que porte la facture qu'il payait (`FactureDuDossier`) : celle d'une
   * vente n'a jamais attendu le paiement, rien n'y repasse. `null` : une
   * facture d'avant la migration 0262, ou un acompte sur son devis.
   */
  categorie: CeQueLOnFacture | null;
  /**
   * Un acompte que sa facture n'a pas repris dans un dossier arrêté : la base
   * qu'il avait mise au 4191, d'où il sort. `null` : un règlement, par le 411.
   */
  acompteHt: number | null;
  /**
   * Un acompte qu'aucune facture n'avait repris : `facture` porte le numéro de
   * son devis (0255), pas celui d'une facture.
   */
  surSonDevis: boolean;
  /** Ce que l'arrêté avait rangé : son jour et sa saisie. */
  jourDOrigine: string;
  saisieDOrigine: Date;
  virementId: string | null;
};

/** Les annulations que ce dossier reçoit : celles saisies pendant lui, comme toute saisie. */
export function correctionsDuDossier(toutes: readonly Correction[], fenetre: FenetreDuDossier): Correction[] {
  return toutes.filter((c) => dansLeDossier(fenetre, c.jour, c.saisieLe));
}

/**
 * Ce que les annulations font à la caisse avant ce dossier : les espèces
 * qu'un dossier arrêté avait reçues (elles ont quitté les règlements au
 * retrait, la caisse les avait pourtant), et ce que leur annulation y a
 * repris, chacune rangée par le dossier de sa saisie (`caisseAvant`).
 */
export function caisseDesAnnulations(toutes: readonly Correction[], fenetre: FenetreDuDossier): { recues: (MouvementDeCaisse & { saisiLe: Date })[]; reprises: (MouvementDeCaisse & { saisiLe: Date })[] } {
  const especes = toutes.filter((c) => c.compte === "caisse");
  return {
    recues: especes.filter((c) => avantLeDossier(fenetre, c.jourDOrigine, c.saisieDOrigine)).map((c) => ({ jour: c.jourDOrigine, montant: c.montant, saisiLe: c.saisieDOrigine })),
    reprises: especes.filter((c) => avantLeDossier(fenetre, c.jour, c.saisieLe)).map((c) => ({ jour: c.jour, montant: c.montant, saisiLe: c.saisieLe })),
  };
}

/**
 * Un « oui » sur une ligne figée par un dossier arrêté ne passe que si son
 * argent attend au compte d'attente : l'annulation d'un règlement qu'elle
 * apportait l'y a mis. Sinon l'arrêté l'a rangée autrement (un motif, une
 * autre facture), et la relier écrirait un encaissement que la banque ne
 * porte pas.
 */
export function ligneEnAttente(toutes: readonly Pick<Correction, "virementId" | "compte">[], virementId: string): boolean {
  return toutes.some((c) => c.virementId === virementId && c.compte === "aClasser");
}
