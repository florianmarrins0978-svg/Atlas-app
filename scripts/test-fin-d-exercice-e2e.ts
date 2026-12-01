import assert from "node:assert";
import type { Page, BrowserContext } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";

/**
 * LA FIN DE L'ANNÉE COMPTABLE, par SON geste (sa planche du 1er décembre 2026,
 * `appli/soignee/fin-d-exercice.html`) : Identité, la ligne sous la forme
 * juridique, un mois touché, et la base qui le garde. C'est ce mois que lit la
 * clôture du journal des paiements (migration 0205, `ARCHITECTURE.md` §632) ;
 * la règle elle-même s'éprouve dans `test-migration-0205-base-habitee.ts`.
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

async function seConnecter(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 15000 });
  return page;
}

// L'entreprise du compte de démonstration, par son adhésion.
const DEMO = `SELECT m.entreprise_id FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`;

const moisEnBase = async () =>
  (await pool.query(`SELECT e.mois_fin_exercice AS m FROM entreprises e WHERE e.id = (${DEMO})`)).rows[0]?.m as number | undefined;

async function main() {
  const browser = await lancerNavigateur();
  const context = await browser.newContext();
  const page = await seConnecter(context);
  const avant = await moisEnBase();

  try {
    await test("par défaut, l'année comptable finit le 31 décembre, et la ligne le dit en clair", async () => {
      await pool.query(`UPDATE entreprises SET mois_fin_exercice = 12 WHERE id = (${DEMO})`);
      await page.goto(`${BASE}/reglages/identite`, { waitUntil: "domcontentloaded" });
      const ligne = page.locator('[data-atlas="fin-d-exercice"]');
      await ligne.waitFor({ timeout: 30_000 });
      assert.equal((await ligne.innerText()).trim(), "31 décembre");
      assert.match(await page.locator("body").innerText(), /Fin de votre année comptable\s+31 décembre\s+Presque toujours le 31 décembre\./);
    });

    await test("toucher la ligne puis « 30 juin » l'écrit en base, et l'écran le garde après rechargement", async () => {
      await page.click('[data-atlas="fin-d-exercice"]');
      assert.equal(await page.locator('[data-atlas^="fin-d-exercice-"]').count(), 12, "la liste n'a pas ses douze mois");
      await page.click('[data-atlas="fin-d-exercice-6"]');
      assert.equal(await page.locator('[data-atlas^="fin-d-exercice-"]').count(), 0, "la liste ne s'est pas refermée");
      let m: number | undefined;
      for (const essai of [1, 2, 3, 4]) {
        await page.waitForTimeout(essai * 400);
        m = await moisEnBase();
        if (m === 6) break;
      }
      assert.equal(m, 6, "le mois choisi n'est pas en base");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator('[data-atlas="fin-d-exercice"]').waitFor({ timeout: 30_000 });
      assert.equal((await page.locator('[data-atlas="fin-d-exercice"]').innerText()).trim(), "30 juin");
    });
  } finally {
    if (avant !== undefined) await pool.query(`UPDATE entreprises SET mois_fin_exercice = $1 WHERE id = (${DEMO})`, [avant]);
  }

  await context.close();
  await browser.close();
  console.log(`\n${passed} réussis, ${failed} échoués`);
  await pool.end();
  if (failed > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
