import { identifiantPourEmailProuve } from "../../src/server/identite-externe";
import type { Ctx } from "../../src/server/repositories/context";
import { lirePersonne } from "../../src/server/repositories/personne";

/**
 * LE COMPTE DE DÉMONSTRATION, TROUVÉ COMME L'APPLI LE TROUVE À LA CONNEXION.
 *
 * Les outils des planches posent leurs cas dans le compte du jeu de
 * démonstration (`npm run db:seed`). Sept le cherchaient chacun par la même
 * jointure sur `entreprises`, sans contexte : sous le verrou de la table
 * (`ARCHITECTURE.md` §779), elle ne rend rien, et l'outil s'arrêtait sur « le
 * compte de démonstration manque » alors qu'il est là.
 *
 * L'utilisateur se lit par son courriel (`identifiantPourEmailProuve`, `users`
 * n'est pas cloisonnée), puis son entreprise par sa première adhésion, sous son
 * propre contexte (`lirePersonne`, la politique de la migration 0012) : les deux
 * fonctions de la connexion, sans rien recopier.
 */
export async function leCompteDeDemo(): Promise<Ctx> {
  const utilisateurId = await identifiantPourEmailProuve("demo@atlas.local");
  const entrepriseId = utilisateurId ? (await lirePersonne(utilisateurId)).entrepriseId : null;
  if (!utilisateurId || !entrepriseId) throw new Error("Le compte de démonstration manque : npm run db:seed d'abord.");
  return { utilisateurId, entrepriseId };
}
