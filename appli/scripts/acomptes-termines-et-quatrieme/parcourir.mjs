// Parcourt la planche « Les acomptes : Terminés et le quatrième » comme lui,
// à 390 px : un montant tapé, chaque tuile, chaque feuille ouverte et
// refermée, A, B et C. Le parcours commun (`scripts/planche-figee/parcourir.mjs`)
// ne fait que toucher : ici il faut aussi écrire.
//   node appli/scripts/acomptes-termines-et-quatrieme/parcourir.mjs <planche absolue> <dossier des images>
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const req = createRequire(import.meta.url);
const { chromium } = req("playwright");
const { cheminDuNavigateur } = await import("../../../scripts/_navigateur.mjs");
const [fichier, sortie] = process.argv.slice(2);
mkdirSync(sortie, { recursive: true });
const nav = await chromium.launch({ executablePath: cheminDuNavigateur() });
const page = await (await nav.newContext({ viewport: { width: 390, height: 844 } })).newPage();
const erreurs = [];
page.on("pageerror", (e) => erreurs.push(e.message));
page.on("console", (m) => m.type() === "error" && erreurs.push(m.text()));
await page.goto(`file://${fichier}`);
let i = 0;
const photo = async (nom) => { await page.waitForTimeout(500); await page.screenshot({ path: `${sortie}/${String(++i).padStart(2, "0")}-${nom}.png` }); };
const etat = () => page.evaluate(() => document.querySelector("[data-planche]:not([hidden])")?.dataset.planche);
const dit = () => page.evaluate(() => { const d = document.querySelector(".planche-dit"); return d.classList.contains("visible") ? d.textContent : ""; });
const ici = (sel) => page.locator(`[data-planche]:not([hidden]) ${sel}`).first();
const touche = async (sel, nom) => { const c = ici(sel); await c.scrollIntoViewIfNeeded(); await c.click(); await page.waitForTimeout(400); console.log(`${nom} :: ${await etat()}${(await dit()) ? " :: « " + (await dit()) + " »" : ""}`); };
const lire = (sel) => ici(sel).evaluate((n) => n.textContent.replace(/\s+/g, " ").trim());
const cache = (sel) => ici(sel).evaluate((n) => n.hidden || getComputedStyle(n).display === "none");

console.log("départ", await etat(), "largeur", await page.evaluate(() => document.documentElement.scrollWidth));
await photo("termines");
await touche('[data-atlas="ligne-terminee"][data-va]', "ligne du chantier");
await photo("facture");
console.log("total", await lire('[data-atlas="total-des-acomptes"]'));
await touche('[data-atlas="porte-acomptes"]', "replier");
console.log("liste cachée", await cache('[data-atlas="acomptes-du-chantier"]'));
await touche('[data-atlas="porte-acomptes"]', "déplier");
await touche('[data-atlas="acompte-note"]', "un acompte noté");
await touche('[data-atlas="noter-un-acompte"]', "noter");
await photo("feuille-noter");
console.log("titre", await lire('[data-feuille-planche] [data-atlas="feuille-du-moyen"] > p'));
await touche('[data-feuille-planche] [data-atlas="tuile-moyen"][data-moyen="cheque"]', "chèque sans montant");
console.log("feuille encore ouverte", !(await cache("[data-feuille-planche]")));
await ici('[data-feuille-planche] [data-atlas="acompte-montant"] input').fill("800");
await ici('[data-feuille-planche] [data-atlas="acompte-jour"] input').fill("2026-12-18");
await touche('[data-feuille-planche] [data-atlas="tuile-moyen"][data-moyen="especes"]', "espèces 800");
await page.waitForTimeout(400);
console.log("feuille fermée", await cache("[data-feuille-planche]"), "total", await lire('[data-atlas="total-des-acomptes"]'));
console.log("lignes", await page.locator('[data-planche]:not([hidden]) [data-atlas="acompte-note"]').evaluateAll((n) => n.map((x) => x.textContent.replace(/\s+/g, " ").trim())));
await photo("note-ajoutee");
// Fermer la feuille de trois façons
for (const [geste, nom] of [['[data-feuille-planche] button:has-text("Annuler")', "Annuler"], ['[data-feuille-planche] [aria-label="Refermer"]', "Refermer"]]) {
  await touche('[data-atlas="noter-un-acompte"]', "noter");
  console.log("titre", await lire('[data-feuille-planche] [data-atlas="feuille-du-moyen"] > p'));
  await touche(geste, nom);
  console.log("fermée", await cache("[data-feuille-planche]"));
}
await touche('[data-atlas="noter-un-acompte"]', "noter");
await page.keyboard.press("Escape"); await page.waitForTimeout(300);
console.log("Échap fermée", await cache("[data-feuille-planche]"));
await touche('button:has-text("Créer la facture")', "Créer la facture");
await page.evaluate(() => window.scrollTo(0, 0));
await photo("facture-nee");
await ici('[data-atlas="reglements-recus"]').scrollIntoViewIfNeeded();
await photo("facture-nee-reglements");

