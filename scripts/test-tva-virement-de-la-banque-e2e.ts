import assert from "node:assert";
import { fichierDemandeALaVisionneuse } from "../src/lib/visionneuse-pdf";
import type { BrowserContext, Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE, ACCUEIL_EXACT } from "./_adresse";

// **SA B DU 28 OCTOBRE 2026** (`appli/banque-numero-et-termines.html`, « A ou
// B, dans Terminés ») : quand la banque a vu un virement pour une facture en
// attente, la ligne de Ma TVA garde « J'ai reçu le paiement » et « J'ai reçu
// une partie », déjà remplis avec la date et le montant de la banque.
//
// Ce que cette suite tient, et que la règle pure (`test-virement-en-mots.ts`)
// ne peut pas tenir : le geste du patron range CE virement (la carte de
// l'accueil ne le repose plus), et un virement qui ne paie qu'une partie ne
// solde rien d'un appui.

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

/** Une facture émise et non payée, de `montant` € HT, et son numéro. */
async function factureEnAttente(page: Page, suffixe: string, montant: string) {
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.fill('input[placeholder="Bernard"]', `M. Banque ${suffixe} ${Date.now()}`);
  await page.fill('input[placeholder="06 12 34 56 78"]', "06 12 34 56 78");
  await page.fill('[placeholder="12 rue des Lilas, Nantes"]', "10 rue des Lilas, Nantes");
  const url = `${BASE}/chantiers/${await creerPuisFiche(page)}`;
  const chantierId = url.split("/").pop()!;
  await page.goto(`${url}/prix`, { waitUntil: "networkidle" });
  await page.click("text=+ Ajouter une ligne");
  await page.waitForTimeout(300);
  const champs = page.locator("form input");
  await champs.nth(0).fill("Taille de haie");
  await champs.nth(1).fill(montant);
  await champs.nth(1).blur();
  await page.waitForTimeout(500);
  await page.goto(`${url}/devis-complet`, { waitUntil: "networkidle" });
  await page.click("text=Choisir la date");
  await page.waitForSelector('[data-atlas="invite-dates"]', { timeout: 10000 });
  await page.getByRole("button", { name: "Envoyer le devis" }).click();
  await page.waitForURL(ACCUEIL_EXACT, { timeout: 15000 });
  await pool.query("UPDATE chantiers SET date_planifiee = CURRENT_DATE - 3 WHERE id = $1", [chantierId]);
  await page.goto(`${url}/facture`, { waitUntil: "networkidle" });
  await page.click("text=Créer la facture");
  await page.waitForSelector('[data-atlas="ajouter-travaux-supplementaires"]', { timeout: 15000 });
  await page.click('[data-atlas="envoyer-la-facture"]');
  await page.waitForSelector("text=arrêtée", { timeout: 15000 });
  const { rows } = await pool.query(
    "SELECT id, entreprise_id, numero_commercial, total_ttc, to_char(date_emission, 'YYYY-MM-DD') AS date_emission FROM factures WHERE chantier_id = $1",
    [chantierId]
  );
  assert.equal(rows.length, 1, "la facture n'a pas été émise : rien n'est mesuré");
  return rows[0] as { id: string; entreprise_id: string; numero_commercial: string; total_ttc: string; date_emission: string };
}

/**
 * Ce que la lecture de la banque aurait rangé : un virement du jour de la
 * facture, le numéro dans le libellé.
 *
 * **Le jour de la facture, jamais CURRENT_DATE.** La base compte en UTC, la
 * facture se date au jour de Paris : entre minuit à Paris et minuit en UTC, le
 * virement tombait la VEILLE de sa facture, et l'appli refuse à bon droit
 * qu'un virement paie une facture émise après lui (`rapprochement-bancaire.ts`).
 * Rouge deux fois de suite le 1er décembre 2026 à 23 h 34 UTC.
 */
async function virementVu(f: { entreprise_id: string; numero_commercial: string; date_emission: string }, montant: string, tete = "VIR") {
  const { rows } = await pool.query(
    `INSERT INTO virements_recus (entreprise_id, cle, jour, montant, payeur, libelle)
     VALUES ($1, $2, $5::date, $3, 'M BANQUE', $4) RETURNING id, to_char(jour, 'YYYY-MM-DD') AS jour`,
    [f.entreprise_id, `essai-${Date.now()}-${Math.random()}`, montant, `${tete} ${f.numero_commercial}`, f.date_emission]
  );
  return rows[0] as { id: string; jour: string };
}

async function attendreLaReponse(virementId: string) {
  for (let i = 0; i < 40; i++) {
    const { rows } = await pool.query("SELECT etat FROM virements_recus WHERE id = $1", [virementId]);
    if (rows[0]?.etat !== "nouveau") return;
    await new Promise((r) => setTimeout(r, 500));
  }
}

