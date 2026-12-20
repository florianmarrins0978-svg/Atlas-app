// Fige le VRAI écran « Placer mon logo », fond de page allumé, pour la planche
// « Le fond, sur quelles pages » (sa demande du 16 décembre 2026 : *« il faut
// pouvoir mettre un bouton on off pour sélectionner si on a envie qu'il
// s'affiche seulement sur les pages du devis ou notes et condition »*).
//
// Le serveur tourne sur la base de démonstration (`ATLAS_ADRESSE`) ; le logo
// inventé d'Atelier Démo (`../logo-a-sa-place/logo-demo.svg`, en PNG) y est
// posé s'il n'y est pas. La page du devis est peinte par pdf.js sur des
// toiles : une toile figée perd son dessin, chacune devient donc l'image de ce
// qu'elle montre, à sa place et à sa taille.
//
// Usage : ATLAS_ADRESSE=http://localhost:3001 node appli/scripts/fond-sur-quelles-pages/figer.mjs <logo.png> <dossier>
import { writeFileSync } from "node:fs";
import { BASE, ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const [LOGO, SORTIE] = process.argv.slice(2);
const { nav, contexte, page } = await ouvrir();

const attendreLaPage = async () => {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(3000);
};

await page.goto(`${BASE}/reglages/documents/allure`);
await page.waitForSelector('[data-atlas="logo-fichier"]', { state: "attached", timeout: 90000 });
await attendreLaPage();
if ((await page.locator('[data-atlas="logo-case"] img').count()) === 0) {
  await page.setInputFiles('[data-atlas="logo-fichier"]', LOGO);
  await page.waitForSelector('[data-atlas="logo-case"] img', { timeout: 60000 });
}

await page.goto(`${BASE}/reglages/documents/allure/placer`);
await page.waitForSelector('[data-atlas="placer-logo"]', { timeout: 90000 });
await attendreLaPage();

// Le fond allumé, comme il l'a sous les yeux quand il se pose la question.
const bascule = page.locator('[data-atlas="bascule-placer-fond"]');
if ((await bascule.getAttribute("aria-checked")) !== "true") {
  await bascule.click();
  await page.waitForSelector('[data-atlas="placer-visibilite-fond"]', { timeout: 30000 });
}
await attendreLaPage();

// Les toiles de pdf.js en images, à leur place.
const toiles = await page.evaluate(() => {
  const n = document.querySelectorAll("canvas").length;
  document.querySelectorAll("canvas").forEach((c) => {
    const img = document.createElement("img");
    img.src = c.toDataURL("image/png");
    img.alt = "";
    img.setAttribute("class", c.getAttribute("class") ?? "");
    img.setAttribute("style", c.getAttribute("style") ?? "");
    const r = c.getBoundingClientRect();
    if (!c.style.width) img.style.width = `${r.width}px`;
    if (!c.style.height) img.style.height = `${r.height}px`;
    c.replaceWith(img);
  });
  return n;
});
console.log(`${toiles} toile(s) changée(s) en image`);

await page.screenshot({ path: `${SORTIE}/placer-fige.png`, fullPage: true });
const etat = { css: await feuilles(page, contexte), corps: await corps(page, contexte) };
writeFileSync(`${SORTIE}/placer.json`, JSON.stringify(etat));
console.log(`figé : ${etat.corps.html.length} caractères de DOM, ${etat.css.length} de style`);
await nav.close();
