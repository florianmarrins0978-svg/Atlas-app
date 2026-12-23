import { and, asc, desc, eq, sql } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import { bilansComptables, dossiersComptables, mouvementsBancaires, verdictsComptable } from "../db/schema";
import { arretQuiRange, fenetreDuDossierEnCours, fenetreDuDossierRange, ligneFigee, type Arret, type FenetreDuDossier, type VerdictDuComptable } from "@/lib/pour-mon-comptable";
import type { Ctx } from "./context";
import type { ArretDesAchats } from "@/lib/achats-par-la-piece";
import type { PiecesDuDossier, ReglagesDuDossier } from "@/lib/rectifications";

/**
 * POUR MON COMPTABLE, LOT 3 — les dossiers arrêtés et les bilans (migration
 * 0144). L'application ne peut ni réécrire ni effacer un dossier : la base ne
 * lui donne que SELECT et INSERT.
 */

/** Un dossier arrêté tel que la base le garde : la règle des achats y lit ses jours, un verdict s'y range par son identifiant. */
export type ArretEnBase = ArretDesAchats & { id: string };

/** Les dossiers arrêtés : leurs jours, l'instant de leur arrêt, et la règle sous laquelle chacun a écrit ses achats. C'est d'eux que se déduit ce que chaque dossier contient. */
export async function lireLesArrets(tx: DbOrTx): Promise<ArretEnBase[]> {
  const arrets = await tx
    .select({ id: dossiersComptables.id, du: dossiersComptables.du, au: dossiersComptables.au, arreteLe: dossiersComptables.arreteLe, parLaPiece: dossiersComptables.achatsParLaPiece })
    .from(dossiersComptables);
  // NULL : rangé sous la règle d'avant, où un ticket n'entrait que par sa ligne (migration 0245).
  return arrets.map((a) => ({ ...a, parLaPiece: a.parLaPiece === true }));
}

/**
 * Le dossier en cours (`fenetreDuDossierEnCours`), dans une transaction dont
 * l'entreprise est DÉJÀ posée : celle du patron, ou celle de son comptable qui
 * le regarde (`dossierEnCoursDuClient`). Le même dossier des deux côtés.
 */
export async function lireDossierEnCours(tx: DbOrTx, maintenant: Date): Promise<FenetreDuDossier & { premier: boolean }> {
  return fenetreDuDossierEnCours(maintenant, await lireLesArrets(tx));
}

/** Le dossier en cours : du lendemain du dernier arrêt jusqu'à aujourd'hui, et ce qui est arrivé en retard depuis cet arrêt. */
export async function dossierEnCours(ctx: Ctx, maintenant: Date): Promise<FenetreDuDossier & { premier: boolean }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireDossierEnCours(tx, maintenant));
}

/** Le dossier arrêté qui a reçu ce jour, saisi à cet instant (`arretQuiRange`), ou rien. */
export async function dossierQuiRange(tx: DbOrTx, jour: string, saisiLe: Date | null): Promise<string | null> {
  return arretQuiRange(await lireLesArrets(tx), jour, saisiLe)?.id ?? null;
}

/**
 * Ce que vise un verdict de son comptable : une ligne de banque, ou un ticket
 * entré seul au dossier (migration 0246), jamais les deux.
 */
export type EntreeVisee = { mouvementId: string } | { achatId: string };

/** La colonne qui désigne cette entrée dans `verdicts_comptable`. */
export function verdictVisant(e: EntreeVisee) {
  return "mouvementId" in e ? eq(verdictsComptable.mouvementId, e.mouvementId) : eq(verdictsComptable.achatId, e.achatId);
}