const ligneDe = (page: Page, numero: string) => page.locator("li").filter({ hasText: numero });

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 664 } });
  const page = await seConnecter(contexte);
  await pool.query("UPDATE entreprises SET tva_exigibilite = 'encaissements'");

  await test("la banque a vu le virement entier : les deux boutons restent, et « J'ai reçu le paiement » range CE virement", async () => {
    const f = await factureEnAttente(page, "entier", "200");
    const v = await virementVu(f, f.total_ttc);
    await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
    const ligne = ligneDe(page, f.numero_commercial);
    await ligne.locator('[data-atlas="virement-sur-la-facture"]').waitFor({ timeout: 15000 });
    assert.equal(await ligne.locator('[data-atlas="oui-virement"]').count(), 0, "la question Oui ou Non est revenue (variante A)");
    assert.ok(await ligne.locator('[data-atlas="noter-un-reglement"]').isVisible(), "« J'ai reçu une partie » a disparu");
    assert.ok(await ligne.getByText("Date et montant de la banque déjà remplis.").isVisible());
    await ligne.locator('[data-atlas="solder-la-facture"]').click();
    // Attendre que la base le dise, jamais un délai fixe (`CLAUDE.md` §5). Le
    // numéro, lui, reste à l'écran : la facture payée rejoint la TVA collectée.
    await attendreLaReponse(v.id);
    const { rows } = await pool.query("SELECT etat, facture_id, paiement_id FROM virements_recus WHERE id = $1", [v.id]);
    assert.equal(rows[0].etat, "confirme", "le virement n'a pas reçu sa réponse : l'accueil le reposerait");
    assert.equal(rows[0].facture_id, f.id);
    assert.ok(rows[0].paiement_id, "aucun paiement n'est relié au virement");

    // Sa réponse du 23 décembre 2026 : « pareil pour les factures, que ça les
    // ouvre ». La ligne de banque de ce virement, sur son relevé, ouvre la facture.
    const { rows: cles } = await pool.query("SELECT cle FROM virements_recus WHERE id = $1", [v.id]);
    const libelle = `VIR ${f.numero_commercial} RELEVE`;
    await pool.query(
      `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, libelle) VALUES ($1, $2, $3::date, $4, 'entree', $5)`,
      [f.entreprise_id, cles[0].cle, v.jour, f.total_ttc, libelle]
    );
    await page.goto(`${BASE}/termines/comptable/${v.jour.slice(0, 7)}`, { waitUntil: "networkidle" });
    const sienne = page.locator("li").filter({ hasText: libelle });
    await sienne.locator('[data-atlas="ligne-avec-ticket"]').click({ timeout: 15000 });
    const ouvrir = page.getByRole("link", { name: "Ouvrir la facture" });
    await ouvrir.waitFor({ timeout: 15000 });
    await page.screenshot({ path: "/tmp/atlas-vu/releve-ouvre-la-facture.png" });
    // Dans la visionneuse, avec la flèche de l'appli (sa règle du 24 décembre
    // 2026) : on lit le fichier qu'elle demande.
    const fichier = fichierDemandeALaVisionneuse((await ouvrir.getAttribute("href")) ?? "");
    assert.ok(fichier, "« Ouvrir la facture » ne passe pas par la visionneuse");
    const r = await page.request.get(new URL(fichier, BASE).href);
    assert.deepEqual([r.status(), r.headers()["content-type"]], [200, "application/pdf"], "la ligne n'ouvre pas la facture qu'elle paie");
    await page.keyboard.press("Escape");
  });

  await test("un virement qui n'en paie qu'une partie : rien ne se solde d'un appui, la saisie part remplie par la banque", async () => {
    const f = await factureEnAttente(page, "partie", "1000");
    const v = await virementVu(f, "300.00");
    await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
    const ligne = ligneDe(page, f.numero_commercial);
    await ligne.locator('[data-atlas="virement-sur-la-facture"]').waitFor({ timeout: 15000 });
    assert.ok(
      await ligne.locator('[data-atlas="solder-la-facture"]').isDisabled(),
      "« J'ai reçu le paiement » solderait toute la facture sur un virement de 300 €"
    );
    await ligne.locator('[data-atlas="noter-un-reglement"]').click();
    const montant = ligne.getByLabel("Montant reçu, en euros");
    assert.equal(await montant.inputValue(), "300,00", "le montant de la banque n'est pas rempli");
    assert.equal(await ligne.getByLabel("Date du paiement").inputValue(), v.jour, "la date de la banque n'est pas remplie");
    await ligne.getByRole("button", { name: "Enregistrer ce règlement" }).click();
    await attendreLaReponse(v.id);
    const { rows } = await pool.query(
      "SELECT v.etat, v.facture_id, p.montant FROM virements_recus v LEFT JOIN paiements_facture p ON p.id = v.paiement_id WHERE v.id = $1",
      [v.id]
    );
    assert.equal(rows[0].etat, "confirme", "la saisie remplie par la banque n'a pas rangé le virement");
    assert.equal(rows[0].facture_id, f.id);
    assert.equal(rows[0].montant, "300.00");
  });

  // **Le moyen de la case est celui qui s'écrit** (sa planche du 19 décembre
  // 2026). La banque écrivait « virement » d'office ; elle lit désormais son
  // libellé, et Ma TVA doit lui passer ce que « Payé par » montre.
  const moyenDuReglement = async (virementId: string) =>
    (await pool.query("SELECT p.moyen FROM virements_recus v JOIN paiements_facture p ON p.id = v.paiement_id WHERE v.id = $1", [virementId])).rows[0]?.moyen;

  await test("un libellé qui ne dit pas le moyen : « J'ai reçu le paiement » écrit celui de « Payé par »", async () => {
    const f = await factureEnAttente(page, "muet", "200");
    const v = await virementVu(f, f.total_ttc, "REF");
    await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
    const ligne = ligneDe(page, f.numero_commercial);
    await ligne.locator('[data-atlas="virement-sur-la-facture"]').waitFor({ timeout: 15000 });
    assert.equal(await ligne.locator('[data-atlas="moyen-du-reglement"]').inputValue(), "virement", "« Payé par » ne part plus du virement");
    await ligne.locator('[data-atlas="solder-la-facture"]').click();
    await attendreLaReponse(v.id);
    assert.equal(await moyenDuReglement(v.id), "virement", "le règlement est noté sans le moyen que la case montrait");
  });

  await test("une remise de chèque : « Payé par » dit Chèque, et le règlement est noté en chèque", async () => {
    const f = await factureEnAttente(page, "remise", "200");
    const v = await virementVu(f, f.total_ttc, "REMISE CHEQUE");
    await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
    const ligne = ligneDe(page, f.numero_commercial);
    await ligne.locator('[data-atlas="virement-sur-la-facture"]').waitFor({ timeout: 15000 });
    assert.equal(await ligne.locator('[data-atlas="moyen-du-reglement"]').inputValue(), "cheque", "la case montre « Virement » pour une remise de chèque");
    await ligne.locator('[data-atlas="solder-la-facture"]').click();
    await attendreLaReponse(v.id);
    assert.equal(await moyenDuReglement(v.id), "cheque");
  });

  await test("une partie, en chèque touché sur la saisie remplie par la banque : CE virement se range, en chèque", async () => {
    const f = await factureEnAttente(page, "partie-chq", "1000");
    const v = await virementVu(f, "300.00", "REF");
    await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
    const ligne = ligneDe(page, f.numero_commercial);
    await ligne.locator('[data-atlas="virement-sur-la-facture"]').waitFor({ timeout: 15000 });
    await ligne.locator('[data-atlas="noter-un-reglement"]').click();
    await ligne.locator('[data-atlas="moyen-du-reglement"]').selectOption("cheque");
    await ligne.getByRole("button", { name: "Enregistrer ce règlement" }).click();
    await attendreLaReponse(v.id);
    const { rows } = await pool.query("SELECT etat FROM virements_recus WHERE id = $1", [v.id]);
    assert.equal(rows[0].etat, "confirme", "le chèque touché a noté un second règlement à côté de la ligne de la banque");
    assert.equal(await moyenDuReglement(v.id), "cheque");
  });

  // Sa règle du 22 décembre 2026 : aucun règlement sans son moyen. La même
  // ligne, prise depuis « Pour mon comptable » : « REF » ne dit pas le moyen.
  await test("depuis « Pour mon comptable », une ligne qui ne dit pas le moyen ouvre les tuiles, sans refus en rouge, et note la touchée", async () => {
    const f = await factureEnAttente(page, "dossier", "210");
    const cle = `essai-dossier-${Date.now()}`;
    await pool.query(
      `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, contrepartie, libelle)
       VALUES ($1, $2, $3::date, $4, 'entree', 'M DOSSIER E2E', $5)`,
      [f.entreprise_id, cle, f.date_emission, f.total_ttc, `REF ${f.numero_commercial}`]
    );
    await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
    const carte = page.locator('[data-atlas="ligne-a-regarder"]', { hasText: "M DOSSIER E2E" });
    await carte.locator('[data-atlas="choisir-la-facture"]').click();
    await carte.locator('[data-atlas="choix-facture-atlas"]', { hasText: f.numero_commercial }).click();
    const tuiles = carte.locator('[data-atlas="moyen-de-la-ligne"]');
    await tuiles.waitFor({ timeout: 15000 });
    assert.equal(await tuiles.locator('[data-atlas="tuile-moyen"]').count(), 4);
    assert.ok(!(await carte.innerText()).includes("Choisissez comment"), "le refus en rouge redit la question des tuiles");
    const noteEnBase = async () => (await pool.query("SELECT moyen FROM paiements_facture WHERE facture_id = $1", [f.id])).rows as { moyen: string | null }[];
    assert.deepEqual(await noteEnBase(), [], "le règlement s'est noté sans son moyen");
    await tuiles.locator('[data-moyen="carte"]').click();
    await carte.waitFor({ state: "detached", timeout: 15000 });
    assert.deepEqual(await noteEnBase(), [{ moyen: "carte" }]);
    await pool.query("DELETE FROM mouvements_bancaires WHERE cle = $1", [cle]);
  });

  console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
  await contexte.close();
  await navigateur.close();
  await pool.end();
  process.exit(failed === 0 ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
