import assert from "node:assert/strict";
import { Pool } from "pg";
import { lancerNavigateur } from "./e2e-browser";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";
import { LIGNE_OUVERTE } from "../src/lib/ligne-ouverte-devis";

// UN DEVIS DE DICTÉE QU'IL A VIDÉ NE SE REMPLIT PAS TOUT SEUL.
//
// **Sa panne du 9 décembre 2026 :** *« j'ai écrit un devis par la dictée, j'ai
// supprimé des cases, j'en ai écrit des nouvelles et lorsque j'ai cliqué sur
// aperçu puis retour ça m'a remis mes anciennes lignes »*, puis, refait :
// *« ça a re supprimé »*.
//
// « Zéro ligne » passait pour « jamais préparé » (`devisAPreparer`) : dès que
// l'écran se relisait après qu'il avait tout retiré, la dictée se rechiffrait
// et ses lignes d'origine revenaient. Sans dictée, le même geste ne perd rien
// (`test-devis-apercu-retour-e2e.ts`) : c'est la dictée qui fait la panne.
//
// Le geste rejoué : dicter, passer ses questions (« Continuer sans répondre à
// tout »), arriver sur le devis, retirer toutes ses lignes, « Aperçu du PDF »,
// la flèche. Puis attendre : la chaîne relancée met quelques secondes à
// réécrire.

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const BASE = ADRESSE;
const DICTEE =
  "Taille de haie de laurier, 20 mètres linéaire, chaîne mort à démonter, couper le bois en 50, " +
  "le laisser sur place, j'estime le temps de travaux à 2 jours, 2 hommes, un camion à broyeur et une fendeuse.";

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

