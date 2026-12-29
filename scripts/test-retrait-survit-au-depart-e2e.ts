import { lancerNavigateur } from "./e2e-browser";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";

/**
 * ─── UNE CROIX TOUCHÉE PUIS LA PAGE QUITTÉE : LE RETRAIT S'ÉCRIT ─────────────
 *
 * **Vu le 28 décembre 2026, en refigeant la visite guidée.** La remise d'un devis
 * retirée par sa croix, puis la page rechargée dans les six secondes du tiroir :
 * la remise revenait. Le départ de la page (`pagehide`) appelait le serveur, et
 * le navigateur abandonne une requête partie d'une page qui se décharge. Rouge
 * sur ce code-là : « '5.00' !== null ».
 *
 * `useRetraits` inscrit désormais ce qui attend dans le téléphone, au geste, et
 * la page suivante du même écran l'écrit en s'ouvrant. La suite rejoue son geste
 * (la croix, puis la page rechargée ou quittée) et lit la BASE ensuite. Puis
 * « Annuler », qui doit tenir même la page rechargée, et la hausse de prix, dont
 * l'écriture lit son taux et ses prix ailleurs que dans son identifiant : ils
 * voyagent avec la trace (`charge`).
 *
 * Qu'une trace ne s'écrive qu'une fois ne se mesure pas ici : une hausse
 * remplace ses prix par des lignes neuves, et la rejouer sur les anciens
 * identifiants ne touche plus rien (essayé le 28 décembre 2026, la trace relue
 * sans être effacée : vert). C'est `reprendreLesTraces` qui le tient, en
 * effaçant avant d'écrire.
 */

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const BASE = ADRESSE;
const M = `E2E${Date.now() % 100_000_000}`;
const SOCIETE = `Pépinière du départ ${M}`;
const AUTRE = `Jardinerie d'à côté ${M}`;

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

/** Relu jusqu'à dix secondes (plus que le tiroir), puis comparé : une écriture qui ne vient jamais reste un rouge. */
async function enBaseApres<T>(lire: () => Promise<T>, attendu: T): Promise<T> {
  const fin = Date.now() + 10_000;
  let lu = await lire();
  while (JSON.stringify(lu) !== JSON.stringify(attendu) && Date.now() < fin) {
    await new Promise((r) => setTimeout(r, 250));
    lu = await lire();
  }
  return lu;
}

