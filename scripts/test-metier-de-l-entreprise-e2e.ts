import assert from "node:assert/strict";
import { devices, type Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";
import * as clientsRepo from "../src/server/repositories/clients";

// ═════════════════════════════════════════════════════════════════════════════
// SON MÉTIER, PAR SES GESTES — ses réponses du 27 décembre 2026, devant
// `appli/soignee/metier-en-bandeau.html` : *« Très bien code ça »*.
//
// Il ouvre Mon entreprise, touche « Votre métier », choisit dans le bandeau ;
// puis il ouvre la fiche d'un client. La ligne « Ajouter son hivernage » est
// là sans métier choisi et pour les trois métiers du jardin, absente pour les
// autres ; la question qu'un arrosage déjà su pose sur sa carte reste. La
// création du compte, elle, se joue dans `test-creer-son-compte-e2e.ts` ; les
// refus, l'autre entreprise et l'export, sous la RLS, dans `test-metier-db.ts`.
//
// **Le compte de démonstration est rendu tel qu'il était**, métier compris :
// les autres suites lisent sa fiche.
// ═════════════════════════════════════════════════════════════════════════════

const BASE = ADRESSE;
const ECRAN = devices["iPhone 13"];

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
  console.log("=== Son métier, de Mon entreprise à la fiche d'un client ===\n");

  const [moi] = (
    await pool.query(
      `SELECT m.utilisateur_id, m.entreprise_id, e.metier FROM membres_entreprise m
         JOIN users u ON u.id = m.utilisateur_id JOIN entreprises e ON e.id = m.entreprise_id
        WHERE u.email = 'demo@atlas.local' AND m.role = 'proprietaire' LIMIT 1`
    )
  ).rows;
  if (!moi) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
  const ctx = { utilisateurId: moi.utilisateur_id as string, entrepriseId: moi.entreprise_id as string };
  const avant = moi.metier as string | null;

  const client = await clientsRepo.creerClient(ctx, { nom: `Mme Roussel ${Date.now()}`, telephone: "06 11 22 33 47" });
  // Son arrosage est su, son hivernage jamais demandé : la carte pose la question
  // d'elle-même, quel que soit le métier (`ceQueLaFicheDit`).
  const arrose = await clientsRepo.creerClient(ctx, { nom: `M. Vasseur ${Date.now()}`, telephone: "06 11 22 33 48" });
  await pool.query(`UPDATE clients SET arrosage_automatique = true, arrosage_repondu_le = CURRENT_DATE WHERE id = $1`, [arrose.id]);

  const metierEnBase = async () =>
    (await pool.query(`SELECT metier FROM entreprises WHERE id = $1`, [ctx.entrepriseId])).rows[0]?.metier as string | null;
  /** L'écriture part dès le choix : on attend la base, pas un délai fixe. */
  const attendreEnBase = async (attendu: string | null) => {
    let lu: string | null = "jamais lu";
    for (const essai of [1, 2, 3, 4, 5, 6]) {
      lu = await metierEnBase();
      if (lu === attendu) return;
      await new Promise((r) => setTimeout(r, essai * 300));
    }
    assert.equal(lu, attendu, "le métier choisi n'est pas en base");
  };

  const browser = await lancerNavigateur();
  const context = await browser.newContext({ ...ECRAN });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);

  const monEntreprise = async () => {
    await page.goto(`${BASE}/reglages/identite`, { waitUntil: "domcontentloaded" });
    await page.locator('[data-atlas="bandeau-metier"]').waitFor();
  };
  const choisir = async (metier: string) => {
    await page.click('[data-atlas="bandeau-metier"]');
    await page.locator('[data-atlas="choix-metier"]', { hasText: new RegExp(`^${metier}$`) }).click();
  };
  const laFiche = async (id: string): Promise<Page> => {
    await page.goto(`${BASE}/clients/${id}`, { waitUntil: "domcontentloaded" });
    await page.locator('[data-atlas="modifier-le-client"]').waitFor();
    return page;
  };
  const lignes = async (id: string) => (await laFiche(id)).locator('[data-atlas="porte-hivernage"]').count();

  try {
    await pool.query(`UPDATE entreprises SET metier = NULL WHERE id = $1`, [ctx.entrepriseId]);

    await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

    await cas("rien de choisi : la ligne est sur sa fiche, et Mon entreprise montre le bandeau vide", async () => {
      assert.equal(await lignes(client.id), 1, "la ligne manque sans métier choisi");
      await monEntreprise();
      assert.equal((await page.locator('[data-atlas="bandeau-metier"]').innerText()).trim(), "Paysagiste, élagueur, jardinier…");
      assert.match(await page.locator("body").innerText(), /Votre métier\s+Paysagiste, élagueur, jardinier…\s+Forme juridique/);
    });

    await cas("le bandeau : 235 choix, les trois du jardin en tête, quatre familles nommées, « Autre métier » à la fin", async () => {
      await page.click('[data-atlas="bandeau-metier"]');
      const choix = page.locator('[data-atlas="choix-metier"]');
      assert.equal(await choix.count(), 235);
      assert.deepEqual((await choix.allInnerTexts()).slice(0, 3).map((t) => t.trim()), ["Paysagiste", "Élagueur", "Jardinier"]);
      assert.equal((await choix.last().innerText()).trim(), "Autre métier");
      assert.deepEqual(
        (await page.locator('[data-atlas="famille-metier"]').allInnerTexts()).map((t) => t.trim().toLowerCase()),
        ["alimentation", "bâtiment", "fabrication", "services"]
      );
      await page.click('[data-atlas="bandeau-metier"]');
      assert.equal(await choix.count(), 0, "le bandeau ne s'est pas refermé");
    });

    await cas("« Plombier » : écrit dès le choix, gardé au rechargement", async () => {
      await choisir("Plombier");
      assert.equal(await page.locator('[data-atlas="choix-metier"]').count(), 0, "la liste ne s'est pas refermée");
      assert.equal((await page.locator('[data-atlas="bandeau-metier"]').innerText()).trim(), "Plombier");
      await attendreEnBase("Plombier");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator('[data-atlas="bandeau-metier"]').waitFor();
      assert.equal((await page.locator('[data-atlas="bandeau-metier"]').innerText()).trim(), "Plombier");
    });

    await cas("plombier : la ligne quitte ses fiches, la question de la carte reste", async () => {
      assert.equal(await lignes(client.id), 0, "la ligne est restée chez un plombier");
      assert.equal(await lignes(arrose.id), 0);
      await page.locator('[data-atlas="question-hivernage"]').waitFor();
      assert.match(await page.locator('[data-atlas="question-hivernage"]').innerText(), /Vous faites son hivernage/);
    });

    await cas("« Jardinier » : la ligne revient", async () => {
      await monEntreprise();
      await choisir("Jardinier");
      await attendreEnBase("Jardinier");
      assert.equal(await lignes(client.id), 1, "la ligne n'est pas revenue pour un jardinier");
    });

    await cas("la recherche : « plom » laisse Plombier sous « Bâtiment », « zz » laisse « Autre métier », et la liste rouverte est entière", async () => {
      await monEntreprise();
      await page.click('[data-atlas="bandeau-metier"]');
      const choix = page.locator('[data-atlas="choix-metier"]');
      const familles = page.locator('[data-atlas="famille-metier"]');
      const champ = page.locator('[data-atlas="chercher-metier"]');
      assert.equal(await champ.inputValue(), "", "la barre s'ouvre déjà remplie");
      await champ.fill("plom");
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="choix-metier"]').length === 2);
      assert.deepEqual((await choix.allInnerTexts()).map((t) => t.trim()), ["Plombier", "Autre métier"]);
      assert.deepEqual((await familles.allInnerTexts()).map((t) => t.trim().toLowerCase()), ["bâtiment"]);
      await champ.fill("zz");
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="choix-metier"]').length === 1);
      assert.deepEqual((await choix.allInnerTexts()).map((t) => t.trim()), ["Autre métier"]);
      assert.equal(await familles.count(), 0, "une famille sans nom trouvé garde son titre");
      await champ.fill("plom");
      await choix.filter({ hasText: /^Plombier$/ }).click();
      assert.equal(await choix.count(), 0, "la liste ne s'est pas refermée");
      await attendreEnBase("Plombier");
      await page.click('[data-atlas="bandeau-metier"]');
      assert.equal(await champ.inputValue(), "", "la barre a gardé la recherche d'avant");
      assert.equal(await choix.count(), 235, "la liste rouverte n'est pas entière");
      await page.click('[data-atlas="bandeau-metier"]');
    });

    await cas("choisi tout en bas de la liste, le bandeau refermé reste sous les yeux", async () => {
      await monEntreprise();
      await choisir("Toiletteur");
      await attendreEnBase("Toiletteur");
      const bandeau = page.locator('[data-atlas="bandeau-metier"]');
      const boite = await bandeau.boundingBox();
      const hauteur = page.viewportSize()?.height;
      assert.ok(boite && hauteur, "le bandeau ne se mesure pas");
      assert.ok(boite.y >= 0 && boite.y + boite.height <= hauteur, `le bandeau est hors de l'écran (y = ${boite.y}, écran ${hauteur})`);
      assert.equal((await bandeau.innerText()).trim(), "Toiletteur");
    });
  } finally {
    await pool.query(`UPDATE entreprises SET metier = $1 WHERE id = $2`, [avant, ctx.entrepriseId]);
    await context.close();
    await browser.close();
  }

  await pool.end();
  if (echecs > 0) {
    console.error(`\n❌ ${echecs} échec(s).`);
    process.exit(1);
  }
  console.log("\n✓ Son métier se choisit, et la ligne le suit.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
