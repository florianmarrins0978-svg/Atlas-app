/**
 * LA CASE RÉF. ET LA FACTURE EN CASES, DE BOUT EN BOUT — ses réponses du
 * 28 décembre 2026 devant `appli/soignee/sa-reference-sur-la-ligne.html` et
 * `appli/soignee/la-facture-en-cases.html` : *« la A mais ça c'est seulement si
 * dans son devis il garde la forme tableau et que son tableau comporte une
 * ligne réf »* ; *« Pour la facture faut mettre à la fois la A et la B »*.
 *
 * Chaque geste part d'où il part, lui (`CLAUDE.md` §5 quater) : la case tapée
 * sur la ligne de son devis, puis de sa facture ; les cartes « Le tableau » de
 * « L'allure » sur la facture ; « Votre tableau » de la facture. Et chacun se
 * vérifie en BASE, là où le PDF le lira.
 */
import assert from "node:assert/strict";
import { Pool } from "pg";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";
import { sansAllure, valider } from "./_allures-e2e";
import { factureNeuve } from "./_facture-neuve-e2e";
import { serre, texteDuPdf } from "./_simulation-du-dossier";
import { ajouterUneColonne, formeDeLAppli, situationOrdinaire, type FormeEnCases } from "../src/lib/tableau-en-cases";

const BASE = ADRESSE;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const SON_ENTREPRISE = `(SELECT id FROM entreprises ORDER BY created_at LIMIT 1)`;

let echecs = 0;
const cas = async (nom: string, verifier: () => Promise<void>) => {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
};

/** Attend que la BASE porte la valeur, jamais un délai fixe. */
async function attendre<T>(lire: () => Promise<T>, tient: (v: T) => boolean, quoi: string, msMax = 20_000): Promise<T> {
  const fin = Date.now() + msMax;
  let dernier = await lire();
  while (!tient(dernier) && Date.now() < fin) {
    await new Promise((r) => setTimeout(r, 200));
    dernier = await lire();
  }
  assert.ok(tient(dernier), `${quoi} : la base porte ${JSON.stringify(dernier)?.slice(0, 300)}`);
  return dernier;
}

const sonDevisEnCases = (forme: FormeEnCases | null) => pool.query(`UPDATE entreprises SET doc_forme = $1::jsonb WHERE id = ${SON_ENTREPRISE}`, [forme && JSON.stringify(forme)]);
async function formeDuDevisValidee(): Promise<FormeEnCases | null> {
  const { rows } = await pool.query<{ forme: FormeEnCases | null }>(`SELECT doc_forme AS forme FROM entreprises WHERE id = ${SON_ENTREPRISE}`);
  return rows[0].forme;
}
/** Les réglages de la facture tels qu'une ligne d'`allures_documents` les garde, ou `null` sans ligne. */
async function reglagesDeLaFacture(etat: "brouillon" | "valide"): Promise<{ forme?: FormeEnCases | null; formeDuDevis?: boolean } | null> {
  const { rows } = await pool.query<{ reglages: { forme?: FormeEnCases | null; formeDuDevis?: boolean } }>(
    `SELECT reglages FROM allures_documents WHERE entreprise_id = ${SON_ENTREPRISE} AND document = 'facture' AND etat = $1`,
    [etat]
  );
  return rows[0]?.reglages ?? null;
}
async function referencesDuDevis(chantierId: string): Promise<(string | null)[]> {
  const { rows } = await pool.query<{ reference: string | null }>(
    `SELECT l.reference FROM lignes_devis l JOIN devis d ON d.id = l.devis_id WHERE d.chantier_id = $1 AND l.libelle <> '' ORDER BY l.ordre`,
    [chantierId]
  );
  return rows.map((r) => r.reference);
}
async function referencesDeLaFacture(chantierId: string): Promise<(string | null)[]> {
  const { rows } = await pool.query<{ reference: string | null }>(
    `SELECT l.reference FROM lignes_facture l JOIN factures f ON f.id = l.facture_id WHERE f.chantier_id = $1 ORDER BY l.ordre`,
    [chantierId]
  );
  return rows.map((r) => r.reference);
}
const casesRef = (page: Page) => page.locator('[data-atlas="reference-ligne"]');
const pressee = (page: Page, repere: string) => page.locator(`[data-atlas="${repere}"]`).getAttribute("aria-pressed");
const titres = (f: FormeEnCases | null | undefined) => (f ? f.lignes.colonnes.map((c) => c.titre) : null);

