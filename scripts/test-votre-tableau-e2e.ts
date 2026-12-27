/**
 * « VOTRE TABLEAU », DE BOUT EN BOUT — sa planche du 27 décembre 2026
 * (`appli/soignee/reprendre-son-devis.html`), codée sur son « tu peux coder
 * tout ce qu'on a vu ».
 *
 * Chaque geste part d'où il part, lui (`CLAUDE.md` §5 quater) : la carte
 * « Un tableau en cases » de « L'allure de mes devis », un intitulé touché, un
 * trait tiré au doigt. Et chacun se vérifie en BASE, là où le PDF le lira :
 * le brouillon (`allures_documents`), puis la forme validée
 * (`entreprises.doc_forme`, migration 0260).
 */
import assert from "node:assert/strict";
import { Pool } from "pg";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";
import { sansAllure, valider } from "./_allures-e2e";
import { serre, texteDuPdf } from "./_simulation-du-dossier";
import { formeDeLAppli, type FormeEnCases } from "../src/lib/tableau-en-cases";

const BASE = ADRESSE;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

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

async function formeValidee(): Promise<FormeEnCases | null> {
  const { rows } = await pool.query<{ forme: FormeEnCases | null }>(
    `SELECT doc_forme AS forme FROM entreprises ORDER BY created_at LIMIT 1`
  );
  return rows[0].forme;
}
/**
 * La forme qu'imprimerait « Valider » : celle du brouillon, ou la validée quand
 * il n'en a pas (un brouillon redevenu pareil au validé disparaît).
 */
async function formeARegler(): Promise<FormeEnCases | null> {
  const { rows } = await pool.query<{ forme: FormeEnCases | null }>(
    `SELECT reglages->'forme' AS forme FROM allures_documents
      WHERE entreprise_id = (SELECT id FROM entreprises ORDER BY created_at LIMIT 1) AND document = 'devis' AND etat = 'brouillon'`
  );
  return rows.length === 0 ? formeValidee() : rows[0].forme;
}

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
const titres = (f: FormeEnCases | null | undefined, partie: keyof FormeEnCases = "lignes") =>
  f ? (f[partie] as FormeEnCases["lignes"]).colonnes.map((c) => c.titre) : null;

/** Le doigt posé au milieu d'un repère, tiré de (dx, dy), puis levé. */
async function tirer(page: Page, repere: string, dx: number, dy: number) {
  const boite = await page.locator(`[data-atlas="${repere}"]`).boundingBox();
  assert.ok(boite, `${repere} n'est pas à l'écran`);
  const x = boite.x + boite.width / 2;
  const y = boite.y + boite.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let k = 1; k <= 6; k++) await page.mouse.move(x + (dx * k) / 6, y + (dy * k) / 6);
  await page.mouse.up();
}

async function ouvrirLIntitule(page: Page, i: number) {
  await page.locator(`[data-atlas="tableau-intitule-${i}"]`).click();
  await page.locator('[data-atlas="tableau-feuille"]').waitFor({ timeout: 10_000 });
}

