import assert from "node:assert/strict";
import { Pool } from "pg";
import sharp from "sharp";
import { devices, type Locator, type Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";

// **Les gestes de la partie « Prix » d'un fournisseur, par SES gestes** : sa
// planche du 27 décembre 2026 (« tout le reste est bon, tu peux coder »).
// Importer un fichier (photo, photothèque, PDF qui ouvre aussi Excel), toucher
// une ligne pour changer son prix, en choisir plusieurs pour les retirer,
// augmenter tous les prix de 5, 10, 15 % ou d'un taux tapé, et scanner une
// étiquette. Un retrait et une hausse ont leur « Annuler » ; une feuille
// refermée n'écrit rien ; et la base se relit au centime.
//
// Les règles sont éprouvées sans navigateur (`test-feuilles-du-taux.ts`,
// `test-etiquette-lue.ts`) et en base réelle, courses comprises
// (`test-gestes-des-prix-db.ts`). Ce que CETTE suite tient, c'est le parcours.

const BASE = ADRESSE;
const M = `E2E${Date.now() % 100_000_000}`;
const SOCIETE = `Pépinière des gestes ${M}`;
const PARTENAIRE = `Élagage des gestes ${M}`;

const csv = (lignes: string[]) => Buffer.from(["Désignation;Prix HT;Unité", ...lignes].join("\n"), "utf8");
const espaces = (t: string) => t.replace(/\s+/g, " ").trim();

type PrixEnBase = { nom: string; unite: string; prix: string; avant: string | null; source: string; devis_recu_id: string | null };

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...devices["iPhone 13"] });
  const page = await contexte.newPage();
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const societes: string[] = [];

  const prixActifs = async (societeId: string) =>
    (
      await pool.query<PrixEnBase>(
        `SELECT nom, unite, prix_ht::text AS prix, prix_avant::text AS avant, source, devis_recu_id
           FROM prix_achat WHERE societe_id = $1 AND deleted_at IS NULL ORDER BY nom`,
        [societeId]
      )
    ).rows;
  const resume = async (societeId: string) => (await prixActifs(societeId)).map((p) => `${p.nom}|${p.prix}|${p.avant ?? ""}`);
  /**
   * La base, une fois l'écriture du tiroir finie : elle part quand il se
   * referme, et l'écran masque déjà les lignes. Relue jusqu'à dix secondes,
   * puis comparée : une écriture qui ne vient jamais reste un rouge.
   */
  const enBaseApres = async (societeId: string, attendu: string[]) => {
    const fin = Date.now() + 10_000;
    let lu = await resume(societeId);
    while (JSON.stringify(lu) !== JSON.stringify(attendu) && Date.now() < fin) {
      await new Promise((r) => setTimeout(r, 250));
      lu = await resume(societeId);
    }
    assert.deepEqual(lu, attendu);
  };
  const lignes = () => page.locator('[data-atlas="prix-achat"]');
  const ligne = (nom: string) => page.locator('[data-atlas="prix-achat"]', { hasText: nom });
  const tiroir = () => page.locator('.atlas-tiroir[data-ouvert="oui"]');
  /** Le tiroir s'est refermé seul, au bout de son compte : ce qu'il gardait part. */
  const tiroirFerme = () =>
    page.waitForFunction(() => !document.querySelector('.atlas-tiroir[data-ouvert="oui"]'), undefined, { timeout: 15_000 });
  /** La poignée de la feuille du dessus : son geste pour revenir. */
  const refermer = () => page.getByRole("button", { name: "Refermer" }).last().click();
  const chercher = (texte: string) => page.getByPlaceholder("Chercher une fourniture").fill(texte);

  try {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));

    await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="nom-nouvelle-societe"]').fill(SOCIETE);
    await page.locator('[data-atlas="ajouter-societe"]').click();
    await page.locator('[data-atlas="societe"]', { hasText: SOCIETE }).first().click();
    const fiche = page.locator('[data-atlas="fiche-societe"]');
    await fiche.waitFor();
    const societeId = await idDeLaSociete(pool, SOCIETE);
    societes.push(societeId);
    await page.locator('[data-atlas="partie-prix"]').click();

    // ── 1. Importer un fichier : trois portes, chacune la bonne ──────────────
    assert.equal(await page.locator('[data-atlas="augmenter-les-prix"]').count(), 0, "« Augmenter les prix » sans aucun prix à augmenter.");
    await page.locator('[data-atlas="importer-un-fichier"]').click();
    const importer = page.locator('[data-atlas="feuille-importer"]');
    await importer.waitFor();
    const portes = await importer.locator("button").allInnerTexts();
    assert.deepEqual(portes.map(espaces), ["Prendre une photo", "Photothèque", "PDF", "Annuler"]);
    const champs = {
      photo: await champOuvert(page, importer.locator('[data-atlas="importer-photo"]')),
      phototheque: await (async () => {
        await page.locator('[data-atlas="importer-un-fichier"]').click();
        return champOuvert(page, importer.locator('[data-atlas="importer-phototheque"]'));
      })(),
    };
    assert.equal(champs.photo.capture, "environment", "« Prendre une photo » n'ouvre pas l'appareil.");
    assert.equal(champs.phototheque.capture, null, "« Photothèque » ouvre l'appareil au lieu de ses photos.");
    assert.match(champs.phototheque.accept ?? "", /image\/jpeg/);
    assert.doesNotMatch(champs.phototheque.accept ?? "", /pdf/);
    await page.locator('[data-atlas="importer-un-fichier"]').click();
    const [choix] = await Promise.all([page.waitForEvent("filechooser"), importer.locator('[data-atlas="importer-pdf"]').click()]);
    const accept = (await choix.element().getAttribute("accept")) ?? "";
    for (const genre of ["application/pdf", ".xlsx", ".csv"]) assert.ok(accept.includes(genre), `« PDF » n'ouvre pas ${genre} : « ${accept} »`);
    await choix.setFiles({
      name: "tarif.csv",
      mimeType: "text/csv",
      buffer: csv([`Albizia ${M};235,00;u`, `Terreau ${M};12,50;sac`, `Lavande ${M};14,90;u`, `Buis ${M};9,90;u`]),
    });
    const lu = page.locator('[data-atlas="lu-sur-le-devis"]');
    await lu.waitFor();
    assert.equal(await page.locator('[data-atlas="importer-un-fichier"]').count(), 0, "Importer reste offert pendant qu'un document attend sa réponse.");
    await page.locator('[data-atlas="prendre-les-prix"]').click();
    await lu.waitFor({ state: "detached" });
    await ligne(`Buis ${M}`).waitFor();
    assert.deepEqual(await resume(societeId), [`Albizia ${M}|235.00|`, `Buis ${M}|9.90|`, `Lavande ${M}|14.90|`, `Terreau ${M}|12.50|`]);
    const recus = (await pool.query(`SELECT nom FROM devis_recus WHERE societe_id = $1 AND deleted_at IS NULL`, [societeId])).rows;
    assert.equal(recus.length, 1, "Le fichier importé depuis Prix n'est pas gardé sous « Devis ».");
    assert.match(recus[0].nom, /^Devis du /);
    // Une date se dit une fois : le document porte sa date pour nom, la ligne
    // de ses prix ne la redit pas (« … « Devis du 27/12/2026 » du 27/12/2026 »).
    const sousLePrix = espaces(await ligne(`Buis ${M}`).innerText());
    assert.match(sousLePrix, /Lu sur le devis « Devis du \d{2}\/\d{2}\/\d{4} »/);
    assert.doesNotMatch(sousLePrix, /(\d{2}\/\d{2}\/\d{4}).*\1/, `la date se dit deux fois : « ${sousLePrix} »`);
    console.log("  ✓ Importer un fichier : l'appareil, la photothèque, le PDF qui ouvre aussi Excel ; les prix arrivent, le document est gardé");

    // ── 2. Toucher une ligne : son prix se change, l'ancien se lit barré ────
    await page.getByRole("button", { name: `Changer le prix « Albizia ${M} »` }).click();
    const feuillePrix = page.locator('[data-atlas="feuille-du-prix"]');
    await feuillePrix.waitFor();
    const casePrix = page.locator('[data-atlas="feuille-du-prix-case"]');
    assert.equal(await casePrix.inputValue(), "235", "La feuille ne s'ouvre pas sur son prix.");
    assert.match(espaces(await feuillePrix.innerText()), /par pièce/);
    await casePrix.fill("-5");
    await page.locator('[data-atlas="feuille-du-prix-refus"]').waitFor();
    assert.ok(await feuillePrix.getByRole("button", { name: "Enregistrer" }).isDisabled(), "Un prix négatif s'enregistre.");
    await casePrix.fill("250");
    await feuillePrix.getByRole("button", { name: "Enregistrer" }).click();
    await feuillePrix.waitFor({ state: "detached" });
    await ligne(`Albizia ${M}`).filter({ hasText: "250,00" }).waitFor();
    assert.match(espaces(await ligne(`Albizia ${M}`).innerText()), /235,00/, "L'ancien prix ne se lit pas barré.");
    const albizia = (await prixActifs(societeId)).find((p) => p.nom === `Albizia ${M}`);
    assert.deepEqual([albizia?.prix, albizia?.avant, albizia?.devis_recu_id], ["250.00", "235.00", null]);
    assert.match(albizia?.source ?? "", /^Tapé le \d{2}\/\d{2}\/\d{4}$/);
    // La feuille se referme sans rien écrire : son retour.
    await page.getByRole("button", { name: `Changer le prix « Buis ${M} »` }).click();
    await feuillePrix.waitFor();
    await page.locator('[data-atlas="feuille-du-prix-case"]').fill("99");
    await refermer();
    await feuillePrix.waitFor({ state: "detached" });
    assert.ok((await resume(societeId)).includes(`Buis ${M}|9.90|`), "Fermer la feuille a écrit le prix tapé.");
    console.log("  ✓ toucher une ligne ouvre son prix ; un refus se dit, l'ancien se lit barré, fermer n'écrit rien");

    // ── 3. Choisir plusieurs prix, les retirer d'un coup, Annuler les rend ──
    const choisir = async (noms: string[]) => {
      await page.locator('[data-atlas="choisir-des-prix"]').click();
      const feuille = page.locator('[data-atlas="feuille-choisir"]');
      await feuille.waitFor();
      assert.equal(espaces(await page.locator('[data-atlas="compte-choisis"]').innerText()), "Aucun prix choisi");
      assert.ok(await page.locator('[data-atlas="retirer-les-choisis"]').isDisabled());
      for (const n of noms) await feuille.locator('[data-atlas="prix-a-choisir"]', { hasText: n }).click();
      assert.equal(espaces(await page.locator('[data-atlas="retirer-les-choisis"]').innerText()), `Retirer les ${noms.length} prix`);
      await page.locator('[data-atlas="retirer-les-choisis"]').click();
      await feuille.waitFor({ state: "detached" });
    };
    await choisir([`Lavande ${M}`, `Terreau ${M}`]);
    await ligne(`Lavande ${M}`).waitFor({ state: "detached" });
    assert.equal(await lignes().count(), 2);
    assert.match(espaces(await tiroir().innerText()), /Retirés à l'instant/);
    assert.equal(await tiroir().getByRole("button").getAttribute("aria-label"), "Annuler le retrait des 2 prix");
    await tiroir().getByRole("button", { name: /Annuler/ }).click();
    await ligne(`Lavande ${M}`).waitFor();
    assert.equal(await lignes().count(), 4, "« Annuler » n'a pas rendu les deux prix.");
    await tiroirFerme();
    assert.equal((await prixActifs(societeId)).length, 4, "Annuler n'a pas empêché l'écriture.");
    await choisir([`Lavande ${M}`, `Terreau ${M}`]);
    await tiroirFerme();
    await page.waitForFunction((n) => document.querySelectorAll('[data-atlas="prix-achat"]').length === n, 2);
    await enBaseApres(societeId, [`Albizia ${M}|250.00|235.00`, `Buis ${M}|9.90|`]);
    console.log("  ✓ Choisir : deux prix retirés d'un coup, Annuler les rend tous les deux ; le tiroir fermé, ils partent");

    // ── 4. Augmenter tous les prix : 10 % puis Annuler, puis 7,5 % ─────────
    const augmenter = async (taux: { raccourci: string } | { tape: string }, bouton: string) => {
      await page.locator('[data-atlas="augmenter-les-prix"]').click();
      const feuille = page.locator('[data-atlas="feuille-hausse"]');
      await feuille.waitFor();
      assert.equal(await page.locator('[data-atlas="feuille-hausse-case"]').inputValue(), "5", "La hausse ne s'ouvre pas sur 5 %.");
      if ("raccourci" in taux) await feuille.getByRole("button", { name: taux.raccourci, exact: true }).click();
      else await page.locator('[data-atlas="feuille-hausse-case"]').fill(taux.tape);
      const texte = espaces(await feuille.innerText());
      assert.match(texte, /devient/, `La hausse ne montre pas son effet : « ${texte} »`);
      assert.match(texte, /Et ainsi de ses 2 prix, au centime le plus proche\./);
      await feuille.getByRole("button", { name: bouton }).click();
      await feuille.waitFor({ state: "detached" });
    };
    await augmenter({ raccourci: "10 %" }, "Augmenter les 2 prix de 10 %");
    await ligne(`Albizia ${M}`).filter({ hasText: "275,00" }).waitFor();
    assert.match(espaces(await ligne(`Buis ${M}`).innerText()), /10,89/);
    assert.match(espaces(await tiroir().innerText()), /Augmentés à l'instant/);
    assert.equal(await tiroir().getByRole("button").getAttribute("aria-label"), "Annuler la hausse de 10 %");
    assert.ok(await page.locator('[data-atlas="augmenter-les-prix"]').isDisabled(), "Une seconde hausse s'offre pendant que la première attend.");
    assert.ok(await page.getByRole("button", { name: `Changer le prix « Buis ${M} »` }).isDisabled());
    await tiroir().getByRole("button", { name: /Annuler/ }).click();
    await ligne(`Albizia ${M}`).filter({ hasText: "250,00" }).waitFor();
    await tiroirFerme();
    assert.deepEqual(await resume(societeId), [`Albizia ${M}|250.00|235.00`, `Buis ${M}|9.90|`], "Annuler n'a pas empêché la hausse.");
    await augmenter({ tape: "7,5" }, "Augmenter les 2 prix de 7,5 %");
    // Ni un devis : écrite d'abord, la hausse rend ses prix les siens, et le
    // devis retiré ensuite ne les emportait plus (la revue du 28 décembre 2026).
    await page.locator('[data-atlas="partie-devis"]').click();
    const retirerLeDevis = page.locator('[data-atlas="retirer-le-devis"]');
    await retirerLeDevis.first().waitFor();
    assert.ok(await retirerLeDevis.first().isDisabled(), "Un devis se retire pendant qu'une hausse attend.");
    await tiroirFerme();
    // La hausse écrite et la fiche redemandée, le devis se retire de nouveau.
    await page.waitForFunction(() => document.querySelector('[data-atlas="retirer-le-devis"]')?.hasAttribute("disabled") === false, undefined, { timeout: 15_000 });
    await page.locator('[data-atlas="partie-prix"]').click();
    await ligne(`Albizia ${M}`).filter({ hasText: "268,75" }).waitFor();
    await enBaseApres(societeId, [`Albizia ${M}|268.75|250.00`, `Buis ${M}|10.64|9.90`]);
    for (const p of await prixActifs(societeId)) assert.match(p.source, /^Augmenté de 7,5 % le \d{2}\/\d{2}\/\d{4}$/);
    console.log("  ✓ Augmenter : 10 % se montre puis s'annule sans rien écrire ; 7,5 % tapé s'écrit au centime, l'ancien barré");

    // ── 5. La recherche limite ce que Choisir et Augmenter visent ───────────
    await chercher("Buis");
    await page.waitForFunction(() => document.querySelectorAll('[data-atlas="prix-achat"]').length === 1);
    await page.locator('[data-atlas="augmenter-les-prix"]').click();
    const feuilleHausse = page.locator('[data-atlas="feuille-hausse"]');
    await feuilleHausse.waitFor();
    await feuilleHausse.getByRole("button", { name: "Augmenter ce prix de 5 %" }).waitFor();
    assert.match(espaces(await feuilleHausse.innerText()), /Au centime le plus proche\./);
    await refermer();
    await feuilleHausse.waitFor({ state: "detached" });
    await chercher("");
    await page.waitForFunction(() => document.querySelectorAll('[data-atlas="prix-achat"]').length === 2);
    console.log("  ✓ une recherche posée, la hausse ne vise que le prix montré, et le dit");

    // ── 6. Scanner une étiquette : chez un fournisseur seulement ───────────
    const [vise] = await Promise.all([page.waitForEvent("filechooser"), page.locator('[data-atlas="scanner-une-etiquette"]').click()]);
    assert.equal(await vise.element().getAttribute("capture"), "environment", "« Scanner une étiquette » n'ouvre pas l'appareil.");
    await vise.setFiles({ name: "etiquette.png", mimeType: "image/png", buffer: await uneEtiquette() });
    const feuilleEtiquette = page.locator('[data-atlas="feuille-etiquette"]');
    const refus = fiche.locator('[data-atlas="refus-fiche"]');
    await Promise.race([feuilleEtiquette.waitFor({ timeout: 90_000 }), refus.first().waitFor({ timeout: 90_000 })]);
    if (await feuilleEtiquette.isVisible()) {
      // Une clé est posée : l'étiquette est lue, son prix se tape (son choix A).
      assert.equal(await page.locator('[data-atlas="feuille-etiquette-case"]').inputValue(), "", "Le prix d'une étiquette est proposé au lieu d'être tapé.");
      await page.locator('[data-atlas="feuille-etiquette-case"]').fill("24");
      await page.locator('[data-atlas="etiquette-terminer"]').click();
      await feuilleEtiquette.waitFor({ state: "detached" });
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="prix-achat"]').length === 3);
      const scannee = (await prixActifs(societeId)).find((p) => p.source.startsWith("Étiquette scannée"));
      assert.ok(scannee, "L'étiquette lue n'est pas entrée dans ses prix.");
      assert.deepEqual([scannee.prix, scannee.unite, scannee.devis_recu_id], ["24.00", "pièce", null]);
      console.log("  ✓ Scanner une étiquette : lue, son prix tapé, entrée à la pièce, sans devis");
    } else {
      // Sans clé ici : la lecture manquée se dit, et rien n'entre.
      assert.ok(espaces(await refus.first().innerText()).length > 0);
      assert.equal((await prixActifs(societeId)).length, 2, "Une étiquette non lue a écrit un prix.");
      console.log("  ✓ Scanner une étiquette : sans lecteur ici, la lecture manquée se dit, rien n'entre (pas de clé ICI)");
    }
    const devisApres = (await pool.query(`SELECT count(*)::int AS n FROM devis_recus WHERE societe_id = $1`, [societeId])).rows[0].n;
    assert.equal(devisApres, 1, "Une étiquette a laissé un document derrière elle.");

    // Chez un partenaire, pas d'étiquette : il ne vend pas de plantes.
    await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="rubrique-partenaire"]').click();
    await page.locator('[data-atlas="nom-nouvelle-societe"]').fill(PARTENAIRE);
    await page.locator('[data-atlas="ajouter-societe"]').click();
    await page.locator('[data-atlas="societe"]', { hasText: PARTENAIRE }).first().click();
    await page.locator('[data-atlas="fiche-societe"]', { hasText: PARTENAIRE }).waitFor();
    societes.push(await idDeLaSociete(pool, PARTENAIRE));
    await page.locator('[data-atlas="partie-prix"]').click();
    await page.locator('[data-atlas="importer-un-fichier"]').waitFor();
    assert.equal(await page.locator('[data-atlas="scanner-une-etiquette"]').count(), 0, "« Scanner une étiquette » chez un partenaire.");
    console.log("  ✓ chez un partenaire, Importer un fichier, et pas d'étiquette à scanner");

    console.log("✅ Les gestes des prix d'un fournisseur : importer, changer, choisir, augmenter, scanner, et chacun se rattrape.");
  } finally {
    if (societes.length > 0) {
      await pool.query(`DELETE FROM prix_achat WHERE societe_id = ANY($1::uuid[])`, [societes]);
      await pool.query(`DELETE FROM devis_recus WHERE societe_id = ANY($1::uuid[])`, [societes]);
      await pool.query(`DELETE FROM societes_achat WHERE id = ANY($1::uuid[])`, [societes]);
    }
    await pool.end();
    await navigateur.close();
  }
}

