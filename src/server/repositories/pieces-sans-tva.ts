import { and, eq, inArray, ne, or, sql } from "drizzle-orm";
import type { DbOrTx } from "../db/client";
import { contratsEntretien, factures, lignesFacture, parametresChiffrage } from "../db/schema";
import { TAUX_SANS_TVA, tauxRendus, tauxSousAutoliquidation } from "../../lib/autoliquidation";

/**
 * UNE FACTURE EN PRÉPARATION, MISE SANS TVA OU RENDUE À SES TAUX.
 *
 * Deux raisons d'être sans TVA, une seule mécanique (`sansTva`,
 * `src/lib/franchise-tva.ts`) : la sous-traitance, que le bouton de la facture
 * bascule, et la franchise, que le régime de l'entreprise bascule. Les deux
 * écrivent les taux à zéro EN BASE et rangent ceux d'avant dans
 * `tauxAvantAutoliquidation` : le nom date de la première, la colonne garde
 * « les taux d'avant sans TVA », quelle qu'en soit la raison. Les deux ne se
 * croisent jamais : la sous-traitance se refuse en franchise, et le régime ne
 * touche pas une facture en sous-traitance.
 *
 * Écrites ici et non dans `factures.ts`, parce que le régime se change dans
 * `entreprises.ts`, que `factures.ts` importe déjà : les deux appellent ce
 * module, et aucun lien ne remonte (`CLAUDE.md` §4 sexies).
 */

const TAUX_TVA_PAR_DEFAUT = "20.00";

/** Le taux qu'il a réglé pour ses chiffrages, celui d'une pièce qui naît. */
export async function tauxRegle(tx: DbOrTx, entrepriseId: string): Promise<string> {
  const [reglage] = await tx
    .select({ taux: parametresChiffrage.tauxTvaDefaut })
    .from(parametresChiffrage)
    .where(eq(parametresChiffrage.entrepriseId, entrepriseId))
    .limit(1);
  return reglage?.taux ?? TAUX_TVA_PAR_DEFAUT;
}

/** Met les taux de la facture à zéro, et garde ceux d'avant pour les rendre. */
export async function poserLesTauxSansTva(tx: DbOrTx, factureId: string) {
  const [f] = await tx
    .select({ tauxTva: factures.tauxTva })
    .from(factures)
    .where(eq(factures.id, factureId))
    .limit(1);
  if (!f) return;
  const lignes = await tx
    .select({ id: lignesFacture.id, tauxTva: lignesFacture.tauxTva })
    .from(lignesFacture)
    .where(eq(lignesFacture.factureId, factureId));
  const sans = tauxSousAutoliquidation({ tauxTva: f.tauxTva, lignes });
  await tx
    .update(factures)
    .set({ tauxTva: sans.tauxTva, tauxAvantAutoliquidation: sans.avant })
    .where(eq(factures.id, factureId));
  if (lignes.length > 0) {
    await tx.update(lignesFacture).set({ tauxTva: TAUX_SANS_TVA }).where(eq(lignesFacture.factureId, factureId));
  }
}

/**
 * Rend à la facture les taux qu'elle portait avant d'être sans TVA. Sans taux
 * gardés (elle est NÉE sans TVA), elle prend le taux réglé, et ses lignes le
 * suivent (`tauxRendus`).
 */
export async function rendreLesTaux(tx: DbOrTx, entrepriseId: string, factureId: string) {
  const [f] = await tx
    .select({ tauxTva: factures.tauxTva, avant: factures.tauxAvantAutoliquidation })
    .from(factures)
    .where(eq(factures.id, factureId))
    .limit(1);
  if (!f) return;
  const lignes = await tx
    .select({ id: lignesFacture.id, tauxTva: lignesFacture.tauxTva })
    .from(lignesFacture)
    .where(eq(lignesFacture.factureId, factureId));
  const rendus = tauxRendus({ tauxTva: f.tauxTva, lignes }, f.avant, await tauxRegle(tx, entrepriseId));
  await tx
    .update(factures)
    .set({ tauxTva: rendus.tauxTva, tauxAvantAutoliquidation: null })
    .where(eq(factures.id, factureId));
  for (const l of rendus.lignes) {
    await tx.update(lignesFacture).set({ tauxTva: l.tauxTva }).where(eq(lignesFacture.id, l.id));
  }
}

