import { regimesPresents, type Exigibilite } from "@/lib/exigibilite-tva";
import { duJourAuJourEnEntier } from "@/lib/jour";
import { surlignageDeLaPiece } from "@/lib/tva-par-taux";
import { visionneuseDeLaFacture } from "@/lib/visionneuse-pdf";
import { periodeDansLaPhrase, type PeriodeTva } from "@/server/periode-tva";
import type { PieceDuReleve } from "@/server/repositories/factures";

// Une pièce du relevé, telle que « TVA collectée » et la liste « Vos factures »
// de Ma TVA la montrent (sa planche A du 26 décembre 2026) : les deux écrans
// ouvrent la même facture, surlignée de la même façon, avec la même note.

/**
 * Le mot du montant. Aux encaissements, une ligne est un RÈGLEMENT : un
 * acompte n'est qu'une part de sa facture, et « Facturé » mentirait sur le
 * montant. Le même mot ouvre la note de la facture surlignée.
 */
const motDuMontant = (regime: Exigibilite): string => (regime === "encaissements" ? "Encaissé" : "Facturé");

/** Les régimes sous lesquels les lignes sont entrées, celui du relevé quand il n'y en a aucune. */
const regimesDesLignes = (releve: { regime: Exigibilite; lignes: readonly { regime: Exigibilite }[] }): Exigibilite[] =>
  regimesPresents(releve.lignes.map((l) => l.regime), releve.regime);

/** Le mot de la colonne des montants : celui de chaque régime présent. */
export function motDeLaColonne(releve: { regime: Exigibilite; lignes: readonly { regime: Exigibilite }[] }): string {
  return regimesDesLignes(releve)
    .map((r, i) => (i === 0 ? motDuMontant(r) : motDuMontant(r).toLowerCase()))
    .join(" ou ");
}

/** Ce que le relevé compte : « 3 règlements », « 2 factures », ou les deux. */
export function compteDesLignes(lignes: readonly { regime: Exigibilite }[]): string {
  const reglements = lignes.filter((l) => l.regime === "encaissements").length;
  const factures = lignes.length - reglements;
  return [
    reglements > 0 ? `${reglements} règlement${reglements > 1 ? "s" : ""}` : null,
    factures > 0 ? `${factures} facture${factures > 1 ? "s" : ""}` : null,
  ]
    .filter((x) => x !== null)
    .join(", ");
}

/** D'où le relevé est tiré : « règlements », « factures émises », ou les deux. */
export function ceQueLeReleveCompte(releve: { regime: Exigibilite; lignes: readonly { regime: Exigibilite }[] }): string {
  return regimesDesLignes(releve)
    .map((r) => (r === "encaissements" ? "règlements" : "factures émises"))
    .join(" et de vos ");
}

/**
 * La facture de la pièce, ses lignes de TVA surlignées. Un avoir ou un acompte
 * sur devis ne s'ouvre pas sur la facture : la visionneuse la titrerait d'un
 * autre numéro que celui qu'il vient de toucher.
 */
export function lienDeLaPiece(p: PieceDuReleve, periode: PeriodeTva): string | undefined {
  const [l] = p.lignes;
  if (p.ttcDeLaFacture === null || l.factureId === null) return undefined;
  return visionneuseDeLaFacture(
    { id: l.factureId, numeroCommercial: l.numeroCommercial },
    surlignageDeLaPiece(p, p.ttcDeLaFacture, `${motDuMontant(l.regime)} ${periodeDansLaPhrase(periode)}`)
  );
}

/**
 * Quand ses lignes sont entrées : « le 17/12 » si toutes le même jour, sinon
 * « du 21/12 au 23/12 ». Chaque écran écrit le jour à sa façon (`ecrire`).
 */
export function joursDeLaPiece(p: PieceDuReleve, ecrire: (iso: string) => string): string {
  return p.premierJour === p.dernierJour ? `le ${ecrire(p.premierJour)}` : duJourAuJourEnEntier(p.premierJour, p.dernierJour, ecrire);
}