/** Le verdict posé sur cette entrée de ce dossier, ou rien : ce que lisent les gardes d'une ligne et d'un ticket rangés. */
export async function verdictDeLEntree(tx: DbOrTx, dossierId: string, e: EntreeVisee): Promise<VerdictDuComptable | null> {
  const [v] = await tx
    .select({ verdict: verdictsComptable.verdict })
    .from(verdictsComptable)
    .where(and(eq(verdictsComptable.dossierId, dossierId), verdictVisant(e)));
  return v?.verdict ?? null;
}

/**
 * La ligne de la banque d'un virement reçu, retrouvée par sa clé (celle que
 * `virementDeLaLigne` lui donne). Un virement de l'accueil dont la ligne n'est
 * pas (encore) au relevé n'en a aucune.
 */
export async function ligneDuVirement(tx: DbOrTx, cle: string): Promise<{ id: string; jour: string; createdAt: Date } | null> {
  const [m] = await tx
    .select({ id: mouvementsBancaires.id, jour: mouvementsBancaires.jour, createdAt: mouvementsBancaires.createdAt })
    .from(mouvementsBancaires)
    .where(eq(mouvementsBancaires.cle, cle));
  return m ?? null;
}

export const LIGNE_ARRETEE = "Cette ligne est dans un dossier arrêté. Elle ne change plus, sauf si votre comptable la rejette.";

/**
 * `ligneFigee`, lue en base, là où passe chaque geste sur une ligne de banque
 * (une pièce, une catégorie, un « oui ») : le dossier arrêté qui l'a reçue, et
 * le verdict qu'y a posé son comptable.
 */
export async function estFigee(tx: DbOrTx, ligne: { id: string; jour: string; createdAt: Date }): Promise<boolean> {
  const dossierId = await dossierQuiRange(tx, ligne.jour, ligne.createdAt);
  return ligneFigee(dossierId !== null, dossierId === null ? null : await verdictDeLEntree(tx, dossierId, { mouvementId: ligne.id }));
}

/** Un dossier rangé tel qu'il a été arrêté (`fenetreDuDossierRange`) : relu, il garde ses lignes. */
export async function lireFenetreDuDossier(tx: DbOrTx, d: Arret): Promise<FenetreDuDossier> {
  return fenetreDuDossierRange(d, await lireLesArrets(tx));
}

/**
 * L'instant de la base, qui horodate chaque saisie. Un dossier qui s'arrête
 * prend le sien AVANT de lire : ce qui arrive pendant qu'il se compose va au
 * suivant, au lieu de n'aller nulle part.
 */
export async function instantDeLaBase(ctx: Ctx): Promise<Date> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const r = await tx.execute<{ maintenant: string | Date }>(sql`SELECT clock_timestamp() AS maintenant`);
    return new Date(r.rows[0]!.maintenant);
  });
}

export type DossierRange = {
  id: string;
  du: string;
  au: string;
  tailleOctets: number;
  gardeJusquAu: string;
  arreteLe: Date;
  /** Son Excel et son FEC d'import (migration 0200) : un dossier d'avant n'a que son PDF. */
  excel: boolean;
  fec: boolean;
  bilans: { id: string; fichierNom: string | null; nature: "photo" | "pdf"; ajouteLe: Date }[];
};

/** Les dossiers rangés, le plus récent d'abord, avec leurs bilans. */
export async function listerDossiers(ctx: Ctx): Promise<DossierRange[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const dossiers = await tx.select().from(dossiersComptables).orderBy(desc(dossiersComptables.au));
    const bilans = await tx.select().from(bilansComptables).orderBy(asc(bilansComptables.ajouteLe));
    // Ses entrées (« 60 lignes ») ne se comptent pas ici : c'est la lecture que
    // vérifie son comptable qui les compte (`verificationsDesDossiers`), une
    // seule fois, tickets entrés seuls compris.
    return dossiers.map((d) => ({
      id: d.id,
      du: d.du,
      au: d.au,
      tailleOctets: d.tailleOctets,
      gardeJusquAu: d.gardeJusquAu,
      arreteLe: d.arreteLe,
      excel: d.excelCle !== null,
      fec: d.fecCle !== null,
      bilans: bilans
        .filter((b) => b.dossierId === d.id)
        .map((b) => ({ id: b.id, fichierNom: b.fichierNom, nature: b.nature, ajouteLe: b.ajouteLe })),
    }));
  });
}

