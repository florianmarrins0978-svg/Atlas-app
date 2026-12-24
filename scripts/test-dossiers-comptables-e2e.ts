import assert from "node:assert";
import { PDFDocument, StandardFonts } from "pdf-lib";
import type { BrowserContext, Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { allerALAnnee } from "./_choix-annee";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";
import { fichierDemandeALaVisionneuse } from "../src/lib/visionneuse-pdf";
import { photoDeTelephone } from "./_piece-couchee";
import { exerciceDuJour } from "../src/lib/exercice";
import { jourDuPatron } from "./_jour-e2e";
import { adresseDeLApercu } from "../src/lib/apercu-du-dossier";
import { jourEtMois } from "../src/lib/jour";
import { effacerLesDossiers } from "./_effacer-les-dossiers";

/**
 * POUR MON COMPTABLE, LOT 3 — arrêter le dossier, et « Mes dossiers justifiés ».
 *
 * Ses choix du 24 octobre 2026 sur `appli/pour-mon-comptable.html` (écrans 2
 * et 5). Les règles et le dépôt sont éprouvés par
 * `test-dossiers-comptables-db.ts` ; celle-ci traverse les écrans :
 *
 *   1. tant qu'une ligne attend sa pièce, « Arrêter et ranger » n'est pas
 *      proposé, et l'écran dit combien attendent ;
 *   2. le premier dossier demande son début, se range, et mène à Mes dossiers ;
 *   3. arrêté au jour même, rien ne s'arrête avant demain ; le dossier suivant
 *      part du lendemain, sans demander de début ;
 *   4. Ouvrir sert le PDF, Télécharger le donne à garder ;
 *   5. le bilan du comptable s'ajoute, s'ouvre et se retire ;
 *   6. le menu Année retrouve un dossier d'une autre année ;
 *   7. trois mois avant l'effacement, la carte prévient, et « J'ai compris »
 *      la range.
 *
 * Elle VIDE les dossiers du compte de démonstration : elle ne se joue que sur
 * une base d'essai (`atlas_test…`).
 */

const BASE = ADRESSE;
const MARQUE = "E2E-DOSSIER";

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

/**
 * Un bilan de DOUZE pages : un vrai bilan en compte vingt à soixante. Un
 * bilan d'une page a laissé passer, le 24 octobre 2026, le plafond de
 * l'attestation décennale (quatre pages) appliqué au bilan ; la simulation
 * de l'année l'a trouvé.
 */
async function unPdf(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const police = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 12; i++) doc.addPage([595, 842]).drawText(`Bilan 2026, page ${i}`, { x: 60, y: 760, size: 24, font: police });
  return Buffer.from(await doc.save());
}

