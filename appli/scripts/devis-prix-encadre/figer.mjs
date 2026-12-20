// Fige les VRAIS écrans de la planche « La case du prix encadrée » : le devis
// et les travaux ajoutés à la facture, sur la base de démonstration. Sa
// remarque du 10 décembre 2026 : *« sur le prix unitaire hors taxe, souvent les
// utilisateurs ne savent pas où cliquer, ils cliquent sur celui du dessous
// parce qu'il est plus foncé »*, puis son « oui » pour lancer l'appli ici.
//
// Usage, sur une base de démonstration fraîche (la facture se crée pour de vrai) :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… node appli/scripts/devis-prix-encadre/figer.mjs <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { lancer, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const exiger = createRequire(import.meta.url);
const { Client } = exiger("pg");
const S = process.argv[2];
if (!S) throw new Error("Usage : node appli/scripts/devis-prix-encadre/figer.mjs <dossier>");
mkdirSync(S, { recursive: true });

const base = new Client({ connectionString: process.env.DATABASE_URL });
await base.connect();
const { rows } = await base.query("SELECT id FROM chantiers WHERE nom = 'Pose de clôture'")
const ENVOYE = (await base.query("SELECT id FROM chantiers WHERE nom = 'Reprise de toiture'")).rows[0]?.id;
if (!ENVOYE) throw new Error("Le chantier « Reprise de toiture » manque.");;
if (!rows[0]) throw new Error("Le chantier « Pose de clôture » manque : la base de démonstration n'est pas amorcée.");
const CH = rows[0].id;
await base.end();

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

const ouvrirLeDevis = async () => {
  await page.goto(`${BASE}/chantiers/${CH}/devis-complet`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.waitForSelector("text=Total TTC", { timeout: 120000 });
  await page.waitForTimeout(3000);
};

// ── LE DEVIS : une ligne chiffrée, une ligne qui attend son prix ──────────
await ouvrirLeDevis();
// La description est un texte mis en forme (gras, surligné) : on y tape,
// comme lui, plutôt que de remplir une case.
const taper = async (aria, texte) => {
  await page.getByLabel(aria, { exact: true }).click();
  await page.keyboard.type(texte);
};
if (!(await page.getByLabel("Description 1", { exact: true }).textContent())?.trim()) {
  await taper("Description 1", "Pose d'une clôture rigide sur 25 m");
  await page.getByLabel("Prix unitaire 1").fill("1850");
  await page.getByLabel("Description 1", { exact: true }).click();
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "Ajouter une ligne" }).first().click();
  await page.waitForTimeout(2000);
  await taper("Description 2", "Portillon assorti avec serrure");
  await page.getByLabel("Description 1", { exact: true }).click();
  await page.waitForTimeout(3000);
  await ouvrirLeDevis();
}
writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
writeFileSync(`${S}/devis.json`, JSON.stringify(await corps(page, contexte)));
await page.screenshot({ path: `${S}/devis.png`, fullPage: true });

// ── LA FACTURE : « Ajouter des travaux », une ligne qui attend son prix ────
// Sur le chantier dont le devis est parti : la facture refuse les autres.
await page.goto(`${BASE}/chantiers/${ENVOYE}/facture`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForTimeout(6000);
// Un appui avant que la page soit hydratée ne fait rien : on retouche tant
// que l'arrêt est là, jamais plus de cinq fois.
const creer = page.getByRole("button", { name: "Créer la facture" });
for (let essai = 0; essai < 5 && (await creer.count()); essai++) {
  await creer.first().click();
  await page.waitForTimeout(8000);
}
await page.screenshot({ path: `${S}/facture.png`, fullPage: true });
await page.goto(`${BASE}/chantiers/${ENVOYE}/facture/travaux-supplementaires`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForTimeout(8000);
const description = page.getByLabel("Description du travail supplémentaire 1", { exact: true });
if (!(await description.count())) {
  await page.getByRole("button", { name: "Ajouter un travail" }).first().click();
  await description.waitFor({ timeout: 60000 });
  await description.fill("Remplacement de trois tuiles cassées");
  await page.locator("h1").first().click(); // le titre de l'écran, quel que soit son mot (« Facture » depuis le 17 décembre 2026)
  await page.waitForTimeout(4000);
  await page.reload({ waitUntil: "domcontentloaded" });
  await description.waitFor({ timeout: 60000 });
  await page.waitForTimeout(3000);
}
writeFileSync(`${S}/ts.json`, JSON.stringify(await corps(page, contexte)));
await page.screenshot({ path: `${S}/ts.png`, fullPage: true });
await nav.close();
