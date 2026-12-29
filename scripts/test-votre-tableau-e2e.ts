/**
 * « VOTRE TABLEAU », DE BOUT EN BOUT — sa planche du 27 décembre 2026
 * (`appli/soignee/reprendre-son-devis.html`), codée sur son « tu peux coder
 * tout ce qu'on a vu ».
 *
 * Chaque geste part d'où il part, lui (`CLAUDE.md` §5 quater) : la carte
 * « Un tableau en cases » de « L'allure de mes devis », un intitulé touché, un
 * trait tiré au doigt. Et chacun se vérifie en BASE, là où le PDF le lira :
 * le brouillon (`allures_documents`), puis la forme validée
 * (`entreprises.doc_forme`, migration 0277).
 */
import assert from "node:assert/strict";
import { Pool } from "pg";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";
import { sansAllure, valider } from "./_allures-e2e";
import { serre, texteDuPdf } from "./_simulation-du-dossier";
import { formeDeLAppli, situationOrdinaire, type FormeEnCases, type Partie } from "../src/lib/tableau-en-cases";
import { HAUTEUR_PAGE, LARGEUR_PAGE } from "../src/lib/places-du-papier";
import type { TraceDocument } from "../src/server/pdf/document-commun";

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
/** Le tableau qu'il a quitté pour la forme Cause, tenu en brouillon jusqu'à « Valider ». */
async function formeQuittee(): Promise<FormeEnCases | null> {
  const { rows } = await pool.query<{ forme: FormeEnCases | null }>(
    `SELECT reglages->'formeQuittee' AS forme FROM allures_documents
      WHERE entreprise_id = (SELECT id FROM entreprises ORDER BY created_at LIMIT 1) AND document = 'devis' AND etat = 'brouillon'`
  );
  return rows[0]?.forme ?? null;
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

type PartieSurLaPage = NonNullable<TraceDocument["parties"]>[number];

/** Les parties de la page que « Votre tableau » montre, telles que le PDF les a posées. */
async function partiesDeLaPage(page: Page): Promise<PartieSurLaPage[]> {
  const r = await page.request.get(`${BASE}/api/reglages/tableau-du-papier?document=devis`);
  return ((await r.json()) as { parties: PartieSurLaPage[] }).parties;
}

/** Le doigt posé sur la page montrée, à l'intitulé de la colonne qui montre `donnee` (en points, comme le PDF). */
async function toucherLaPage(page: Page, partie: Partie, donnee: string) {
  const parties = await partiesDeLaPage(page);
  const p = parties.find((q) => q.partie === partie);
  assert.ok(p, `la page n'a pas de partie ${partie}`);
  const c = p.colonnes.find((k) => k.donnee === donnee);
  assert.ok(c, `la partie ${partie} n'imprime pas ${donnee}`);
  // Par la page elle-même : Playwright la fait venir à l'écran, comme son pouce la ferait défiler.
  const laPage = page.locator('[data-atlas="tableau-page"]');
  const boite = await laPage.boundingBox();
  assert.ok(boite);
  const echelle = boite.width / LARGEUR_PAGE;
  await laPage.click({ position: { x: (c.x + c.largeur / 2) * echelle, y: (HAUTEUR_PAGE - (p.y + p.hauteur) + 6) * echelle } });
}

/** La page que « Votre tableau » montre, lue comme son client la lira. */
async function texteDeLaPage(page: Page): Promise<string> {
  const r = await page.request.get(`${BASE}/api/reglages/tableau-du-papier?document=devis`);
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
    assert.deepEqual(await attendre(formeARegler, (f) => f !== null, "le tableau de l'appli"), formeDeLAppli(situationOrdinaire("assujettie", "devis")));
    assert.equal(await formeValidee(), null, "le tableau s'imprime avant « Valider »");
    await page.locator('[data-atlas="tableau-partie-entouree"]').waitFor({ timeout: 30_000 });
    assert.match(await texteDeLaPage(page), /P\.U\.HT/, "la page montrée n'est pas en cases");
  });

  await cas("l'aperçu de « L'allure » dessine son tableau sans couper un mot, comme le papier : « Unité » rapetisse dans sa colonne étroite", async () => {
    const apercu = await contexte.newPage();
    try {
      await apercu.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
      const cellules = apercu.locator('[data-atlas="allure-feuille-tableau"] span > span');
      const textes = await cellules.allInnerTexts();
      assert.ok(textes.includes("Unité"), `l'aperçu n'a pas la colonne étroite à mesurer : ${textes.join(" | ")}`);
      const coupes = await cellules.evaluateAll((ns) => ns.filter((n) => !/\s/.test((n.textContent ?? "").trim()) && n.getClientRects().length > 1).map((n) => n.textContent));
      assert.deepEqual(coupes, [], "un mot se coupe dans l'aperçu");
    } finally {
      await apercu.close();
    }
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

  await cas("sous chaque intitulé de la bande, la première rangée de son devis, telle que sa page l'imprime", async () => {
    const parties = await partiesDeLaPage(page);
    const forme = (await formeARegler())!;
    for (const partie of ["lignes", "totaux"] as const) {
      await page.locator(`[data-atlas="tableau-partie-${partie}"]`).click();
      const imprimees = parties.find((p) => p.partie === partie)!.colonnes;
      const montrees = await page.locator('[data-atlas^="tableau-exemple-"]').allInnerTexts();
      const attendues = forme[partie].colonnes.map((c) => imprimees.find((x) => x.donnee === c.donnee)?.exemple ?? "");
      assert.deepEqual(montrees.map((t) => t.replace(/\s/g, " ")), attendues.map((t) => t.replace(/\s/g, " ")), `${partie} : la bande ne montre pas ce que la page imprime`);
      const montant = montrees[forme[partie].colonnes.findIndex((c) => c.donnee === (partie === "lignes" ? "montant" : "ttc"))];
      assert.match(montant, /\d,\d{2}/, `${partie} : la bande n'a pas d'exemple de montant`);
    }
    await page.locator('[data-atlas="tableau-partie-lignes"]').click();
  });

  await cas("un intitulé touché SUR LA PAGE ouvre la feuille de sa colonne ; les totaux touchés deviennent la partie réglée", async () => {
    await toucherLaPage(page, "lignes", "montant");
    await page.locator('[data-atlas="tableau-feuille"]').waitFor({ timeout: 10_000 });
    assert.equal(await page.locator('[data-atlas="tableau-feuille-intitule"]').inputValue(), "Montant H", "la feuille d'une autre colonne s'est ouverte");
    assert.equal(await page.locator('[data-atlas="tableau-feuille"] h2').innerText(), "La colonne");
    await page.locator('[data-atlas="tableau-feuille-ok"]').click();
    await page.locator('[data-atlas="tableau-feuille"]').waitFor({ state: "detached", timeout: 10_000 });
    await toucherLaPage(page, "totaux", "ttc");
    await page.locator('[data-atlas="tableau-feuille"]').waitFor({ timeout: 10_000 });
    assert.equal(await page.locator('[data-atlas="tableau-partie-totaux"]').getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator('[data-atlas="tableau-feuille-intitule"]').inputValue(), "Total TTC");
    // Les totaux ont des cases, comme sa planche les nomme.
    assert.equal(await page.locator('[data-atlas="tableau-feuille"] h2').innerText(), "La case");
    assert.equal(await page.locator('[data-atlas="tableau-feuille-retirer"]').innerText(), "Retirer la case");
    await page.locator('[data-atlas="tableau-feuille-ok"]').click();
    assert.equal(await page.locator('[data-atlas="tableau-ajouter"]').innerText(), "Ajouter une case");
    await page.locator('[data-atlas="tableau-partie-lignes"]').click();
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

  await cas("« Garder la forme Cause » se défait, même après avoir rechargé : « Remettre le tableau » le rend tel qu'il l'avait réglé", async () => {
    const sien = await formeARegler();
    await page.locator('[data-atlas="tableau-cause"]').click();
    await attendre(formeARegler, (f) => f === null, "la forme Cause");
    assert.deepEqual(await formeQuittee(), sien, "son tableau quitté n'est pas gardé en brouillon");
    // Sa page rechargée, ou rouverte demain : le tableau quitté est encore là.
    await page.reload({ waitUntil: "networkidle" });
    await page
      .locator('[data-atlas="tableau-reprendre"]', {
        hasText: "Remettre le tableau",
      })
      .waitFor({ timeout: 10_000 });
    await page.waitForFunction(() => !document.querySelector('[data-atlas="tableau-partie-entouree"]'), null, { timeout: 30_000 });
    await page.locator('[data-atlas="tableau-reprendre"]').click();
    assert.deepEqual(await attendre(formeARegler, (f) => f !== null, "le tableau remis"), sien);
    assert.equal(await formeQuittee(), null, "le tableau remis est encore tenu pour quitté");
  });

  await cas("« Valider le devis » imprime son tableau : la forme validée est la sienne, son intitulé sur la page", async () => {
    const sien = await formeARegler();
    await valider(page, "Valider le devis");
    assert.deepEqual(await attendre(formeValidee, (f) => f !== null, "la forme validée"), sien);
    await page.locator('[data-atlas="tableau-valide"]', { hasText: "Tous vos prochains devis auront cette forme." }).waitFor({ timeout: 10_000 });
    assert.match(await texteDeLaPage(page), /MontantH/);
  });

  await cas("« Placer le logo et les phrases » ouvre Placer sur la page en cases, et sa flèche ramène à « Votre tableau »", async () => {
    await page.locator('[data-atlas="tableau-placer"]').click();
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer?depuis=tableau`, { timeout: 30_000 });
    const r = await page.request.get(`${BASE}/api/reglages/papier-a-placer?document=devis`);
    const lu = (await r.json()) as { enTete: { ensemble?: true } };
    assert.equal(lu.enTete.ensemble, true, "Placer ne reçoit pas l'en-tête d'un seul bloc de la page en cases");
    await page.locator('a[aria-label="Retour"]').first().click();
    await page.waitForURL(`${BASE}/reglages/documents/allure/tableau`, { timeout: 30_000 });
    // Ouvert sans page d'avant (un lien rouvert), la flèche sait encore où revenir.
    const seule = await contexte.newPage();
    await seule.goto(`${BASE}/reglages/documents/allure/placer?depuis=tableau`, { waitUntil: "networkidle" });
    assert.equal(await seule.locator('a[aria-label="Retour à Votre tableau"]').getAttribute("href"), "/reglages/documents/allure/tableau");
    await seule.close();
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

  // Sa B du 28 décembre 2026 (« Pour la facture faut mettre à la fois la A et
  // la B ») : la facture suit le tableau du devis, sans un second à régler.
  await cas("« La même chose pour la facture » : la facture suit le tableau du devis, et l'écran dit qu'ils sont pareils", async () => {
    await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
    await page.click('[data-atlas="typo-merriweather"]');
    await page.locator('[data-atlas="allure-meme-chose"]').click();
    await page.locator('[data-atlas="allure-pareils"]').waitFor({ timeout: 20_000 });
    const { rows } = await pool.query<{ forme: unknown; suit: boolean | null }>(
      `SELECT reglages->'forme' AS forme, (reglages->>'formeDuDevis')::boolean AS suit FROM allures_documents
        WHERE document = 'facture' AND etat = 'brouillon' AND entreprise_id = (SELECT id FROM entreprises ORDER BY created_at LIMIT 1)`
    );
    assert.equal(rows[0]?.forme ?? null, null, "la facture a pris une copie du tableau du devis, qui ne le suivrait plus");
    assert.equal(rows[0]?.suit, true, "la facture ne suit pas le tableau du devis");
  });

  await cas("sur la facture, « Comme le devis » est prise, à côté de « Forme Cause » et d'« Un tableau en cases »", async () => {
    await page.goto(`${BASE}/reglages/documents/allure?document=facture`, {
      waitUntil: "networkidle",
    });
    await page.locator('[data-atlas="logo-placer"]').waitFor({ timeout: 30_000 });
    assert.equal(await page.locator('[data-atlas="forme-comme-le-devis"]').getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator('[data-atlas="forme-cause"]').getAttribute("aria-pressed"), "false");
    assert.equal(await page.locator('[data-atlas="forme-tableau"]').getAttribute("aria-pressed"), "false");
    // L'aperçu de la facture montre le tableau qu'elle imprimera : celui du devis.
    assert.match(await page.locator('[data-atlas="allure-feuille-lignes"]').innerText(), /Montant H/);
  });

  await cas("en franchise de TVA, le tableau de l'appli n'a ni colonne de TVA ni case TVA, et l'aperçu non plus", async () => {
    const { rows } = await pool.query<{ regime: string }>(`SELECT regime_tva AS regime FROM entreprises ORDER BY created_at LIMIT 1`);
    await sansAllure(pool);
    await pool.query(`UPDATE entreprises SET regime_tva = 'franchise' WHERE id = (SELECT id FROM entreprises ORDER BY created_at LIMIT 1)`);
    try {
      await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="forme-tableau"]').click();
      await page.waitForURL(`${BASE}/reglages/documents/allure/tableau`, { timeout: 30_000 });
      const f = await attendre(formeARegler, (v) => v !== null, "le tableau de l'appli en franchise");
      assert.deepEqual(f, formeDeLAppli(situationOrdinaire("franchise", "devis")));
      assert.ok(!f!.lignes.colonnes.some((c) => c.donnee === "tva" || c.donnee === "ttc"), JSON.stringify(titres(f)));
      assert.equal(f!.tva.retiree, true);
      await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="allure-feuille-lignes"]').waitFor({ timeout: 10_000 });
      assert.equal(await page.locator('[data-atlas="allure-feuille-tva"]').count(), 0, "l'aperçu montre une case TVA en franchise");
      assert.doesNotMatch(await page.locator('[data-atlas="allure-feuille-lignes"]').innerText(), /TVA|TTC/);
    } finally {
      await pool.query(`UPDATE entreprises SET regime_tva = $1 WHERE id = (SELECT id FROM entreprises ORDER BY created_at LIMIT 1)`, [rows[0].regime]);
    }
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
