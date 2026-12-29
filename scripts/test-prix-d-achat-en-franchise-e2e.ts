import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { Pool } from "pg";
import { devices } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { enEuros } from "../src/lib/euros";
import { ajouterUneColonne, formeDeLAppli, situationOrdinaire, type FormeEnCases } from "../src/lib/tableau-en-cases";
import { sonDevisEnCases } from "./_allures-e2e";

// **Sous une ligne du devis, en franchise de TVA, ce qu'il paie** : ses mots du
// 28 décembre 2026, *« Et quand on la note dans le devis on note le prix ttc
// direct »*, *« il faut noter prendre le prix ttc lappli prend le prix ht »*,
// puis son choix « La À » (`appli/soignee/tva-du-prix-d-achat.html`).
//
// Trois prix pour la même pièce. Au hors taxes, A (9,00 €) passe devant B
// (10,00 €) ; à ce qu'il paie, B à 5,5 % (10,55 €) passe devant A à 20 %
// (10,80 €). C (8,00 € HT), dont la TVA est à donner, vient en dernier et ne
// chiffre rien. Le choix de B pose 10,55 € plus sa marge de 20 %, soit 12,66 €.
//
// La règle est éprouvée sans navigateur (`test-prix-achat.ts`) et en base,
// sous `atlas_app` (`test-devis-prix-achat-db.ts`, `test-gestes-des-prix-db.ts`).
// Ce que CETTE suite tient : l'écran du devis complet, au doigt.

