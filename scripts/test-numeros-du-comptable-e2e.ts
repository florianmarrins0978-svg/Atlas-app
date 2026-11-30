import assert from "node:assert";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";

/**
 * « REPRENDRE CEUX DE MON COMPTABLE », joué comme lui (sa planche
 * `appli/soignee/numeros-du-comptable.html`, validée le 30 novembre 2026) :
 * Réglages, Numéros de compte, son FEC choisi, deux comptes à choisir sous
 * 6061, puis « Prendre ces numéros ». Ce qui compte se lit en base : les
 * numéros de l'entreprise, ceux-là et pas d'autres.
 *
 * Les numéros d'avant sont remis à la fin : la suite ne laisse rien derrière
 * elle sur le compte de démonstration.
 */

const BASE = ADRESSE;

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

const ENTETE = "JournalCode\tJournalLib\tEcritureNum\tEcritureDate\tCompteNum\tCompteLib\tCompAuxNum\tCompAuxLib\tPieceRef\tPieceDate\tEcritureLib\tDebit\tCredit\tEcritureLet\tDateLet\tValidDate\tMontantdevise\tIdevise";
const ligne = (compte: string, lib: string) => `HA\tAchats\t1\t20260105\t${compte}\t${lib}\t\t\tF1\t20260105\tAchat\t10,00\t0,00\t\t\t20260105\t\t`;
const FEC = [ENTETE, ligne("60100000", "Achats de matières"), ligne("60610000", "Carburants"), ligne("60611000", "Eau, électricité")].join("\r\n");

async function seConnecter(page: Page) {
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
}

async function main() {
  const { rows: base } = await pool.query(`SELECT current_database() AS nom`);
  assert.match(base[0].nom, /^atlas_test/, "cette suite change des réglages : elle refuse une autre base qu'une base d'essai");
  const { rows: demo } = await pool.query<{ id: string; numeros: Record<string, string> }>(
    `SELECT e.id, e.numeros_comptes AS numeros FROM entreprises e JOIN membres_entreprise m ON m.entreprise_id = e.id
       JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  assert.ok(demo[0], "le compte de démonstration est absent : la base n'est pas amorcée");
  const { id, numeros: avant } = demo[0];
  await pool.query(`UPDATE entreprises SET numeros_comptes = '{}'::jsonb WHERE id = $1`, [id]);

  const browser = await lancerNavigateur();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  try {
    await seConnecter(page);
    await page.goto(`${BASE}/reglages/comptes`, { waitUntil: "networkidle" });

    await test("son FEC s'ouvre en feuille : un repris, deux à choisir", async () => {
      await page.locator('[data-atlas="fichier-du-comptable"]').setInputFiles({ name: "FEC.txt", mimeType: "text/plain", buffer: Buffer.from(FEC, "utf8") });
      const feuille = page.locator('[data-atlas="feuille-du-comptable"]');
      await feuille.waitFor({ timeout: 15_000 });
      assert.match(await feuille.innerText(), /Un numéro repris, 2 à choisir/);
      assert.equal(await page.locator('[data-atlas="repris-materiaux"]').count(), 1);
      assert.equal(await page.locator('[data-atlas^="a-choisir-"]').count(), 2);
    });

    await test("« Prendre ces numéros » sans choisir dit ce qui manque, et n'écrit rien", async () => {
      await page.click('[data-atlas="prendre-les-numeros"]');
      await page.getByRole("alert").filter({ hasText: "Choisissez d'abord" }).waitFor({ timeout: 5_000 });
      const { rows } = await pool.query(`SELECT numeros_comptes AS n FROM entreprises WHERE id = $1`, [id]);
      assert.deepStrictEqual(rows[0].n, {});
    });

    await test("les deux choisis, les trois numéros entrent, et l'écran dit celui que Cause proposait", async () => {
      await page.click('[data-atlas="choix-carburant-60610000"]');
      await page.click('[data-atlas="choix-energie-60611000"]');
      await page.click('[data-atlas="prendre-les-numeros"]');
      await page.locator('[data-atlas="comptes-dit"]').filter({ hasText: "3 numéros repris" }).waitFor({ timeout: 15_000 });
      const { rows } = await pool.query(`SELECT numeros_comptes AS n FROM entreprises WHERE id = $1`, [id]);
      assert.deepStrictEqual(rows[0].n, { materiaux: "60100000", carburant: "60610000", energie: "60611000" });
      const carburant = page.locator('[data-atlas="compte-carburant"]');
      await carburant.filter({ hasText: "60610000" }).waitFor({ timeout: 10_000 });
      assert.match(await carburant.innerText(), /Proposé : 6061/);
    });

    await test("un fichier qui n'est pas un FEC se refuse en une ligne", async () => {
      await page.locator('[data-atlas="fichier-du-comptable"]').setInputFiles({ name: "prix.csv", mimeType: "text/csv", buffer: Buffer.from("Nom;Prix\nTonte;30") });
      await page.locator('[data-atlas="comptes-dit"]').filter({ hasText: "n'est pas un FEC" }).waitFor({ timeout: 10_000 });
      assert.equal(await page.locator('[data-atlas="feuille-du-comptable"]').count(), 0);
    });
  } finally {
    await pool.query(`UPDATE entreprises SET numeros_comptes = $2::jsonb WHERE id = $1`, [id, JSON.stringify(avant ?? {})]);
    await browser.close();
    await pool.end();
  }
  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  if (failed > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  process.exit(1);
});
