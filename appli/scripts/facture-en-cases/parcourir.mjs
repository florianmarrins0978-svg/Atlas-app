// Parcourt la planche « La facture en cases » comme lui, à 390 px, chaque geste
// compris (`CLAUDE.md` §3 bis : chaque bouton fait quelque chose, tout toucher
// avant de donner l'adresse) : les trois étapes, les onglets Devis et Facture
// dans chacune, et chaque bouton de chaque état, qui doit montrer un état ou
// dire ce qu'il ouvrirait. Une image par étape ; un geste muet fait échouer
// le parcours.
//
// Usage : node appli/scripts/facture-en-cases/parcourir.mjs <planche absolue> <dossier des images>
import { mkdirSync } from "node:fs";
import { lancer } from "../../../scripts/planche-figee/figer.mjs";
import { toucherTout } from "../_toucher-tout.mjs";

const [FICHIER, SORTIE] = process.argv.slice(2);
mkdirSync(SORTIE, { recursive: true });
const nav = await lancer();
const page = await (await nav.newContext({ viewport: { width: 390, height: 844 } })).newPage();
const erreurs = [];
page.on("pageerror", (e) => erreurs.push(e.message));
await page.goto(`file://${FICHIER}`);
let n = 0, muets = 0;
const couverts = [];
const photo = async (nom, pleine = false) => {
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${SORTIE}/${String(++n).padStart(2, "0")}-${nom}.png`, fullPage: pleine });
};
const vu = () => page.evaluate(() => document.querySelector("[data-planche]:not([hidden])")?.dataset.planche);
const dit = () => page.evaluate(() => { const d = document.querySelector(".planche-dit"); return d.classList.contains("visible") ? d.textContent : ""; });
const montrer = async (nom, etape) => {
  await page.locator(`.planche-etapes button[data-va="${etape}"]`).click();
  if (nom !== etape) await page.locator(`[data-planche="${etape}"] [data-atlas="allure-document-devis"]`).click();
};
const toucher = async (sel, attendu) => {
  await page.locator(`[data-planche]:not([hidden]) ${sel}`).first().click();
  const v = await vu();
  console.log(`${v === attendu ? "  " : "!!"} ${sel} => ${v}`);
  if (v !== attendu) muets++;
};

console.log("départ :", await vu(), "| largeur :", await page.evaluate(() => document.documentElement.scrollWidth));
for (const [f, d] of [["aujourdhui", "devis"], ["facture-a", "devis-a"], ["facture-b", "devis-b"]]) {
  await page.locator(`.planche-etapes button[data-va="${f}"]`).click();
  console.log(`   étape ${f} => ${await vu()} « ${await dit()} »`);
  await photo(f, true);
  await toucher('[data-atlas="allure-document-devis"]', d);
  await toucher('[data-atlas="allure-document-facture"]', f);
  for (const nom of [f, d]) {
    const r = await toucherTout(page, nom, { revenir: () => montrer(nom, f) });
    console.log(`   ${nom} : ${r.touches} boutons touchés`);
    r.muets.forEach((m) => console.log(`!! muet dans ${m}`));
    muets += r.muets.length;
    couverts.push(...r.couverts);
  }
}
console.log("   A, les totaux :", await page.evaluate(() => [...document.querySelectorAll('[data-planche="facture-a"] [data-atlas="allure-feuille-totaux"] > div:first-child > span')].map((s) => s.textContent).join(" | ")));
console.log("   A, les cases :", await page.evaluate(() => [...document.querySelectorAll('[data-planche="facture-a"] [data-atlas="allure-feuille-cases"] > div:first-child > span')].map((s) => s.textContent).join(" | ")));
console.log("   B, les colonnes :", await page.evaluate(() => [...document.querySelectorAll('[data-planche="facture-b"] [data-atlas="allure-feuille-lignes"] > div:first-child > span')].map((s) => s.textContent).join(" | ")));

console.log(`couverts par l'écran, hors d'atteinte : ${couverts.length ? couverts.join(" ; ") : "aucun"}`);
console.log(`muets : ${muets} | erreurs : ${erreurs.length ? erreurs.join(" ; ") : "aucune"}`);
await nav.close();
if (muets || erreurs.length) process.exit(1);
