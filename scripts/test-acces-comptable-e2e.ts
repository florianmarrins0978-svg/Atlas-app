import assert from "node:assert";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";
import { empreinteDuCode } from "../src/server/empreinte-du-code";
import { enregistrerObjet } from "../src/server/storage";

/**
 * L'ACCÈS DU COMPTABLE, LOT A — le parcours des DEUX côtés, dans un vrai
 * navigateur (planche `appli/soignee/comptable-acces.html`).
 *
 * Les règles et l'isolation sont éprouvées sous `atlas_app` par
 * `test-acces-comptables-db.ts`. Celle-ci entre par les portes qu'ils
 * prennent, eux :
 *
 *   1. le patron voit « Votre comptable, Aucun accès » sous ses dossiers ;
 *   2. il invite : la preuve d'identité est demandée, puis l'invitation part
 *      d'elle-même ;
 *   3. la comptable arrive par le lien (adresse déjà tapée), reçoit un code,
 *      le tape, et voit son client ;
 *   4. elle télécharge le FEC d'un dossier arrêté ; le patron le lit au journal,
 *      et la personne passe au vert ;
 *   5. il retire l'accès : le client disparaît de chez elle, l'adresse du
 *      dossier ne s'ouvre plus ;
 *   6. elle se déconnecte, et la liste ne s'ouvre plus sans code.
 *
 * Le code ne se lit pas dans un e-mail ici (aucun service branché) : la
 * suite pose l'empreinte d'un code connu, comme le fait la suite base.
 *
 * Elle EFFACE les accès comptables du compte de démonstration : elle ne se
 * joue que sur une base d'essai (`atlas_test…`).
 */

const BASE = ADRESSE;
const EMAIL = "e2e.cabinet@exemple.fr";
const INCONNUE = "inconnu.e2e@exemple.fr";
const NOM = "Claire Essai";
const CODE = "482913";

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