for (const choix of ["a", "b", "c"]) {
  await page.locator(`.planche-tete [data-va="devis-${choix}"]`).first().click();
  await page.waitForTimeout(400);
  console.log("== étape", await etat());
  const p = `[data-planche="devis-${choix}"]`;
  console.log("4e caché", await page.locator(`${p} [data-quatrieme]`).evaluate((n) => n.hidden));
  console.log("reste avant", await page.locator(`${p} [data-atlas="reste-a-regler"]`).textContent());
  await page.locator(`${p} [data-atlas="ajouter-acompte"]`).scrollIntoViewIfNeeded();
  await photo(`devis-${choix}-trois`);
  await page.locator(`${p} [data-atlas="ajouter-acompte"]`).click(); await page.waitForTimeout(500);
  await photo(`devis-${choix}-feuille`);
  if (choix !== "a") {
    await page.locator(`${p} [data-atlas="feuille-acompte-valider"]`).click(); await page.waitForTimeout(300);
    console.log("valider vide, feuille ouverte", await page.locator(`${p} [data-feuille-planche]`).evaluate((n) => !n.hidden));
    if (choix === "b") await page.locator(`${p} .moment-a-ecrire`).fill("à la pose des fenêtres");
    else await page.locator(`${p} .moment-a-ecrire`).fill("2027-03-15");
  }
  await page.locator(`${p} [data-atlas="feuille-acompte-valider"]`).click(); await page.waitForTimeout(500);
  console.log("4e", await page.locator(`${p} [data-quatrieme]`).evaluate((n) => (n.hidden ? "caché " : "") + n.textContent.replace(/\s+/g, " ").trim()), "taux", await page.locator(`${p} [data-quatrieme] [data-atlas="taux-acompte"]`).inputValue());
  console.log("reste après", await page.locator(`${p} [data-atlas="reste-a-regler"]`).textContent());
  console.log("conditions", await page.locator(`${p} [data-atlas="conditions-imprimees"]`).textContent());
  await page.locator(`${p} [data-quatrieme]`).scrollIntoViewIfNeeded();
  await photo(`devis-${choix}-quatre`);
  await page.locator(`${p} [data-atlas="conditions-imprimees"]`).scrollIntoViewIfNeeded();
  await photo(`devis-${choix}-conditions`);
  await page.locator(`${p} [data-quatrieme] [data-atlas="retirer-acompte"]`).click(); await page.waitForTimeout(300);
  console.log("retiré: caché", await page.locator(`${p} [data-quatrieme]`).evaluate((n) => n.hidden), "reste", await page.locator(`${p} [data-atlas="reste-a-regler"]`).textContent());
  await page.locator(`${p} [data-atlas="ajouter-acompte"]`).click(); await page.waitForTimeout(400);
  await page.locator(`${p} [data-feuille-planche] button:has-text("Annuler")`).click(); await page.waitForTimeout(300);
  console.log("Annuler fermée", await page.locator(`${p} [data-feuille-planche]`).evaluate((n) => n.hidden));
}
// Un autre bouton quelconque de chaque état répond-il ?
const muets = await page.evaluate(() => [...document.querySelectorAll("[data-planche] a, [data-planche] button")].filter((e) => !e.dataset.va && !e.dataset.dit && e.getAttribute("role") !== "tab" && !(e.getAttribute("aria-label") || e.textContent || "").trim()).length);
console.log("gestes sans mot :", muets, "| erreurs :", erreurs.length ? erreurs : "aucune");
await nav.close();
