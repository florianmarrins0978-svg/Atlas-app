// Pose dans le compte de démonstration le cas de la planche
// `appli/soignee/entreprise-a-l-etranger.html` : Domaine Peeters, une
// entreprise belge, son n° TVA belge et son adresse à Bruxelles, sans SIRET
// (elle n'en a pas). Le nom et le numéro sont inventés. Usage, sur une base de
// démonstration fraîche (`npm run db:seed`) :
//   npx tsx appli/scripts/entreprise-a-l-etranger/poser-le-cas.mjs
// Il écrit l'identifiant du client, pour `figer.mjs`.
import { pool } from "../../../src/server/db/client";
import * as clientsRepo from "../../../src/server/repositories/clients";

const { rows } = await pool.query(
  `SELECT e.id AS entreprise, u.id AS utilisateur FROM entreprises e JOIN users u ON u.email = 'demo@atlas.local' WHERE e.nom = 'Atelier Démo'`
);
if (!rows[0]) throw new Error("Le compte de démonstration manque : npm run db:seed d'abord.");
const ctx = { utilisateurId: rows[0].utilisateur, entrepriseId: rows[0].entreprise };

const peeters = await clientsRepo.creerClient(ctx, {
  nom: "Domaine Peeters",
  civilite: "entreprise",
  telephone: "06 21 43 65 87",
  adresse: "Avenue Louise 54, 1050 Bruxelles, Belgique",
});
await clientsRepo.mettreAJourClient(ctx, peeters.id, { numeroTva: "BE0123456749", email: "contact@domaine-peeters.be" });

console.log(JSON.stringify({ client: peeters.id }));
await pool.end();
