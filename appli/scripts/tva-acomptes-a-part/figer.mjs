// Fige la vraie page « TVA collectée » de décembre 2026, et « Mon entreprise »,
// pour la planche
// `appli/soignee/tva-acomptes-a-part.html`, sur le cas de `poser-le-cas.mjs`.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/tva-acomptes-a-part/figer.mjs <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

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
  // « Mon entreprise », où vit « Je reverse ma TVA aux impôts » : le réglage
  // qui choisirait la méthode D s'y dessine, à côté.
  await page.goto(`${origine}/reglages/identite`, { waitUntil: "networkidle" });
  await page.locator('[data-atlas="ecart-des-regimes"]').waitFor({ timeout: 60000 });
  await page.waitForTimeout(600);
  writeFileSync(`${S}/css-reglages.txt`, await feuilles(page, contexte));
  writeFileSync(`${S}/reglages.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/reglages.png`, fullPage: true });
} finally {
  await nav.close();
}
