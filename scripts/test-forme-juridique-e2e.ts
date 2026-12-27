import assert from "node:assert/strict";
import { devices } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";
import { FORMES_JURIDIQUES, FORME_AUTRE } from "../src/lib/formes-juridiques";

// ═════════════════════════════════════════════════════════════════════════════
// LA FORME JURIDIQUE, PAR SES GESTES — sa demande du 14 août 2026 : *« un
// bandeau déroulant avec toutes les formes juridiques, et qu'on ait juste à
// sélectionner et cliquer »*.
//
// Le bandeau a été fondu le 27 décembre 2026 avec ceux de la fin de l'année
// comptable et du métier (`BandeauDeroulant`) : cette suite garde ce que seule
// la forme fait. La forme d'aujourd'hui entourée ; un sigle choisi, écrit dès
// l'appui et relu au rechargement ; « Autre » qui ouvre la case libre, et une
// forme hors de la liste qui la garde ouverte. Elle s'imprime sur chaque devis
// et chaque facture.
//
// **Le compte de démonstration est rendu tel qu'il était** : les autres suites
// lisent ses documents.
// ═════════════════════════════════════════════════════════════════════════════

const BASE = ADRESSE;

let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function main() {
  console.log("=== La forme juridique, choisie dans son bandeau ===\n");

  const [moi] = (
    await pool.query(
      `SELECT m.entreprise_id, e.forme_juridique FROM membres_entreprise m
         JOIN users u ON u.id = m.utilisateur_id JOIN entreprises e ON e.id = m.entreprise_id
        WHERE u.email = 'demo@atlas.local' AND m.role = 'proprietaire' LIMIT 1`
    )
  ).rows;
  if (!moi) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
  const entrepriseId = moi.entreprise_id as string;
  const avant = moi.forme_juridique as string | null;

  const formeEnBase = async () =>
    (await pool.query(`SELECT forme_juridique FROM entreprises WHERE id = $1`, [entrepriseId])).rows[0]?.forme_juridique as string | null;
  /** L'écriture part dès l'appui : on attend la base, pas un délai fixe. */
  const attendreEnBase = async (attendue: string) => {
    let lue: string | null = "jamais lue";
    for (const essai of [1, 2, 3, 4, 5, 6]) {
      lue = await formeEnBase();
      if (lue === attendue) return;
      await new Promise((r) => setTimeout(r, essai * 300));
    }
    assert.equal(lue, attendue, "la forme choisie n'est pas en base");
  };

  const browser = await lancerNavigateur();
  const context = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const bandeau = page.locator('[data-atlas="forme-juridique"]');
  const choix = page.locator('[data-atlas="choix-forme"]');
  const libre = page.getByLabel("Forme juridique, à écrire");

  const monEntreprise = async () => {
    await page.goto(`${BASE}/reglages/identite`, { waitUntil: "domcontentloaded" });
    await bandeau.waitFor();
  };

  try {
    await pool.query(`UPDATE entreprises SET forme_juridique = 'EI' WHERE id = $1`, [entrepriseId]);

    await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

    await cas("le bandeau montre sa forme, et la liste l'entoure parmi toutes, « Autre » en dernier", async () => {
      await monEntreprise();
      assert.equal((await bandeau.innerText()).trim(), "EI");
      await bandeau.click();
      assert.equal(await choix.count(), FORMES_JURIDIQUES.length + 1, "la liste n'a pas toutes les formes");
      assert.match((await choix.last().innerText()).replace(/\s+/g, " "), new RegExp(`^${FORME_AUTRE} À écrire vous-même$`));
      const entourees = await page.locator('[data-atlas="choix-forme"][aria-pressed="true"]').allInnerTexts();
      assert.deepEqual(entourees.map((t) => t.replace(/\s+/g, " ").trim()), ["EI Entreprise individuelle"], "la forme d'aujourd'hui n'est pas la seule entourée");
      assert.equal(await libre.count(), 0, "la case libre est ouverte sur une forme de la liste");
    });

    await cas("« SASU » : la liste se ferme, la forme est écrite dès l'appui et gardée au rechargement", async () => {
      await choix.filter({ hasText: /^SASU/ }).click();
      assert.equal(await choix.count(), 0, "la liste reste ouverte après le choix");
      assert.equal((await bandeau.innerText()).trim(), "SASU");
      await attendreEnBase("SASU");
      await monEntreprise();
      assert.equal((await bandeau.innerText()).trim(), "SASU", "la forme n'a pas survécu au rechargement");
    });

    await cas("« Autre » ouvre la case libre ; une forme écrite s'enregistre, et la garde ouverte au rechargement", async () => {
      await bandeau.click();
      await choix.filter({ hasText: new RegExp(`^${FORME_AUTRE}`) }).click();
      await libre.waitFor();
      await libre.fill("GAEC");
      await libre.blur();
      await attendreEnBase("GAEC");
      await monEntreprise();
      assert.equal(await libre.inputValue(), "GAEC", "une forme hors de la liste a perdu sa case");
      assert.equal((await bandeau.innerText()).trim(), "GAEC");
      await bandeau.click();
      assert.equal(await page.locator('[data-atlas="choix-forme"][aria-pressed="true"]').count(), 0, "une forme hors de la liste entoure une ligne");
    });

    await cas("une forme de la liste referme la case libre", async () => {
      await choix.filter({ hasText: /^SARL/ }).first().click();
      await attendreEnBase("SARL");
      assert.equal(await libre.count(), 0, "la case libre reste ouverte sur une forme de la liste");
    });
  } finally {
    await pool.query(`UPDATE entreprises SET forme_juridique = $1 WHERE id = $2`, [avant, entrepriseId]);
    await context.close();
    await browser.close();
  }

  await pool.end();
  if (echecs > 0) {
    console.error(`\n❌ ${echecs} échec(s).`);
    process.exit(1);
  }
  console.log("\n✓ La forme se choisit dans son bandeau, et « Autre » s'écrit.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
