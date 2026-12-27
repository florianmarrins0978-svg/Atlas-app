// LA FACTURE D'ACOMPTE : ses règles, sans base ni papier.
//
// Sa réponse « 4. Oui » du 20 décembre 2026 : il a des clients
// professionnels, et à eux la loi veut une facture pour chaque acompte reçu
// (CGI art. 289, I-1-c). Sa B du 22 décembre, sur la planche
// `appli/soignee/facture-d-acompte.html` : « La faire » sous chaque acompte,
// et elle part par « Envoyer à… », comme une facture.

import Decimal from "decimal.js";
import { estUnClientPublic, estUneEntreprise, type CiviliteChoisie } from "./civilite";
import type { PartFigee, TvaDeLAcompte } from "./exigibilite-tva";
import { LIBELLES_MOYEN, type MoyenDePaiement } from "./acomptes-facture";
import { jourNumerique } from "./jour";
import { tauxLisible } from "./reduction-devis";

/**
 * La loi la veut pour un client qui n'est pas un particulier : une entreprise,
 * ou une personne publique (CGI art. 289, I-1-a : toute personne morale). Un
 * particulier n'en reçoit pas : la facture des travaux suffit.
 */
export function veutSaFactureDAcompte(client: { nom: string | null; civilite: CiviliteChoisie }): boolean {
  return estUneEntreprise(client.nom, client.civilite) || estUnClientPublic(client.nom, client.civilite);
}

/**
 * Pourquoi « La faire » ne fait rien, en mots, ou `null`.
 *
 * **La TVA figée de l'acompte est sa matière** (migration 0255) : sans devis
 * envoyé, aucun taux n'est connu, et rien ne se devine (`docs/AGENT.md` §3).
 */
export function refusDeLaFactureDAcompte(a: {
  client: { nom: string | null; civilite: CiviliteChoisie; adresse: string | null };
  tva: TvaDeLAcompte | null;
  deja: string | null;
  /** Le numéro de la facture des travaux qui le reprend, quand elle est partie. */
  travauxPartis: string | null;
}): string | null {
  if (a.deja) return `Cet acompte a déjà sa facture d'acompte, n° ${a.deja}.`;
  // La facture d'acompte précède la facture des travaux qui la déduit : faite
  // après, elle facturerait deux fois la même somme.
  if (a.travauxPartis) return `La facture des travaux n° ${a.travauxPartis} est partie : elle reprend déjà cet acompte.`;
  if (!veutSaFactureDAcompte(a.client)) return "Un particulier n'en a pas besoin : la facture des travaux suffit.";
  if (!a.tva) return "Cet acompte n'a pas de devis envoyé : sa TVA n'est pas connue.";
  // L'adresse du client est une mention obligatoire (CGI ann. II, art. 242
  // nonies A, I-2°), comme sur la facture des travaux.
  if (!a.client.adresse?.trim()) return "Ajoutez l'adresse du client sur sa fiche : elle doit figurer sur la facture.";
  return null;
}

/**
 * « La faire » s'offre sous l'acompte : son client en veut une, sa TVA est
 * figée, elle n'est pas faite, et la facture des travaux n'est pas partie. Le
 * planning et la facture des travaux lisent la même règle ; l'adresse manquante
 * se dit au toucher (`refusDeLaFactureDAcompte`), comme au planning.
 */
export function offreLaFactureDAcompte(a: {
  client: { nom: string | null; civilite: CiviliteChoisie };
  tvaFigee: boolean;
  deja: string | null;
  travauxPartis: string | null;
}): boolean {
  return veutSaFactureDAcompte(a.client) && a.tvaFigee && a.deja === null && a.travauxPartis === null;
}

/** Ses totaux : la somme des parts figées de l'acompte. */
export function totauxDeLaFactureDAcompte(parts: readonly PartFigee[]): { ht: string; tva: string; ttc: string } {
  const ht = parts.reduce((s, p) => s.plus(p.ht), new Decimal(0));
  const tva = parts.reduce((s, p) => s.plus(p.tva), new Decimal(0));
  return { ht: ht.toFixed(2), tva: tva.toFixed(2), ttc: ht.plus(tva).toFixed(2) };
}

/**
 * Ses lignes : une par taux, chacune nommant le devis. Un seul taux, une seule
 * ligne (le papier de la planche) ; plusieurs, le taux dit laquelle est
 * laquelle, et le papier en tire sa TVA par taux.
 *
 * **Payé d'abord au taux le plus haut, l'acompte paie une part désignée du
 * devis** (`methode-des-taux.ts`, sa décision du 27 décembre 2026) : son
 * papier la nomme, « Acompte sur la part à 20 % du devis n° … ». C'est ce qui
 * rend la méthode opposable : un acompte paie les travaux qu'il désigne
 * (rescrit BOI-RES-TVA-000213).
 */
export function lignesDeLaFactureDAcompte(tva: Pick<TvaDeLAcompte, "devis" | "parts" | "methode">) {
  const { devis, parts } = tva;
  return parts.map((p) => ({
    libelle:
      tva.methode === "taux_haut"
        ? `Acompte sur la part à ${tauxLisible(p.taux)} % du devis n° ${devis}`
        : parts.length > 1
          ? `Acompte sur le devis n° ${devis}, TVA ${tauxLisible(p.taux)} %`
          : `Acompte sur le devis n° ${devis}`,
    quantite: "1",
    prixUnitaire: p.ht,
    montant: p.ht,
    tauxTva: p.taux,
  }));
}

/** « Acompte reçu par chèque le 14/10/2026. » : la note en gras du papier. */
export function noteDeLaFactureDAcompte(a: { moyen: MoyenDePaiement | null; date: string }): string {
  const moyen = a.moyen ? ` par ${LIBELLES_MOYEN[a.moyen]}` : "";
  return `Acompte reçu${moyen} le ${jourNumerique(a.date)} ; son montant se déduira de la facture des travaux.`;
}

/**
 * Faite, la facture d'acompte tient son acompte : le retirer ou changer son
 * montant, son jour ou son moyen la ferait mentir. Seul son nom reste à lui.
 * La base le tient aussi (la clé de `factures_d_acompte` n'a pas de cascade) ;
 * ce refus le dit avant, en mots.
 */
export function refusDeToucherUnAcompteFacture(factureDAcompte: string | null): string | null {
  return factureDAcompte ? `Cet acompte a sa facture d'acompte, n° ${factureDAcompte} : il ne se retire ni ne se corrige plus.` : null;
}

/**
 * Le règlement se tient : figé par l'émission de sa facture, ou facturé par sa
 * facture d'acompte. Il ne change plus ni de jour, ni de moyen, ni de montant,
 * et ne se retire pas ; son nom seul se change encore. L'écran de la facture
 * l'éteint par elle, le serveur refuse par `refusDeToucherUnAcompteFacture`.
 */
export function reglementTenu(g: { factureDAcompte: string | null }, fige: boolean): boolean {
  return fige || g.factureDAcompte !== null;
}

/** La correction ne change que le nom du règlement (migration 0098), seul geste permis sur un acompte facturé. */
export function seulSonNomChange(correction: Partial<Record<"date" | "montant" | "moyen" | "numero" | "libelle", unknown>>): boolean {
  return Object.entries(correction).every(([cle, valeur]) => cle === "libelle" || valeur === undefined);
}
