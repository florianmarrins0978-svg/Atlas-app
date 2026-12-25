// Fige la VRAIE fiche d'un apprenti, pour la planche « Du, Au : un seul
// calendrier » (sa demande du 25 décembre 2026 : « quand je clique sur le
// calendrier je dois pouvoir sur le même calendrier sélectionner les dates de
// début et si je clique sur une autre date plus loin ça définit la date de fin,
// comme quand on sélectionne ses dates pour prendre un billet d'avion aller
// retour ou un séjour à l'hôtel »).
//
// Le geste se joue pour de vrai sur la base de démonstration : Léa, salariée 3,
// mise en apprentissage dans Réglages, Équipe ; sa fiche ouverte ; une période
// vide ajoutée (l'état « Par périodes ») ; puis « Sur le calendrier », dont la
// planche reprend la vraie grille. Rien n'est validé : « Annuler » jette le
// brouillon, et l'interrupteur revient où il était.
// Usage, le serveur tournant sur la base de démo :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/ecole-du-au/figer.mjs <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const [S] = process.argv.slice(2);
if (!S) throw new Error("Usage : node appli/scripts/ecole-du-au/figer.mjs <dossier>");
mkdirSync(`${S}/vu`, { recursive: true });
const etats = {};
const { nav, contexte, page } = await ouvrir();
const ecrire = async (nom) => {
  await page.waitForTimeout(800);
  etats[nom] = await corps(page, contexte);
  await page.screenshot({ path: `${S}/vu/${nom}.png` });
};
for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(page.url()); essai++) {
  const cases = page.locator('input[type="checkbox"]');
  for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check();
  await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click();
  await page.waitForTimeout(1500);
}

await page.goto(`${BASE}/reglages/equipe`, { waitUntil: "domcontentloaded" });
await page.locator('[data-atlas="vos-salaries"]').waitFor({ timeout: 90000 });
await page.waitForTimeout(1500);
const NOMS = ["Jean", "Pierre", "Léa"];
for (let rang = 1; rang <= NOMS.length; rang++) {
  if (!(await page.locator(`input[aria-label="Nom du salarié ${rang}"]`).count())) {
    await page.getByRole("button", { name: "Un salarié de plus" }).click();
    await page.locator(`input[aria-label="Nom du salarié ${rang}"]`).waitFor();
  }
  const champ = page.locator(`input[aria-label="Nom du salarié ${rang}"]`);
  if ((await champ.inputValue()) !== NOMS[rang - 1]) {
    await champ.fill(NOMS[rang - 1]);
    await champ.blur();
    await page.waitForTimeout(900);
  }
}
const interrupteur = page.locator('[data-atlas="bascule-apprenti-3"]');
await interrupteur.waitFor({ timeout: 30000 });
const etaitAllume = (await interrupteur.getAttribute("aria-checked")) === "true";
if (!etaitAllume) {
  await interrupteur.click();
  await page.locator('[data-atlas="ecole-de-3"]').waitFor({ timeout: 20000 });
}
writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));

await page.locator('[data-atlas="ecole-de-3"]').click();
await page.locator('[data-atlas="jours-d-ecole"]').waitFor();
await page.locator('[data-atlas="ajouter-periode-ecole"]').click();
await page.locator('[data-atlas="periode-ecole"]').first().waitFor();
await ecrire("periodes");

await page.locator('[data-atlas="vue-calendrier"]').click();
await page.locator('[data-atlas="grille-jours-d-ecole"]').waitFor();
await ecrire("calendrier");

await page.getByRole("button", { name: "Annuler" }).first().click();
await page.waitForTimeout(800);
if (!etaitAllume) {
  await interrupteur.click();
  await page.waitForTimeout(1200);
}
writeFileSync(`${S}/etats.json`, JSON.stringify(etats));
await nav.close();
console.log(`Figé dans ${S} : ${Object.keys(etats).join(", ")}`);
