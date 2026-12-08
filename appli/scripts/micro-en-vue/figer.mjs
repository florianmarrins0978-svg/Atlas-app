// Fige la VRAIE fiche client, pour la planche « Le micro, toujours en vue »
// (sa demande du 8 décembre 2026 : « Fais une maquette », puis son « Ok » pour
// lancer l'appli ici sur une base de démonstration).
//
// Mesuré avant la planche : sur un écran de 664 px (Safari, ou un iPhone SE),
// le micro du devis à la voix arrive coupé en deux. Par « Créer un devis », c'est
// le bas de l'écran qui le coupe ; par un chantier de la liste, c'est la barre du
// bas. Sur son iPhone, appli installée (390 × 844), il est entier.
//
// Quatre écrans, les deux chemins, au repos et pendant une dictée (le micro
// simulé de Chromium) : la planche montre ainsi où tombe le disque d'envoi.
// La dictée est jetée à la fin : rien ne part. Usage, le serveur tournant sur
// la base de démonstration :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/micro-en-vue/figer.mjs <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";
import { cheminDuNavigateur } from "../../../scripts/_navigateur.mjs";

const { chromium, devices } = createRequire(import.meta.url)("playwright");
const MICRO = new URL("../../../scripts/fixtures/fake-mic.wav", import.meta.url).pathname;
const [S] = process.argv.slice(2);
mkdirSync(S, { recursive: true });

const nav = await chromium.launch({
  executablePath: cheminDuNavigateur(),
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${MICRO}`],
});
// L'écran de son iPhone, et tactile : des règles de l'appli changent selon que
// l'écran se touche. La hauteur ne change rien au dessin figé.
const contexte = await nav.newContext({ ...devices["iPhone 13"], viewport: { width: 390, height: 664 }, permissions: ["microphone"] });
const page = await contexte.newPage();
await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
await page.fill('input[name="email"]', "demo@atlas.local");
await page.fill('input[name="password"]', "demo1234");
await page.click('button[type="submit"]');
await page.waitForURL(`${BASE}/`, { timeout: 90000, waitUntil: "domcontentloaded" });

const ecrire = async (nom) => {
  await page.waitForTimeout(900);
  writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/${nom}.png` });
};
const dicterPuisJeter = async (nom, portee) => {
  await page.locator(`${portee} [data-atlas="anneau-note-vocale"] .atlas-micro`).click();
  await page.locator(`${portee} [data-atlas="dictee-envoyer"]`).waitFor({ state: "visible", timeout: 10000 });
  // Le compteur passe la première seconde, comme sous ses yeux.
  await page.waitForTimeout(1600);
  await ecrire(nom);
  await page.locator(`${portee} [data-atlas="dictee-jeter"]`).click();
  await page.locator(`${portee} [data-atlas="anneau-note-vocale"] .atlas-micro`).waitFor({ state: "visible", timeout: 10000 });
};

// 1. « Créer un devis », depuis l'accueil : la fiche monte en feuille.
await page.waitForTimeout(1500);
await page.click('[data-atlas="nouveau-chantier"]');
const FEUILLE = '[role="dialog"][aria-label="Créer un devis"]';
await page.locator(`${FEUILLE} [data-atlas="anneau-note-vocale"]`).waitFor();
await page.waitForTimeout(1200);
await ecrire("feuille");
writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
await dicterPuisJeter("feuille-dictee", FEUILLE);

// 2. Un chantier de la liste, sans devis : sa fiche, sous la barre du bas.
await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
await page.click('[data-atlas="civilite-mr"]');
await page.fill('input[placeholder="Bernard"]', "Lemaire");
await page.click('[data-atlas="action-ecrire"]');
await page.waitForURL(/\/chantiers\/[0-9a-f-]{36}\/devis-complet/, { timeout: 30000 });
const id = page.url().match(/\/chantiers\/([0-9a-f-]{36})/)[1];
await page.goto(`${BASE}/chantiers/${id}/coordonnees`, { waitUntil: "networkidle" });
await ecrire("liste");
await dicterPuisJeter("liste-dictee", "body");

await nav.close();
console.log("figé dans", S);
