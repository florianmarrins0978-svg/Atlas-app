import assert from "node:assert";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";
import { jourIso } from "../src/lib/jour";

/**
 * L'AUTOLIQUIDATION, jouée comme lui depuis Ma TVA (sa planche
 * `appli/soignee/autoliquidation.html`, validée le 30 novembre 2026) :
 * « Écrire à la main », la facture du sous-traitant, l'interrupteur, 20 %,
 * puis Ma TVA qui la compte des deux côtés ; et la facture suivante du même
 * fournisseur, qui l'allume d'avance.
 *
 * **La lecture de la mention par l'IA n'est pas éprouvée ici** (aucune clé sur
 * ce poste, `CLAUDE.md` §1 ter) : elle l'est sans réseau par
 * `test-lecture-ticket.ts`, et la feuille s'ouvre ici vide, comme à la main.
 */

const BASE = ADRESSE;
const MARQUE = "E2E-AUTO";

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

const nettoyer = () => pool.query(`DELETE FROM achats_tva WHERE fournisseur LIKE $1`, [`${MARQUE}%`]);

async function main() {
  const { rows: base } = await pool.query(`SELECT current_database() AS nom`);
  assert.match(base[0].nom, /^atlas_test/, "cette suite range des achats : elle refuse une autre base qu'une base d'essai");
  await nettoyer();
  const browser = await lancerNavigateur();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const aujourdHui = jourIso(new Date());
  try {
    await seConnecter(page);
    const ouvrirLaFeuille = async () => {
      await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Écrire à la main" }).click();
      await page.locator('[data-atlas="bascule-autoliquidation"]').waitFor({ timeout: 15_000 });
    };

    await test("l'interrupteur allumé : « Payée le », 20 %, 480 € autoliquidés sur 2 400 € hors taxe", async () => {
      await ouvrirLaFeuille();
      await page.fill('input[placeholder="Station, magasin…"]', `${MARQUE} MARTIN`);
      await page.click('[data-nature="autre"]');
      await page.click('[data-atlas="bascule-autoliquidation"]');
      assert.strictEqual(await page.getAttribute('[data-atlas="bascule-autoliquidation"]', "aria-checked"), "true");
      await page.getByText("Payée le").waitFor();
      await page.fill('input[placeholder="0,00 €"]', "2400");
      assert.match(await page.locator('[data-atlas="tva-recuperee"]').innerText(), /TVA autoliquidée\s+480,00\s€/);
      assert.match(await page.locator('[data-atlas="mot-autoliquidation"]').innerText(), /ne coûte rien/);
      await page.locator('[data-atlas="ajouter-aux-achats"]').locator("xpath=..").locator('[data-atlas="moyen-achat"] [data-moyen="carte"]').click();
      await page.click('[data-atlas="ajouter-aux-achats"]');
      let ligne: { tva_autoliquidee: string; tva_deductible: string; date_achat: string } | undefined;
      for (let essai = 0; essai < 40 && !ligne; essai++) {
        const { rows } = await pool.query(`SELECT tva_autoliquidee, tva_deductible, to_char(date_achat, 'YYYY-MM-DD') AS date_achat FROM achats_tva WHERE fournisseur = $1`, [`${MARQUE} MARTIN`]);
        ligne = rows[0];
        if (!ligne) await page.waitForTimeout(250);
      }
      assert.deepStrictEqual(ligne, { tva_autoliquidee: "480.00", tva_deductible: "480.00", date_achat: aujourdHui });
    });

    await test("Ma TVA la compte dans la collectée, avec sa base, et la déduit du même montant", async () => {
      await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
      assert.match(await page.locator('[data-atlas="dont-autoliquidee"]').innerText(), /Dont 480,00\s€ autoliquidée, sur une base de 2\s400,00\s€/);
      assert.ok((await page.locator('[data-atlas="collectee-autoliquidee"]').count()) >= 1);
    });

    // Sa planche `cases-de-la-declaration.html`, validée le 30 novembre 2026.
    await test("sous l'autoliquidée, les lignes de la déclaration ; une case touchée dit ce qui y va", async () => {
      assert.match(await page.locator('[data-atlas="cases-de-la-declaration"]').innerText(), /Base en ligne A2, TVA en ligne 08, déduite en ligne 20\./);
      await page.click('[data-atlas="case-08"]');
      assert.match(await page.locator('[data-atlas="ce-qui-va-dans-la-case"]').innerText(), /480,00\s€ : avec la TVA de vos ventes à 20 %/);
      await page.click('[data-atlas="case-A2"]');
      assert.match(await page.locator('[data-atlas="ce-qui-va-dans-la-case"]').innerText(), /2\s400,00\s€ hors taxe/);
    });

    await test("la facture suivante du même fournisseur allume l'interrupteur d'avance, et le dit", async () => {
      await ouvrirLaFeuille();
      assert.strictEqual(await page.getAttribute('[data-atlas="bascule-autoliquidation"]', "aria-checked"), "false");
      await page.fill('input[placeholder="Station, magasin…"]', `${MARQUE} martin`);
      await page.locator('[data-atlas="bascule-autoliquidation"][aria-checked="true"]').waitFor({ timeout: 10_000 });
      await page.getByText("Autoliquidée sur sa dernière facture").waitFor();
      await page.click('[data-atlas="bascule-autoliquidation"]');
      assert.strictEqual(await page.getAttribute('[data-atlas="bascule-autoliquidation"]', "aria-checked"), "false", "son appui l'emporte");
    });
  } finally {
    await nettoyer();
    await browser.close();
    await pool.end();
  }
  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
