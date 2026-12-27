import { deOuD } from "./contrats-entretien";
import { duMois, finDuMois } from "./dates-du-mois";
import { resteALaFin, type CleDuMoyen, type FactureDuDossier } from "./dossier-du-comptable";
import type { Correction } from "./ecritures-correctives";
import { enEuros } from "./euros";
import { moyenDuReglement } from "./fec-import";
import { duJourAuJour, duJourAuJourEnEntier, jourNumerique, moisEtAnnee } from "./jour";
import { arretQuiRange, connuALaFin, type Arret, type FenetreDuDossier } from "./pour-mon-comptable";

/**
 * LES ANNULATIONS, TELLES QUE LE REGISTRE DES VENTES LES MONTRE. Son choix du
 * 22 décembre 2026 (planche `appli/soignee/annulations-sur-le-pdf.html`, C) :
 * un tableau sous les factures, et sa ligne au sommaire. Le FEC et l'Excel les
 * portaient déjà ; le PDF les taisait, et l'aperçu avec lui.
 *
 * Elles se lisent avec les ventes parce que c'est la facture qui change : le
 * client redoit. Ce n'est pas une dépense, et aucune page de compte ne les
 * porte.
 */
export type AnnulationAuRegistre = {
  facture: string;
  /** Le jour du retrait : celui de l'écriture. */
  jour: string;
  client: string;
  /** « Acompte par chèque, dossier de novembre » : ce qui est annulé, et où le comptable le retrouve. */
  quoi: string;
  /** Le compte qui rend l'argent, tel que Réglages le numérote. */
  compte: string;
  /** En centimes, positif. */
  montant: number;
  /** Ce que la facture doit à la fin du dossier, comme au registre ; `null` : pas encore de facture (`dite`). */
  reste: number | null;
};

/**
 * « dossier de novembre », « dossier du 1ᵉʳ au 15 novembre » : le dossier
 * arrêté, tel qu'on le nomme depuis un autre. L'année s'écrit quand l'arrêté
 * n'est pas de celle du retrait.
 */
export function nomDuDossierArrete(a: { du: string; au: string }, jourDuRetrait: string): string {
  const memeAnnee = a.du.slice(0, 4) === jourDuRetrait.slice(0, 4) && a.au.slice(0, 4) === jourDuRetrait.slice(0, 4);
  const mois = a.du.slice(0, 7);
  if (a.du === `${mois}-01` && a.au === finDuMois(mois)) return `dossier ${memeAnnee ? duMois(mois) : deOuD(moisEtAnnee(mois))}`;
  return `dossier ${memeAnnee && a.du !== a.au ? duJourAuJour(a.du, a.au) : duJourAuJourEnEntier(a.du, a.au)}`;
}

/** Une annulation telle que chacun la lit : le PDF, le dossier que la comptable vérifie, et celui qu'elle regarde en cours. */
export type AnnulationDuDossier = {
  cle: string;
  facture: string;
  /** Le jour du retrait : celui de l'écriture. */
  jour: string;
  client: string;
  /** « Acompte par chèque », « Solde par chèque n° 1234567 ». */
  nom: string;
  /** « dossier de novembre » ; « du 20/11/2026 » quand aucun dossier arrêté ne range le règlement lui-même. */
  origine: string;
  /** En centimes, positif. */
  montant: number;
  /** Ce que la facture doit à la fin du dossier ; `null` : pas encore de facture (`dite`). */
  reste: number | null;
};

type CeQuiLesNomme = {
  factures: readonly FactureDuDossier[];
  fenetre: FenetreDuDossier;
  arrets: readonly Arret[];
  /** Le nom de chaque règlement, celui de sa facture (`nomAcompte`). */
  noms: ReadonlyMap<string, string>;
};

/**
 * Une annulation que le FEC n'écrit pas ne se dit nulle part : un moyen non
 * dit attendait déjà au compte d'attente, rien ne bouge (`ecrituresDuDossier`).
 */
const queLeFecEcrit = (a: Correction) => a.reprise === null || a.reprise !== a.compte;

