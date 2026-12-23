import assert from "node:assert/strict";
import type { Page } from "playwright";
import { ECRAN_DU_PATRON, lancerNavigateur } from "./e2e-browser";
import { allerALAnnee } from "./_choix-annee";
import { ADRESSE } from "./_adresse";
import { pool } from "../src/server/db/client";
import { jourIso } from "../src/lib/jour";
import { creerAchatTva, noterLaFacturePayee } from "../src/server/repositories/achats-tva";
import { arreterLeDossier } from "../src/server/dossier-comptable";
import { listerDossiers } from "../src/server/repositories/dossiers-comptables";
import { creerLienComptable, dossierParJeton, poserVerdictParJeton } from "../src/server/repositories/verification-comptable";
import { effacerLesDossiers } from "./_effacer-les-dossiers";

/**
 * « PAS ENCORE PAYÉ », PAR SES GESTES (sa demande du 23 décembre 2026) :
 *
 *   1. la feuille d'un achat a le bouton sous les quatre moyens, et il suffit
 *      pour ajouter ; il disparaît sous une facture autoliquidée ;
 *   2. l'achat attend sous « À payer » de son dossier et dans Ma TVA, sans
 *      rien bloquer, celui d'un dossier déjà arrêté compris ;
 *   3. « Je l'ai payé », un moyen, « Enregistrer » : il quitte « À payer » ;
 *   4. son paiement rejeté par sa comptable se corrige par la même case ;
 *   5. sa ligne de banque, arrivée un mois après, la propose : il la prend, ou
 *      dit que ce n'est pas elle.
 *
 * Ce que les fichiers en disent : `test-facture-a-payer-db.ts`.
 */

const BASE = ADRESSE;
const MARQUE = "E2E-AP";
const POINT_P = `${MARQUE} Point P`;
const D_AVANT = `${MARQUE} Kiloutou`;
const REJETE = `${MARQUE} Cedeo`;
const A_LA_BANQUE = `${MARQUE} Rexel`;
/** Dans l'exercice du dossier en cours, qui part du 1er août 2025 : son aperçu s'y arrête. */
const PAYEE_LE = "2025-12-20";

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

