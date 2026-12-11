/**
 * ─── LA CASE DU PRIX SE VOIT, SUR LE DEVIS COMME SUR LA FACTURE ─────────────
 *
 * Sa remarque du 10 décembre 2026 : *« sur le prix unitaire hors taxe, souvent
 * les utilisateurs ne savent pas où cliquer, ils cliquent sur celui du dessous
 * parce qu'il est plus foncé »*. La case du prix n'avait qu'un trait pâle,
 * le Montant HT dessous était à l'encre. Sa planche
 * (`appli/soignee/devis-prix-encadre.html`), puis son choix : « Je veux la B »,
 * la case pleine des formulaires (`.atlas-case`).
 *
 * Ce que la suite éprouve, sur les deux écrans qu'il a nommés, ouverts par SA
 * porte : la case du prix porte un fond et un rayon, et 44 px de haut au
 * moins ; la quantité, elle, reste comme avant (seul le prix était demandé).
 * Une boîte de zéro pixel refuse de conclure (`CLAUDE.md` §5).
 */
import assert from "node:assert/strict";
import type { Locator, Page } from "playwright";
import { Pool } from "pg";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const BASE = ADRESSE;

let echecs = 0;
async function cas(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function allure(champ: Locator) {
  await champ.waitFor({ state: "visible", timeout: 20_000 });
  return champ.evaluate((el) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { fond: s.backgroundColor, rayon: parseFloat(s.borderTopLeftRadius), largeur: r.width, hauteur: r.height };
  });
}

const transparent = (fond: string) => fond === "transparent" || /rgba\(.*,\s*0\)$/.test(fond);

async function eprouver(page: Page, ecran: string, prix: Locator, quantite: Locator) {
  await cas(`${ecran} : la case du prix est une case pleine`, async () => {
    const a = await allure(prix);
    assert.ok(a.largeur > 0 && a.hauteur > 0, `la case du prix mesure ${a.largeur} × ${a.hauteur} : rien à mesurer`);
    assert.ok(!transparent(a.fond), `la case du prix n'a pas de fond (${a.fond})`);
    assert.ok(a.rayon >= 10, `la case du prix n'a pas de rayon (${a.rayon} px)`);
    assert.ok(a.hauteur >= 44, `la case du prix mesure ${a.hauteur} px de haut, sous la cible du doigt`);
  });
  await cas(`${ecran} : la quantité reste comme avant`, async () => {
    const q = await allure(quantite);
    assert.ok(q.largeur > 0, "la case de la quantité ne mesure rien");
    assert.ok(transparent(q.fond), `la quantité a pris un fond (${q.fond}) : seul le prix était demandé`);
  });
}

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 900 } });
  const page = await contexte.newPage();
  try {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

    // ── LE DEVIS : la ligne qui l'attend ouverte porte déjà ses deux cases ──
    const { rows } = await pool.query("SELECT id FROM chantiers WHERE nom = 'Pose de clôture'");
    assert.ok(rows[0], "le chantier « Pose de clôture » manque : la base n'est pas amorcée");
    await page.goto(`${BASE}/chantiers/${rows[0].id}/devis-complet`, { waitUntil: "networkidle" });
    await eprouver(page, "le devis", page.getByLabel("Prix unitaire 1", { exact: true }), page.getByLabel("Quantité 1", { exact: true }));

    // ── LA FACTURE : Terminés, « Créer une facture », puis les travaux en plus ──
    await page.goto(`${BASE}/termines`, { waitUntil: "networkidle" });
    await page.click('[data-atlas="creer-une-facture"]');
    await page.waitForURL(/\/chantiers\/nouveau/, { timeout: 15_000 });
    await page.waitForLoadState("networkidle");
    await page.fill('input[placeholder="Bernard"]', `Mme Prix ${Date.now()}`);
    await page.fill('input[placeholder="06 12 34 56 78"]', "06 14 22 87 31");
    await page.click('[data-atlas="action-facture-directe"]');
    await page.waitForURL(/\/chantiers\/[^/]+\/facture$/, { timeout: 20_000 });
    await page.click('[data-atlas="ajouter-travaux-supplementaires"]');
    await page.waitForURL(/travaux-supplementaires/, { timeout: 15_000 });
    const ligne = page.locator('[data-atlas="ligne-supplement"]').first();
    await eprouver(
      page,
      "les travaux de la facture",
      ligne.locator('input[aria-label^="Prix unitaire"]'),
      ligne.locator('input[aria-label^="Quantité"]')
    );
  } finally {
    await contexte.close();
    await navigateur.close();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} La case du prix pleine, sur le devis et la facture : ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
