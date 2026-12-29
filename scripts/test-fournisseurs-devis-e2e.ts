import assert from "node:assert/strict";
import { Pool } from "pg";
import sharp from "sharp";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { devices, type Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";
import { ecrireArchiveZip } from "../src/lib/archive-zip";

// **« Simule plusieurs devis, vois si les prix s'ajoutent correctement,
// vérifie et corrige chaque étape. »** Sa demande du 16 décembre 2026, avec la
// capture d'un devis reçu affiché entre deux bandes noires, qu'il ne pouvait
// pas agrandir.
//
// Les règles sont éprouvées sans navigateur (`test-devis-fournisseur-lu.ts`,
// `test-import-tarifs.ts`, `test-bandes-d-une-capture.ts`). Ce que CETTE suite
// tient, c'est SON parcours, par SES gestes : appuyer sur « PDF, photo ou
// Excel », choisir le fichier, décocher, ajouter, regarder ses prix, ouvrir un
// devis, l'agrandir, revenir. Puis la base, au centime près.
//
// Ce qu'elle a trouvé en s'écrivant, et qui reste ici pour toujours :
//   - le devis en photo montré en noir, sans zoom (étape 6) ;
//   - « Donnez son nom. », refus de la partie Prix, resté sous les devis (étape 8) ;
//   - un PDF de cinq pages refusé comme une attestation (étape 7) ;
//   - un prix tapé à 0,00 € accepté, « 8,90 € » refusé (étape 9).
//
// Et sa décision du même soir : *« un devis avec de nouveaux prix remplace
// l'ancien »* (étapes 4 bis et 10), comme une facture (étape 5).

const BASE = ADRESSE;
// Des noms uniques à chaque passage : au second, des prix déjà là feraient
// croire à des doublons, ou à des prix qui ne s'ajoutent pas.
const M = `E2E${Date.now() % 100_000_000}`;
const SOCIETE = `Pépinières ${M}`;
const NEGOCE = `Négoce ${M}`;

const csv = (lignes: string[]) => Buffer.from(["Désignation;Prix HT;Unité", ...lignes].join("\n"), "utf8");

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...devices["iPhone 13"] });
  const page = await contexte.newPage();
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const societes: string[] = [];

  try {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));

    // ── 1. Le fournisseur se crée, et sa fiche s'ouvre à une adresse ────────
    await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="nom-nouvelle-societe"]').fill(SOCIETE);
    await page.locator('[data-atlas="ajouter-societe"]').click();
    await page.locator('[data-atlas="societe"]', { hasText: SOCIETE }).first().click();
    await page.locator('[data-atlas="fiche-societe"]').waitFor();
    const societeId = await idDeLaSociete(pool, SOCIETE);
    societes.push(societeId);
    assert.match(page.url(), new RegExp(`fiche=${societeId}`), "La fiche ouverte n'est pas dans l'adresse : un retour la refermerait.");
    console.log("  ✓ le fournisseur se crée, sa fiche s'ouvre à son adresse");

    // ── 2. Un premier devis, en CSV : rien n'est écrit avant son appui ─────
    await page.locator('[data-atlas="partie-devis"]').click();
    await page.waitForURL(/partie=devis/);
    await page.locator('[data-atlas="nom-devis"]').fill(`Devis plantations ${M}`);
    await deposer(page, "fichier-devis", {
      name: "devis-plantations.csv",
      mimeType: "text/csv",
      buffer: csv([
        `Albizia julibrissin 14/16 ${M};235,00;u`,
        `Terreau plantation 50 L ${M};12,50;sac`,
        `Gazon de placage ${M};1 234,56 € HT;m2`,
        `Paillage de chanvre ${M};0,125;kg`,
        `Livraison ${M};0,00;forfait`,
        `Pose ${M};sur demande;`,
      ]),
    });
    const lu = page.locator('[data-atlas="lu-sur-le-devis"]');
    await lu.waitFor();
    const ecranLu = espaces(await lu.innerText());
    assert.match(ecranLu, /235,00 € par pièce/, `Le premier prix est mal lu : « ${ecranLu} »`);
    assert.match(ecranLu, /1 234,56 € par m²/, "Un prix à milliers suivi de « € HT » n'est pas lu.");
    assert.match(ecranLu, /0,13 € par kg/, "0,125 € ne s'arrondit pas au centime le plus proche.");
    // Le compte, pas la phrase : elle vient de la règle (`ecarteesEnMots`).
    const ecartees = espaces(await page.locator('[data-atlas="lignes-ecartees"]').innerText());
    assert.match(ecartees, /^2 lignes /, `Le prix à 0,00 € et « sur demande » doivent être comptés : « ${ecartees} »`);
    assert.doesNotMatch(ecranLu, /Livraison/, "Un prix à 0,00 € a été pris pour un prix.");
    assert.equal(await boutonPrendre(page), "Ajouter ces 4 prix");
    assert.equal((await prixActifs(pool, societeId)).length, 0, "Déposer le devis a déjà écrit des prix : son appui ne sert plus à rien.");
    console.log("  ✓ le devis est lu au centime, les lignes sans prix sont dites, rien n'est écrit");

    await lu.getByRole("button", { name: /Paillage de chanvre/ }).click();
    assert.equal(await boutonPrendre(page), "Ajouter ces 3 prix");
    await page.locator('[data-atlas="prendre-les-prix"]').click();
    await lu.waitFor({ state: "detached" });
    const devis1 = await idDuRecu(pool, societeId, `Devis plantations ${M}`);
    assert.deepEqual(resume(await prixActifs(pool, societeId)), [
      `Albizia julibrissin 14/16 ${M}|pièce|235.00|`,
      `Gazon de placage ${M}|m²|1234.56|`,
      `Terreau plantation 50 L ${M}|sac|12.50|`,
    ]);
    for (const p of await prixActifs(pool, societeId)) {
      assert.equal(p.devis_recu_id, devis1, `${p.nom} n'est pas rattaché au devis qui l'a donné.`);
      assert.match(p.source, new RegExp(`Devis plantations ${M}`), `${p.nom} ne dit pas d'où vient son prix.`);
    }
    console.log("  ✓ seuls les prix cochés arrivent, au centime, rattachés à leur devis");

    // ── 3. Ils se lisent dans « Prix » ──────────────────────────────────────
    await page.locator('[data-atlas="partie-prix"]').click();
    const albizia = page.locator('[data-atlas="prix-achat"]', { hasText: `Albizia julibrissin 14/16 ${M}` });
    await albizia.waitFor();
    // Le hors taxes, puis ce qu'il paiera : un tableur ne dit pas la TVA (sa planche du 28 décembre 2026).
    assert.match(espaces(await albizia.innerText()), /235,00 € HT\s+TVA à donner\s+par pièce/);
    assert.equal(await page.locator('[data-atlas="prix-achat"]').count(), 3);
    console.log("  ✓ la partie Prix montre les trois prix, tels qu'il les paie");

    // ── 4. Un second devis, en Excel : il ajoute, il ne touche pas au premier
    await page.locator('[data-atlas="partie-devis"]').click();
    await page.locator('[data-atlas="nom-devis"]').fill(`Devis complément ${M}`);
    await deposer(page, "fichier-devis", {
      name: "complement.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: await classeur([
        ["Désignation", "Prix HT", "Unité"],
        [`Albizia julibrissin 16/18 ${M}`, 420, "u"],
        [`Engrais organique ${M}`, 18.9, "sac"],
      ]),
    });
    await lu.waitFor();
    assert.equal(await boutonPrendre(page), "Ajouter ces 2 prix");
    await page.locator('[data-atlas="prendre-les-prix"]').click();
    await lu.waitFor({ state: "detached" });
    assert.deepEqual(resume(await prixActifs(pool, societeId)), [
      `Albizia julibrissin 14/16 ${M}|pièce|235.00|`,
      `Albizia julibrissin 16/18 ${M}|pièce|420.00|`,
      `Engrais organique ${M}|sac|18.90|`,
      `Gazon de placage ${M}|m²|1234.56|`,
      `Terreau plantation 50 L ${M}|sac|12.50|`,
    ]);
    console.log("  ✓ un second devis, en Excel, ajoute ses prix sans toucher aux premiers");

    // ── 4 bis. Un devis plus récent REMPLACE le prix qu'il change ───────────
    // Jusqu'au 16 décembre 2026, il ajoutait : deux prix du même engrais
    // cohabitaient, et le chiffrage proposait le moins cher, donc le vieux.
    await page.locator('[data-atlas="nom-devis"]').fill(`Devis révisé ${M}`);
    await deposer(page, "fichier-devis", {
      name: "revise.csv",
      mimeType: "text/csv",
      buffer: csv([`Engrais organique ${M};19,90;sac`, `Gazon de placage ${M};1 234,56;m2`]),
    });
    await lu.waitFor();
    assert.equal(
      espaces(await lu.getByRole("button", { name: /Engrais organique/ }).locator("s").innerText()),
      "18,90 €",
      "Le devis ne montre pas, barré, le prix qu'il remplace."
    );
    assert.equal(await lu.getByRole("button", { name: /Gazon de placage/ }).locator("s").count(), 0, "Un prix inchangé ne se barre pas.");
    assert.equal(await boutonPrendre(page), "Ajouter ces 2 prix");
    await page.locator('[data-atlas="prendre-les-prix"]').click();
    await lu.waitFor({ state: "detached" });
    const revise = await idDuRecu(pool, societeId, `Devis révisé ${M}`);
    const apresRevise = await prixActifs(pool, societeId);
    assert.deepEqual(resume(apresRevise), [
      `Albizia julibrissin 14/16 ${M}|pièce|235.00|`,
      `Albizia julibrissin 16/18 ${M}|pièce|420.00|`,
      `Engrais organique ${M}|sac|19.90|18.90`,
      `Gazon de placage ${M}|m²|1234.56|`,
      `Terreau plantation 50 L ${M}|sac|12.50|`,
    ], "Le devis révisé devait remplacer l'engrais, pas l'ajouter à côté.");
    assert.equal(apresRevise.find((p) => p.nom.startsWith("Engrais"))?.devis_recu_id, revise);
    console.log("  ✓ un devis plus récent remplace le prix qu'il change, l'ancien se lit barré");

    // ── 5. Une facture : elle remplace ce qu'elle confirme, l'ancien barré ──
    await page.locator('[data-atlas="partie-factures"]').click();
    await page.waitForURL(/partie=factures/);
    await page.locator('[data-atlas="nom-facture"]').fill(`Facture janvier ${M}`);
    await deposer(page, "fichier-facture", {
      name: "facture.csv",
      mimeType: "text/csv",
      buffer: csv([
        `Albizia julibrissin 14/16 ${M};249,00;u`,
        `Terreau plantation 50 L ${M};12,50;sac`,
        `Sable 0/4 ${M};45,00;m3`,
      ]),
    });
    await lu.waitFor();
    const hausse = lu.getByRole("button", { name: /Albizia julibrissin 14\/16/ });
    assert.equal(espaces(await hausse.locator("s").innerText()), "235,00 €", "La facture ne montre pas, barré, le prix qu'elle remplace.");
    assert.equal(await lu.getByRole("button", { name: /Terreau/ }).locator("s").count(), 0, "Un prix inchangé ne se barre pas.");
    assert.equal(await boutonPrendre(page), "Ajouter ces 3 prix");
    await page.locator('[data-atlas="prendre-les-prix"]').click();
    await lu.waitFor({ state: "detached" });
    const facture = await idDuRecu(pool, societeId, `Facture janvier ${M}`);
    const apresFacture = await prixActifs(pool, societeId);
    assert.deepEqual(resume(apresFacture), [
      `Albizia julibrissin 14/16 ${M}|pièce|249.00|235.00`,
      `Albizia julibrissin 16/18 ${M}|pièce|420.00|`,
      `Engrais organique ${M}|sac|19.90|18.90`,
      `Gazon de placage ${M}|m²|1234.56|`,
      `Sable 0/4 ${M}|m³|45.00|`,
      `Terreau plantation 50 L ${M}|sac|12.50|`,
    ]);
    assert.equal(apresFacture.find((p) => p.nom.startsWith("Albizia julibrissin 14/16"))?.devis_recu_id, facture);
    const { rows: retires } = await pool.query(
      `SELECT nom, prix_ht::text AS prix FROM prix_achat WHERE societe_id = $1 AND deleted_at IS NOT NULL ORDER BY nom`,
      [societeId]
    );
    assert.deepEqual(
      retires.map((r) => `${r.nom}|${r.prix}`),
      [
        `Albizia julibrissin 14/16 ${M}|235.00`,
        `Engrais organique ${M}|18.90`,
        `Gazon de placage ${M}|1234.56`,
        `Terreau plantation 50 L ${M}|12.50`,
      ],
      "Le devis révisé et la facture devaient retirer les prix qu'ils remplacent, et eux seuls."
    );
    await page.locator('[data-atlas="partie-prix"]').click();
    const albiziaPaye = page.locator('[data-atlas="prix-achat"]', { hasText: `Albizia julibrissin 14/16 ${M}` });
    await albiziaPaye.waitFor();
    assert.equal(espaces(await albiziaPaye.locator('[data-atlas="prix-avant"]').innerText()), "235,00 €");
    assert.match(espaces(await albiziaPaye.innerText()), /249,00 €/);
    assert.equal(await page.locator('[data-atlas="prix-achat"]').count(), 6);
    console.log("  ✓ la facture remplace les prix qu'elle confirme, l'ancien se lit barré, rien ne double");

    // ── 6. SA capture : un devis en photo, bandes noires comprises ─────────
    await page.locator('[data-atlas="partie-devis"]').click();
    await page.locator('[data-atlas="nom-devis"]').fill(`Capture ${M}`);
    await deposer(page, "fichier-devis", { name: "Screenshot_20261216.png", mimeType: "image/png", buffer: await captureDUnDevis() });
    await lireOuLaisser(page);
    const photo = page.locator('[data-atlas="devis-recu"]', { hasText: `Capture ${M}` });
    await photo.waitFor();
    await photo.locator('[data-atlas="voir-le-document"]').click();
    await page.waitForURL(/\/documents\/pdf\?/);
    const capture = await idDuRecu(pool, societeId, `Capture ${M}`);
    const adresse = new URL(page.url());
    assert.equal(adresse.searchParams.get("fichier"), `/reglages/fournisseurs/devis/${capture}/pdf`, "« Voir » n'ouvre pas le devis dans la visionneuse de Cause.");
    assert.equal(adresse.searchParams.get("titre"), `Capture ${M}`);
    assert.equal(adresse.searchParams.get("de"), `Devis de ${SOCIETE}`);
    const cadre = page.locator('[data-atlas="photo-du-document"]');
    await cadre.waitFor();
    const boite = await cadre.boundingBox();
    assert.ok(boite && boite.width > 100, "La photo du devis ne s'est pas peinte.");
    // Le fichier fait 1080 × 2340 (0,46) ; la page qu'il porte, une A4 (0,71).
    // Le cadre a la forme de la page : les bandes sombres sont parties.
    const forme = boite.width / boite.height;
    assert.ok(Math.abs(forme - 0.707) < 0.03, `Les bandes noires sont encore là : cadre de ${boite.width} × ${boite.height}.`);
    console.log("  ✓ « Voir » ouvre la capture dans la visionneuse, sans ses bandes noires");

    const x = boite.x + boite.width / 2;
    const y = boite.y + boite.height / 3;
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(80);
    await page.touchscreen.tap(x, y);
    await page.locator('[data-atlas="page-entiere"]').waitFor();
    // Le zoom s'anime : on attend qu'il se pose, plutôt que de le lire en route.
    const agrandi = await page
      .waitForFunction(
        () => Number((document.querySelector('[data-atlas="document-zoome"]') as HTMLElement | null)?.style.zoom) >= 2,
        null,
        { timeout: 5_000 }
      )
      .then(
        () => true,
        () => false
      );
    assert.ok(agrandi, "Deux touches n'agrandissent pas le devis.");
    await page.locator('[data-atlas="page-entiere"]').click();
    await page.locator('[data-atlas="page-entiere"]').waitFor({ state: "detached" });
    console.log("  ✓ deux touches l'agrandissent, « Page entière » le rend entier");

    await page.getByRole("link", { name: "Retour", exact: true }).click();
    await page.waitForURL(/\/reglages\/fournisseurs\?/);
    assert.equal(new URL(page.url()).searchParams.get("fiche"), societeId);
    assert.equal(new URL(page.url()).searchParams.get("partie"), "devis");
    await photo.waitFor();
    console.log("  ✓ le retour rouvre sa fiche, sur ses devis");

    // ── 7. Un devis en PDF de cinq pages : gardé, et lisible ───────────────
    await page.locator('[data-atlas="nom-devis"]').fill(`PDF ${M}`);
    await deposer(page, "fichier-devis", { name: "devis-5-pages.pdf", mimeType: "application/pdf", buffer: await devisEnPdf(5) });
    const refus = page.locator('[data-atlas="refus-fiche"]');
    const pdf = page.locator('[data-atlas="devis-recu"]', { hasText: `PDF ${M}` });
    await Promise.race([pdf.waitFor(), refus.waitFor()]);
    assert.equal(await refus.count(), 0, `Un devis de cinq pages est refusé : « ${await refus.first().innerText().catch(() => "")} »`);
    await lireOuLaisser(page);
    await pdf.locator('[data-atlas="voir-le-document"]').click();
    await page.waitForURL(/\/documents\/pdf\?/);
    await page.locator('[data-atlas="page-pdf"]').nth(4).waitFor();
    assert.equal(await page.locator('[data-atlas="page-pdf"]').count(), 5);
    await page.getByRole("link", { name: "Retour", exact: true }).click();
    await page.waitForURL(/partie=devis/);
    console.log("  ✓ un PDF de cinq pages se garde et s'ouvre, ses cinq pages peintes");

    // ── 7 bis. SA demande du 26 décembre 2026 : retirer un devis gardé ─────
    // Deux photos d'essai restaient sous sa fiche, sans geste pour les enlever.
    // Le geste de tous les retraits : la ligne part, « Annuler » la rend, et
    // rien n'est écrit tant que le tiroir est ouvert (`useRetraits`).
    const captureId = await idDuRecu(pool, societeId, `Capture ${M}`);
    const retireEnBase = async (id: string) => (await pool.query(`SELECT deleted_at IS NOT NULL AS r FROM devis_recus WHERE id = $1`, [id])).rows[0].r as boolean;
    await photo.locator('[data-atlas="retirer-le-devis"]').click();
    await photo.waitFor({ state: "detached" });
    await page.getByRole("button", { name: `Annuler le retrait du devis « Capture ${M} »` }).click();
    await photo.waitFor();
    assert.equal(await retireEnBase(captureId), false, "« Annuler » n'a pas rendu le devis : il est retiré en base.");
    // L'écriture part à la fermeture du tiroir : on attend sa réponse, pas un délai.
    const ecriture = page.waitForResponse((r) => r.request().method() === "POST" && "next-action" in r.request().headers(), { timeout: 15_000 });
    await photo.locator('[data-atlas="retirer-le-devis"]').click();
    await photo.waitFor({ state: "detached" });
    assert.equal(await retireEnBase(captureId), false, "Le devis est retiré en base avant que le tiroir se ferme : « Annuler » mentirait.");
    await page.waitForFunction(() => !document.querySelector('[aria-label^="Annuler le retrait du devis"]'), null, { timeout: 15_000 });
    await ecriture;
    assert.equal(await retireEnBase(captureId), true, "Le tiroir fermé, le devis n'est pas retiré en base.");
    await page.reload({ waitUntil: "networkidle" });
    await pdf.waitFor();
    assert.equal(await photo.count(), 0, "Le devis retiré revient au rechargement.");
    assert.equal(await page.locator('[data-atlas="facture-recue"] [data-atlas="retirer-le-devis"]').count(), 0);
    console.log("  ✓ un devis gardé se retire, « Annuler » le rend, et il ne revient pas");

    // ── 7 ter. Sa remarque du 27 décembre 2026 : « les devis supprimés
    // n'enlèvent pas les lignes de prix ajoutées ». Le devis révisé a remplacé
    // l'engrais du complément (18,90 €) et le gazon du premier devis : retiré,
    // il emporte ses deux prix, et les leurs reviennent.
    const complement = await idDuRecu(pool, societeId, `Devis complément ${M}`);
    const reviseLigne = page.locator('[data-atlas="devis-recu"]', { hasText: `Devis révisé ${M}` });
    const prixDuRevise = page.locator('[data-atlas="prix-achat"]', { hasText: `Devis révisé ${M}` });
    // « Annuler » ne quitte pas l'écran avec son onglet : retiré, puis « Prix »
    // touché pour voir ses prix partir, le devis se rend depuis là.
    await reviseLigne.locator('[data-atlas="retirer-le-devis"]').click();
    await reviseLigne.waitFor({ state: "detached" });
    await page.locator('[data-atlas="partie-prix"]').click();
    await page.locator('[data-atlas="article-nom"]').waitFor();
    assert.equal(await prixDuRevise.count(), 0, "Les prix du devis qu'on retire se voient sous « Prix ».");
    await page.getByRole("button", { name: `Annuler le retrait du devis « Devis révisé ${M} »` }).click();
    await prixDuRevise.first().waitFor();
    assert.equal(await retireEnBase(revise), false, "« Annuler » touché sous « Prix » n'a pas rendu le devis.");
    assert.ok(resume(await prixActifs(pool, societeId)).includes(`Engrais organique ${M}|sac|19.90|18.90`), "« Annuler » a laissé partir les prix du devis.");
    await page.locator('[data-atlas="partie-devis"]').click();
    await reviseLigne.waitFor();
    // La réponse attendue est celle du retrait de CE devis, son identifiant dans
    // le corps : changer d'onglet poste aussi.
    const ecritureRevise = page.waitForResponse(
      (r) => r.request().method() === "POST" && "next-action" in r.request().headers() && (r.request().postData() ?? "").includes(revise),
      { timeout: 15_000 }
    );
    // Chaque fois que le nombre de ses lignes à l'écran change, l'heure et le
    // nombre. Mesuré le 27 décembre 2026 avant correction : [[27,0],[6068,2],
    // [6116,0]], ses deux prix revenus 48 ms entre l'écriture et la page
    // redemandée (`useRetraits`). En texte : tsx habillerait une fonction d'un
    // `__name` que la page ne connaît pas.
    await page.evaluate(`window.__lignesDuRetire = [];
      new MutationObserver(function () {
        var n = Array.prototype.filter.call(document.querySelectorAll('[data-atlas="prix-achat"], [data-atlas="devis-recu"]'), function (e) { return (e.textContent || '').indexOf(${JSON.stringify(`Devis révisé ${M}`)}) >= 0; }).length;
        var j = window.__lignesDuRetire;
        if (j.length === 0 || j[j.length - 1] !== n) j.push(n);
      }).observe(document.body, { subtree: true, childList: true, characterData: true });`);
    await reviseLigne.locator('[data-atlas="retirer-le-devis"]').click();
    await reviseLigne.waitFor({ state: "detached" });
    await page.locator('[data-atlas="partie-prix"]').click();
    const engrais = page.locator('[data-atlas="prix-achat"]', { hasText: `Engrais organique ${M}` });
    assert.equal(await engrais.count(), 0, "Les prix du devis qu'on retire se voient encore pendant que « Annuler » est là.");
    assert.ok(resume(await prixActifs(pool, societeId)).includes(`Engrais organique ${M}|sac|19.90|18.90`), "Les prix du devis sont retirés en base avant que le tiroir se ferme.");
    await ecritureRevise;
    const apresRetrait = await prixActifs(pool, societeId);
    assert.deepEqual(resume(apresRetrait), [
      `Albizia julibrissin 14/16 ${M}|pièce|249.00|235.00`,
      `Albizia julibrissin 16/18 ${M}|pièce|420.00|`,
      `Engrais organique ${M}|sac|18.90|`,
      `Gazon de placage ${M}|m²|1234.56|`,
      `Sable 0/4 ${M}|m³|45.00|`,
      `Terreau plantation 50 L ${M}|sac|12.50|`,
    ], "Le devis retiré devait emporter ses prix et rendre ceux qu'il avait remplacés.");
    assert.equal(apresRetrait.find((p) => p.nom.startsWith("Engrais"))?.devis_recu_id, complement);
    assert.equal(apresRetrait.find((p) => p.nom.startsWith("Gazon"))?.devis_recu_id, devis1);
    await engrais.filter({ hasText: `Devis complément ${M}` }).waitFor({ timeout: 15_000 });
    assert.match(espaces(await engrais.innerText()), /18,90 € HT\s+TVA à donner\s+par sac/, "L'engrais du complément n'est pas revenu à l'écran.");
    assert.equal(await prixDuRevise.count(), 0, "Un prix du devis retiré se voit encore.");
    const journal = (await page.evaluate("window.__lignesDuRetire")) as number[];
    assert.deepEqual(journal.filter((n) => n > 0), [], `Une ligne du devis retiré a reparu entre l'écriture et la page redemandée : ${JSON.stringify(journal)}`);
    await page.locator('[data-atlas="partie-devis"]').click();
    await pdf.waitFor();
    console.log("  ✓ un devis retiré emporte ses prix, et ceux qu'il avait remplacés reviennent ; « Annuler » le rend depuis « Prix »");

    // ── 8. Un refus d'une partie ne s'affiche pas sous une autre ───────────
    await page.locator('[data-atlas="partie-prix"]').click();
    await page.locator('[data-atlas="ajouter-prix"]').click();
    await page.locator('[data-atlas="fiche-societe"]').getByText("Donnez son nom.").waitFor();
    await page.locator('[data-atlas="partie-devis"]').click();
    await page.locator('[data-atlas="nom-devis"]').waitFor();
    assert.equal(
      await page.locator('[data-atlas="fiche-societe"]').getByText("Donnez son nom.").count(),
      0,
      "Le refus de la partie Prix reste affiché sous les devis : c'est sa capture du 16 décembre."
    );
    console.log("  ✓ « Donnez son nom. » ne suit plus d'une partie à l'autre");

    // ── 9. Un prix tapé à la main, par la règle du prix lu ──────────────────
    // Il passait par une autre règle : 0,00 € entrait (et le chiffrage
    // l'aurait proposé comme le moins cher), « 8,90 € » était refusé.
    await page.locator('[data-atlas="partie-prix"]').click();
    await page.locator('[data-atlas="article-nom"]').fill(`Arrosoir ${M}`);
    await page.locator('[data-atlas="article-prix"]').fill("0,00");
    await page.locator('[data-atlas="ajouter-prix"]').click();
    await page.locator('[data-atlas="refus-fiche"]', { hasText: "Tapez son prix hors taxes." }).waitFor();
    assert.ok(!resume(await prixActifs(pool, societeId)).some((l) => l.startsWith(`Arrosoir ${M}|`)), "Un prix à 0,00 € a été enregistré.");
    await page.locator('[data-atlas="article-prix"]').fill("8,90 €");
    await page.locator('[data-atlas="ajouter-prix"]').click();
    await page.locator('[data-atlas="prix-achat"]', { hasText: `Arrosoir ${M}` }).waitFor();
    assert.ok(resume(await prixActifs(pool, societeId)).includes(`Arrosoir ${M}|pièce|8.90|`));
    console.log("  ✓ un prix tapé à zéro est refusé, « 8,90 € » s'ajoute au centime");

    // « Annuler » d'un prix ne quitte pas l'écran avec son onglet non plus : il
    // se pose en bas de la fiche sous « Devis » (27 décembre 2026).
    const arrosoir = page.locator('[data-atlas="prix-achat"]', { hasText: `Arrosoir ${M}` });
    await page.getByRole("button", { name: `Retirer le prix « Arrosoir ${M} »` }).click();
    await arrosoir.waitFor({ state: "detached" });
    await page.locator('[data-atlas="partie-devis"]').click();
    await page.locator('[data-atlas="nom-devis"]').waitFor();
    await page.getByRole("button", { name: `Annuler le retrait du prix « Arrosoir ${M} »` }).click();
    await page.locator('[data-atlas="partie-prix"]').click();
    await arrosoir.waitFor();
    assert.ok(resume(await prixActifs(pool, societeId)).includes(`Arrosoir ${M}|pièce|8.90|`), "« Annuler » touché sous « Devis » a laissé partir le prix.");
    console.log("  ✓ « Annuler » d'un prix retiré se touche depuis « Devis »");

    // Un document déposé pendant qu'un prix attend son retrait : l'écran le
    // rapproche sans ce prix, le serveur doit faire de même (la revue des
    // oublis du 27 décembre 2026). Avant, l'écran montrait « Arrosoir »
    // nouveau, et le serveur remplaçait le prix en cours de retrait.
    await page.getByRole("button", { name: `Retirer le prix « Arrosoir ${M} »` }).click();
    await arrosoir.waitFor({ state: "detached" });
    await page.locator('[data-atlas="partie-devis"]').click();
    await page.locator('[data-atlas="nom-devis"]').fill(`Devis arrosoir ${M}`);
    await deposer(page, "fichier-devis", { name: "arrosoir.csv", mimeType: "text/csv", buffer: csv([`Arrosoir ${M};9,50;pièce`]) });
    await lu.waitFor();
    assert.equal(await lu.getByRole("button", { name: /Arrosoir/ }).locator("s").count(), 0, "Le prix en cours de retrait se lit barré sur le document.");
    // Le contrôle ne conclut que si le retrait attend encore : écrit avant
    // l'appui, il n'éprouverait rien.
    assert.equal(await page.getByRole("button", { name: `Annuler le retrait du prix « Arrosoir ${M} »` }).count(), 1, "Le tiroir s'est fermé avant l'appui : rien n'est éprouvé.");
    assert.ok(resume(await prixActifs(pool, societeId)).includes(`Arrosoir ${M}|pièce|8.90|`), "Le retrait s'est écrit avant l'appui : rien n'est éprouvé.");
    await page.locator('[data-atlas="prendre-les-prix"]').click();
    await lu.waitFor({ state: "detached" });
    const arrosoirs = resume(await prixActifs(pool, societeId)).filter((l) => l.startsWith(`Arrosoir ${M}|`));
    assert.deepEqual(arrosoirs, [`Arrosoir ${M}|pièce|9.50|`], "Le serveur a remplacé le prix que l'écran montrait retiré.");
    console.log("  ✓ un document pris pendant un retrait rapproche comme l'écran l'a montré");

    // ── 10. Un devis déposé depuis la liste, sans fournisseur choisi ───────
    await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
    await deposer(page, "fichier-devis-liste", {
      name: "negoce.csv",
      mimeType: "text/csv",
      buffer: csv([`Bordure acier ${M};27,40;ml`, `Géotextile ${M};1,85;m2`]),
    });
    const feuille = page.locator('[data-atlas="devis-lu-sans-societe"]');
    await feuille.waitFor();
    assert.equal((await pool.query(`SELECT 1 FROM societes_achat WHERE nom = $1`, [NEGOCE])).rowCount, 0);
    await feuille.locator('[data-atlas="nom-lu"]').fill(NEGOCE);
    assert.equal(await boutonPrendre(page), "Créer et ajouter ces 2 prix");
    await page.locator('[data-atlas="prendre-les-prix"]').click();
    await page.locator('[data-atlas="fiche-societe"]', { hasText: NEGOCE }).waitFor();
    const negoceId = await idDeLaSociete(pool, NEGOCE);
    societes.push(negoceId);
    assert.deepEqual(resume(await prixActifs(pool, negoceId)), [`Bordure acier ${M}|ml|27.40|`, `Géotextile ${M}|m²|1.85|`]);
    assert.match(page.url(), new RegExp(`fiche=${negoceId}`));
    console.log("  ✓ depuis la liste, le devis crée son fournisseur et ses deux prix");

    // Un second devis du même négoce, rangé chez lui depuis la liste : il
    // remplace aussi, et l'écran le montre avant son appui.
    await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
    await deposer(page, "fichier-devis-liste", {
      name: "negoce-2.csv",
      mimeType: "text/csv",
      buffer: csv([`Bordure acier ${M};29,90;ml`]),
    });
    await feuille.waitFor();
    await feuille.locator('[data-atlas="ranger-ailleurs"]').click();
    await feuille.locator('[data-atlas="autres-societes"]').getByRole("button", { name: NEGOCE, exact: true }).click();
    const bordure = feuille.locator('[data-atlas="lu-sur-le-devis"]').getByRole("button", { name: /Bordure acier/ });
    assert.equal(espaces(await bordure.locator("s").innerText()), "27,40 €", "Rangé chez un fournisseur qu'il a, le devis ne montre pas le prix qu'il remplace.");
    assert.equal(await boutonPrendre(page), "Ajouter ce prix");
    await page.locator('[data-atlas="prendre-les-prix"]').click();
    await page.locator('[data-atlas="fiche-societe"]', { hasText: NEGOCE }).waitFor();
    assert.deepEqual(resume(await prixActifs(pool, negoceId)), [`Bordure acier ${M}|ml|29.90|27.40`, `Géotextile ${M}|m²|1.85|`]);
    console.log("  ✓ rangé depuis la liste chez un fournisseur qu'il a, le devis remplace l'ancien prix");

    // Un devis sans aucun prix hors taxes, déposé depuis la liste : la feuille
    // dit pourquoi rien n'est proposé (`prixAProposer`), puis « Ne rien créer »
    // la ferme sans rien écrire.
    const recusAvant = (await pool.query(`SELECT count(*)::int AS n FROM devis_recus`)).rows[0].n as number;
    await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
    await deposer(page, "fichier-devis-liste", {
      name: "negoce-sans-prix.csv",
      mimeType: "text/csv",
      buffer: csv([`Sable 0/4 ${M};sur demande;sac`, `Gravier ${M};;sac`]),
    });
    await feuille.waitFor();
    const sansPrix = espaces(await feuille.locator('[data-atlas="lu-sans-prix"]').innerText());
    assert.match(sansPrix, /^2 lignes \S.*\. Le devis sera gardé : tapez les prix dans sa fiche\.$/, `Rien n'est proposé sans dire pourquoi : « ${sansPrix} »`);
    await feuille.locator('[data-atlas="laisser-le-devis"]').click();
    await feuille.waitFor({ state: "detached" });
    assert.equal((await pool.query(`SELECT count(*)::int AS n FROM devis_recus`)).rows[0].n, recusAvant, "« Ne rien créer » a gardé le devis sans prix.");
    console.log("  ✓ depuis la liste, un devis sans prix hors taxes dit pourquoi, et « Ne rien créer » n'écrit rien");

    console.log("✅ La partie fournisseurs : plusieurs devis, chaque prix au centime, chaque document lisible.");
  } finally {
    // Le jeu de démonstration sert à toute la batterie : rien ne reste derrière.
    if (societes.length > 0) {
      await pool.query(`DELETE FROM prix_achat WHERE societe_id = ANY($1::uuid[])`, [societes]);
      await pool.query(`DELETE FROM devis_recus WHERE societe_id = ANY($1::uuid[])`, [societes]);
      await pool.query(`DELETE FROM societes_achat WHERE id = ANY($1::uuid[])`, [societes]);
    }
    await pool.end();
    await navigateur.close();
  }
}