const BASE = ADRESSE;
const M = `E2E${Date.now() % 100_000_000}`;
const PIECE = `Terreau horticole ${M}`;
const PRIX = [
  { societe: `Négoce A ${M}`, ht: "9.00", taux: "20.00" },
  { societe: `Négoce B ${M}`, ht: "10.00", taux: "5.50", reference: "TER40B" },
  { societe: `Négoce C ${M}`, ht: "8.00", taux: null },
] as const;
const espaces = (t: string) => t.replace(/\s+/g, " ").trim();
const CAPTURES = process.env.CAPTURES_E2E ?? "/tmp/captures-atlas";

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const { rows } = await pool.query(
    `SELECT m.entreprise_id FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  const entrepriseId = rows[0]?.entreprise_id as string | undefined;
  assert.ok(entrepriseId, "le compte de démonstration est absent : la base n'est pas amorcée");
  const { regime_tva: avant, doc_forme: formeAvant } = (
    await pool.query<{ regime_tva: string; doc_forme: FormeEnCases | null }>(`SELECT regime_tva, doc_forme FROM entreprises WHERE id = $1`, [entrepriseId])
  ).rows[0];
  // Son devis en cases avec la colonne Réf. : la référence de l'article (migration
  // 0277) et ce qu'il paie en franchise (migration 0276) se rencontrent à
  // l'écran (la revue de la batterie commune du 29 décembre 2026).
  const geste = ajouterUneColonne(formeDeLAppli(situationOrdinaire("franchise", "devis")), "lignes", "devis");
  assert.ok("forme" in geste && geste.forme.lignes.colonnes.at(-1)?.donnee === "reference", "le tableau de l'essai n'a pas de colonne Réf.");
  const societes: string[] = [];
  const navigateur = await lancerNavigateur();
  try {
    await pool.query(`UPDATE entreprises SET regime_tva = 'franchise' WHERE id = $1`, [entrepriseId]);
    await sonDevisEnCases(pool, geste.forme);
    for (const p of PRIX) {
      // Sa marge à part, sur chaque société (un multiplicateur : 1,20 vaut + 20 %) :
      // la marge générale du compte reste la sienne.
      const s = await pool.query(
        `INSERT INTO societes_achat (entreprise_id, rubrique, nom, marge) VALUES ($1, 'fournisseur', $2, 1.20) RETURNING id`,
        [entrepriseId, p.societe]
      );
      societes.push(s.rows[0].id);
      await pool.query(
        `INSERT INTO prix_achat (entreprise_id, societe_id, nom, reference, unite, prix_ht, taux_tva, source) VALUES ($1, $2, $3, $4, 'sac', $5, $6, 'Tapé pour la suite')`,
        [entrepriseId, s.rows[0].id, PIECE, "reference" in p ? p.reference : null, p.ht, p.taux]
      );
    }

    const page = await (await navigateur.newContext({ ...devices["iPhone 13"] })).newPage();
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', `M. Franchise ${M}`);
    const chantierId = await creerPuisFiche(page);

    // En franchise, la ligne se nomme par son rang comme ailleurs : les
    // catégories en portaient une copie, et chaque ligne s'appelait
    // « Description 0 » (`DevisCompletClient.tsx`, trouvé par cette suite).
    await page.getByLabel("Description 1").fill(PIECE);
    await page.getByLabel("Description 1").blur();
    const proposes = page.locator('[data-atlas="prix-d-achat-propose"]');
    await proposes.first().waitFor();
    const lus = (await proposes.allInnerTexts()).map(espaces);
    assert.equal(lus.length, 3, `trois prix proposés attendus, lus : ${JSON.stringify(lus)}`);
    assert.ok(lus[0].includes(PRIX[1].societe) && lus[0].includes("10,55 € TTC"), `d'abord B, à ce qu'il paie : ${lus[0]}`);
    assert.ok(lus[1].includes(PRIX[0].societe) && lus[1].includes("10,80 € TTC"), `puis A : ${lus[1]}`);
    assert.ok(
      lus[2].includes(PRIX[2].societe) && lus[2].includes("8,00 € HT") && lus[2].includes("TVA à donner"),
      `C en dernier, sa TVA à donner : ${lus[2]}`
    );
    console.log("  ✓ en franchise, les prix se proposent à ce qu'il paie, TTC, le moins cher d'abord ; sans TVA, en dernier");
    mkdirSync(CAPTURES, { recursive: true });
    await page.locator('[data-atlas="prix-d-achat-proposes"]').screenshot({ path: `${CAPTURES}/prix-d-achat-en-franchise.png` });

    await proposes.nth(2).click();
    await page.getByText("La TVA de ce prix est à donner, dans Ce que je paie.").waitFor();
    const ligneEnBase = async () =>
      (
        await pool.query(
          `SELECT prix_unitaire::text AS prix, achat_retenu, reference FROM lignes_prix WHERE chantier_id = $1 AND libelle = $2`,
          [chantierId, PIECE]
        )
      ).rows as { prix: string | null; achat_retenu: string | null; reference: string | null }[];
    assert.ok(
      (await ligneEnBase()).every((l) => Number(l.prix) === 0 && l.achat_retenu === null && l.reference === null),
      `un prix sans TVA a chiffré la ligne : ${JSON.stringify(await ligneEnBase())}`
    );
    assert.equal(await page.getByLabel("Référence 1").inputValue(), "", "un prix refusé a posé une référence à l'écran");
    console.log("  ✓ un prix dont la TVA est à donner ne chiffre rien, et le dit");

    await proposes.nth(0).click();
    await page.locator('[data-atlas="achat-retenu"]', { hasText: `${PRIX[1].societe}, 10,55 € TTC le sac` }).waitFor();
    assert.equal(await page.getByLabel("Prix unitaire 1").inputValue(), "12,66");
    assert.equal(await page.getByLabel("Référence 1").inputValue(), "TER40B", "la case Réf. ne porte pas la référence de l'article choisi");
    const fin = Date.now() + 10_000;
    let lu = await ligneEnBase();
    while (!(lu.length === 1 && lu[0].prix === "12.66") && Date.now() < fin) {
      await new Promise((r) => setTimeout(r, 250));
      lu = await ligneEnBase();
    }
    // La ligne garde les mots de `achatRetenuEnMots`, espaces insécables comprises.
    assert.deepEqual(lu, [{ prix: "12.66", achat_retenu: `${PRIX[1].societe}, ${enEuros("10.55")} TTC le sac`, reference: "TER40B" }]);
    console.log("  ✓ le choix pose le TTC plus sa marge (12,66 €), la ligne dit ce qu'il a payé, et sa case Réf. la référence de l'article");

    console.log("✅ Le devis en franchise part de ce qu'il paie.");
  } finally {
    await pool.query(`UPDATE entreprises SET regime_tva = $2 WHERE id = $1`, [entrepriseId, avant]);
    await sonDevisEnCases(pool, formeAvant);
    if (societes.length > 0) {
      await pool.query(`DELETE FROM prix_achat WHERE societe_id = ANY($1::uuid[])`, [societes]);
      await pool.query(`DELETE FROM societes_achat WHERE id = ANY($1::uuid[])`, [societes]);
    }
    await pool.end();
    await navigateur.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
