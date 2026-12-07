// Fige le VRAI formulaire « Poser » du planning, pour la planche « La durée du
// chantier » (sa demande du 7 décembre 2026, capture à l'appui : les
// utilisateurs touchent Matin puis Après-midi pour faire la journée).
//
// Le geste se joue pour de vrai sur la base de démonstration : un premier
// client posé sur le mardi 15 décembre (pour que la carte du jour porte un
// chantier, comme sur sa capture), puis « Ajouter », « Un client », un nom
// inconnu et sa fiche. Usage, le serveur tournant sur la base de démo :
//   ATLAS_ADRESSE=http://localhost:3001 node appli/scripts/duree-et-salaries/figer.mjs <dossier>
// Données inventées : M. Garnier, Mme Lefort, leur numéro, leur adresse.
import { mkdirSync, writeFileSync } from "node:fs";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const [S] = process.argv.slice(2);
mkdirSync(S, { recursive: true });
const { nav, contexte, page } = await ouvrir();
const ecrire = async (nom) => {
  writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/${nom}.png` });
};

await page.goto(`${BASE}/planning`);
await page.waitForTimeout(2500);
const jour = page.locator('[data-atlas="grille-mois"] button[aria-label^="15 décembre"]').first();

// Le jour porte-t-il déjà M. Garnier ? Le script se rejoue sans le poser deux fois.
await jour.click();
await page.waitForTimeout(900);
const dejaLa = await page.getByText("M. Garnier").count();
if (!dejaLa) {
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

// Sa capture a la fiche d'intervention de M. Garnier refermée : l'appli se
// souvient de la dernière ouverte, on la referme comme lui.
const ficheOuverte = await page.evaluate(() =>
  /rotate\(180deg\)/.test(document.querySelector('[data-atlas="chevron-fiche"]')?.getAttribute("style") ?? "")
);
if (ficheOuverte) {
  await page.locator('[data-atlas="chevron-fiche"]').first().click();
  await page.waitForTimeout(700);
}

// L'écran de sa capture : un second client, inconnu, et sa fiche remplie.
await page.locator('[data-atlas="ajouter"]').first().click();
await page.locator('[data-atlas="voie-client"]').click();
await page.locator('[data-atlas="nom-du-client"]').fill("Mme Lefort");
await page.locator('[data-atlas="fiche-a-creer"]').waitFor();
await page.locator('[data-atlas="fiche-telephone"]').fill("06 21 48 37 90");
await page.locator('[data-atlas="fiche-email"]').fill("c.lefort@exemple.fr");
await page.locator('[data-atlas="fiche-adresse"]').fill("8 chemin des Vignes, 78711 Mantes-la-Ville");
// La mise au point fait sortir le clavier : on la rend, comme son pouce.
await page.evaluate(() => document.activeElement?.blur());
await page.waitForTimeout(600);
await page.locator('[data-atlas="poser-le-client"]').scrollIntoViewIfNeeded();
await page.waitForTimeout(400);
await ecrire("formulaire");

writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
await nav.close();
console.log("figé dans", S);
