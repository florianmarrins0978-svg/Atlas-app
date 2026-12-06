import { and, eq, isNull } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { grillePrix, tarifs } from "../db/schema";
import type { Ctx } from "./context";

/**
 * L'entreprise a-t-elle posé au moins un prix de vente : un tarif (main
 * d'œuvre, machine, ligne libre) ou une case de grille ? C'est ce qui éteint
 * la carte « Vos prix » de l'accueil (`src/lib/carte-vos-prix.ts`).
 *
 * **Une case de grille compte, même apprise d'un devis** (`origine = devis`) :
 * c'est son prix, constaté sur un devis qu'il a écrit.
 *
 * **L'entreprise est nommée dans la requête, en plus de la RLS.** Sous un rôle
 * qui la traverse (le serveur des suites navigateur), un compte neuf verrait
 * les tarifs du jeu de démonstration, et la carte ne se montrerait jamais :
 * la réponse doit être la même sous tous les rôles.
 */
export async function aDejaUnPrix(ctx: Ctx): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [tarif] = await tx
      .select({ id: tarifs.id })
      .from(tarifs)
      .where(and(eq(tarifs.entrepriseId, ctx.entrepriseId), isNull(tarifs.deletedAt)))
      .limit(1);
    if (tarif) return true;
    const [casePleine] = await tx
      .select({ id: grillePrix.id })
      .from(grillePrix)
      .where(eq(grillePrix.entrepriseId, ctx.entrepriseId))
      .limit(1);
    return casePleine !== undefined;
  });
}
