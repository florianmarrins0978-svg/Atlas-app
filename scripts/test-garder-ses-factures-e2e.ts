import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { Pool } from "pg";
import { ADRESSE } from "./_adresse";

/**
 * GARDER SES FACTURES AU DÉPART, LE GESTE DU PATRON (planche
 * `appli/soignee/garder-ses-factures.html`, validée le 1er décembre 2026).
 *
 * Par la porte qu'il prend, lui : Réglages, Mes données, Fermer mon compte.
 * L'écran ne change pas ; la feuille « Vos factures » monte au toucher du
 * bouton, rien n'y est choisi d'avance, et la fermeture attend la réponse.
 * Le contrôle vérifie en BASE ce que le geste a posé, pas seulement l'écran :
 * un bouton qui dirait « fermé » sans rien écrire serait vert ici sinon.
 *
 * Le compte de démonstration est remis ouvert à la fin, quoi qu'il arrive :
 * fermé, il serait en lecture seule pour les suites suivantes.
 */

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const BASE = ADRESSE;
const CAPTURES = process.env.CAPTURES_E2E ?? "/tmp/captures-atlas";

let echecs = 0;
async function cas(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...ECRAN_DU_PATRON });
  const page = await contexte.newPage();
  mkdirSync(CAPTURES, { recursive: true });

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

  const { rows: demo } = await pool.query(
    `SELECT m.entreprise_id FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  assert.ok(demo[0]?.entreprise_id, "le compte de démonstration est absent : la base n'est pas amorcée");
  const entrepriseId: string = demo[0].entreprise_id;
  const remettreOuvert = () =>
    pool.query(
      `UPDATE entreprises SET fermeture_demandee_le = NULL, fermeture_le = NULL, reste_efface_le = NULL, prevenu_le = NULL,
              factures_au_depart = NULL, factures_au_depart_le = NULL, factures_au_depart_par = NULL, factures_au_depart_phrase = NULL
        WHERE id = $1`,
      [entrepriseId]
    );
  const lireLaReponse = async () =>
    (
      await pool.query<{ fermeture: Date | null; reponse: string | null; phrase: string | null }>(
        `SELECT fermeture_le AS fermeture, factures_au_depart AS reponse, factures_au_depart_phrase AS phrase FROM entreprises WHERE id = $1`,
        [entrepriseId]
      )
    ).rows[0]!;

  await remettreOuvert();
  // Sans ligne d'abonnement, la fermeture prend effet tout de suite et rien ne
  // part chez le prestataire de paiement : le geste se joue en entier ici.
  await pool.query(`DELETE FROM abonnements WHERE entreprise_id = $1`, [entrepriseId]);

  try {
    await cas("l'écran ne change pas : la question n'y est pas avant le toucher", async () => {
      await page.goto(`${BASE}/reglages/donnees/fermer`, { waitUntil: "networkidle" });
      assert.match(await page.locator("main").innerText(), /Reste dix ans/i);
      assert.equal(await page.locator('[data-atlas="vos-factures"]').count(), 0);
    });

    await cas("« Fermer mon compte » fait monter « Vos factures », rien de choisi d'avance", async () => {
      await page.locator('[data-atlas="fermer-mon-compte"]').click();
      const feuille = page.locator('[data-atlas="vos-factures"]');
      await feuille.waitFor({ timeout: 10_000 });
      assert.equal(await page.locator('[data-atlas="factures-garder"]').getAttribute("aria-checked"), "false");
      assert.equal(await page.locator('[data-atlas="factures-effacer"]').getAttribute("aria-checked"), "false");
      assert.equal(await page.locator('[data-atlas="confirmer-fermeture"]').getAttribute("aria-disabled"), "true");
      await page.screenshot({ path: `${CAPTURES}/vos-factures-sans-reponse.png` });
    });

    await cas("sans réponse, le bouton dit pourquoi, et RIEN ne se ferme en base", async () => {
      // Pâle (aria-disabled) : Playwright n'y touche pas sans force, le patron si.
      await page.locator('[data-atlas="confirmer-fermeture"]').click({ force: true });
      await page.getByText("Choisissez d'abord pour vos factures.").waitFor({ timeout: 5_000 });
      await page.waitForTimeout(800);
      assert.equal((await lireLaReponse()).fermeture, null, "le compte s'est fermé sans réponse");
    });

    await cas("« Les effacer » s'allume et dit le jour, puis la fermeture part avec sa réponse", async () => {
      await page.locator('[data-atlas="factures-effacer"]').click();
      assert.equal(await page.locator('[data-atlas="factures-effacer"]').getAttribute("aria-checked"), "true");
      assert.match(await page.locator('[data-atlas="ligne-du-choix"]').innerText(), /^Effacées le .+\. Téléchargez-les avant\.$/);
      await page.screenshot({ path: `${CAPTURES}/vos-factures-effacer.png` });
      await page.locator('[data-atlas="confirmer-fermeture"]').click();
      // La fermeture demande une preuve récente : il retape son mot de passe.
      const preuve = page.locator('[data-atlas="demander-preuve"]');
      await Promise.race([
        preuve.waitFor({ timeout: 10_000 }),
        page.locator('[data-atlas="compte-ferme"], [data-atlas="fermeture-programmee"]').first().waitFor({ timeout: 10_000 }),
      ]);
      if (await preuve.isVisible()) {
        // Le repère est posé sur le titre de la feuille, pas sur un conteneur.
        await page.getByLabel("Votre mot de passe").fill("demo1234");
        await page.locator('[data-atlas="prouver-identite"]').click();
      }
      await page.locator('[data-atlas="compte-ferme"], [data-atlas="fermeture-programmee"]').first().waitFor({ timeout: 15_000 });
      const r = await lireLaReponse();
      assert.ok(r.fermeture, "aucune fermeture posée en base");
      assert.equal(r.reponse, "effacer");
      assert.match(r.phrase ?? "", /^Vos factures : Les effacer\. Effacées le .+\. Téléchargez-les avant\.$/);
    });

    await cas("fermé sur « effacer », l'écran ne promet plus dix ans", async () => {
      const texte = await page.locator("main").innerText();
      assert.match(texte, /Tout s'efface le/);
      assert.doesNotMatch(texte, /Reste dix ans/i);
      await page.screenshot({ path: `${CAPTURES}/ferme-tout-s-efface.png`, fullPage: true });
    });
  } finally {
    await remettreOuvert();
    await navigateur.close();
    await pool.end();
  }
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  process.exit(1);
});
