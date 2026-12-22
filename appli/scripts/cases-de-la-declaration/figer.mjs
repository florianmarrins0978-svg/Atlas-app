// Fige le vrai écran Ma TVA avec un achat autoliquidé, pour la planche des
// cases de la déclaration (`appli/soignee/cases-de-la-declaration.html`).
// L'achat se range par la vraie feuille, interrupteur allumé. Usage :
//   ATLAS_ADRESSE=http://localhost:3001 DATABASE_URL=… node appli/scripts/cases-de-la-declaration/figer.mjs <dossier>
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
const base = new Client({ connectionString: process.env.DATABASE_URL });
await base.connect();
const effacer = () => base.query("DELETE FROM achats_tva WHERE fournisseur = $1", [FOURNISSEUR]);
await effacer();
try {
  await page.goto(`${new URL(page.url()).origin}/termines/tva`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Écrire à la main" }).click();
  await page.locator('[data-atlas="bascule-autoliquidation"]').waitFor({ timeout: 60000 });
  await page.fill('input[placeholder="Station, magasin…"]', FOURNISSEUR);
  await page.click('[data-nature="autre"]');
  await page.click('[data-atlas="bascule-autoliquidation"]');
  await page.fill('input[placeholder="0,00 €"]', "2400");
  await page.click('[data-atlas="moyen-achat"] [data-moyen="virement"]');
  await page.click('[data-atlas="ajouter-aux-achats"]');
  await page.locator('[data-atlas="ajouter-aux-achats"]').waitFor({ state: "detached", timeout: 30000 });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  writeFileSync(`${S}/ma-tva.json`, JSON.stringify(await corps(page, contexte)));
  writeFileSync(`${S}/texte.txt`, await page.locator("main").innerText());
} finally {
  await effacer();
  await base.end();
  await nav.close();
}
