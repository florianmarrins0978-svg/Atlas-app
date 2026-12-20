import { and, eq, isNull } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { tarifs } from "../db/schema";
import type { Ctx } from "./context";
import { lireLeNombreTape } from "@/lib/montant-ecrivable";

/**
 * Un prix de tarif refusé, avec la phrase qui dit pourquoi : l'action la rend
 * à l'écran, l'assistant la dit dans son conflit. Levée et non rendue, parce
 * que quatre portes écrivent un tarif (l'écran, l'import, l'assistant, ce
 * qu'un devis apprend) et qu'aucune ne doit pouvoir l'oublier.
 */
export class PrixDeTarifRefuseError extends Error {
  constructor(readonly raison: string) {
    super(raison);
    this.name = "PrixDeTarifRefuseError";
  }
}

/**
 * Le prix tel qu'il l'a tapé, lu comme la base l'écrit : « 45,5 » devient
 * « 45.5 ». La case du prix est un champ de texte depuis le 7 décembre 2026
 * (elle montrait « 45.00 » tel que la base le rend) : sa virgule arrive donc
 * jusqu'ici, et c'est ici qu'elle se lit, par la règle de toute case
 * (`lireLeNombreTape`). Zéro reste un prix : un tarif neuf naît à 0 €.
 *
 * **Un prix négatif se refuse avec sa phrase** (sa demande du 17 décembre
 * 2026 : *« Huit autres écrans acceptent encore un prix négatif »*). Il
 * tombait sur la contrainte de la base, sans un mot à l'écran, et la case
 * gardait « -50 ».
 */
function prixLu(prix: string): string {
  const lu = lireLeNombreTape(prix, "un prix", "dans une case");
  if (!lu.ok) throw new PrixDeTarifRefuseError(lu.raison);
  return lu.valeur;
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

/**
 * Il modifie un tarif : il devient le sien.
 *
 * **`origine` repasse à NULL**, même sur un tarif né d'un devis (migration
 * 0233) : ce qu'il a touché de sa main est sa décision, et un devis suivant ne
 * la réécrit plus (`tarif-depuis-devis.ts`). Tous les appelants sont des gestes
 * de lui : l'écran Mes tarifs, l'import de sa liste, un geste de l'assistant
 * qu'il a coché. L'apprentissage passe par `corrigerTarifAppris`.
 */
export async function modifierTarif(ctx: Ctx, id: string, data: { intitule?: string; prix?: string; unite?: string }) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [row] = await tx
      .update(tarifs)
      .set({ ...data, ...(data.prix === undefined ? {} : { prix: prixLu(data.prix) }), origine: null, updatedAt: new Date() })
      .where(and(eq(tarifs.id, id), isNull(tarifs.deletedAt)))
      .returning();
    return row;
  });
}

/**
 * Ses tarifs, retirés compris : un tarif qu'il a retiré ne doit pas revenir
 * par un devis (`tarif-depuis-devis.ts`).
 */
export async function tarifsPourApprendre(ctx: Ctx) {
  const lignes = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => tx.select().from(tarifs));
  return lignes.map((t) => ({
    id: t.id,
    intitule: t.intitule,
    prix: t.prix,
    unite: t.unite,
    origine: t.origine ?? null,
    retire: t.deletedAt !== null,
  }));
}

/** Un tarif né d'un prix écrit sur un devis (migration 0233). */
export async function creerTarifAppris(ctx: Ctx, data: { intitule: string; prix: string; unite: string | null }) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [row] = await tx
      .insert(tarifs)
      .values({ entrepriseId: ctx.entrepriseId, intitule: data.intitule, prix: prixLu(data.prix), unite: data.unite, origine: "devis" })
      .returning();
    return row;
  });
}

/**
 * Un devis corrige le tarif qu'un devis a créé, et celui-là seul : la condition
 * sur `origine` est dans la requête, pas seulement dans la règle. S'il a
 * modifié ce tarif entre-temps, l'écriture ne touche rien.
 */
export async function corrigerTarifAppris(ctx: Ctx, id: string, data: { prix: string; unite: string | null }) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [row] = await tx
      .update(tarifs)
      .set({ prix: prixLu(data.prix), unite: data.unite, updatedAt: new Date() })
      .where(and(eq(tarifs.id, id), eq(tarifs.origine, "devis"), isNull(tarifs.deletedAt)))
      .returning();
    return row ?? null;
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
