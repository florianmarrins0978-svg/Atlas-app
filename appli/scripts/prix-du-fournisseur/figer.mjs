// Fige le VRAI écran de la planche « Les prix d'un fournisseur »
// (`appli/soignee/prix-du-fournisseur.html`) : la fiche d'un fournisseur sur
// sa partie « Prix ». La feuille du pourcentage, qu'il donne pour modèle
// (« comme pour le devis »), est celle de `FeuilleDuTaux.tsx`, reposée par
// `composer.mjs` avec ses classes : la démonstration n'a aucun devis en
// brouillon où l'ouvrir sans en créer un. Ses demandes du 26 décembre 2026 : scanner les
// étiquettes en pépinière, « Importer un fichier » (photo, photothèque, PDF) à
// l'endroit où l'on ajoute un prix, changer un prix en touchant sa ligne, en
// retirer plusieurs, et augmenter tous les prix de 5, 10, 15 % ou d'un
// pourcentage tapé, « comme pour le devis ». Et sa capture : deux photos
// déposées sous « Devis », sans geste pour les enlever, et « Cause n'a pas pu
// en lire les prix » : l'onglet « Devis » se fige après deux vrais dépôts.
//
// Usage, sur la base de démonstration :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… node appli/scripts/prix-du-fournisseur/figer.mjs <dossier> <étiquette.jpg> <autre-photo.jpg>
// Le fournisseur d'essai est effacé à la fin : la base reste telle qu'elle était.
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const exiger = createRequire(import.meta.url);
const { Client } = exiger("pg");
const [S, ETIQUETTE, AUTRE] = process.argv.slice(2);
if (!AUTRE) throw new Error("Usage : node appli/scripts/prix-du-fournisseur/figer.mjs <dossier> <étiquette.jpg> <autre-photo.jpg>");
mkdirSync(S, { recursive: true });

const NOM = "Pépinière du Val";
const PRIX = [
  ["Photinia x fraseri 'Red Robin' C10L 060/080", "pièce", "14.00"],
  ["Elaeagnus ebbingei C5L 040/060", "pièce", "8.90"],
  ["Terreau plantation 70 L", "sac", "9.40"],
  ["Paillage écorce de pin 10/25", "m³", "62.00"],
  ["Laurier du Portugal C15L 100/125", "pièce", "32.50"],
];

const base = new Client({ connectionString: process.env.DATABASE_URL });
await base.connect();
const { rows: ent } = await base.query("SELECT id FROM entreprises WHERE nom = 'Atelier Démo'");
if (!ent[0]) throw new Error("L'entreprise « Atelier Démo » manque : la base de démonstration n'est pas amorcée.");
const E = ent[0].id;
const effacer = async () => {
  const { rows } = await base.query("SELECT id FROM societes_achat WHERE nom = $1", [NOM]);
  const ids = rows.map((r) => r.id);
  if (!ids.length) return;
  await base.query("DELETE FROM prix_achat WHERE societe_id = ANY($1::uuid[])", [ids]);
  await base.query("DELETE FROM devis_recus WHERE societe_id = ANY($1::uuid[])", [ids]);
  await base.query("DELETE FROM societes_achat WHERE id = ANY($1::uuid[])", [ids]);
};
await effacer();
const { rows: s } = await base.query(
  "INSERT INTO societes_achat (entreprise_id, rubrique, nom, telephone) VALUES ($1, 'fournisseur', $2, '01 23 45 67 89') RETURNING id",
  [E, NOM]
);
const SOCIETE = s[0].id;
for (const [nom, unite, prix] of PRIX) {
  await base.query(
    "INSERT INTO prix_achat (entreprise_id, societe_id, nom, unite, prix_ht, source, releve_le) VALUES ($1, $2, $3, $4, $5, 'Lu sur le devis « Plantations Moreau » du 14/11/2026', '2026-11-14')",
    [E, SOCIETE, nom, unite, prix]
  );
}

const { nav, contexte, page } = await ouvrir();
const garder = async (nom) => {
  writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/${nom}.png`, fullPage: true });
};
try {
  // ── La fiche, partie « Prix » ─────────────────────────────────────────────
  await page.goto(`${BASE}/reglages/fournisseurs?fiche=${SOCIETE}&partie=prix`, { waitUntil: "networkidle", timeout: 180000 });
  await page.locator('[data-atlas="fiche-societe"]').waitFor({ timeout: 120000 });
  await page.locator('[data-atlas="prix-achat"]').first().waitFor();
  await page.waitForTimeout(1500);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  await garder("1-prix");

  // ── L'onglet « Devis », après deux photos déposées sur la fiche ────────────
  await page.goto(`${BASE}/reglages/fournisseurs?fiche=${SOCIETE}&partie=devis`, { waitUntil: "networkidle", timeout: 180000 });
  for (const photo of [AUTRE, ETIQUETTE]) {
    await page.locator('[data-atlas="nom-devis"]').waitFor({ timeout: 120000 });
    const [choix] = await Promise.all([page.waitForEvent("filechooser"), page.locator('[data-atlas="fichier-devis"]').click()]);
    await choix.setFiles(photo);
    await page.locator('[data-atlas="garde-sans-prix"]').waitFor({ timeout: 120000 });
  }
  await page.locator('[data-atlas="devis-recu"]').nth(1).waitFor();
  await page.waitForTimeout(1500);
  await garder("2-devis");
} finally {
  await effacer();
  await base.end();
  await nav.close();
}
