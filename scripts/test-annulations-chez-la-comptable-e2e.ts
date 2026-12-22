import assert from "node:assert/strict";
import type { Page } from "playwright";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { creerAchatTva } from "../src/server/repositories/achats-tva";
import { accesDeLEntreprise, demanderUnCodeComptable, entrerAvecLeCode, inviterUnComptable } from "../src/server/repositories/acces-comptables";
import { creerLienComptable } from "../src/server/repositories/verification-comptable";
import { empreinteDuCode } from "../src/server/empreinte-du-code";
import { getEnv } from "../src/server/env";
import { ADRESSE } from "./_adresse";
import { acompteAnnule, arreter, ilYA } from "./_annulation-au-dossier";
import { vendre, type Ctx } from "./_simulation-du-dossier";
import { ECRAN_DU_PATRON, lancerNavigateur } from "./e2e-browser";

/**
 * LES RÈGLEMENTS ANNULÉS, SUR LES DEUX ÉCRANS DE LA COMPTABLE
 * (`appli/soignee/annulations-chez-la-comptable.html`, A et A) : sous les
 * factures du dossier en cours ; sous les lignes du dossier qu'elle vérifie,
 * par son espace et par le lien, sans rien à valider. La facture s'ouvre.
 *
 * L'isolation : `test-annulations-chez-la-comptable-db.ts`. Une entreprise à
 * elle, effacée à la fin, sans toucher au compte de démonstration.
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

/**
 * L'entreprise de la suite s'efface en entier : le serveur d'essai traverse la
 * RLS, et la suite suivante lirait ses dossiers comme ceux du compte de
 * démonstration. Un devis envoyé et une facture émise ne se suppriment pas : le
 * verrou ne se lève que dans CETTE transaction (comme `echoirLaFacture`,
 * `test-avoir-et-non-payee-e2e.ts`), jamais dans le produit.
 */
async function effacer(entrepriseId: string, utilisateurId: string) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL session_replication_role = replica");
    const { rows } = await client.query<{ t: string }>(
      `SELECT c.table_name AS t FROM information_schema.columns c JOIN information_schema.tables b USING (table_schema, table_name)
       WHERE c.table_schema = 'public' AND c.column_name = 'entreprise_id' AND b.table_type = 'BASE TABLE'`
    );
    assert.ok(rows.length > 0, "aucune table à vider : l'entreprise resterait");
    for (const { t } of rows) await client.query(`DELETE FROM "${t}" WHERE entreprise_id = $1`, [entrepriseId]);
    await client.query("SET LOCAL session_replication_role = origin");
    await client.query(`DELETE FROM entreprises WHERE id = $1`, [entrepriseId]);
    await client.query(`DELETE FROM users WHERE id = $1`, [utilisateurId]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

async function main() {
  const { rows: base } = await pool.query(`SELECT current_database() AS nom`);
  assert.match(base[0].nom, /^atlas_test/, "cette suite écrit une entreprise : elle refuse une autre base qu'une base d'essai");
  const marque = Date.now();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom: "Annulations E2E" }, { email: `annulations-${marque}@t.test` });
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  try {
    await derouler(ctx, marque);
  } finally {
    await effacer(entreprise.id, utilisateurId);
    await pool.end();
  }
  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  if (failed) process.exit(1);
}

