import assert from "node:assert/strict";
import { devices } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE, ACCUEIL_EXACT } from "./_adresse";
import { fichierDemandeALaVisionneuse } from "../src/lib/visionneuse-pdf";

/**
 * WhatsApp, de bout en bout, comme le SMS et l'e-mail.
 *
 * *Le patron, le 15 décembre 2026 :* **« si l'utilisateur envoie le devis via
 * WhatsApp par exemple, il faut que l'appli l'enregistre comme un devis
 * envoyé […] que le devis aille se ranger dans la catégorie du client »**, puis
 * **« je veux que tout fonctionne du premier coup. Comme avec le SMS ou le mail
 * envoyé. »**
 *
 * Cette suite rejoue SON chemin, pas une porte de service (`CLAUDE.md`
 * §5 quater) : il choisit WhatsApp en créant le chantier, envoie le devis,
 * retrouve le devis dans la fiche de son client, puis envoie la facture.
 * Chaque étape se juge sur ce qui s'ouvre ET sur ce que la base retient : un
 * lien juste sur un registre faux, ou l'inverse, serait la moitié du travail.
 *
 * **Ce qu'elle ne prouve PAS :** que WhatsApp s'ouvre sur son téléphone. Aucun
 * navigateur d'ici n'a l'application ; on lit l'adresse touchée pour lui.
 */

const BASE = ADRESSE;
/** Le numéro tapé, et ce que WhatsApp doit en recevoir : indicatif, sans le 0. */
const TELEPHONE = "07 11 22 33 44";
const INTERNATIONAL = "33711223344";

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

