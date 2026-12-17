/**
 * ─── SA LIGNE PERDUE, REJOUÉE PAR CHAQUE PORTE DU DEVIS ─────────────────────
 *
 * **Sa phrase du 16 décembre 2026 :** *« J'ai écrit un devis, j'ai ajouté une
 * TVA à 10 et ma ligne s'est supprimée ! »*
 *
 * La panne a été reproduite en passant par l'aperçu entre la ligne et la TVA
 * (`test-devis-retour-apres-apercu-e2e.ts`, `ARCHITECTURE.md` §712) : l'écran
 * revenait tel qu'au premier chargement, et la TVA réécrivait ce qu'il
 * montrait. **S'il n'était pas passé par l'aperçu**, la même panne tenait par
 * une autre porte, celle d'une écriture faite AILLEURS que sur l'écran du
 * devis. Son point 3 du même jour : rejouer son geste par chacune.
 *
 * | la porte | où s'écrit ce qui doit rester |
 * |---|---|
 * | la fiche du client | « Renseigner la fiche client », puis le retour au devis |
 * | l'assistant | une ligne reprise d'un autre devis, pendant que le devis est ouvert |
 * | la dictée | le devis écrit par « Créer le devis à partir de ma dictée » |
 *
 * Chaque cas pose les deux questions de la suite de l'aperçu : **l'écran**
 * montre-t-il les lignes, et **la base** les garde-t-elle après la TVA ? C'est
 * la seconde qui compte : un écran faux se répare d'un rechargement, une ligne
 * effacée ne se répare pas.
 */
import assert from "node:assert/strict";
import { Pool } from "pg";
import type { Page } from "playwright";
import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";
import { oublierLeChoixDeMainOeuvre } from "./_main-oeuvre-e2e";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const BASE = ADRESSE;

let echecs = 0;
async function cas(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Les libellés écrits, espaces et retours à la ligne ramenés à une espace, comme l'écran les peint. */
const libellesEnBase = async (chantierId: string): Promise<string[]> =>
  (
    await pool.query(`SELECT libelle FROM lignes_prix WHERE chantier_id = $1 AND btrim(libelle) <> '' ORDER BY ordre, created_at`, [
      chantierId,
    ])
  ).rows.map((l) => String(l.libelle).replace(/\s+/g, " ").trim());

/** Attend que la base ait rattrapé l'écran : les écritures partent à la suite du geste. */
async function quand<T>(lire: () => Promise<T>, vrai: (v: T) => boolean): Promise<T> {
  let v = await lire();
  for (let i = 0; i < 40 && !vrai(v); i++) {
    await new Promise((r) => setTimeout(r, 250));
    v = await lire();
  }
  return v;
}

/** Les descriptions que l'écran du devis PEINT, toutes lignes confondues. */
const descriptionsALEcran = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[aria-label^="Description "]')].map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim())
  );

/** Son geste : un devis neuf, sa ligne écrite au doigt. */
async function unDevisNeufAvecSaLigne(page: Page, nom: string): Promise<string> {
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.fill('input[placeholder="Bernard"]', nom);
  return saLigneSurLeDevis(page, await creerPuisFiche(page));
}

/**
 * Un chantier SANS fiche client : c'est le seul devis qui porte « Renseigner la
 * fiche client ». La fiche de création en pose toujours une (son nom EST celui
 * du client) ; le chantier naît donc en base, comme un chantier dicté.
 */
async function unDevisSansClientAvecSaLigne(page: Page, entrepriseId: string, nom: string): Promise<string> {
  const id = (await pool.query(`INSERT INTO chantiers (entreprise_id, nom) VALUES ($1, $2) RETURNING id`, [entrepriseId, nom])).rows[0]
    .id as string;
  return saLigneSurLeDevis(page, id);
}

async function saLigneSurLeDevis(page: Page, id: string): Promise<string> {
  await page.goto(`${BASE}/chantiers/${id}/devis-complet`, { waitUntil: "networkidle" });
  await page.getByLabel("Description 1").click();
  await page.keyboard.type("Élagage d'un tilleul");
  await page.getByLabel("Prix unitaire 1").click();
  await page.keyboard.type("450");
  await page.getByLabel("Description 1").click();
  await quand(
    () => libellesEnBase(id),
    (l) => l.length === 1
  );
  return id;
}

