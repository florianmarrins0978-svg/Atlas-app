// Les règlements de décembre de chaque facture, avec la TVA que l'appli leur
// compte, lus par le relevé lui-même (`releveTvaCollectee`) : les variantes B
// et C les écrivent, et rien ne s'y invente ni ne s'y recalcule.
// Usage, après `poser-le-cas.mjs` :
//   npx tsx appli/scripts/tva-acomptes-a-part/lire-les-reglements.mjs <dossier de figer.mjs>
import { writeFileSync } from "node:fs";
import { pool } from "../../../src/server/db/client";
import { releveTvaCollectee } from "../../../src/server/repositories/factures";
import { fermerLimiteur } from "../../../src/server/rate-limit";

const S = process.argv[2];
if (!S) throw new Error("Usage : lire-les-reglements.mjs <dossier>");

async function main() {
  const { rows } = await pool.query(
    `SELECT e.id AS entreprise, u.id AS utilisateur FROM entreprises e JOIN users u ON u.email = 'demo@atlas.local' WHERE e.nom = 'Atelier Démo'`
  );
  const [demo] = rows;
  if (!demo) throw new Error("Le compte de démonstration manque : npm run db:seed d'abord.");
  const releve = await releveTvaCollectee({ utilisateurId: demo.utilisateur, entrepriseId: demo.entreprise }, "2026-12-01", "2026-12-31");
  const reglements = {};
  for (const l of releve.lignes.filter((x) => x.motif === "paiement").sort((a, b) => a.dateEmission.localeCompare(b.dateEmission))) {
    (reglements[l.numeroCommercial] ??= []).push({ montant: l.totalTtc, tva: l.totalTva, date: l.dateEmission });
  }
  writeFileSync(`${S}/reglements.json`, JSON.stringify(reglements, null, 2));
  console.log(reglements);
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
