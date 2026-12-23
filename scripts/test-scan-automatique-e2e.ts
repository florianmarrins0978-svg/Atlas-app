import assert from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import type { Browser, Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";
import { HAUTEUR_TICKET, LARGEUR_TICKET, filmDuTicket, optionsDeLaFausseCamera, photoDeTicket } from "./_photo-de-ticket";
import { jourIso } from "../src/lib/jour";

/**
 * LE SCAN AUTOMATIQUE (sa demande du 20 décembre 2026, sa planche choisie le
 * 21 : `appli/soignee/ticket-scan-automatique.html`). Joué depuis Ma TVA,
 * comme il le fait : « Scanner un ticket », « Scan automatique », et le
 * téléphone tenu au dessus du ticket.
 *
 * **La caméra est une fausse caméra de Chromium** qui filme sans fin une image
 * fabriquée (`--use-file-for-fake-video-capture`) : le ticket de
 * `_photo-de-ticket.ts`, cadré comme un téléphone tenu au dessus, en 1080 ×
 * 1920. Elle dit exactement où est le ticket.
 *
 *   1. ticket net : le viseur se déclenche SEUL, la caméra s'éteint, « Le ticket
 *      gardé » montre le ticket seul ; il valide, l'achat part avec sa photo et
 *      son ticket nettoyé ;
 *   2. contre-épreuve, ticket flou : rien ne se déclenche seul, le viseur dit
 *      « Plus de lumière » ; le déclencheur à la main mène à « Photo floue », et
 *      « Reprendre la photo » rouvre le viseur, pas le menu du téléphone ;
 *   3. pas de caméra (refusée ou absente) : le viseur le dit et propose
 *      « Photo ou fichier » ;
 *   4. depuis une ligne du relevé (Check up, `CarteARegarder.tsx`), la même
 *      prise : le ticket scanné rejoint SA ligne ;
 *   5. la facture faite hors de Cause, jointe à un virement reçu (sa réponse
 *      « 1 oui » du 21 décembre 2026) : sûr de lui, le téléphone la montre
 *      aussi, sous SES mots (« La facture gardée »), et elle part au Continuer.
 *
 * **Pas joué ici : son iPhone** (la caméra d'un vrai téléphone, sa finesse,
 * l'icône de l'écran d'accueil). La lecture par l'IA non plus (aucune clé sur
 * ce poste, `CLAUDE.md` §1 ter) : la feuille de l'achat s'ouvre vide.
 */

const BASE = ADRESSE;
const MARQUE = "E2E-SCAN";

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

/** Un navigateur dont la caméra filme `fichier` ; sans fichier, il n'a pas de caméra. */
function navigateur(fichier: string | null): Promise<Browser> {
  return lancerNavigateur({ args: fichier ? optionsDeLaFausseCamera(fichier) : [] });
}

async function maTva(b: Browser): Promise<Page> {
  const context = await b.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
  await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
  return page;
}

/** Par la porte : « Scanner un ticket », puis « Scan automatique ». */
async function scanner(page: Page) {
  await page.locator('[data-atlas="gestes-deductible"] button').first().click();
  await page.locator('[data-atlas="feuille-choix-du-scan"]').waitFor();
  await page.click('[data-atlas="scan-automatique"]');
  await page.locator('[data-atlas="viseur-du-ticket"]').waitFor();
}

async function nettoyer() {
  await pool.query(`DELETE FROM mouvements_bancaires WHERE cle LIKE $1`, [`${MARQUE}%`]);
  await pool.query(`DELETE FROM achats_tva WHERE fournisseur LIKE $1`, [`${MARQUE}%`]);
}

async function main() {
  const { rows: base } = await pool.query(`SELECT current_database() AS nom`);
  assert.match(base[0].nom, /^atlas_test/, "cette suite range des achats : elle refuse une autre base qu'une base d'essai");
  await nettoyer();
  const navigateurs: Browser[] = [];
  const films = mkdtempSync(join(tmpdir(), "scan-automatique-"));
  try {
    await jouer(navigateurs, films);
  } finally {
    rmSync(films, { recursive: true, force: true });
  }
  await nettoyer();
  for (const b of navigateurs) await b.close();
  await pool.end();
  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  if (failed > 0) process.exit(1);
}

async function jouer(navigateurs: Browser[], films: string) {

  await test("ticket net : le viseur se déclenche seul, et « Le ticket gardé » montre le ticket seul", async () => {
    const b = await navigateur(await filmDuTicket(films, "ticket-net"));
    navigateurs.push(b);
    const page = await maTva(b);
    await scanner(page);
    const garde = page.locator('[data-atlas="feuille-ticket-garde"]');
    await garde.waitFor({ timeout: 20_000 });
    assert.equal(await page.locator('[data-atlas="viseur-du-ticket"]').count(), 0, "le viseur est resté ouvert");
    assert.equal(await page.locator("video").count(), 0, "la caméra filme encore");
    assert.equal(await page.locator('[data-atlas="feuille-coins-du-ticket"]').count(), 0, "la feuille des coins s'est ouverte sur un ticket net");
    const apercu = await garde.locator("canvas").evaluate((c: HTMLCanvasElement) => c.height / c.width);
    assert.ok(Math.abs(apercu - HAUTEUR_TICKET / LARGEUR_TICKET) < 0.15, `rapport ${apercu.toFixed(2)} : ce n'est pas le ticket seul`);

    await page.click('[data-atlas="continuer-le-ticket"]');
    const ajouter = page.locator('[data-atlas="ajouter-aux-achats"]');
    await ajouter.waitFor({ timeout: 60_000 });
    const feuille = ajouter.locator("xpath=..");
    await feuille.locator('input[placeholder="Station, magasin…"]').fill(`${MARQUE} QUINCAILLERIE`);
    await feuille.locator('[data-nature="materiel"]').click();
    await feuille.locator('input[placeholder="0,00 €"]').fill("18,90");
    await feuille.locator('[data-atlas="moyen-achat"] [data-moyen="carte"]').click();
    await ajouter.click();
    let ligne: { photo_cle: string | null; photo_nette_cle: string | null } | undefined;
    for (let essai = 0; essai < 40 && !ligne; essai++) {
      const { rows } = await pool.query(`SELECT photo_cle, photo_nette_cle FROM achats_tva WHERE fournisseur = $1`, [`${MARQUE} QUINCAILLERIE`]);
      ligne = rows[0];
      if (!ligne) await page.waitForTimeout(250);
    }
    assert.ok(ligne?.photo_cle && ligne.photo_nette_cle, "l'achat n'a pas sa photo et son ticket nettoyé");
    const nette = await sharp(`${process.cwd()}/.storage/${ligne.photo_nette_cle}`).metadata();
    const rapport = (nette.height ?? 0) / (nette.width ?? 1);
    assert.ok(Math.abs(rapport - HAUTEUR_TICKET / LARGEUR_TICKET) < 0.15, `rapport ${rapport.toFixed(2)} : le ticket rangé n'est pas le ticket seul`);
  });

  await test("contre-épreuve, ticket flou : rien ne part seul, « Plus de lumière », et la main, même pendant un essai automatique, mène à « Photo floue »", async () => {
    const b = await navigateur(await filmDuTicket(films, "ticket-flou", 8));
    navigateurs.push(b);
    const page = await maTva(b);
    // Chaque essai automatique dure une seconde et demie de plus : la main peut
    // appuyer pendant l'un d'eux à coup sûr. Une pression perdue là laissait le
    // viseur sans réponse (vu le 21 décembre 2026, au hasard des cadences).
    await page.evaluate(() => {
      const enBlob = HTMLCanvasElement.prototype.toBlob;
      const w = window as unknown as { prisesEnCours: number };
      w.prisesEnCours = 0;
      HTMLCanvasElement.prototype.toBlob = function (this: HTMLCanvasElement, rappel: BlobCallback, type?: string, qualite?: number) {
        // La recherche du viseur lit une image de 640 au plus : seule la photo prise dépasse.
        if (Math.max(this.width, this.height) <= 700) return enBlob.call(this, rappel, type, qualite);
        w.prisesEnCours++;
        enBlob.call(this, (blob) => setTimeout(() => {
          w.prisesEnCours--;
          rappel(blob);
        }, 1_500), type, qualite);
      };
    });
    await scanner(page);
    await page.locator('[data-atlas="indice-du-viseur"]', { hasText: "Plus de lumière" }).waitFor({ timeout: 30_000 });
    await page.waitForTimeout(3_000);
    assert.equal(await page.locator('[data-atlas="feuille-ticket-garde"]').count(), 0, "une prise floue a été montrée sans qu'il appuie");
    assert.equal(await page.locator('[data-atlas="viseur-du-ticket"]').count(), 1, "le viseur s'est refermé seul sur une image floue");

    await page.waitForFunction(() => (window as unknown as { prisesEnCours: number }).prisesEnCours > 0, undefined, { timeout: 20_000 });
    await page.click('[data-atlas="declencheur-du-viseur"]');
    await page.locator('[data-atlas="feuille-photo-floue"]').waitFor({ timeout: 30_000 });
    await page.click('[data-atlas="reprendre-la-photo-floue"]');
    await page.locator('[data-atlas="viseur-du-ticket"]').waitFor({ timeout: 10_000 });
    await page.click('[data-atlas="fermer-le-viseur"]');
    assert.equal(await page.locator('[data-atlas="viseur-du-ticket"]').count(), 0, "la croix ne ferme pas le viseur");
    assert.equal(await page.locator("video").count(), 0, "la caméra filme encore après la croix");
  });

  // Rien de connu ne fait lever la lecture (un format illisible part entier,
  // `lirePhotoDuTicket`) : ce qui lève est un défaut du code, et il doit se
  // voir. L'épreuve vérifie qu'il ne fige rien et qu'il n'est pas avalé.
  await test("une lecture de photo qui lève : le viseur reprend sa recherche, le bouton se libère, l'erreur n'est pas avalée", async () => {
    const leverUneFois = () => {
      const lire = CanvasRenderingContext2D.prototype.getImageData;
      let restant = 1;
      // La recherche du viseur lit une image de 640 au plus : seule la photo prise dépasse.
      CanvasRenderingContext2D.prototype.getImageData = function (this: CanvasRenderingContext2D, ...a: Parameters<typeof lire>) {
        if (restant > 0 && Math.max(this.canvas.width, this.canvas.height) > 700) {
          restant--;
          throw new Error("lecture qui lève, essai");
        }
        return lire.apply(this, a);
      };
    };

    const avecCamera = await navigateur(await filmDuTicket(films, "ticket-qui-leve"));
    navigateurs.push(avecCamera);
    const viseur = await maTva(avecCamera);
    const erreursDuViseur: string[] = [];
    viseur.on("pageerror", (e) => erreursDuViseur.push(e.message));
    await viseur.evaluate(leverUneFois);
    await scanner(viseur);
    await viseur.locator('[data-atlas="feuille-ticket-garde"]').waitFor({ timeout: 30_000 });
    assert.ok(erreursDuViseur.some((m) => m.includes("lecture qui lève")), `la prise n'a pas levé, ou l'erreur a été avalée : ${JSON.stringify(erreursDuViseur)}`);

    const sansCamera = await navigateur(null);
    navigateurs.push(sansCamera);
    const page = await maTva(sansCamera);
    const erreurs: string[] = [];
    page.on("pageerror", (e) => erreurs.push(e.message));
    await page.evaluate(leverUneFois);
    const bouton = page.locator('[data-atlas="gestes-deductible"] button').first();
    const choisir = async () => {
      await bouton.click();
      await page.locator('[data-atlas="feuille-choix-du-scan"]').waitFor();
      const [menu] = await Promise.all([page.waitForEvent("filechooser", { timeout: 10_000 }), page.click('[data-atlas="photo-ou-fichier"]')]);
      await menu.setFiles({ name: "ticket.jpg", mimeType: "image/jpeg", buffer: await photoDeTicket() });
    };
    await choisir();
    for (let essai = 0; essai < 60 && !erreurs.some((m) => m.includes("lecture qui lève")); essai++) await page.waitForTimeout(250);
    assert.ok(erreurs.some((m) => m.includes("lecture qui lève")), `la lecture n'a pas levé, ou l'erreur a été avalée : ${JSON.stringify(erreurs)}`);
    await page.waitForFunction(() => {
      const b = document.querySelector<HTMLButtonElement>('[data-atlas="gestes-deductible"] button');
      return b && !b.disabled && b.textContent?.includes("Scanner un ticket");
    }, undefined, { timeout: 10_000 });
    assert.equal(await page.locator('[data-atlas="feuille-ticket-garde"]').count(), 0, "une photo que la lecture n'a pas lue a été montrée");
    await choisir();
    await page.locator('[data-atlas="feuille-ticket-garde"]').waitFor({ timeout: 30_000 });
  });

  await test("pas de caméra (refusée ou absente) : le viseur le dit, et « Photo ou fichier » ouvre le menu du téléphone", async () => {
    const b = await navigateur(null);
    navigateurs.push(b);
    const page = await maTva(b);
    await scanner(page);
    await page.locator('[data-atlas="viseur-sans-camera"]').waitFor({ timeout: 15_000 });
    const [menu] = await Promise.all([page.waitForEvent("filechooser", { timeout: 10_000 }), page.click('[data-atlas="viseur-photo-ou-fichier"]')]);
    assert.ok(menu, "le menu du téléphone ne s'est pas ouvert");
    assert.equal(await page.locator('[data-atlas="viseur-du-ticket"]').count(), 0, "le viseur est resté ouvert");
  });

  await test("depuis une ligne du relevé : « Photographier le ticket », le scan, et le ticket rejoint SA ligne", async () => {
    const { rows } = await pool.query(
      `SELECT m.entreprise_id AS entreprise FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
    );
    assert.ok(rows[0], "le compte de démonstration est absent : la base n'est pas amorcée");
    const { rows: mouvement } = await pool.query(
      `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, libelle) VALUES ($1, $2, $3, 41.30, 'sortie', 'CB QUINCAILLERIE SCAN') RETURNING id`,
      [rows[0].entreprise, `${MARQUE}-RELEVE`, jourIso(new Date())]
    );
    const b = await navigateur(await filmDuTicket(films, "ticket-releve"));
    navigateurs.push(b);
    const page = await maTva(b);
    await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
    const carte = page.locator('[data-atlas="ligne-a-regarder"]', { hasText: "41,30" });
    await carte.locator('[data-atlas="photographier-ticket"]').click();
    await page.locator('[data-atlas="feuille-choix-du-scan"]').waitFor();
    await page.click('[data-atlas="scan-automatique"]');
    await page.locator('[data-atlas="feuille-ticket-garde"]').waitFor({ timeout: 20_000 });
    await page.click('[data-atlas="continuer-le-ticket"]');
    const ajouter = page.locator('[data-atlas="ajouter-aux-achats"]');
    await ajouter.waitFor({ timeout: 60_000 });
    assert.equal(new URL(page.url()).pathname, "/termines/comptable", "le scan est parti vers un autre écran");
    const feuille = ajouter.locator("xpath=..");
    await feuille.locator('input[placeholder="Station, magasin…"]').fill(`${MARQUE} RELEVE`);
    await feuille.locator('[data-nature="materiel"]').click();
    await feuille.locator('input[placeholder="0,00 €"]').fill("41,30");
    await ajouter.click();
    let lien: { justification: string | null; photo_nette_cle: string | null } | undefined;
    for (let essai = 0; essai < 40 && !lien?.justification; essai++) {
      const { rows: r } = await pool.query(
        `SELECT m.justification, a.photo_nette_cle FROM mouvements_bancaires m LEFT JOIN achats_tva a ON a.id = m.achat_id WHERE m.id = $1`,
        [mouvement[0].id]
      );
      lien = r[0];
      if (!lien?.justification) await page.waitForTimeout(250);
    }
    assert.equal(lien?.justification, "ticket", "le ticket scanné n'a pas rejoint sa ligne");
    assert.ok(lien?.photo_nette_cle, "le ticket scanné n'a pas son ticket nettoyé");
  });

  await test("la facture faite hors de Cause : sûr de lui, le téléphone la montre (« La facture gardée »), puis elle part", async () => {
    const { rows } = await pool.query(
      `SELECT m.entreprise_id AS entreprise FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
    );
    assert.ok(rows[0], "le compte de démonstration est absent : la base n'est pas amorcée");
    await pool.query(
      `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, libelle) VALUES ($1, $2, $3, 52.40, 'entree', 'VIR CLIENT SCAN FACTURE')`,
      [rows[0].entreprise, `${MARQUE}-FACTURE`, jourIso(new Date())]
    );
    const b = await navigateur(null);
    navigateurs.push(b);
    const page = await maTva(b);
    await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
    const carte = page.locator('[data-atlas="ligne-a-regarder"]', { hasText: "VIR CLIENT SCAN FACTURE" });
    await carte.locator('[data-atlas="choisir-la-facture"]').click();
    const [menu] = await Promise.all([page.waitForEvent("filechooser", { timeout: 10_000 }), carte.locator('[data-atlas="facture-hors-atlas"]').click()]);
    await menu.setFiles({ name: "facture.jpg", mimeType: "image/jpeg", buffer: await photoDeTicket() });
    const garde = page.locator('[data-atlas="feuille-ticket-garde"]');
    await garde.waitFor({ timeout: 20_000 });
    assert.equal(await garde.getByText("La facture gardée", { exact: true }).count(), 1, "la feuille ne dit pas « La facture gardée »");
    assert.equal(await garde.getByText("Le ticket gardé", { exact: true }).count(), 0, "la facture est appelée ticket");
    await page.click('[data-atlas="continuer-le-ticket"]');
    await carte.locator('[data-atlas="total-facture-hors-atlas"]').waitFor({ timeout: 30_000 });
  });
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
