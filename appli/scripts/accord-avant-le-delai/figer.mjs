// Fige les VRAIS écrans de la planche « Commencer avant la fin du délai » (sa
// demande du 8 décembre 2026 : « je veux bien que tu me fasses une planche pour
// ta recommandation », c'est-à-dire demander l'accord du client quand on pose
// un chantier signé sans date dans ses 14 jours de rétractation).
//
// Le parcours se joue pour de vrai, avec le code de l'envoi sans date : le
// devis part sans date, le client le signe, puis le patron touche un jour
// proche et pose le chantier (le code d'aujourd'hui le pose sans rien
// demander). La planche retouche ensuite ces écrans figés (`composer.mjs`).
//
// Usage, sur une base de démonstration fraîche (le devis part pour de vrai) :
//   ATLAS_URL_PUBLIQUE=https://cause.fr npx next dev -p 3000
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/accord-avant-le-delai/figer.mjs <dossier> <jour proche AAAA-MM-JJ>
import { mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { ouvrir, corps, feuilles, lancer, BASE } from "../../../scripts/planche-figee/figer.mjs";

const [dossier, jour] = process.argv.slice(2);
if (!dossier || !/^\d{4}-\d{2}-\d{2}$/.test(jour ?? "")) {
  throw new Error("Usage : node appli/scripts/accord-avant-le-delai/figer.mjs <dossier> <AAAA-MM-JJ>");
}
mkdirSync(`${dossier}/vu`, { recursive: true });
const BASE_PG = process.env.ATLAS_PG ?? "postgresql://postgres@localhost:5432/atlas_test";
const sql = (q) => execFileSync("psql", [BASE_PG, "-tAc", q]).toString().trim();
const etats = {};
const garder = () => writeFileSync(`${dossier}/etats.json`, JSON.stringify(etats));
const voir = (page, nom) => page.screenshot({ path: `${dossier}/vu/${nom}.png` });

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
  await page.waitForTimeout(1500);
  const poignee = page.locator('[data-atlas="poignee-tiroir"]');
  for (let essai = 0; essai < 5 && (await poignee.getAttribute("aria-expanded")) !== "true"; essai++) {
    await poignee.click();
    await page.waitForTimeout(1500);
  }
  if ((await poignee.getAttribute("aria-expanded")) !== "true") throw new Error("Le tiroir du planning ne s'ouvre pas.");
  await page.waitForTimeout(900);
}

const CH = sql("select id from chantiers where nom='Pose de clôture'");
if (!CH) throw new Error("Le chantier « Pose de clôture » manque : la base de démonstration n'est pas amorcée.");
sql(`update clients set canal_communication='sms' where id=(select client_id from chantiers where id='${CH}')`);

// ── LE PATRON envoie le devis sans date ─────────────────────────────────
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
for (let i = 0; i < 6; i++) {
  const pose = page.locator('[data-atlas="proposition-1"] button[aria-pressed]');
  if ((await pose.count()) === 0) break;
  await pose.first().click();
  await page.waitForTimeout(800);
}
const inter = page.getByRole("switch", { name: "Votre client peut proposer une date" });
if ((await inter.getAttribute("aria-checked")) === "true") await inter.click();
await page.waitForTimeout(500);
await page.getByRole("button", { name: "Envoyer sans date" }).click();
await page.waitForTimeout(7000);
await nav.close();