/** Son geste : le bouton, puis le fichier choisi. Jamais le champ caché directement. */
async function deposer(page: Page, bouton: string, fichier: { name: string; mimeType: string; buffer: Buffer }) {
  const [choix] = await Promise.all([page.waitForEvent("filechooser"), page.locator(`[data-atlas="${bouton}"]`).click()]);
  await choix.setFiles(fichier);
}

/**
 * Une photo ou un PDF se lisent par l'IA, absente des suites : « Devis gardé »
 * s'affiche, avec la raison de la lecture manquée. Là où une clé est posée, la
 * lecture rend des lignes, qu'on laisse. Visé par son repère, pas par sa
 * phrase : la raison change avec ce qui a manqué (`prixAProposer`).
 */
async function lireOuLaisser(page: Page) {
  const gardé = page.locator('[data-atlas="garde-sans-prix"]');
  const lu = page.locator('[data-atlas="lu-sur-le-devis"]');
  await Promise.race([gardé.waitFor(), lu.waitFor()]);
  // Sa capture du 26 décembre 2026 : la phrase ne disait pas POURQUOI rien
  // n'était pris. Elle porte maintenant la raison, entre les deux bouts.
  if (await gardé.count()) {
    const phrase = espaces(await gardé.innerText());
    assert.match(phrase, /^(Devis gardé|Facture gardée)\. \S.*\. Tapez les prix dans « Prix »\.$/, `La raison manque : « ${phrase} »`);
  }
  if (await lu.count()) await page.locator('[data-atlas="laisser-le-devis"]').click();
}