/**
 * Range un dossier arrêté. **Refusé si un autre dossier commence le même
 * jour** (l'index unique) : deux appuis rapprochés ne rangent jamais deux
 * dossiers pour la même période.
 */
export async function rangerDossier(
  ctx: Ctx,
  d: { du: string; au: string; arreteLe: Date; fichierCle: string; tailleOctets: number; empreinte: string; gardeJusquAu: string; excelCle: string | null; fecCle: string | null; reglages?: ReglagesDuDossier; pieces?: PiecesDuDossier }
): Promise<{ ok: true; id: string } | { ok: false; raison: string }> {
  try {
    return await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
      const [r] = await tx
        .insert(dossiersComptables)
        // Composé par `composerLeDossier`, qui écrit chaque achat par sa pièce.
        .values({ ...d, entrepriseId: ctx.entrepriseId, arretePar: ctx.utilisateurId, achatsParLaPiece: true })
        .returning({ id: dossiersComptables.id });
      return { ok: true as const, id: r.id };
    });
  } catch (err) {
    const e = err as { code?: string; cause?: { code?: string } };
    if ((e?.cause?.code ?? e?.code) === "23505") return { ok: false, raison: "Ce dossier est déjà rangé." };
    throw err;
  }
}

/** Les fichiers d'un dossier de l'entreprise, ou rien. L'Excel et le FEC manquent à un dossier d'avant. */
export async function fichierDuDossier(ctx: Ctx, id: string): Promise<{ cle: string; excelCle: string | null; fecCle: string | null; du: string; au: string } | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await tx
      .select({ cle: dossiersComptables.fichierCle, excelCle: dossiersComptables.excelCle, fecCle: dossiersComptables.fecCle, du: dossiersComptables.du, au: dossiersComptables.au })
      .from(dossiersComptables)
      .where(eq(dossiersComptables.id, id))
      .limit(1);
    return d ?? null;
  });
}

export async function ajouterBilan(
  ctx: Ctx,
  b: { dossierId: string; fichierCle: string; fichierNom: string | null; nature: "photo" | "pdf"; tailleOctets: number; empreinte: string }
): Promise<{ ok: true; id: string } | { ok: false; raison: string }> {
  try {
    return await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
      const [r] = await tx
        .insert(bilansComptables)
        .values({ ...b, entrepriseId: ctx.entrepriseId, ajoutePar: ctx.utilisateurId })
        .returning({ id: bilansComptables.id });
      return { ok: true as const, id: r.id };
    });
  } catch (err) {
    // La clé double refuse le dossier d'une autre entreprise : un refus attendu.
    const e = err as { code?: string; cause?: { code?: string } };
    if ((e?.cause?.code ?? e?.code) === "23503") return { ok: false, raison: "Ce dossier n'existe pas." };
    throw err;
  }
}

export async function fichierDuBilan(ctx: Ctx, id: string): Promise<{ cle: string; nature: "photo" | "pdf"; nom: string | null } | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [b] = await tx
      .select({ cle: bilansComptables.fichierCle, nature: bilansComptables.nature, nom: bilansComptables.fichierNom })
      .from(bilansComptables)
      .where(eq(bilansComptables.id, id))
      .limit(1);
    return b ?? null;
  });
}

/** Retirer un bilan ajouté par erreur. Rend sa clé de stockage, pour effacer le fichier. */
export async function retirerBilan(ctx: Ctx, id: string): Promise<string | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [b] = await tx.delete(bilansComptables).where(eq(bilansComptables.id, id)).returning({ cle: bilansComptables.fichierCle });
    return b?.cle ?? null;
  });
}
