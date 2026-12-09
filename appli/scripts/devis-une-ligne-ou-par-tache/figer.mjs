// Fige les vrais écrans de la planche « Une ligne par tâche, ou tout sur une
// ligne » (`appli/soignee/devis-une-ligne-ou-par-tache.html`) : l'arrêt
// « Avant de chiffrer » de la dictée, le devis qu'elle écrit, et Réglages.
// Sa demande du 9 décembre 2026 : choisir, avant que le devis s'écrive, entre
// une ligne par tâche et tout dans une seule ligne. Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… node appli/scripts/devis-une-ligne-ou-par-tache/figer.mjs <dossier>
// Sur une base fraîchement amorcée : la dictée de démonstration se prépare une fois.
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { lancer, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const exiger = createRequire(import.meta.url);
const { Client } = exiger("pg");
const S = process.argv[2];
mkdirSync(S, { recursive: true });

const base = new Client({ connectionString: process.env.DATABASE_URL });
await base.connect();
const { rows } = await base.query("SELECT id FROM chantiers WHERE nom = 'Rénovation salle de bain'");
const chantier = rows[0].id;

const nav = await lancer();
const contexte = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const page = await contexte.newPage();
// La porte d'entrée est « Bienvenue », puis « Se connecter ».
await page.goto(`${BASE}/bienvenue`, { waitUntil: "domcontentloaded", timeout: 120000 });
await page.getByText("Se connecter", { exact: true }).click();
await page.fill('input[type="email"]', "demo@atlas.local");
await page.fill('input[type="password"]', "demo1234");
await page.locator('button[type="submit"]').click();
await page.waitForTimeout(4000);
for (let i = 0; i < 3 && /documents-legaux|bienvenue/.test(page.url()); i++) {
  const cases = page.locator('input[type="checkbox"]');
  for (let k = 0; k < (await cases.count()); k++) await cases.nth(k).check();
  await page.getByRole("button", { name: /accepter|continuer|commencer/i }).first().click();
  await page.waitForTimeout(1500);
}

try {
  await page.goto(`${BASE}/chantiers/${chantier}/devis-complet`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.getByText("Avant de chiffrer").waitFor({ timeout: 120000 });
  // La main d'œuvre sur sa propre ligne : c'est elle que le devis figé portera.
  await page.getByRole("button", { name: /Sur une ligne Main/ }).first().click();
  await page.waitForTimeout(1500);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  writeFileSync(`${S}/dictee.json`, JSON.stringify(await corps(page, contexte)));

  await page.getByRole("button", { name: /Continuer/ }).first().click();
  await page.getByText("Avant de chiffrer").waitFor({ state: "detached", timeout: 120000 });

  // Le fournisseur d'essai découpe la dictée phrase par phrase : on retire
  // ce qui n'est pas une tâche, par la croix de chaque ligne, comme lui. Une
  // ligne ôtée en base revient à l'ouverture suivante : seule la croix la
  // retire pour de bon.
  await page.waitForTimeout(15000);
  await page.goto(`${BASE}/chantiers/${chantier}/devis-complet`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(6000);
  const parasites = [
    "Alors pour la salle de bain de monsieur Bernard",
    "poser la nouvelle faïence sur les murs",
    "changer la robinetterie qui est vraiment vétuste",
    "Je pense de travail avec sur le chantier",
    "on va devoir déposer l'ancien carrelage complètement",
    "Le client fournit son carrelage",
    "nous on prend la colle flex",
    "le joint gris anthracite",
    "Carrelage 60x60 (fourni client)",
  ];
  for (const nom of parasites) {
    const croix = page.locator(`[data-atlas="croix-ligne"][aria-label="Retirer « ${nom} »"]`);
    if ((await croix.count()) === 0) throw new Error(`Ligne introuvable : ${nom}`);
    await croix.first().click();
    await page.waitForTimeout(1500);
  }
  await page.waitForTimeout(8000);
  await page.goto(`${BASE}/chantiers/${chantier}/devis-complet`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(6000);
  writeFileSync(`${S}/devis.json`, JSON.stringify(await corps(page, contexte)));
  writeFileSync(`${S}/devis.txt`, await page.locator("body").innerText());

  await page.goto(`${BASE}/reglages/documents`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(5000);
  writeFileSync(`${S}/reglages.json`, JSON.stringify(await corps(page, contexte)));
  writeFileSync(`${S}/reglages.txt`, await page.locator("body").innerText());
} finally {
  await base.end();
  await nav.close();
}