async function boutonPrendre(page: Page): Promise<string> {
  return espaces(await page.locator('[data-atlas="prendre-les-prix"]').innerText());
}

/** Les espaces insécables des montants (« 1 234,56 € ») lus comme des espaces. */
function espaces(texte: string): string {
  return texte.replace(/\s+/g, " ").trim();
}

type PrixEnBase = { nom: string; unite: string; prix: string; avant: string | null; source: string; devis_recu_id: string | null };

async function prixActifs(pool: Pool, societeId: string): Promise<PrixEnBase[]> {
  const { rows } = await pool.query<PrixEnBase>(
    `SELECT nom, unite, prix_ht::text AS prix, prix_avant::text AS avant, source, devis_recu_id
       FROM prix_achat WHERE societe_id = $1 AND deleted_at IS NULL ORDER BY nom`,
    [societeId]
  );
  return rows;
}

function resume(prix: PrixEnBase[]): string[] {
  return prix.map((p) => `${p.nom}|${p.unite}|${p.prix}|${p.avant ?? ""}`);
}

async function idDeLaSociete(pool: Pool, nom: string): Promise<string> {
  const { rows } = await pool.query(`SELECT id FROM societes_achat WHERE nom = $1 AND deleted_at IS NULL`, [nom]);
  assert.equal(rows.length, 1, `La société « ${nom} » n'est pas en base.`);
  return rows[0].id;
}

