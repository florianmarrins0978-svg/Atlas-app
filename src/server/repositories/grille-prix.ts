import { and, eq, sql } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { grillePrix } from "../db/schema";
import type { Ctx } from "./context";
import { celluleDeNature, type Cellule, type Grilles } from "../../lib/grille-prix";
import { lireUnMontantTape } from "../../lib/import-tarifs";
import { lireGrilles } from "./grilles-reglables";

/**
 * La nature d'un travail, telle qu'elle voyage entre l'écran et la base.
 *
 * **Une chaîne, et non plus une liste fermée depuis le 14 août 2026** : le
 * patron ajoute ses propres travaux (`natures_grille`). Ce qui protège la table
 * n'a pas bougé — une case inconnue de ses grilles n'écrit nulle part, voir
 * `poserPrixGrille`.
 */
export type NatureGrilleServeur = string;

/**
 * La grille de prix du fendage, en base.
 *
 * Les bornes des tranches et la façon de désigner une case vivent dans
 * `src/lib/grille-prix.ts` : fonctions pures, éprouvables sans base, et
 * discutables avec le patron sans lire une requête. Ce fichier ne fait que lire
 * et écrire.
 *
 * **Tout passe par `withEntreprise`** — ce sont ses prix de vente, et une
 * requête posée hors de ce cadre ne renverrait rien, silencieusement
 * (`CLAUDE.md` §3).
 */

export type CasePleine = {
  nature: string;
  cellule: Cellule;
  prix: string;
  origine: "saisi" | "devis";
  constateLe: Date;
};

/** Toutes les cases remplies, toutes natures confondues. */
export async function lireGrillePrix(ctx: Ctx, grillesConnues?: Grilles): Promise<CasePleine[]> {
  const grilles = grillesConnues ?? (await lireGrilles(ctx));
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx.select().from(grillePrix);
    return lignes
      .map((l) => {
        const cellule = celluleDeNature(l.nature, l.cellule, grilles);
        // Une clé qu'aucune tranche ne reconnaît : les bornes ont changé depuis
        // qu'elle a été écrite. On l'ignore plutôt que d'afficher un prix sans
        // savoir à quel arbre il correspond — et on ne la supprime pas, pour
        // qu'un retour en arrière sur les bornes la retrouve.
        return cellule
          ? { nature: l.nature, cellule, prix: l.prix, origine: l.origine, constateLe: l.constateLe }
          : null;
      })
      .filter((c): c is CasePleine => c !== null);
  });
}

/**
 * Une grille sous la forme qu'attend `prixDuFendage` : clé de case → prix.
 *
 * **Une nature à la fois, et jamais deux mélangées.** `d70` désigne une case
 * chez l'abattage comme chez le fendage : les réunir ferait chiffrer une fente
 * au prix d'un démontage.
 */
export async function prixConnusDe(ctx: Ctx, nature: string, grillesConnues?: Grilles): Promise<Map<string, string>> {
  const cases = await lireGrillePrix(ctx, grillesConnues);
  return new Map(cases.filter((c) => c.nature === nature).map((c) => [c.cellule.cle, c.prix]));
}

/**
 * Pose ou corrige le prix d'une case.
 *
 * Un prix vide ou nul **efface** la case au lieu d'y écrire zéro : une case
 * qu'on vide redevient une question posée, alors qu'un zéro enregistré se
 * proposerait sur un devis avec l'autorité de sa grille.
 *
 * `origine` distingue ce qu'il a décidé à l'avance (`saisi`) de ce qu'il a
 * réellement pratiqué (`devis`). Une saisie à la main l'emporte toujours sur une
 * observation — c'est sa décision explicite, contre une déduction.
 */
export async function poserPrixGrille(
  ctx: Ctx,
  nature: string,
  cle: string,
  prix: string | null,
  origine: "saisi" | "devis" = "saisi"
): Promise<{ ok: true } | { ok: false; raison: string; prix: string | null }> {
  // **La case est validée ici, contre la liste des cases possibles.** C'est ce
  // qui fait qu'une clé fabriquée depuis un navigateur n'écrit rien : la garde
  // n'est pas dans l'écran, qui ne protège que ce qu'on regarde.
  const grilles = await lireGrilles(ctx);
  if (!celluleDeNature(nature, cle, grilles)) return { ok: false, raison: "Cette case n'existe plus.", prix: null };

  // **Lu par LA lecture d'un montant tapé** (`lireUnMontantTape`, vague 2 des
  // doublons, 17 décembre 2026) : « 1 200 », « 250 € », « 250,50 », et
  // l'arrondi au centime en décimal exact. La case avait sa propre lecture et
  // s'écrivait en virgule flottante : « 1,005 » y perdait son centime, « 1e3 »
  // s'écrivait 1 000 €. Une case vide, ou à zéro, s'efface.
  //
  // **Ce qui ne se lit pas ne l'efface plus** (sa demande du 17 décembre 2026 :
  // *« Huit autres écrans acceptent encore un prix négatif »*) : « -50 » ou
  // « gratuit » effaçaient le prix posé sans un mot. Le refus se rend avec ce
  // que la case garde, et l'écran s'y remet.
  const lu = lireUnMontantTape(prix ?? "", "un prix");
  if (!lu.ok) return { ok: false, raison: lu.raison, prix: (await prixConnusDe(ctx, nature, grilles)).get(cle) ?? null };
  const montant = lu.montant;
  if (montant === null) {
    await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
      await tx.delete(grillePrix).where(and(eq(grillePrix.nature, nature), eq(grillePrix.cellule, cle)));
    });
    return { ok: true };
  }

  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .insert(grillePrix)
      .values({ entrepriseId: ctx.entrepriseId, nature, cellule: cle, prix: montant, origine })
      .onConflictDoUpdate({
        target: [grillePrix.entrepriseId, grillePrix.nature, grillePrix.cellule],
        set: { prix: montant, origine, constateLe: sql`now()` },
        // Une observation ne piétine pas une décision : si le patron a posé ce
        // prix lui-même dans les réglages, un devis ne le réécrit pas dans son
        // dos. L'inverse, si : ce qu'il vient d'écrire sur un vrai devis vaut
        // mieux qu'une observation plus ancienne.
        setWhere:
          origine === "saisi" ? undefined : sql`${grillePrix.origine} = 'devis'`,
      });
  });
  return { ok: true };
}
