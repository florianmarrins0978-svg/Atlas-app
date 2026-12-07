// Fige le VRAI geste « Ajouter » de la carte du jour, pour la planche
// « Ajouter au jour » (sa demande du 7 décembre 2026 : *« fais-moi aussi
// quelque chose de mieux à partir du moment où je clique sur ajouter pour
// choisir un client ou autre chose »*).
//
// Le geste se joue pour de vrai sur la base de démonstration, sur le mardi
// 15 décembre où M. Garnier est posé (`../duree-et-salaries/figer.mjs`), fiche
// d'intervention refermée comme sur ses captures. Sept écrans en sortent :
// la carte fermée, les voies, « Un client » vide, un nom connu, un nom
// inconnu et sa fiche, « Client en attente », « Autre chose ». Rien n'est
// posé. Usage, le serveur tournant sur la base de démo :
//   ATLAS_ADRESSE=http://localhost:3001 node appli/scripts/ajouter-au-jour/figer.mjs <dossier>
// Données inventées : Mme Lefort, son numéro, son adresse.
import { mkdirSync, writeFileSync } from "node:fs";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const [S] = process.argv.slice(2);
mkdirSync(S, { recursive: true });
const { nav, contexte, page } = await ouvrir();
const ecrire = async (nom) => {
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForTimeout(700);
  writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/${nom}.png` });
};
const voies = async () => {
  await page.locator('[data-atlas="ajouter"]').first().click();
  await page.locator('[data-atlas="voie-client"]').waitFor();
};

await page.goto(`${BASE}/planning`);
await page.waitForTimeout(2500);
await page.locator('[data-atlas="grille-mois"] button[aria-label^="15 décembre"]').first().click();
await page.getByText("M. Garnier").first().waitFor();
await page.waitForTimeout(900);
const ficheOuverte = await page.evaluate(() =>
  /rotate\(180deg\)/.test(document.querySelector('[data-atlas="chevron-fiche"]')?.getAttribute("style") ?? "")
);
if (ficheOuverte) {
  await page.locator('[data-atlas="chevron-fiche"]').first().click();
  await page.waitForTimeout(700);
}
await page.locator('[data-atlas="ajouter"]').first().scrollIntoViewIfNeeded();
await ecrire("ajout-ferme");

await voies();
await ecrire("ajout-voies");

if (await page.locator('[data-atlas="voie-chantier"]').count()) {
  await page.locator('[data-atlas="voie-chantier"]').click();
  await page.waitForTimeout(500);
  await ecrire("ajout-attente");
  await page.locator('[data-atlas="annuler-ajout"]').click();
  await page.locator('[data-atlas="voie-client"]').waitFor();
}

await page.locator('[data-atlas="voie-client"]').click();
await page.locator('[data-atlas="nom-du-client"]').waitFor();
await ecrire("ajout-client");

await page.locator('[data-atlas="nom-du-client"]').fill("Ber");
await page.locator('[data-atlas="client-trouve"]').first().waitFor({ timeout: 15000 });
await ecrire("ajout-connu");

await page.locator('[data-atlas="nom-du-client"]').fill("Mme Lefort");
await page.locator('[data-atlas="fiche-a-creer"]').waitFor();
await page.locator('[data-atlas="fiche-telephone"]').fill("06 21 48 37 90");
await page.locator('[data-atlas="fiche-email"]').fill("c.lefort@exemple.fr");
await page.locator('[data-atlas="fiche-adresse"]').fill("8 chemin des Vignes, 78711 Mantes-la-Ville");
await ecrire("ajout-inconnu");

await page.locator('[data-atlas="annuler-ajout"]').click();
await page.locator('[data-atlas="voie-temps"]').waitFor();
await page.locator('[data-atlas="voie-temps"]').click();
await page.locator('[data-atlas="quoi-cest"]').waitFor();
await ecrire("ajout-temps");

writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
await nav.close();
console.log("figé dans", S);
