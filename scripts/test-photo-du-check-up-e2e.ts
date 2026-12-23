import assert from "node:assert";
import { createHash, randomBytes } from "node:crypto";
import path from "node:path";
import sharp from "sharp";
import type { BrowserContext, Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";
import { HAUTEUR_TICKET, LARGEUR_TICKET, photoDeTicket } from "./_photo-de-ticket";
import { jourIso } from "../src/lib/jour";
import { effacerLesDossiers } from "./_effacer-les-dossiers";

/**
 * POUR MON COMPTABLE, LOT 5 — la photo prise depuis la ligne, et le ticket
 * recopié ligne par ligne.
 *
 *   1. « Photographier le ticket » ouvre la prise de vue SUR la carte, pas Ma TVA ;
 *   2. la photo d'origine part entière, et à côté d'elle le ticket seul,
 *      redressé et nettoyé dans le téléphone (sa planche B du 24 novembre
 *      2026, `appli/soignee/ticket-lisible.html`) ;
 *   3. la feuille de Ma TVA s'ouvre, et « Ajouter aux achats » relie le ticket
 *      à SA ligne : la carte s'en va ;
 *   4. un ticket recopié se lit en entier sur la page du comptable, sa ligne
 *      du total surlignée.
 *
 * **La lecture par l'IA n'est pas éprouvée ici** : ce poste n'a pas de clé
 * (`CLAUDE.md` §1 ter). La feuille s'ouvre donc vide, comme chez lui quand la
 * lecture échoue ; ce que la lecture rend est éprouvé par
 * `test-lecture-ticket.ts`, et ce qu'on en fait par `test-ticket-imprime.ts`.
 */

const BASE = ADRESSE;
const MARQUE = "E2E-PHOTO";
const RACINE_STOCKAGE = path.join(process.cwd(), ".storage");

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
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
  return page;
}