async function main() {
  console.log("=== Un devis de dictée vidé ne se remplit pas tout seul ===\n");
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 15000 });

  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.fill('input[placeholder="Bernard"]', `M. Vidé ${Date.now()}`);
  await page.fill('input[placeholder="06 12 34 56 78"]', "0612345678");
  const chantierId = await creerPuisFiche(page);

  // Le micro ne se pilote pas ici : la note et sa transcription sont posées en
  // base, comme le fait l'écran Note vocale (`test-devis-depuis-dictee-e2e.ts`).
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(`SELECT entreprise_id FROM chantiers WHERE id = $1`, [chantierId]);
    await client.query(`SELECT set_config('app.entreprise_id', $1, true)`, [rows[0].entreprise_id]);
    await client.query(
      `INSERT INTO notes_vocales (entreprise_id, chantier_id, storage_key, mime_type, taille_octets, checksum,
                                  transcription, transcription_statut)
       VALUES ($1, $2, 'e2e/dictee-videe.webm', 'audio/webm', 100, 'chk', $3, 'reussie')`,
      [rows[0].entreprise_id, chantierId, DICTEE]
    );
    await client.query("COMMIT");
  } finally {
    client.release();
  }
  const enBase = async () =>
    Number((await pool.query(`SELECT count(*) FROM lignes_prix WHERE chantier_id = $1`, [chantierId])).rows[0].count);

  await page.goto(`${BASE}/chantiers/${chantierId}/transcription`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Créer le devis à partir de ma dictée" }).click();
  const arret = page.locator("text=avant de chiffrer");
  await Promise.race([
    page.waitForURL(/\/devis-complet$/, { timeout: 60000 }),
    arret.first().waitFor({ timeout: 60000 }),
  ]);
  const questionsPassees = (await arret.count()) > 0;
  if (questionsPassees) await page.locator("button", { hasText: /^Continuer/ }).first().click();
  await page.waitForURL(/\/devis-complet$/, { timeout: 60000 });
  await page.waitForSelector("text=Total TTC", { timeout: 20000 });
  await page.waitForLoadState("networkidle");

  const croix = page.locator('[data-atlas="croix-ligne"]');
  const auDepart = await croix.count();
  await cas("LA DICTÉE A ÉCRIT DES LIGNES — sinon rien n'est mesuré", async () => {
    assert.ok(auDepart > 0, "le devis de la dictée est vide");
    assert.equal(await enBase(), auDepart);
  });

  // Il retire tout, puis touche l'aperçu, le tiroir encore ouvert.
  //
  // **Chaque croix se vise par SA ligne, jamais par `croix.first()`** — payé
  // le 10 décembre 2026 : la suite tombait une fois sur trois, sur `main`
  // comme ailleurs, avec « 1 !== 0 ». Une ligne retirée reste dans la page tant
  // que le tiroir est ouvert (`useRetraits` la masque, il ne l'enlève pas), et
  // sa fermeture attend 0,2 s avant de commencer (`.atlas-ligne`,
  // `globals.css`). `croix.first()` désignait donc encore la ligne qu'on venait
  // de retirer : deux touches tombaient sur elle à 31 ms d'écart, la dernière
  // ligne n'était jamais touchée, et elle restait. Le devis, lui, avait écrit
  // tout ce qu'on lui demandait. Et quand la touche suivante attendait que la
  // ligne masquée parte, chaque ligne s'écrivait seule au bout de six
  // secondes : le geste du patron, tout retirer puis l'aperçu tiroir ouvert,
  // n'était pas joué.
  const lignesALEcran = await page
    .locator("[data-glisser-ligne]")
    .evaluateAll((els) => els.map((e) => e.getAttribute("data-glisser-ligne")));
  for (const id of lignesALEcran) {
    await page.locator(`[data-glisser-ligne="${id}"] [data-atlas="croix-ligne"]`).click();
  }
  await cas("TOUTES SES LIGNES SONT RETIRÉES AVANT L'APERÇU, sinon le geste n'est pas le sien", async () => {
    assert.equal(lignesALEcran.length, auDepart, "les lignes de l'écran ne sont pas celles des croix");
    assert.equal(await page.locator('.atlas-ligne[data-retiree="non"]').count(), 0, "une ligne n'a pas été retirée");
    assert.equal(await enBase(), auDepart, "le tiroir a écrit avant l'aperçu : il n'est plus ouvert");
  });
  await page.locator('[data-atlas="apercu-pdf"]').click();
  await page.waitForURL((u) => u.pathname.startsWith("/documents/pdf"), { timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  await page.locator('a[aria-label="Retour"]').click();
  await page.waitForURL((u) => u.pathname.endsWith("/devis-complet"), { timeout: 30_000 });
  await page.waitForSelector("text=Total TTC", { timeout: 60_000 });
  await page.waitForLoadState("networkidle");
  // La chaîne relancée réécrit en quelques secondes : on lui en laisse le temps.
  await page.waitForTimeout(8000);

  await cas("EN BASE, LE DEVIS RESTE VIDE : LA DICTÉE NE S'EST PAS RECHIFFRÉE", async () => {
    assert.equal(await enBase(), 0, "les lignes de la dictée sont revenues en base");
  });

  // **La dictée ne se relance pas sur le devis qu'il a vidé** (11 décembre
  // 2026). Ses questions passées par « Continuer sans répondre à tout »
  // restent ouvertes : la page prenait donc la dictée pour jamais chiffrée, la
  // relançait, et « Avant de chiffrer » revenait au-dessus de son devis vide.
  // Un « Continuer » de plus, le geste qu'on fait sans lire, remettait les six
  // lignes. Vu au retour de l'aperçu ; les deux cas d'au-dessus ne le voyaient
  // pas, puisque rien n'est réécrit tant qu'il n'a pas touché le bouton.
  await cas("LA DICTÉE NE SE RELANCE PAS SUR LE DEVIS QU'IL A VIDÉ", async () => {
    assert.ok(questionsPassees, "la dictée n'a posé aucune question : ce cas n'est pas mesuré");
    assert.equal(
      await page.locator('[data-atlas="preparation-dictee"]').count(),
      0,
      "la dictée s'est relancée : « Continuer » remettrait ses lignes"
    );
  });

  await cas("À L'ÉCRAN, AUCUNE LIGNE NE REVIENT", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector("text=Total TTC", { timeout: 60_000 });
    await page.waitForTimeout(8000);
    await page.reload({ waitUntil: "networkidle" });
    // **La case vide pour écrire n'est pas une ligne revenue** (11 décembre
    // 2026). Un devis vide dont la dictée ne se relance plus ouvre sa ligne
    // d'avance (`ligneOuverteAPoser`), avec sa croix : c'est la feuille de
    // « Je rédige mon devis ». Compter toutes les croix la prenait pour une
    // ligne de la dictée revenue.
    const revenues = page.locator(`[data-glisser-ligne]:not([data-glisser-ligne="${LIGNE_OUVERTE}"])`);
    assert.equal(await revenues.count(), 0, "le devis s'est rempli de nouveau");
    assert.equal(await enBase(), 0, "les lignes de la dictée sont revenues en base");
  });

  await navigateur.close();
  await pool.end();
  console.log(
    echecs === 0
      ? "\n✅ Un devis de dictée vidé — 0 échec(s)."
      : `\n❌ Un devis de dictée vidé — ${echecs} échec(s).`
  );
  process.exit(echecs === 0 ? 0 : 1);
}

main();
