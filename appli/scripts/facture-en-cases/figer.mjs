// Fige les VRAIS écrans de la planche « La facture en cases » : « L'allure de
// mes devis », le devis réglé en cases, puis sa facture, qui garde la forme
// Cause (le lot 2 : *« Le devis seul : la facture garde la forme Cause »*).
// Sa demande du 26 décembre 2026 vaut pour les deux : *« Et après pour tous
// ces devis ça sera sous cette forme là »*.
//
// Joués pour de vrai sur la base de démonstration (`ATLAS_ADRESSE`) :
//   devis   : l'onglet Devis, son tableau en cases choisi et validé ;
//   facture : l'onglet Facture, sa forme Cause et son aperçu collé.
//
// Usage, sur une base de démonstration fraîche :
//   ATLAS_ADRESSE=http://localhost:3000 ADMIN_URL=postgresql://postgres@… \
//     node appli/scripts/facture-en-cases/figer.mjs <dossier>
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { BASE, ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const [SORTIE] = process.argv.slice(2);
if (!SORTIE || !process.env.ADMIN_URL) throw new Error("Usage : ADMIN_URL=… node appli/scripts/facture-en-cases/figer.mjs <dossier>");
mkdirSync(SORTIE, { recursive: true });
const psql = (sql) => execFileSync("psql", [process.env.ADMIN_URL, "-tA", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();

const { nav, contexte, page } = await ouvrir();
const attendre = async () => {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(3000);
};
const toilesEnImages = () =>
  page.evaluate(() => {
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
  });
let css = null;
const figer = async (nom) => {
  await toilesEnImages();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SORTIE}/${nom}-fige.png`, fullPage: true });
  css ??= await feuilles(page, contexte);
  const etat = await corps(page, contexte);
  writeFileSync(`${SORTIE}/${nom}.json`, JSON.stringify(etat));
  console.log(`${nom} : ${etat.html.length} caractères de DOM`);
};

// LE DEVIS EN CASES, le tableau de l'appli tout prêt, validé comme il le fait.
await page.goto(`${BASE}/reglages/documents/allure`);
await attendre();
if ((await page.locator('[data-atlas="forme-tableau"]').getAttribute("aria-pressed")) !== "true") {
  await page.locator('[data-atlas="forme-tableau"]').click();
  await page.waitForURL(/\/allure\/tableau/, { timeout: 60000 });
  await attendre();
}
const barre = page.locator('[data-atlas="barre-enregistrer"] button');
if (await barre.filter({ hasText: "Valider le devis" }).count()) {
  await barre.click();
  await barre.filter({ hasText: "Enregistré" }).waitFor({ timeout: 20000 });
}
const forme = psql("select doc_forme is not null from entreprises where nom = 'Atelier Démo'");
if (forme !== "t") throw new Error("Le devis n'est pas validé en cases : la planche montrerait un état faux.");

await page.goto(`${BASE}/reglages/documents/allure`);
await attendre();
await figer("devis");
await page.locator('[data-atlas="allure-document-facture"]').click();
await attendre();
await figer("facture");

writeFileSync(`${SORTIE}/css.txt`, css);
await nav.close();
