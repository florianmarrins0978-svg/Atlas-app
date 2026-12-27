// Les deux devis INVENTÉS de la planche « Reprendre son devis » en images, à
// deux fois la taille de la page : ce que le patron donnerait à l'appli.
//
// Et ce que la lecture y trouverait, mesuré sur la page même et non recopié à
// la main : le cadre du logo, de chaque phrase, de chaque tableau et ses
// colonnes (`cadres.json`, en points de la page, son coin haut gauche en 0,0).
//
// Usage : node appli/scripts/reprendre-son-devis/photographier.mjs <dossier>
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { lancer } from "../../../scripts/planche-figee/figer.mjs";

const [SORTIE] = process.argv.slice(2);
const nav = await lancer();
const page = await (await nav.newContext({ viewport: { width: 595, height: 842 }, deviceScaleFactor: 2 })).newPage();
const CHERCHES = { logo: ".logo", phrase: ".phrase", cases: ".cases", tableau: ".lignes", tva: ".tva", totaux: ".totaux" };
const cadres = {};
for (const nom of ["devis-en-cases", "devis-sans-cases"]) {
  await page.goto(new URL(`./${nom}.html`, import.meta.url).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${SORTIE}/${nom}.png` });
  cadres[nom] = await page.evaluate((cherches) => {
    const trouves = {};
    for (const [quoi, sel] of Object.entries(cherches)) {
      // Chaque phrase en couleur a son cadre : « phrase », « phrase-2 »…
      document.querySelectorAll(sel).forEach((n, i) => {
        // La phrase se mesure à son encre, pas à la largeur de sa boîte.
        const r = quoi === "phrase" ? (() => { const g = document.createRange(); g.selectNodeContents(n); return g.getBoundingClientRect(); })() : n.getBoundingClientRect();
        trouves[i ? `${quoi}-${i + 1}` : quoi] = [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v));
        // Un tableau dit aussi ses colonnes : l'intitulé écrit et sa largeur.
        if (n.tagName === "TABLE") {
          trouves.colonnes ??= {};
          trouves.colonnes[quoi] = [...n.rows[0].cells].map((c) => [c.textContent.trim(), Math.round(c.getBoundingClientRect().width)]);
        }
      });
    }
    return trouves;
  }, CHERCHES);
  console.log(`${nom}.png (${fileURLToPath(new URL(`./${nom}.html`, import.meta.url))})`);
}
writeFileSync(`${SORTIE}/cadres.json`, JSON.stringify(cadres, null, 1));
console.log(JSON.stringify(cadres));
await nav.close();