async function main() {
  console.log("=== WhatsApp, comme le SMS et l'e-mail ===\n");

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...devices["iPhone 13"] });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

  // ─── 1. Le chantier, client joint par WhatsApp ───────────────────────────
  // Son propre chantier : une suite qui emprunte l'état d'une autre gagne seule
  // et tombe en batterie (`test-envoyer-la-facture-e2e.ts`).
  const nomClient = `WhatsApp ${Date.now()}`;
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.getByLabel(/Nom du client/i).fill(nomClient);
  await page.fill('input[placeholder="06 12 34 56 78"]', TELEPHONE);
  // Un numéro ET une adresse : c'est le cas où la feuille « Prévenir » de
  // l'ancien IBAN porte ses trois canaux côte à côte (section 5).
  await page.fill('input[placeholder="bernard@exemple.fr"]', "whatsapp@exemple.fr");
  // L'adresse du chantier est une mention de la facture : sans elle, l'émission
  // refuse (242 nonies A, I-2°).
  await page.fill('[placeholder="12 rue des Lilas, Nantes"]', "10 rue des Lilas, Nantes");

  await cas("à la création, la capsule WhatsApp est là et se choisit", async () => {
    const capsule = page.locator('[data-atlas="canal-whatsapp"]');
    assert.equal(await capsule.count(), 1, "aucune capsule WhatsApp à la création du chantier");
    assert.equal(await capsule.isDisabled(), false, "WhatsApp reste inerte alors que le numéro est tapé");
    await capsule.click();
    assert.equal(await capsule.getAttribute("aria-pressed"), "true", "WhatsApp touché n'est pas retenu");
  });

  const chantierId = await creerPuisFiche(page, BASE);
  const { rows: chantier } = await pool.query<{ client_id: string; canal: string | null }>(
    `SELECT ch.client_id, cl.canal_communication AS canal
       FROM chantiers ch JOIN clients cl ON cl.id = ch.client_id
      WHERE ch.id = $1`,
    [chantierId]
  );
  const clientId = chantier[0]?.client_id;

  await cas("la fiche du client retient WhatsApp comme canal convenu", async () => {
    assert.ok(clientId, "le chantier n'est rattaché à aucun client");
    assert.equal(chantier[0].canal, "whatsapp", `canal enregistré : ${chantier[0].canal}`);
  });

  // ─── 2. Le devis part par WhatsApp ───────────────────────────────────────
  await page.goto(`${BASE}/chantiers/${chantierId}/devis-complet`, { waitUntil: "networkidle" });
  await page.waitForSelector("text=Total TTC", { timeout: 60_000 });
  await page.getByLabel("Description 1").fill("Taille d'une haie de laurier");
  await page.getByLabel("Prix unitaire 1").fill("850");
  await page.getByLabel("Description 1").click();
  await page.waitForTimeout(1200);
  await page.goto(`${BASE}/chantiers/${chantierId}/devis-complet`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Choisir la date" }).click();
  await page.waitForSelector('[data-atlas="invite-dates"]', { timeout: 30_000 });
  await page.getByRole("button", { name: "Envoyer le devis" }).click();
  await page.waitForURL(ACCUEIL_EXACT, { timeout: 30_000 });

  await cas("l'appui ouvre WhatsApp, vers son numéro, le lien du devis dans le texte", async () => {
    // Le lien touché pour lui reste dans le document (`ouvrirAdresse`) : c'est
    // la seule trace lisible de l'ouverture.
    const porte = page.locator("a[data-transmission-directe]");
    await porte.waitFor({ state: "attached", timeout: 30_000 });
    const adresse = (await porte.getAttribute("href")) ?? "";
    assert.ok(
      adresse.startsWith(`whatsapp://send?phone=${INTERNATIONAL}&text=`),
      `l'appui a ouvert « ${adresse.slice(0, 50)} » au lieu de WhatsApp vers ${INTERNATIONAL}`
    );
    assert.ok(decodeURIComponent(adresse).includes("/devis/"), "le message ne porte pas le lien du devis");
  });

  const { rows: envoi } = await pool.query<{ devis_id: string; statut: string; canal: string }>(
    `SELECT d.id AS devis_id, d.statut, e.canal
       FROM devis d JOIN envois_devis e ON e.devis_id = d.id
      WHERE d.chantier_id = $1
      ORDER BY e.expire_at DESC LIMIT 1`,
    [chantierId]
  );

  await cas("le devis est ENVOYÉ, et le registre dit WhatsApp", async () => {
    assert.ok(envoi[0], "aucun envoi enregistré pour ce devis");
    assert.equal(envoi[0].statut, "envoye", `le devis est « ${envoi[0].statut} », pas envoyé`);
    assert.equal(envoi[0].canal, "whatsapp", `le registre dit « ${envoi[0].canal} »`);
  });

  // ─── 3. Le devis se range dans la fiche du client ────────────────────────
  // Sa crainte, mot pour mot : *« elle ne le rangera pas dans la catégorie des
  // clients. Et si, ça c'est grave en fait. »*
  await cas("le devis se range dans la fiche du client, et ouvre SON PDF", async () => {
    await page.goto(`${BASE}/clients/${clientId}`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="registre"]:text-is("Devis")').click();
    const panneau = page.locator('[role="tabpanel"]:not([hidden])');
    const pieces = panneau.locator('[data-atlas="piece"]');
    assert.equal(await pieces.count(), 1, `${await pieces.count()} devis dans la fiche de ce client neuf`);
    await pieces.first().click();
    const ouvrir = page.locator('[data-atlas="piece-ouvrir"]');
    await ouvrir.waitFor({ state: "visible", timeout: 20_000 });
    const href = (await ouvrir.getAttribute("href")) ?? "";
    const vise = fichierDemandeALaVisionneuse(href) ?? href;
    assert.equal(vise, `/api/devis/${envoi[0]?.devis_id}/pdf`, `la pièce ouvre ${href}`);
    await page.getByRole("button", { name: "Annuler" }).click();
  });

  // ─── 4. La facture part par WhatsApp ─────────────────────────────────────
  await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
  const creer = page.getByRole("button", { name: /Créer la facture/i });
  if (await creer.count()) await creer.click();
  await page.waitForSelector('[data-atlas="envoyer-la-facture"]', { timeout: 60_000 });

  await cas("sur la facture, WhatsApp est le canal retenu", async () => {
    const capsule = page.locator('[data-atlas="canal-whatsapp"]');
    assert.equal(await capsule.count(), 1, "aucune capsule WhatsApp sur la facture");
    assert.equal(await capsule.getAttribute("aria-pressed"), "true", "le canal convenu n'est pas celui retenu");
  });

  await cas("un appui : la facture est arrêtée, WhatsApp s'ouvre, le registre dit WhatsApp", async () => {
    // Le lien du devis, touché plus haut, ne doit pas être pris pour celui-ci.
    await page.evaluate(() => document.querySelectorAll("a[data-transmission-directe]").forEach((a) => a.remove()));
    await page.locator('[data-atlas="envoyer-la-facture"]').click();
    const porte = page.locator("a[data-transmission-directe]");
    await porte.waitFor({ state: "attached", timeout: 30_000 });
    const adresse = (await porte.getAttribute("href")) ?? "";
    assert.ok(
      adresse.startsWith(`whatsapp://send?phone=${INTERNATIONAL}&text=`),
      `l'appui a ouvert « ${adresse.slice(0, 50)} » au lieu de WhatsApp vers ${INTERNATIONAL}`
    );
    assert.ok(decodeURIComponent(adresse).includes("/factures/"), "le message ne porte pas le lien de la facture");

    const { rows } = await pool.query<{ statut: string; canal: string | null }>(
      `SELECT f.statut, e.canal
         FROM factures f LEFT JOIN envois_factures e ON e.facture_id = f.id
        WHERE f.chantier_id = $1
        ORDER BY e.envoye_at DESC NULLS LAST LIMIT 1`,
      [chantierId]
    );
    assert.equal(rows[0]?.statut, "emise", "la facture n'a pas été arrêtée");
    assert.equal(rows[0]?.canal, "whatsapp", `le registre de la facture dit « ${rows[0]?.canal} »`);
  });

  // ─── 5. L'IBAN change : on le prévient par WhatsApp ──────────────────────
  // La feuille « Prévenir » porte un bouton par canal joignable. Le 15 décembre
  // 2026, le troisième a fait passer « Envoyer par SMS » sur deux lignes à
  // 390 px : vu sur la capture, jamais par un test. On mesure donc la rangée.
  const { rows: entreprise } = await pool.query<{ id: string; iban: string | null }>(
    `SELECT e.id, e.iban FROM entreprises e JOIN chantiers ch ON ch.entreprise_id = e.id WHERE ch.id = $1`,
    [chantierId]
  );
  const NOUVEL_IBAN = "FR76 3000 6000 0112 3456 7890 189";
  await pool.query(`UPDATE entreprises SET iban = $1 WHERE id = $2`, [NOUVEL_IBAN, entreprise[0].id]);
  try {
    await page.goto(`${BASE}/reglages/identite`, { waitUntil: "networkidle" });
    const ligne = page.locator("li", { hasText: nomClient });
    await ligne.getByRole("button", { name: "Prévenir" }).click();
    const feuille = page.locator(".atlas-feuille");
    await feuille.waitFor({ state: "visible", timeout: 20_000 });
    const canaux = feuille.getByRole("button", { name: /(SMS|WhatsApp|e-mail)$/ });

    await cas("la feuille « Prévenir » : trois canaux, chacun sur UNE ligne", async () => {
      assert.equal(await canaux.count(), 3, `${await canaux.count()} canaux pour un client qui a numéro et adresse`);
      // Son iPhone, puis le plus étroit des téléphones courants : l'appli sert
      // tous les artisans, et 360 px est la largeur d'un petit Android.
      const ecran = page.viewportSize();
      try {
        for (const largeur of [390, 360]) {
          await page.setViewportSize({ width: largeur, height: ecran?.height ?? 664 });
          await page.waitForTimeout(300);
          const boites = await canaux.evaluateAll((els) =>
            els.map((el) => ({ texte: el.textContent ?? "", haut: el.getBoundingClientRect().height }))
          );
          // 48 px : un libellé, son espacement. Une seconde ligne en ajoute vingt.
          for (const b of boites) {
            assert.ok(b.haut > 0, `« ${b.texte} » n'a aucune hauteur : rien n'a été mesuré`);
            assert.ok(b.haut <= 56, `à ${largeur} px, « ${b.texte} » tient sur deux lignes (${Math.round(b.haut)} px)`);
          }
        }
      } finally {
        if (ecran) await page.setViewportSize(ecran);
      }
    });

    await cas("« Par WhatsApp » ouvre WhatsApp vers son numéro, le nouvel IBAN dans le texte", async () => {
      await page.evaluate(() => document.querySelectorAll("a[data-transmission-directe]").forEach((a) => a.remove()));
      await feuille.getByRole("button", { name: /WhatsApp$/ }).click();
      const porte = page.locator("a[data-transmission-directe]");
      await porte.waitFor({ state: "attached", timeout: 20_000 });
      const adresse = (await porte.getAttribute("href")) ?? "";
      assert.ok(
        adresse.startsWith(`whatsapp://send?phone=${INTERNATIONAL}&text=`),
        `l'appui a ouvert « ${adresse.slice(0, 50)} » au lieu de WhatsApp vers ${INTERNATIONAL}`
      );
      assert.ok(decodeURIComponent(adresse).includes(NOUVEL_IBAN), "le message ne porte pas le nouvel IBAN");
      await ligne.waitFor({ state: "detached", timeout: 20_000 });
    });
  } finally {
    // L'IBAN du compte de démonstration appartient aux autres suites.
    await pool.query(`UPDATE entreprises SET iban = $1 WHERE id = $2`, [entreprise[0].iban, entreprise[0].id]);
  }

  await contexte.close();
  await navigateur.close();
  await pool.end();

  console.log(
    echecs === 0
      ? `\n✅ WhatsApp de bout en bout — ${reussis} réussis, 0 échec.\n`
      : `\n❌ WhatsApp de bout en bout — ${echecs} échec(s).\n`
  );
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => undefined);
  process.exit(1);
});
