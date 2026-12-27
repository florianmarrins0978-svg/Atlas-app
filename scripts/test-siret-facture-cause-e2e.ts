import assert from "node:assert/strict";
import { Pool } from "pg";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";

/**
 * LE SIRET DE LA FACTURE CAUSE, PAR SES YEUX — sa B du 27 décembre 2026,
 * `appli/soignee/siret-a-l-abonnement.html` : sous le ruban de l'essai, à
 * l'accueil, « Votre facture Cause attend votre SIRET » et « Compléter » vers
 * Mon entreprise, tant qu'il manque. L'adresse, que la même facture lit, la
 * rejoint (sixième revue du lot « Ce que vous facturez »).
 *
 *   · son Atlas à lui, sans abonnement : aucune ligne ;
 *   · l'essai en cours, sans SIRET : la ligne sous le ruban, au ton calme ;
 *   · « Compléter » ouvre Mon entreprise, le SIRET s'y tape, la flèche ramène
 *     à l'accueil, où la ligne est partie ;
 *   · abonné, sans SIRET ni adresse : la ligne seule, sans ruban, qui
 *     demande les deux ;
 *   · l'essai terminé, en lecture seule : aucune ligne.
 *
 * **Le compte de démonstration a un SIRET, une adresse et pas d'abonnement.**
 * La suite retire les uns et pose l'autre le temps de la mesure, sous le rôle
 * qui traverse la RLS, et rend tout à la fin : une entreprise laissée sans
 * SIRET ou en essai fausserait les suites suivantes. La règle se lit dans
 * `phraseDeLaFactureCause` (`src/lib/mentions-manquantes.ts`), le rôle qui ne
 * la voit pas dans `scripts/test-cadre-de-facturation.ts`.
 */
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const BASE = ADRESSE;
const JOUR = 86_400_000;
const SIRET_TAPE = "732 829 320 00074";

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
  console.log("\n=== Le SIRET de la facture Cause, à l'accueil ===\n");
  const { rows: demo } = await pool.query<{ id: string; siret: string | null; siret_a_confirmer: boolean; adresse: string | null }>(
    `SELECT e.id, e.siret, e.siret_a_confirmer, e.adresse FROM entreprises e
       JOIN membres_entreprise m ON m.entreprise_id = e.id
       JOIN users u ON u.id = m.utilisateur_id
      WHERE u.email = 'demo@atlas.local' AND m.role = 'proprietaire' LIMIT 1`
  );
  assert.ok(demo[0], "le compte de démonstration est absent : la base n'est pas amorcée");
  const entreprise = demo[0];
  const { rows: deja } = await pool.query(`SELECT 1 FROM abonnements WHERE entreprise_id = $1`, [entreprise.id]);
  assert.equal(deja.length, 0, "le compte de démonstration a déjà un abonnement : une autre suite l'a laissé, la mesure serait fausse");

  const poserLAbonnement = (statut: string, finDans: number) =>
    pool.query(
      `INSERT INTO abonnements (entreprise_id, formule, periodicite, statut, periode_fin)
       VALUES ($1, 'illimite', 'mensuelle', $2, $3)
       ON CONFLICT (entreprise_id) DO UPDATE SET statut = EXCLUDED.statut, periode_fin = EXCLUDED.periode_fin`,
      [entreprise.id, statut, new Date(Date.now() + finDans)]
    );
  const viderLeSiret = () => pool.query(`UPDATE entreprises SET siret = NULL, siret_a_confirmer = false WHERE id = $1`, [entreprise.id]);
  const lireLeSiret = async () =>
    (await pool.query<{ siret: string | null }>(`SELECT siret FROM entreprises WHERE id = $1`, [entreprise.id])).rows[0]?.siret ?? null;

  const navigateur = await lancerNavigateur();
  const page = await (await navigateur.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const ligne = page.locator('[data-atlas="ruban-facture-cause"]');
  const ruban = page.locator('[data-atlas="ruban-essai"]');

  try {
    await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
    if (page.url().includes("documents-legaux")) {
      await page.getByRole("button", { name: /Continuer|accepte/i }).first().click();
      await page.waitForURL((u) => !u.pathname.includes("documents-legaux"), { timeout: 30_000 });
    }
    assert.ok(!page.url().includes("/login"), "la connexion a échoué : rien de ce qui suit n'a de sens");

    await cas("son Atlas à lui, sans abonnement et sans SIRET : aucune ligne", async () => {
      await viderLeSiret();
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="compteur"]').first().waitFor({ timeout: 30_000 });
      assert.equal(await ligne.count(), 0, "la ligne parle sans facture Cause");
    });

    await cas("l'essai en cours, sans SIRET : la ligne sous le ruban, au ton calme, « Compléter » vers Mon entreprise", async () => {
      await poserLAbonnement("essai", 15 * JOUR - 60_000);
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await ligne.waitFor({ timeout: 30_000 });
      assert.match(await ligne.innerText(), /Votre facture Cause attend votre SIRET/);
      assert.equal(await ligne.getAttribute("data-ton"), "calme");
      const haut = await ruban.boundingBox();
      const dessous = await ligne.boundingBox();
      assert.ok(haut && dessous && dessous.y >= haut.y + haut.height - 1, "la ligne n'est pas sous le ruban");
      assert.equal(await page.locator('[data-atlas="ruban-facture-cause-completer"]').getAttribute("href"), "/reglages/identite");
    });

    await cas("« Compléter » ouvre Mon entreprise ; le SIRET tapé, la flèche ramène à l'accueil, sans la ligne", async () => {
      await page.locator('[data-atlas="ruban-facture-cause-completer"]').click();
      await page.waitForURL(/\/reglages\/identite$/, { timeout: 30_000 });
      const champ = page.getByLabel("SIRET", { exact: true });
      await champ.fill(SIRET_TAPE);
      await champ.press("Tab");
      let lu: string | null = null;
      for (let essai = 0; essai < 40 && lu === null; essai++) {
        await page.waitForTimeout(250);
        lu = await lireLeSiret();
      }
      assert.equal(lu?.replace(/\s/g, ""), SIRET_TAPE.replace(/\s/g, ""), `la base garde « ${lu} »`);
      const fleche = page.locator('a[aria-label^="Retour"]').first();
      assert.equal(await fleche.getAttribute("href"), "/", "la flèche de Mon entreprise ne ramène pas à l'accueil");
      await fleche.click();
      await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
      await ruban.waitFor({ timeout: 30_000 });
      assert.equal(await ligne.count(), 0, "la ligne reste, le SIRET tapé");
    });

    await cas("abonné, sans SIRET ni adresse : la ligne seule, sans ruban, qui demande les deux", async () => {
      await poserLAbonnement("actif", 30 * JOUR);
      await viderLeSiret();
      await pool.query(`UPDATE entreprises SET adresse = NULL WHERE id = $1`, [entreprise.id]);
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await ligne.waitFor({ timeout: 30_000 });
      assert.equal(await ruban.count(), 0, "un abonné porte le ruban de l'essai");
      assert.match(await ligne.innerText(), /Votre facture Cause attend votre SIRET et votre adresse/);
    });

    await cas("l'essai terminé, en lecture seule : le ruban, sans la ligne", async () => {
      await poserLAbonnement("essai", -JOUR);
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await ruban.waitFor({ timeout: 30_000 });
      assert.equal(await ruban.getAttribute("data-etat"), "termine");
      assert.equal(await ligne.count(), 0, "la ligne demande un SIRET que Mon entreprise, en lecture seule, n'écrit plus");
    });
  } finally {
    await navigateur.close();
    await pool.query(`DELETE FROM abonnements WHERE entreprise_id = $1`, [entreprise.id]);
    await pool.query(`UPDATE entreprises SET siret = $2, siret_a_confirmer = $3, adresse = $4 WHERE id = $1`, [
      entreprise.id,
      entreprise.siret,
      entreprise.siret_a_confirmer,
      entreprise.adresse,
    ]);
    await pool.end();
  }

  console.log(echecs === 0 ? "\n✅ Le SIRET de la facture Cause, à l'accueil — 0 échec." : `\n❌ ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("❌", e);
  process.exit(1);
});
