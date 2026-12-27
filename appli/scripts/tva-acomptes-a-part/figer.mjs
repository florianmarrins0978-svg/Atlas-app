// Fige la vraie page « TVA collectée » de décembre 2026 pour la planche
// `appli/soignee/tva-acomptes-a-part.html`, sur le cas de `poser-le-cas.mjs`.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/tva-acomptes-a-part/figer.mjs <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const { Client } = createRequire(import.meta.url)("pg");

const S = process.argv[2];
if (!S) throw new Error("Usage : node figer.mjs <dossier>");
mkdirSync(S, { recursive: true });

const { nav, contexte, page } = await ouvrir();
try {
  const origine = new URL(page.url()).origin;
  await page.goto(`${origine}/termines/tva/collectee?annee=2026&t=12`, { waitUntil: "networkidle" });
  await page.locator('[data-atlas="total-calculette"]').waitFor({ timeout: 60000 });
  await page.waitForTimeout(600);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  writeFileSync(`${S}/collectee.json`, JSON.stringify(await corps(page, contexte)));
  writeFileSync(`${S}/texte.txt`, await page.locator("body").innerText());
  await page.screenshot({ path: `${S}/collectee.png`, fullPage: true });

  // Les règlements de chaque facture, lus dans la base : la variante B les
  // écrit sous le numéro, et rien ne s'y invente.
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    await db.query("BEGIN");
    const { rows: [e] } = await db.query("SELECT id FROM entreprises WHERE nom = 'Atelier Démo'");
    await db.query("SELECT set_config('app.entreprise_id', $1, true)", [e.id]);
    const { rows } = await db.query(
      `SELECT f.numero_commercial AS numero, p.montant::text AS montant, p.date_paiement::text AS date
         FROM paiements_facture p JOIN factures f ON f.id = p.facture_id
        ORDER BY p.date_paiement, p.created_at`
    );
    await db.query("COMMIT");
    const reglements = {};
    for (const r of rows) (reglements[r.numero] ??= []).push({ montant: r.montant, date: r.date });
    writeFileSync(`${S}/reglements.json`, JSON.stringify(reglements, null, 2));
  } finally {
    await db.end();
  }
} finally {
  await nav.close();
}
