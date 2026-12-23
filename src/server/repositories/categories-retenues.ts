import { asc, eq } from "drizzle-orm";
import type { DbOrTx } from "../db/client";
import { withEntreprise } from "../db/with-entreprise";
import { categoriesRetenues } from "../db/schema";
import { nomDeFournisseur } from "@/lib/achat-tva";
import { categoriesDuSens, estCleCompta, type CleCompta } from "@/lib/categories-comptables";
import type { Ctx } from "./context";

/**
 * « TOUJOURS POUR GARAGE DU PONT » (migration 0259, sa demande du 23 décembre
 * 2026 : *« que les prochaines fois, le dossier se remplisse avec ces
 * intitulés »*). La catégorie se pose quand le ticket ou la ligne ENTRE
 * (`insererAchat`, `ajouterMouvements`), jamais à la lecture : retenir ou
 * oublier un fournisseur ne change pas un dossier déjà arrêté.
 */

/** Ce qui vaut pour chaque nom : de deux lignes qui l'ont retenu, la dernière. */
async function lireLesRetenues(tx: DbOrTx) {
  const toutes = await tx.select().from(categoriesRetenues).orderBy(asc(categoriesRetenues.retenueLe));
  return new Map(toutes.flatMap((r) => (estCleCompta(r.categorie) ? [[r.cle, { ...r, categorie: r.categorie }] as const] : [])));
}

/** La catégorie retenue pour ce nom, si elle va à cet argent-là ; `null` : rien de retenu, sa pièce la dit. */
export type CategorieRetenue = (nom: string | null, sens: "entree" | "sortie") => CleCompta | null;

export async function categoriesRetenuesPar(tx: DbOrTx): Promise<CategorieRetenue> {
  const retenues = await lireLesRetenues(tx);
  return (nom, sens) => {
    const categorie = nom === null ? undefined : retenues.get(nomDeFournisseur(nom))?.categorie;
    return categorie && categoriesDuSens(sens).includes(categorie) ? categorie : null;
  };
}

/** Les lignes dont la correction a demandé « Toujours ». */
export async function lignesQuiRetiennent(tx: DbOrTx): Promise<ReadonlySet<string>> {
  return new Set((await tx.select({ id: categoriesRetenues.ligneId }).from(categoriesRetenues)).map((r) => r.id));
}

/** Une ligne n'en retient qu'une : corrigée encore, la sienne se remplace. */
export async function retenirLaCategorie(tx: DbOrTx, entrepriseId: string, r: { ligneId: string; fournisseur: string; categorie: CleCompta; par: string }): Promise<void> {
  const valeurs = { cle: nomDeFournisseur(r.fournisseur), fournisseur: r.fournisseur, categorie: r.categorie, retenuePar: r.par, retenueLe: new Date() };
  await tx
    .insert(categoriesRetenues)
    .values({ entrepriseId, ligneId: r.ligneId, ...valeurs })
    .onConflictDoUpdate({ target: [categoriesRetenues.entrepriseId, categoriesRetenues.ligneId], set: valeurs });
}

export type FournisseurRetenu = { id: string; fournisseur: string; categorie: CleCompta; par: string; le: Date };

/** Pour Réglages, « Par fournisseur ». */
export async function listerLesRetenues(ctx: Ctx): Promise<FournisseurRetenu[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
    [...(await lireLesRetenues(tx)).values()]
      .map((r) => ({ id: r.id, fournisseur: r.fournisseur, categorie: r.categorie, par: r.retenuePar, le: r.retenueLe }))
      .sort((a, b) => a.fournisseur.localeCompare(b.fournisseur, "fr"))
  );
}

/** « Remettre comme avant » une ligne corrigée : ce qu'elle retenait s'oublie. Rend le fournisseur, ou `null`. */
export async function oublierCeQueRetient(tx: DbOrTx, ligneId: string): Promise<string | null> {
  const [oubliee] = await tx.delete(categoriesRetenues).where(eq(categoriesRetenues.ligneId, ligneId)).returning({ fournisseur: categoriesRetenues.fournisseur });
  return oubliee?.fournisseur ?? null;
}

/** « Ne plus retenir » : ses prochains tickets reprennent la catégorie que dit leur pièce ; ceux déjà rangés ne bougent pas. */
export async function nePlusRetenir(ctx: Ctx, id: string): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [r] = await tx.select({ cle: categoriesRetenues.cle }).from(categoriesRetenues).where(eq(categoriesRetenues.id, id));
    if (r) await tx.delete(categoriesRetenues).where(eq(categoriesRetenues.cle, r.cle));
  });
}
