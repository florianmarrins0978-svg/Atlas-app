// Fige le vrai devis qu'écrit la dictée, pour la planche « Lier des lignes en
// un forfait » (`appli/soignee/devis-lier-en-forfait.html`). Sa demande du
// 9 décembre 2026 : *« il faut que ça arrive dans le devis en lignes séparées,
// et ensuite on clique sur chaque ligne pour les lier et créer des forfaits »*.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… node appli/scripts/devis-lier-en-forfait/figer.mjs <dossier>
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
  await page.getByRole("button", { name: /Sur une ligne Main/ }).first().click();
  await page.getByRole("button", { name: /Continuer/ }).first().click();
  await page.getByText("Avant de chiffrer").waitFor({ state: "detached", timeout: 120000 });

  // Le fournisseur d'essai découpe la dictée phrase par phrase : on retire ce
  // qui n'est pas une tâche, par la croix de chaque ligne, comme lui.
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

  // Les quantités et les prix, tapés dans les cases comme il le ferait : un
  // forfait se lit mieux sur des lignes qui ont leur prix.
  const taper = async (etiquette, valeur) => {
    const champ = page.locator(`input[aria-label="${etiquette}"]`);
    await champ.fill(valeur);
    await champ.blur();
    await page.waitForTimeout(1200);
  };
  await taper("Quantité 1", "8");
  await taper("Quantité 2", "8");
  await taper("Prix unitaire 4", "280");
  await taper("Quantité 5", "3");
  await taper("Prix unitaire 5", "24");
  await taper("Quantité 6", "2");
  await taper("Prix unitaire 6", "12");
  await page.waitForTimeout(6000);
  await page.goto(`${BASE}/chantiers/${chantier}/devis-complet`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(6000);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  writeFileSync(`${S}/devis.json`, JSON.stringify(await corps(page, contexte)));
  writeFileSync(`${S}/devis.txt`, await page.locator("body").innerText());
} finally {
  await base.end();
  await nav.close();
}