/** Le champ qu'une porte ouvre, relu sans rien y déposer : son geste, puis le choix laissé vide. */
async function champOuvert(page: Page, porte: Locator): Promise<{ accept: string | null; capture: string | null }> {
  const [choix] = await Promise.all([page.waitForEvent("filechooser"), porte.click()]);
  const champ = choix.element();
  const lu = { accept: await champ.getAttribute("accept"), capture: await champ.getAttribute("capture") };
  await choix.setFiles([]);
  return lu;
}

async function idDeLaSociete(pool: Pool, nom: string): Promise<string> {
  const { rows } = await pool.query(`SELECT id FROM societes_achat WHERE nom = $1 AND deleted_at IS NULL`, [nom]);
  assert.equal(rows.length, 1, `La société « ${nom} » n'est pas en base.`);
  return rows[0].id;
}

/** Une étiquette de pépinière, dessinée : un nom, un pot, un prix public. */
async function uneEtiquette(): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360">
    <rect width="600" height="360" fill="#fff"/>
    <text x="30" y="80" font-size="40" font-family="sans-serif">Photinia Red Robin</text>
    <text x="30" y="150" font-size="34" font-family="sans-serif">C10L  080/100</text>
    <text x="30" y="230" font-size="30" font-family="sans-serif">3760187452319</text>
    <text x="30" y="310" font-size="48" font-family="sans-serif">29,90 € TTC</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
