// Fige les vrais écrans de la planche `appli/soignee/factures-cause.html` (sa
// demande du 28 décembre 2026 : « il faudrais un endroit où je range les
// facture de mes client »). Le compte de démonstration est l'éditeur
// (`ATLAS_EDITEUR_EMAIL=demo@atlas.local`) : les Réglages montrent la porte des
// idées reçues, la seule porte qui lui soit réservée (`src/server/editeur.ts`).
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/factures-cause/figer.mjs <dossier>
import { writeFileSync } from "node:fs";
import { ouvrir, corps, feuilles, BASE } from "../../../scripts/planche-figee/figer.mjs";
const [D] = process.argv.slice(2);
if (!D) throw new Error("Usage : node figer.mjs <dossier>");
const { nav, contexte, page } = await ouvrir();

async function figer(chemin, marque) {
  await page.goto(`${BASE}${chemin}`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForSelector(marque, { timeout: 60000 });
  await page.waitForTimeout(800);
  return corps(page, contexte);
}

const reglages = await figer("/reglages", '[data-atlas="porte-idees-recues"]');
const css = await feuilles(page, contexte);
const idees = await figer("/reglages/idees-recues", "h1");
writeFileSync(`${D}/figes.json`, JSON.stringify({ css, reglages, idees }));
await nav.close();
