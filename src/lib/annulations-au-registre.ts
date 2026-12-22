import { deOuD } from "./contrats-entretien";
import { duMois, finDuMois } from "./dates-du-mois";
import { resteALaFin, type CleDuMoyen, type FactureDuDossier } from "./dossier-du-comptable";
import type { Correction } from "./ecritures-correctives";
import { enEuros } from "./euros";
import { moyenDuReglement } from "./fec-import";
import { duJourAuJour, duJourAuJourEnEntier, jourNumerique, moisEtAnnee } from "./jour";
import { arretQuiRange, type Arret, type FenetreDuDossier } from "./pour-mon-comptable";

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
  /** Ce que la facture doit à la fin du dossier, comme au registre. */
  reste: number;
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

/**
 * Une annulation que le FEC n'écrit pas ne s'écrit pas ici non plus : un moyen
 * non dit attendait déjà au compte d'attente, rien ne bouge
 * (`ecrituresDuDossier`).
 *
 * Quand aucun dossier arrêté ne range le règlement lui-même (seule sa ligne de
 * banque y était), son jour le désigne : c'est aussi ce que dit le FEC.
 */
export function annulationsAuRegistre(e: {
  annulations: readonly (Correction & { apport: number })[];
  factures: readonly FactureDuDossier[];
  fenetre: FenetreDuDossier;
  arrets: readonly Arret[];
  /** Le nom de chaque règlement, celui de sa facture (`nomAcompte`). */
  noms: ReadonlyMap<string, string>;
  compte: (cle: CleDuMoyen | "apport") => string;
}): AnnulationAuRegistre[] {
  return e.annulations
    .filter((a) => a.reprise === null || a.reprise !== a.compte)
    .map((a) => {
      const facture = e.factures.find((f) => f.numero === a.facture);
      if (!facture) throw new Error(`La facture ${a.facture} manque au dossier qui annule son règlement.`);
      const arret = arretQuiRange(e.arrets, a.jourDOrigine, a.saisieDOrigine);
      // Ce que la caisse n'avait plus, le patron l'a rendu de sa poche.
      const toutDeSaPoche = a.apport === a.montant;
      const quoi = [
        `${e.noms.get(a.reglementId) ?? "Règlement"}${moyenDuReglement(a.moyen, a.numero)}`,
        arret ? nomDuDossierArrete(arret, a.jour) : `du ${jourNumerique(a.jourDOrigine)}`,
        ...(a.reprise !== null ? [`repris au ${e.compte(a.reprise)}`] : []),
        ...(a.apport > 0 && !toutDeSaPoche ? [`dont ${enEuros(a.apport / 100)} au ${e.compte("apport")}`] : []),
      ].join(", ");
      return { facture: a.facture, jour: a.jour, client: a.client, quoi, compte: e.compte(toutDeSaPoche ? "apport" : a.compte), montant: a.montant, reste: resteALaFin(facture, e.fenetre) };
    });
}
