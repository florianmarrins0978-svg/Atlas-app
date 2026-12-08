import { lancerNavigateur } from "./e2e-browser";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";

// UNE SEULE TVA, À 10 % : CE QU'IL AJOUTE RESTE DANS SA TVA.
//
// **Sa remarque du 7 décembre 2026 :** *« si je crée une nouvelle TVA, une TVA
// à 10 par exemple, que je marque pas de ligne et que j'écris et que ensuite
// j'ajoute de la main d'œuvre, la main d'œuvre ne se met pas juste en dessous
// de ma ligne de TVA. »*
//
// **Reproduit le jour même, à l'écran.** Un devis dont la seule catégorie est
// à 10 % (aucune ligne au taux du devis) : « Main d'œuvre » et « Ajouter une
// ligne » posaient leur ligne au taux du DEVIS, 20 %. Une seconde catégorie
// s'ouvrait sous la sienne, et sa main d'œuvre partait dedans.
//
// La racine : l'écran envoyait « pas de taux » dès qu'il n'y avait qu'une
// catégorie, en supposant que c'était celle du devis. Le taux à écrire se
// décide maintenant à un seul endroit (`tauxAPoser`, `src/lib/reduction-devis.ts`),
// et cette suite entre par les deux boutons, comme lui (`CLAUDE.md` §5 quater).
//
// L'état de départ, une ligne à 10 % et aucune autre, est posé en base : c'est
// le geste QUI SUIT qui est éprouvé, et lui passe par l'écran.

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

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 900 } });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.fill('input[placeholder="Bernard"]', `Mme TvaSeule ${Date.now()}`);
  const chantierId = await creerPuisFiche(page);
  await pool.query(
    `INSERT INTO lignes_prix (entreprise_id, chantier_id, libelle, montant, quantite, prix_unitaire, taux_tva, ordre)
     SELECT entreprise_id, id, 'Plantation de 12 charmilles', '0.00', '1', '0.00', '10.00', 0 FROM chantiers WHERE id = $1`,
    [chantierId]
  );
  const url = `${BASE}/chantiers/${chantierId}/devis-complet`;

  const enBase = async () =>
    (
      await pool.query<{ libelle: string; taux_tva: string | null; main_doeuvre: boolean }>(
        `SELECT libelle, taux_tva, main_doeuvre FROM lignes_prix WHERE chantier_id = $1 ORDER BY ordre, created_at`,
        [chantierId]
      )
    ).rows;
  const categories = () => page.locator('input[aria-label*="Taux de TVA de la catégorie"]');

  await page.goto(url, { waitUntil: "networkidle" });

  // Une catégorie seule AU TAUX DU DEVIS ne dessine pas son titre ; seule à
  // 10 %, elle le dessine. Deux titres : une seconde catégorie s'est ouverte.
  await cas("au départ : sa TVA à 10 % se nomme, et les totaux disent 10 %", async () => {
    assert.equal(await categories().count(), 1, "le titre de sa TVA à 10 % ne s'affiche pas");
    assert.equal(await categories().first().inputValue(), "10");
    const corps = (await page.locator("body").innerText()).replace(/\s+/g, " ");
    assert.match(corps, /TVA \(10 %\)/, "les totaux ne disent pas 10 %");
    assert.equal(
      await page.locator('input[aria-label="Taux de TVA"]').count(),
      0,
      "les totaux portent le champ du taux du devis, 20 %, au-dessus d'un montant à 10 %"
    );
  });

  await cas("« Main d'œuvre » pose sa ligne À 10 %, sous la sienne", async () => {
    await page.locator('[data-atlas="poser-main-doeuvre"]').first().click();
    await page.getByRole("button", { name: /Ajouter la main d.œuvre/ }).click();
    let lignes = await enBase();
    for (const essai of [1, 2, 3, 4, 5]) {
      if (lignes.some((l) => l.main_doeuvre)) break;
      await page.waitForTimeout(essai * 300);
      lignes = await enBase();
    }
    const mo = lignes.find((l) => l.main_doeuvre);
    assert.ok(mo, `aucune main d'œuvre en base : ${JSON.stringify(lignes)}`);
    assert.equal(mo.taux_tva, "10.00", `la main d'œuvre est partie à un autre taux : ${JSON.stringify(lignes)}`);
    assert.equal(await categories().count(), 1, "une seconde catégorie s'est ouverte sous la sienne");
  });

  await cas("« Ajouter une ligne » reste aussi dans SA TVA", async () => {
    const avant = (await enBase()).length;
    await page.getByRole("button", { name: "+ Ajouter une ligne" }).first().click();
    let lignes = await enBase();
    for (const essai of [1, 2, 3, 4, 5]) {
      if (lignes.length > avant) break;
      await page.waitForTimeout(essai * 300);
      lignes = await enBase();
    }
    assert.equal(lignes.length, avant + 1, `la ligne n'a pas été écrite : ${JSON.stringify(lignes)}`);
    assert.equal(lignes.at(-1)!.taux_tva, "10.00", `la ligne neuve est partie à un autre taux : ${JSON.stringify(lignes)}`);
    assert.equal(await categories().count(), 1, "une seconde catégorie s'est ouverte sous la sienne");
  });

  await cas("au rechargement, tout est toujours sous la TVA à 10 %", async () => {
    await page.goto(url, { waitUntil: "networkidle" });
    assert.equal(await categories().count(), 1, "le rechargement range une ligne ailleurs");
  });

  await navigateur.close();
  await pool.end();
  if (echecs > 0) {
    console.error(`\n✗ ${echecs} cas en échec`);
    process.exit(1);
  }
  console.log("\n✓ Une seule TVA à 10 % : ce qu'il ajoute y reste.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
