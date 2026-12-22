// Fige les vrais écrans de Ma TVA pour la planche de l'autoliquidation
// (`appli/soignee/autoliquidation.html`) : la feuille de l'achat d'une facture
// de sous-traitant photographiée, puis Ma TVA avec cet achat rangé. Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… node appli/scripts/autoliquidation/figer.mjs <dossier>
// L'achat d'essai est effacé à la fin : la base de démonstration reste telle qu'elle était.
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const exiger = createRequire(import.meta.url);
const { Client } = exiger("pg");
const S = process.argv[2];
mkdirSync(S, { recursive: true });
const FOURNISSEUR = "TERRASSEMENT MARTIN";

const { nav, contexte, page } = await ouvrir();
const garder = async (nom) => writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
const base = new Client({ connectionString: process.env.DATABASE_URL });
await base.connect();
const effacer = () => base.query("DELETE FROM achats_tva WHERE fournisseur = $1", [FOURNISSEUR]);
await effacer();
try {
  await page.goto(`${new URL(page.url()).origin}/termines/tva`, { waitUntil: "networkidle" });
  await page.locator('input[type="file"]').first().setInputFiles("appli/soignee/ticket-sur-le-genou.jpg");
  await page.locator('[data-atlas="ajouter-aux-achats"]').waitFor({ timeout: 90000 });
  const feuille = page.locator('[data-atlas="ajouter-aux-achats"]').locator("xpath=..");
  await feuille.locator('input[placeholder="Station, magasin…"]').fill(FOURNISSEUR);
  await feuille.locator('[data-nature="autre"]').click();
  await feuille.locator('input[placeholder="0,00 €"]').fill("2 400,00");
  // Une facture d'autoliquidation est hors taxe : aucun taux, aucune TVA.
  await feuille.locator('input[placeholder="aucun"]').fill("");
  await feuille.locator('[data-atlas="moyen-achat"] [data-moyen="virement"]').click();
  await page.waitForTimeout(600);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  await garder("1-feuille");
  await page.click('[data-atlas="ajouter-aux-achats"]');
  await page.locator('[data-atlas="ajouter-aux-achats"]').waitFor({ state: "detached", timeout: 30000 });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  await garder("2-ma-tva");
} finally {
  await effacer();
  await base.end();
  await nav.close();
}
