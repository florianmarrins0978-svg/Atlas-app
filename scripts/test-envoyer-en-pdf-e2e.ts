import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { devices, type Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE, ACCUEIL_EXACT } from "./_adresse";
import { fichierDemandeALaVisionneuse } from "../src/lib/visionneuse-pdf";

/**
 * « Envoyer en PDF » : une facture qui sort du téléphone est une facture ENVOYÉE.
 *
 * *Sa planche du 15 décembre 2026, son choix :* **« Télécharger l'envoie
 * d'abord »**. Le PDF d'une facture se partage par WhatsApp, par Mail, ou se
 * range dans Fichiers ; tant qu'elle n'était pas arrêtée, « Télécharger » en
 * faisait sortir un exemplaire que l'appli ne savait pas parti : ni rangé chez
 * le client, ni compté, et toujours modifiable alors que le client l'avait.
 *
 * Ce que cette suite tient, par SON chemin (`CLAUDE.md` §5 quater) :
 *
 *   1. sur une facture pas encore envoyée, la pastille dit « Envoyer en PDF »,
 *      à la place de « Télécharger » ;
 *   2. l'appui l'arrête, puis fait descendre SON PDF, sous son numéro, sans
 *      « brouillon » ;
 *   3. l'écran la dit envoyée, sans « pas encore reçue », et le renvoi reste
 *      replié ; la pastille redevient « Télécharger » ;
 *   4. c'est la BASE qui le retient : l'écran rechargé dit la même chose ;
 *   5. elle se range dans la fiche du client ;
 *   6. aucun canal n'est inventé : WhatsApp, Mail ou Fichiers, l'appli ne
 *      sait pas lequel il a touché, et ne l'écrit pas ;
 *   7. une mairie garde « Télécharger » : sa facture se dépose sur Chorus Pro,
 *      elle ne s'envoie pas en PDF.
 *
 * **Ce qu'elle ne prouve PAS :** la feuille de partage d'iOS. Chromium prend
 * la voie du lien local (`BoutonTelechargerDocument`) ; c'est son iPhone qui
 * tranche pour la feuille.
 */

const BASE = ADRESSE;

