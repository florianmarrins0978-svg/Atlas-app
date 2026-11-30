// Fige les vrais écrans pour la planche de l'aperçu du dossier
// (`appli/soignee/apercu-du-dossier.html`) : « Pour mon comptable » avec la
// feuille « Arrêter mon dossier ici » ouverte, puis la visionneuse de Cause
// (celle d'une facture d'exemple : seule sa page change dans la planche).
// Rien n'est écrit dans la base. Usage :
//   ATLAS_ADRESSE=http://localhost:3001 node appli/scripts/apercu-du-dossier/figer.mjs <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2];
mkdirSync(S, { recursive: true });
const { nav, contexte, page } = await ouvrir();
const garder = async (nom) => writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
try {
  await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
  await page.click('[data-atlas="arreter-mon-dossier"]');
  await page.locator('[data-atlas="arreter-et-ranger"]').waitFor();
  await page.waitForTimeout(500);
  let css = await feuilles(page, contexte);
  await garder("1-feuille");
  const params = new URLSearchParams({ fichier: "/api/factures/exemple/pdf", de: "Aperçu du dossier", titre: "Du 1er au 30 novembre" });
  await page.goto(`${BASE}/documents/pdf?${params}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  css += "\n" + (await feuilles(page, contexte));
  await garder("2-visionneuse");
  writeFileSync(`${S}/css.txt`, css);
} finally {
  await nav.close();
}