/**
 * Quand aucun dossier arrêté ne range le règlement lui-même (seule sa ligne de
 * banque y était), son jour le désigne : c'est aussi ce que dit le FEC.
 *
 * **Un acompte qu'aucune facture n'a encore repris s'annule sous son devis**
 * (0255 : sa pièce, au FEC comme ici) : aucune facture ne doit de reste, et
 * aucune ne s'ouvre. Un règlement, lui, a toujours sa facture au dossier.
 */
function dite(a: Correction, e: CeQuiLesNomme): AnnulationDuDossier {
  const facture = e.factures.find((f) => f.numero === a.facture);
  if (!facture && !a.surSonDevis) throw new Error(`La facture ${a.facture} manque au dossier qui annule son règlement.`);
  const arret = arretQuiRange(e.arrets, a.jourDOrigine, a.saisieDOrigine);
  return {
    cle: `${a.reglementId}-${a.saisieLe.getTime()}`,
    facture: a.facture,
    jour: a.jour,
    client: a.client,
    // Sous son devis, c'est un acompte : noté sur le chantier ou sur un
    // brouillon, il n'a laissé aucune trace d'où lire son nom.
    nom: `${e.noms.get(a.reglementId) ?? (a.surSonDevis ? "Acompte" : "Règlement")}${moyenDuReglement(a.moyen, a.numero)}`,
    origine: arret ? nomDuDossierArrete(arret, a.jour) : `du ${jourNumerique(a.jourDOrigine)}`,
    montant: a.montant,
    reste: facture && !a.surSonDevis ? resteALaFin(facture, e.fenetre) : null,
  };
}

/**
 * Les annulations d'un dossier sur les écrans de la comptable (son choix du
 * 22 décembre 2026, planche `appli/soignee/annulations-chez-la-comptable.html`,
 * A et A). **Un dossier arrêté se relit tel qu'il a été rangé** : un règlement
 * qu'il comptait, retiré depuis, a quitté sa facture ; sans lui, l'écran dirait
 * un autre reste dû que le PDF.
 */
export function annulationsDuDossier(e: CeQuiLesNomme & { annulations: readonly Correction[]; toutes: readonly Correction[] }): AnnulationDuDossier[] {
  const retiresDepuis = e.toutes.filter((c) => c.reprise === null && connuALaFin(e.fenetre, c.jourDOrigine, c.saisieDOrigine) && !connuALaFin(e.fenetre, c.jour, c.saisieLe));
  // Remis sur sa facture pour en relire le reste, que seul le montant fait :
  // sa TVA figée n'y change rien (`etatAu`).
  const factures = e.factures.map((f) => ({
    ...f,
    paiements: [...f.paiements, ...retiresDepuis.filter((c) => !c.surSonDevis && c.facture === f.numero).map((c) => ({ id: c.reglementId, date: c.jourDOrigine, saisiLe: c.saisieDOrigine, montant: c.montant, moyen: c.moyen, numero: c.numero, figees: null, methodeFigee: null }))],
  }));
  return e.annulations.filter(queLeFecEcrit).map((a) => dite(a, { ...e, factures }));
}

/** Les mêmes, avec les comptes qu'elles bougent : ce que le PDF imprime. */
export function annulationsAuRegistre(e: CeQuiLesNomme & { annulations: readonly (Correction & { apport: number })[]; compte: (cle: CleDuMoyen | "apport") => string }): AnnulationAuRegistre[] {
  return e.annulations.filter(queLeFecEcrit).map((a) => {
    const { facture, jour, client, nom, origine, montant, reste } = dite(a, e);
    // Ce que la caisse n'avait plus, le patron l'a rendu de sa poche.
    const toutDeSaPoche = a.apport === a.montant;
    const quoi = [
      nom,
      origine,
      ...(a.reprise !== null ? [`repris au ${e.compte(a.reprise)}`] : []),
      ...(a.apport > 0 && !toutDeSaPoche ? [`dont ${enEuros(a.apport / 100)} au ${e.compte("apport")}`] : []),
    ].join(", ");
    return { facture, jour, client, quoi, compte: e.compte(toutDeSaPoche ? "apport" : a.compte), montant, reste };
  });
}