/** Son geste suivant : une TVA à 10 %. */
async function uneTvaADix(page: Page) {
  await page.getByRole("button", { name: "Ajouter une TVA" }).click();
  const champ = page.locator('[data-atlas="feuille-tva"] input').first();
  await champ.waitFor();
  await champ.fill("10");
  await page.getByRole("button", { name: /Ajouter la TVA à 10/ }).click();
  await page.getByLabel("Taux de TVA de la catégorie 10 %").waitFor();
  await page.waitForTimeout(800);
}

/** L'écran et la base se jugent tous les deux : l'un faux ne doit pas cacher ce que dit l'autre. */
async function toutEstLa(page: Page, chantierId: string, attendues: RegExp[]) {
  const fautes: string[] = [];
  const aLEcran = await descriptionsALEcran(page);
  const enBase = await quand(
    () => libellesEnBase(chantierId),
    (l) => attendues.every((a) => l.some((x) => a.test(x)))
  );
  for (const a of attendues) {
    if (!aLEcran.some((x) => a.test(x))) fautes.push(`à l'écran, ${a} manque (vu ${JSON.stringify(aLEcran)})`);
    if (!enBase.some((x) => a.test(x))) fautes.push(`en base, ${a} manque (lu ${JSON.stringify(enBase)})`);
  }
  if (fautes.length) throw new Error(fautes.join("\n    "));
}

/** Des lettres seules : l'assistant lit le nom du client en lettres (`clientDeLaLigne`). */
const enLettres = (n: number) =>
  String(n)
    .split("")
    .map((c) => String.fromCharCode(97 + Number(c)))
    .join("");