async function idDuRecu(pool: Pool, societeId: string, nom: string): Promise<string> {
  const { rows } = await pool.query(`SELECT id FROM devis_recus WHERE societe_id = $1 AND nom = $2 AND deleted_at IS NULL`, [societeId, nom]);
  assert.equal(rows.length, 1, `Le document « ${nom} » n'est pas gardé.`);
  return rows[0].id;
}

/**
 * Sa capture du 16 décembre 2026, refaite : l'écran d'un téléphone (1080 ×
 * 2340) où sa visionneuse sombre montre une page A4 blanche, avec la même
 * teinte de bandes (41, 42, 47) relevée sur son image. Des traits sombres
 * tiennent lieu de texte : ce qui compte est la forme de la page.
 */
async function captureDUnDevis(): Promise<Buffer> {
  const L = 1080;
  const H = 2340;
  const haut = 406;
  const bas = haut + Math.round(L / 0.707);
  const pixels = Buffer.alloc(L * H * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < L; x++) {
      const k = (y * L + x) * 3;
      const surLaPage = y >= haut && y < bas;
      const texte = surLaPage && x > 90 && x < 900 && (y - haut) % 70 > 40 && (y - haut) % 70 < 56 && y < bas - 200;
      const [r, g, b] = !surLaPage ? [41, 42, 47] : texte ? [40, 40, 40] : [255, 255, 255];
      pixels[k] = r;
      pixels[k + 1] = g;
      pixels[k + 2] = b;
    }
  return sharp(pixels, { raw: { width: L, height: H, channels: 3 } }).png().toBuffer();
}

