import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { devices } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { factureNeuve } from "./_facture-neuve-e2e";
import { ADRESSE } from "./_adresse";
import { serre, texteDuPdf } from "./_simulation-du-dossier";
import { facturesAvecPaiements, noterPaiement, retirerPaiement } from "../src/server/repositories/paiements-facture";
import { jourDuPatron } from "./_jour-e2e";

/**
 * CE QUE L'ARTISAN FACTURE, par la porte d'entrée (`CLAUDE.md` §5 quater) —
 * ses choix du 27 décembre 2026 sur `appli/soignee/ce-que-vous-facturez.html`.
 *
 *   1. sans réponse dans Mon entreprise, « Envoyer en PDF » ne part pas : la
 *      liste dit « Ce que vous facturez » (son choix B) ;
 *   2. « Compléter » mène à Mon entreprise ; il y touche « Les deux », puis
 *      « Le mois où j'envoie la facture » (l'option pour les débits) ;
 *   3. sur la facture, la carte « Cette facture » paraît, « Prestations »
 *      d'office (son choix A) ; il touche « Les deux » ;
 *   4. « Envoyer en PDF » : la facture part, son papier porte « Opérations :
 *      Livraisons de biens et prestations de services », la plus longue, et
 *      la mention des débits, que porte une facture où il y a des prestations
 *      (le papier proposé) ; la ligne garde ce qui était vrai ce jour-là ;
 *   5. la facture partie n'offre plus la carte.
 *
 * Et la TVA d'une vente (sa réponse A du 27 décembre 2026) : « Des ventes de
 * biens » ne laisse qu'une ligne cochée, « Les deux » titre le choix pour les
 * prestations ; sur la facture, la phrase sous « Envoyer » suit la carte ; une
 * vente au règlement retiré n'est ni barrée dans TVA collectée, ni en attente
 * dans Ma TVA.
 *
 * Le réglage et l'option du compte de démonstration sont rendus à la fin,
 * même sur un échec : d'autres suites lisent ceux du jeu de démonstration.
 */

const BASE = ADRESSE;
const DEBITS = "Option pour le paiement de la taxe d'après les débits.";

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

/** Attend que la base dise ce que l'écran vient d'écrire. */
async function enBase<T>(lire: () => Promise<T>, attendu: T): Promise<T> {
  let lu = await lire();
  for (let essai = 0; essai < 40 && lu !== attendu; essai++) {
    await new Promise((r) => setTimeout(r, 250));
    lu = await lire();
  }
  return lu;
}

