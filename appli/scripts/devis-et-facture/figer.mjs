// Fige le VRAI écran « L'allure de mes devis » et le vrai « Placer mon logo »
// de la démo : la planche n'en garde que l'enveloppe (en-tête, barre du bas,
// feuilles de style), les deux écrans y tournent pour de vrai (`planche.tsx`).
//
// Usage : ATLAS_ADRESSE=http://localhost:3001 node appli/scripts/devis-et-facture/figer.mjs <dossier>
import { writeFileSync } from "node:fs";
import { BASE, ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2];
const { nav, contexte, page } = await ouvrir();
for (const [nom, adresse, repere] of [
  ["allure", "/reglages/documents/allure", '[data-atlas="allure-feuille"]'],
  ["placer", "/reglages/documents/allure/placer", '[data-atlas="placer-page"]'],
]) {
  await page.goto(`${BASE}${adresse}`);
  await page.waitForSelector(repere, { timeout: 90000 });
  await page.waitForLoadState("networkidle");
  // L'écran s'appelle par sa racine `pb-10` : c'est elle que la planche remplace.
  const racines = await page.evaluate((r) => {
    const racine = document.querySelector(r)?.closest(".pb-10");
    racine?.setAttribute("data-monter", "");
    if (racine) racine.innerHTML = "";
    return document.querySelectorAll("[data-monter]").length;
  }, repere);
  if (racines !== 1) throw new Error(`${nom} : ${racines} racine(s) d'écran, une attendue`);
  const etat = { css: await feuilles(page, contexte), corps: await corps(page, contexte) };
  writeFileSync(`${S}/${nom}.json`, JSON.stringify(etat));
  console.log(`${nom} : ${etat.corps.html.length} caractères de DOM, ${etat.css.length} de style`);
}
await nav.close();
