import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { accesDeLEntreprise, inviterUnComptable } from "../src/server/repositories/acces-comptables";
import { faireLaFactureDAcompte } from "../src/server/repositories/factures-d-acompte";
import { ADRESSE } from "./_adresse";
import { entrerAuCabinet } from "./_cabinet-de-test";
import { effacerLEntrepriseDEssai } from "./_entreprise-d-essai";
import { AUJOURDHUI, acompteNote, devisParti } from "./_facture-d-acompte";
import { ajouterMouvements, ajouterVirements, confirmerAcompte, virementsDepuis } from "../src/server/repositories/banque";
import { ciblesARapprocher } from "../src/server/banque/questions";
import { facturesProposees, proposerPourLeVirement, type AcompteARapprocher } from "../src/lib/rapprochement-bancaire";
import { arreterLeDossier } from "../src/server/dossier-comptable";
import { listerDossiers } from "../src/server/repositories/dossiers-comptables";
import type { Ctx } from "./_simulation-du-dossier";
import { ECRAN_DU_PATRON, lancerNavigateur } from "./e2e-browser";

/**
 * LA FACTURE D'ACOMPTE CHEZ LA COMPTABLE (son choix A du 23 décembre 2026,
 * `appli/soignee/factures-d-acompte-au-dossier.html`) : dans les ventes du
 * dossier en cours, à son rang parmi les factures, comptée à part ; elle
 * s'ouvre comme une facture, et la recherche de sa page client la trouve.
 *
 * L'isolation et le .zip : `test-facture-d-acompte-db.ts`, sous `atlas_app`.
 * Le serveur d'essai traverse la RLS : les factures d'acompte des autres
 * entreprises d'essai (`test-facture-d-acompte-e2e.ts`, le même numéro
 * parfois) s'ajoutent ici, jamais chez elle. Son client porte donc un nom à
 * lui, et le compte se vérifie sur les rangs que la page montre. Une
 * entreprise à elle, effacée à la fin.
 */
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
  const { rows: base } = await pool.query(`SELECT current_database() AS nom`);
  assert.match(base[0].nom, /^atlas_test/, "cette suite écrit une entreprise : elle refuse une autre base qu'une base d'essai");
  const marque = Date.now();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom: "Factures d'acompte E2E" }, { email: `factures-d-acompte-${marque}@t.test` });
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  try {
    await derouler(ctx, marque);
  } finally {
    await effacerLEntrepriseDEssai(entreprise.id, utilisateurId);
    await pool.end();
  }
  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  if (failed) process.exit(1);
}

