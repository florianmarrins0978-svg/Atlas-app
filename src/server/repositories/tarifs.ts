import { and, eq, isNull } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { tarifs } from "../db/schema";
import type { Ctx } from "./context";
import { chiffreCanonique } from "@/lib/chiffre-saisi";

/**
 * Le prix tel qu'il l'a tapé, lu comme la base l'écrit : « 45,5 » devient
 * « 45.5 ». La case du prix est un champ de texte depuis le 7 décembre 2026
 * (elle montrait « 45.00 » tel que la base le rend) : sa virgule arrive donc
 * jusqu'ici, et c'est ici qu'elle se lit, comme pour les lignes d'un devis
 * (`chiffre-saisi.ts`). Un prix illisible se refuse : la base l'aurait refusé
 * aussi, sans dire pourquoi.
 */
function prixLu(prix: string): string {
  const lu = chiffreCanonique(prix);
  if (lu === null) throw new Error(`Prix de tarif illisible : « ${prix} »`);
  return lu;
}

export async function listerTarifs(ctx: Ctx) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.select().from(tarifs).where(isNull(tarifs.deletedAt))
  );
}

// Relit le prix ACTUEL du tarif — jamais celui mémorisé dans une proposition
// potentiellement ancienne (remédiation : ne jamais persister un montant sans
// le revérifier côté serveur au moment de la confirmation).
export async function getTarif(ctx: Ctx, id: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const rows = await tx
      .select()
      .from(tarifs)
      .where(and(eq(tarifs.id, id), isNull(tarifs.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  });
}

export async function creerTarif(ctx: Ctx, data: { intitule: string; prix: string; unite?: string }) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [row] = await tx
      .insert(tarifs)
      .values({ entrepriseId: ctx.entrepriseId, ...data, prix: prixLu(data.prix) })
      .returning();
    return row;
  });
}

export async function modifierTarif(ctx: Ctx, id: string, data: { intitule?: string; prix?: string; unite?: string }) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [row] = await tx
      .update(tarifs)
      .set({ ...data, ...(data.prix === undefined ? {} : { prix: prixLu(data.prix) }), updatedAt: new Date() })
      .where(and(eq(tarifs.id, id), isNull(tarifs.deletedAt)))
      .returning();
    return row;
  });
}

export async function supprimerTarif(ctx: Ctx, id: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(tarifs)
      .set({ deletedAt: new Date() })
      .where(and(eq(tarifs.id, id), isNull(tarifs.deletedAt)));
  });
}
