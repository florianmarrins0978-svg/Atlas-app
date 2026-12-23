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

/** La catégorie retenue pour ce nom, si elle va à cet argent-là ; `null` : rien de retenu, sa pièce la dit. */
export type CategorieRetenue = (nom: string | null, sens: "entree" | "sortie") => CleCompta | null;

export async function categoriesRetenuesPar(tx: DbOrTx): Promise<CategorieRetenue> {
  const retenues = new Map((await tx.select({ cle: categoriesRetenues.cle, categorie: categoriesRetenues.categorie }).from(categoriesRetenues)).map((r) => [r.cle, r.categorie]));
  return (nom, sens) => {
    const categorie = nom === null ? undefined : retenues.get(nomDeFournisseur(nom));
    return estCleCompta(categorie) && categoriesDuSens(sens).includes(categorie) ? categorie : null;
  };
}

/** Une seule catégorie par fournisseur : la dernière demandée remplace celle d'avant. */
export async function retenirLaCategorie(tx: DbOrTx, entrepriseId: string, r: { fournisseur: string; categorie: CleCompta; par: string }): Promise<void> {
  const valeurs = { fournisseur: r.fournisseur, categorie: r.categorie, retenuePar: r.par, retenueLe: new Date() };
  await tx
    .insert(categoriesRetenues)
    .values({ entrepriseId, cle: nomDeFournisseur(r.fournisseur), ...valeurs })
    .onConflictDoUpdate({ target: [categoriesRetenues.entrepriseId, categoriesRetenues.cle], set: valeurs });
}

export type FournisseurRetenu = { id: string; fournisseur: string; categorie: CleCompta; par: string; le: Date };

/** Pour Réglages, « Par fournisseur ». */
export async function listerLesRetenues(ctx: Ctx): Promise<FournisseurRetenu[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
    (await tx.select().from(categoriesRetenues).orderBy(asc(categoriesRetenues.cle))).flatMap((r) =>
      estCleCompta(r.categorie) ? [{ id: r.id, fournisseur: r.fournisseur, categorie: r.categorie, par: r.retenuePar, le: r.retenueLe }] : []
    )
  );
}

/** « Remettre comme avant » une ligne rangée « Toujours pour » lui. */
export async function oublierLeFournisseur(tx: DbOrTx, fournisseur: string): Promise<void> {
  await tx.delete(categoriesRetenues).where(eq(categoriesRetenues.cle, nomDeFournisseur(fournisseur)));
}

/** « Ne plus retenir » : ses prochains tickets reprennent la catégorie que dit leur pièce ; ceux déjà rangés ne bougent pas. */
export async function nePlusRetenir(ctx: Ctx, id: string): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => tx.delete(categoriesRetenues).where(eq(categoriesRetenues.id, id)));
}
