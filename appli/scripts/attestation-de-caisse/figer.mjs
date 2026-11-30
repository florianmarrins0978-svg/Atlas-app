// Fige le vrai écran « Mes données » pour la planche de l'attestation de caisse
// (`appli/soignee/attestation-de-caisse.html`). Rien n'est écrit dans la base. Usage :
//   ATLAS_ADRESSE=http://localhost:3001 node appli/scripts/attestation-de-caisse/figer.mjs <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2];
mkdirSync(S, { recursive: true });
const { nav, contexte, page } = await ouvrir();
try {
  await page.goto(`${BASE}/reglages/donnees`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  writeFileSync(`${S}/donnees.json`, JSON.stringify(await corps(page, contexte)));
  writeFileSync(`${S}/texte.txt`, await page.locator("main").innerText());
} finally {
  await nav.close();
}
