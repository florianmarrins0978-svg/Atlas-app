import { asc } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import { ecrituresCorrectives } from "../db/schema";
import { enCentimes } from "@/lib/dossier-du-comptable";
import type { Correction } from "@/lib/ecritures-correctives";
import type { Ctx } from "./context";

/**
 * Les annulations qu'un dossier suivant passe pour un règlement retiré après
 * l'arrêt du dossier qui l'avait rangé (migration 0252). Ce fichier lit et
 * écrit ; ce qu'elles valent au FEC et à la caisse se décide dans
 * `src/lib/ecritures-correctives.ts`.
 *
 * Écrites dans la transaction du retrait (`retirerPaiementDans`), jamais
 * réécrites : c'est à cet instant seulement qu'on sait encore ce qu'un dossier
 * arrêté a rangé.
 */

/** Ce qu'une annulation porte au moment du retrait ; son jour et son instant sont ceux de la base. */
export type AnnulationANoter = Omit<typeof ecrituresCorrectives.$inferInsert, "id" | "entrepriseId" | "jour" | "saisieLe" | "faitePar">;

export async function noterUneAnnulation(tx: DbOrTx, ctx: Ctx, a: AnnulationANoter): Promise<void> {
  await tx.insert(ecrituresCorrectives).values({ ...a, entrepriseId: ctx.entrepriseId, faitePar: ctx.utilisateurId });
}

/** Toutes les annulations de l'entreprise, dans l'ordre où elles ont été faites. */
export async function lireLesCorrections(tx: DbOrTx): Promise<Correction[]> {
  const lignes = await tx.select().from(ecrituresCorrectives).orderBy(asc(ecrituresCorrectives.saisieLe));
  return lignes.map((l) => ({
    reglementId: l.reglementId,
    jour: l.jour,
    saisieLe: l.saisieLe,
    facture: l.factureNumero,
    client: l.client,
    moyen: l.moyen,
    numero: l.numero,
    compte: l.compte,
    reprise: l.reprise,
    montant: enCentimes(l.montant),
    tva: enCentimes(l.tva),
    acompteHt: l.acompteHt === null ? null : enCentimes(l.acompteHt),
    jourDOrigine: l.jourDOrigine,
    saisieDOrigine: l.saisieDOrigine,
    virementId: l.virementId,
  }));
}

export async function correctionsDeLEntreprise(ctx: Ctx): Promise<Correction[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, lireLesCorrections);
}