async function main() {
  console.log("=== Un retrait survit au départ de la page ===\n");
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 900 } });
  const page = await contexte.newPage();
  const societes: string[] = [];

  try {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', `M. Pinson ${M}`);
    const chantierId = await creerPuisFiche(page);
    const devis = `${BASE}/chantiers/${chantierId}/devis-complet`;

    const remiseEnBase = async (): Promise<string | null> =>
      (
        await pool.query(`SELECT reduction_pourcent FROM devis WHERE chantier_id = $1 ORDER BY numero_version DESC LIMIT 1`, [chantierId])
      ).rows[0]?.reduction_pourcent ?? null;
    /** Chaque cas part d'un devis sans remise, la page fraîche : un cas rouge ne fait pas tomber les suivants. */
    const poserLaRemise = async () => {
      await pool.query(`UPDATE devis SET reduction_pourcent = NULL, reduction_montant = NULL WHERE chantier_id = $1`, [chantierId]);
      await page.goto(devis, { waitUntil: "networkidle" });
      await page.click('[data-atlas="poser-prix-accorde"]');
      await page.locator('[data-atlas="feuille-remise"]').waitFor();
      await page.click('[data-atlas="feuille-remise-valider"]');
      assert.equal(await enBaseApres(remiseEnBase, "5.00"), "5.00", "la remise n'est pas posée en base : la suite ne mesurerait rien");
    };
    const laCroix = page.locator('button[aria-label="Retirer la remise"]');

    await cas("la croix, puis la page rechargée aussitôt : la remise est retirée en base, et l'écran rouvert ne la montre plus", async () => {
      await poserLaRemise();
      await laCroix.click();
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await enBaseApres(remiseEnBase, null), null, "la remise est revenue : le retrait s'est perdu avec la page");
      await page.waitForFunction(() => !document.querySelector('button[aria-label="Retirer la remise"]'), undefined, { timeout: 10_000 });
    });

    await cas("la croix, puis l'appli quittée et le devis rouvert : la remise est retirée", async () => {
      await poserLaRemise();
      await laCroix.click();
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await page.goto(devis, { waitUntil: "networkidle" });
      assert.equal(await enBaseApres(remiseEnBase, null), null, "la remise est revenue : la page suivante n'a pas repris le retrait");
    });

    await cas("la croix, puis le tiroir qui se ferme seul : la remise est retirée (ce qui marchait)", async () => {
      await poserLaRemise();
      await laCroix.click();
      assert.equal(await enBaseApres(remiseEnBase, null), null, "le tiroir s'est fermé sans écrire");
    });

    await cas("la croix, puis « Annuler », puis la page rechargée : la remise reste", async () => {
      await poserLaRemise();
      await laCroix.click();
      await page.locator('.atlas-tiroir[data-ouvert="oui"]').getByRole("button", { name: /Annuler/ }).click();
      await page.reload({ waitUntil: "networkidle" });
      await page.waitForTimeout(8_000);
      assert.equal(await remiseEnBase(), "5.00", "« Annuler » n'a pas gardé la remise");
      assert.equal(await laCroix.count(), 1, "l'écran rouvert ne montre plus la remise gardée");
    });

    // ── La hausse de prix : rejouée, elle doit s'écrire une fois ─────────────
    await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="nom-nouvelle-societe"]').fill(SOCIETE);
    await page.locator('[data-atlas="ajouter-societe"]').click();
    await page.locator('[data-atlas="societe"]', { hasText: SOCIETE }).first().waitFor();
    const { rows: soc } = await pool.query(`SELECT id, entreprise_id FROM societes_achat WHERE nom = $1 AND deleted_at IS NULL`, [SOCIETE]);
    assert.equal(soc.length, 1, `la société « ${SOCIETE} » n'est pas en base`);
    societes.push(soc[0].id);
    const lesPrix = async () =>
      (
        await pool.query(`SELECT nom, prix_ht::text AS prix FROM prix_achat WHERE societe_id = $1 AND deleted_at IS NULL ORDER BY nom`, [soc[0].id])
      ).rows.map((r) => `${r.nom}|${r.prix}`);
    const ouvrirLaFiche = async (nom = SOCIETE) => {
      await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="societe"]', { hasText: nom }).first().click();
      await page.locator('[data-atlas="fiche-societe"]').waitFor();
      await page.locator('[data-atlas="partie-prix"]').click();
    };
    /** Chaque cas part des deux prix d'origine : la hausse les remplace par des lignes neuves. */
    const prixDOrigine = async () => {
      await pool.query(`DELETE FROM prix_achat WHERE societe_id = $1`, [soc[0].id]);
      await pool.query(
        `INSERT INTO prix_achat (entreprise_id, societe_id, nom, unite, prix_ht, source)
         VALUES ($1, $2, $3, 'u', 250, 'Tapé à la main'), ($1, $2, $4, 'u', 9.90, 'Tapé à la main')`,
        [soc[0].entreprise_id, soc[0].id, `Albizia ${M}`, `Buis ${M}`]
      );
    };
    const augmenterDe10 = async () => {
      await page.locator('[data-atlas="augmenter-les-prix"]').click();
      const feuille = page.locator('[data-atlas="feuille-hausse"]');
      await feuille.waitFor();
      await feuille.getByRole("button", { name: "10 %", exact: true }).click();
      await feuille.getByRole("button", { name: "Augmenter les 2 prix de 10 %" }).click();
      await page.locator('.atlas-tiroir[data-ouvert="oui"]').waitFor();
    };

    await cas("une hausse de 10 %, puis la page rechargée aussitôt : les prix montent", async () => {
      await prixDOrigine();
      await ouvrirLaFiche();
      await augmenterDe10();
      await page.reload({ waitUntil: "networkidle" });
      const attendu = [`Albizia ${M}|275.00`, `Buis ${M}|10.89`];
      assert.deepEqual(await enBaseApres(lesPrix, attendu), attendu, "la hausse s'est perdue avec la page");
    });

    // La trace se range sous l'adresse des fournisseurs, sans la fiche : la page
    // suivante peut ouvrir une autre société d'abord (la revue du 28 décembre 2026).
    await cas("une hausse, l'appli quittée, puis la fiche d'une AUTRE société ouverte d'abord : les prix de la première montent, ceux de l'autre non", async () => {
      await prixDOrigine();
      await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="nom-nouvelle-societe"]').fill(AUTRE);
      await page.locator('[data-atlas="ajouter-societe"]').click();
      await page.locator('[data-atlas="societe"]', { hasText: AUTRE }).first().waitFor();
      const { rows: autre } = await pool.query(`SELECT id FROM societes_achat WHERE nom = $1 AND deleted_at IS NULL`, [AUTRE]);
      assert.equal(autre.length, 1, `la société « ${AUTRE} » n'est pas en base`);
      societes.push(autre[0].id);
      await pool.query(
        `INSERT INTO prix_achat (entreprise_id, societe_id, nom, unite, prix_ht, source) VALUES ($1, $2, $3, 'u', 12, 'Tapé à la main')`,
        [soc[0].entreprise_id, autre[0].id, `Charme ${M}`]
      );
      await ouvrirLaFiche();
      await augmenterDe10();
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await ouvrirLaFiche(AUTRE);
      const attendu = [`Albizia ${M}|275.00`, `Buis ${M}|10.89`];
      assert.deepEqual(await enBaseApres(lesPrix, attendu), attendu, "la hausse s'est écrite sous l'autre société : aucun prix n'a monté");
      const { rows: charme } = await pool.query(`SELECT prix_ht::text AS prix FROM prix_achat WHERE societe_id = $1 AND deleted_at IS NULL`, [autre[0].id]);
      assert.deepEqual(charme.map((r) => r.prix), ["12.00"], "les prix de l'autre société ont bougé");
    });
  } finally {
    if (societes.length > 0) {
      await pool.query(`DELETE FROM prix_achat WHERE societe_id = ANY($1::uuid[])`, [societes]);
      await pool.query(`DELETE FROM societes_achat WHERE id = ANY($1::uuid[])`, [societes]);
    }
    await navigateur.close();
    await pool.end();
  }
  console.log(`\n${echecs === 0 ? "✅" : "❌"} Un retrait survit au départ de la page — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
