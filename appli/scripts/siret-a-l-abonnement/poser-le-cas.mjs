// Pose dans le compte de démonstration le cas de la planche
// `appli/soignee/siret-a-l-abonnement.html` : un artisan qui a passé la
// question du SIRET à la création de son compte (elle n'est pas requise,
// `src/lib/creation-compte.ts`), donc sans SIRET dans Mon entreprise, à l'un
// des deux moments de son essai :
//   carte : la carte pas encore posée, l'écran « Votre essai. » ;
//   essai : la carte posée, trois jours avant le premier prélèvement.
// Usage, sur une base de démonstration fraîche (`npm run db:seed`) :
//   npx tsx appli/scripts/siret-a-l-abonnement/poser-le-cas.mjs <carte|essai>
import { eq } from "drizzle-orm";
import { pool } from "../../../src/server/db/client";
import { withEntreprise } from "../../../src/server/db/with-entreprise";
import { abonnements } from "../../../src/server/db/schema";
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";

const moment = process.argv[2];
if (moment !== "carte" && moment !== "essai") throw new Error("Usage : poser-le-cas.mjs <carte|essai>");
const { rows } = await pool.query(
  `SELECT e.id AS entreprise, u.id AS utilisateur FROM entreprises e JOIN users u ON u.email = 'demo@atlas.local' WHERE e.nom = 'Atelier Démo'`
);
if (!rows[0]) throw new Error("Le compte de démonstration manque : npm run db:seed d'abord.");
const ctx = { utilisateurId: rows[0].utilisateur, entrepriseId: rows[0].entreprise };

await entreprisesRepo.mettreAJourEntreprise(ctx, { siret: null });
const jour = 24 * 3600 * 1000;
await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
  await tx.delete(abonnements).where(eq(abonnements.entrepriseId, ctx.entrepriseId));
  await tx.insert(abonnements).values({
    entrepriseId: ctx.entrepriseId,
    formule: "artisan",
    periodicite: "mensuelle",
    statut: "essai",
    carteRequise: true,
    // La carte posée, le prestataire tient l'essai : l'identifiant est inventé,
    // aucun appel ne part vers lui.
    abonnementPrestataire: moment === "essai" ? "sub_planche_siret" : null,
    periodeFin: new Date(Date.now() + (moment === "essai" ? 3 : 15) * jour),
  });
});
console.log(JSON.stringify({ moment }));
await pool.end();
