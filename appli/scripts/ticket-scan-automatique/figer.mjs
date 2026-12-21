// Fige le vrai écran Ma TVA, d'où part « Scanner un ticket », et les trois
// vraies feuilles de la prise d'un ticket (les quatre coins, le ticket gardé,
// la photo floue), pour la planche du scan automatique
// (`appli/soignee/ticket-scan-automatique.html`). Les feuilles s'ouvrent par
// leurs vrais gestes : une photo donnée à « Scanner un ticket ». Rien ne
// s'écrit en base : aucune feuille n'est menée jusqu'à l'achat. Usage :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/ticket-scan-automatique/figer.mjs <dossier> <photo floue>
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const ICI = dirname(fileURLToPath(import.meta.url));
const SOIGNEE = join(ICI, "../../soignee");
const [S, FLOUE] = process.argv.slice(2);
mkdirSync(S, { recursive: true });

const { nav, contexte, page } = await ouvrir();
/** La feuille ouverte, fond compris, telle que peinte : le panneau fixe qui la porte. */
const laFeuille = (repere) =>
  page.evaluate((r) => document.querySelector(`[data-atlas="${r}"]`).closest(".fixed.inset-0").outerHTML, repere);
const fermer = async () => {
  await page.mouse.click(195, 20);
  await page.waitForTimeout(300);
};

try {
  const tva = `${new URL(page.url()).origin}/termines/tva`;
  await page.goto(tva, { waitUntil: "networkidle" });
  await page.locator('[data-atlas="gestes-deductible"]').waitFor({ timeout: 60000 });
  await page.waitForTimeout(800);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  writeFileSync(`${S}/ma-tva.json`, JSON.stringify(await corps(page, contexte)));
  writeFileSync(`${S}/texte.txt`, await page.locator("main").innerText());
  await page.screenshot({ path: `${S}/ma-tva.png` });

  const entree = () => page.locator('input[type="file"]').first();
  // Deux papiers qui se touchent : le téléphone doute, les coins s'ouvrent.
  await entree().setInputFiles(join(SOIGNEE, "ticket-et-carte.jpg"));
  await page.locator('[data-atlas="feuille-coins-du-ticket"]').waitFor({ timeout: 60000 });
  await page.waitForTimeout(500);
  writeFileSync(`${S}/feuille-coins.html`, await laFeuille("feuille-coins-du-ticket"));
  await page.screenshot({ path: `${S}/feuille-coins.png` });
  await page.click('[data-atlas="garder-ce-ticket"]');
  await page.locator('[data-atlas="feuille-ticket-garde"]').waitFor({ timeout: 60000 });
  await page.waitForTimeout(500);
  writeFileSync(`${S}/feuille-garde.html`, await laFeuille("feuille-ticket-garde"));
  await page.screenshot({ path: `${S}/feuille-garde.png` });
  await fermer();

  // Une photo floue : la feuille qui la dit à la prise de vue.
  await entree().setInputFiles(FLOUE);
  await page.locator('[data-atlas="feuille-photo-floue"]').waitFor({ timeout: 60000 });
  await page.waitForTimeout(500);
  writeFileSync(`${S}/feuille-floue.html`, await laFeuille("feuille-photo-floue"));
  await page.screenshot({ path: `${S}/feuille-floue.png` });
} finally {
  await nav.close();
}
