// Fige le vrai devis et sa feuille « Main d'œuvre », pour la planche
// « Ajouter une autre main d'œuvre » (`appli/soignee/devis-main-d-oeuvre-ajouter-une-autre.html`).
// Sa question du 9 décembre 2026 : *« il y a marqué changer la main d'œuvre,
// à quel moment je peux ajouter une main d'œuvre ? »*, et son choix : les deux
// boutons.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… node appli/scripts/devis-main-d-oeuvre-ajouter-une-autre/figer.mjs <dossier>
// Le devis « Rénovation salle de bain » de la démonstration porte déjà sa ligne
// de main d'œuvre. La seconde ligne est posée le temps de figer, puis retirée.
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const exiger = createRequire(import.meta.url);
const { Client } = exiger("pg");
const S = process.argv[2];
mkdirSync(S, { recursive: true });

const base = new Client({ connectionString: process.env.DATABASE_URL });
await base.connect();
const { rows } = await base.query("SELECT id, entreprise_id FROM chantiers WHERE nom = 'Rénovation salle de bain'");
const { id: chantier, entreprise_id: entreprise } = rows[0];
const { nav, contexte, page } = await ouvrir({ largeur: 390, hauteur: 844 });
const adresse = `${BASE}/chantiers/${chantier}/devis-complet`;
let seconde = null;
try {
  await page.goto(adresse, { waitUntil: "networkidle" });
  await page.waitForTimeout(3000);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  await page.click('[data-atlas="poser-main-doeuvre"]');
  await page.locator('[data-atlas="feuille-mo"]').waitFor();
  await page.waitForTimeout(1200);
  // Le cas qu'il raconte : une seconde équipe, plus petite que la première.
  // Un homme de moins, joué pour de vrai : le calcul de la feuille le suit.
  await page.click('[data-atlas="mo-hommes-moins"]');
  await page.waitForTimeout(600);
  writeFileSync(`${S}/feuille.json`, JSON.stringify(await corps(page, contexte)));

  // Ce que « Ajouter une autre main d'œuvre » écrirait : une ligne de son
  // équipe de plus, à la fin, comme toute ligne ajoutée.
  const { rows: poses } = await base.query(
    `INSERT INTO lignes_prix (entreprise_id, chantier_id, libelle, quantite, unite, prix_unitaire, montant, main_doeuvre, hommes_main_doeuvre, ordre)
       VALUES ($1, $2, 'Main d’œuvre', 2, 'jour/homme', 280, 560, true, 1, 11) RETURNING id`,
    [entreprise, chantier]
  );
  seconde = poses[0].id;
  await page.goto(adresse, { waitUntil: "networkidle" });
  await page.waitForTimeout(3000);
  writeFileSync(`${S}/ajoutee.json`, JSON.stringify(await corps(page, contexte)));
} finally {
  if (seconde) await base.query("DELETE FROM lignes_prix WHERE id = $1", [seconde]);
  await base.end();
  await nav.close();
}
