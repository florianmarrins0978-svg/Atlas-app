import assert from "node:assert/strict";
import { fichierDemandeALaVisionneuse } from "../src/lib/visionneuse-pdf";
import { PDFDocument, StandardFonts } from "pdf-lib";
import type { Page } from "playwright";
import { ECRAN_DU_PATRON, lancerNavigateur } from "./e2e-browser";
import { allerALAnnee } from "./_choix-annee";
import { photoDeTicket } from "./_photo-de-ticket";
import { ADRESSE } from "./_adresse";
import { pool } from "../src/server/db/client";
import { jourIso } from "../src/lib/jour";
import { periodeCourante } from "../src/server/periode-tva";
import { creerAchatTva, dossierDesTickets } from "../src/server/repositories/achats-tva";
import { arreterLeDossier } from "../src/server/dossier-comptable";
import { listerDossiers } from "../src/server/repositories/dossiers-comptables";
import { creerLienComptable, dossierParJeton, poserVerdictParJeton } from "../src/server/repositories/verification-comptable";
import { ajouterDevisRecu, creerSociete, poserTotauxDuDevisRecu } from "../src/server/repositories/fournisseurs-partenaires";
import { enregistrerObjet } from "../src/server/storage";
import { effacerLesDossiers } from "./_effacer-les-dossiers";

/**
 * SANS BANQUE, LA SUITE : ses choix du 21 décembre 2026 sur la planche
 * `appli/soignee/sans-banque-suite.html`, joués par SES gestes
 * (`CLAUDE.md` §5 quater) :
 *
 *   1. « Payé par » sous un ticket de Ma TVA qui ne le dit pas : un appui, et
 *      la question part ; le relevé dit le moyen (choix A) ;
 *   2. un ticket « Autre » entré seul se range d'un appui sur le relevé, et
 *      « Reprendre celle que dit la pièce » le rend au 471 ;
 *   3. rejeté par sa comptable dans un dossier arrêté, il se reprend en photo
 *      ou se corrige depuis Mes dossiers, et lui revient « corrigé » (choix B) ;
 *   4. la facture d'un fournisseur, aux deux totaux lus, est dans Ma TVA et au
 *      relevé comme une facture, son fichier s'ouvre, et « Payé par » s'y dit
 *      (choix B).
 *
 * Et ses choix du 22 décembre 2026 (planche
 * `appli/soignee/sans-banque-quatre-choix.html`) :
 *
 *   5. « En double ? » sous la facture, face à l'achat pris en photo du même
 *      montant : ses deux réponses attendent « Payé par » (sa demande), puis
 *      « La même » retire la photo (choix B) ;
 *   6. une facture aux totaux illisibles dit « Totaux non lus » sur la fiche
 *      du fournisseur, et « Taper les totaux » la fait entrer à Ma TVA.
 *
 * Et sa plainte du même jour :
 *
 *   7. un ticket ne s'ajoute pas sans « Payé par » ; ajouté deux fois, il pose
 *      « En double ? » dans Ma TVA et sous « À justifier » de son dossier, où
 *      se règle aussi un ticket d'avant, resté sans son paiement.
 *
 * Le dépôt de la facture et sa lecture par l'IA ne se jouent pas ici : la
 * batterie coupe les clés (`SANS_CLES_IA`), et sans lecture aucun total, donc
 * aucun achat. Cette porte-là est éprouvée par `test-sans-banque-la-suite-db.ts`,
 * qui passe par `deposerDevisRecuAction` avec une lecture scriptée ; ici, la
 * facture est posée par la même fonction que le dépôt appelle
 * (`poserTotauxDuDevisRecu`), et l'on regarde ce qu'il voit.
 */

const BASE = ADRESSE;
const MARQUE = "E2E-SB";
const QUINCAILLERIE = `${MARQUE} Quincaillerie`;
const DROGUERIE = `${MARQUE} Droguerie`;
const LOUEUR = `${MARQUE} Loueur`;
const FERRONNERIE = `${MARQUE} Ferronnerie`;
const PEPINIERE = `${MARQUE} Pépinière`;
// Le même plein, dont le nom se lit deux fois autrement ; et un ticket muet.
const STATION = `${MARQUE} TotalEnergies`;
const STATION_RELUE = `${MARQUE} Total Access`;
const PEAGE = `${MARQUE} Péage`;

