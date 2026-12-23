import assert from "node:assert";
import { execFileSync } from "node:child_process";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";
import { empreinteDuCode } from "../src/server/empreinte-du-code";
import { enregistrerObjet } from "../src/server/storage";
import { jourIso } from "../src/lib/jour";
import { lendemain } from "../src/lib/pour-mon-comptable";
import { allerALAnnee } from "./_choix-annee";
import { effacerLesDossiers } from "./_effacer-les-dossiers";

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
 *      et la personne passe au vert ; puis tout le dossier en un .zip rangé
 *      (`unzip` l'ouvre, comme son ordinateur) ; puis elle rejette une ligne
 *      de ce dossier depuis son espace, et le patron lit son rejet ;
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
const FOURNISSEUR = "ESSAI PIECE";
const CLE_DE_LA_LIGNE = "e2e-piece-du-dossier-en-cours";
const CLE_A_VERIFIER = "e2e-ligne-a-verifier";
const RAISON = "Ce prélèvement attend sa facture";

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
    await pool.query(`DELETE FROM mouvements_bancaires WHERE entreprise_id = $1 AND cle = ANY($2)`, [entreprise, [CLE_DE_LA_LIGNE, CLE_A_VERIFIER]]);
    await pool.query(`DELETE FROM achats_tva WHERE entreprise_id = $1 AND fournisseur = $2`, [entreprise, FOURNISSEUR]);
    await pool.query(`DELETE FROM acces_comptables WHERE entreprise_id = $1`, [entreprise]);
    await pool.query(`DELETE FROM codes_comptables WHERE email = ANY($1)`, [[EMAIL, INCONNUE]]);
    await pool.query(`DELETE FROM sessions_comptables WHERE email = $1`, [EMAIL]);
    // Tous les dossiers du compte de démonstration, pas seulement le sien : la
    // liste de la comptable s'ouvre sur l'exercice le plus récent, et un
    // dossier laissé par une autre suite y cacherait celui de 2019.
    await effacerLesDossiers(`entreprise_id = $1`, [entreprise]);
    await pool.query(`UPDATE entreprises SET comptable_voit_en_cours = true WHERE id = $1`, [entreprise]);
  };
  await nettoyer();

  // Une ligne de banque de janvier 2019, reçue AVANT l'arrêt du dossier : elle
  // y entre, et c'est elle qu'elle vérifiera depuis son espace.
  await pool.query(
    `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, libelle, justification, relie_par, justifie_le) VALUES ($1, $2, '2019-01-15', 12.00, 'sortie', 'PRLV VERIF E2E', 'ticket_perdu', 'patron', now())`,
    [entreprise, CLE_A_VERIFIER]
  );

  // Un dossier arrêté de janvier 2019, avec son FEC : c'est ce qu'elle viendra
  // chercher.
  const pdf = await enregistrerObjet("dossiers-comptables", Buffer.from("%PDF-1.4 essai"), ".pdf");
  const fec = await enregistrerObjet("dossiers-comptables", Buffer.from("JournalCode|JournalLib\n"), ".txt");
  const { rows: d } = await pool.query(
    `INSERT INTO dossiers_comptables (entreprise_id, du, au, fichier_cle, taille_octets, empreinte, fec_cle, garde_jusqu_au)
     VALUES ($1, '2019-01-01', '2019-01-31', $2, $3, $4, $5, '2029-12-31') RETURNING id`,
    [entreprise, pdf.storageKey, pdf.tailleOctets, pdf.checksum, fec.storageKey]
  );
  const dossierId = (d[0] as { id: string }).id;

  // Un ticket photographié aujourd'hui, relié à sa ligne de banque : sa photo
  // s'ouvrira depuis le dossier en cours.
  const PHOTO = Buffer.from("photo du ticket, essai");
  const photo = await enregistrerObjet("tickets", PHOTO, ".jpg");
  const { rows: t } = await pool.query(
    `INSERT INTO achats_tva (entreprise_id, date_achat, fournisseur, tva_deductible, total_ttc, saisie, photo_cle) VALUES ($1, $2, $3, 1.00, 6.00, 'main', $4) RETURNING id`,
    [entreprise, jourIso(new Date()), FOURNISSEUR, photo.storageKey]
  );
  await pool.query(
    `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, libelle, justification, achat_id, relie_par, justifie_le) VALUES ($1, $2, $3, 6.00, 'sortie', 'CB ESSAI PIECE', 'ticket', $4, 'patron', now())`,
    [entreprise, CLE_DE_LA_LIGNE, jourIso(new Date()), (t[0] as { id: string }).id]
  );
  let adresseDeLaPiece = "";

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

    // Sa planche du 8 décembre : « Tout le mois, rangé ».
    await test("tout le dossier en un .zip, rangé comme sur sa planche ; le patron le lit au journal", async () => {
      const { rows: e } = await pool.query(`SELECT nom FROM entreprises WHERE id = $1`, [entreprise]);
      const dossier = c.locator('[data-atlas="dossier"]', { hasText: "Du 1ᵉʳ janvier 2019 au 31 janvier 2019" });
      const [telechargement] = await Promise.all([c.waitForEvent("download", { timeout: 30_000 }), dossier.locator('[data-atlas="telecharger-zip"]').click()]);
      assert.equal(telechargement.suggestedFilename(), `${(e[0] as { nom: string }).nom}, janvier 2019.zip`);
      const fichier = await telechargement.path();
      const noms = execFileSync("unzip", ["-Z1", fichier]).toString().trim().split("\n");
      assert.equal(noms.length, 2, noms.join(", "));
      assert.equal(noms[0], "Banque/Dossier justifié du 2019-01-01 au 2019-01-31.pdf");
      assert.match(noms[1]!, /^Pour votre logiciel\/\d{9}_import_FEC_2019-01\.txt$/);
      // Les octets rangés, pas une copie refaite.
      assert.equal(execFileSync("unzip", ["-p", fichier, noms[0]!]).toString(), "%PDF-1.4 essai");
      assert.equal(execFileSync("unzip", ["-p", fichier, noms[1]!]).toString(), "JournalCode|JournalLib\n");

      await p.reload({ waitUntil: "networkidle" });
      assert.ok((await p.locator('[data-atlas="journal"]').innerText()).includes(telechargement.suggestedFilename()));
    });

    // Sa réponse du 15 décembre 2026 : « il faut que la comptable puisse rejeter une ligne ».
    await test("depuis son espace, elle rejette une ligne du dossier arrêté et renvoie ; le patron lit son rejet", async () => {
      await c.goto(`${BASE}/comptable/clients/${accesId}`, { waitUntil: "networkidle" });
      const dossier = c.locator('[data-atlas="dossier"]', { hasText: "Du 1ᵉʳ janvier 2019 au 31 janvier 2019" });
      await dossier.locator('[data-atlas="verifier-ligne-a-ligne"]').click();
      await c.waitForURL(`${BASE}/comptable/clients/${accesId}/${dossierId}/verifier`, { timeout: 15_000 });
      assert.match(await c.locator('[data-atlas="avancement"]').innerText(), /0 sur 1/);
      // Fermer la ramène à son client, à la place du dossier, dans SON exercice (`adresseDuDossierArrete`).
      assert.equal(await c.locator('[data-atlas="fermer-apercu"]').getAttribute("href"), `/comptable/clients/${accesId}?exercice=2019#dossier-${dossierId}`);

      await c.locator('[data-atlas="ligne-du-comptable"]', { hasText: "PRLV VERIF E2E" }).locator('[data-atlas="ouvrir-justificatif"]').click();
      await c.click('[data-atlas="rejeter"]');
      await c.fill('[data-atlas="raison-du-rejet"]', RAISON);
      await c.click('[data-atlas="confirmer-rejet"]');
      assert.match(await c.locator('[data-atlas="accord"]').innerText(), new RegExp(`Rejetée : ${RAISON}`));
      await c.locator('[data-atlas="panneau-justificatif"] button', { hasText: "Fermer" }).click();

      // Le rejet est en base, sous ce dossier : c'est ce que le patron lit.
      await c.reload({ waitUntil: "networkidle" });
      assert.match(await c.locator('[data-atlas="ligne-du-comptable"]', { hasText: "PRLV VERIF E2E" }).innerText(), new RegExp(`Rejetée : ${RAISON}`));
      await c.click('[data-atlas="renvoyer-a-corriger"]');
      // Son adresse est celle de sa session : rien ne la redemande.
      assert.equal(await c.locator('[data-atlas="renvoi-comptable"] input[type="email"]').count(), 0);
      await c.click('[data-atlas="renvoyer-a-l-artisan"]');
      await c.locator('[data-atlas="renvoi-envoye"]').waitFor({ timeout: 15_000 });
      assert.match(await c.locator('[data-atlas="renvoi-envoye"]').innerText(), new RegExp(`à ${EMAIL.replace(/\./g, "\\.")}`));
      const { rows: retours } = await pool.query(`SELECT email, rejetees FROM retours_comptable WHERE dossier_id = $1`, [dossierId]);
      assert.deepEqual(retours, [{ email: EMAIL, rejetees: 1 }]);

      // Un autre onglet du patron : le sien reste sur « Votre comptable », où la suite continue.
      const mesDossiers = await patron.newPage();
      await mesDossiers.goto(`${BASE}/termines/comptable/dossiers`, { waitUntil: "networkidle" });
      await allerALAnnee(mesDossiers, 2019);
      assert.match(await mesDossiers.locator('[data-atlas="verification-du-comptable"]').innerText(), /Vérifié par votre comptable : 1 sur 1/);
      const carte = mesDossiers.locator('[data-atlas="rejets-du-comptable"] [data-atlas="ligne-a-regarder"]');
      assert.equal(await carte.count(), 1, "son rejet ne paraît pas chez le patron");
      assert.match(await carte.innerText(), new RegExp(`Rejetée par votre comptable[\\s\\S]*« ${RAISON} »`));
      await mesDossiers.close();
    });

    // Sa réponse du 16 décembre 2026 : « il faut qu'elle puisse signer l'attestation depuis son espace ».
    await test("depuis son espace, elle signe l'attestation ; le PDF s'ouvre à elle, et le patron la lit", async () => {
      await c.goto(`${BASE}/comptable/clients/${accesId}/${dossierId}/verifier`, { waitUntil: "networkidle" });
      await c.click('[data-atlas="terminer-et-signer"]');
      // Son rejet : Cause propose « avec réserves ».
      assert.equal(await c.locator('[data-atlas="conclusion-reserves"]').getAttribute("aria-checked"), "true");
      await c.click('[data-atlas="continuer"]');
      // Son adresse est celle de sa session, déjà tapée.
      assert.equal(await c.getByLabel("E-mail", { exact: true }).inputValue(), EMAIL);
      await c.getByLabel("Nom et prénom", { exact: true }).fill("Claire Bernard");
      await c.getByLabel("Dénomination sociale", { exact: true }).fill("Cabinet Bernard & Associés");
      await c.click('[data-atlas="continuer"]');
      assert.match(await c.locator('[data-atlas="apercu-attestation"]').innerText(), /J’atteste avoir contrôlé la ligne de ce dossier/);
      const zone = c.locator('[data-atlas="zone-de-signature"]');
      await zone.scrollIntoViewIfNeeded();
      const b = await zone.boundingBox();
      assert.ok(b && b.width > 100 && b.height > 60, "la zone de signature ne se mesure pas");
      await c.mouse.move(b.x + 30, b.y + b.height * 0.6);
      await c.mouse.down();
      for (let i = 0; i < 30; i++) await c.mouse.move(b.x + 30 + i * 6, b.y + b.height * 0.6 + Math.sin(i / 3) * 18);
      await c.mouse.up();
      await c.click('[data-atlas="signer-et-envoyer"]');
      await c.locator('[data-atlas="attestation-envoyee"]').waitFor({ timeout: 30_000 });
      assert.match(await c.locator('[data-atlas="destinataires"]').innerText(), new RegExp(EMAIL.replace(/\./g, "\\.")));

      await c.reload({ waitUntil: "networkidle" });
      assert.match(await c.locator('[data-atlas="attestation-signee"]').innerText(), /Conforme avec réserves[\s\S]*Signée le/);
      const r = await c.request.get(`${BASE}/comptable/clients/${accesId}/${dossierId}/attestation`);
      assert.equal(r.status(), 200);
      assert.equal(r.headers()["content-type"], "application/pdf");
      assert.equal((await r.body()).subarray(0, 5).toString("latin1"), "%PDF-");
      // Le dossier d'un autre client, par son accès : rien.
      assert.equal((await c.request.get(`${BASE}/comptable/clients/${accesId}/00000000-0000-4000-8000-000000000000/attestation`)).status(), 404);

      const mesDossiers = await patron.newPage();
      await mesDossiers.goto(`${BASE}/termines/comptable/dossiers`, { waitUntil: "networkidle" });
      await allerALAnnee(mesDossiers, 2019);
      assert.match(await mesDossiers.locator('[data-atlas="attestation-du-comptable"]').innerText(), /Conforme avec réserves, signée le/);
      await mesDossiers.close();
    });

    // Sa planche du 8 décembre 2026 : le client, l'exercice, puis ses dossiers.
    await test("ses dossiers se rangent par exercice : le plus récent d'abord, l'autre d'un appui", async () => {
      const { rows: r } = await pool.query(
        `INSERT INTO dossiers_comptables (entreprise_id, du, au, fichier_cle, taille_octets, empreinte, garde_jusqu_au)
         VALUES ($1, '2020-03-01', '2020-03-31', $2, $3, $4, '2030-12-31') RETURNING id`,
        [entreprise, pdf.storageKey, pdf.tailleOctets, pdf.checksum]
      );
      try {
        await c.goto(`${BASE}/comptable/clients/${accesId}`, { waitUntil: "networkidle" });
        assert.match(await c.locator("main, body").first().innerText(), /xercice clos le 31 décembre\./);
        const choix = c.locator('[data-atlas="exercices"]');
        assert.equal((await choix.innerText()).replace(/\s+/g, " ").trim(), "2020 2019");
        assert.equal(await c.locator('[data-atlas="exercice-2020"]').getAttribute("aria-current"), "page");
        const liste = async () => (await c.locator('[data-atlas="dossier"]').allInnerTexts()).map((t) => t.split("\n")[0]!.trim());
        assert.deepEqual(await liste(), ["Du 1ᵉʳ mars 2020 au 31 mars 2020"]);
        assert.equal(await c.locator('[data-atlas="en-cours"]').count(), 1, "le dossier en cours vit dans l'exercice où il commence");

        await c.click('[data-atlas="exercice-2019"]');
        await c.waitForURL(`${BASE}/comptable/clients/${accesId}?exercice=2019`);
        assert.deepEqual(await liste(), ["Du 1ᵉʳ janvier 2019 au 31 janvier 2019"]);
        assert.equal(await c.locator('[data-atlas="en-cours"]').count(), 0);
        assert.equal(await c.locator('[data-atlas="exercice-2019"]').getAttribute("aria-current"), "page");
      } finally {
        await effacerLesDossiers(`id = $1`, [(r[0] as { id: string }).id]);
      }
    });

    await test("« Nouveau depuis votre passage » : sa liste et la page du client disent le même compte, et le dossier arrêté depuis s'ouvre à sa place", async () => {
      // Sa séance d'avant a fini il y a trois heures : janvier 2019 et le
      // ticket du jour sont arrivés depuis.
      await pool.query(`UPDATE acces_comptables SET dernier_passage = now() - interval '3 hours', passage_precedent = NULL WHERE id = $1`, [accesId]);
      // Depuis, le patron a justifié à nouveau la ligne qu'elle a rejetée. Son
      // geste à lui n'est pas ce qu'on éprouve ici : seule la date de la
      // justification décide qu'elle est « corrigée ».
      await pool.query(`UPDATE mouvements_bancaires SET justifie_le = now() WHERE entreprise_id = $1 AND cle = $2`, [entreprise, CLE_A_VERIFIER]);
      try {
        await c.goto(`${BASE}/comptable/clients`, { waitUntil: "networkidle" });
        const ligne = await c.locator('[data-atlas="clients"]').innerText();
        const annonce = /(\d+) nouveautés? depuis votre passage\./.exec(ligne);
        assert.ok(annonce, `sa liste ne dit rien de nouveau : ${ligne}`);
        assert.doesNotMatch(ligne, /le dernier jusqu’au/, "la ligne change de texte, pas de place");

        await c.goto(`${BASE}/comptable/clients/${accesId}`, { waitUntil: "networkidle" });
        const rangs = c.locator('[data-atlas="nouveau"] > li');
        assert.equal(await rangs.count(), Number(annonce[1]), "sa liste et la page du client ne disent pas le même compte");
        const arrete = c.locator('[data-atlas="nouveau-arrete"]');
        assert.match((await arrete.innerText()).replace(/\s+/g, " "), /^Du 1ᵉʳ janvier 2019 au 31 janvier 2019 Arrêté le \d+/);
        assert.match((await c.locator('[data-atlas="nouveau-en-cours"]').innerText()).replace(/\s+/g, " "), /^En cours \d+ pièces? ajoutées?/, "le ticket relié aujourd'hui");
        // Sa réponse du 16 décembre 2026 : « Afficher une ligne corrigée depuis votre rejet. »
        const corrigee = c.locator('[data-atlas="nouveau-corrigees"]');
        assert.equal((await corrigee.innerText()).replace(/\s+/g, " ").trim(), "Du 1ᵉʳ janvier 2019 au 31 janvier 2019 1 ligne corrigée depuis votre rejet.");
        assert.equal(await corrigee.getAttribute("href"), `/comptable/clients/${accesId}/${dossierId}/verifier`);
        // Elle revient : la même séance, « Nouveau » est toujours là.
        await c.reload({ waitUntil: "networkidle" });
        assert.equal(await rangs.count(), Number(annonce[1]));
        await arrete.click();
        await c.waitForURL(`${BASE}/comptable/clients/${accesId}?exercice=2019#dossier-${dossierId}`);
        assert.ok(await c.locator(`#dossier-${dossierId}`).isVisible(), "la carte du dossier n'est pas à l'écran");
        // La ligne corrigée mène à sa vérification, où elle se revoit.
        await c.goto(`${BASE}/comptable/clients/${accesId}`, { waitUntil: "networkidle" });
        await corrigee.click();
        await c.waitForURL(`${BASE}/comptable/clients/${accesId}/${dossierId}/verifier`);
        assert.match(await c.locator('[data-atlas="lignes-corrigees"]').innerText(), /1 ligne corrigée, à revoir/);
      } finally {
        // Une séance qui commence : les suites d'après lisent la page sans « Nouveau ».
        await pool.query(`UPDATE acces_comptables SET dernier_passage = now(), passage_precedent = NULL WHERE id = $1`, [accesId]);
      }
    });

    await test("« En cours » ouvre le dossier en cours : peut encore changer, ses trois rangées, toutes ses lignes de banque", async () => {
      await c.goto(`${BASE}/comptable/clients/${accesId}`, { waitUntil: "networkidle" });
      await c.click('[data-atlas="en-cours"]');
      await c.waitForURL(`${BASE}/comptable/clients/${accesId}/en-cours`);
      assert.equal((await c.locator('[data-atlas="peut-encore-changer"]').innerText()).trim(), "Peut encore changer");
      const rangees = await c.locator('[data-atlas="rangees"]').innerText();
      for (const nom of ["Ventes", "Achats et frais", "Banque"]) assert.ok(rangees.includes(nom), `la rangée « ${nom} » manque`);
      assert.equal(await c.locator('[data-atlas="telecharger-pdf"]').count(), 0, "un dossier en cours ne se télécharge pas");

      // Ce que la base porte depuis le lendemain du dernier arrêt, compté à part.
      const { rows: fin } = await pool.query(`SELECT max(au)::text AS au FROM dossiers_comptables WHERE entreprise_id = $1`, [entreprise]);
      const du = fin[0].au ? lendemain(fin[0].au as string) : `${jourIso(new Date()).slice(0, 4)}-01-01`;
      const { rows: n } = await pool.query(`SELECT count(*)::int AS n FROM mouvements_bancaires WHERE entreprise_id = $1 AND jour BETWEEN $2 AND $3`, [entreprise, du, jourIso(new Date())]);
      await c.click('[data-atlas="ouvrir-banque"]');
      await c.waitForURL(`${BASE}/comptable/clients/${accesId}/en-cours?rangee=banque`);
      await c.locator('[data-atlas="rangee-banque"]').waitFor();
      assert.equal(await c.locator('[data-atlas="rang"]').count(), (n[0] as { n: number }).n, "la rangée Banque ne montre pas toutes les lignes du dossier en cours");
    });

    await test("un rang qui a sa pièce l'ouvre à côté ; une pièce d'ailleurs ne s'ouvre pas", async () => {
      await c.goto(`${BASE}/comptable/clients/${accesId}/en-cours?rangee=achats`, { waitUntil: "networkidle" });
      const lien = c.locator('[data-atlas="ouvrir-piece"]', { hasText: `Ticket ${FOURNISSEUR}` });
      assert.equal(await lien.count(), 1, "le ticket photographié ne s'ouvre pas depuis Achats et frais");
      adresseDeLaPiece = (await lien.getAttribute("href"))!;
      const [onglet] = await Promise.all([cabinet.waitForEvent("page"), lien.click()]);
      await onglet.waitForLoadState();
      assert.equal(onglet.url(), `${BASE}${adresseDeLaPiece}`);
      await onglet.close();
      const r = await c.request.get(`${BASE}${adresseDeLaPiece}`);
      assert.equal(r.status(), 200);
      assert.equal(r.headers()["content-type"], "image/jpeg");
      assert.ok(Buffer.from(await r.body()).equals(PHOTO), "la route ne rend pas la photo du ticket");
      // Sans pièce, une ligne ne promet rien : elle n'est pas un lien.
      await c.goto(`${BASE}/comptable/clients/${accesId}/en-cours?rangee=banque`, { waitUntil: "networkidle" });
      const rangs = await c.locator('[data-atlas="rang"]').count();
      const sansPiece = await c.locator('[data-atlas="rang"]', { hasText: "sans pièce" }).count();
      assert.ok(await c.locator('[data-atlas="rang"] [data-atlas="ouvrir-piece"]').count() <= rangs - sansPiece);
      assert.equal(await c.locator('[data-atlas="rang"]', { hasText: "sans pièce" }).locator('[data-atlas="ouvrir-piece"]').count(), 0);
      // Un rang inventé, ou le patron sans la session de la comptable : rien.
      assert.equal((await c.request.get(`${BASE}/comptable/clients/${accesId}/en-cours/piece/facture-0000-0000`)).status(), 404);
      assert.equal((await p.request.get(`${BASE}${adresseDeLaPiece}`)).status(), 404);
    });

    await test("chercher sur l'exercice : un nom, un montant, rien ; effacer rend les dossiers", async () => {
      await c.goto(`${BASE}/comptable/clients/${accesId}`, { waitUntil: "networkidle" });
      const champ = c.locator('[data-atlas="chercher-piece"]');
      const titre = c.locator('[data-atlas="pieces-trouvees-titre"]');
      const trouvee = c.locator('[data-atlas="pieces-trouvees"] [data-atlas="rang"]', { hasText: "CB ESSAI PIECE" });
      await champ.fill("essai piece");
      await trouvee.waitFor();
      assert.equal((await titre.innerText()).trim().toLowerCase(), "1 pièce trouvée");
      // Ce qu'elle trouve prend la place du dossier en cours et des dossiers arrêtés.
      assert.equal(await c.locator('[data-atlas="en-cours"]').count(), 0);
      // Le rang trouvé ouvre la même pièce que l'écran du dossier en cours.
      assert.equal(await trouvee.locator('[data-atlas="ouvrir-piece"]').getAttribute("href"), adresseDeLaPiece);
      // Par son montant, tel qu'elle le lit sur le relevé.
      await champ.fill("6,00");
      await trouvee.waitFor();
      await champ.fill("zzzz");
      await titre.filter({ hasText: /rien sur cet exercice/i }).waitFor();
      assert.equal(await c.locator('[data-atlas="pieces-trouvees"] [data-atlas="rang"]').count(), 0);
      await c.click('[data-atlas="effacer-recherche"]');
      await c.locator('[data-atlas="en-cours"]').waitFor();
      assert.equal(await c.locator('[data-atlas="pieces-trouvees"]').count(), 0);
      // La ligne d'aujourd'hui ne s'ouvre pas par le dossier de 2019 : chaque pièce par le sien.
      assert.equal((await c.request.get(`${BASE}${adresseDeLaPiece.replace("/en-cours/", `/${dossierId}/`)}`)).status(), 404);
    });

    await test("« Les dossiers arrêtés seulement » : la ligne « En cours » disparaît, et son adresse le dit", async () => {
      await p.click('[data-atlas="voit-les-arretes"]');
      await p.locator('[data-atlas="note-acces"]').waitFor();
      assert.equal((await p.locator('[data-atlas="note-acces"]').innerText()).trim(), "Votre comptable ne voit plus que vos dossiers arrêtés.");
      // L'interrupteur suit le réglage relu avec la réponse de l'action
      // (`declarerLEcriture`) : on attend son état, comme dans l'autre sens.
      await p.waitForFunction(() => document.querySelector('[data-atlas="voit-les-arretes"]')?.getAttribute("aria-pressed") === "true");

      await c.goto(`${BASE}/comptable/clients/${accesId}`, { waitUntil: "networkidle" });
      assert.equal(await c.locator('[data-atlas="en-cours"]').count(), 0);
      assert.equal(await c.locator('[data-atlas="dossier"]', { hasText: "Du 1ᵉʳ janvier 2019 au 31 janvier 2019" }).count(), 1, "les dossiers arrêtés restent");
      await c.goto(`${BASE}/comptable/clients/${accesId}/en-cours`, { waitUntil: "networkidle" });
      assert.equal((await c.locator('[data-atlas="en-cours-cache"]').innerText()).trim(), "Votre client montre ses dossiers une fois arrêtés.");
      assert.equal((await c.request.get(`${BASE}${adresseDeLaPiece}`)).status(), 404, "la pièce s'ouvre encore quand il ne montre que ses dossiers arrêtés");

      await p.click('[data-atlas="voit-au-fil-des-jours"]');
      await p.waitForFunction(() => document.querySelector('[data-atlas="voit-au-fil-des-jours"]')?.getAttribute("aria-pressed") === "true");
      await c.goto(`${BASE}/comptable/clients/${accesId}`, { waitUntil: "networkidle" });
      assert.equal(await c.locator('[data-atlas="en-cours"]').count(), 1);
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
      assert.equal((await c.request.get(`${BASE}/comptable/clients/${accesId}/${dossierId}/zip`)).status(), 404, "le .zip s'ouvre encore après le retrait");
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
