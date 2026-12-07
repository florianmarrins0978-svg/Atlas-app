// Fige les VRAIS écrans de la planche « La case patron » : Réglages, Équipe, et
// le planning du jour ouvert, la liste des salariés dépliée sur le matin, avant
// puis après avoir coché les deux gars. Les coches sont de vrais gestes, qui
// passent par le serveur : c'est l'appli qui repeint la pastille et la barre.
//
//   ATLAS_ADRESSE=http://localhost:3007 node appli/scripts/case-patron/figer.mjs <dossier> <jour AAAA-MM-JJ>
//
// La base de démonstration doit porter 2 chantiers par jour, 2 salariés nommés
// et un chantier d'une journée au jour donné (voir `LISEZ-MOI.md`). Les coches
// sont retirées à la fin : le script se rejoue.
import { mkdirSync, writeFileSync } from "node:fs";
import { BASE, corps, feuilles, ouvrir } from "../../../scripts/planche-figee/figer.mjs";

const [SORTIE, JOUR] = process.argv.slice(2);
if (!SORTIE || !JOUR) throw new Error("usage : figer.mjs <dossier> <jour AAAA-MM-JJ>");
mkdirSync(SORTIE, { recursive: true });

const { nav, contexte, page } = await ouvrir();
const poser = async (nom) => {
  await page.waitForTimeout(1200);
  writeFileSync(`${SORTIE}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
  console.log("figé", nom);
};

await page.goto(`${BASE}/reglages/equipe`, { waitUntil: "domcontentloaded" });
await page.locator('[data-atlas="vos-salaries"]').waitFor();
await poser("01-reglages");
writeFileSync(`${SORTIE}/css.txt`, await feuilles(page, contexte));

await page.goto(`${BASE}/planning`, { waitUntil: "domcontentloaded" });
await page.locator(`button[data-jour="${JOUR}"]`).last().click();
const matin = page.locator('[data-atlas="demi"][data-bloc="matin"]').first();
await matin.locator('[data-atlas="equipe"]').click();
await matin.locator("[data-choix]").first().waitFor();
await poser("02-liste-vide");

for (const rang of ["1", "2"]) {
  await matin.locator(`[data-choix="${rang}"]`).click();
  await page.waitForTimeout(1800);
}
await poser("03-liste-deux");

// On rend la base comme on l'a trouvée.
for (const rang of ["1", "2"]) {
  await matin.locator(`[data-choix="${rang}"]`).click();
  await page.waitForTimeout(1800);
}
await nav.close();
