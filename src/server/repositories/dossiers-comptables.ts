import { asc, desc, eq, sql } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import { bilansComptables, dossiersComptables, mouvementsBancaires } from "../db/schema";
import { arretQuiRange, dansLeDossier, fenetreDuDossierEnCours, fenetreDuDossierRange, type Arret, type FenetreDuDossier } from "@/lib/pour-mon-comptable";
import type { Ctx } from "./context";
import type { ArretDesAchats } from "@/lib/achats-par-la-piece";

/**
 * POUR MON COMPTABLE, LOT 3 — les dossiers arrêtés et les bilans (migration
 * 0144). L'application ne peut ni réécrire ni effacer un dossier : la base ne
 * lui donne que SELECT et INSERT.
 */

/** Les dossiers arrêtés : leurs jours et l'instant de leur arrêt. C'est d'eux que se déduit ce que chaque dossier contient. */
export async function lireLesArrets(tx: DbOrTx): Promise<ArretDesAchats[]> {
  const arrets = await tx
    .select({ du: dossiersComptables.du, au: dossiersComptables.au, arreteLe: dossiersComptables.arreteLe, parLaPiece: dossiersComptables.achatsParLaPiece })
    .from(dossiersComptables);
  // NULL : rangé sous la règle d'avant, où un ticket n'entrait que par sa ligne (migration 0244).
  return arrets.map((a) => ({ ...a, parLaPiece: a.parLaPiece === true }));
}

/** Les dossiers arrêtés, et la règle sous laquelle chacun a écrit ses achats. */
export async function arretsDesAchats(ctx: Ctx): Promise<ArretDesAchats[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireLesArrets(tx));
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
  const arrets = await tx.select({ id: dossiersComptables.id, du: dossiersComptables.du, au: dossiersComptables.au, arreteLe: dossiersComptables.arreteLe }).from(dossiersComptables);
  return arretQuiRange(arrets, jour, saisiLe)?.id ?? null;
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
  /** Ses lignes de relevé, celles que son comptable vérifie (« 60 lignes »). */
  lignes: number;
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
    // Compté ici, sous la même isolation que le reste : une ligne d'une autre
    // entreprise ne peut pas grossir le compte. Et par la même règle que
    // l'arrêt (`dansLeDossier`) : une ligne arrivée après lui ne le grossit pas.
    const saisies = await tx.select({ jour: mouvementsBancaires.jour, saisiLe: mouvementsBancaires.createdAt }).from(mouvementsBancaires);
    const lignes = dossiers.map((d) => {
      const fenetre = fenetreDuDossierRange(d, dossiers);
      return saisies.filter((l) => dansLeDossier(fenetre, l.jour, l.saisiLe)).length;
    });
    return dossiers.map((d, i) => ({
      id: d.id,
      du: d.du,
      au: d.au,
      tailleOctets: d.tailleOctets,
      lignes: lignes[i],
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
  d: { du: string; au: string; arreteLe: Date; fichierCle: string; tailleOctets: number; empreinte: string; gardeJusquAu: string; excelCle: string | null; fecCle: string | null }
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