async function main() {
  const { rows } = await pool.query(
    `SELECT m.entreprise_id AS entreprise FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  assert.ok(rows[0], "le compte de démonstration est absent : la base n'est pas amorcée");
  const { entreprise } = rows[0] as { entreprise: string };
  const { rows: base } = await pool.query(`SELECT current_database() AS nom`);
  assert.match(base[0].nom, /^atlas_test/, "cette suite vide les dossiers : elle refuse une autre base qu'une base d'essai");

  const nettoyer = async () => {
    await pool.query(`DELETE FROM bilans_comptables WHERE entreprise_id = $1`, [entreprise]);
    await effacerLesDossiers(`entreprise_id = $1`, [entreprise]);
    await pool.query(`DELETE FROM mouvements_bancaires WHERE entreprise_id = $1 AND cle LIKE $2`, [entreprise, `${MARQUE}%`]);
  };
  await nettoyer();

  // Le premier dossier tient sur deux jours, hier et aujourd'hui : rien
  // d'autre du compte de démonstration n'y tombe, et la ligne d'essai seule
  // décide s'il peut s'arrêter.
  const hier = jourDuPatron(1);
  const aujourdhui = jourDuPatron();
  // Au premier jour d'un exercice, hier est dans le précédent, et un dossier
  // ne passe pas sa fin (`refusDExercice`) : il tient alors sur aujourd'hui.
  const { rows: [{ mois }] } = await pool.query(`SELECT mois_fin_exercice AS mois FROM entreprises WHERE id = $1`, [entreprise]);
  const debut = exerciceDuJour(hier, mois) === exerciceDuJour(aujourdhui, mois) ? hier : aujourdhui;
  await pool.query(
    `DELETE FROM mouvements_bancaires WHERE entreprise_id = $1 AND jour BETWEEN $2 AND $3`,
    [entreprise, hier, aujourdhui]
  );
  await pool.query(
    `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, libelle) VALUES ($1, $2, $3, 23.45, 'sortie', 'CB QUINCAILLERIE E2E')`,
    [entreprise, `${MARQUE}-QUINCAILLERIE`, aujourdhui]
  );

  const browser = await lancerNavigateur();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await seConnecter(context);
  const carte = page.locator('[data-atlas="dossier-en-cours"]');

  await test("tant qu'une ligne attend sa pièce, le dossier ne se range pas", async () => {
    await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
    // Le bouton le dit d'avance (planche du 25 octobre 2026) : il ne s'ouvre pas.
    // Le compte affiché vient de TOUT le dossier en cours : il en faut au moins un.
    assert.match(await carte.innerText(), /Possible une fois (les \d+ lignes|la dernière ligne) justifiées?\./);
    const bouton = carte.locator('[data-atlas="arreter-mon-dossier"]');
    assert.equal(await bouton.getAttribute("aria-disabled"), "true");
    // Il peut le toucher quand même : rien ne s'ouvre.
    await bouton.click({ force: true });
    assert.equal(await carte.locator('[data-atlas="date-debut"]').count(), 0);
    assert.equal(await carte.locator('[data-atlas="arreter-et-ranger"]').count(), 0);
  });

  // Sa demande du 4 décembre 2026 : voir le dossier AVANT d'avoir tout
  // justifié (planche `appli/soignee/voir-le-dossier-avant-de-tout-justifier.html`).
  // Par SON chemin : le bouton sous l'arrêt grisé, l'aperçu qui dit combien
  // attendent, et « Arrêter et ranger » qui ne range rien.
  await test("tant qu'une ligne attend, « Voir le dossier » ouvre l'aperçu, qui le dit, et rien ne se range", async () => {
    await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
    const voir = carte.locator('[data-atlas="voir-le-dossier"]');
    assert.equal(await voir.count(), 1, "« Voir le dossier » manque sous l'arrêt grisé");
    await voir.click();
    await page.waitForURL(/\/termines\/comptable\/apercu\?/, { timeout: 60_000 });
    await page.waitForSelector('[data-atlas="page-pdf"]', { timeout: 60_000 });
    assert.match(await page.locator('[data-atlas="apercu-en-attente"]').innerText(), /^(\d+ lignes à justifier : elles n’y sont pas encore|1 ligne à justifier : elle n’y est pas encore)\.$/);
    const ranger = page.locator('[data-atlas="arreter-et-ranger"]');
    assert.equal(await ranger.getAttribute("aria-disabled"), "true");
    // Grisé par `aria-disabled`, que Playwright lit comme « pas cliquable » :
    // lui le touche quand même, et c'est ce toucher-là qui doit dire pourquoi.
    await ranger.click({ force: true });
    await page.waitForSelector('[role="alert"]:has-text("Possible une fois")');
    assert.equal((await pool.query(`SELECT count(*)::int AS n FROM dossiers_comptables WHERE entreprise_id = $1`, [entreprise])).rows[0].n, 0, "un dossier incomplet a été rangé");
  });

  // Ce que le Check up aurait fait : la mention « ticket perdu » validée.
  // Et le reste du dossier en cours, au compte de démonstration, l'est aussi :
  // ce n'est pas l'objet de cette suite.
  await pool.query(
    `UPDATE mouvements_bancaires SET justification = 'ticket_perdu', justifie_le = now() WHERE entreprise_id = $1 AND justification IS NULL`,
    [entreprise]
  );

  await test("le premier dossier demande son début, se voit, se range, et mène à Mes dossiers", async () => {
    await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
    await carte.locator('[data-atlas="arreter-mon-dossier"]').click();
    await carte.locator('[data-atlas="date-debut"]').fill(debut);
    await carte.locator('[data-atlas="date-arret"]').fill(aujourdhui);
    // Sa demande du 30 novembre 2026 : voir le dossier avant de l'arrêter. La
    // feuille ne range plus rien ; l'aperçu montre les trois fichiers.
    assert.equal(await carte.locator('[data-atlas="arreter-et-ranger"]').count(), 0);
    await carte.locator('[data-atlas="voir-le-dossier"]').click();
    await page.waitForURL(/\/termines\/comptable\/apercu\?/, { timeout: 60_000 });
    await page.waitForSelector('[data-atlas="page-pdf"]', { timeout: 60_000 });
    assert.equal((await pool.query(`SELECT count(*)::int AS n FROM dossiers_comptables WHERE entreprise_id = $1`, [entreprise])).rows[0].n, 0, "l'aperçu a rangé le dossier");
    await page.click('[data-atlas="apercu-excel"]');
    for (const nom of ["Ventes", "Achats", "Banque", "Comptes"]) assert.equal(await page.locator(`[data-atlas="onglet-${nom}"]`).count(), 1, `l'onglet ${nom} manque`);
    await page.click('[data-atlas="onglet-Banque"]');
    assert.match(await page.locator('[data-atlas="apercu-classeur"]').innerText(), /QUINCAILLERIE/);
    await page.click('[data-atlas="apercu-fec"]');
    assert.match(await page.locator('[data-atlas="apercu-texte-fec"]').innerText(), /JournalCode[\s\S]*BQ/);
    await page.click('[data-atlas="arreter-et-ranger"]');
    await page.waitForURL(`${BASE}/termines/comptable/dossiers`, { timeout: 60_000 });
    await page.waitForSelector('[data-atlas="dossier-range"]');
    const texte = await page.locator('[data-atlas="dossiers-ranges"]').innerText();
    assert.equal(await page.locator('[data-atlas="dossier-range"]').count(), 1);
    assert.match(texte, /Rangé le .*, gardé jusqu’au .* \d{4}/);
    // Sa remarque du 27 octobre 2026 : « je ne sais pas où est le dossier ».
    // Le fichier se montre : son nom en .pdf, sa taille et ses lignes (planche A,
    // « 774 Ko, 60 lignes »), et il s'ouvre d'un appui. Une seule ligne du
    // relevé tombe dans ce dossier : la QUINCAILLERIE.
    const fichier = page.locator('[data-atlas="ouvrir-dossier"]');
    assert.match(await fichier.innerText(), /Dossier justifié, Du .* \d{4}\.pdf\s+[\d,]+ (Ko|Mo), 1 ligne$/);
    const boite = await fichier.boundingBox();
    assert.ok(boite && boite.height >= 56, `la ligne du fichier ne se touche pas : ${JSON.stringify(boite)}`);
    assert.match(await page.locator("body").innerText(), /Gardés dix ans avec leur bilan, puis effacés\./);
  });

  // Sa capture du 15 décembre 2026 : arrêté au jour même, le bouton ouvrait
  // « du 16 décembre au 15 décembre », et l'aperçu refusait.
  await test("arrêté au jour même, rien ne s'arrête avant demain", async () => {
    await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
    assert.match(await page.locator("main, body").first().innerText(), new RegExp(`Prochain dossier à partir du ${jourEtMois(jourDuPatron(-1))}`));
    const bouton = carte.locator('[data-atlas="arreter-mon-dossier"]');
    assert.equal(await bouton.getAttribute("aria-disabled"), "true");
    assert.equal((await carte.locator('[data-atlas="arret-pas-encore"]').innerText()).trim(), `Possible à partir du ${jourEtMois(jourDuPatron(-1))}.`);
    // Forcé : Playwright attend sinon un bouton actif, et c'est justement
    // l'appui du patron sur le bouton grisé qu'il faut éprouver.
    await bouton.click({ force: true });
    assert.equal(await carte.locator('[data-atlas="date-arret"]').count(), 0, "le bouton grisé a ouvert les dates");
    assert.equal(await carte.locator('[data-atlas="voir-le-dossier"]').count(), 0);
  });

  await test("le dossier suivant part du lendemain, sans demander de début", async () => {
    // Le dossier rangé finit hier, le temps de ce cas : le suivant commence
    // aujourd'hui, et peut s'arrêter.
    await pool.query(`UPDATE dossiers_comptables SET du = LEAST(du, $2::date), au = $2 WHERE entreprise_id = $1`, [entreprise, hier]);
    try {
      await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
      assert.match(await page.locator("main, body").first().innerText(), /Dossier en cours depuis le/);
      await carte.locator('[data-atlas="arreter-mon-dossier"]').click();
      await carte.locator('[data-atlas="date-arret"]').waitFor();
      assert.equal(await carte.locator('[data-atlas="date-debut"]').count(), 0);
    } finally {
      await pool.query(`UPDATE dossiers_comptables SET du = $2, au = $3 WHERE entreprise_id = $1`, [entreprise, debut, aujourdhui]);
    }
  });

  await test("Ouvrir mène à la visionneuse d'Atlas, Télécharger fait descendre le PDF", async () => {
    await page.goto(`${BASE}/termines/comptable/dossiers`, { waitUntil: "networkidle" });
    // « Ouvrir » ne remet pas le PDF au navigateur : il mène à la visionneuse,
    // avec sa flèche (`test-tous-les-pdf.ts`). On va chercher le fichier qu'elle peint.
    const href = await page.locator('[data-atlas="ouvrir-dossier"]').getAttribute("href");
    const fichier = href ? fichierDemandeALaVisionneuse(href) : null;
    assert.ok(fichier, `« Ouvrir » ne mène pas à la visionneuse : ${href}`);
    const vu = await page.request.get(`${BASE}${fichier}`);
    assert.equal(vu.status(), 200);
    assert.match(vu.headers()["content-type"] ?? "", /application\/pdf/);
    assert.equal((await vu.body()).subarray(0, 5).toString("latin1"), "%PDF-");
    const descend = page.waitForEvent("download", { timeout: 30_000 });
    await page.click('[data-atlas="telecharger-dossier"]');
    const descendu = await descend.catch(() => null);
    assert.ok(descendu, "« Télécharger » n'a fait descendre aucun fichier");
    assert.match(descendu.suggestedFilename(), /\.pdf$/);
    const inconnu = await page.request.get(`${BASE}/termines/comptable/dossiers/00000000-0000-0000-0000-000000000000/pdf`);
    assert.equal(inconnu.status(), 404);
  });

  await test("le bilan du comptable s'ajoute, s'ouvre et se retire", async () => {
    await page.click('[data-atlas="ajouter-bilan"]');
    await page.locator('[data-atlas="fichier-bilan"]').setInputFiles({ name: "Bilan 2026.pdf", mimeType: "application/pdf", buffer: await unPdf() });
    await page.waitForSelector('[data-atlas="bilan-range"]', { timeout: 30_000 });
    const href = await page.locator('[data-atlas="ouvrir-bilan"]').getAttribute("href");
    const lien = href ? fichierDemandeALaVisionneuse(href) : null;
    assert.ok(lien, `le bilan PDF ne s'ouvre pas dans la visionneuse : ${href}`);
    // Une adresse qui ment sur sa nature ne sert rien.
    assert.equal((await page.request.get(`${BASE}${lien.replace(/\/pdf$/, "/photo")}`)).status(), 404);
    const vu = await page.request.get(`${BASE}${lien}`);
    assert.equal(vu.status(), 200);
    assert.equal((await vu.body()).subarray(0, 5).toString("latin1"), "%PDF-");
    await page.locator('[data-atlas="bilan-range"] button', { hasText: "Retirer" }).click();
    await page.waitForFunction(() => document.querySelectorAll('[data-atlas="bilan-range"]').length === 0, null, { timeout: 30_000 });
    assert.equal((await page.request.get(`${BASE}${lien}`)).status(), 404);
  });

  // **Sa règle du 24 décembre 2026 : « Il faut pouvoir faire marche arrière à
  // chaque fois ».** Le bilan en photo s'ouvrait dans Safari, sans la flèche
  // de l'appli. Il s'ouvre en grand DANS la page, et la croix y ramène.
  await test("le bilan en photo s'ouvre dans l'appli, et se referme", async () => {
    const { octets, mime } = await photoDeTelephone(1);
    await page.click('[data-atlas="ajouter-bilan"]');
    await page.locator('[data-atlas="photo-bilan"]').setInputFiles({ name: "Bilan 2026.jpg", mimeType: mime, buffer: Buffer.from(octets) });
    await page.waitForSelector('[data-atlas="bilan-range"]', { timeout: 30_000 });
    const ici = page.url();
    const ouvrir = page.locator('[data-atlas="ouvrir-bilan"]');
    assert.equal(await ouvrir.evaluate((n) => n.tagName), "BUTTON", "le bilan en photo est redevenu un lien");
    await ouvrir.click();
    const photo = page.locator('[data-atlas="photo-ouverte"]');
    await photo.waitFor({ timeout: 15_000 });
    const src = await photo.getAttribute("src");
    const vu = await page.request.get(`${BASE}${src}`);
    assert.deepEqual([vu.status(), (vu.headers()["content-type"] ?? "").startsWith("image/")], [200, true], `la photo du bilan ne se sert pas : ${src}`);
    assert.equal(page.url(), ici, "la page a quitté Mes dossiers pour la photo");
    await page.keyboard.press("Escape");
    await photo.waitFor({ state: "detached", timeout: 10_000 });
    await page.locator('[data-atlas="bilan-range"] button', { hasText: "Retirer" }).click();
    await page.waitForFunction(() => document.querySelectorAll('[data-atlas="bilan-range"]').length === 0, null, { timeout: 30_000 });
  });

  await test("les flèches de l'année retrouvent un dossier d'une autre année", async () => {
    const { rows: [d] } = await pool.query(`SELECT fichier_cle, empreinte, taille_octets FROM dossiers_comptables WHERE entreprise_id = $1`, [entreprise]);
    await pool.query(
      `INSERT INTO dossiers_comptables (entreprise_id, du, au, fichier_cle, taille_octets, empreinte, garde_jusqu_au, arrete_par)
       SELECT $1, '2024-01-01', '2024-12-31', $2, $3, $4, '2034-12-31', utilisateur_id FROM membres_entreprise WHERE entreprise_id = $1 LIMIT 1`,
      [entreprise, d.fichier_cle, d.taille_octets, d.empreinte]
    );
    await page.goto(`${BASE}/termines/comptable/dossiers`, { waitUntil: "networkidle" });
    assert.doesNotMatch(await page.locator('[data-atlas="dossiers-ranges"]').innerText(), /2024/);
    await allerALAnnee(page, 2024);
    assert.match(await page.locator('[data-atlas="dossiers-ranges"]').innerText(), /Du 1ᵉʳ janvier 2024 au 31 décembre 2024/);
  });

  await test("trois mois avant l'effacement, la carte prévient, et « J’ai compris » la range", async () => {
    await pool.query(`UPDATE dossiers_comptables SET garde_jusqu_au = $2 WHERE entreprise_id = $1 AND au = '2024-12-31'`, [entreprise, jourDuPatron(-40)]);
    await page.goto(`${BASE}/termines/comptable/dossiers`, { waitUntil: "networkidle" });
    const echeance = page.locator('[data-atlas="echeance-dossier"]');
    assert.equal(await echeance.count(), 1);
    assert.match(await echeance.innerText(), /Du 1ᵉʳ janvier 2024 au 31 décembre 2024 et son bilan seront effacés le/);
    await echeance.locator("button", { hasText: "J’ai compris" }).click();
    assert.equal(await echeance.count(), 0);
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.locator('[data-atlas="echeance-dossier"]').count(), 0, "la carte revient après « J’ai compris »");
  });

  // Trouvé le 15 décembre 2026 : arrêté en janvier depuis décembre, un dossier
  // passait la fin d'exercice, et son FEC mêlait deux exercices. L'écran
  // propose d'arrêter à cette fin (`finProposee`), l'aperçu de ce qu'il
  // propose s'ouvre, et une date au-delà est refusée (`refusDExercice`).
  await test("un dossier en cours qui passe la fin d'exercice propose de s'arrêter à sa fin", async () => {
    await nettoyer();
    await pool.query(
      `INSERT INTO dossiers_comptables (entreprise_id, du, au, fichier_cle, taille_octets, empreinte, garde_jusqu_au, arrete_par)
       SELECT $1, '2024-01-01', '2024-11-30', 'e2e-fin-exercice', 1, repeat('0', 64), '2034-12-31', utilisateur_id FROM membres_entreprise WHERE entreprise_id = $1 LIMIT 1`,
      [entreprise]
    );
    await pool.query(`UPDATE entreprises SET mois_fin_exercice = 12 WHERE id = $1`, [entreprise]);
    try {
      await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
      await carte.locator('[data-atlas="arreter-mon-dossier"]').click();
      assert.equal(await carte.locator('[data-atlas="date-arret"]').inputValue(), "2024-12-31");
      assert.match(await carte.innerText(), /Le dossier ira du 1ᵉʳ décembre 2024 au 31 décembre 2024\./);
      await carte.locator('[data-atlas="voir-le-dossier"]').click();
      await page.waitForURL(/\/termines\/comptable\/apercu\?/, { timeout: 60_000 });
      assert.match(page.url(), /au=2024-12-31/);
      assert.doesNotMatch(await page.locator("main, body").first().innerText(), /fin de votre exercice/);

      await page.goto(`${BASE}${adresseDeLApercu({ du: null, au: "2025-01-15" })}`, { waitUntil: "networkidle" });
      assert.match(await page.locator("main, body").first().innerText(), /Un dossier ne passe pas la fin de votre exercice\. Arrêtez celui-ci au 31 décembre 2024\./);
    } finally {
      await pool.query(`UPDATE entreprises SET mois_fin_exercice = $2 WHERE id = $1`, [entreprise, mois]);
    }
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
