// Fige le VRAI écran des lignes de la facture (« Travaux en plus » jusqu'au
// 17 décembre 2026, « Facture » depuis, sa réponse) pour la planche « Lier
// en un forfait, sur la facture ». Sa demande du 11 décembre 2026 : *« on a
// fait une planche pour ajouter un bouton forfait pour le devis. Et il faudrait
// aussi qu'il soit pour les factures »*, puis son « oui » pour lancer l'appli
// ici sur une base de démonstration.
//
// Le chantier « Reprise de toiture » (son devis est parti, la facture s'ouvre) :
// on crée sa facture, puis on y tape trois travaux en plus, comme lui. Seuls
// ceux-là se lient : les lignes du devis d'origine ne bougent pas.
//
// Usage, sur une base de démonstration fraîche :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… node appli/scripts/facture-lier-en-forfait/figer.mjs <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { lancer, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const exiger = createRequire(import.meta.url);
const { Client } = exiger("pg");
const S = process.argv[2];
if (!S) throw new Error("Usage : node appli/scripts/facture-lier-en-forfait/figer.mjs <dossier>");
mkdirSync(S, { recursive: true });

const base = new Client({ connectionString: process.env.DATABASE_URL });
await base.connect();
const CH = (await base.query("SELECT id FROM chantiers WHERE nom = 'Reprise de toiture'")).rows[0]?.id;
await base.end();
if (!CH) throw new Error("Le chantier « Reprise de toiture » manque : la base de démonstration n'est pas amorcée.");

const nav = await lancer();
const contexte = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const page = await contexte.newPage();
await page.goto(`${BASE}/bienvenue`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.getByText("Se connecter", { exact: true }).click();
await page.fill('input[type="email"]', "demo@atlas.local");
await page.fill('input[type="password"]', "demo1234");
await page.locator('button[type="submit"]').click();
await page.waitForTimeout(5000);
for (let i = 0; i < 3 && /documents-legaux|bienvenue/.test(page.url()); i++) {
  const cases = page.locator('input[type="checkbox"]');
  for (let k = 0; k < (await cases.count()); k++) await cases.nth(k).check();
  await page.getByRole("button", { name: /accepter|continuer|commencer/i }).first().click();
  await page.waitForTimeout(1500);
}

await page.goto(`${BASE}/chantiers/${CH}/facture`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForTimeout(6000);
// Un appui avant que la page soit hydratée ne fait rien : on retouche tant
// que l'arrêt est là, jamais plus de cinq fois.
const creer = page.getByRole("button", { name: "Créer la facture" });
for (let essai = 0; essai < 5 && (await creer.count()); essai++) {
  await creer.first().click();
  await page.waitForTimeout(8000);
}

const ouvrirLesTravaux = async () => {
  await page.goto(`${BASE}/chantiers/${CH}/facture/travaux-supplementaires`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.waitForSelector('[data-atlas="ajouter-ligne-supplement"]', { timeout: 120000 });
  await page.waitForTimeout(4000);
};
await ouvrirLesTravaux();

const TRAVAUX = [
  ["Remplacement de trois tuiles cassées", "180"],
  ["Nettoyage de la gouttière", "120"],
  ["Évacuation des gravats", "90"],
];
const lignes = page.locator('[data-atlas="ligne-supplement"]');
if ((await lignes.count()) < TRAVAUX.length) {
  for (const [i, [libelle, prix]] of TRAVAUX.entries()) {
    if ((await lignes.count()) <= i) {
      await page.locator('[data-atlas="ajouter-ligne-supplement"]').first().click();
      await page.waitForTimeout(2500);
    }
    const ligne = lignes.nth(i);
    await ligne.locator('[role="textbox"]').first().click();
    await page.keyboard.type(libelle);
    const pu = ligne.locator('input[aria-label^="Prix unitaire"]');
    await pu.click();
    await page.keyboard.type(prix);
    await page.locator("h1").first().click(); // le titre de l'écran, quel que soit son mot (« Facture » depuis le 17 décembre 2026)
    await page.waitForTimeout(3000);
  }
  await ouvrirLesTravaux();
}
writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
writeFileSync(`${S}/ts.json`, JSON.stringify(await corps(page, contexte)));
await page.screenshot({ path: `${S}/ts.png`, fullPage: true });
await nav.close();
