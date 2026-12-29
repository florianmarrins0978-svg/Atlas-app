import assert from "node:assert";
import type { BrowserContext, Locator, Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../src/server/repositories/factures";
import { noterAcompteDuChantier, noterPaiement } from "../src/server/repositories/paiements-facture";
import { faireLaFactureDAcompte } from "../src/server/repositories/factures-d-acompte";
import { periodeCourante } from "../src/server/periode-tva";
import { fermerLimiteur } from "../src/server/rate-limit";
import { ADRESSE } from "./_adresse";
import { jourDuPatron } from "./_jour-e2e";
import { texteDuPdf } from "./_simulation-du-dossier";

/**
 * **D'ABORD LE TAUX LE PLUS HAUT, À L'ÉCRAN** — sa décision du 27 décembre
 * 2026 sur la planche `appli/soignee/tva-acomptes-a-part.html` (« Une facture
 * à deux taux je choisis la D / Et pour les accompte je veux que tu fasse aussi
 * la D / Met tout les montant en gras »), puis « Oui code la D avec le
 * réglage ».
 *
 * **Par le chemin qu'il emprunte, lui** (`CLAUDE.md` §5 quater) : il coche son
 * choix dans Mon entreprise, ses factures et ses acomptes arrivent, puis il
 * ouvre TVA collectée et touche un règlement pour savoir pourquoi il a deux
 * taux.
 *
 *   1. le réglage se coche, s'enregistre, et tient au rechargement ;
 *   2. la facture payée en trois fois tient une pièce, à son total, et chaque
 *      règlement dessous porte ses taux : 20 %, puis 20 % et 10 %, puis 10 % ;
 *   3. touché, le règlement à deux taux dit pourquoi, et sa part à chaque taux ;
 *   4. les acomptes sont à part, sous leur devis, et disent la part qu'ils paient ;
 *   5. revenir à la proportion ne réécrit pas la facture déjà émise.
 *
 * La règle est éprouvée sans navigateur (`test-methode-des-taux.ts`) et en
 * base (`test-methode-des-taux-db.ts`).
 */

const BASE = ADRESSE;
const MARQUE = `${Date.now()}`;
const FACTURE = `Garnier taux haut ${MARQUE}`;
const ACOMPTE = `Lambert taux haut ${MARQUE}`;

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
  assert.equal(demo.regime, "encaissements", "l'atelier de démonstration n'est plus aux encaissements");
  const ctx = { utilisateurId: demo.utilisateur as string, entrepriseId: demo.entreprise as string };
  // Posés et non supposés : une autre suite déplace ces réglages.
  await pool.query(`UPDATE entreprises SET periodicite_tva = 'mensuelle', methode_des_taux = 'proportion' WHERE id = $1`, [ctx.entrepriseId]);
  const methodeEnBase = async () =>
    (await pool.query<{ m: string }>(`SELECT methode_des_taux AS m FROM entreprises WHERE id = $1`, [ctx.entrepriseId])).rows[0]!.m;
  const courante = periodeCourante("mensuelle");
  const aujourdhui = jourDuPatron();

  /** La salle de bains de la planche : 600 € HT à 20 % et 900 € HT à 10 %, 1 710 € TTC. */
  // Le client de l'acompte est une entreprise : la suite date d'avant sa « La A »
  // du 28 décembre 2026, qui fait aussi la pièce d'un particulier.
  async function devisParti(client: string, entreprise = false) {
    const c = await clientsRepo.creerClient(ctx, entreprise ? { nom: client, civilite: "entreprise", adresse: "3 quai des Docks, 44000 Nantes" } : { nom: client });
    const ch = await chantiersRepo.creerChantier(ctx, { nom: "Salle de bains", clientId: c.id });
    await prixRepo.ajouterLignePrix(ctx, ch.id, "Meuble vasque", "600.00", { tauxTva: "20.00" });
    await prixRepo.ajouterLignePrix(ctx, ch.id, "Pose", "900.00", { tauxTva: "10.00" });
    const d = await devisRepo.getOuCreerDevisBrouillon(ctx, ch.id);
    await devisRepo.envoyerDevis(ctx, d.id);
    return ch.id;
  }

  const browser = await lancerNavigateur();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await seConnecter(context);
  const reglage = page.locator('[data-atlas="methode-des-taux"]');
  const option = (m: "proportion" | "taux_haut") => reglage.locator(`[data-atlas="methode-${m}"]`);
  /** Coché, et rendu la main : l'action est revenue du serveur. */
  const cochee = async (m: "proportion" | "taux_haut") => {
    await option(m).and(page.locator('[aria-checked="true"]:not([disabled])')).waitFor({ timeout: 30_000 });
  };

  try {
    await test("dans Mon entreprise, « D'abord le taux le plus haut » se coche, s'enregistre et tient au rechargement", async () => {
      await page.goto(`${BASE}/reglages/identite`, { waitUntil: "networkidle" });
      await cochee("proportion");
      await option("taux_haut").click();
      await cochee("taux_haut");
      assert.equal(await methodeEnBase(), "taux_haut", "le choix n'est pas en base");
      await page.reload({ waitUntil: "networkidle" });
      await cochee("taux_haut");
      assert.equal(await option("proportion").getAttribute("aria-checked"), "false");
    });

    // Ses pièces arrivent sous ce réglage : la facture le fige en partant,
    // l'acompte le fige le jour reçu.
    const f = await emettreFacture(ctx, (await terminerChantier(ctx, await devisParti(FACTURE), new Date())).id, new Date());
    assert.equal(f.totalTtc, "1710.00");
    for (const montant of ["513", "500", "697"]) {
      const r = await noterPaiement(ctx, f.id as string, { date: aujourdhui, montant, moyen: "virement" });
      assert.ok(r.ok, r.ok ? "" : r.raison);
    }
    const a = await noterAcompteDuChantier(ctx, await devisParti(ACOMPTE, true), { date: aujourdhui, montant: "513", moyen: "cheque" });
    assert.ok(a.ok, a.ok ? "" : a.raison);
    // Sa facture d'acompte, pour l'onglet Excel de l'aperçu (sa réponse « Ok » du 28 décembre 2026).
    const fa = await faireLaFactureDAcompte(ctx, a.acomptes.notes.at(-1)!.id);
    assert.ok(fa.ok, fa.ok ? "" : fa.raison);

    await test("revenir à la proportion s'enregistre, et ne réécrit pas la facture déjà émise", async () => {
      await page.goto(`${BASE}/reglages/identite`, { waitUntil: "networkidle" });
      await option("proportion").click();
      await cochee("proportion");
      assert.equal(await methodeEnBase(), "proportion");
      const { rows: fige } = await pool.query<{ m: string }>(`SELECT methode_des_taux AS m FROM factures WHERE id = $1`, [f.id]);
      assert.equal(fige[0]?.m, "taux_haut");
    });

    await page.goto(`${BASE}/termines/tva/collectee?annee=${courante.annee}&t=${courante.numero}`, { waitUntil: "networkidle" });
    const piece = page.locator('[data-atlas="ligne-calculette"]', { hasText: FACTURE });
    /** La rangée de ce montant sous CETTE facture : la pièce qui la précède est la sienne. */
    const rangeeDe = async (montant: string) => {
      const siennes: Locator[] = [];
      for (const r of await page.locator('[data-atlas="reglement-calculette"]').all()) {
        const nom = await r.evaluate((el) => {
          let x = el.previousElementSibling;
          while (x && x.getAttribute("data-atlas") !== "ligne-calculette") x = x.previousElementSibling;
          return x?.textContent ?? "";
        });
        if (nom.includes(FACTURE) && sansEspaces(await r.textContent()).includes(montant)) siennes.push(r);
      }
      assert.equal(siennes.length, 1, `${siennes.length} rangée(s) de ${montant} sous la facture`);
      return siennes[0]!;
    };

    await test("la facture payée en trois fois tient une pièce, à son total, et chaque règlement porte ses taux", async () => {
      await piece.first().waitFor({ timeout: 30_000 });
      assert.equal(await piece.count(), 1, "la facture revient sur plusieurs pièces");
      const texte = sansEspaces(await piece.textContent());
      for (const attendu of ["3règlements", "1710,00€", "210,00€"]) assert.ok(texte.includes(attendu), `« ${attendu} » manque à la pièce : « ${texte} »`);
      assert.ok(!/\d%/.test(texte), `la pièce porte encore des taux : « ${texte} »`);
      const taux = async (montant: string) => sansEspaces(await (await rangeeDe(montant)).textContent());
      assert.match(await taux("513,00€"), /^le\d{2}\/\d{2}513,00€20%85,50€$/);
      assert.match(await taux("500,00€"), /^le\d{2}\/\d{2}500,00€20%et10%61,14€$/);
      assert.match(await taux("697,00€"), /^le\d{2}\/\d{2}697,00€10%63,36€$/);
    });

    await test("touché, le règlement à deux taux dit pourquoi, et sa part à chaque taux", async () => {
      const r = await rangeeDe("500,00€");
      assert.equal(await r.getAttribute("aria-expanded"), "false");
      await r.click();
      assert.equal(await r.getAttribute("aria-expanded"), "true");
      const detail = r.locator('xpath=following-sibling::tr[@data-atlas="detail-calculette"]');
      await detail.first().waitFor({ timeout: 10_000 });
      const lignes = (await detail.allTextContents()).slice(0, 3).map(sansEspaces);
      assert.deepEqual(lignes, [
        sansEspaces("Il finit la part à 20 % de la facture (720,00 €), payée en premier, puis commence la suivante."),
        "dontà20%207,00€34,50€",
        "dontà10%293,00€26,64€",
      ]);
      // Les montants sont en gras, comme il l'a demandé.
      // Le plus petit élément qui porte le chiffre : la grille autour n'en dit rien.
      const graisse = await detail.nth(1).getByText(/207,00/).evaluate((el) => getComputedStyle(el).fontWeight);
      assert.ok(Number(graisse) >= 700, `le montant n'est pas en gras (${graisse})`);
      await r.click();
      assert.equal(await r.getAttribute("aria-expanded"), "false");
      assert.equal(await r.locator('xpath=following-sibling::tr[1][@data-atlas="detail-calculette"]').count(), 0, "le détail reste ouvert");
    });

    await test("les acomptes sont à part, sous leur devis, et disent la part du devis qu'ils paient", async () => {
      const intertitres = (await page.locator('[data-atlas="intertitre-calculette"]').allTextContents()).map((t) => t.trim().toUpperCase());
      assert.deepEqual(intertitres, ["FACTURES", "ACOMPTES REÇUS"]);
      const acompte = page.locator('[data-atlas="ligne-calculette"]', { hasText: ACOMPTE });
      const texte = sansEspaces(await acompte.textContent());
      assert.ok(/Devis/.test(texte) && texte.includes("513,00€") && texte.includes("85,50€"), `la ligne de l'acompte dit : « ${texte} »`);
      // Après l'intertitre des acomptes : à part des factures.
      const apres = await acompte.evaluate((el) => {
        let x = el.previousElementSibling;
        while (x && x.getAttribute("data-atlas") !== "intertitre-calculette") x = x.previousElementSibling;
        return x?.textContent?.trim().toUpperCase();
      });
      assert.equal(apres, "ACOMPTES REÇUS");
      await acompte.locator('[role="button"]').click();
      const phrase = acompte.locator('xpath=following-sibling::tr[1][@data-atlas="detail-calculette"]');
      assert.equal(sansEspaces(await phrase.textContent()), sansEspaces("Il va à la part à 20 % du devis (720,00 €), payée en premier."));
    });

    // Sa réponse « A » du 27 décembre 2026 (`appli/soignee/dossier-dit-la-methode.html`) :
    // le dossier qu'il ouvre pour sa comptable le dit, sous la phrase de la TVA.
    await test("l'aperçu du dossier : le registre dit que l'acompte paie d'abord la part au taux le plus haut", async () => {
      const pdf = page.waitForResponse((r) => r.url().includes("/termines/comptable/apercu/pdf") && r.ok(), { timeout: 120_000 });
      await page.goto(`${BASE}/termines/comptable/apercu?au=${aujourdhui}`, { waitUntil: "domcontentloaded" });
      const texte = sansEspaces(await texteDuPdf(new Uint8Array(await (await pdf).body())));
      // Sous la phrase de la TVA, sans en être collée : une vente de biens de
      // la période (« Ce que vous facturez », jouée avant dans la même base)
      // y glisse la sienne, « Celle d'une vente de biens est due dès la facture ».
      const tva = texte.indexOf(sansEspaces("quand le client paie."));
      const methode = texte.indexOf(sansEspaces("Un acompte ou un règlement paie d'abord la part au taux le plus haut, puis la suivante."));
      assert.ok(tva >= 0 && methode > tva, `le registre ne dit pas la méthode sous la TVA : ${texte.slice(Math.max(0, tva - 100), tva + 500)}`);
    });

    await test("l'aperçu du dossier, onglet Excel : la ligne de sa facture d'acompte dit qu'elle a payé d'abord la part au taux le plus haut", async () => {
      await page.locator('[data-atlas="apercu-excel"]').click();
      const ligne = page.locator('[data-atlas="apercu-classeur"] tr', { hasText: ACOMPTE });
      await ligne.waitFor({ timeout: 30_000 });
      const cases = (await ligne.locator("td").allTextContents()).map((t) => t.trim());
      assert.ok(cases.some((c) => /^Facture d'acompte, devis \S+\. D'abord la part au taux le plus haut$/.test(c)), `la ligne dit : ${cases.join(" | ")}`);
      assert.ok(!cases.some((c) => c.includes("puis la suivante")), "la phrase du registre est entrée dans l'Excel");
    });
  } finally {
    // L'atelier de démonstration sert les autres suites : il repart à proportion.
    await pool.query(`UPDATE entreprises SET methode_des_taux = 'proportion' WHERE id = $1`, [ctx.entrepriseId]);
    await context.close();
    await browser.close();
  }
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
