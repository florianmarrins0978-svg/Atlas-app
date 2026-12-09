// Fige les VRAIS écrans de la planche « Envoyer un devis sans date » (sa
// demande du 8 décembre 2026 : « il faut pouvoir envoyer un devis sans proposer
// de dates », puis son « oui » pour lancer l'appli ici sur une base de
// démonstration).
//
// Le parcours se joue pour de vrai, avec une date (le code d'aujourd'hui n'en
// connaît pas d'autre) : la feuille d'envoi avec son jour, puis sans, l'écran
// du devis parti, le planning en attente, la page du client (calendrier,
// signature, merci), puis le planning une fois signé. La planche retouche
// ensuite ces écrans figés (`composer.mjs`) ; rien n'y est redessiné.
//
// Usage, sur une base de démonstration fraîche (le devis part pour de vrai) :
//   psql … -c "update clients set canal_communication='sms' where nom='Mme Aubry'"
//   ATLAS_URL_PUBLIQUE=https://cause.fr npx next dev -p 3000   (sans elle, l'écran
//     du devis parti refuse l'adresse locale et ne montre pas « Rouvrir le SMS »)
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/devis-sans-date/figer.mjs <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { ouvrir, corps, feuilles, lancer, BASE } from "../../../scripts/planche-figee/figer.mjs";

const dossier = process.argv[2];
if (!dossier) throw new Error("Usage : node appli/scripts/devis-sans-date/figer.mjs <dossier>");
mkdirSync(dossier, { recursive: true });
const BASE_PG = process.env.ATLAS_PG ?? "postgresql://postgres@localhost:5432/atlas_test";
const sql = (q) => execFileSync("psql", [BASE_PG, "-tAc", q]).toString().trim();
const etats = {};
const garder = () => writeFileSync(`${dossier}/etats.json`, JSON.stringify(etats));

async function entrer() {
  const o = await ouvrir();
  for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(o.page.url()); essai++) {
    const cases = o.page.locator('input[type="checkbox"]');
    for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check().catch(() => {});
    await o.page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click().catch(() => {});
    await o.page.waitForTimeout(1500);
  }
  return o;
}

async function ouvrirLeTiroir(page) {
  await page.waitForSelector('[data-atlas="poignee-tiroir"]', { timeout: 60000 });
  await page.waitForTimeout(2500);
  // La poignée BASCULE : la toucher sur un tiroir déjà ouvert le refermerait
  // (`scripts/_tiroir-planning-e2e.ts`).
  const poignee = page.locator('[data-atlas="poignee-tiroir"]');
  // Un appui avant que la page soit hydratée ne fait rien : on retouche
  // tant que le tiroir ne s'est pas ouvert, jamais au-delà de cinq fois.
  for (let essai = 0; essai < 5 && (await poignee.getAttribute("aria-expanded")) !== "true"; essai++) {
    await poignee.click();
    await page.waitForTimeout(1500);
  }
  if ((await poignee.getAttribute("aria-expanded")) !== "true") throw new Error("Le tiroir du planning ne s'ouvre pas.");
  await page.waitForTimeout(900);
}

const CH = sql("select id from chantiers where nom='Pose de clôture'");
if (!CH) throw new Error("Le chantier « Pose de clôture » manque : la base de démonstration n'est pas amorcée.");

