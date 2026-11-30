import assert from "node:assert";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";
import { VOLET_1_SIGNE_LE } from "../src/lib/attestation-caisse";

/**
 * MES DONNÉES ET L'ATTESTATION DE CAISSE, jouées comme lui (sa planche
 * `appli/soignee/attestation-de-caisse.html`, validée le 30 novembre 2026) :
 * les paiements vérifiés, l'archive de l'année, puis l'attestation, qui ne se
 * signe pas tant que l'éditeur n'a pas signé la sienne. Elle n'écrit rien.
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

async function seConnecter(page: Page) {
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
}

async function main() {
  const browser = await lancerNavigateur();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  try {
    await seConnecter(page);

    await test("Mes données dit les paiements intacts, l'archive de l'année, et mène à l'attestation", async () => {
      await page.goto(`${BASE}/reglages/donnees`, { waitUntil: "networkidle" });
      assert.match(await page.locator('[data-atlas="paiements-intacts"]').innerText(), /Paiements intacts/);
      const annee = new Date().getFullYear();
      assert.match(await page.locator('[data-atlas="archive-de-l-annee"]').innerText(), new RegExp(`Archive ${annee}[\\s\\S]*Close au premier paiement de ${annee + 1}`));
      await page.click('[data-atlas="vers-attestation"]');
      await page.waitForURL(`${BASE}/reglages/donnees/attestation`);
    });

    await test("l'attestation dit les quatre conditions et sa partie à lui", async () => {
      const conditions = await page.locator('[data-atlas="conditions-attestees"] li').allInnerTexts();
      assert.deepStrictEqual(conditions.map((c) => c.split("\n")[0]), ["Inaltérable", "Sécurisé", "Conservé", "Archivé"]);
      assert.match(await page.locator('[data-atlas="volet-artisan"]').innerText(), /utilise Cause pour ses clients particuliers depuis le \d{2}\/\d{2}\/\d{4}\./);
    });

    await test("tant que l'éditeur n'a pas signé, rien ne se signe ni ne se télécharge", async () => {
      if (VOLET_1_SIGNE_LE !== null) return;
      assert.match(await page.locator('[data-atlas="volet-editeur"]').innerText(), /ne l'a pas encore signée/);
      assert.strictEqual(await page.locator('[data-atlas="signer-attestation"]').isDisabled(), true);
      assert.strictEqual(await page.locator('[data-atlas="etat-signature"]').innerText(), "À signer.");
      const r = await page.request.get(`${BASE}/reglages/donnees/attestation/pdf`);
      assert.strictEqual(r.status(), 409, "un papier non signé est parti");
    });
    await test("l'éditeur ayant signé, « Signer » signe, puis l'attestation se télécharge", async () => {
      if (VOLET_1_SIGNE_LE === null) return;
      assert.match(await page.locator('[data-atlas="volet-editeur"]').innerText(), /^Signé par Florian Martins, éditeur de Cause/);
      if ((await page.locator('[data-atlas="signer-attestation"]').count()) > 0) {
        await page.click('[data-atlas="signer-attestation"]');
        await page.locator('[data-atlas="telecharger-attestation"]').waitFor({ timeout: 15_000 });
      }
      assert.match(await page.locator('[data-atlas="etat-signature"]').innerText(), /^Signé par .+ le \d{2}\/\d{2}\/\d{4}\.$/);
      const r = await page.request.get(`${BASE}/reglages/donnees/attestation/pdf`);
      assert.strictEqual(r.status(), 200);
      assert.strictEqual(r.headers()["content-type"], "application/pdf");
    });
  } finally {
    await browser.close();
  }
  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
