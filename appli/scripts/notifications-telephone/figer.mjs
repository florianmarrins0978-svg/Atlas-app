// Fige les VRAIS écrans de la planche « Les notifications sur le téléphone »
// (sa demande du 8 décembre 2026 : « c'est possible de recevoir une
// notification sur mon téléphone ? », puis « je veux bien la planche des
// notifications »). Réglages › Notifications tel qu'il est, et l'accueil avec
// la carte de réponse que le jeu de démonstration porte déjà (la correction
// demandée par M. Faucher sur « Reprise de toiture ») : c'est elle que la
// notification ouvre. La planche retouche ensuite ces écrans (`composer.mjs`).
//
// Usage, sur une base de démonstration fraîche :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/notifications-telephone/figer.mjs <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import { ouvrir, corps, feuilles, BASE } from "../../../scripts/planche-figee/figer.mjs";

const [dossier] = process.argv.slice(2);
if (!dossier) throw new Error("Usage : node appli/scripts/notifications-telephone/figer.mjs <dossier>");
mkdirSync(`${dossier}/vu`, { recursive: true });
const etats = {};

const { nav, contexte, page } = await ouvrir();
for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(page.url()); essai++) {
  const cases = page.locator('input[type="checkbox"]');
  for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check().catch(() => {});
  await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click().catch(() => {});
  await page.waitForTimeout(1500);
}

await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
await page.waitForSelector('[data-atlas="carte-reponse"]', { timeout: 90000 });
await page.waitForTimeout(2000);
if (!(await page.getByText("Correction demandée").count())) {
  throw new Error("La carte « Correction demandée » manque : la base de démonstration n'est pas amorcée.");
}
etats.accueil = await corps(page, contexte);
await page.screenshot({ path: `${dossier}/vu/accueil.png` });

await page.goto(`${BASE}/reglages/notifications`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=Ce qui vous est toujours signalé", { timeout: 90000 });
await page.waitForTimeout(2000);
writeFileSync(`${dossier}/css.txt`, await feuilles(page, contexte));
etats.reglages = await corps(page, contexte);
await page.screenshot({ path: `${dossier}/vu/reglages.png` });

writeFileSync(`${dossier}/etats.json`, JSON.stringify(etats));
await nav.close();
console.log(`Figé dans ${dossier} : ${Object.keys(etats).join(", ")}`);