async function main() {
  const marque = Date.now();
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...ECRAN_DU_PATRON });
  const page = await contexte.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`);

  const ent = (
    await pool.query(
      `SELECT m.entreprise_id FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
    )
  ).rows[0]?.entreprise_id as string | undefined;
  assert.ok(ent, "Le compte de démonstration est absent : la base n'est pas amorcée.");

  console.log("Sa ligne perdue, par chaque porte du devis :");

  try {
    await cas("la fiche du client renseignée depuis le devis, puis une TVA à 10 % : la ligne est toujours là", async () => {
      const id = await unDevisSansClientAvecSaLigne(page, ent, `Porte fiche ${marque}`);
      await page.getByRole("link", { name: "Renseigner la fiche client" }).click();
      await page.waitForURL((u) => u.pathname === `/chantiers/${id}/coordonnees`);
      await page.fill('input[placeholder="Bernard"]', `Fiche ${marque}`);
      await page.getByRole("button", { name: /Je rédige à la main/ }).click();
      await page.waitForURL((u) => u.pathname === `/chantiers/${id}/devis-complet`, { timeout: 30_000 });
      await page.getByLabel("Description 1").waitFor();
      await uneTvaADix(page);
      await toutEstLa(page, id, [/tilleul/]);
    });

    await cas("la fiche du client ouverte, le retour du téléphone, puis une TVA à 10 % : la ligne est toujours là", async () => {
      const id = await unDevisSansClientAvecSaLigne(page, ent, `Porte fiche retour ${marque}`);
      await page.getByRole("link", { name: "Renseigner la fiche client" }).click();
      await page.waitForURL((u) => u.pathname === `/chantiers/${id}/coordonnees`);
      await page.waitForLoadState("networkidle");
      await page.goBack();
      await page.waitForURL((u) => u.pathname === `/chantiers/${id}/devis-complet`);
      await page.getByLabel("Description 1").waitFor();
      await uneTvaADix(page);
      await toutEstLa(page, id, [/tilleul/]);
    });

    // L'assistant écrit pendant que le devis est OUVERT : aucune navigation,
    // l'écran doit pourtant montrer la ligne reprise, et la TVA la garder.
    await cas("une ligne reprise par l'assistant, puis une TVA à 10 % : les deux lignes sont là", async () => {
      const client = `Zorglub${enLettres(marque)}`;
      const ailleurs = (
        await pool.query(`INSERT INTO chantiers (entreprise_id, nom) VALUES ($1, $2) RETURNING id`, [ent, `Origine ${marque}`])
      ).rows[0].id as string;
      const devisAilleurs = (
        await pool.query(
          `INSERT INTO devis (entreprise_id, chantier_id, numero_commercial, numero_version, statut, entreprise_nom,
                              date_emission, taux_tva, total_ht, total_tva, total_ttc, client_nom)
           SELECT e.id, $2::uuid, $3, 1, 'brouillon', e.nom, CURRENT_DATE, 20.00, 380, 76, 456, $4
             FROM entreprises e WHERE e.id = $1
           RETURNING id`,
          [ent, ailleurs, `PORTE-${marque}`, client]
        )
      ).rows[0].id as string;
      await pool.query(
        `INSERT INTO lignes_devis (devis_id, entreprise_id, ordre, libelle, quantite, prix_unitaire, montant)
         VALUES ($1, $2, 1, 'Broyage des branches sur place', 1, 380, 380)`,
        [devisAilleurs, ent]
      );

      const id = await unDevisNeufAvecSaLigne(page, `Porte assistant ${marque}`);
      await page.click('button[aria-label="Ouvrir l\'assistant"]');
      await page.fill('input[placeholder="Votre question…"]', `Reprends la ligne de broyage du devis de ${client}`);
      await page.click('button[aria-label="Envoyer"]');
      await page.waitForSelector("text=Appliquer les modifications", { timeout: 20_000 });
      await page.click("text=Appliquer les modifications");
      await page.waitForSelector("text=/, appliqué/", { timeout: 20_000 });
      await quand(
        () => libellesEnBase(id),
        (l) => l.some((x) => /Broyage/.test(x))
      );
      await page.click('[data-atlas="fermer-assistant"]');
      await uneTvaADix(page);
      await toutEstLa(page, id, [/tilleul/, /Broyage/]);
    });

    await cas("le devis écrit par sa dictée, puis une TVA à 10 % : ses lignes sont toujours là", async () => {
      await oublierLeChoixDeMainOeuvre(pool, ent);
      await pool.query(`SELECT set_config('app.entreprise_id', $1, false)`, [ent]);
      const id = (
        await pool.query(`INSERT INTO chantiers (entreprise_id, nom) VALUES ($1, $2) RETURNING id`, [ent, `Porte dictée ${marque}`])
      ).rows[0].id as string;
      await pool.query(
        `INSERT INTO notes_vocales (entreprise_id, chantier_id, storage_key, mime_type, taille_octets, checksum, transcription, transcription_statut)
         VALUES ($1, $2, NULL, 'audio/webm', 0, 'essai', $3, 'reussie')`,
        [
          ent,
          id,
          "Alors il y a une taille de haie de laurier, vingt mètres de long, et un chêne mort à abattre. On évacue les déchets verts à la déchetterie. J'estime le temps de travail à deux jours deux hommes.",
        ]
      );
      await page.goto(`${BASE}/chantiers/${id}/transcription`, { waitUntil: "networkidle" });
      await page.click("text=Créer le devis à partir de ma dictée");
      const carte = page.locator('[data-sorte="main-oeuvre"]');
      await carte.locator('[data-atlas="question-main-oeuvre"]').waitFor({ timeout: 60_000 });
      await carte.locator("button", { hasText: /^Sur une ligne Main d.œuvre$/ }).click();
      await page.locator("button", { hasText: /^Continuer/ }).first().click();
      await page.waitForURL((u) => u.pathname === `/chantiers/${id}/devis-complet`, { timeout: 60_000 });
      await page.getByLabel("Description 1").waitFor();
      const dictees = await quand(
        () => libellesEnBase(id),
        (l) => l.length >= 2
      );
      assert.ok(dictees.length >= 2, `la dictée n'a pas écrit son devis : ${JSON.stringify(dictees)}`);
      await uneTvaADix(page);
      await toutEstLa(
        page,
        id,
        dictees.map((l) => new RegExp(l.slice(0, 18).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
      );
    });
  } finally {
    await contexte.close();
    await navigateur.close();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} Sa ligne perdue, par chaque porte — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