let reussis = 0;
let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
    reussis++;
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Un chantier à lui, son devis parti, puis l'écran de sa facture, créée. */
async function factureNeuve(page: Page, nomClient: string): Promise<string> {
  // Son propre chantier : une suite qui emprunte l'état d'une autre gagne seule
  // et tombe en batterie (`test-envoyer-la-facture-e2e.ts`).
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.getByLabel(/Nom du client/i).fill(nomClient);
  await page.fill('input[placeholder="06 12 34 56 78"]', "06 55 44 33 22");
  // L'adresse du chantier est une mention de la facture : sans elle, l'arrêt
  // refuse (242 nonies A, I-2°).
  await page.fill('[placeholder="12 rue des Lilas, Nantes"]', "10 rue des Lilas, Nantes");
  const chantierId = await creerPuisFiche(page, BASE);

  await page.goto(`${BASE}/chantiers/${chantierId}/devis-complet`, { waitUntil: "networkidle" });
  await page.waitForSelector("text=Total TTC", { timeout: 60_000 });
  await page.getByLabel("Description 1").fill("Tonte et ramassage");
  await page.getByLabel("Prix unitaire 1").fill("420");
  await page.getByLabel("Description 1").click();
  await page.waitForTimeout(1200);
  await page.goto(`${BASE}/chantiers/${chantierId}/devis-complet`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Choisir la date" }).click();
  await page.waitForSelector('[data-atlas="invite-dates"]', { timeout: 30_000 });
  await page.getByRole("button", { name: "Envoyer le devis" }).click();
  await page.waitForURL(ACCUEIL_EXACT, { timeout: 30_000 });

  await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
  const creer = page.getByRole("button", { name: /Créer la facture/i });
  if (await creer.count()) await creer.click();
  await page.waitForSelector('[data-atlas="telecharger-facture"]', { timeout: 60_000 });
  return chantierId;
}

async function main() {
  console.log("=== Envoyer en PDF : la facture partagée est une facture envoyée ===\n");

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...devices["iPhone 13"] });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

  const chantierId = await factureNeuve(page, `PDF ${Date.now()}`);
  const pastille = page.locator('[data-atlas="telecharger-facture"]');
  const lire = async () => (await pastille.innerText()).trim();

  await cas("avant l'envoi, la pastille dit « Envoyer en PDF », à la place de « Télécharger »", async () => {
    assert.equal(await pastille.count(), 1, "la pastille du PDF a disparu de l'écran de la facture");
    assert.match(await lire(), /^Envoyer en PDF$/, `la pastille dit « ${await lire()} »`);
  });

  const { rows: avant } = await pool.query<{ id: string; numero: string; client_id: string }>(
    `SELECT f.id, f.numero_commercial AS numero, ch.client_id
       FROM factures f JOIN chantiers ch ON ch.id = f.chantier_id
      WHERE f.chantier_id = $1`,
    [chantierId]
  );
  const facture = avant[0];
  if (!facture) throw new Error("aucune facture créée pour ce chantier : la suite ne peut rien éprouver");

  await cas("un appui l'arrête, puis fait descendre SON PDF, sous son numéro", async () => {
    const descente = page.waitForEvent("download", { timeout: 60_000 });
    await pastille.click();
    const fichier = await descente.catch(() => null);
    assert.ok(fichier, "l'appui n'a fait descendre aucun fichier");
    assert.equal(
      fichier.suggestedFilename(),
      `${facture.numero}.pdf`,
      `le fichier descend sous « ${fichier.suggestedFilename()} » : un exemplaire « brouillon » est sorti`
    );
    const octets = readFileSync(await fichier.path());
    assert.equal(octets.subarray(0, 5).toString("ascii"), "%PDF-", "ce qui descend n'est pas un PDF");

    const { rows } = await pool.query<{ statut: string; le: Date | null }>(
      `SELECT statut, envoyee_en_pdf_le AS le FROM factures WHERE id = $1`,
      [facture.id]
    );
    assert.equal(rows[0]?.statut, "emise", "le PDF est sorti, la facture n'est pas arrêtée");
    assert.ok(rows[0]?.le, "la facture est arrêtée, mais la base ne retient pas qu'elle est partie en PDF");
  });

  /** Ce que l'écran doit dire d'une facture partie en PDF, rechargé ou non. */
  async function ditEnvoyee(quand: string) {
    await page.locator('[data-atlas="etat-facture"]').waitFor({ state: "visible", timeout: 30_000 });
    const etat = (await page.locator('[data-atlas="etat-facture"]').innerText()).trim();
    assert.match(etat, /^Envoyée le /, `${quand}, l'état dit « ${etat} »`);
    const ecran = await page.locator("body").innerText();
    assert.doesNotMatch(ecran, /pas encore reçue/i, `${quand}, l'écran dit qu'elle n'est pas encore reçue`);
    // Partie, le renvoi passe dessous, replié (sa planche du 2 novembre 2026).
    assert.equal(
      await page.locator('[data-atlas="renvoyer-la-facture"]').count(),
      1,
      `${quand}, le renvoi n'est pas replié sous « Il m'a payé »`
    );
    assert.match(await lire(), /^Télécharger$/, `${quand}, la pastille dit « ${await lire()} »`);
  }

  await cas("l'écran la dit envoyée, et la pastille redevient « Télécharger »", async () => {
    await page.waitForFunction(
      () => document.querySelector('[data-atlas="telecharger-facture"]')?.textContent?.trim() === "Télécharger",
      undefined,
      { timeout: 30_000 }
    ).catch(() => undefined);
    await ditEnvoyee("juste après l'appui");
  });

  await cas("c'est la base qui le retient : rechargé, l'écran dit la même chose", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await ditEnvoyee("rechargé");
  });

  await cas("aucun canal inventé : l'appli ne sait pas où le PDF est parti, et ne l'écrit pas", async () => {
    const { rows } = await pool.query(`SELECT 1 FROM envois_factures WHERE facture_id = $1`, [facture.id]);
    assert.equal(rows.length, 0, `${rows.length} envoi(s) par SMS, e-mail ou WhatsApp inventé(s)`);
  });

  await cas("elle se range dans la fiche du client, et ouvre SON PDF", async () => {
    await page.goto(`${BASE}/clients/${facture.client_id}`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="registre"]:text-is("Factures")').click();
    const panneau = page.locator('[role="tabpanel"]:not([hidden])');
    const pieces = panneau.locator('[data-atlas="piece"]');
    assert.equal(await pieces.count(), 1, `${await pieces.count()} facture(s) dans la fiche de ce client neuf`);
    await pieces.first().click();
    const ouvrir = page.locator('[data-atlas="piece-ouvrir"]');
    await ouvrir.waitFor({ state: "visible", timeout: 20_000 });
    const href = (await ouvrir.getAttribute("href")) ?? "";
    const vise = fichierDemandeALaVisionneuse(href) ?? href;
    assert.equal(vise, `/api/factures/${facture.id}/pdf`, `la pièce ouvre ${href}`);
  });

  // ─── Une mairie : Chorus Pro, jamais un PDF partagé ──────────────────────
  // Une facture à une collectivité se dépose sur chorus-pro.gouv.fr (ses choix
  // du 22 octobre 2026) : « Envoyer en PDF » la dirait partie alors qu'elle
  // n'est nulle part où elle doit être.
  const mairie = await factureNeuve(page, `Mairie de Rochefort ${Date.now()}`);
  await cas("une mairie garde « Télécharger », et l'appui n'arrête rien", async () => {
    assert.match(await lire(), /^Télécharger$/, `la pastille d'une mairie dit « ${await lire()} »`);
    const descente = page.waitForEvent("download", { timeout: 60_000 });
    await pastille.click();
    assert.ok(await descente.catch(() => null), "l'appui n'a fait descendre aucun fichier");
    const { rows } = await pool.query<{ statut: string }>(`SELECT statut FROM factures WHERE chantier_id = $1`, [mairie]);
    assert.equal(rows[0]?.statut, "brouillon", "télécharger la facture d'une mairie l'a arrêtée");
  });

  console.log(
    echecs === 0
      ? `\n✅ Envoyer en PDF — ${reussis} réussi(s), 0 échec.`
      : `\n❌ Envoyer en PDF — ${echecs} échec(s).`
  );
  await navigateur.close();
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => undefined);
  process.exit(1);
});