async function main() {
  const { rows } = await pool.query(
    `SELECT m.entreprise_id AS entreprise FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  assert.ok(rows[0], "le compte de démonstration est absent : la base n'est pas amorcée");
  const { entreprise } = rows[0] as { entreprise: string };
  const { rows: base } = await pool.query(`SELECT current_database() AS nom`);
  assert.match(base[0].nom, /^atlas_test/, "cette suite efface des accès : elle refuse une autre base qu'une base d'essai");
  const secret = process.env.AUTH_SECRET;
  assert.ok(secret, "AUTH_SECRET manque : le code posé ne serait pas celui que le serveur compare");

  const nettoyer = async () => {
    await pool.query(`DELETE FROM acces_comptables WHERE entreprise_id = $1`, [entreprise]);
    await pool.query(`DELETE FROM codes_comptables WHERE email = ANY($1)`, [[EMAIL, INCONNUE]]);
    await pool.query(`DELETE FROM sessions_comptables WHERE email = $1`, [EMAIL]);
    await pool.query(`DELETE FROM dossiers_comptables WHERE entreprise_id = $1 AND du = '2019-01-01'`, [entreprise]);
  };
  await nettoyer();

  // Un dossier arrêté de janvier 2019, avec son FEC : c'est ce qu'elle viendra
  // chercher. Une année qu'aucune autre suite n'emploie (un dossier est unique
  // par entreprise et par premier jour).
  const pdf = await enregistrerObjet("dossiers-comptables", Buffer.from("%PDF-1.4 essai"), ".pdf");
  const fec = await enregistrerObjet("dossiers-comptables", Buffer.from("JournalCode|JournalLib\n"), ".txt");
  const { rows: d } = await pool.query(
    `INSERT INTO dossiers_comptables (entreprise_id, du, au, fichier_cle, taille_octets, empreinte, fec_cle, garde_jusqu_au)
     VALUES ($1, '2019-01-01', '2019-01-31', $2, $3, $4, $5, '2029-12-31') RETURNING id`,
    [entreprise, pdf.storageKey, pdf.tailleOctets, pdf.checksum, fec.storageKey]
  );
  const dossierId = (d[0] as { id: string }).id;

  const browser = await lancerNavigateur();
  const patron = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const cabinet = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const p: Page = await patron.newPage();
  const c: Page = await cabinet.newPage();
  let accesId = "";

  try {
    await p.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
    await p.fill('input[name="email"]', "demo@atlas.local");
    await p.fill('input[name="password"]', "demo1234");
    await p.click('button[type="submit"]');
    await p.waitForURL(`${BASE}/`, { timeout: 30_000 });

    await test("sous ses dossiers, la porte dit qu'aucun accès n'est ouvert", async () => {
      await p.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
      const porte = p.locator('[data-atlas="votre-comptable"]');
      assert.match(await porte.innerText(), /Votre comptable\s+Aucun accès/);
      await porte.click();
      await p.waitForURL(`${BASE}/termines/comptable/votre-comptable`);
      assert.equal((await p.locator('[data-atlas="situation-acces"]').innerText()).trim(), "Aucun accès pour l’instant.");
    });

    await test("inviter demande son mot de passe, puis l'invitation part d'elle-même", async () => {
      await p.fill('[data-atlas="invite-email"]', ` ${EMAIL.toUpperCase()} `);
      await p.fill('[data-atlas="invite-nom"]', NOM);
      await p.click('[data-atlas="inviter-bouton"]');
      const preuve = p.locator('[data-atlas="demander-preuve"]');
      await preuve.waitFor({ timeout: 15_000 });
      // Le repère est sur le titre de la feuille ; la case se trouve par son nom.
      await p.getByLabel("Votre mot de passe").fill("demo1234");
      await p.click('[data-atlas="prouver-identite"]');
      await p.locator('[data-atlas="note-acces"]').waitFor({ timeout: 15_000 });
      assert.equal((await p.locator('[data-atlas="note-acces"]').innerText()).trim(), `Invitation envoyée à ${EMAIL}.`);
      await p.locator('[data-atlas="personne"]').waitFor();
      const personne = await p.locator('[data-atlas="personne"]').innerText();
      assert.ok(personne.includes(NOM) && personne.includes(EMAIL), personne);
      assert.match(personne, /Invitation envoyée le/);
      const { rows: a } = await pool.query(`SELECT id, email FROM acces_comptables WHERE entreprise_id = $1 AND retire_le IS NULL`, [entreprise]);
      assert.equal(a.length, 1);
      assert.equal(a[0].email, EMAIL, "l'adresse se range en minuscules");
      accesId = a[0].id;
    });

    await test("la comptable arrive par le lien : son adresse est déjà tapée, le code l'ouvre sur son client", async () => {
      await c.goto(`${BASE}/comptable/connexion?email=${encodeURIComponent(EMAIL)}`, { waitUntil: "networkidle" });
      assert.equal(await c.locator('[data-atlas="connexion-email"]').inputValue(), EMAIL);
      await c.click('[data-atlas="recevoir-un-code"]');
      await c.locator('input[autocomplete="one-time-code"]').waitFor({ timeout: 15_000 });
      const { rowCount } = await pool.query(`UPDATE codes_comptables SET empreinte = $2 WHERE email = $1`, [EMAIL, empreinteDuCode(CODE, EMAIL, secret)]);
      assert.equal(rowCount, 1, "« Recevoir un code » n'a posé aucun code pour une adresse invitée");
      await c.locator('input[autocomplete="one-time-code"]').fill(CODE);
      await c.getByRole("button", { name: "Continuer" }).click();
      await c.waitForURL(`${BASE}/comptable/clients`, { timeout: 15_000 });
      const clients = await c.locator('[data-atlas="clients"]').innerText();
      assert.match(clients, /(Un dossier|\d+ dossiers), le dernier jusqu’au /);
    });

    await test("une adresse jamais invitée lit la même chose, et aucun code ne part", async () => {
      const autre = await browser.newContext();
      const page = await autre.newPage();
      await page.goto(`${BASE}/comptable/connexion`, { waitUntil: "networkidle" });
      await page.fill('[data-atlas="connexion-email"]', INCONNUE);
      await page.click('[data-atlas="recevoir-un-code"]');
      await page.locator('input[autocomplete="one-time-code"]').waitFor({ timeout: 15_000 });
      const { rows: codes } = await pool.query(`SELECT 1 FROM codes_comptables WHERE email = $1`, [INCONNUE]);
      assert.equal(codes.length, 0);
      await autre.close();
    });

    await test("elle télécharge le FEC ; le patron le lit au journal, et la personne passe au vert", async () => {
      await c.locator('[data-atlas="client"]').first().click();
      await c.waitForURL(`${BASE}/comptable/clients/${accesId}`);
      const dossier = c.locator('[data-atlas="dossier"]', { hasText: "Du 1ᵉʳ janvier 2019 au 31 janvier 2019" });
      assert.equal(await dossier.count(), 1, "le dossier de janvier 2019 n'est pas dans sa liste");
      assert.equal(await dossier.locator('[data-atlas="telecharger-excel"]').count(), 0, "un dossier sans Excel ne propose pas d'Excel");
      const [telechargement] = await Promise.all([c.waitForEvent("download", { timeout: 15_000 }), dossier.locator('[data-atlas="telecharger-fec"]').click()]);
      assert.match(telechargement.suggestedFilename(), /_import_FEC_2019-01\.txt$/);

      await p.reload({ waitUntil: "networkidle" });
      assert.match(await p.locator('[data-atlas="personne"]').innerText(), /Accès ouvert le/);
      assert.equal(await p.locator('[data-atlas="renvoyer"]').count(), 0, "une personne entrée n'a plus d'invitation à renvoyer");
      assert.ok((await p.locator('[data-atlas="journal"]').innerText()).includes(telechargement.suggestedFilename()));
    });

    await test("retirer l'accès vide sa liste, et l'adresse du fichier ne s'ouvre plus", async () => {
      await p.click('[data-atlas="retirer"]');
      await p.click('[data-atlas="retirer-oui"]');
      await p.locator('[data-atlas="note-acces"]').waitFor();
      assert.equal((await p.locator('[data-atlas="note-acces"]').innerText()).trim(), "Accès retiré. Plus rien ne s’ouvre pour cette personne.");
      await p.locator('[data-atlas="inviter"]').waitFor({ timeout: 15_000 });

      await c.goto(`${BASE}/comptable/clients`, { waitUntil: "networkidle" });
      assert.match(await c.locator('[data-atlas="clients"]').innerText(), /Aucun client pour l’instant\./);
      const reponse = await c.request.get(`${BASE}/comptable/clients/${accesId}/${dossierId}/fec`);
      assert.equal(reponse.status(), 404);
    });

    await test("se déconnecter ferme la session : la liste ramène à la porte", async () => {
      await c.click('[data-atlas="se-deconnecter"]');
      await c.waitForURL(`${BASE}/comptable/connexion`, { timeout: 15_000 });
      await c.goto(`${BASE}/comptable/clients`, { waitUntil: "networkidle" });
      assert.equal(new URL(c.url()).pathname, "/comptable/connexion");
    });
  } finally {
    await browser.close();
    await nettoyer();
    await pool.end();
  }

  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  if (failed) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  process.exit(1);
});