// ── LE PATRON : la feuille d'envoi, puis le devis parti ─────────────────
const { nav, contexte, page } = await entrer();
await page.goto(`${BASE}/chantiers/${CH}/devis-complet`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=Total TTC", { timeout: 90000 });
await page.waitForTimeout(1500);
if (!(await page.getByLabel("Description 1").inputValue())) {
  await page.getByLabel("Description 1").fill("Pose d'une clôture rigide sur 25 m");
  await page.getByLabel("Prix unitaire 1").fill("1850");
  await page.getByLabel("Description 1").click();
  await page.waitForTimeout(2500);
  await page.goto(`${BASE}/chantiers/${CH}/devis-complet`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("text=Total TTC", { timeout: 60000 });
  await page.waitForTimeout(2000);
}
await page.getByText("Choisir la date", { exact: false }).first().click();
await page.waitForSelector('[data-atlas="invite-dates"]', { timeout: 60000 });
await page.waitForTimeout(3000);
writeFileSync(`${dossier}/css.txt`, await feuilles(page, contexte));
etats.feuilleJour = await corps(page, contexte);
const retenu = page.locator('[data-jour][data-etat="retenu"]').first();
const jourRetenu = await retenu.getAttribute("data-jour");
if (!jourRetenu) throw new Error("Aucun jour présélectionné dans la feuille : la planche suppose le premier jour libre.");
writeFileSync(`${dossier}/jour.txt`, jourRetenu);
await retenu.click();
await page.waitForTimeout(2500);
etats.feuilleVide = await corps(page, contexte);
await page.locator(`[data-jour="${jourRetenu}"]`).click();
await page.waitForTimeout(3000);
await page.getByRole("button", { name: "Envoyer le devis" }).click();
await page.waitForTimeout(7000);
await page.goto(`${BASE}/chantiers/${CH}/export`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=Rouvrir le SMS", { timeout: 60000 });
await page.waitForTimeout(2000);
etats.export = await corps(page, contexte);
garder();
await nav.close();
// Une session neuve pour le planning : dans celle qui vient d'ouvrir `sms:`,
// le Chromium sans écran ne répond plus à l'appui sur la poignée.
const attente = await entrer();
await attente.page.goto(`${BASE}/planning`, { waitUntil: "domcontentloaded" });
await ouvrirLeTiroir(attente.page);
etats.planningTiroir = await corps(attente.page, attente.contexte);
garder();
await attente.nav.close();

// ── LE CLIENT, sans compte ──────────────────────────────────────────────
const jeton = sql(`select jeton from envois_devis where chantier_id='${CH}' order by envoye_at desc limit 1`);
const navClient = await lancer();
const ctxClient = await navClient.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const pc = await ctxClient.newPage();
const pageDuClient = async () => {
  await pc.goto(`${BASE}/devis/${jeton}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await pc.waitForSelector("text=J'accepte ce devis", { timeout: 90000 });
  await pc.waitForTimeout(2000);
};
await pageDuClient();
etats.client = await corps(pc, ctxClient);
await pc.locator('input[name="choixDate"][value="autre"]').click({ force: true });
await pc.waitForTimeout(2500);
etats.clientCalendrier = await corps(pc, ctxClient);
await pageDuClient();
await pc.locator('input[name="choixDate"]').first().click({ force: true });
await pc.waitForTimeout(600);
const anticipe = pc.locator('input[name="demarrageAnticipe"]');
if (await anticipe.count()) await anticipe.check({ force: true });
await pc.getByRole("button", { name: "J'accepte ce devis" }).first().click();
const zone = '[data-atlas="signature-devis"]';
await pc.locator(zone).waitFor({ state: "visible", timeout: 15000 });
await pc.waitForTimeout(800);
// Le geste de `scripts/_signer-au-doigt.ts`, point par point sur la vraie toile.
const b = await pc.locator(`${zone} canvas`).first().boundingBox();
const x0 = b.x + b.width * 0.12, l = b.width * 0.76, m = b.y + b.height * 0.45;
await pc.mouse.move(x0, m);
await pc.mouse.down();
for (let i = 1; i <= 30; i++) await pc.mouse.move(x0 + (l * i) / 30, m + Math.sin(i / 3) * b.height * 0.18);
await pc.mouse.up();
await pc.waitForTimeout(400);
etats.clientSignature = await corps(pc, ctxClient);
await pc.locator(zone).getByRole("button", { name: "J'accepte ce devis" }).click();
await pc.waitForSelector("text=Votre signature", { timeout: 30000 });
await pc.waitForTimeout(1500);
etats.clientMerci = await corps(pc, ctxClient);
garder();
await navClient.close();

// ── SIGNÉ, MAIS SANS DATE : ce que la planche propose ───────────────────
// Le code d'aujourd'hui pose le chantier au jour retenu ; on le retire de la
// base de démonstration pour peindre ce que le planning montrera alors.
sql(`delete from creneaux_chantier where chantier_id='${CH}'; update chantiers set date_planifiee=null, creneau_debut=null where id='${CH}'`);
const o = await entrer();
await o.page.goto(`${BASE}/planning`, { waitUntil: "domcontentloaded" });
await ouvrirLeTiroir(o.page);
etats.planningAccorde = await corps(o.page, o.contexte);
garder();
await o.nav.close();
console.log(`Figé dans ${dossier} : ${Object.keys(etats).join(", ")}`);