let reussis = 0;
let echecs = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    reussis++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    echecs++;
  }
}

async function seConnecter(page: Page) {
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
}

async function unPdf(texte: string): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.addPage([400, 500]).drawText(texte, { x: 40, y: 440, size: 16, font: await doc.embedFont(StandardFonts.Helvetica) });
  return Buffer.from(await doc.save());
}

async function main() {
  const { rows } = await pool.query(
    `SELECT m.entreprise_id AS entreprise, m.utilisateur_id AS utilisateur, e.periodicite_tva AS periodicite
       FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id JOIN entreprises e ON e.id = m.entreprise_id
      WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  assert.ok(rows[0], "le compte de démonstration est absent : la base n'est pas amorcée");
  const { entreprise, utilisateur, periodicite } = rows[0] as { entreprise: string; utilisateur: string; periodicite: string | null };
  const { rows: base } = await pool.query(`SELECT current_database() AS nom`);
  assert.match(base[0].nom, /^atlas_test/, "cette suite arrête et efface un dossier : elle refuse une autre base qu'une base d'essai");
  const ctx = { utilisateurId: utilisateur, entrepriseId: entreprise };

  // Le dossier part avec ses verdicts et ses liens (clés étrangères en
  // cascade) ; un achat effacé emporte le verdict posé sur lui.
  const nettoyer = async () => {
    await effacerLesDossiers(`entreprise_id = $1 AND du = '2025-06-01'`, [entreprise]);
    await pool.query(`DELETE FROM achats_tva WHERE entreprise_id = $1 AND fournisseur LIKE $2`, [entreprise, `${MARQUE}%`]);
    await pool.query(`DELETE FROM devis_recus WHERE entreprise_id = $1 AND societe_id IN (SELECT id FROM societes_achat WHERE entreprise_id = $1 AND nom LIKE $2)`, [entreprise, `${MARQUE}%`]);
    await pool.query(`DELETE FROM societes_achat WHERE entreprise_id = $1 AND nom LIKE $2`, [entreprise, `${MARQUE}%`]);
  };
  await nettoyer();
  // Ma TVA s'ouvre au mois : d'autres suites changent ce réglage, on ne suppose pas son état.
  await pool.query(`UPDATE entreprises SET periodicite_tva = 'mensuelle' WHERE id = $1`, [entreprise]);

  const achat = async (a: { jour: string; fournisseur: string; ttc: number; tva: number; moyen?: "carte" }) =>
    (await creerAchatTva(ctx, { dateAchat: a.jour, fournisseur: a.fournisseur, totalTtc: a.ttc, tauxTva: 20, tvaTicket: a.tva, nature: a.fournisseur === QUINCAILLERIE ? "materiel" : "autre", moyenPaiement: a.moyen ?? null, saisie: "main" })).id;
  const colonne = async (id: string, nom: string) => (await pool.query(`SELECT ${nom} AS v FROM achats_tva WHERE id = $1`, [id])).rows[0]?.v ?? null;

  // Mai 2025 : deux tickets entrés seuls, sans banque.
  const quincaillerie = await achat({ jour: "2025-05-07", fournisseur: QUINCAILLERIE, ttc: 143.2, tva: 23.87 });
  const droguerie = await achat({ jour: "2025-05-12", fournisseur: DROGUERIE, ttc: 38.9, tva: 6.48, moyen: "carte" });

  // Juin 2025 : deux tickets, un dossier arrêté, et sa comptable qui les rejette.
  const loueur = await achat({ jour: "2025-06-10", fournisseur: LOUEUR, ttc: 60, tva: 10, moyen: "carte" });
  const ferronnerie = await achat({ jour: "2025-06-18", fournisseur: FERRONNERIE, ttc: 48, tva: 8, moyen: "carte" });
  const arret = await arreterLeDossier(ctx, { du: "2025-06-01", au: "2025-06-30", maintenant: new Date() });
  assert.ok(arret.ok, `juin 2025 ne s'arrête pas : ${!arret.ok ? arret.raison : ""}`);
  const juin = (await listerDossiers(ctx)).find((d) => d.du === "2025-06-01");
  assert.ok(juin, "le dossier de juin 2025 n'est pas rangé");
  const lien = await creerLienComptable(ctx, juin.id, new Date());
  assert.ok(lien.ok, "le lien de la comptable ne se crée pas");
  const jeton = (lien as { jeton: string }).jeton;
  assert.ok((await poserVerdictParJeton(jeton, loueur, "rejete", "Quel chantier ?")).ok);
  assert.ok((await poserVerdictParJeton(jeton, ferronnerie, "rejete", "Le montant est faux.")).ok);
  const etatChezElle = async (id: string) => (await dossierParJeton(jeton))?.lignes.find((l) => l.id === id)?.verification.etat;

  // Ce mois-ci : la facture d'un fournisseur, ses deux totaux lus, posée
  // comme le dépôt la pose (`deposerDevisRecuAction`).
  const pepiniere = await creerSociete(ctx, "fournisseur", PEPINIERE);
  const octets = await unPdf("Facture Pepiniere");
  const fichier = await enregistrerObjet(`entreprises/${entreprise}/devis-recus`, octets, ".pdf", "application/pdf");
  const facture = await ajouterDevisRecu(ctx, pepiniere.id, { nom: "Arbustes", fichierCle: fichier.storageKey, fichierNom: "facture.pdf", nature: "pdf", genre: "facture" });
  const copie = await enregistrerObjet(dossierDesTickets(entreprise), octets, ".pdf", "application/pdf");
  await poserTotauxDuDevisRecu(ctx, facture.id, { totalHt: "1028.80", totalTtc: "1234.56" }, copie.storageKey);
  const { rows: entree } = await pool.query(`SELECT id FROM achats_tva WHERE facture_recue_id = $1 AND deleted_at IS NULL`, [facture.id]);
  assert.equal(entree.length, 1, "la facture n'est pas entrée aux achats : la suite ne mesurerait rien");
  const achatDeLaFacture = entree[0].id as string;
  const courante = periodeCourante("mensuelle");
  // La même facture, prise en photo au premier jour du mois et écrite à la main.
  const enPhoto = await achat({ jour: courante.debut, fournisseur: PEPINIERE, ttc: 1234.56, tva: 205.76, moyen: "carte" });
  // Un ticket enregistré avant que « Payé par » soit obligatoire.
  const peage = await achat({ jour: jourIso(new Date()), fournisseur: PEAGE, ttc: 7.3, tva: 1.22 });
  // Une seconde facture, que la lecture n'a pas su lire : ses totaux sont vides.
  const illisible = await ajouterDevisRecu(ctx, pepiniere.id, { nom: "Terreau", fichierCle: fichier.storageKey, fichierNom: "terreau.pdf", nature: "pdf", genre: "facture" });

  const navigateur = await lancerNavigateur();
  const page = await (await navigateur.newContext({ ...ECRAN_DU_PATRON })).newPage();
  try {
    await seConnecter(page);

    // ─── 1. « Payé par » sous un ticket qui ne le dit pas ────────────────────
    await test("Ma TVA demande « Payé par » sous le ticket qui ne le dit pas, et seulement sous lui", async () => {
      await page.goto(`${BASE}/termines/tva?annee=2025&t=5`, { waitUntil: "networkidle" });
      const carte = page.locator("li", { hasText: QUINCAILLERIE });
      await carte.locator('[data-atlas="paye-par-du-ticket"]').waitFor({ timeout: 20_000 });
      assert.equal(await page.locator("li", { hasText: DROGUERIE }).locator('[data-atlas="paye-par-du-ticket"]').count(), 0, "un ticket payé par carte se voit redemander son paiement");
    });

    await test("un appui sur « Carte » le dit : la question part, et la base porte la carte", async () => {
      const carte = page.locator("li", { hasText: QUINCAILLERIE });
      await carte.locator('[data-atlas="paye-par-du-ticket"] [data-moyen="carte"]').click();
      await carte.locator('[data-atlas="paye-par-du-ticket"]').waitFor({ state: "detached", timeout: 20_000 });
      assert.equal(await colonne(quincaillerie, "moyen_paiement"), "carte");
    });

    // ─── 2. Un ticket « Autre » se range sur le relevé ───────────────────────
    const ligneDe = (nom: string) => page.locator('[data-atlas="ligne-du-releve"], [data-atlas="ligne-avec-ticket"]').filter({ hasText: nom });

    await test("le relevé dit le paiement du ticket, et range au 471 le ticket « Autre »", async () => {
      await page.goto(`${BASE}/termines/comptable/2025-05`, { waitUntil: "networkidle" });
      await ligneDe(QUINCAILLERIE).waitFor({ timeout: 20_000 });
      assert.match(await ligneDe(QUINCAILLERIE).innerText(), /Payé par carte/);
      assert.match(await ligneDe(DROGUERIE).locator('[data-atlas="categorie-de-la-ligne"]').innerText(), /^À classer, 471$/);
    });

    await test("un appui sur la ligne ouvre ses catégories, un second la range", async () => {
      await ligneDe(DROGUERIE).click();
      const feuille = page.locator('[data-atlas="feuille-categories"]');
      await feuille.waitFor({ timeout: 10_000 });
      await feuille.locator('[data-atlas="categorie-outillage"]').click();
      await feuille.waitFor({ state: "detached", timeout: 20_000 });
      await page.waitForFunction(
        (nom) => [...document.querySelectorAll('[data-atlas="ligne-du-releve"]')].some((l) => l.textContent?.includes(nom) && l.textContent.includes("Petit outillage")),
        DROGUERIE,
        { timeout: 20_000 }
      );
      assert.equal(await colonne(droguerie, "categorie_comptable"), "outillage");
    });

    await test("« Reprendre celle que dit la pièce » le rend au 471", async () => {
      await ligneDe(DROGUERIE).click();
      const feuille = page.locator('[data-atlas="feuille-categories"]');
      await feuille.locator('[data-atlas="categorie-de-la-piece"]').click();
      await feuille.waitFor({ state: "detached", timeout: 20_000 });
      await page.waitForFunction(
        (nom) => [...document.querySelectorAll('[data-atlas="ligne-du-releve"]')].some((l) => l.textContent?.includes(nom) && l.textContent.includes("À classer")),
        DROGUERIE,
        { timeout: 20_000 }
      );
      assert.equal(await colonne(droguerie, "categorie_comptable"), null);
    });

    // ─── 3. Le ticket rejeté se reprend ou se corrige ────────────────────────
    const carteRejetee = (nom: string) => page.locator('[data-atlas="rejets-du-comptable"] [data-atlas="ligne-a-regarder"]').filter({ hasText: nom });

    await test("Mes dossiers montre chaque ticket rejeté avec la raison, la photo et la correction", async () => {
      await page.goto(`${BASE}/termines/comptable/dossiers`, { waitUntil: "networkidle" });
      await allerALAnnee(page, 2025);
      await carteRejetee(LOUEUR).waitFor({ timeout: 20_000 });
      assert.match(await carteRejetee(LOUEUR).innerText(), /Quel chantier \?/);
      assert.match(await carteRejetee(LOUEUR).locator('[data-atlas="photo-du-ticket-rejete"]').innerText(), /^Prendre le ticket en photo$/);
      assert.match(await carteRejetee(FERRONNERIE).locator('[data-atlas="corriger-le-ticket"]').innerText(), /^Corriger le ticket$/);
    });

    await test("« Prendre le ticket en photo » : la photo rejoint le ticket, et il lui revient corrigé", async () => {
      // Par la même prise que Ma TVA (`PriseDuTicket.tsx`) : le choix, puis le
      // ticket gardé montré avant de partir.
      await carteRejetee(LOUEUR).locator('[data-atlas="photo-du-ticket-rejete"]').click();
      await page.locator('[data-atlas="feuille-choix-du-scan"]').waitFor();
      const [choix] = await Promise.all([page.waitForEvent("filechooser", { timeout: 10_000 }), page.click('[data-atlas="photo-ou-fichier"]')]);
      await choix.setFiles({ name: "ticket.jpg", mimeType: "image/jpeg", buffer: await photoDeTicket() });
      await page.locator('[data-atlas="feuille-ticket-garde"]').waitFor({ timeout: 60_000 });
      assert.match(await page.locator('[data-atlas="feuille-ticket-garde"]').innerText(), /Le ticket gardé/);
      await page.click('[data-atlas="continuer-le-ticket"]');
      await carteRejetee(LOUEUR).waitFor({ state: "detached", timeout: 60_000 });
      assert.ok(await colonne(loueur, "photo_cle"), "le ticket n'a pas sa photo");
      assert.equal(await colonne(loueur, "total_ttc"), "60.00", "la photo a changé ses chiffres");
      assert.equal(await etatChezElle(loueur), "corrigee");
    });

    await test("« Corriger le ticket » rouvre la feuille sur ce qu'il avait écrit, et l'enregistre corrigé", async () => {
      await carteRejetee(FERRONNERIE).locator('[data-atlas="corriger-le-ticket"]').click();
      await page.locator('[data-atlas="raison-du-rejet"]').waitFor({ timeout: 20_000 });
      assert.match(await page.locator('[data-atlas="raison-du-rejet"]').innerText(), /Le montant est faux\./);
      const total = page.getByLabel("Total payé");
      assert.equal(await total.inputValue(), "48,00", "la feuille ne rouvre pas le montant écrit");
      await total.fill("52,80");
      await page.getByLabel("TVA du ticket").fill("8,80");
      await page.click('[data-atlas="ajouter-aux-achats"]');
      await carteRejetee(FERRONNERIE).waitFor({ state: "detached", timeout: 30_000 });
      assert.equal(await colonne(ferronnerie, "total_ttc"), "52.80");
      assert.equal(await colonne(ferronnerie, "tva_ticket"), "8.80");
      assert.equal(await etatChezElle(ferronnerie), "corrigee");
    });

    // ─── 4. La facture d'un fournisseur ──────────────────────────────────────
    const laFacture = () => page.locator("li", { hasText: PEPINIERE }).filter({ hasText: "Facture." });
    await test("Ma TVA montre la facture du fournisseur comme une facture, avec sa TVA, et demande « Payé par »", async () => {
      await page.goto(`${BASE}/termines/tva?annee=${courante.annee}&t=${courante.numero}`, { waitUntil: "networkidle" });
      const carte = laFacture().filter({ has: page.locator('[data-atlas="paye-par-du-ticket"]') });
      await carte.waitFor({ timeout: 20_000 });
      const texte = await carte.innerText();
      assert.match(texte, /Facture\./);
      assert.match(texte, /1\s?234,56\s€ TTC/);
      assert.match(texte, /205,76\s€/);
    });

    await test("« En double ? » se pose sous elle, et ses deux réponses attendent « Payé par »", async () => {
      const question = laFacture().locator('[data-atlas="en-double"]');
      await question.waitFor({ timeout: 10_000 });
      assert.match(await question.innerText(), /En double \?[\s\S]*Le même montant que l’achat du[\s\S]*Dites d’abord comment elle a été payée\./);
      assert.ok(await question.locator('[data-atlas="la-meme"]').isDisabled(), "« La même » se touche avant « Payé par »");
      assert.ok(await question.locator('[data-atlas="une-autre"]').isDisabled(), "« Une autre » se touche avant « Payé par »");
    });

    await test("« Payé par » se dit sur elle aussi, et libère les deux réponses", async () => {
      const carte = laFacture();
      await carte.locator('[data-atlas="paye-par-du-ticket"] [data-moyen="virement"]').click();
      await carte.locator('[data-atlas="paye-par-du-ticket"]').waitFor({ state: "detached", timeout: 20_000 });
      assert.equal(await colonne(achatDeLaFacture, "moyen_paiement"), "virement");
      const question = carte.locator('[data-atlas="en-double"]');
      assert.ok(await question.locator('[data-atlas="la-meme"]').isEnabled(), "« La même » reste fermée une fois « Payé par » dit");
      assert.doesNotMatch(await question.innerText(), /Dites d’abord/);
    });

    await test("« La même » : la photo se retire, la facture reste, et la question part", async () => {
      await laFacture().locator('[data-atlas="la-meme"]').click();
      await laFacture().locator('[data-atlas="en-double"]').waitFor({ state: "detached", timeout: 20_000 });
      assert.notEqual(await colonne(enPhoto, "deleted_at"), null, "l'achat pris en photo n'est pas retiré");
      assert.equal(await colonne(achatDeLaFacture, "deleted_at"), null, "la facture est partie");
      assert.equal(await page.locator("li", { hasText: PEPINIERE }).count(), 1, "Ma TVA montre encore deux achats");
    });

    await test("le relevé du mois dit « Facture », en 601, payée par virement, et son fichier s'ouvre", async () => {
      await page.goto(`${BASE}/termines/comptable/${courante.debut.slice(0, 7)}`, { waitUntil: "networkidle" });
      const ligne = page.locator('[data-atlas="ligne-avec-ticket"]').filter({ hasText: `Facture ${PEPINIERE}` });
      await ligne.waitFor({ timeout: 20_000 });
      assert.match(await ligne.innerText(), /601[\s\S]*Payé par virement/);
      await ligne.click();
      const ouvrir = page.locator('[data-atlas="photo-du-ticket"] a', { hasText: "Ouvrir la facture" });
      await ouvrir.waitFor({ timeout: 10_000 });
      // Dans la visionneuse, avec la flèche de l'appli (sa règle du 24 décembre
      // 2026) : on lit le fichier qu'elle demande.
      const fichier = fichierDemandeALaVisionneuse((await ouvrir.getAttribute("href")) ?? "");
      assert.ok(fichier, "« Ouvrir la facture » ne passe pas par la visionneuse");
      const reponse = await page.request.get(`${BASE}${fichier}`);
      assert.equal(reponse.status(), 200, "le fichier de la facture ne s'ouvre pas");
      assert.match(reponse.headers()["content-type"] ?? "", /application\/pdf/);
    });

    // ─── 7. Le même ticket scanné deux fois, et un ticket sans paiement ──────
    // Sa plainte du 22 décembre 2026, par la porte qu'il prend : la feuille de
    // Ma TVA, puis « À justifier » de son dossier, où il les a vus.
    const feuilleOuverte = () => page.locator('[data-atlas="ajouter-aux-achats"]').locator("xpath=..");
    const ecrireLePlein = async (ou: string) => {
      await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Écrire à la main" }).click();
      const f = feuilleOuverte();
      await f.locator('input[placeholder="Station, magasin…"]').fill(ou);
      await f.locator('[data-nature="carburant"]').click();
      await f.getByLabel("Total payé").fill("10,00");
      await f.getByLabel("Taux", { exact: true }).fill("20");
      return f;
    };
    const plein = async (ou: string) => (await pool.query(`SELECT id, moyen_paiement, deleted_at FROM achats_tva WHERE fournisseur = $1`, [ou])).rows as { id: string; moyen_paiement: string | null; deleted_at: Date | null }[];
    const enBase = async (ou: string) => {
      for (let essai = 0; essai < 60; essai++) {
        const lus = await plein(ou);
        if (lus.length > 0) return lus[0]!;
        await page.waitForTimeout(250);
      }
      throw new Error(`${ou} n'est jamais entré en base`);
    };

    await test("sans « Payé par », un ticket ne s'ajoute pas, et la feuille dit ce qui manque", async () => {
      const f = await ecrireLePlein(STATION);
      const ajouter = f.locator('[data-atlas="ajouter-aux-achats"]');
      assert.equal(await ajouter.isDisabled(), true, "le ticket s'ajoute sans mode de paiement");
      assert.equal((await f.locator('[data-atlas="paiement-a-dire"]').innerText()).trim(), "Dites comment il a été payé.");
      await f.locator('[data-atlas="moyen-achat"] [data-moyen="carte"]').click();
      assert.equal(await f.locator('[data-atlas="paiement-a-dire"]').count(), 0);
      await ajouter.click();
      assert.equal((await enBase(STATION)).moyen_paiement, "carte");
    });

    await test("le même plein ajouté une seconde fois : Ma TVA demande « En double ? » sous lui", async () => {
      const f = await ecrireLePlein(STATION_RELUE);
      await f.locator('[data-atlas="moyen-achat"] [data-moyen="carte"]').click();
      await f.locator('[data-atlas="ajouter-aux-achats"]').click();
      await enBase(STATION_RELUE);
      const question = page.locator('[data-atlas="ligne-achat"]', { hasText: STATION_RELUE }).locator('[data-atlas="en-double"]');
      await question.waitFor({ timeout: 20_000 });
      assert.match(await question.innerText(), /En double \?[\s\S]*Le même montant que l’achat du[\s\S]*Le même[\s\S]*Un autre/);
      assert.equal(await page.locator('[data-atlas="ligne-achat"]', { hasText: STATION }).locator('[data-atlas="en-double"]').count(), 0, "la question se pose sous les deux");
    });

    const carteDuDossier = (nom: string) => page.locator('[data-atlas="a-regarder"] [data-atlas="ligne-a-regarder"]', { hasText: nom });
    await test("son dossier montre les deux à « À justifier » : le double, et le ticket d'avant sans son paiement", async () => {
      await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
      await carteDuDossier(STATION_RELUE).locator('[data-atlas="en-double"]').waitFor({ timeout: 20_000 });
      await carteDuDossier(PEAGE).locator('[data-atlas="paye-par-du-ticket"]').waitFor({ timeout: 20_000 });
    });

    await test("« Le même » y retire le second ; « Payé par » y range le muet : plus rien n'attend", async () => {
      await carteDuDossier(STATION_RELUE).locator('[data-atlas="la-meme"]').click();
      await carteDuDossier(STATION_RELUE).waitFor({ state: "detached", timeout: 20_000 });
      assert.notEqual((await plein(STATION_RELUE))[0]!.deleted_at, null, "le second ticket reste");
      assert.equal((await plein(STATION))[0]!.deleted_at, null, "le premier est parti");
      await carteDuDossier(PEAGE).locator('[data-moyen="especes"]').click();
      await carteDuDossier(PEAGE).waitFor({ state: "detached", timeout: 20_000 });
      assert.equal(await colonne(peage, "moyen_paiement"), "especes");
    });

    // ─── 6. Une facture illisible ────────────────────────────────────────────
    await test("sur la fiche du fournisseur, la facture illisible dit « Totaux non lus », et « Taper les totaux » la fait entrer à Ma TVA", async () => {
      await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="societe"]', { hasText: PEPINIERE }).first().click();
      await page.locator('[data-atlas="fiche-societe"]').waitFor();
      await page.locator('[data-atlas="partie-factures"]').click();
      assert.match(await page.locator('[data-atlas="fiche-societe"]').innerText(), /Terreau\s+Reçue le [^\n]*\. Totaux non lus\./);
      await page.locator('[data-atlas="taper-les-totaux"]').click();
      await page.getByLabel("Total TTC").fill("312,00");
      await page.getByLabel("TVA de la facture").fill("52,00");
      await page.click('[data-atlas="ajouter-aux-achats"]');
      await page.locator('[data-atlas="taper-les-totaux"]').waitFor({ state: "detached", timeout: 20_000 });
      const { rows: nee } = await pool.query(`SELECT total_ttc, tva_deductible FROM achats_tva WHERE facture_recue_id = $1 AND deleted_at IS NULL`, [illisible.id]);
      assert.deepEqual(nee.map((r) => [r.total_ttc, r.tva_deductible]), [["312.00", "52.00"]]);
    });
  } finally {
    await nettoyer();
    await pool.query(`UPDATE entreprises SET periodicite_tva = $2 WHERE id = $1`, [entreprise, periodicite]);
    await navigateur.close();
  }
  await pool.end();
  console.log(`\n${reussis} réussi(s), ${echecs} échoué(s)`);
  if (echecs > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
