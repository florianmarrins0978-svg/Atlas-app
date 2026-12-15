import { asc } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import { ecrituresCorrectives } from "../db/schema";
import { enCentimes } from "@/lib/dossier-du-comptable";
import type { Correction, GenreDeCorrection } from "@/lib/ecritures-correctives";
import type { Ctx } from "./context";

/**
 * Les écritures qu'un dossier suivant passe pour corriger un dossier arrêté
 * (migration 0237). Ce fichier lit et écrit ; ce qu'elles valent au FEC et à
 * la caisse se décide dans `src/lib/ecritures-correctives.ts`.
 *
 * Écrites dans la transaction du geste qui les cause, jamais réécrites : c'est
 * à cet instant seulement qu'on sait encore ce qu'un dossier arrêté a rangé.
 */

export type CorrectionANoter = {
  genre: GenreDeCorrection;
  factureId: string;
  facture: string;
  client: string;
  /** En euros, tel que la base le garde. */
  montant: string;
  /** En centimes, tel que le FEC l'écrivait. */
  tva: number;
  jourDOrigine: string;
  saisieDOrigine: Date | null;
  cleVirement: string | null;
};

/** Note une correction ; son jour et son instant sont ceux de la base, au geste. */
export async function noterUneCorrection(tx: DbOrTx, ctx: Ctx, c: CorrectionANoter): Promise<void> {
  await tx.insert(ecrituresCorrectives).values({
    entrepriseId: ctx.entrepriseId,
    genre: c.genre,
    factureId: c.factureId,
    factureNumero: c.facture,
    client: c.client,
    montant: c.montant,
    tva: (c.tva / 100).toFixed(2),
    jourDOrigine: c.jourDOrigine,
    saisieDOrigine: c.saisieDOrigine,
    cleVirement: c.cleVirement,
    faitePar: ctx.utilisateurId,
  });
}

/** Toutes les corrections de l'entreprise, dans l'ordre où elles ont été faites. */
export async function lireLesCorrections(tx: DbOrTx): Promise<Correction[]> {
  const lignes = await tx.select().from(ecrituresCorrectives).orderBy(asc(ecrituresCorrectives.saisieLe));
  return lignes.map((l) => ({
    genre: l.genre,
    jour: l.jour,
    saisieLe: l.saisieLe,
    facture: l.factureNumero,
    client: l.client,
    montant: enCentimes(l.montant),
    tva: enCentimes(l.tva),
    jourDOrigine: l.jourDOrigine,
    saisieDOrigine: l.saisieDOrigine,
    cleVirement: l.cleVirement,
  }));
}

export async function correctionsDeLEntreprise(ctx: Ctx): Promise<Correction[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, lireLesCorrections);
}
