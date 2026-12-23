import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { withEntreprise, type OptionsEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import { bilansComptables, dossiersComptables, dossiersRefaits, mouvementsBancaires, verdictsComptable } from "../db/schema";
import { arretQuiRange, fenetreDuDossierEnCours, fenetreDuDossierRange, ligneFigee, type Arret, type FenetreDuDossier, type VerdictDuComptable } from "@/lib/pour-mon-comptable";
import { lePatron, type AuteurDeLaCorrection, type Ctx } from "./context";
import type { ArretDesAchats } from "@/lib/achats-par-la-piece";
import type { PiecesDuDossier, ReglagesDuDossier } from "@/lib/rectifications";

/**
 * POUR MON COMPTABLE, LOT 3 — les dossiers arrêtés et les bilans (migration
 * 0144). L'application ne peut ni réécrire ni effacer un dossier : la base ne
 * lui donne que SELECT et INSERT, et de quoi noter que ses fichiers sont
 * sortis (`sorti_le`, migration 0259).
 */

/** Un dossier arrêté tel que la base le garde : la règle des achats y lit ses jours, un verdict s'y range par son identifiant. */
export type ArretEnBase = ArretDesAchats & { id: string };

type DossierEnBase = typeof dossiersComptables.$inferSelect;

/**
 * UN DOSSIER ARRÊTÉ, AVEC SES FICHIERS DU JOUR : ceux de l'arrêt, ou la version
 * refaite avec ses corrections avant que personne ne les ait emportés
 * (migration 0259). Chaque porte lit ici (Mes dossiers, l'espace de sa
 * comptable, le .zip, l'attestation, Mes données) : une seule qui lirait la
 * table remettrait l'ancienne version. `composeLe` : cette version existe.
 */
export type DossierArrete = DossierEnBase & { composeLe: Date | null };

const dossiersArretes = (tx: DbOrTx) =>
  tx.select({ d: dossiersComptables, refait: dossiersRefaits }).from(dossiersComptables).leftJoin(dossiersRefaits, eq(dossiersRefaits.dossierId, dossiersComptables.id));

function avecSesFichiers({ d, refait }: { d: DossierEnBase; refait: typeof dossiersRefaits.$inferSelect | null }): DossierArrete {
  if (!refait) return { ...d, composeLe: null };
  const { fichierCle, tailleOctets, empreinte, excelCle, fecCle, composeLe } = refait;
  return { ...d, fichierCle, tailleOctets, empreinte, excelCle, fecCle, composeLe };
}

/** Un dossier arrêté, par son identifiant, dans une transaction dont l'entreprise est DÉJÀ posée ; `null` : il n'est pas à elle. */
export async function lireLeDossierArrete(tx: DbOrTx, id: string): Promise<DossierArrete | null> {
  const [lu] = await dossiersArretes(tx).where(eq(dossiersComptables.id, id)).limit(1);
  return lu ? avecSesFichiers(lu) : null;
}

/** Tous ses dossiers arrêtés, du plus ancien au plus récent. */
export async function lireLesDossiersArretes(tx: DbOrTx): Promise<DossierArrete[]> {
  return (await dossiersArretes(tx).orderBy(asc(dossiersComptables.du))).map(avecSesFichiers);
}

/**
 * Par où l'on vient au dossier : son patron, le lien de sa comptable, ou son
 * espace. Chaque appel ouvre sa transaction et relit que la porte tient
 * encore ; `null` : elle ne s'ouvre pas, ou plus. `auteur` : qui passe, que ses
 * corrections nommeront.
 */
export type PorteDuDossier = <R>(fn: (tx: DbOrTx, dossier: DossierArrete, auteur: AuteurDeLaCorrection) => Promise<R>) => Promise<R | null>;

/** La porte du patron. Pour emporter ses fichiers, elle s'ouvre en lecture seule aussi : il le peut essai fini, et cela se note. */
export const parLePatron =
  (ctx: Ctx, id: string, options: OptionsEntreprise = { pourNoterUneSortie: true }): PorteDuDossier =>
  (fn) =>
    withEntreprise(
      ctx.utilisateurId,
      ctx.entrepriseId,
      async (tx) => {
        const dossier = await lireLeDossierArrete(tx, id);
        return dossier ? fn(tx, dossier, lePatron(ctx)) : null;
      },
      options
    );

/** Le dossier, tenu jusqu'à la fin de la transaction : une correction en cours finit d'abord, une autre sortie attend. */
export async function tenirLeDossier(tx: DbOrTx, id: string): Promise<DossierArrete> {
  await tx.select({ id: dossiersComptables.id }).from(dossiersComptables).where(eq(dossiersComptables.id, id)).for("update");
  const dossier = await lireLeDossierArrete(tx, id);
  if (!dossier) throw new Error(`Le dossier ${id} a disparu pendant sa sortie.`);
  return dossier;
}

/** Quelqu'un emporte ses fichiers : à partir de maintenant, ils ne bougent plus. */
export async function noterLaSortie(tx: DbOrTx, id: string): Promise<void> {
  await tx.update(dossiersComptables).set({ sortiLe: sql`clock_timestamp()` }).where(and(eq(dossiersComptables.id, id), isNull(dossiersComptables.sortiLe)));
}

/** Ceux que personne n'a encore emportés : le dernier arrêté, au plus. */
export async function dossiersPasEncoreSortis(ctx: Ctx): Promise<string[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
    (await tx.select({ id: dossiersComptables.id }).from(dossiersComptables).where(isNull(dossiersComptables.sortiLe)).orderBy(asc(dossiersComptables.du))).map((d) => d.id)
  );
}

/** Les trois fichiers d'un dossier, une fois au stockage. */
export type FichiersRanges = { fichierCle: string; tailleOctets: number; empreinte: string; excelCle: string; fecCle: string };

/** La version refaite, à côté de l'originale que la base ne laisse pas réécrire. */
export async function rangerLaVersionRefaite(tx: DbOrTx, dossier: DossierArrete, f: FichiersRanges & { composeLe: Date }): Promise<void> {
  await tx.insert(dossiersRefaits).values({ ...f, dossierId: dossier.id, entrepriseId: dossier.entrepriseId });
}

/** L'instant du dernier arrêt : une correction d'après lui n'est encore dans aucun dossier suivant. */
export const instantDuDernierArret = (arrets: readonly Pick<ArretEnBase, "arreteLe">[]): Date => new Date(Math.max(...arrets.map((a) => a.arreteLe.getTime())));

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
export async function instantDeLaBase(tx: DbOrTx): Promise<Date> {
  const r = await tx.execute<{ maintenant: string | Date }>(sql`SELECT clock_timestamp() AS maintenant`);
  return new Date(r.rows[0]!.maintenant);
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
    const dossiers = (await lireLesDossiersArretes(tx)).reverse();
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
