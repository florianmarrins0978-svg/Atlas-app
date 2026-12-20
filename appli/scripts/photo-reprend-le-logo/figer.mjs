// Fige le VRAI écran « L'allure de mes devis » pour la planche « La photo
// reprend le logo » (sa plainte du 16 décembre 2026 : *« J'ai donné cette photo
// pour qu'il reprenne mon devis, ça ne fonctionne pas »*).
//
// Deux états, joués pour de vrai sur la base de démonstration :
//   aujourdhui : Atelier Démo a son logo d'aujourd'hui, il touche
//                « Photographier ma facture » et donne la facture inventée ;
//                la lecture est la vraie (le serveur tourne avec une clé de
//                vision), l'écran rend ce qu'il rend aujourd'hui ;
//   pris       : le logo découpé de la photo (`decouper.py`) posé par
//                « Changer », à la place et avec le fond que la photo montre
//                (écrits dans `doc_places` de la démo, comme le ferait la
//                proposition) : l'aperçu est celui que l'appli peint.
//
// Usage : ATLAS_ADRESSE=http://localhost:3001 ADMIN_URL=postgresql://postgres@… \
//   node appli/scripts/photo-reprend-le-logo/figer.mjs <logo-du-jour.png> <facture.png> <logo-decoupe.png> <dossier>
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { BASE, ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const [LOGO_DU_JOUR, FACTURE, DECOUPE, SORTIE] = process.argv.slice(2);
const psql = (sql) => execFileSync("psql", [process.env.ADMIN_URL, "-tA", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
const { nav, contexte, page } = await ouvrir();

const attendreLaPage = async () => {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(2500);
};
const figer = async (nom) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SORTIE}/${nom}-fige.png`, fullPage: true });
  const etat = { css: await feuilles(page, contexte), corps: await corps(page, contexte) };
  writeFileSync(`${SORTIE}/${nom}.json`, JSON.stringify(etat));
  console.log(`${nom} : ${etat.corps.html.length} caractères de DOM`);
};
const choisirFichier = async (bouton, fichier) => {
  const [choix] = await Promise.all([page.waitForEvent("filechooser"), page.click(bouton)]);
  await choix.setFiles(fichier);
};

// Le point de départ : son logo d'aujourd'hui, aucune place réglée, aucun fond.
psql("update entreprises set doc_places = null, fond_storage_key = null where nom = 'Atelier Démo'");
await page.goto(`${BASE}/reglages/documents/allure`);
await page.waitForSelector('[data-atlas="logo-fichier"]', { state: "attached", timeout: 90000 });
await attendreLaPage();
// Son logo d'aujourd'hui, posé ou remis par « Changer » si une lecture
// précédente de ce script l'a remplacé.
if ((await page.locator('[data-atlas="logo-case"] img').count()) === 0) {
  await page.setInputFiles('[data-atlas="logo-fichier"]', LOGO_DU_JOUR);
} else {
  await choisirFichier('[data-atlas="logo-choisir"]', LOGO_DU_JOUR);
}
await page.waitForTimeout(4000);
await attendreLaPage();

// AUJOURD'HUI : le vrai geste, la vraie lecture.
await choisirFichier('[data-atlas="photo-facture"]', FACTURE);
await page.waitForSelector('[data-atlas="photo-repris"], [data-atlas="allure-refus"]', { timeout: 180000 });
await attendreLaPage();
await figer("aujourdhui");

// PRIS : le logo de la photo, à sa place, et en fond de page.
await choisirFichier('[data-atlas="logo-choisir"]', DECOUPE);
await page.waitForTimeout(4000);
await attendreLaPage();
psql(`update entreprises set doc_places = '{"tete":{"x":200,"t":70,"w":195,"a":0,"intensite":1,"visible":true},"fond":{"x":69,"t":350,"w":457,"a":0,"intensite":0.13,"visible":true,"autre":false}}'::jsonb where nom = 'Atelier Démo'`);
await page.reload();
await page.waitForSelector('[data-atlas="logo-fichier"]', { state: "attached", timeout: 90000 });
await attendreLaPage();
await figer("pris");
await nav.close();
