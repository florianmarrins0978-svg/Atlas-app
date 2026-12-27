// Fige le vrai « Mon entreprise » de la planche `appli/soignee/tva-d-une-vente.html`,
// deux fois : « Vous facturez » sur « Des ventes de biens », puis sur « Les
// deux ». Le réglage se touche à l'écran, comme il le ferait, et se rend à
// « Des prestations » à la fin (le jeu de démonstration). Usage, le serveur
// sur la base de démonstration :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/tva-d-une-vente/figer.mjs <dossier>
import { writeFileSync } from "node:fs";
import { ouvrir, corps, feuilles, BASE } from "../../../scripts/planche-figee/figer.mjs";
const [D] = process.argv.slice(2);
if (!D) throw new Error("Usage : node figer.mjs <dossier>");
const { nav, contexte, page } = await ouvrir();
const sortie = { css: [] };
const choisir = async (valeur) => {
  await page.goto(`${BASE}/reglages/identite`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForSelector("text=Je reverse ma TVA aux impôts", { timeout: 60000 });
  const rangee = page.locator(`[data-atlas="vous-facturez-${valeur}"]`);
  if ((await rangee.getAttribute("aria-checked")) !== "true") {
    await rangee.click();
    await page.waitForFunction((s) => document.querySelector(s)?.getAttribute("aria-checked") === "true", `[data-atlas="vous-facturez-${valeur}"]`);
    await page.waitForTimeout(1200);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector("text=Je reverse ma TVA aux impôts", { timeout: 60000 });
  }
  await page.waitForTimeout(800);
  sortie.css.push(await feuilles(page, contexte));
  return corps(page, contexte);
};
try {
  sortie.biens = await choisir("biens");
  sortie.deux = await choisir("les_deux");
  writeFileSync(`${D}/figes.json`, JSON.stringify(sortie));
} finally {
  await choisir("prestations");
  await nav.close();
}
