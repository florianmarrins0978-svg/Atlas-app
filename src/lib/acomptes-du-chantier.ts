import Decimal from "decimal.js";
import type { LigneAcompte } from "./acomptes-devis";

/**
 * ─── LES ACOMPTES NOTÉS AU FIL DU CHANTIER ──────────────────────────────────
 *
 * Sa demande du 19 décembre 2026 : *« Si c'est un chantier qui dure sur
 * 6 mois, il faut pouvoir noter tous les acomptes. Il y en aura peut-être 5
 * ou 6. Il faut les noter au fur et à mesure. »* La planche
 * (`appli/soignee/acomptes-au-fil-du-chantier.html`), choisie le même jour.
 *
 * Un acompte noté est un règlement sans facture encore
 * (`paiements_facture.chantier_id`, migration 0238). Ces règles disent
 * lequel des acomptes du devis il EST, et ce que la feuille écrit d'avance.
 */

type AcompteDuDevis = Pick<LigneAcompte, "rang" | "montant">;

/**
 * L'acompte du devis qu'un montant noté EST : le premier qui attend encore,
 * à ce montant au centime près. Sans quoi aucun (`null`) : un acompte d'un
 * autre montant n'est pas « l'acompte 30 % », et le nommer ainsi mettrait un
 * mot faux sur sa facture. Nommé, il coche cet acompte quand la facture naît,
 * au lieu de le laisser attendre décoché à côté de lui (et compté deux fois
 * le jour où il le cocherait).
 */
export function rangDeLAcompteNote(
  montant: string,
  acomptesDuDevis: readonly AcompteDuDevis[],
  rangsDejaNotes: ReadonlySet<number>
): number | null {
  const lu = new Decimal(montant);
  const trouve = [...acomptesDuDevis]
    .sort((a, b) => a.rang - b.rang)
    .find((a) => !rangsDejaNotes.has(a.rang) && new Decimal(a.montant).equals(lu));
  return trouve?.rang ?? null;
}

/**
 * Ce que « Noter un acompte » écrit d'avance : le montant du prochain acompte
 * du devis qui n'est pas encore noté. **Une source, pas une supposition**
 * (`CLAUDE.md` §4) : c'est ce que le devis signé annonce. Plus rien à
 * attendre du devis : rien d'écrit, le champ reste vide.
 */
export function montantDuProchainAcompte(
  acomptesDuDevis: readonly AcompteDuDevis[],
  rangsDejaNotes: ReadonlySet<number>
): string | null {
  const prochain = [...acomptesDuDevis].sort((a, b) => a.rang - b.rang).find((a) => !rangsDejaNotes.has(a.rang));
  return prochain?.montant ?? null;
}

/**
 * Un règlement posé sur une facture. Ceux qui rangent les règlements PAR
 * FACTURE (Ma TVA, la fiche client, les attestations) ne lisent qu'eux : un
 * acompte noté sur son chantier n'est encore sur aucune.
 */
export function surUneFacture<T extends { factureId: string | null }>(r: T): r is T & { factureId: string } {
  return r.factureId !== null;
}