async function main() {
  const { rows } = await pool.query(
    `SELECT m.entreprise_id AS entreprise, m.utilisateur_id AS utilisateur FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  assert.ok(rows[0], "le compte de démonstration est absent : la base n'est pas amorcée");
  const { entreprise, utilisateur } = rows[0] as { entreprise: string; utilisateur: string };
  const { rows: base } = await pool.query(`SELECT current_database() AS nom`);
  assert.match(base[0].nom, /^atlas_test/, "cette suite touche aux dossiers : elle refuse une autre base qu'une base d'essai");

  const nettoyer = async () => {
    await effacerLesDossiers(`entreprise_id = $1 AND fichier_cle = 'e2e-photo'`, [entreprise]);
    await pool.query(`DELETE FROM mouvements_bancaires WHERE entreprise_id = $1 AND cle LIKE $2`, [entreprise, `${MARQUE}%`]);
    await pool.query(`DELETE FROM achats_tva WHERE entreprise_id = $1 AND fournisseur LIKE $2`, [entreprise, `${MARQUE}%`]);
  };
  await nettoyer();
  const aujourdhui = jourIso(new Date());
  const { rows: ligne } = await pool.query(
    `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, libelle) VALUES ($1, $2, $3, 37.40, 'sortie', 'CB QUINCAILLERIE PHOTO') RETURNING id`,
    [entreprise, `${MARQUE}-QUINCAILLERIE`, aujourdhui]
  );
  const mouvementId = ligne[0].id as string;

  const browser = await lancerNavigateur();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await seConnecter(context);
  const carte = page.locator('[data-atlas="ligne-a-regarder"]', { hasText: "37,40" });

  await test("« Photographier le ticket » se fait sur la carte, sans partir vers Ma TVA", async () => {
    await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
    await carte.waitFor();
    assert.equal(await carte.locator('a[data-atlas="photographier-ticket"]').count(), 0, "le bouton mène encore ailleurs");
    // Par la porte : le bouton de la carte propose le choix de Ma TVA, et la
    // photo nette montre le ticket gardé avant de partir (21 décembre 2026).
    await carte.locator('[data-atlas="photographier-ticket"]').click();
    await page.locator('[data-atlas="feuille-choix-du-scan"]').waitFor();
    const [menu] = await Promise.all([page.waitForEvent("filechooser", { timeout: 10_000 }), page.click('[data-atlas="photo-ou-fichier"]')]);
    await menu.setFiles({ name: "ticket.jpg", mimeType: "image/jpeg", buffer: await photoDeTicket() });
    await page.locator('[data-atlas="feuille-ticket-garde"]').waitFor({ timeout: 60_000 });
    await page.click('[data-atlas="continuer-le-ticket"]');
    await page.locator('[data-atlas="ajouter-aux-achats"]').waitFor({ timeout: 60_000 });
    assert.equal(new URL(page.url()).pathname, "/termines/comptable");
  });

  await test("la feuille de Ma TVA s'ouvre, et le ticket rejoint SA ligne", async () => {
    const feuille = page.locator('[data-atlas="ajouter-aux-achats"]').locator("xpath=..");
    await feuille.locator('input[placeholder="Station, magasin…"]').fill(`${MARQUE} QUINCAILLERIE`);
    await feuille.locator('[data-nature="materiel"]').click();
    await feuille.locator('input[placeholder="0,00 €"]').fill("37,40");
    await page.click('[data-atlas="ajouter-aux-achats"]');
    await page.waitForFunction(
      () => ![...document.querySelectorAll('[data-atlas="ligne-a-regarder"]')].some((e) => e.textContent?.includes("37,40")),
      null,
      { timeout: 30_000 }
    );
    const { rows: r } = await pool.query(`SELECT justification, relie_par, achat_id FROM mouvements_bancaires WHERE id = $1`, [mouvementId]);
    assert.equal(r[0].justification, "ticket");
    assert.equal(r[0].relie_par, "patron");
    assert.ok(r[0].achat_id);
  });

  await test("la photo d'origine est gardée entière, et le ticket redressé est rangé à côté", async () => {
    const { rows: r } = await pool.query(`SELECT photo_cle, photo_nette_cle FROM achats_tva WHERE fournisseur = $1`, [`${MARQUE} QUINCAILLERIE`]);
    assert.ok(r[0]?.photo_cle, "le ticket n'a pas gardé sa photo");
    const origine = await sharp(path.join(RACINE_STOCKAGE, r[0].photo_cle)).metadata();
    assert.deepEqual([origine.width, origine.height], [1200, 1600], "la photo d'origine a été recadrée : la pièce n'est plus celle prise");
    assert.ok(r[0].photo_nette_cle, "le ticket redressé n'a pas été rangé");
    const nette = await sharp(path.join(RACINE_STOCKAGE, r[0].photo_nette_cle)).metadata();
    // Le ticket fait 760 × 1 800 dans la photo : redressé, il garde sa finesse et ses proportions.
    assert.ok(Math.abs((nette.width ?? 0) - LARGEUR_TICKET) < 30, `le ticket redressé fait ${nette.width} px de large : ce n'est pas le ticket`);
    assert.ok(Math.abs((nette.height ?? 0) / (nette.width ?? 1) - HAUTEUR_TICKET / LARGEUR_TICKET) < 0.15, `proportions ${nette.height}/${nette.width} : ce n'est pas le ticket`);
  });

  // La seule façon de ranger un ticket sans son paiement était ce bouton : la
  // ligne ne le paie pas, la feuille lui demande donc « Payé par ».
  await test("« Le ranger sans le joindre » demande « Payé par », et la ligne attend toujours sa pièce", async () => {
    const { rows: l } = await pool.query(
      `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, libelle) VALUES ($1, $2, $3, 58.10, 'sortie', 'CB DROGUERIE PHOTO') RETURNING id`,
      [entreprise, `${MARQUE}-DROGUERIE`, aujourdhui]
    );
    await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
    const autre = page.locator('[data-atlas="ligne-a-regarder"]', { hasText: "58,10" });
    await autre.locator('[data-atlas="photographier-ticket"]').click();
    const [menu] = await Promise.all([page.waitForEvent("filechooser", { timeout: 10_000 }), page.click('[data-atlas="photo-ou-fichier"]')]);
    await menu.setFiles({ name: "ticket.jpg", mimeType: "image/jpeg", buffer: await photoDeTicket() });
    await page.click('[data-atlas="continuer-le-ticket"]', { timeout: 60_000 });
    const ajouter = page.locator('[data-atlas="ajouter-aux-achats"]');
    const feuille = ajouter.locator("xpath=..");
    await feuille.locator('input[placeholder="Station, magasin…"]').fill(`${MARQUE} DROGUERIE`);
    await feuille.locator('[data-nature="materiel"]').click();
    await feuille.locator('input[placeholder="0,00 €"]').fill("50,00");
    await ajouter.click();
    await page.click('[data-atlas="ranger-sans-joindre"]');
    await page.locator('[data-atlas="paiement-a-dire"]').waitFor();
    assert.equal(await ajouter.isDisabled(), true, "sans « Payé par », le ticket se range quand même");
    await feuille.locator('[data-atlas="moyen-achat"] [data-moyen="carte"]').click();
    await ajouter.click();
    assert.equal(((await page.locator('[data-atlas="passe"]').textContent()) ?? "").trim(), "Ticket rangé sans sa ligne.");
    const { rows: a } = await pool.query(`SELECT moyen_paiement, total_ttc FROM achats_tva WHERE fournisseur = $1`, [`${MARQUE} DROGUERIE`]);
    assert.deepEqual(a, [{ moyen_paiement: "carte", total_ttc: "50.00" }]);
    const { rows: m } = await pool.query(`SELECT justification FROM mouvements_bancaires WHERE id = $1`, [l[0].id]);
    assert.equal(m[0].justification, null);
    await autre.waitFor();
  });

  await test("un ticket recopié se lit en entier chez le comptable, son total surligné", async () => {
    const { rows: a } = await pool.query(`SELECT achat_id FROM mouvements_bancaires WHERE id = $1`, [mouvementId]);
    await pool.query(`UPDATE achats_tva SET lignes_imprimees = $2, total_ttc = 37.40 WHERE id = $1`, [
      a[0].achat_id,
      JSON.stringify([
        { gauche: "QUINCAILLERIE DU PORT", droite: null },
        { gauche: "VIS INOX X100", droite: "12,40" },
        { gauche: "VIS INOX X100", droite: "12,40" },
        { gauche: "CHEVILLES", droite: "12,60" },
        { gauche: "TOTAL A PAYER", droite: "37,40" },
      ]),
    ]);
    const { rows: d } = await pool.query(
      `INSERT INTO dossiers_comptables (entreprise_id, du, au, fichier_cle, taille_octets, empreinte, garde_jusqu_au, arrete_par)
       VALUES ($1, $2, $2, 'e2e-photo', 1, repeat('0', 64), '2099-01-01', $3) RETURNING id`,
      [entreprise, aujourdhui, utilisateur]
    );
    const jeton = randomBytes(32).toString("base64url");
    await pool.query(`INSERT INTO envois_comptable (entreprise_id, dossier_id, jeton_empreinte, expire_le) VALUES ($1, $2, $3, now() + interval '1 day')`, [
      entreprise,
      d[0].id,
      createHash("sha256").update(jeton).digest("hex"),
    ]);
    const lui = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    await lui.goto(`${BASE}/comptable/${jeton}`, { waitUntil: "networkidle" });
    await lui.locator('[data-atlas="ligne-du-comptable"]', { hasText: "CB QUINCAILLERIE PHOTO" }).locator('[data-atlas="ouvrir-justificatif"]').click();
    const piece = lui.locator('[data-atlas="reconstituee"]');
    const texte = await piece.innerText();
    assert.equal(texte.match(/VIS INOX X100/g)?.length, 2, "un doublon a été regroupé");
    assert.match(texte, /CHEVILLES/);
    const surlignee = await piece.locator("div[style*='font-weight']").innerText();
    assert.match(surlignee, /TOTAL A PAYER\s*37,40/);
    assert.doesNotMatch(texte, /TOTAL TTC/);
  });

  await nettoyer();
  await browser.close();
  await pool.end();
  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  if (failed > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