async function main() {
  console.log("=== Ce que vous facturez, de Mon entreprise jusqu'au papier ===\n");
  const { rows: demo } = await pool.query<{ id: string; reglage: string | null; exigibilite: string }>(
    `SELECT e.id, e.ce_que_vous_facturez AS reglage, e.tva_exigibilite AS exigibilite FROM entreprises e
       JOIN membres_entreprise m ON m.entreprise_id = e.id
       JOIN users u ON u.id = m.utilisateur_id
      WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  const entreprise = demo[0];
  if (!entreprise) throw new Error("le compte de démonstration n'a pas d'entreprise : la suite ne peut rien éprouver");
  const lireEntreprise = async () =>
    (
      await pool.query<{ reglage: string | null; exigibilite: string }>(
        `SELECT ce_que_vous_facturez AS reglage, tva_exigibilite AS exigibilite FROM entreprises WHERE id = $1`,
        [entreprise.id]
      )
    ).rows[0];

  const navigateur = await lancerNavigateur();
  try {
    // L'état de départ de son choix B : rien de répondu.
    await pool.query(`UPDATE entreprises SET ce_que_vous_facturez = NULL, tva_exigibilite = 'encaissements' WHERE id = $1`, [entreprise.id]);

    const contexte = await navigateur.newContext({ ...devices["iPhone 13"], acceptDownloads: true });
    const page = await contexte.newPage();
    await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

    const chantierId = await factureNeuve(page, `Domaine Témoin ${Date.now()}`);
    const { rows: avant } = await pool.query<{ id: string; numero: string }>(
      `SELECT id, numero_commercial AS numero FROM factures WHERE chantier_id = $1`,
      [chantierId]
    );
    const facture = avant[0];
    if (!facture) throw new Error("aucune facture créée pour ce chantier : la suite ne peut rien éprouver");
    const lireFacture = async () =>
      (
        await pool.query<{ statut: string; categorie: string | null; reglage: string | null; debits: boolean | null }>(
          `SELECT statut, categorie_operations AS categorie, entreprise_ce_que_vous_facturez AS reglage,
                  entreprise_tva_sur_les_debits AS debits
             FROM factures WHERE id = $1`,
          [facture.id]
        )
      ).rows[0];

    await cas("sans réponse, « Envoyer en PDF » ne part pas : la liste dit « Ce que vous facturez »", async () => {
      await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
      assert.equal(await page.locator('[data-atlas="cette-facture"]').count(), 0, "la carte paraît sans réglage « Les deux »");
      await page.locator('[data-atlas="telecharger-facture"]').click();
      const liste = page.locator('[data-atlas="mentions-manquantes"]');
      await liste.waitFor({ timeout: 30_000 });
      assert.match((await liste.innerText()).replace(/\s+/g, " "), /Ce que vous facturez/);
      assert.equal((await lireFacture())?.statut, "brouillon", "la facture est partie sans la réponse");
    });

    await cas("« Compléter » mène à Mon entreprise, où il touche « Les deux » et les débits", async () => {
      await page.locator('[data-atlas="completer-ce-que-vous-facturez"]').click();
      await page.waitForURL((u) => u.pathname === "/reglages/identite", { timeout: 30_000 });
      const reglage = page.locator('[data-atlas="ce-que-vous-facturez"]');
      await reglage.waitFor({ timeout: 30_000 });
      // Son choix B : rien de coché d'office.
      assert.equal(await reglage.locator('[role="radio"][aria-checked="true"]').count(), 0, "un choix est coché d'office");
      await page.locator('[data-atlas="vous-facturez-les_deux"]').click();
      assert.equal((await enBase(async () => (await lireEntreprise())?.reglage, "les_deux")), "les_deux");
      await page.getByRole("radio", { name: /Le mois où j'envoie la facture/ }).click();
      assert.equal((await enBase(async () => (await lireEntreprise())?.exigibilite, "debits")), "debits");
    });

    // Sa réponse A du 27 décembre 2026 (`appli/soignee/tva-d-une-vente.html`).
    const exigible = page.locator('[aria-label="Quand ma TVA devient exigible"]');
    await cas("« Des ventes de biens » : une seule ligne cochée, « Le mois de la facture » ; « Les deux » rend le choix, titré pour les prestations", async () => {
      assert.ok(await page.getByText("Je reverse la TVA de mes prestations").isVisible(), "chez qui fait les deux, le titre ne dit pas les prestations");
      await page.locator('[data-atlas="vous-facturez-biens"]').click();
      assert.equal((await enBase(async () => (await lireEntreprise())?.reglage, "biens")), "biens");
      await page.locator('[data-atlas="tva-d-une-vente"]').waitFor({ timeout: 30_000 });
      const rangees = exigible.locator('[role="radio"]');
      assert.equal(await rangees.count(), 1, "une vente propose encore un choix");
      assert.equal(await rangees.first().getAttribute("aria-checked"), "true");
      assert.match((await rangees.first().innerText()).replace(/\s+/g, " "), /Le mois de la facture Ou celui de l'acompte, s'il est payé avant\./);
      assert.equal(await page.locator('[data-atlas="ecart-des-regimes"]').count(), 0, "l'écart des régimes reste sans choix à faire");
      await rangees.first().click();
      assert.equal((await lireEntreprise())?.exigibilite, "debits", "toucher la ligne a changé le réglage");

      await page.locator('[data-atlas="vous-facturez-les_deux"]').click();
      assert.equal((await enBase(async () => (await lireEntreprise())?.reglage, "les_deux")), "les_deux");
      await page.getByText("Je reverse la TVA de mes prestations").waitFor({ timeout: 30_000 });
      assert.equal(await page.locator('[data-atlas="tva-d-une-vente"]').count(), 0);
      assert.equal(await exigible.locator('[role="radio"]').count(), 2);
      assert.equal(await page.getByRole("radio", { name: /Le mois où j'envoie la facture/ }).getAttribute("aria-checked"), "true", "le réglage écrit n'est pas revenu");
    });

    await cas("la carte « Cette facture » paraît, « Prestations » d'office ; il touche « Les deux »", async () => {
      await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
      const carte = page.locator('[data-atlas="cette-facture"]');
      await carte.waitFor({ timeout: 30_000 });
      assert.equal(await page.locator('[data-atlas="cette-facture-prestations"]').getAttribute("aria-pressed"), "true");
      await page.locator('[data-atlas="cette-facture-les-deux"]').click();
      assert.equal((await enBase(async () => (await lireFacture())?.categorie ?? null, "les_deux")), "les_deux");
      assert.equal(await page.locator('[data-atlas="cette-facture-les-deux"]').getAttribute("aria-pressed"), "true");
    });

    await cas("aux encaissements, la phrase sous « Envoyer » suit la carte : une vente entre dans la TVA, une prestation attend le paiement", async () => {
      await page.goto(`${BASE}/reglages/identite`, { waitUntil: "networkidle" });
      await page.getByRole("radio", { name: /Le mois où mon client me paie/ }).click();
      assert.equal((await enBase(async () => (await lireEntreprise())?.exigibilite, "encaissements")), "encaissements");
      await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
      const phrase = page.getByText(/vous l.arrêtez :/);
      await page.locator('[data-atlas="cette-facture-biens"]').click();
      assert.equal((await enBase(async () => (await lireFacture())?.categorie ?? null, "biens")), "biens");
      assert.match(await phrase.innerText(), /elle entre dans votre TVA/, "une vente attendrait le paiement");
      await page.locator('[data-atlas="cette-facture-prestations"]').click();
      assert.equal((await enBase(async () => (await lireFacture())?.categorie ?? null, "prestations")), "prestations");
      assert.match(await phrase.innerText(), /le jour où votre client vous paiera/);
      // L'état que la suite attend ensuite : « Les deux » sur la facture, les débits.
      await page.locator('[data-atlas="cette-facture-les-deux"]').click();
      assert.equal((await enBase(async () => (await lireFacture())?.categorie ?? null, "les_deux")), "les_deux");
      await page.goto(`${BASE}/reglages/identite`, { waitUntil: "networkidle" });
      await page.getByRole("radio", { name: /Le mois où j'envoie la facture/ }).click();
      assert.equal((await enBase(async () => (await lireEntreprise())?.exigibilite, "debits")), "debits");
      await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="cette-facture"]').waitFor({ timeout: 30_000 });
    });

    let texte = "";
    await cas("« Envoyer en PDF » : la facture part avec ce qui était vrai ce jour-là", async () => {
      const descente = page.waitForEvent("download", { timeout: 90_000 });
      await page.locator('[data-atlas="telecharger-facture"]').click();
      const fichier = await descente;
      texte = serre(await texteDuPdf(new Uint8Array(readFileSync(await fichier.path()))));
      const lue = await lireFacture();
      assert.deepEqual(
        { statut: lue?.statut, categorie: lue?.categorie, reglage: lue?.reglage, debits: lue?.debits },
        { statut: "emise", categorie: "les_deux", reglage: "les_deux", debits: true }
      );
    });

    await cas("le papier porte « Opérations : Livraisons de biens et prestations de services » et la mention des débits", async () => {
      assert.ok(texte, "pas de PDF à lire");
      assert.ok(texte.includes(serre("Opérations")), "pas de ligne « Opérations »");
      assert.ok(texte.includes(serre("Livraisons de biens et prestations de services")), "la catégorie n'est pas imprimée en entier");
      assert.ok(!texte.includes(serre("Prestations de services")), "la catégorie d'office est imprimée malgré « Les deux »");
      assert.ok(texte.includes(serre(DEBITS)), "la mention des débits n'est pas imprimée");
    });

    await cas("la facture partie n'offre plus la carte", async () => {
      await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="lignes-de-la-facture"]').waitFor({ timeout: 30_000 });
      assert.equal(await page.locator('[data-atlas="cette-facture"]').count(), 0);
    });

    // La trouvaille 1 de la revue du second temps, jusqu'à Ma TVA : seuls les
    // règlements qui avaient fait le relevé s'y lisent barrés, et seules les
    // factures dont la TVA attend le paiement restent en attente.
    await cas("une vente payée puis son règlement retiré : TVA collectée ne la barre pas, Ma TVA ne la garde pas en attente", async () => {
      await pool.query(`UPDATE entreprises SET tva_exigibilite = 'encaissements' WHERE id = $1`, [entreprise.id]);
      const nom = `Pépinière Témoin ${Date.now()}`;
      const venteChantier = await factureNeuve(page, nom);
      const lireVente = async () =>
        (
          await pool.query<{ id: string; statut: string; categorie: string | null; ttc: string }>(
            `SELECT id, statut, categorie_operations AS categorie, total_ttc AS ttc FROM factures WHERE chantier_id = $1`,
            [venteChantier]
          )
        ).rows[0];
      await page.goto(`${BASE}/chantiers/${venteChantier}/facture`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="cette-facture-biens"]').click();
      assert.equal((await enBase(async () => (await lireVente())?.categorie ?? null, "biens")), "biens");
      const descente = page.waitForEvent("download", { timeout: 90_000 });
      await page.locator('[data-atlas="telecharger-facture"]').click();
      await descente;
      const vente = await lireVente();
      assert.equal(vente?.statut, "emise", "la vente n'est pas partie");

      const { rows: moi } = await pool.query<{ id: string }>(`SELECT id FROM users WHERE email = 'demo@atlas.local'`);
      const ctx = { utilisateurId: moi[0]!.id, entrepriseId: entreprise.id };
      const note = await noterPaiement(ctx, vente!.id, { date: jourDuPatron(), montant: vente!.ttc, moyen: "virement" });
      assert.equal(note.ok, true, JSON.stringify(note));
      const paiement = (await facturesAvecPaiements(ctx)).find((f) => f.id === vente!.id)?.paiements[0];
      assert.ok(paiement, "le règlement n'est pas noté");
      assert.equal(await retirerPaiement(ctx, paiement.id), null);

      await page.goto(`${BASE}/termines/tva/collectee`, { waitUntil: "networkidle" });
      assert.ok((await page.locator('[data-atlas="ouvrir-la-facture"]', { hasText: nom }).count()) > 0, "la vente n'est pas au relevé à sa facture");
      assert.equal(await page.locator('[data-atlas="retires-du-releve"] li', { hasText: nom }).count(), 0, "le règlement retiré d'une vente se lit comme s'il avait fait baisser le mois");

      await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
      const toutes = page.locator('[data-atlas="voir-toutes-en-attente"]');
      if ((await toutes.count()) > 0) await toutes.click();
      const enAttente = page.locator("li", { has: page.locator('[data-atlas="solder-la-facture"]') });
      assert.equal(await enAttente.filter({ hasText: nom }).count(), 0, "Ma TVA garde en attente une vente déjà au relevé");
    });
  } finally {
    await navigateur.close();
    await pool.query(`UPDATE entreprises SET ce_que_vous_facturez = $1, tva_exigibilite = $2 WHERE id = $3`, [
      entreprise.reglage,
      entreprise.exigibilite,
      entreprise.id,
    ]);
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} Ce que vous facturez : ${reussis} réussi(s), ${echecs} échec(s).`);
  await pool.end();
  process.exit(echecs > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
