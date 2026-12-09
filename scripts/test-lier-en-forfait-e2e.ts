/**
 * ─── LIER DES LIGNES DU DEVIS EN UN FORFAIT, PAR SON GESTE ───────────────────
 *
 * Sa planche du 9 décembre 2026 (`appli/soignee/devis-lier-en-forfait.html`),
 * et son « ta planche me va, ne me fais pas d'erreur en la codant ».
 *
 * Ce que la suite éprouve, de la pastille à la base (`CLAUDE.md` §5 quater) :
 * « Forfait » ouvre le choix, la croix laisse la place au rond, le bouton dit
 * combien de lignes partent ; lier écrit UNE ligne au même total, qui reste
 * après rechargement ; « Délier » rend les lignes ; deux TVA se refusent en
 * une phrase ; « Annuler » rend l'écran tel qu'il était ; et sur un téléphone
 * le bouton se voit sans faire défiler.
 */
import { lancerNavigateur } from "./e2e-browser";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { creerPuisFiche } from "./_creer-chantier-e2e";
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

type Ligne = { id: string; libelle: string; quantite: string; unite: string | null; prix_unitaire: string; montant: string; part_main_doeuvre: string | null; forfait: boolean };

async function main() {
  const marque = Date.now();
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 664 } });
  const page = await contexte.newPage();
  try {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', `M. Forfait ${marque}`);
    const url = `${BASE}/chantiers/${await creerPuisFiche(page)}`;
    const chantierId = url.split("/").pop()!;
    const ent = (await pool.query(`SELECT entreprise_id FROM chantiers WHERE id = $1`, [chantierId])).rows[0].entreprise_id as string;

    // Ce que sa dictée pose : une ligne par tâche, sa main d'œuvre, et une
    // fourniture à 10 %.
    const poser = (libelle: string, q: string, pu: string, ordre: number, plus: { taux?: string; mo?: boolean; part?: string } = {}) =>
      pool.query(
        `INSERT INTO lignes_prix (entreprise_id, chantier_id, libelle, quantite, prix_unitaire, montant, ordre, taux_tva, main_doeuvre, part_main_doeuvre, unite)
           VALUES ($1, $2, $3, $4, $5, ($4::numeric * $5::numeric), $6, $7, $8, $9, $10)`,
        [ent, chantierId, libelle, q, pu, ordre, plus.taux ?? null, plus.mo ?? false, plus.part ?? null, plus.mo ? "forfait" : null]
      );
    await poser("Taille de la haie", "40", "12.50", 0);
    await poser("Évacuation des déchets", "1", "180", 1, { part: "80" });
    await poser("Main d’œuvre", "1", "560", 2, { mo: true });
    await poser("Fourniture de végétaux", "1", "300", 3, { taux: "10.00" });
    // Et la dictée d'où ces lignes viennent, déjà devenue ce devis : c'est elle
    // qui revenait quand il retirait tout (sa demande du 9 décembre 2026).
    await pool.query(
      `INSERT INTO notes_vocales (entreprise_id, chantier_id, mime_type, taille_octets, checksum, transcription, transcription_statut, devis_prepare_le)
         VALUES ($1, $2, 'audio/webm', 1, 'epreuve', $3, 'reussie', now())`,
      [ent, chantierId, // Celle du jeu de démonstration : la chaîne de développement sait en
        // tirer des lignes, sans quoi ce cas ne pourrait pas rougir.
        "Alors pour la salle de bain, on va devoir déposer l'ancien carrelage complètement, poser la nouvelle faïence sur les murs, et changer la robinetterie qui est vraiment vétuste. Je pense deux jours de travail avec deux gars sur le chantier. Le client fournit son carrelage, nous on prend la colle flex et le joint gris anthracite."]
    );

    const lignes = async () =>
      (
        await pool.query(
          `SELECT id, libelle, quantite::text, unite, prix_unitaire::text, montant::text, part_main_doeuvre::text,
                  (lignes_du_forfait IS NOT NULL) AS forfait
             FROM lignes_prix WHERE chantier_id = $1 ORDER BY ordre, created_at, id`,
          [chantierId]
        )
      ).rows as Ligne[];
    const somme = (ls: Ligne[]) => ls.reduce((s, l) => s + Math.round(Number(l.montant) * 100), 0);
    const avant = await lignes();
    const totalAvant = somme(avant);

    await page.goto(`${url}/devis-complet`, { waitUntil: "networkidle" });
    const ligneDe = (libelle: string) => page.locator(`[aria-label="Lier « ${libelle} »"]`);
    const bouton = page.locator('[data-atlas="lier-le-forfait"]');

    await cas("« Forfait » ouvre le choix : la croix laisse la place au rond, le bouton dit quoi faire", async () => {
      assert.ok((await page.locator('[data-atlas="croix-ligne"]').count()) > 0, "aucune croix avant le choix : rien n'est mesuré");
      await page.click('[data-atlas="choisir-un-forfait"]');
      await page.locator('[data-atlas="barre-du-forfait"]').waitFor();
      assert.equal(await page.locator('[data-atlas="croix-ligne"]').count(), 0, "une croix reste pendant le choix");
      assert.equal(await page.locator('[data-atlas="choisir-pour-le-forfait"]').count(), 4);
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

    await cas("toucher une ligne la coche, la retoucher la décoche, et le bouton compte", async () => {
      await ligneDe("Taille de la haie").click();
      assert.equal(await ligneDe("Taille de la haie").getAttribute("aria-checked"), "true");
      await ligneDe("Évacuation des déchets").click();
      assert.equal((await bouton.textContent())?.trim(), "Lier 2 lignes en un forfait");
      await ligneDe("Évacuation des déchets").click();
      assert.equal(await ligneDe("Évacuation des déchets").getAttribute("aria-checked"), "false");
      assert.equal((await bouton.textContent())?.trim(), "Touchez les lignes à lier");
    });

    await cas("deux TVA se refusent en une phrase, et rien ne s'écrit", async () => {
      await ligneDe("Fourniture de végétaux").click();
      await bouton.click();
      await page.locator('[data-atlas="refus-du-forfait"]').waitFor();
      assert.match((await page.locator('[data-atlas="refus-du-forfait"]').textContent()) ?? "", /même TVA/);
      assert.deepEqual((await lignes()).map((l) => l.id), avant.map((l) => l.id));
      await ligneDe("Fourniture de végétaux").click();
    });

    await cas("lier : une ligne, 1 forfait, au même total, chaque tâche sur sa ligne, et « Délier » dessous", async () => {
      await ligneDe("Évacuation des déchets").click();
      await ligneDe("Main d’œuvre").click();
      assert.equal((await bouton.textContent())?.trim(), "Lier 3 lignes en un forfait");
      await bouton.click();
      await page.locator('[data-atlas="barre-du-forfait"]').waitFor({ state: "detached" });
      const apres = await lignes();
      assert.equal(apres.length, 2);
      const f = apres[0];
      assert.equal(f.libelle, "Taille de la haie\nÉvacuation des déchets\nMain d’œuvre");
      assert.equal(f.unite, "forfait");
      assert.equal(f.quantite, "1.00");
      assert.equal(f.prix_unitaire, "1240.00");
      assert.equal(f.part_main_doeuvre, "640.00");
      assert.ok(f.forfait);
      assert.equal(somme(apres), totalAvant);
      await page.locator('[data-atlas="delier-le-forfait"]').waitFor();
      assert.ok((await page.locator('[data-atlas="croix-ligne"]').count()) === 2, "les croix ne sont pas revenues");
    });

    await cas("le forfait reste après rechargement, et les lignes liées ne reviennent pas", async () => {
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await page.locator('[data-atlas="delier-le-forfait"]').count(), 1);
      assert.equal((await lignes()).length, 2);
      const texte = (await page.locator('[aria-label="Description 1"]').innerText()).replace(/\s+/g, " ").trim();
      assert.equal(texte, "Taille de la haie Évacuation des déchets Main d’œuvre");
    });

    await cas("« Délier » rend les lignes telles qu'elles étaient, à leur place", async () => {
      await page.click('[data-atlas="delier-le-forfait"]');
      await page.locator('[data-atlas="delier-le-forfait"]').waitFor({ state: "detached" });
      const rendues = await lignes();
      const decrire = (l: Ligne) => [l.libelle, l.quantite, l.prix_unitaire, l.montant, l.part_main_doeuvre, l.unite];
      assert.deepEqual(rendues.map(decrire), avant.map(decrire));
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await page.locator('[data-atlas="croix-ligne"]').count(), 4);
    });

    await cas("« Annuler » rend l'écran tel qu'il était, sans rien écrire", async () => {
      await page.click('[data-atlas="choisir-un-forfait"]');
      await ligneDe("Taille de la haie").click();
      await ligneDe("Évacuation des déchets").click();
      await page.locator('[data-atlas="barre-du-forfait"]').getByText("Annuler", { exact: true }).click();
      await page.locator('[data-atlas="barre-du-forfait"]').waitFor({ state: "detached" });
      assert.equal(await page.locator('[data-atlas="croix-ligne"]').count(), 4);
      assert.equal((await lignes()).length, 4);
    });

    await cas("tout retirer, aperçu, rechargement : la dictée ne remet PAS les anciennes lignes", async () => {
      // Sa demande du 9 décembre 2026 : *« si on les supprime, qu'on les lie,
      // qu'on les délie et qu'on clique sur aperçu, que ça ne me remette pas
      // les anciennes lignes »*. Elles revenaient : un devis vide en face d'une
      // dictée se refabriquait (`devisAPreparer`).
      await page.click('[data-atlas="choisir-un-forfait"]');
      for (const l of ["Taille de la haie", "Évacuation des déchets", "Main d’œuvre"]) await ligneDe(l).click();
      await bouton.click();
      await page.locator('[data-atlas="barre-du-forfait"]').waitFor({ state: "detached" });
      // La croix laisse six secondes pour se raviser : on attend qu'elle écrive.
      for (let n = 2; n > 0; n--) {
        await page.locator('[data-atlas="croix-ligne"]').first().click();
        const debut = Date.now();
        while ((await lignes()).length !== n - 1 && Date.now() - debut < 15_000) await page.waitForTimeout(250);
        assert.equal((await lignes()).length, n - 1, "la croix n'a pas retiré la ligne");
      }
      await page.click('[data-atlas="apercu-pdf"]');
      await page.waitForTimeout(3000);
      await page.goto(`${url}/devis-complet`, { waitUntil: "networkidle" });
      // La chaîne de la dictée, quand elle part, écrit en quelques secondes.
      await page.waitForTimeout(8000);
      assert.deepEqual((await lignes()).map((l) => l.libelle), [], "les anciennes lignes sont revenues");
      // Le signe le plus sûr : la préparation ne repart même pas. Sur ce
      // chantier d'épreuve, la chaîne de développement s'arrête à ses
      // questions sans rien écrire ; seule cette absence prouve la règle.
      assert.equal(await page.locator('[data-atlas="preparation-dictee"]').count(), 0, "la page refait le devis depuis la dictée");
    });
  } finally {
    await navigateur.close();
    await pool.end();
  }
  if (echecs > 0) {
    console.error(`\n${echecs} cas en échec`);
    process.exit(1);
  }
  console.log("\nLier en forfait, par son geste : tout est vert.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
