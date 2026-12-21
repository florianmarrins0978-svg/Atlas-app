// Fige le vrai écran Ma TVA, d'où part « Scanner un ticket », pour la planche
// du scan automatique (`appli/soignee/ticket-scan-automatique.html`), avec la
// feuille de style de l'appli servie par le serveur de développement : elle
// porte les classes de tout `src/`, celles de la prise d'un ticket comprises,
// que la planche monte vivante (`planche.tsx`). Rien ne s'écrit en base.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/ticket-scan-automatique/figer.mjs <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const [S] = process.argv.slice(2);
mkdirSync(S, { recursive: true });

const { nav, contexte, page } = await ouvrir();
try {
  const tva = `${new URL(page.url()).origin}/termines/tva`;
  await page.goto(tva, { waitUntil: "networkidle" });
  await page.locator('[data-atlas="gestes-deductible"]').waitFor({ timeout: 60000 });
  await page.waitForTimeout(800);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  writeFileSync(`${S}/ma-tva.json`, JSON.stringify(await corps(page, contexte)));
  writeFileSync(`${S}/texte.txt`, await page.locator("main").innerText());
  await page.screenshot({ path: `${S}/ma-tva.png` });
} finally {
  await nav.close();
}
