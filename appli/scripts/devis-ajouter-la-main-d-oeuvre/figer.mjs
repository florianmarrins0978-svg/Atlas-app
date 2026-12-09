// Fige le vrai devis sans main d'œuvre, sa feuille « Main d'œuvre », et le
// devis une fois la ligne ajoutée par le vrai geste, pour la planche
// `appli/soignee/devis-ajouter-la-main-d-oeuvre.html`. Sa demande du
// 9 décembre 2026 : *« je dicte sans parler de jours, il n'y a pas de main
// d'œuvre ; dans mon devis, je clique sur Main d'œuvre, je remplis, je
// clique sur ajouter et ça l'ajoute »*.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… node appli/scripts/devis-ajouter-la-main-d-oeuvre/figer.mjs <dossier>
// La ligne de main d'œuvre du devis de démonstration est mise de côté le
// temps de figer, puis remise ; celle que le geste ajoute est retirée.
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const exiger = createRequire(import.meta.url);
const { Client } = exiger("pg");
const S = process.argv[2];
mkdirSync(S, { recursive: true });

const base = new Client({ connectionString: process.env.DATABASE_URL });
await base.connect();
const { rows } = await base.query("SELECT id FROM chantiers WHERE nom = 'Rénovation salle de bain'");
const chantier = rows[0].id;
const { rows: miseDeCote } = await base.query(
  "DELETE FROM lignes_prix WHERE chantier_id = $1 AND main_doeuvre RETURNING *",
  [chantier]
);
const { nav, contexte, page } = await ouvrir({ largeur: 390, hauteur: 844 });
const adresse = `${BASE}/chantiers/${chantier}/devis-complet`;
try {
  await page.goto(adresse, { waitUntil: "networkidle" });
  await page.waitForTimeout(3000);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  writeFileSync(`${S}/devis.json`, JSON.stringify(await corps(page, contexte)));
  await page.click('[data-atlas="poser-main-doeuvre"]');
  await page.locator('[data-atlas="feuille-mo"]').waitFor();
  await page.waitForTimeout(1200);
  writeFileSync(`${S}/feuille.json`, JSON.stringify(await corps(page, contexte)));
  await page.click('[data-atlas="mo-valider"]');
  await page.locator('[data-atlas="feuille-mo"]').waitFor({ state: "detached" });
  await page.waitForTimeout(2500);
  await page.goto(adresse, { waitUntil: "networkidle" });
  await page.waitForTimeout(3000);
  writeFileSync(`${S}/apres.json`, JSON.stringify(await corps(page, contexte)));
} finally {
  // La ligne que le geste a ajoutée part ; celle du jeu de démonstration revient.
  await base.query("DELETE FROM lignes_prix WHERE chantier_id = $1 AND main_doeuvre", [chantier]);
  for (const l of miseDeCote) {
    const cols = Object.keys(l);
    await base.query(
      `INSERT INTO lignes_prix (${cols.map((c) => `"${c}"`).join(",")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(",")})`,
      cols.map((c) => l[c])
    );
  }
}

// Le second cas, sa réponse du même jour : *« quand c'est sur une ligne main
// d'œuvre, pourquoi il y a marqué changer ? C'est ajouter. »* Le devis porte
// déjà sa ligne ; la feuille rouverte AJOUTE une seconde ligne. Celle-ci est
// posée juste après la sienne le temps de figer, puis retirée.
let seconde = null;
try {
  await page.goto(adresse, { waitUntil: "networkidle" });
  await page.waitForTimeout(3000);
  writeFileSync(`${S}/devis2.json`, JSON.stringify(await corps(page, contexte)));
  await page.click('[data-atlas="poser-main-doeuvre"]');
  await page.locator('[data-atlas="feuille-mo"]').waitFor();
  await page.waitForTimeout(1200);
  writeFileSync(`${S}/feuille2.json`, JSON.stringify(await corps(page, contexte)));
  const { rows: poses } = await base.query(
    `INSERT INTO lignes_prix (entreprise_id, chantier_id, libelle, quantite, unite, prix_unitaire, montant, main_doeuvre, hommes_main_doeuvre, ordre)
       SELECT entreprise_id, chantier_id, libelle, quantite, unite, prix_unitaire, montant, true, hommes_main_doeuvre, ordre
         FROM lignes_prix WHERE chantier_id = $1 AND main_doeuvre RETURNING id`,
    [chantier]
  );
  seconde = poses[0].id;
  await page.goto(adresse, { waitUntil: "networkidle" });
  await page.waitForTimeout(3000);
  writeFileSync(`${S}/apres2.json`, JSON.stringify(await corps(page, contexte)));
} finally {
  if (seconde) await base.query("DELETE FROM lignes_prix WHERE id = $1", [seconde]);
  await base.end();
  await nav.close();
}
