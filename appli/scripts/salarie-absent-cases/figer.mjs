// Fige la VRAIE feuille « Salarié absent ? » du planning, pour la planche des
// cases dorées (sa demande du 7 décembre 2026 : *« Fais-moi une planche pour
// salarié absent. Ne code rien, je veux une planche d'abord »*).
//
// Le geste se joue pour de vrai sur la base de démonstration, où trois
// salariés inventés existent (Jean, Pierre, Karim). Deux écrans en sortent :
// la feuille ouverte, tout le monde présent, et Jean absent le matin, avec
// « Pourquoi ? » et ses six motifs, que la planche reprend tels quels. Le
// script rend la journée telle qu'il l'a trouvée : Jean redevient présent.
// Usage, le serveur tournant sur la base de démo :
//   ATLAS_ADRESSE=http://localhost:3001 node appli/scripts/salarie-absent-cases/figer.mjs <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const [S] = process.argv.slice(2);
mkdirSync(S, { recursive: true });
const { nav, contexte, page } = await ouvrir();
const ecrire = async (nom) => {
  await page.waitForTimeout(800);
  writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/${nom}.png` });
};

await page.goto(`${BASE}/planning`);
await page.waitForTimeout(2500);
await page.locator('[data-atlas="grille-mois"] button[aria-label^="15 décembre"]').first().click();
await page.locator('[data-atlas="fermer-le-jour"]').first().waitFor();
await page.waitForTimeout(900);
await page.locator('[data-atlas="fermer-le-jour"]').first().click();
const feuille = page.locator('[data-atlas="feuille-absent"]');
await feuille.waitFor();
await ecrire("feuille");
writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));

const jean = feuille.locator('[data-atlas="salarie-du-jour"][data-rang="1"]');
await jean.locator('[data-atlas="piste-quand"][data-quand="matin"]').click();
await jean.locator('[data-atlas="choix-de-la-nature"]').waitFor();
await ecrire("jean-matin");

// On rend la journée telle qu'on l'a trouvée.
await jean.locator('[data-atlas="piste-quand"][data-quand="present"]').click();
await page.waitForFunction(() => !document.querySelector('[data-atlas="salarie-du-jour"][data-rang="1"] [data-atlas="choix-de-la-nature"]'));
await nav.close();
console.log("figé dans", S);
