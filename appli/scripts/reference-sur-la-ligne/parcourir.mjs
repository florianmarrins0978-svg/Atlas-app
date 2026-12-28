// Parcourt la planche « Sa référence sur la ligne » comme lui, à 390 px, chaque
// geste compris (`CLAUDE.md` §3 bis : chaque bouton fait quelque chose, tout
// toucher avant de donner l'adresse) : les cinq étapes ; en A, la case de la
// ligne tapée remplie ; en B, la mention touchée, tapée, validée, puis vidée ;
// et chaque bouton de chaque état, qui doit montrer un état ou dire ce qu'il
// ouvrirait. Une image par geste ; un geste muet fait échouer le parcours.
//
// Usage : node appli/scripts/reference-sur-la-ligne/parcourir.mjs <planche absolue> <dossier des images>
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
const photo = async (nom) => {
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${SORTIE}/${String(++n).padStart(2, "0")}-${nom}.png` });
};
const vu = () => page.evaluate(() => document.querySelector("[data-planche]:not([hidden])")?.dataset.planche);
const dit = () => page.evaluate(() => { const d = document.querySelector(".planche-dit"); return d.classList.contains("visible") ? d.textContent : ""; });
const ici = (sel) => page.locator(`[data-planche]:not([hidden]) ${sel}`).first();
const etape = async (va) => {
  await page.locator(`.planche-etapes button[data-va="${va}"]`).click();
  const v = await vu();
  console.log(`${v === va ? "  " : "!!"} étape ${va} => ${v} « ${await dit()} »`);
  if (v !== va) muets++;
  await photo(va);
};

console.log("départ :", await vu(), "| largeur :", await page.evaluate(() => document.documentElement.scrollWidth));
await photo("depart");
for (const va of ["aujourdhui", "case", "dessous", "page-avant", "page-apres"]) {
  await etape(va);
  const r = await toucherTout(page, va, { revenir: () => page.locator(`.planche-etapes button[data-va="${va}"]`).click(), sauf: ".rl-sous" });
  console.log(`   ${va} : ${r.touches} boutons touchés`);
  r.muets.forEach((m) => console.log(`!! muet dans ${m}`));
  muets += r.muets.length;
  couverts.push(...r.couverts);
}

// A : la case de la ligne tapée, remplie comme lui.
await etape("case");
await ici('input[aria-label="Référence 2"]').scrollIntoViewIfNeeded();
console.log("   A, la case du fournisseur :", await ici('input[aria-label="Référence 1"]').inputValue());
await ici('input[aria-label="Référence 2"]').fill("CL-25R");
console.log("   A, la case tapée :", await ici('input[aria-label="Référence 2"]').inputValue(), `« ${await dit()} »`);
await photo("a-tapee");

// B : la mention touchée devient sa case, tapée, validée ; puis vidée.
await etape("dessous");
const mention = ici('button[aria-label="Référence 2"]');
await mention.scrollIntoViewIfNeeded();
console.log("   B, avant :", (await mention.textContent()).trim());
await mention.click();
await photo("b-ouverte");
await page.keyboard.type("CL-25R");
await page.keyboard.press("Enter");
console.log("   B, tapée :", (await mention.textContent()).trim());
await photo("b-tapee");
await mention.click();
await page.keyboard.press("Control+A");
await page.keyboard.press("Backspace");
await page.keyboard.press("Enter");
console.log("   B, vidée :", (await mention.textContent()).trim());
const fournisseur = ici('button[aria-label="Référence 1"]');
await fournisseur.click();
console.log("   B, celle du fournisseur se rouvre avec :", await ici("input.rl-champ").inputValue());
await page.keyboard.press("Enter");

console.log(`couverts par l'écran, hors d'atteinte : ${couverts.length ? couverts.join(" ; ") : "aucun"}`);
console.log(`muets : ${muets} | erreurs : ${erreurs.length ? erreurs.join(" ; ") : "aucune"}`);
await nav.close();
if (muets || erreurs.length) process.exit(1);