async function devisEnPdf(pages: number): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const police = await doc.embedFont(StandardFonts.Helvetica);
  for (let n = 1; n <= pages; n++) {
    const p = doc.addPage([595, 842]);
    p.drawText(`DEVIS ${M}, page ${n} sur ${pages}`, { x: 50, y: 780, size: 16, font: police, color: rgb(0, 0, 0) });
    p.drawText(`Albizia julibrissin 14/16    3    235.00    705.00`, { x: 50, y: 720, size: 11, font: police });
  }
  return Buffer.from(await doc.save());
}

/** Un `.xlsx` minimal, tel qu'Excel en produit : textes partagés, nombres en cellules. */
async function classeur(lignes: (string | number)[][]): Promise<Buffer> {
  const textes: string[] = [];
  const echappe = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const cellule = (v: string | number, ref: string) => {
    if (typeof v === "number") return `<c r="${ref}"><v>${v}</v></c>`;
    textes.push(v);
    return `<c r="${ref}" t="s"><v>${textes.length - 1}</v></c>`;
  };
  const rangees = lignes.map(
    (l, i) => `<row r="${i + 1}">${l.map((v, j) => cellule(v, `${String.fromCharCode(65 + j)}${i + 1}`)).join("")}</row>`
  );
  const entrees = [
    { nom: "xl/worksheets/sheet1.xml", contenu: Buffer.from(`<?xml version="1.0"?><worksheet><sheetData>${rangees.join("")}</sheetData></worksheet>`) },
    { nom: "xl/sharedStrings.xml", contenu: Buffer.from(`<?xml version="1.0"?><sst>${textes.map((t) => `<si><t>${echappe(t)}</t></si>`).join("")}</sst>`) },
  ];
  const morceaux: Uint8Array[] = [];
  for await (const m of ecrireArchiveZip(entrees, new Date())) morceaux.push(m);
  return Buffer.concat(morceaux);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
