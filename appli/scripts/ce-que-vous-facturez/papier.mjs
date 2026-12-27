// Rend le vrai PDF d'une facture en brouillon, par l'aperçu de l'appli.
// Le papier « Proposé » de la planche est rendu par le même moteur, avec
// `papier-propose.diff` appliqué le temps du rendu (puis retiré) :
//   git apply appli/scripts/ce-que-vous-facturez/papier-propose.diff
//   PLANCHE_CATEGORIE="Prestations de services" npx tsx appli/scripts/ce-que-vous-facturez/papier.mjs <chantier> prop.pdf
//   git apply -R appli/scripts/ce-que-vous-facturez/papier-propose.diff
import { writeFileSync } from "node:fs";
import { pool } from "../../../src/server/db/client";
import { genererPdfFacturePourApercu } from "../../../src/server/repositories/factures";

const [chantier, sortie] = process.argv.slice(2);
const { rows } = await pool.query(
  `SELECT e.id AS entreprise, u.id AS utilisateur, f.id AS facture FROM entreprises e JOIN users u ON u.email = 'demo@atlas.local'
   JOIN factures f ON f.entreprise_id = e.id AND f.chantier_id = $1 WHERE e.nom = 'Atelier Démo'`,
  [chantier]
);
const ctx = { utilisateurId: rows[0].utilisateur, entrepriseId: rows[0].entreprise };
writeFileSync(sortie, await genererPdfFacturePourApercu(ctx, rows[0].facture));
await pool.end();
