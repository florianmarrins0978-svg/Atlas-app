// Fige les vrais écrans de la planche `appli/soignee/tva-collectee-par-facture.html`,
// sur le cas posé par `poser-le-cas.mjs` : la page « TVA collectée » de décembre
// 2026, puis la facture F2026-000003 dans la visionneuse, ses pages peintes en
// images. La place des lignes à surligner se lit dans le PDF ARCHIVÉ, par
// pdf.js, comme l'appli le ferait : rien n'est recalculé de la mise en page.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/tva-collectee-par-facture/figer.mjs <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const exiger = createRequire(import.meta.url);
const pdfjs = await import(exiger.resolve("pdfjs-dist/legacy/build/pdf.mjs"));
const S = process.argv[2];
if (!S) throw new Error("Usage : node figer.mjs <dossier>");
mkdirSync(S, { recursive: true });
const NUMERO = "F2026-000003";
const A_SURLIGNER = ["TVA 20 %", "TVA 5,5 %", "Total TTC"];

const { nav, contexte, page } = await ouvrir();
try {
  const origine = new URL(page.url()).origin;
  await page.goto(`${origine}/termines/tva/collectee?annee=2026&t=12`, { waitUntil: "networkidle" });
  await page.locator('[data-atlas="total-calculette"]').waitFor({ timeout: 60000 });
  await page.waitForTimeout(600);
  let css = await feuilles(page, contexte);
  writeFileSync(`${S}/collectee.json`, JSON.stringify(await corps(page, contexte)));
  writeFileSync(`${S}/texte.txt`, await page.locator("body").innerText());

  // La facture, par le lien de sa ligne : le geste qu'il fait.
  const lien = page.locator('[data-atlas="ouvrir-la-facture"]', { hasText: NUMERO }).first();
  const adresse = await lien.getAttribute("href");
  await lien.click();
  await page.locator('[data-atlas="page-pdf"]').first().waitFor({ timeout: 120000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    document.querySelectorAll("canvas").forEach((c) => {
      const img = document.createElement("img");
      img.src = c.toDataURL("image/png");
      img.alt = "";
      img.setAttribute("style", c.getAttribute("style") ?? "");
      img.setAttribute("data-atlas", c.getAttribute("data-atlas") ?? "");
      c.replaceWith(img);
    });
  });
  css += "\n" + (await feuilles(page, contexte));
  writeFileSync(`${S}/visionneuse.json`, JSON.stringify(await corps(page, contexte)));
  writeFileSync(`${S}/css.txt`, css);

  // La place de chaque ligne, en part de la page 1, lue dans le fichier servi.
  const fichier = new URL(adresse, origine).searchParams.get("fichier");
  const octets = new Uint8Array(await (await contexte.request.get(new URL(fichier, origine).toString())).body());
  const pdf = await pdfjs.getDocument({ data: octets }).promise;
  const p1 = await pdf.getPage(1);
  const { width: L, height: H } = p1.getViewport({ scale: 1 });
  const items = (await p1.getTextContent()).items.filter((i) => i.str.trim());
  const bandes = A_SURLIGNER.map((libelle) => {
    const tete = items.find((i) => i.str === libelle);
    if (!tete) throw new Error(`« ${libelle} » n'est pas sur la facture.`);
    const y = tete.transform[5];
    const taille = Math.abs(tete.transform[0]);
    const rangee = items.filter((i) => Math.abs(i.transform[5] - y) < 0.5 && i.transform[4] >= tete.transform[4]);
    const fin = Math.max(...rangee.map((i) => i.transform[4] + i.width));
    const gauche = tete.transform[4] - 5;
    const haut = H - y - taille * 1.05;
    return { libelle, gauche: (gauche / L) * 100, haut: (haut / H) * 100, largeur: ((fin + 5 - gauche) / L) * 100, hauteur: ((taille * 1.6) / H) * 100 };
  });
  writeFileSync(`${S}/bandes.json`, JSON.stringify(bandes, null, 2));
  console.log(bandes);
} finally {
  await nav.close();
}