async function derouler(ctx: Ctx, marque: number) {
  await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { acomptePourcent: "30" } });
  const client = `SARL Comptoir ${marque}`;
  const pro = await devisParti(ctx, { nom: client, civilite: "entreprise", adresse: "3 quai des Docks, 44000 Nantes" });
  const faite = await faireLaFactureDAcompte(ctx, await acompteNote(ctx, pro.chantierId));
  if (!faite.ok) throw new Error(`la facture d'acompte ne se fait pas : ${faite.raison}`);
  const numero = faite.factureDAcompte.numero;

  const email = `factures-d-acompte-${marque}@cabinet.test`;
  const invite = await inviterUnComptable(ctx, { email, nom: "Claire Essai" }, `${ADRESSE}/comptable/connexion`);
  assert.ok(invite.ok, JSON.stringify(invite));
  const jeton = await entrerAuCabinet(email);
  const acces = (await accesDeLEntreprise(ctx)).personnes[0]!.id;

  const browser = await lancerNavigateur();
  try {
    const contexte = await browser.newContext({ ...ECRAN_DU_PATRON });
    await contexte.addCookies([{ name: "cause-comptable", value: jeton, url: `${ADRESSE}/comptable` }]);
    const page = await contexte.newPage();

    await test("en cours : la rangée Ventes la compte à part, la dit à son numéro, et l'ouvre en PDF", async () => {
      await page.goto(`${ADRESSE}/comptable/clients/${acces}/en-cours`, { waitUntil: "networkidle" });
      const compte = /(?:^|, )(\d+) factures? d'acompte/m.exec(await page.locator('[data-atlas="rangees"]').innerText());
      assert.ok(compte, "la rangée Ventes ne compte pas ses factures d'acompte à part");
      await page.goto(`${ADRESSE}/comptable/clients/${acces}/en-cours?rangee=ventes`, { waitUntil: "networkidle" });
      const ventes = page.locator('[data-atlas="rangee-ventes"]');
      await ventes.waitFor();
      const rangs = ventes.locator('[data-atlas="rang"]');
      assert.equal(await rangs.filter({ hasText: /Facture d'acompte n°/ }).count(), Number(compte[1]), "le compte de la rangée n'est pas celui de ses rangs");
      const sienne = rangs.filter({ hasText: `${client}.` });
      assert.equal(await sienne.count(), 1, "sa rangée ne la montre pas");
      const texte = await sienne.innerText();
      assert.match(texte, new RegExp(`Facture d'acompte n°\\s${numero}`));
      assert.match(texte, new RegExp(`${client}\\. Devis ${pro.devis}\\.`));
      assert.match(texte, /360,00\s€/);
      const large = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(large <= 0, `la page déborde de ${large} px`);
      await page.screenshot({ path: "/tmp/atlas-vu/factures-d-acompte-en-cours.png", fullPage: true });
      const href = await sienne.locator("a").first().getAttribute("href");
      assert.ok(href, "sa rangée n'ouvre rien");
      const r = await page.request.get(new URL(href, ADRESSE).href);
      assert.deepEqual([r.status(), r.headers()["content-type"]], [200, "application/pdf"]);
    });

    await test("la recherche de sa page client la trouve par son numéro, et l'ouvre", async () => {
      await page.goto(`${ADRESSE}/comptable/clients/${acces}`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="chercher-piece"]').fill(numero);
      const trouvees = page.locator('[data-atlas="pieces-trouvees"]');
      await trouvees.waitFor();
      const sienne = trouvees.locator('[data-atlas="ouvrir-piece"]', { hasText: `${client}.` });
      assert.match(await sienne.innerText(), new RegExp(`Facture d'acompte n°\\s${numero}[^]*360,00\\s€`));
      const href = await sienne.getAttribute("href");
      assert.equal((await page.request.get(new URL(href!, ADRESSE).href)).status(), 200);
    });

    // Sa réponse du 23 décembre 2026 : la ligne de banque d'un acompte se dit
    // par sa facture d'acompte, et l'ouvre, comme une ligne payée par une facture.
    const libelle = `VIR COMPTOIR ${marque}`;
    const parLaBanque = await faireLaFactureDAcompte(ctx, await acompteParLaBanque(ctx, libelle));
    if (!parLaBanque.ok) throw new Error(`la facture d'acompte ne se fait pas : ${parLaBanque.raison}`);
    const numeroBanque = parLaBanque.factureDAcompte.numero;

    await test("en cours, la ligne de banque de l'acompte dit sa facture d'acompte, et l'ouvre", async () => {
      await page.goto(`${ADRESSE}/comptable/clients/${acces}/en-cours?rangee=banque`, { waitUntil: "networkidle" });
      const sienne = page.locator('[data-atlas="rangee-banque"] [data-atlas="rang"]', { hasText: libelle });
      await sienne.waitFor({ timeout: 15_000 });
      assert.match(await sienne.innerText(), new RegExp(`facture d'acompte ${numeroBanque}\\.`));
      const href = await sienne.locator("a").first().getAttribute("href");
      assert.ok(href, "la ligne n'ouvre rien");
      const r = await page.request.get(new URL(href, ADRESSE).href);
      assert.deepEqual([r.status(), r.headers()["content-type"]], [200, "application/pdf"]);
    });

    await test("arrêté, l'écran de vérification la nomme, et l'onglet d'origine ouvre son PDF", async () => {
      const arret = await arreterLeDossier(ctx, { du: null, au: AUJOURDHUI, maintenant: new Date() });
      assert.ok(arret.ok, arret.ok ? "" : arret.raison);
      const dossier = (await listerDossiers(ctx))[0]!.id;
      await page.goto(`${ADRESSE}/comptable/clients/${acces}/${dossier}/verifier`, { waitUntil: "networkidle" });
      const rangee = page.locator('[data-atlas="ligne-du-comptable"]', { hasText: libelle });
      await rangee.waitFor({ timeout: 15_000 });
      assert.match(await rangee.locator('[data-atlas="ouvrir-justificatif"]').innerText(), new RegExp(`Facture d'acompte ${numeroBanque}`));
      await rangee.locator('[data-atlas="ouvrir-justificatif"]').click();
      const panneau = page.locator('[data-atlas="panneau-justificatif"]');
      assert.match(await panneau.locator('[data-atlas="reconstituee"]').innerText(), new RegExp(`${numeroBanque}[\\s\\S]*Facture d’acompte émise par Cause`));
      await panneau.locator('[data-atlas="onglet-origine"]').click();
      const lien = panneau.locator('a[data-atlas="original"]');
      await lien.waitFor({ timeout: 15_000 });
      await page.screenshot({ path: "/tmp/atlas-vu/facture-d-acompte-a-l-origine.png" });
      const r = await page.request.get(new URL((await lien.getAttribute("href"))!, ADRESSE).href);
      assert.deepEqual([r.status(), r.headers()["content-type"]], [200, "application/pdf"]);
    });
  } finally {
    await browser.close();
  }
}

/**
 * Un second acompte, apporté par la banque : le virement, le « oui » du
 * patron tel que l'action le joue, puis sa ligne au relevé. Rend son règlement.
 */
async function acompteParLaBanque(ctx: Ctx, libelle: string): Promise<string> {
  const sien = await devisParti(ctx, { nom: `SARL ${libelle}`, civilite: "entreprise", adresse: "5 quai des Docks, 44000 Nantes" });
  const cle = `e2e:${libelle}`;
  assert.equal(await ajouterVirements(ctx, [{ cle, date: AUJOURDHUI, montant: "360.00", payeur: null, libelle }]), 1);
  const v = (await virementsDepuis(ctx, AUJOURDHUI)).find((x) => x.libelle === libelle);
  assert.ok(v, "le virement n'a pas été rangé");
  const p = proposerPourLeVirement(v, await ciblesARapprocher(ctx));
  // Le même montant que le premier acompte, déjà noté : le geste choisit celui de SON devis.
  // Cette suite lit en superutilisateur, à travers la RLS : le numéro d'un devis
  // d'une autre entreprise d'essai peut être le même, son client non.
  const acompte = (facturesProposees(p.proposition) as AcompteARapprocher[]).find((a) => a.numero === sien.devis && a.clientNom?.includes(libelle) && a.dejaNote === null);
  assert.ok(acompte, `l'acompte de son devis n'est pas proposé : ${JSON.stringify(facturesProposees(p.proposition))}`);
  assert.equal((await confirmerAcompte(ctx, v.id, acompte, null)).ok, true);
  assert.equal(await ajouterMouvements(ctx, [{ cle, date: AUJOURDHUI, montant: "360.00", sens: "entree", contrepartie: null, libelle }]), 1);
  const [lu] = await pool.query(
    `SELECT paiement_id AS id FROM virements_recus WHERE entreprise_id = $1 AND cle = $2`,
    [ctx.entrepriseId, cle]
  ).then((r) => r.rows as { id: string }[]);
  assert.ok(lu?.id, "le virement n'est relié à aucun acompte");
  return lu.id;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