async function derouler(ctx: Ctx, marque: number) {
  const durand = await acompteAnnule(ctx);
  await vendre(ctx, "M. Petit", [{ ht: "700", taux: "20" }], ilYA(10));
  await creerAchatTva(ctx, { dateAchat: ilYA(9), fournisseur: "Point P", totalTtc: 86.4, tauxTva: 20, tvaTicket: 14.4, nature: "materiel", saisie: "main", photoCle: null, moyenPaiement: "carte" });

  const email = `annulations-${marque}@cabinet.test`;
  const invite = await inviterUnComptable(ctx, { email, nom: "Claire Essai" }, `${ADRESSE}/comptable/connexion`);
  assert.ok(invite.ok, JSON.stringify(invite));
  await demanderUnCodeComptable(email, new Date());
  await pool.query(`UPDATE codes_comptables SET empreinte = $1 WHERE email = $2`, [empreinteDuCode("424242", email, getEnv().authSecret), email]);
  const entree = await entrerAvecLeCode(email, "424242", new Date());
  assert.ok(entree.ok, JSON.stringify(entree));
  const acces = (await accesDeLEntreprise(ctx)).personnes[0]!.id;

  const browser = await lancerNavigateur();
  try {
    const contexte = await browser.newContext({ ...ECRAN_DU_PATRON });
    await contexte.addCookies([{ name: "cause-comptable", value: entree.jeton, url: `${ADRESSE}/comptable` }]);
    const page = await contexte.newPage();

    await test("en cours : la rangée compte l'annulation, et la dit sous les factures", async () => {
      await page.goto(`${ADRESSE}/comptable/clients/${acces}/en-cours`, { waitUntil: "networkidle" });
      // Le serveur d'essai traverse la RLS : les ventes du jour des autres
      // entreprises (le compte de démonstration, qu'une suite d'avant a fait
      // facturer) s'ajoutent ici, jamais chez elle (l'isolation :
      // `test-annulations-chez-la-comptable-db.ts`, sous `atlas_app`). Le
      // compte se vérifie donc sur les rangs que la page montre.
      const compte = /(\d+) factures?, 1 annulation\./.exec(await page.locator('[data-atlas="rangees"]').innerText());
      assert.ok(compte, "la rangée ne dit pas son annulation à part");
      await page.goto(`${ADRESSE}/comptable/clients/${acces}/en-cours?rangee=ventes`, { waitUntil: "networkidle" });
      const ventes = page.locator('[data-atlas="rangee-ventes"]');
      await ventes.waitFor();
      const rangs = ventes.locator('[data-atlas="rang"]');
      assert.equal(await rangs.filter({ hasText: /Facture n°/ }).count(), Number(compte[1]), "l'annulation se compte parmi les factures");
      assert.equal(await rangs.filter({ hasText: "M. Petit" }).filter({ hasText: /Facture n°/ }).count(), 1, "la vente du dossier manque");
      assert.equal(await rangs.filter({ hasText: "Mme Durand" }).filter({ hasText: /Facture n°/ }).count(), 0, "la facture du dossier arrêté revient en cours");
      const texte = await page.locator("body").innerText();
      assert.ok(texte.indexOf("M. Petit") > 0 && texte.indexOf("M. Petit") < texte.indexOf("Acompte par chèque annulé"), "l'annulation n'est pas sous les factures");
      assert.match(texte, /Mme Durand\. Dossier du [^]*reste dû 1\s200,00\s€\./);
      assert.match(texte, /−600,00\s€/);
    });

    await test("la recherche de sa page client la trouve par le numéro de la facture, et l'ouvre", async () => {
      await page.goto(`${ADRESSE}/comptable/clients/${acces}`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="chercher-piece"]').fill(durand.numero);
      const trouvees = page.locator('[data-atlas="pieces-trouvees"]');
      await trouvees.waitFor();
      assert.match(await trouvees.innerText(), /Acompte par chèque annulé[^]*−600,00\s€/);
      const href = await trouvees.locator('[data-atlas="ouvrir-piece"]', { hasText: "Acompte par chèque annulé" }).getAttribute("href");
      assert.equal((await page.request.get(new URL(href!, ADRESSE).href)).status(), 200);
    });

    const dossier = await arreter(ctx, ilYA(29), ilYA(0));
    const lien = await creerLienComptable(ctx, dossier, new Date());
    assert.ok(lien.ok);

    const verifier = async (p: Page, adresse: string) => {
      await p.goto(`${ADRESSE}${adresse}`, { waitUntil: "networkidle" });
      const a = p.locator('[data-atlas="annulation"]');
      assert.equal(await a.count(), 1, "l'annulation n'est pas sous les lignes");
      assert.match(await p.locator('[data-atlas="annulations"]').innerText(), /^Les annulations[^]*Mme Durand[^]*Acompte par chèque, dossier du [^]*Reste dû 1\s200,00\s€\.[^]*−600,00\s€[^]*Facture/);
      assert.equal(await a.locator("button").count(), 0, "une annulation se lit : aucun verdict à poser");
      const nb = await p.locator('[data-atlas="ligne-du-comptable"]').count();
      assert.ok(nb > 0, "aucune ligne : le compte ne se mesure pas");
      assert.match(await p.locator('[data-atlas="avancement"]').innerText(), new RegExp(`0 sur ${nb}`));
      const derniere = (await p.locator('[data-atlas="ligne-du-comptable"]').last().boundingBox())!;
      const boite = (await a.boundingBox())!;
      assert.ok(boite.height > 0 && boite.y >= derniere.y + derniere.height, "l'annulation n'est pas sous la dernière ligne");
      const large = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(large <= 0, `la page déborde de ${large} px`);
      const ouvrir = a.locator('[data-atlas="ouvrir-facture-annulee"]');
      assert.ok((await ouvrir.boundingBox())!.height >= 44);
      const r = await p.request.get(new URL((await ouvrir.getAttribute("href"))!, ADRESSE).href);
      assert.deepEqual([r.status(), r.headers()["content-type"]], [200, "application/pdf"]);
    };

    await test("dossier arrêté, dans son espace : sous les lignes, rien à valider, sa facture s'ouvre", async () => {
      await verifier(page, `/comptable/clients/${acces}/${dossier}/verifier`);
    });

    await test("dossier arrêté, par le lien et sur un ordinateur : la même chose, le montant sous les montants", async () => {
      const bureau = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const p = await bureau.newPage();
      await verifier(p, `/comptable/${lien.jeton}`);
      const droite = (l: string) => p.locator(l).first().evaluate((e) => Math.round(e.getBoundingClientRect().right));
      assert.equal(await droite('[data-atlas="montant-annule"]'), await droite('[data-atlas="montant-de-la-ligne"]'));
      // Pièce ouverte, entre 1024 et 1280 px, la colonne des verdicts s'efface aussi ici.
      await p.setViewportSize({ width: 1100, height: 800 });
      await p.locator('[data-atlas="ouvrir-justificatif"]').first().click();
      await p.locator('[data-atlas="panneau-justificatif"]').waitFor();
      const cases = await p.locator('[data-atlas="annulation"] > td').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().width)));
      assert.deepEqual([cases.length, cases.at(-1)], [5, 0], `la case des verdicts reste : ${cases.join(", ")}`);
      const deborde = await p.locator('[data-atlas="lignes-du-comptable"]').evaluate((t) => t.parentElement!.scrollWidth - t.parentElement!.clientWidth);
      assert.ok(deborde <= 0, `la liste défile de côté de ${deborde} px`);
      await bureau.close();
    });
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
