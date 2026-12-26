// Parcourt la planche « Reprendre son devis » comme lui, à 390 px, chaque geste
// compris (`CLAUDE.md` §3 bis : chaque bouton fait quelque chose, tout toucher
// avant de donner l'adresse) : les deux chemins, la phrase tirée du doigt, les
// interrupteurs, et l'éditeur du tableau (un trait tiré, un titre réécrit, une
// donnée changée, une colonne retirée puis ajoutée). Une image par geste.
//
// Usage : node appli/scripts/reprendre-son-devis/parcourir.mjs <planche absolue> <dossier des images>
import { lancer } from "../../../scripts/planche-figee/figer.mjs";

const [FICHIER, SORTIE] = process.argv.slice(2);
const nav = await lancer();
const page = await (await nav.newContext({ viewport: { width: 390, height: 844 }, hasTouch: false })).newPage();
const erreurs = [];
page.on("pageerror", (e) => erreurs.push(e.message));
page.on("console", (m) => m.type() === "error" && erreurs.push(m.text()));
await page.goto(`file://${FICHIER}`);
let n = 0;
const photo = async (nom, pleine = false) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SORTIE}/${String(++n).padStart(2, "0")}-${nom}.png`, fullPage: pleine });
};
const vu = () => page.evaluate(() => document.querySelector("[data-planche]:not([hidden])")?.dataset.planche);
const dit = () => page.evaluate(() => { const d = document.querySelector(".planche-dit"); return d.classList.contains("visible") ? d.textContent : ""; });
const ici = (sel) => page.locator(`[data-planche]:not([hidden]) ${sel}`).first();
const toucher = async (sel, attendu, nom) => {
  const c = ici(sel);
  await c.scrollIntoViewIfNeeded();
  await c.click();
  await page.waitForTimeout(300);
  const v = await vu(), d = await dit();
  const ok = !attendu || attendu === v;
  console.log(`${ok ? "  " : "!!"} ${sel} => ${v}${d ? ` « ${d} »` : ""}${ok ? "" : `  (attendu ${attendu})`}`);
  await photo(nom ?? sel.replace(/[^a-z0-9]+/gi, "_").slice(0, 36));
};
const tirer = async (sel, dx, dy) => {
  const c = ici(sel);
  await c.scrollIntoViewIfNeeded();
  const b = await c.boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x + (dx * i) / 8, y + (dy * i) / 8);
  await page.mouse.up();
  return b;
};

console.log("départ :", await vu(), "| largeur :", await page.evaluate(() => document.documentElement.scrollWidth));
await photo("son-devis", true);

// LE DEVIS EN CASES, forme Cause.
await toucher('button[data-va="aujourdhui"]', "aujourdhui", "l-appli");
await toucher('[data-atlas="photo-devis"]', "lu-cases", "lu-cases");
await photo("lu-cases-entier", true);
await toucher('button[data-va="placer-cases"]', "placer-cases", "forme-cause");
const haut = () => page.evaluate(() => document.querySelector('[data-planche="placer-cases"] [data-atlas="placer-page"] [data-atlas="placer-texte"]').style.top);
const avant = await haut();
await tirer('[data-atlas="placer-page"] [data-atlas="placer-texte"]', 0, -40);
console.log(`   la phrase tirée : ${avant} → ${await haut()}`);
await photo("phrase-tiree");
await tirer('[data-atlas="placer-page"] [data-atlas="placer-logo"]', -30, 0);
await photo("logo-tire");
await toucher('[data-atlas="bascule-placer-fond"]', "placer-cases", "filigrane-allume");
await toucher('[data-atlas="bascule-placer-fond"]', "placer-cases", "filigrane-eteint");
await toucher('[data-atlas="bascule-placer-texte"]', "placer-cases", "phrase-retiree");
console.log("   phrase sur la page :", await ici('[data-atlas="placer-page"] [data-atlas="placer-texte"]').isVisible());
await toucher('[data-atlas="bascule-placer-texte"]', "placer-cases", "phrase-remise");
await toucher('[data-atlas="placer-choisir-1"]', "placer-cases", "deja-dans-l-appli");
await toucher('button:has-text("Valider le devis")', "devis-a", "devis-a");
await photo("devis-a-entier", true);

// LE DEVIS EN CASES, son tableau.
await page.locator('.planche-etapes button[data-va="lu-cases"]').click();
await toucher('button[data-va="tableau"]', "tableau", "son-tableau");
await photo("son-tableau-entier", true);
const largeurAvant = await page.evaluate(() => document.querySelector('[data-planche="tableau"] [data-rp-page] col').style.width);
await tirer('.rp-trait[data-rp-trait="0"]', -30, 0);
const largeurApres = await page.evaluate(() => document.querySelector('[data-planche="tableau"] [data-rp-page] col').style.width);
console.log(`   la colonne Ref : ${largeurAvant} → ${largeurApres}`);
await photo("trait-tire");
await tirer(".rp-hauteur", 0, 26);
console.log("   hauteur des lignes :", await page.evaluate(() => document.querySelector('[data-planche="tableau"] [data-rp-page] .rp-p-lignes tr:nth-child(3)').style.height));
await photo("lignes-plus-hautes");
await toucher('th[data-rp-col="3"]', "tableau", "feuille-colonne");
await page.locator('[data-planche="tableau"] [data-rp-titre]').fill("Prix unitaire");
await toucher('button[data-rp-donnee="ttc"]', "tableau", "donnee-ttc");
await toucher('button[data-rp-donnee="pu"]', "tableau", "donnee-pu");
await toucher("button[data-rp-ok]", "tableau", "titre-reecrit");
console.log("   titres :", await page.evaluate(() => [...document.querySelectorAll('[data-planche="tableau"] [data-rp-page] th')].map((t) => t.textContent).join(" | ")));
await toucher('th[data-rp-col="4"]', "tableau", "feuille-remise");
await toucher("button[data-rp-retirer]", "tableau", "remise-retiree");
await toucher("button[data-rp-ajouter]", "tableau", "colonne-ajoutee");
await toucher("button[data-rp-ok]", "tableau", "colonne-ajoutee-ok");
console.log("   titres :", await page.evaluate(() => [...document.querySelectorAll('[data-planche="tableau"] [data-rp-page] th')].map((t) => t.textContent).join(" | ")));
await toucher('button[data-va="devis-b"]', "devis-b", "devis-b");
await photo("devis-b-entier", true);
console.log("   la page finale garde les titres :", await page.evaluate(() => [...document.querySelectorAll("[data-rp-page-finale] th")].map((t) => t.textContent).join(" | ")));
await toucher('button[data-va="aujourdhui"]', "aujourdhui", "revenir-forme-cause");

// L'AUTRE DEVIS : pas de tableau en cases, un seul choix.
await page.locator('.planche-etapes button[data-va="donne-autre"]').click();
await photo("autre-devis", true);
await toucher('button[data-va="aujourdhui-autre"]', "aujourdhui-autre", "l-appli-autre");
await toucher('[data-atlas="photo-devis"]', "lu-autre", "lu-autre");
console.log("   choix proposés :", await page.locator('[data-planche="lu-autre"] .rp-carte').count());
await toucher('button[data-va="placer-autre"]', "placer-autre", "forme-cause-autre");
await toucher('button:has-text("Valider le devis")', "devis-autre", "devis-autre");

const muets = await page.evaluate(() =>
  [...document.querySelectorAll("[data-planche] a, [data-planche] button")].filter(
    (e) => !e.dataset.va && !e.dataset.dit && !e.closest("[data-rp-editeur]") && !e.matches('[data-atlas^="bascule-placer"]') && e.getAttribute("role") !== "tab" && !(e.getAttribute("aria-label") || e.textContent || "").trim()
  ).length
);
console.log("gestes sans mot ni réponse :", muets, "| erreurs :", erreurs.length ? erreurs : "aucune");
await nav.close();
