// Fige le vrai écran Réglages, Identité, pour la planche de la fin d'exercice
// (`appli/soignee/fin-d-exercice.html`) : fermé, puis la liste de la forme
// juridique ouverte, dont la planche reprend le dessin pour les douze mois.
// Rien n'est écrit dans la base. Usage :
//   ATLAS_ADRESSE=http://localhost:3001 node appli/scripts/fin-d-exercice/figer.mjs <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2];
mkdirSync(S, { recursive: true });
const { nav, contexte, page } = await ouvrir();
const garder = async (nom) => writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
try {
  await page.goto(`${BASE}/reglages/identite`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  await garder("1-identite");
  await page.getByRole("button", { expanded: false }).filter({ hasText: /SASU|EI|EURL|SAS/ }).first().click();
  await page.waitForTimeout(500);
  await garder("2-liste");
} finally {
  await nav.close();
}
