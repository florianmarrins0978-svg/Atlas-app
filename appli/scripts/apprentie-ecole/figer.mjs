// Fige les VRAIS écrans de la planche « Une apprentie dans l'équipe » (sa
// demande du 9 décembre 2026 : « J'ai une apprentie, il faudrait pouvoir dans
// les équipes cocher apprentie quand c'en est un et rentrer ses dates pour que
// sur le planning elle s'affiche d'une certaine couleur comme les jours
// fériés. Fais une planche »).
//
// Le geste se joue pour de vrai sur la base de démonstration : trois salariés
// inventés (Jean, Pierre, Léa) nommés dans Réglages, Équipe ; la fiche de Léa
// ouverte par son rond ; le planning de décembre ; et le mardi 15 décembre,
// où M. Garnier est posé, avec la liste des salariés ouverte ; enfin la
// feuille « Ajouter un document » des véhicules, celle qui lit déjà un papier
// en photo ou en PDF. La planche retouche ensuite ces écrans (`composer.mjs`).
//
// Usage, le serveur tournant sur une base de démonstration fraîche :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/apprentie-ecole/figer.mjs <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const [S] = process.argv.slice(2);
if (!S) throw new Error("Usage : node appli/scripts/apprentie-ecole/figer.mjs <dossier>");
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
  for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check().catch(() => {});
  await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click().catch(() => {});
  await page.waitForTimeout(1500);
}

// ─── Réglages, Équipe : trois salariés, Léa la troisième ─────────────────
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
await page.reload({ waitUntil: "domcontentloaded" });
await page.locator('input[aria-label="Nom du salarié 3"]').waitFor({ timeout: 90000 });
await page.waitForTimeout(1500);
if ((await page.locator('input[aria-label="Nom du salarié 3"]').inputValue()) !== "Léa") {
  throw new Error("Léa n'est pas enregistrée : la base de démonstration n'a pas pris les noms.");
}
writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
await ecrire("equipe");

await page.locator('[data-atlas="ouvrir-fiche-salarie"]').nth(2).click();
await page.locator('[data-atlas="fiche-photo"]').waitFor();
await ecrire("fiche");
await page.getByRole("button", { name: "Annuler" }).click().catch(() => {});

// ─── Le planning de décembre ──────────────────────────────────────────────
await page.goto(`${BASE}/planning`, { waitUntil: "domcontentloaded" });
await page.locator('[data-atlas="grille-mois"]').waitFor({ timeout: 90000 });
await page.waitForTimeout(2500);
await ecrire("planning");

// « Couleurs », sous la légende : le férié s'y règle, l'école s'y réglera.
await page.locator('[data-atlas="ouvrir-couleurs"]').click();
await page.getByText("Férié", { exact: false }).last().waitFor();
await ecrire("couleurs");
await page.keyboard.press("Escape");
await page.goto(`${BASE}/planning`, { waitUntil: "domcontentloaded" });
await page.locator('[data-atlas="grille-mois"]').waitFor({ timeout: 90000 });
await page.waitForTimeout(2000);

// ─── Le mardi 15 : M. Garnier posé, la liste des salariés ouverte ────────
const quinze = page.locator('[data-atlas="grille-mois"] button[aria-label^="15 décembre"]').first();
await quinze.click();
await page.waitForTimeout(900);
if (!(await page.getByText("M. Garnier").count())) {
  await page.locator('[data-atlas="ajouter"]').first().click();
  await page.locator('[data-atlas="voie-client"]').click();
  await page.locator('[data-atlas="nom-du-client"]').fill("M. Garnier");
  await page.locator('[data-atlas="fiche-a-creer"]').waitFor();
  await page.locator('[data-atlas="fiche-adresse"]').fill("4 rue des Tilleuls, 78200 Buchelay");
  await page.locator('[data-atlas="quand-poser"][data-quand="journee"]').click();
  await page.locator('[data-atlas="poser-le-client"]').click();
  await page.getByText("M. Garnier").first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(1200);
}
const ficheOuverte = await page.evaluate(() =>
  /rotate\(180deg\)/.test(document.querySelector('[data-atlas="chevron-fiche"]')?.getAttribute("style") ?? "")
);
if (ficheOuverte) {
  await page.locator('[data-atlas="chevron-fiche"]').first().click();
  await page.waitForTimeout(700);
}
await page.evaluate(() => window.scrollTo(0, 0));
await ecrire("jour");

const matin = page.locator('[data-atlas="demi"][data-bloc="matin"]').first();
await matin.locator('[data-atlas="equipe"]').click();
await matin.locator("[data-choix]").first().waitFor();
await matin.scrollIntoViewIfNeeded();
await ecrire("jour-salaries");


// ─── La feuille « Ajouter un document » (Réglages, Véhicules) ────────────
// Sa demande du 9 décembre, devant la planche : « il faudrait pouvoir ajouter
// un planning, soit en l'important avec les fichiers, soit en le prenant en
// photo […] mettre un PDF ou le mettre manuellement ». Cause lit déjà ainsi
// les papiers d'un véhicule (`AjoutDocument.tsx`, photo, photothèque, PDF) :
// la planche reprend cette feuille-là, pas une autre.
await page.goto(`${BASE}/reglages/vehicules`, { waitUntil: "domcontentloaded" });
await page.locator('[data-atlas="ajouter-vehicule"]').waitFor({ timeout: 90000 });
await page.waitForTimeout(1500);
await page.locator('[data-atlas="ajouter-vehicule"]').click();
await page.locator('[data-atlas="ajout-document-vehicule"]').waitFor();
await ecrire("document");

writeFileSync(`${S}/etats.json`, JSON.stringify(etats));
await nav.close();
console.log(`Figé dans ${S} : ${Object.keys(etats).join(", ")}`);