/**
 * Les factures en préparation, hors sous-traitance, qui portent encore une TVA :
 * un taux de document, ou une ligne, qui n'est pas zéro.
 */
export async function facturesEncoreALaTva(tx: DbOrTx, entrepriseId: string, factureIds?: string[]): Promise<string[]> {
  const lignesALaTva = sql`EXISTS (SELECT 1 FROM ${lignesFacture}
    WHERE ${lignesFacture.factureId} = ${factures.id}
      AND ${lignesFacture.tauxTva} IS NOT NULL AND ${lignesFacture.tauxTva} <> 0)`;
  const rows = await tx
    .select({ id: factures.id })
    .from(factures)
    .where(
      and(
        eq(factures.entrepriseId, entrepriseId),
        eq(factures.statut, "brouillon"),
        eq(factures.autoliquidation, false),
        factureIds ? inArray(factures.id, factureIds) : undefined,
        or(ne(factures.tauxTva, TAUX_SANS_TVA), lignesALaTva)
      )
    );
  return rows.map((r) => r.id);
}

/**
 * En franchise : les factures et les contrats en préparation, mis sans TVA.
 * **Se rejoue sans dommage** : une facture déjà sans TVA n'est pas touchée, et
 * garde ses taux d'avant. C'est aussi ce que l'émission rejoue quand une
 * facture en franchise porte encore de la TVA (`emettreFacture`).
 */
export async function mettreSansTvaCeQuiNEstPasParti(tx: DbOrTx, entrepriseId: string) {
  for (const id of await facturesEncoreALaTva(tx, entrepriseId)) await poserLesTauxSansTva(tx, id);
  await tx
    .update(contratsEntretien)
    .set({ tauxTva: TAUX_SANS_TVA })
    .where(and(eq(contratsEntretien.entrepriseId, entrepriseId), eq(contratsEntretien.statut, "brouillon")));
}

/**
 * LE RÉGIME CHANGE : CE QUI N'EST PAS PARTI LE SUIT.
 *
 * Une pièce partie garde ce qu'elle portait ; une pièce en préparation partira
 * sous le régime du jour, et doit donc le porter dès maintenant, sans quoi son
 * écran montrerait un prix qu'elle ne fera pas payer.
 *
 * | | entrer en franchise | en sortir |
 * |---|---|---|
 * | facture en préparation | sans TVA, ses taux gardés | ses taux rendus |
 * | contrat en préparation | à zéro | au taux réglé |
 * | devis en préparation | rien ici : il se refait à chaque ouverture, au régime du jour (`getOuCreerDevisBrouillon`) | idem |
 *
 * **Entrer se rejoue sans dommage** (`mettreSansTvaCeQuiNEstPasParti`).
 * **Sortir ne se joue qu'au vrai changement** : rejoué sur une entreprise
 * assujettie, il ramènerait au taux réglé une facture qu'il a mise à 10 %.
 */
export async function suivreLeRegime(
  tx: DbOrTx,
  entrepriseId: string,
  avant: "assujettie" | "franchise" | null | undefined,
  apres: "assujettie" | "franchise"
) {
  if (apres === "franchise") return mettreSansTvaCeQuiNEstPasParti(tx, entrepriseId);
  if (avant !== "franchise") return;
  const enPreparation = await tx
    .select({ id: factures.id })
    .from(factures)
    .where(
      and(eq(factures.entrepriseId, entrepriseId), eq(factures.statut, "brouillon"), eq(factures.autoliquidation, false))
    );
  for (const f of enPreparation) await rendreLesTaux(tx, entrepriseId, f.id);
  await tx
    .update(contratsEntretien)
    .set({ tauxTva: await tauxRegle(tx, entrepriseId) })
    .where(
      and(
        eq(contratsEntretien.entrepriseId, entrepriseId),
        eq(contratsEntretien.statut, "brouillon"),
        // Seuls ceux que la franchise a mis à zéro : un contrat naît au taux réglé.
        eq(contratsEntretien.tauxTva, TAUX_SANS_TVA)
      )
    );
}