async function main() {
  const { rows } = await pool.query(
    `SELECT m.entreprise_id AS entreprise, m.utilisateur_id AS utilisateur FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  assert.ok(rows[0], "le compte de démonstration est absent : la base n'est pas amorcée");
  const { entreprise, utilisateur } = rows[0] as { entreprise: string; utilisateur: string };
  const { rows: base } = await pool.query(`SELECT current_database() AS nom`);
  assert.match(base[0].nom, /^atlas_test/, "cette suite arrête et efface un dossier : elle refuse une autre base qu'une base d'essai");
  const ctx = { utilisateurId: utilisateur, entrepriseId: entreprise };
  const nettoyer = async () => {
    await effacerLesDossiers(`entreprise_id = $1 AND du IN ('2025-06-01', '2025-07-01')`, [entreprise]);
    await pool.query(`DELETE FROM mouvements_bancaires WHERE entreprise_id = $1 AND cle LIKE $2`, [entreprise, `${MARQUE}%`]);
    await pool.query(`DELETE FROM achats_tva WHERE entreprise_id = $1 AND fournisseur LIKE $2`, [entreprise, `${MARQUE}%`]);
  };
  await nettoyer();
  const lu = async (nom: string) =>
    (await pool.query(`SELECT id, a_payer, moyen_paiement, paye_le::text FROM achats_tva WHERE entreprise_id = $1 AND fournisseur = $2`, [entreprise, nom])).rows[0] as
      | { id: string; a_payer: boolean; moyen_paiement: string | null; paye_le: string | null }
      | undefined;
  const enBase = async (nom: string, comme: (a: NonNullable<Awaited<ReturnType<typeof lu>>>) => boolean) => {
    for (let essai = 0; essai < 60; essai++) {
      const a = await lu(nom);
      if (a && comme(a)) return a;
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`${nom} n'est jamais arrivé en base comme attendu : ${JSON.stringify(await lu(nom))}`);
  };

  // Juin 2025, arrêté : deux factures qui restaient à payer. L'une l'est en
  // juillet, arrêté aussi, et sa comptable rejette ce paiement.
  const due = async (fournisseur: string, jour: string, ttc = 96) =>
    (await creerAchatTva(ctx, { dateAchat: jour, fournisseur, totalTtc: ttc, tauxTva: 20, tvaTicket: ttc / 6, nature: "materiel", moyenPaiement: "pas_encore", saisie: "main" })).id;
  await due(D_AVANT, "2025-06-12");
  const rejete = await due(REJETE, "2025-06-14");
  const arreter = async (du: string, au: string) => {
    const r = await arreterLeDossier(ctx, { du, au, maintenant: new Date() });
    assert.ok(r.ok, `le dossier du ${du} ne s'arrête pas : ${!r.ok ? r.raison : ""}`);
    return (await listerDossiers(ctx)).find((d) => d.du === du)!.id;
  };
  await arreter("2025-06-01", "2025-06-30");
  assert.deepEqual(await noterLaFacturePayee(ctx, rejete, { moyen: "virement", jour: "2025-07-05" }), { ok: true });
  const lien = await creerLienComptable(ctx, await arreter("2025-07-01", "2025-07-31"), new Date());
  assert.ok(lien.ok);
  const jeton = (lien as { jeton: string }).jeton;
  assert.ok((await poserVerdictParJeton(jeton, rejete, "rejete", "C'était un chèque.")).ok);

  const navigateur = await lancerNavigateur();
  const page = await (await navigateur.newContext({ ...ECRAN_DU_PATRON })).newPage();
  try {
    await seConnecter(page);

    await test("la feuille porte « Pas encore payé » sous les quatre moyens, et il suffit pour ajouter", async () => {
      await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Écrire à la main" }).click();
      const f = page.locator('[data-atlas="ajouter-aux-achats"]').locator("xpath=..");
      await f.locator('input[placeholder="Station, magasin…"]').fill(POINT_P);
      await f.locator('[data-nature="materiel"]').click();
      await f.getByLabel("Total payé").fill("480,00");
      await f.getByLabel("Taux", { exact: true }).fill("20");
      const moyens = f.locator('[data-atlas="moyen-achat"] [data-moyen]');
      assert.deepEqual(await moyens.evaluateAll((l) => l.map((b) => (b as HTMLElement).dataset.moyen)).then((l) => l.at(-1)), "pas_encore");
      assert.equal(await moyens.count(), 5);
      const attente = f.locator('[data-moyen="pas_encore"]');
      assert.equal((await attente.innerText()).trim(), "Pas encore payé");
      await f.locator('[data-moyen="carte"]').click();
      await attente.click();
      assert.equal(await f.locator('[data-moyen="carte"]').getAttribute("aria-pressed"), "false", "deux réponses restent allumées");
      await f.locator('[data-atlas="ajouter-aux-achats"]').click();
      const a = await enBase(POINT_P, () => true);
      assert.deepEqual([a.a_payer, a.moyen_paiement], [true, null]);
    });

    await test("Ma TVA le dit sous l'achat, sans redemander comment il a été payé", async () => {
      const achat = page.locator('[data-atlas="ligne-achat"]', { hasText: POINT_P });
      await achat.locator('[data-atlas="je-l-ai-payee"]').waitFor({ timeout: 20_000 });
      assert.match(await achat.innerText(), /Pas encore payé/);
      assert.equal(await achat.locator('[data-atlas="paye-par-du-ticket"]').count(), 0);
    });

    const aPayer = (nom: string) => page.locator('[data-atlas="facture-a-payer"]', { hasText: nom });
    await test("son dossier les montre sous « À payer », celui d'un dossier arrêté compris, et rien n'attend à « À justifier »", async () => {
      await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
      await aPayer(POINT_P).waitFor({ timeout: 20_000 });
      assert.match(await aPayer(POINT_P).innerText(), /480,00\s€/);
      assert.match(await aPayer(D_AVANT).innerText(), /Ticket du 12 juin/);
      assert.equal(await aPayer(REJETE).count(), 0, "un achat payé en juillet se dit encore à payer");
      assert.equal(await page.locator('[data-atlas="a-regarder"] [data-atlas="ligne-a-regarder"]', { hasText: MARQUE }).count(), 0, "une facture à payer attend une réponse");
    });

    await test("« Je l'ai payé » : rien ne part sans le moyen, une date d'avant l'achat se refuse, « Annuler » referme", async () => {
      const carte = aPayer(POINT_P);
      assert.equal((await carte.locator('[data-atlas="je-l-ai-payee"]').innerText()).trim(), "Je l’ai payé");
      await carte.locator('[data-atlas="je-l-ai-payee"]').click();
      const enregistrer = carte.locator('[data-atlas="enregistrer-le-paiement"]');
      assert.equal(await enregistrer.isDisabled(), true, "un paiement sans moyen s'enregistre");
      assert.equal(await carte.locator('[data-moyen="pas_encore"]').count(), 0, "« Pas encore payé » se propose sous « Je l'ai payé »");
      assert.equal(await carte.getByLabel("Date du paiement").inputValue(), jourIso(new Date()));
      await carte.locator('[data-moyen="virement"]').click();
      await carte.getByLabel("Date du paiement").fill("2025-01-02");
      await enregistrer.click();
      await carte.getByRole("alert").waitFor({ timeout: 20_000 });
      assert.match(await carte.getByRole("alert").innerText(), /^Le paiement ne peut pas précéder l'achat, du /);
      await carte.getByRole("button", { name: "Annuler" }).click();
      await carte.locator('[data-atlas="je-l-ai-payee"]').waitFor();
      assert.equal((await lu(POINT_P))?.a_payer, true);
    });

    await test("le moyen choisi et enregistré, elle quitte « À payer », et l'autre y reste", async () => {
      const carte = aPayer(POINT_P);
      await carte.locator('[data-atlas="je-l-ai-payee"]').click();
      await carte.locator('[data-moyen="virement"]').click();
      await carte.locator('[data-atlas="enregistrer-le-paiement"]').click();
      await carte.waitFor({ state: "detached", timeout: 20_000 });
      const a = await enBase(POINT_P, (x) => !x.a_payer);
      assert.deepEqual([a.moyen_paiement, a.paye_le], ["virement", jourIso(new Date())]);
      assert.equal(await aPayer(D_AVANT).count(), 1);
    });

    await test("celle du dossier arrêté se paie du même geste, sans rouvrir le dossier", async () => {
      const carte = aPayer(D_AVANT);
      await carte.locator('[data-atlas="je-l-ai-payee"]').click();
      await carte.locator('[data-moyen="cheque"]').click();
      await carte.getByLabel("Date du paiement").fill(PAYEE_LE);
      await carte.locator('[data-atlas="enregistrer-le-paiement"]').click();
      await carte.waitFor({ state: "detached", timeout: 20_000 });
      const a = await enBase(D_AVANT, (x) => !x.a_payer);
      assert.deepEqual([a.moyen_paiement, a.paye_le], ["cheque", PAYEE_LE]);
    });

    await test("le relevé du mois ne propose pas de ranger un achat qu'un dossier arrêté a déjà rangé", async () => {
      const relever = (jour: string) => page.goto(`${BASE}/termines/comptable/${jour.slice(0, 7)}`, { waitUntil: "networkidle" });
      const ligne = (nom: string) => page.locator('[data-atlas="ligne-du-releve"]', { hasText: nom });
      const categorie = async (nom: string) => (await ligne(nom).locator('[data-atlas="categorie-de-la-ligne"]').innerText()).trim();
      await relever(jourIso(new Date()));
      assert.match(await categorie(POINT_P), /, 601$/, "un achat du dossier en cours ne se range plus");
      await relever(PAYEE_LE);
      assert.doesNotMatch(await categorie(D_AVANT), /\d/, "le paiement d'un achat rangé en juin propose une catégorie");
      assert.equal(await ligne(D_AVANT).evaluate((e) => e.tagName), "DIV", "il s'ouvre encore sur ses catégories");
    });

    await test("l'aperçu de l'Excel a son onglet « Factures payées », avec elle seule", async () => {
      await page.goto(`${BASE}/termines/comptable/apercu?au=2025-12-31`, { waitUntil: "networkidle" });
      await page.click('[data-atlas="apercu-excel"]', { timeout: 60_000 });
      await page.click('[data-atlas="onglet-Factures payées"]');
      const classeur = await page.locator('[data-atlas="apercu-classeur"]').innerText();
      assert.match(classeur, new RegExp(D_AVANT));
      assert.doesNotMatch(classeur, new RegExp(POINT_P), "payée dans son propre dossier, elle n'est qu'un achat");
    });

    await test("sa ligne de banque arrive un mois après : la carte la propose, « Ce n'est pas » rend les gestes d'avant, un appui la relie", async () => {
      const ilYA = (jours: number) => jourIso(new Date(Date.now() - jours * 86_400_000));
      await due(A_LA_BANQUE, ilYA(35), 63.6);
      await pool.query(`INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, libelle) VALUES ($1, $2, $3, 63.60, 'sortie', 'CB REXEL E2E')`, [entreprise, `${MARQUE}-REXEL`, ilYA(0)]);
      await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
      const carte = page.locator('[data-atlas="ligne-a-regarder"]', { hasText: "REXEL E2E" });
      await carte.locator('[data-atlas="choix-ticket"]').waitFor({ timeout: 20_000 });
      assert.match(await carte.innerText(), /Un ticket du même montant\s:/);
      await carte.locator('[data-atlas="aucune-piece-proposee"]').click();
      await carte.locator('[data-atlas="photographier-ticket"]').waitFor();
      assert.equal(await carte.locator('[data-atlas="choix-ticket"]').count(), 0);
      await page.reload({ waitUntil: "networkidle" });
      await carte.locator('[data-atlas="choix-ticket"]', { hasText: A_LA_BANQUE }).click();
      await carte.waitFor({ state: "detached", timeout: 30_000 });
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await aPayer(A_LA_BANQUE).count(), 0, "payée par la banque, elle se dit encore à payer");
    });

    await test("son paiement rejeté par sa comptable se corrige par la même case, et lui revient corrigé", async () => {
      await page.goto(`${BASE}/termines/comptable/dossiers`, { waitUntil: "networkidle" });
      await allerALAnnee(page, 2025);
      const carte = page.locator('[data-atlas="rejets-du-comptable"] [data-atlas="ligne-a-regarder"]', { hasText: REJETE });
      await carte.locator('[data-atlas="payer-la-facture"]').waitFor({ timeout: 20_000 });
      assert.match(await carte.innerText(), /C'était un chèque\./);
      assert.equal(await carte.locator('[data-moyen="virement"]').getAttribute("aria-pressed"), "true", "la case n'est pas rouverte sur ce qu'il avait dit");
      assert.equal(await carte.getByLabel("Date du paiement").inputValue(), "2025-07-05");
      assert.equal(await carte.locator('[data-atlas="corriger-le-ticket"]').count(), 0, "c'est l'achat que la carte propose de corriger");
      await carte.locator('[data-moyen="cheque"]').click();
      await carte.locator('[data-atlas="enregistrer-le-paiement"]').click();
      await carte.waitFor({ state: "detached", timeout: 30_000 });
      assert.equal((await lu(REJETE))?.moyen_paiement, "cheque");
      assert.equal((await dossierParJeton(jeton))?.lignes.find((l) => l.id === rejete)?.verification.etat, "corrigee");
    });

    await test("autoliquidée, la facture se note le jour où elle est payée : le bouton n'y est pas", async () => {
      await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Écrire à la main" }).click();
      const f = page.locator('[data-atlas="ajouter-aux-achats"]').locator("xpath=..");
      await f.locator('[data-moyen="pas_encore"]').click();
      await f.locator('[data-atlas="bascule-autoliquidation"]').click();
      await f.locator('[data-moyen="pas_encore"]').waitFor({ state: "detached", timeout: 10_000 });
      assert.equal(await f.locator('[data-moyen][aria-pressed="true"]').count(), 0, "un moyen s'est choisi tout seul");
    });
  } finally {
    await nettoyer();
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