/** La page de « Votre tableau » de la facture, lue comme son client la lira. */
async function texteDeLaFacture(page: Page): Promise<string> {
  const r = await page.request.get(`${BASE}/api/reglages/tableau-du-papier?document=facture`);
  assert.equal(r.status(), 200);
  const lu = (await r.json()) as { pdf: string };
  return serre(await texteDuPdf(new Uint8Array(Buffer.from(lu.pdf, "base64"))));
}

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const page = await contexte.newPage();
  console.log("=== La case Réf. et la facture en cases, de bout en bout ===\n");

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
  await sansAllure(pool);

  const deLAppli = formeDeLAppli(situationOrdinaire("assujettie", "devis"));
  const geste = ajouterUneColonne(deLAppli, "lignes", "devis");
  assert.ok("forme" in geste);
  const avecRef = geste.forme;
  // La première donnée que le tableau de l'appli ne montre pas : sans elle, la mesure ne prouverait rien.
  assert.equal(avecRef.lignes.colonnes.at(-1)?.donnee, "reference");
  assert.ok(!deLAppli.lignes.colonnes.some((c) => c.donnee === "reference"));

  let chantierId = "";
  // Sans le chantier du premier cas, ceux qui le suivent accusent ce cas-là, pas un écran qui ne répond plus.
  const sonChantier = () => {
    assert.ok(chantierId, "pas de chantier : le premier cas n'a pas abouti");
    return chantierId;
  };
  try {
    await cas("sur son devis, la case Réf. n'est là qu'en cases avec une colonne Réf. ; tapée, elle se range sur la ligne", async () => {
      chantierId = await factureNeuve(page, "Client Réf Cases", { surLeDevis: async (id) => {
        assert.equal(await casesRef(page).count(), 0, "la forme Cause montre une case Réf.");
        await sonDevisEnCases(deLAppli);
        await page.reload({ waitUntil: "networkidle" });
        await page.waitForSelector("text=Total TTC", { timeout: 60_000 });
        assert.equal(await casesRef(page).count(), 0, "un tableau sans colonne Réf. montre une case Réf.");
        await sonDevisEnCases(avecRef);
        await page.reload({ waitUntil: "networkidle" });
        await page.waitForSelector("text=Total TTC", { timeout: 60_000 });
        const premiere = page.getByLabel("Référence 1");
        await premiere.fill("HAI40");
        await page.getByLabel("Description 1").click();
        await attendre(() => referencesDuDevis(id), (r) => r[0] === "HAI40", "la référence tapée sur le devis");
        await page.reload({ waitUntil: "networkidle" });
        assert.equal(await page.getByLabel("Référence 1").inputValue(), "HAI40", "la référence ne revient pas après rechargement");
      } });
    });

    await cas("la facture née du devis porte sa référence", async () => {
      assert.deepEqual(await referencesDeLaFacture(sonChantier()), ["HAI40"]);
    });

    await cas("sur la facture qui suit le devis, la case Réf. de sa ligne se retape et se range", async () => {
      await page.goto(`${BASE}/chantiers/${sonChantier()}/facture/travaux-supplementaires`, { waitUntil: "networkidle" });
      const caseRef = casesRef(page).first();
      await caseRef.waitFor({ timeout: 30_000 });
      assert.equal(await caseRef.inputValue(), "HAI40");
      await caseRef.fill("HAI41");
      await caseRef.blur();
      await attendre(() => referencesDeLaFacture(chantierId), (r) => r[0] === "HAI41", "la référence retapée sur la facture");
    });

    await cas("sur la facture, trois cartes : « Comme le devis » est prise d'office, « Forme Cause » s'en détache et y revient", async () => {
      await page.goto(`${BASE}/reglages/documents/allure?document=facture`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="forme-comme-le-devis"]').waitFor({ timeout: 30_000 });
      assert.equal(await pressee(page, "forme-comme-le-devis"), "true");
      assert.equal(await pressee(page, "forme-cause"), "false");
      assert.equal(await pressee(page, "forme-tableau"), "false");
      await page.locator('[data-atlas="forme-cause"]').click();
      await attendre(() => reglagesDeLaFacture("brouillon"), (r) => r?.formeDuDevis === false && (r.forme ?? null) === null, "la forme Cause de la facture");
      assert.equal(await pressee(page, "forme-cause"), "true");
      // Rien ne s'imprime avant « Valider » : la facture suit encore le devis.
      assert.equal(await reglagesDeLaFacture("valide"), null);
      await page.locator('[data-atlas="forme-comme-le-devis"]').click();
      await attendre(() => reglagesDeLaFacture("brouillon"), (r) => r === null || r.formeDuDevis === true, "la facture qui suit le devis");
      assert.equal(await pressee(page, "forme-comme-le-devis"), "true");
    });

    await cas("« Un tableau en cases » ouvre « Votre tableau » de la facture, parti du tableau du devis, sa page de facture", async () => {
      await page.locator('[data-atlas="forme-tableau"]').click();
      await page.waitForURL(`${BASE}/reglages/documents/allure/tableau?document=facture`, { timeout: 30_000 });
      const brouillon = await attendre(() => reglagesDeLaFacture("brouillon"), (r) => Boolean(r?.forme), "le tableau de la facture");
      assert.equal(brouillon!.formeDuDevis, false);
      assert.deepEqual(titres(brouillon!.forme), titres(avecRef), "le tableau de la facture n'est pas parti de celui du devis");
      await page.locator('[data-atlas="tableau-partie-entouree"]').waitFor({ timeout: 30_000 });
      // Sa page est celle de sa dernière facture émise, s'il en a (`saFactureDeReglage`) : pas
      // forcément celle de ce chantier. La référence d'une ligne sur le papier se tient en base
      // (`test-facture-en-cases-db`) ; ici, la colonne qui la montre.
      const texte = await texteDeLaFacture(page);
      assert.match(texte, /Réf\./, "la page de la facture n'a pas la colonne Réf. du devis");
      assert.match(texte, /Échéance/, "la page montrée n'est pas une facture");
    });

    await cas("son intitulé réécrit et « Valider la facture » : la facture imprime le sien, le devis garde le sien", async () => {
      const i = (await reglagesDeLaFacture("brouillon"))!.forme!.lignes.colonnes.findIndex((c) => c.donnee === "montant");
      await page.locator(`[data-atlas="tableau-intitule-${i}"]`).click();
      await page.locator('[data-atlas="tableau-feuille"]').waitFor({ timeout: 10_000 });
      await page.locator('[data-atlas="tableau-feuille-intitule"]').fill("Montant facturé");
      await page.locator('[data-atlas="tableau-feuille-ok"]').click();
      await attendre(() => reglagesDeLaFacture("brouillon"), (r) => titres(r?.forme)?.[i] === "Montant facturé", "l'intitulé de la facture");
      await valider(page, "Valider la facture");
      await page.locator('[data-atlas="tableau-valide"]', { hasText: "Toutes vos prochaines factures auront cette forme." }).waitFor({ timeout: 10_000 });
      const validee = await attendre(() => reglagesDeLaFacture("valide"), (r) => titres(r?.forme)?.[i] === "Montant facturé", "la forme validée de la facture");
      assert.equal(validee!.formeDuDevis, false);
      assert.deepEqual(await formeDuDevisValidee(), avecRef, "le tableau du devis a bougé");
      assert.match(await texteDeLaFacture(page), /Montantfacturé/);
    });

    await cas("« Placer le logo et les phrases » de la facture ouvre Placer sur la facture, et sa flèche ramène à son tableau", async () => {
      await page.locator('[data-atlas="tableau-placer"]').click();
      await page.waitForURL(`${BASE}/reglages/documents/allure/placer?document=facture&depuis=tableau`, { timeout: 30_000 });
      await page.locator('a[aria-label="Retour"]').first().click();
      await page.waitForURL(`${BASE}/reglages/documents/allure/tableau?document=facture`, { timeout: 30_000 });
      // Ouvert sans page d'avant (un lien rouvert), la flèche sait encore où revenir.
      const seule = await contexte.newPage();
      await seule.goto(`${BASE}/reglages/documents/allure/placer?document=facture&depuis=tableau`, { waitUntil: "networkidle" });
      assert.equal(await seule.locator('a[aria-label="Retour à Votre tableau"]').getAttribute("href"), "/reglages/documents/allure/tableau?document=facture");
      await seule.close();
    });

    await cas("sa colonne Réf. retirée du tableau de la facture : la case quitte la facture, pas le devis", async () => {
      const j = (await reglagesDeLaFacture("valide"))!.forme!.lignes.colonnes.findIndex((c) => c.donnee === "reference");
      await page.locator(`[data-atlas="tableau-intitule-${j}"]`).click();
      await page.locator('[data-atlas="tableau-feuille"]').waitFor({ timeout: 10_000 });
      await page.locator('[data-atlas="tableau-feuille-retirer"]').click();
      await attendre(() => reglagesDeLaFacture("brouillon"), (r) => Boolean(r?.forme) && !r!.forme!.lignes.colonnes.some((c) => c.donnee === "reference"), "la colonne Réf. retirée");
      await valider(page, "Valider la facture");
      await page.goto(`${BASE}/chantiers/${sonChantier()}/facture/travaux-supplementaires`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="total-ttc"]').waitFor({ timeout: 30_000 });
      assert.equal(await casesRef(page).count(), 0, "la facture sans colonne Réf. montre encore la case");
      await page.goto(`${BASE}/chantiers/${chantierId}/devis-complet`, { waitUntil: "networkidle" });
      await page.waitForSelector("text=Total TTC", { timeout: 60_000 });
      assert.ok((await casesRef(page).count()) > 0, "le devis a perdu sa case Réf.");
    });
  } finally {
    await sansAllure(pool);
    await navigateur.close();
    await pool.end();
  }
  console.log(echecs === 0 ? "\n✅ La facture en cases — 0 échec(s)." : `\n❌ La facture en cases : ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