// ── LE CLIENT signe sans date ───────────────────────────────────────────
const jeton = sql(`select jeton from envois_devis where chantier_id='${CH}' order by envoye_at desc limit 1`);
const navClient = await lancer();
const ctxClient = await navClient.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const pc = await ctxClient.newPage();
await pc.goto(`${BASE}/devis/${jeton}`, { waitUntil: "domcontentloaded", timeout: 120000 });
await pc.waitForSelector("text=J'accepte ce devis", { timeout: 90000 });
await pc.waitForTimeout(2000);
etats.clientAvant = await corps(pc, ctxClient);
await pc.getByRole("button", { name: "J'accepte ce devis" }).first().click();
const zone = '[data-atlas="signature-devis"]';
await pc.locator(zone).waitFor({ state: "visible", timeout: 15000 });
await pc.waitForTimeout(800);
const b = await pc.locator(`${zone} canvas`).first().boundingBox();
const x0 = b.x + b.width * 0.12, l = b.width * 0.76, m = b.y + b.height * 0.45;
await pc.mouse.move(x0, m);
await pc.mouse.down();
for (let i = 1; i <= 30; i++) await pc.mouse.move(x0 + (l * i) / 30, m + Math.sin(i / 3) * b.height * 0.18);
await pc.mouse.up();
await pc.waitForTimeout(400);
await pc.locator(zone).getByRole("button", { name: "J'accepte ce devis" }).click();
await pc.waitForSelector("text=Votre signature", { timeout: 30000 });
await pc.waitForTimeout(1500);
etats.clientMerci = await corps(pc, ctxClient);
await voir(pc, "client-merci");
await pc.goto(`${BASE}/devis/${jeton}`, { waitUntil: "domcontentloaded", timeout: 120000 });
await pc.waitForTimeout(3000);
etats.clientApres = await corps(pc, ctxClient);
await voir(pc, "client-apres");
garder();
await navClient.close();
const reponse = sql(`select reponse || ' ' || coalesce(date_retenue::text, 'sans date') from envois_devis where jeton='${jeton}'`);
if (reponse !== "acceptee sans date") throw new Error(`Le devis devait être signé sans date : « ${reponse} ».`);

// ── LE PATRON pose le chantier sur un jour proche ───────────────────────
const o = await entrer();
// L'accueil tel qu'il l'ouvre après la signature : la carte de réponse est la
// vraie, la planche n'en change que les mots pour les deux réponses à l'accord.
await o.page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
await o.page.waitForSelector(`[data-atlas="carte-reponse"][data-chantier="${CH}"]`, { timeout: 90000 });
await o.page.waitForTimeout(2000);
etats.accueil = await corps(o.page, o.contexte);
await voir(o.page, "accueil");
await o.page.goto(`${BASE}/planning`, { waitUntil: "domcontentloaded" });
await o.page.waitForSelector('[data-atlas="grille-mois"]', { timeout: 90000 });
await o.page.waitForTimeout(2500);
await ouvrirLeTiroir(o.page);
etats.planningSansJour = await corps(o.page, o.contexte);
await voir(o.page, "planning-sans-jour");
await o.page.locator(`[data-atlas="grille-mois"] [data-jour="${jour}"]`).first().click();
await o.page.waitForTimeout(2500);
await voir(o.page, "planning-jour-touche");
if ((await o.page.locator('[data-atlas="poignee-tiroir"]').getAttribute("aria-expanded")) !== "true") await ouvrirLeTiroir(o.page);
await o.page.waitForSelector(`[data-poser="1"][aria-label^="Poser Pose de clôture"]`, { timeout: 30000 });
etats.planningPoser = await corps(o.page, o.contexte);
await voir(o.page, "planning-poser");
await o.page.locator(`[data-poser="1"][aria-label^="Poser Pose de clôture"]`).click();
await o.page.waitForTimeout(3500);
etats.planningPose = await corps(o.page, o.contexte);
await voir(o.page, "planning-pose");
const bloc = o.page.locator(`[data-atlas="bloc-chantier"][data-chantier="${CH}"]`).first();
if (await bloc.count()) {
  await bloc.scrollIntoViewIfNeeded();
  await voir(o.page, "planning-bloc");
}
// L'accueil une fois le chantier posé : sa ligne dans la liste est celle d'un
// chantier daté, ce que montre la réponse « oui ».
await o.page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
await o.page.waitForSelector(`[data-atlas="carte-reponse"][data-chantier="${CH}"]`, { timeout: 90000 });
await o.page.waitForTimeout(2000);
etats.accueilPose = await corps(o.page, o.contexte);
await voir(o.page, "accueil-pose");
garder();
await o.nav.close();
const client = sql(`select nom from clients where id=(select client_id from chantiers where id='${CH}')`);
const signe = sql(`select (repondu_at at time zone 'Europe/Paris')::date from envois_devis where jeton='${jeton}'`);
writeFileSync(`${dossier}/donnees.json`, JSON.stringify({ jour, chantier: CH, client, signe }));
console.log(`Figé dans ${dossier} : ${Object.keys(etats).join(", ")}`);
