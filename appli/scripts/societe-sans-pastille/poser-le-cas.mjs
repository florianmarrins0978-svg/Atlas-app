// Pose dans le compte de démonstration le cas de la planche
// `appli/soignee/societe-sans-pastille.html` : SARL Les Tilleuls, une société
// nommée sans pastille, et le Collège Jules Verne, une collectivité nommée sans
// pastille, chacun avec son téléphone et son adresse, sans SIRET. Les noms, les
// numéros et les adresses sont inventés. Usage, sur une base de démonstration
// fraîche (`npm run db:seed`) :
//   npx tsx appli/scripts/societe-sans-pastille/poser-le-cas.mjs
// Il écrit l'identifiant des deux clients, pour `figer.mjs`.
import { pool } from "../../../src/server/db/client";
import * as clientsRepo from "../../../src/server/repositories/clients";

const { rows } = await pool.query(
  `SELECT e.id AS entreprise, u.id AS utilisateur FROM entreprises e JOIN users u ON u.email = 'demo@atlas.local' WHERE e.nom = 'Atelier Démo'`
);
if (!rows[0]) throw new Error("Le compte de démonstration manque : npm run db:seed d'abord.");
const ctx = { utilisateurId: rows[0].utilisateur, entrepriseId: rows[0].entreprise };

const tilleuls = await clientsRepo.creerClient(ctx, {
  nom: "SARL Les Tilleuls",
  telephone: "05 56 12 34 78",
  adresse: "18 avenue de la Gare, 33000 Bordeaux",
});

const college = await clientsRepo.creerClient(ctx, {
  nom: "Collège Jules Verne",
  telephone: "02 40 12 34 56",
  adresse: "4 rue des Écoles, 44000 Nantes",
});

console.log(JSON.stringify({ client: tilleuls.id, college: college.id }));
await pool.end();
