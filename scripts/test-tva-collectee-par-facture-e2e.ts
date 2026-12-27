import assert from "node:assert";
import type { BrowserContext, Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../src/server/repositories/factures";
import { noterPaiement } from "../src/server/repositories/paiements-facture";
import { periodeCourante } from "../src/server/periode-tva";
import { fermerLimiteur } from "../src/server/rate-limit";
import { ADRESSE } from "./_adresse";
import { jourDuPatron } from "./_jour-e2e";

/**
 * « TVA collectée », une ligne par facture, et la facture qui s'ouvre surlignée.
 *
 * **Sa capture du 26 décembre 2026** : *« c'est hyper brouillon »*, une
 * facture payée en trois fois y revenait trois fois, coupée par taux. Puis :
 * *« lorsque je clique sur [...] facture, nanana, ce qui serait bien, c'est
 * que ça ouvre du coup la facture avec la ligne surlignée de ce qui correspond
 * à l'encaissé et à la TVA »*. Planche
 * `appli/soignee/tva-collectee-par-facture.html`, la A.
 *
 * **Ce que cette suite garde, par le chemin qu'il emprunte, lui** (`CLAUDE.md`
 * §5 quater) : il ouvre la page, touche le nom, et regarde la facture.
 *
 *   1. la facture payée en trois fois tient UNE ligne, à ses taux imprimés ;
 *   2. touchée, elle s'ouvre avec ses deux TVA et son Total TTC surlignés ;
 *   3. la flèche ramène à la page ;
 *   4. payée en partie, seule sa TVA se surligne, et la note dit l'encaissé ;
 *   5. la liste « Vos factures » de Ma TVA la montre aussi en une ligne, et
 *      l'ouvre surlignée de même (annoncé par la planche) ;
 *   6. un papier qui ne porte pas les libellés cherchés le dit à l'écran.
 *
 * Les règles sont éprouvées sans navigateur (`test-tva-par-taux.ts`,
 * `test-surligner-le-papier.ts`) et en base (`test-tva-par-taux-db.ts`).
 */

const BASE = ADRESSE;
const MARQUE = `${Date.now()}`;
const SOLDEE = `Roux surligné ${MARQUE}`;
const EN_PARTIE = `Petit surligné ${MARQUE}`;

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

const sansEspaces = (t: string | null) => (t ?? "").replace(/[\s\u00a0\u202f]/g, "");

async function main() {
  const { rows } = await pool.query(
    `SELECT e.id AS entreprise, u.id AS utilisateur, e.tva_exigibilite AS regime
       FROM entreprises e JOIN users u ON u.email = 'demo@atlas.local' WHERE e.nom = 'Atelier Démo'`
  );
  const [demo] = rows;
  assert.ok(demo, "le compte de démonstration manque : la base n'a pas sa graine");
  // Aux encaissements, une ligne du relevé est un règlement : c'est là que la
  // facture payée en trois fois revenait trois fois. Le défaut légal, constaté
  // et non posé (une autre suite pourrait l'avoir déplacé).
  assert.equal(demo.regime, "encaissements", "l'atelier de démonstration n'est plus aux encaissements");
  const ctx = { utilisateurId: demo.utilisateur as string, entrepriseId: demo.entreprise as string };
  // Le mois, posé et non supposé : une autre suite déplace ce réglage.
  await pool.query(`UPDATE entreprises SET periodicite_tva = 'mensuelle' WHERE id = $1`, [ctx.entrepriseId]);
  const courante = periodeCourante("mensuelle");
  const aujourdhui = jourDuPatron();

  async function facture(client: string, lignes: [string, string, string][]) {
    const c = await clientsRepo.creerClient(ctx, { nom: client });
    const ch = await chantiersRepo.creerChantier(ctx, { nom: "Terrasse", clientId: c.id });
    for (const [libelle, montant, taux] of lignes) await prixRepo.ajouterLignePrix(ctx, ch.id, libelle, montant, { tauxTva: taux });
    const d = await devisRepo.getOuCreerDevisBrouillon(ctx, ch.id);
    await devisRepo.envoyerDevis(ctx, d.id);
    const b = await terminerChantier(ctx, ch.id, new Date());
    return emettreFacture(ctx, b.id, new Date());
  }
  async function payer(id: string, montant: string) {
    const r = await noterPaiement(ctx, id, { date: aujourdhui, montant, moyen: "virement" });
    assert.ok(r.ok, r.ok ? "" : r.raison);
  }

  // Les chiffres de la planche : 400 € à 20 % et 563,03 € à 5,5 %, 1 074 € TTC.
  const terrasse = await facture(SOLDEE, [
    ["Main d'œuvre", "400.00", "20.00"],
    ["Isolation", "563.03", "5.50"],
  ]);
  assert.equal(terrasse.totalTtc, "1074.00");
  for (const m of ["529.35", "500", "44.65"]) await payer(terrasse.id, m);
  const haie = await facture(EN_PARTIE, [["Taille", "200.00", "20.00"]]);
  await payer(haie.id, "100");

  const browser = await lancerNavigateur();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await seConnecter(context);
  const collectee = `${BASE}/termines/tva/collectee?annee=${courante.annee}&t=${courante.numero}`;
  await page.goto(collectee, { waitUntil: "networkidle" });
  const ligneDe = (client: string) => page.locator('[data-atlas="ligne-calculette"]', { hasText: client });

  await test("la facture payée en trois fois tient une seule ligne, à son total, et ses trois règlements dessous", async () => {
    await ligneDe(SOLDEE).first().waitFor({ timeout: 30_000 });
    assert.equal(await ligneDe(SOLDEE).count(), 1, "la facture revient sur plusieurs lignes");
    const texte = sansEspaces(await ligneDe(SOLDEE).textContent());
    // Sa planche du 27 décembre 2026 (`tva-acomptes-a-part.html`, D) : la pièce
    // garde son total, chaque règlement dessous porte son jour et ses taux.
    for (const attendu of ["3règlements", "1074,00€", "110,97€"]) {
      assert.ok(texte.includes(attendu), `« ${attendu} » manque à la ligne : « ${texte} »`);
    }
    const siennes = await page.locator('[data-atlas="reglement-calculette"]').evaluateAll(
      (els, client) =>
        els
          .filter((el) => {
            let x = el.previousElementSibling;
            while (x && x.getAttribute("data-atlas") !== "ligne-calculette") x = x.previousElementSibling;
            return (x?.textContent ?? "").includes(client);
          })
          .map((el) => (el.textContent ?? "").replace(/[\s\u00a0\u202f]/g, "")),
      SOLDEE
    );
    assert.equal(siennes.length, 3, `${siennes.length} règlement(s) sous la facture`);
    // Payée trois fois le même jour (la suite paie aujourd'hui), à proportion
    // de ses deux taux : 529,35 €, 500 € et 44,65 €, chacun à 20 % et 5,5 %.
    for (const montant of ["529,35€", "500,00€", "44,65€"]) {
      assert.ok(siennes.some((r) => new RegExp(`^le\\d{2}/\\d{2}${montant}20%et5,5%`).test(r)), `le règlement de ${montant} manque : ${siennes.join(" | ")}`);
    }
  });

  await test("touchée, la facture s'ouvre avec ses deux TVA et son Total TTC surlignés", async () => {
    await ligneDe(SOLDEE).locator('[data-atlas="ouvrir-la-facture"]').click();
    await page.waitForURL(/\/documents\/pdf\?/, { timeout: 30_000 });
    const bandes = page.locator('[data-atlas="ligne-surlignee"]');
    await bandes.nth(2).waitFor({ timeout: 30_000 });
    const libelles = await bandes.evaluateAll((els) => els.map((e) => e.getAttribute("data-libelle")));
    assert.deepEqual(libelles.sort(), ["TVA 20 %", "TVA 5,5 %", "Total TTC"].sort());
    assert.equal(await page.locator('[data-atlas="compte-dans-la-periode"]').count(), 0, "une note s'affiche sur une facture soldée");
    // La bande est sur la feuille, à la hauteur des totaux : visible, pas hors de la page.
    const feuille = await page.locator('[data-atlas="page-pdf"]').first().boundingBox();
    const bande = await bandes.first().boundingBox();
    assert.ok(feuille && bande, "la feuille ou la bande n'a pas de place à l'écran");
    assert.ok(bande.y > feuille.y && bande.y + bande.height < feuille.y + feuille.height, "la bande sort de la feuille");
  });

  await test("la flèche ramène à « TVA collectée »", async () => {
    await page.locator('a[aria-label="Retour"]').first().click();
    await page.waitForURL(/\/termines\/tva\/collectee\?/, { timeout: 30_000 });
  });

  await test("payée en partie : sa TVA seule surlignée, et la note dit ce qui est encaissé sur quoi", async () => {
    await ligneDe(EN_PARTIE).locator('[data-atlas="ouvrir-la-facture"]').click();
    await page.waitForURL(/\/documents\/pdf\?/, { timeout: 30_000 });
    const bandes = page.locator('[data-atlas="ligne-surlignee"]');
    await bandes.first().waitFor({ timeout: 30_000 });
    const libelles = await bandes.evaluateAll((els) => els.map((e) => e.getAttribute("data-libelle")));
    assert.deepEqual(libelles, ["TVA 20 %"]);
    const note = sansEspaces(await page.locator('[data-atlas="compte-dans-la-periode"]').textContent());
    assert.ok(/^Encaisséen.+:100,00€sur240,00€$/.test(note), `la note dit : « ${note} »`);
    assert.equal(await page.locator('[data-atlas="rien-a-surligner"]').count(), 0, "« introuvables » s'affiche alors qu'une rangée est surlignée");
  });

  await test("Ma TVA : la facture payée en trois fois tient une ligne, et s'ouvre surlignée de même", async () => {
    await page.goto(`${BASE}/termines/tva?annee=${courante.annee}&t=${courante.numero}`, { waitUntil: "networkidle" });
    const siennes = page.locator('[data-atlas="preuve-collectee"] li', { hasText: SOLDEE });
    assert.equal(await siennes.count(), 1, "la facture revient sur plusieurs lignes de « Vos factures »");
    const texte = sansEspaces(await siennes.textContent());
    for (const attendu of ["3règlements,le", "Règlementsencaissés1074,00€TTC", "TVAcollectée110,97€"]) {
      assert.ok(texte.includes(attendu), `« ${attendu} » manque à la ligne : « ${texte} »`);
    }
    await siennes.locator('[data-atlas="ouvrir-la-facture"]').click();
    await page.waitForURL(/\/documents\/pdf\?/, { timeout: 30_000 });
    const bandes = page.locator('[data-atlas="ligne-surlignee"]');
    await bandes.nth(2).waitFor({ timeout: 30_000 });
    assert.deepEqual((await bandes.evaluateAll((els) => els.map((e) => e.getAttribute("data-libelle")))).sort(), ["TVA 20 %", "TVA 5,5 %", "Total TTC"].sort());
  });

  await test("un papier qui ne porte pas les libellés cherchés le dit, au lieu de s'ouvrir blanc", async () => {
    // L'adresse vient de la ligne elle-même : ce cas ne dépend pas du précédent.
    await page.goto(collectee, { waitUntil: "networkidle" });
    const lien = await ligneDe(SOLDEE).locator('[data-atlas="ouvrir-la-facture"]').getAttribute("href");
    assert.ok(lien, "la ligne n'ouvre pas sa facture");
    const adresse = new URL(lien, BASE);
    adresse.searchParams.delete("surligner");
    adresse.searchParams.append("surligner", "TVA 99 %");
    await page.goto(adresse.toString());
    await page.locator('[data-atlas="rien-a-surligner"]').waitFor({ timeout: 30_000 });
    assert.equal(await page.locator('[data-atlas="ligne-surlignee"]').count(), 0);
  });

  await context.close();
  await browser.close();
  console.log(`\n${passed} réussis, ${failed} échoués`);
  await fermerLimiteur();
  await pool.end();
  process.exit(failed === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
