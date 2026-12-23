import { and, asc, eq, inArray } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import { ecrituresCorrectives, factures, paiementsFacture, reglementsRetires } from "../db/schema";
import { nomAcompte } from "@/lib/acomptes-facture";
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
  // Le numéro que porte une annulation est celui de sa facture, sauf pour un
  // acompte qu'aucune facture n'avait repris (`annulerApresLArretDans`) : son
  // devis. La facture liée le dit, pas le numéro, qu'un devis peut partager.
  const lues = await tx
    .select({ l: ecrituresCorrectives, numeroDeLaFacture: factures.numeroCommercial })
    .from(ecrituresCorrectives)
    .leftJoin(factures, and(eq(factures.id, ecrituresCorrectives.factureId), eq(factures.entrepriseId, ecrituresCorrectives.entrepriseId)))
    .orderBy(asc(ecrituresCorrectives.saisieLe));
  return lues.map(({ l, numeroDeLaFacture }) => ({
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
    surSonDevis: numeroDeLaFacture !== l.factureNumero,
    jourDOrigine: l.jourDOrigine,
    saisieDOrigine: l.saisieDOrigine,
    virementId: l.virementId,
  }));
}

export async function correctionsDeLEntreprise(ctx: Ctx): Promise<Correction[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, lireLesCorrections);
}

/**
 * Le nom de chaque règlement annulé, par la règle de la facture
 * (`nomAcompte`) : « Acompte », « Solde », ou ce que le patron a écrit. Sans
 * le taux d'un acompte du devis (« Acompte 30 % ») : le montant est à côté, et
 * relire le devis de chaque facture n'apprendrait rien de plus. Il est
 * dans sa trace, ou revenu sur sa facture si « Remettre » l'y a rendu, sous le
 * même identifiant.
 */
export async function nomsDesReglements(ctx: Ctx, ids: readonly string[]): Promise<Map<string, string>> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireLesNomsDesReglements(tx, ids));
}

/** La lecture elle-même, dans une transaction dont l'entreprise est DÉJÀ posée : celle de son comptable. */
export async function lireLesNomsDesReglements(tx: DbOrTx, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const lu = (t: typeof reglementsRetires | typeof paiementsFacture) =>
    tx.select({ id: t.id, solde: t.solde, libelle: t.libelle, acompteRang: t.acompteRang }).from(t).where(inArray(t.id, [...ids]));
  const trouves = [...(await lu(reglementsRetires)), ...(await lu(paiementsFacture))];
  return new Map(trouves.map((r) => [r.id, nomAcompte(r, [])]));
}
