import { eq } from "drizzle-orm";
import type { DbOrTx } from "../db/client";
import { verdictsComptable } from "../db/schema";
import { etatDeVerification, type EtatDeVerification } from "@/lib/pour-mon-comptable";
import { lireLesEntreesDuDossier, type LigneDuReleve } from "./pour-mon-comptable";
import { lireFenetreDuDossier } from "./dossiers-comptables";

/**
 * Les lignes d'un dossier arrêté avec le verdict de la comptable, telles que
 * SA vérification les montre. Une seule lecture pour trois lecteurs : sa
 * vérification, Mes dossiers du patron, et « Nouveau depuis votre passage »
 * dans son espace (16 décembre 2026). Ce module vit à part parce que les accès
 * de la comptable en ont besoin, et que la vérification dépend déjà d'eux :
 * deux modules qui s'importent l'un l'autre se lisent en entier pour une ligne.
 */

export type LignePourLeComptable = LigneDuReleve & { verification: EtatDeVerification };

/**
 * Les entrées d'un dossier rangé, telles qu'il les a reçues à son arrêt
 * (`fenetreDuDossierRange`) : ses lignes de banque et les tickets qu'il a
 * écrits seuls (`lireLeDossier`, la lecture de l'arrêt). Une ligne arrivée
 * après lui va au suivant, et le « 0 sur 60 » de sa vérification ne bouge pas.
 */
export async function lignesDuDossierRange(tx: DbOrTx, d: { du: string; au: string; arreteLe: Date }): Promise<LigneDuReleve[]> {
  return lireLesEntreesDuDossier(tx, await lireFenetreDuDossier(tx, d));
}

/** L'entrée qu'un verdict vise, sous l'identifiant de la ligne qui la montre. */
export function idDuVerdict(v: { mouvementId: string | null; achatId: string | null }): string {
  if (v.mouvementId !== null) return v.mouvementId;
  if (v.achatId !== null) return v.achatId;
  throw new Error("Un verdict sans entrée : la base le refuse (verdicts_comptable_une_entree, migration 0246).");
}

export async function verdictsDuDossier(tx: DbOrTx, dossierId: string) {
  const v = await tx.select().from(verdictsComptable).where(eq(verdictsComptable.dossierId, dossierId));
  return new Map(v.map((x) => [idDuVerdict(x), x]));
}

export function avecVerification(lignes: LigneDuReleve[], verdicts: Map<string, typeof verdictsComptable.$inferSelect>): LignePourLeComptable[] {
  return lignes.map((l) => ({ ...l, verification: etatDeVerification(verdicts.get(l.id) ?? null, l.justifieLe) }));
}

export async function lignesVerifiees(tx: DbOrTx, dossier: { id: string; du: string; au: string; arreteLe: Date }): Promise<LignePourLeComptable[]> {
  return avecVerification(await lignesDuDossierRange(tx, dossier), await verdictsDuDossier(tx, dossier.id));
}
