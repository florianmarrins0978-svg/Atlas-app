// Pose le cas de la planche `appli/soignee/tva-acomptes-a-part.html` : le cas
// de sa capture du 26 décembre 2026 (`../tva-collectee-par-facture/poser-le-cas.mjs`,
// trois factures réglées en sept fois), plus un acompte reçu en décembre sur un
// devis parti à deux taux, avant sa facture. Les noms et les montants sont inventés.
// Usage, sur une base de démonstration fraîche (`npm run db:seed`) :
//   npx tsx appli/scripts/tva-acomptes-a-part/poser-le-cas.mjs
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { pool } from "../../../src/server/db/client";
import * as chantiersRepo from "../../../src/server/repositories/chantiers";
import * as clientsRepo from "../../../src/server/repositories/clients";
import * as devisRepo from "../../../src/server/repositories/devis";
import * as prixRepo from "../../../src/server/repositories/lignes-prix";
import { noterAcompteDuChantier } from "../../../src/server/repositories/paiements-facture";
import { fermerLimiteur } from "../../../src/server/rate-limit";

// Le cas des factures n'est pas recopié : il se rejoue tel qu'il est.
execFileSync("npx", ["tsx", fileURLToPath(new URL("../tva-collectee-par-facture/poser-le-cas.mjs", import.meta.url))], { stdio: "inherit" });

async function main() {
  const { rows } = await pool.query(
    `SELECT e.id AS entreprise, u.id AS utilisateur FROM entreprises e JOIN users u ON u.email = 'demo@atlas.local' WHERE e.nom = 'Atelier Démo'`
  );
  const [demo] = rows;
  if (!demo) throw new Error("Le compte de démonstration manque : npm run db:seed d'abord.");
  const ctx = { utilisateurId: demo.utilisateur, entrepriseId: demo.entreprise };
  const client = await clientsRepo.creerClient(ctx, { nom: "Garnier" });
  // Un devis à deux taux (sa demande du 27 décembre : « pour les accompte je
  // veux que tu fasse aussi la D ») : 720 € TTC à 20 %, 990 € TTC à 10 %.
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Salle de bains", clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Meuble vasque", "600.00", { tauxTva: "20.00" });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Pose et plomberie", "900.00", { tauxTva: "10.00" });
  const d = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, d.id);
  const r = await noterAcompteDuChantier(ctx, chantier.id, { date: "2026-12-10", montant: "513", moyen: "virement" });
  if (!r.ok) throw new Error(r.raison);
  console.log("Posé : l'acompte de 513 € du 10 décembre, sur le devis de la salle de bains.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await fermerLimiteur();
    await pool.end();
  });
