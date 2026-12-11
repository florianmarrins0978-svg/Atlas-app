/**
 * ─── LIER DES TRAVAUX EN UN FORFAIT, SUR LA FACTURE, PAR SON GESTE ───────────
 *
 * Sa planche du 11 décembre 2026 (`appli/soignee/facture-lier-en-forfait.html`),
 * et son « oui ça me va ». Ce que la suite éprouve, de la pastille à la base,
 * par SA porte (`CLAUDE.md` §5 quater) : Terminés, « Créer une facture », la
 * facture, ses travaux. « Forfait » ouvre le choix, le bouton se voit sur un
 * téléphone ; un prix tapé juste avant de lier entre dans le forfait ; lier
 * écrit UNE ligne au même total, qui reste après rechargement ; « Délier » rend
 * les lignes ; deux TVA se refusent ; « Annuler » n'écrit rien.
 */
import assert from "node:assert/strict";
import { Pool } from "pg";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";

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

type Ligne = { id: string; libelle: string; quantite: string; unite: string | null; prix_unitaire: string; montant: string; taux_tva: string | null; forfait: boolean };

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 664 } });
  const page = await contexte.newPage();
  try {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

    // ── SA PORTE : Terminés, « Créer une facture », une facture sans devis ──
    await page.goto(`${BASE}/termines`, { waitUntil: "networkidle" });
    await page.click('[data-atlas="creer-une-facture"]');
    await page.waitForURL(/\/chantiers\/nouveau/, { timeout: 15_000 });
    await page.waitForLoadState("networkidle");
    await page.fill('input[placeholder="Bernard"]', `Mme Forfait ${Date.now()}`);
    await page.fill('input[placeholder="06 12 34 56 78"]', "06 14 22 87 31");
    await page.click('[data-atlas="action-facture-directe"]');
    await page.waitForURL(/\/chantiers\/[^/]+\/facture$/, { timeout: 20_000 });
    const chantierId = page.url().split("/chantiers/")[1].split("/")[0];
    const f = (await pool.query(`SELECT id, entreprise_id FROM factures WHERE chantier_id = $1`, [chantierId])).rows[0];
    assert.ok(f, "la facture n'a pas été créée : rien à éprouver");

    // Ce qu'il aurait tapé : trois lignes, dont une à 10 %.
    const poser = (libelle: string, q: string, pu: string, ordre: number, taux: string | null = null) =>
      pool.query(
        `INSERT INTO lignes_facture (entreprise_id, facture_id, libelle, quantite, prix_unitaire, montant, ordre, taux_tva, supplement)
           VALUES ($1, $2, $3, $4, $5, ($4::numeric * $5::numeric), $6, $7, false)`,
        [f.entreprise_id, f.id, libelle, q, pu, ordre, taux]
      );
    await poser("Taille de la haie", "40", "12.50", 1);
    await poser("Broyage", "1", "180", 2);
    await poser("Plantation", "3", "30", 3, "10.00");
    const lignes = async () =>
      (
        await pool.query(
          `SELECT id, libelle, quantite::text, unite, prix_unitaire::text, montant::text, taux_tva::text,
                  (lignes_du_forfait IS NOT NULL) AS forfait
             FROM lignes_facture WHERE facture_id = $1 ORDER BY ordre, id`,
          [f.id]
        )
      ).rows as Ligne[];
    const somme = (ls: Ligne[]) => ls.reduce((s, l) => s + Math.round(Number(l.montant) * 100), 0);

    await page.click('[data-atlas="ajouter-travaux-supplementaires"]');
    await page.waitForURL(/travaux-supplementaires/, { timeout: 15_000 });
    await page.waitForLoadState("networkidle");
    const ligneDe = (libelle: string) => page.locator(`[aria-label="Lier « ${libelle} »"]`);
    const bouton = page.locator('[data-atlas="lier-le-forfait"]');

    await cas("« Forfait » ouvre le choix : chaque ligne se touche, le bouton dit quoi faire", async () => {
      assert.equal(await page.locator('[data-atlas="ligne-supplement"]').count(), 3, "les trois lignes ne sont pas à l'écran");
      await page.click('[data-atlas="choisir-un-forfait"]');
      await page.locator('[data-atlas="barre-du-forfait"]').waitFor();
      assert.equal(await page.locator('[data-atlas="choisir-pour-le-forfait"]').count(), 3);
      assert.equal(await page.locator('[data-atlas="rond-du-forfait"]').count(), 3);
      assert.equal((await bouton.textContent())?.trim(), "Touchez les lignes à lier");
      assert.ok(await bouton.isDisabled(), "le bouton se touche avec moins de deux lignes");
    });

    await cas("sur un téléphone, le bouton du forfait se voit sans faire défiler", async () => {
      const vu = await bouton.evaluate((b) => {
        const r = b.getBoundingClientRect();
        const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { haut: r.top, bas: r.bottom, hauteur: r.height, ecran: innerHeight, aLui: !!dessus && b.contains(dessus) };
      });
      assert.ok(vu.hauteur > 0, "le bouton n'a pas de hauteur : rien n'est mesuré");
      assert.ok(vu.haut >= 0 && vu.bas <= vu.ecran, `le bouton est hors de l'écran (${Math.round(vu.haut)} à ${Math.round(vu.bas)} px, écran de ${vu.ecran})`);
      assert.ok(vu.aLui, "quelque chose recouvre le bouton");
    });

    await cas("deux TVA se refusent en une phrase, et rien ne s'écrit", async () => {
      const avant = await lignes();
      await ligneDe("Taille de la haie").click();
      await ligneDe("Plantation").click();
      await bouton.click();
      await page.locator('[data-atlas="refus-du-forfait"]').waitFor();
      assert.match((await page.locator('[data-atlas="refus-du-forfait"]').textContent()) ?? "", /même TVA/);
      assert.deepEqual((await lignes()).map((l) => l.id), avant.map((l) => l.id));
    });

    await cas("« Annuler » rend l'écran tel qu'il était, sans rien écrire", async () => {
      await page.locator('[data-atlas="barre-du-forfait"]').getByText("Annuler", { exact: true }).click();
      await page.locator('[data-atlas="barre-du-forfait"]').waitFor({ state: "detached" });
      assert.equal(await page.locator('[data-atlas="choisir-pour-le-forfait"]').count(), 0);
      assert.equal((await lignes()).length, 3);
    });

    await cas("un prix tapé juste avant de lier entre dans le forfait, au même total", async () => {
      // Le doigt quitte la case du prix en touchant « Forfait » : l'écriture
      // part, et le forfait doit l'attendre plutôt qu'additionner 180.
      const prix = page.locator('input[aria-label="Prix unitaire de la ligne 2"]');
      await prix.click();
      await prix.fill("200");
      await page.click('[data-atlas="choisir-un-forfait"]');
      await ligneDe("Taille de la haie").click();
      await ligneDe("Broyage").click();
      assert.equal((await bouton.textContent())?.trim(), "Lier 2 lignes en un forfait");
      await bouton.click();
      await page.locator('[data-atlas="barre-du-forfait"]').waitFor({ state: "detached" });
      const apres = await lignes();
      assert.equal(apres.length, 2);
      const forfait = apres[0];
      assert.equal(forfait.libelle, "Taille de la haie\nBroyage");
      assert.equal(forfait.unite, "forfait");
      assert.equal(forfait.quantite, "1.00");
      assert.equal(forfait.prix_unitaire, "700.00", "le forfait n'a pas attendu le prix tapé");
      assert.ok(forfait.forfait);
      assert.equal(apres[1].libelle, "Plantation");
      assert.equal(somme(apres), 50000 + 20000 + 9000);
      await page.locator('[data-atlas="delier-le-forfait"]').waitFor();
    });

    await cas("le forfait reste après rechargement, et « Délier » est sous lui", async () => {
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await page.locator('[data-atlas="ligne-supplement"]').count(), 2);
      assert.equal(await page.locator('[data-atlas="delier-le-forfait"]').count(), 1);
    });

    await cas("« Délier » rend les lignes telles qu'elles étaient, à leur place", async () => {
      await page.click('[data-atlas="delier-le-forfait"]');
      await page.locator('[data-atlas="delier-le-forfait"]').waitFor({ state: "detached" });
      const rendues = await lignes();
      assert.deepEqual(
        rendues.map((l) => [l.libelle, l.prix_unitaire, l.montant, l.forfait]),
        [
          ["Taille de la haie", "12.50", "500.00", false],
          ["Broyage", "200.00", "200.00", false],
          ["Plantation", "30.00", "90.00", false],
        ]
      );
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await page.locator('[data-atlas="ligne-supplement"]').count(), 3);
      assert.equal(await page.locator('[data-atlas="delier-le-forfait"]').count(), 0);
    });
  } finally {
    await contexte.close();
    await navigateur.close();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} Lier en forfait sur la facture, par son geste : ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
