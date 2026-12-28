import { identifiantPourEmailProuve } from "../src/server/identite-externe";
import type { Ctx } from "../src/server/repositories/context";
import { lirePersonne } from "../src/server/repositories/personne";

/**
 * LE COMPTE DE DÉMONSTRATION, TROUVÉ COMME L'APPLI LE TROUVE À LA CONNEXION.
 *
 * Les outils des planches et des suites posent leurs cas dans le compte du jeu
 * de démonstration (`npm run db:seed`). Huit outils le cherchaient par une
 * jointure sur `entreprises` sans contexte : sous le verrou de la table
 * (`ARCHITECTURE.md` §779), elle ne rend rien, et l'outil s'arrêtait sur « le
 * compte de démonstration manque » alors qu'il est là. Quatre suites et une
 * capture recopiaient la même recherche, sous un rôle qui traverse la RLS.
 *
 * L'utilisateur se lit par son courriel (`identifiantPourEmailProuve`, `users`
 * n'est pas cloisonnée), puis son entreprise par sa première adhésion, sous son
 * propre contexte (`lirePersonne`, la politique de la migration 0012) : les deux
 * fonctions de la connexion, qui marchent sous tous les rôles.
 *
 * Elle passe par la connexion de l'appli (`src/server/db/client`). Deux
 * lectures gardent la leur, et c'est pourquoi elles restent à part :
 * `entrepriseDeDemonstration` (`_effectif-e2e.ts`) lit par la connexion que la
 * suite lui donne, et `test-diagnostic-quatre-issues-e2e.ts` ouvre son propre
 * `Pool` ; la connexion de l'appli, ouverte en plus, resterait ouverte après
 * leur `pool.end()` et la suite attendrait cinq minutes pour finir.
 */
export async function leCompteDeDemo(): Promise<Ctx> {
  const utilisateurId = await identifiantPourEmailProuve("demo@atlas.local");
  const entrepriseId = utilisateurId ? (await lirePersonne(utilisateurId)).entrepriseId : null;
  if (!utilisateurId || !entrepriseId) throw new Error("Le compte de démonstration manque : npm run db:seed d'abord.");
  return { utilisateurId, entrepriseId };
}