/** La page que « Votre tableau » montre, lue comme son client la lira. */
async function texteDeLaPage(page: Page): Promise<string> {
  const r = await page.request.get(`${BASE}/api/reglages/tableau-du-devis`);
  assert.equal(r.status(), 200);
  const lu = (await r.json()) as { pdf: string };
  return serre(await texteDuPdf(new Uint8Array(Buffer.from(lu.pdf, "base64"))));
}

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await contexte.newPage();
  console.log("=== Votre tableau, de bout en bout ===\n");

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
  await sansAllure(pool);

  await page.goto(`${BASE}/reglages/documents/allure`, {
    waitUntil: "networkidle",
  });

  await cas("« Un tableau en cases » range le tableau de l'appli en brouillon et ouvre « Votre tableau », sa page en cases", async () => {
    assert.equal(await page.locator('[data-atlas="forme-cause"]').getAttribute("aria-pressed"), "true");
    await page.locator('[data-atlas="forme-tableau"]').click();
    await page.waitForURL(`${BASE}/reglages/documents/allure/tableau`, {
      timeout: 30_000,
    });
    assert.deepEqual(await attendre(formeARegler, (f) => f !== null, "le tableau de l'appli"), formeDeLAppli());
    assert.equal(await formeValidee(), null, "le tableau s'imprime avant « Valider »");
    await page.locator('[data-atlas="tableau-partie-entouree"]').waitFor({ timeout: 30_000 });
    assert.match(await texteDeLaPage(page), /P\.U\.HT/, "la page montrée n'est pas en cases");
  });

  await cas("un intitulé réécrit se range ; « Remettre » rend celui de l'appli ; vidé, il reprend le sien", async () => {
    await ouvrirLIntitule(page, 4);
    await page.locator('[data-atlas="tableau-feuille-intitule"]').fill("Montant H");
    await page.locator('[data-atlas="tableau-feuille-ok"]').click();
    await attendre(formeARegler, (f) => titres(f)?.[4] === "Montant H", "l'intitulé réécrit");
    await ouvrirLIntitule(page, 4);
    await page.locator('[data-atlas="tableau-feuille-remettre"]').click();
    await attendre(formeARegler, (f) => titres(f)?.[4] === "Total HT", "l'intitulé remis");
    await page.locator('[data-atlas="tableau-feuille-intitule"]').fill("");
    await page.locator('[data-atlas="tableau-feuille-ok"]').click();
    assert.equal(titres(await formeARegler())?.[4], "Total HT", "un intitulé vide s'est rangé");
    await ouvrirLIntitule(page, 4);
    await page.locator('[data-atlas="tableau-feuille-intitule"]').fill("Montant H");
    await page.locator('[data-atlas="tableau-feuille-ok"]').click();
    await attendre(formeARegler, (f) => titres(f)?.[4] === "Montant H", "l'intitulé réécrit de nouveau");
  });

  await cas("ce qu'un devis doit porter ne se retire pas : le refus se dit dans la feuille, rien ne se range", async () => {
    const avant = await formeARegler();
    await ouvrirLIntitule(page, 0);
    await page.locator('[data-atlas="tableau-montre-rien"]').click();
    await page.locator('[data-atlas="tableau-feuille-refus"]').waitFor({ timeout: 10_000 });
    await page.locator('[data-atlas="tableau-feuille-retirer"]').click();
    await page.locator('[data-atlas="tableau-feuille-refus"]').waitFor({ timeout: 10_000 });
    await page.locator('[data-atlas="tableau-feuille-ok"]').click();
    assert.deepEqual(await formeARegler(), avant);
  });

  await cas("« Retirer la colonne » l'ôte du brouillon ; « Ajouter une colonne » pose la première donnée absente", async () => {
    await ouvrirLIntitule(page, 2);
    await page.locator('[data-atlas="tableau-feuille-retirer"]').click();
    const sans = await attendre(formeARegler, (f) => f?.lignes.colonnes.length === 6, "la colonne retirée");
    assert.ok(!sans!.lignes.colonnes.some((c) => c.donnee === "unite"), JSON.stringify(titres(sans)));
    await page.locator('[data-atlas="tableau-ajouter"]').click();
    // La première donnée que le tableau ne montre pas : la référence.
    const avec = await attendre(formeARegler, (f) => f?.lignes.colonnes.length === 7, "la colonne ajoutée");
    assert.equal(avec!.lignes.colonnes[6].donnee, "reference");
  });

  await cas("un trait tiré au doigt élargit la colonne à sa gauche ; la barre change la hauteur des rangées", async () => {
    const avant = (await formeARegler())!;
    await tirer(page, "tableau-trait-0", -30, 0);
    const apres = await attendre(formeARegler, (f) => f!.lignes.colonnes[0].largeur < avant.lignes.colonnes[0].largeur, "le trait tiré");
    assert.ok(
      Math.abs(apres!.lignes.colonnes.reduce((s, c) => s + c.largeur, 0) - avant.lignes.colonnes.reduce((s, c) => s + c.largeur, 0)) < 0.01,
      "la largeur du tableau a changé"
    );
    await tirer(page, "tableau-hauteur", 0, 30);
    await attendre(formeARegler, (f) => f!.lignes.hauteur > avant.lignes.hauteur, "la hauteur tirée");
  });

  await cas("la case TVA se retire et se remet ; retirée, rien ne s'y ajoute", async () => {
    await page.locator('[data-atlas="tableau-partie-tva"]').click();
    await page.locator('[data-atlas="tableau-tva"]').click();
    await attendre(formeARegler, (f) => f!.tva.retiree === true, "la case TVA retirée");
    assert.equal(await page.locator('[data-atlas="tableau-ajouter"]').count(), 0);
    assert.doesNotMatch(await texteDeLaPage(page), /BaseHT/, "la case TVA s'imprime encore");
    await page.locator('[data-atlas="tableau-tva"]').click();
    await attendre(formeARegler, (f) => f!.tva.retiree === false, "la case TVA remise");
    await page.locator('[data-atlas="tableau-partie-lignes"]').click();
  });

  await cas("« Garder la forme Cause » se défait : « Remettre le tableau » le rend tel qu'il l'avait réglé", async () => {
    const sien = await formeARegler();
    await page.locator('[data-atlas="tableau-cause"]').click();
    await attendre(formeARegler, (f) => f === null, "la forme Cause");
    await page
      .locator('[data-atlas="tableau-reprendre"]', {
        hasText: "Remettre le tableau",
      })
      .waitFor({ timeout: 10_000 });
    await page.waitForFunction(() => !document.querySelector('[data-atlas="tableau-partie-entouree"]'), null, { timeout: 30_000 });
    await page.locator('[data-atlas="tableau-reprendre"]').click();
    assert.deepEqual(await attendre(formeARegler, (f) => f !== null, "le tableau remis"), sien);
  });

  await cas("« Valider le devis » imprime son tableau : la forme validée est la sienne, son intitulé sur la page", async () => {
    const sien = await formeARegler();
    await valider(page, "Valider le devis");
    assert.deepEqual(await attendre(formeValidee, (f) => f !== null, "la forme validée"), sien);
    assert.match(await texteDeLaPage(page), /MontantH/);
  });

  await cas(
    "de retour sur « L'allure », la forme Cause puis « Un tableau en cases » lui rendent SON tableau, pas celui de l'appli",
    async () => {
      const sien = await formeValidee();
      await page.goto(`${BASE}/reglages/documents/allure`, {
        waitUntil: "networkidle",
      });
      assert.equal(await page.locator('[data-atlas="forme-tableau"]').getAttribute("aria-pressed"), "true");
      // L'aperçu en tête montre SON tableau, son intitulé compris : un aperçu de la forme Cause mentirait.
      assert.match(await page.locator('[data-atlas="allure-feuille-lignes"]').innerText(), /Montant H/);
      await page.locator('[data-atlas="forme-cause"]').click();
      await attendre(formeARegler, (f) => f === null, "la forme Cause en brouillon");
      await page.waitForFunction(() => !document.querySelector('[data-atlas="allure-feuille-tableau"]'), null, { timeout: 10_000 });
      assert.deepEqual(await formeValidee(), sien, "la forme validée a bougé avant « Valider »");
      await page.locator('[data-atlas="forme-tableau"]').click();
      await page.waitForURL(`${BASE}/reglages/documents/allure/tableau`, {
        timeout: 30_000,
      });
      assert.deepEqual(await attendre(formeARegler, (f) => f !== null, "son tableau rendu"), sien);
    }
  );

  await cas("la facture n'a pas de tableau en cases à régler", async () => {
    await page.goto(`${BASE}/reglages/documents/allure?document=facture`, {
      waitUntil: "networkidle",
    });
    await page.locator('[data-atlas="logo-placer"]').waitFor({ timeout: 30_000 });
    assert.equal(await page.locator('[data-atlas="forme-tableau"]').count(), 0);
  });

  await sansAllure(pool);
  await navigateur.close();
  await pool.end();
  console.log(echecs === 0 ? "\n✅ Votre tableau — 0 échec(s)." : `\n❌ Votre tableau : ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
