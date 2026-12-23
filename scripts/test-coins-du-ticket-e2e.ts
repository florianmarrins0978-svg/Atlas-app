import assert from "node:assert";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { PDFDocument, rgb } from "pdf-lib";
import type { BrowserContext, Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";
import { photoDuLongTicket } from "./_long-ticket";
import { COINS_DU_TICKET, HAUTEUR_PHOTO, HAUTEUR_TICKET, LARGEUR_PHOTO, LARGEUR_TICKET, photoDeTicket } from "./_photo-de-ticket";

/**
 * LA PRISE D'UN TICKET : ses choix du 29 novembre 2026 sur sa planche
 * (`appli/soignee/ticket-coins-au-doigt.html`), « oui pour les coins, oui pour
 * floue », et ceux du 21 décembre sur celle du scan automatique. Joué depuis Ma
 * TVA, comme il le fait : « Scanner un ticket », puis « Photo ou fichier », le
 * menu du téléphone (le scan automatique a sa suite, `test-scan-automatique-e2e.ts`) :
 *
 *   1. le téléphone doute (une carte de visite touche le ticket) : la feuille
 *      des coins s'ouvre, on les pose au doigt, on garde le ticket, et la
 *      feuille de l'achat s'ouvre ensuite ; le ticket gardé est rangé à côté
 *      de la photo, et il a les proportions du ticket, pas celles des deux
 *      papiers ;
 *   2. une photo floue s'arrête à la prise de vue, et « Reprendre la photo »
 *      rouvre l'appareil ;
 *   3. sûr de lui, le téléphone montre « Le ticket gardé », le ticket seul,
 *      sans les coins : il valide et la feuille de l'achat vient (sa réponse
 *      du 21 décembre 2026) ;
 *   4. un ticket de 160 lignes, large de 480 pixels dans la photo, se garde
 *      comme un autre, sans « Ticket trop loin », et sans perdre de finesse ;
 *   5. une facture reçue en PDF (sa demande du 8 décembre 2026) part telle
 *      quelle, sans feuille des coins, et l'achat la garde en « .pdf ».
 *
 * Des photos FABRIQUÉES : elles disent exactement où est le ticket. **La
 * lecture par l'IA n'est pas éprouvée ici** (aucune clé sur ce poste,
 * `CLAUDE.md` §1 ter) : la feuille de l'achat s'ouvre vide, comme chez lui
 * quand la lecture échoue.
 */

const BASE = ADRESSE;
const MARQUE = "E2E-COINS";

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

async function nettoyer() {
  await pool.query(`DELETE FROM achats_tva WHERE fournisseur LIKE $1`, [`${MARQUE}%`]);
}

async function main() {
  const { rows: base } = await pool.query(`SELECT current_database() AS nom`);
  assert.match(base[0].nom, /^atlas_test/, "cette suite range des achats : elle refuse une autre base qu'une base d'essai");
  await nettoyer();

  const browser = await lancerNavigateur();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await seConnecter(context);
  const ouvrirMaTva = () => page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
  /** Par la porte : « Scanner un ticket », « Photo ou fichier », et le fichier choisi dans le menu du téléphone. */
  async function choisir(fichier: { name: string; mimeType: string; buffer: Buffer }) {
    await page.locator('[data-atlas="gestes-deductible"] button').first().click();
    await page.locator('[data-atlas="feuille-choix-du-scan"]').waitFor();
    assert.equal(await page.locator('[data-atlas="scan-automatique"]').count(), 1, "le scan automatique n'est pas proposé");
    const [menu] = await Promise.all([page.waitForEvent("filechooser", { timeout: 10_000 }), page.click('[data-atlas="photo-ou-fichier"]')]);
    await menu.setFiles(fichier);
  }

  await test("le téléphone doute : les coins se posent au doigt, et la feuille de l'achat s'ouvre ensuite", async () => {
    await ouvrirMaTva();
    await choisir({ name: "ticket.jpg", mimeType: "image/jpeg", buffer: await photoDeTicket({ carte: true }) });
    const feuille = page.locator('[data-atlas="feuille-coins-du-ticket"]');
    await feuille.waitFor({ timeout: 60_000 });
    // Chaque coin à sa place, glissé au doigt depuis là où le téléphone l'a mis.
    for (let i = 0; i < 4; i++) {
      const rond = await page.locator(`[data-atlas="coin-${i}"] circle`).last().boundingBox();
      const cible = await page.evaluate(
        ([x, y, w, h]) => {
          const t = document.querySelector('[data-atlas="feuille-coins-du-ticket"] canvas')!.getBoundingClientRect();
          return { x: t.left + (t.width * x) / w, y: t.top + (t.height * y) / h };
        },
        [COINS_DU_TICKET[i]![0], COINS_DU_TICKET[i]![1], LARGEUR_PHOTO, HAUTEUR_PHOTO]
      );
      assert.ok(rond, `le coin ${i} ne se voit pas`);
      await page.mouse.move(rond.x + rond.width / 2, rond.y + rond.height / 2);
      await page.mouse.down();
      await page.mouse.move(cible.x, cible.y, { steps: 6 });
      await page.mouse.up();
    }
    await page.click('[data-atlas="garder-ce-ticket"]');
    await page.locator('[data-atlas="feuille-ticket-garde"]').waitFor({ timeout: 30_000 });
    await page.click('[data-atlas="continuer-le-ticket"]');
    await page.locator('[data-atlas="ajouter-aux-achats"]').waitFor({ timeout: 60_000 });
  });

  await test("le ticket posé au doigt est rangé à côté de la photo, aux proportions du ticket", async () => {
    const feuille = page.locator('[data-atlas="ajouter-aux-achats"]').locator("xpath=..");
    await feuille.locator('input[placeholder="Station, magasin…"]').fill(`${MARQUE} QUINCAILLERIE`);
    await feuille.locator('[data-nature="materiel"]').click();
    await feuille.locator('input[placeholder="0,00 €"]').fill("12,40");
    await feuille.locator('[data-atlas="moyen-achat"] [data-moyen="carte"]').click();
    await page.click('[data-atlas="ajouter-aux-achats"]');
    let ligne: { photo_cle: string | null; photo_nette_cle: string | null } | undefined;
    for (let essai = 0; essai < 40 && !ligne; essai++) {
      const { rows } = await pool.query(`SELECT photo_cle, photo_nette_cle FROM achats_tva WHERE fournisseur = $1`, [`${MARQUE} QUINCAILLERIE`]);
      ligne = rows[0];
      if (!ligne) await page.waitForTimeout(250);
    }
    assert.ok(ligne?.photo_cle && ligne.photo_nette_cle, "l'achat n'a pas sa photo et son ticket nettoyé");
    const nette = await sharp(`${process.cwd()}/.storage/${ligne.photo_nette_cle}`).metadata();
    const rapport = (nette.height ?? 0) / (nette.width ?? 1);
    // La carte collée au ticket l'aurait élargi : 1 800 / 760 = 2,37 pour le ticket seul.
    assert.ok(Math.abs(rapport - HAUTEUR_TICKET / LARGEUR_TICKET) < 0.15, `rapport ${rapport.toFixed(2)} : ce n'est pas le ticket seul`);
  });

  await test("une photo floue s'arrête à la prise de vue, et « Reprendre la photo » rouvre l'appareil", async () => {
    await ouvrirMaTva();
    await choisir({ name: "flou.jpg", mimeType: "image/jpeg", buffer: await photoDeTicket({ flou: 8 }) });
    const feuille = page.locator('[data-atlas="feuille-photo-floue"]');
    await feuille.waitFor({ timeout: 60_000 });
    assert.match(await feuille.innerText(), /Photo floue/);
    const [choix] = await Promise.all([page.waitForEvent("filechooser", { timeout: 10_000 }), page.click('[data-atlas="reprendre-la-photo-floue"]')]);
    assert.ok(choix, "l'appareil photo ne s'est pas rouvert");
    assert.equal(await feuille.count(), 0, "la feuille de la photo floue est restée ouverte");
  });

  await test("sûr de lui, le téléphone montre le ticket gardé, le ticket seul : il valide et la feuille de l'achat vient", async () => {
    await ouvrirMaTva();
    await choisir({ name: "net.jpg", mimeType: "image/jpeg", buffer: await photoDeTicket() });
    const garde = page.locator('[data-atlas="feuille-ticket-garde"]');
    await garde.waitFor({ timeout: 60_000 });
    assert.equal(await page.locator('[data-atlas="feuille-coins-du-ticket"]').count(), 0, "la feuille des coins s'est ouverte sur une photo nette");
    assert.equal(await page.locator('[data-atlas="feuille-photo-floue"]').count(), 0);
    assert.equal(await page.locator('[data-atlas="ajouter-aux-achats"]').count(), 0, "la feuille de l'achat s'est ouverte sans qu'il valide");
    // Le ticket montré est celui que le téléphone a trouvé, pas un cadre à reprendre au doigt.
    const apercu = await garde.locator("canvas").evaluate((c: HTMLCanvasElement) => c.height / c.width);
    assert.ok(Math.abs(apercu - HAUTEUR_TICKET / LARGEUR_TICKET) < 0.15, `rapport ${apercu.toFixed(2)} : ce n'est pas le ticket seul`);
    await page.click('[data-atlas="continuer-le-ticket"]');
    await page.locator('[data-atlas="ajouter-aux-achats"]').waitFor({ timeout: 60_000 });
  });

  // « Si je scanne un grand ticket faut que ça fonctionne aussi » (22 décembre
  // 2026). Il était jugé « trop loin », avec le conseil de le prendre en deux
  // fois : l'application en aurait fait deux achats. Puis réduit d'un tiers.
  await test("un ticket de 160 lignes se garde comme un autre, à toute sa finesse", async () => {
    await ouvrirMaTva();
    await choisir({ name: "long.jpg", mimeType: "image/jpeg", buffer: await photoDuLongTicket(160) });
    const garde = page.locator('[data-atlas="feuille-ticket-garde"]');
    await garde.or(page.locator('[data-atlas="feuille-photo-floue"]')).waitFor({ timeout: 60_000 });
    assert.equal(await page.locator('[data-atlas="feuille-photo-floue"]').count(), 0, "le téléphone refuse un long ticket pris entier");
    await page.click('[data-atlas="continuer-le-ticket"]');
    const feuille = page.locator('[data-atlas="ajouter-aux-achats"]').locator("xpath=..");
    await feuille.locator('input[placeholder="Station, magasin…"]').fill(`${MARQUE} LONG`, { timeout: 60_000 });
    await feuille.locator('[data-nature="materiel"]').click();
    await feuille.locator('input[placeholder="0,00 €"]').fill("4039,51");
    await feuille.locator('[data-atlas="moyen-achat"] [data-moyen="carte"]').click();
    await page.click('[data-atlas="ajouter-aux-achats"]');
    let cle: string | undefined;
    for (let essai = 0; essai < 40 && !cle; essai++) {
      const { rows } = await pool.query(`SELECT photo_nette_cle FROM achats_tva WHERE fournisseur = $1`, [`${MARQUE} LONG`]);
      cle = rows[0]?.photo_nette_cle;
      if (!cle) await page.waitForTimeout(250);
    }
    assert.ok(cle, "l'achat n'a pas son ticket nettoyé");
    const nette = await sharp(`${process.cwd()}/.storage/${cle}`).metadata();
    assert.ok((nette.width ?? 0) >= 470, `le ticket gardé n'a plus que ${nette.width} pixels de large, contre 480 dans la photo`);
  });

  await test("une facture en PDF, tirée de « Fichiers », part telle quelle, et l'achat la garde", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([595, 842]).drawRectangle({ x: 40, y: 700, width: 300, height: 60, color: rgb(0.2, 0.2, 0.2) });
    const facture = Buffer.from(await doc.save());
    await ouvrirMaTva();
    // Sans type : c'est ainsi qu'arrive parfois un fichier tiré de « Fichiers ».
    await choisir({ name: "Facture Point P.pdf", mimeType: "", buffer: facture });
    await page.locator('[data-atlas="ajouter-aux-achats"]').waitFor({ timeout: 60_000 });
    assert.equal(await page.locator('[data-atlas="feuille-coins-du-ticket"]').count(), 0, "la feuille des coins s'est ouverte sur un PDF");
    const feuille = page.locator('[data-atlas="ajouter-aux-achats"]').locator("xpath=..");
    const texte = await page.locator("body").innerText();
    // **Sans tenir compte de la casse** (9 décembre 2026) : le titre de la
    // feuille est en capitales par son style (`libelleCaps`), et `innerText`
    // rend le texte comme il est peint, « FACTURE EN PDF ».
    assert.match(texte, /Facture en PDF/i, "la feuille annonce un ticket photographié");
    assert.doesNotMatch(texte, /Gardez le papier/i, "une facture en PDF n'a pas de papier à garder");
    await feuille.locator('input[placeholder="Station, magasin…"]').fill(`${MARQUE} POINT P`);
    await feuille.locator('[data-nature="materiel"]').click();
    await feuille.locator('input[placeholder="0,00 €"]').fill("86,40");
    await feuille.locator('[data-atlas="moyen-achat"] [data-moyen="carte"]').click();
    await page.click('[data-atlas="ajouter-aux-achats"]');
    let ligne: { photo_cle: string | null; photo_nette_cle: string | null } | undefined;
    for (let essai = 0; essai < 40 && !ligne; essai++) {
      const { rows } = await pool.query(`SELECT photo_cle, photo_nette_cle FROM achats_tva WHERE fournisseur = $1`, [`${MARQUE} POINT P`]);
      ligne = rows[0];
      if (!ligne) await page.waitForTimeout(250);
    }
    assert.ok(ligne?.photo_cle, "l'achat n'a gardé aucun fichier");
    assert.ok(ligne.photo_cle.endsWith(".pdf"), `l'achat ne garde pas la facture en PDF : ${ligne.photo_cle}`);
    assert.equal(ligne.photo_nette_cle, null, "un PDF n'a pas de photo nettoyée");
    assert.ok(readFileSync(`${process.cwd()}/.storage/${ligne.photo_cle}`).equals(facture), "la facture rangée n'est pas celle qu'il a choisie");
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
