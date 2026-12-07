// Fige le VRAI écran du devis pour la planche « Glisser une ligne du devis »
// (sa demande du 7 décembre 2026 : *« si on reste appuyé sur les lignes du
// devis, qu'on puisse les déplacer […] s'il y a 3 lignes dans la case TVA 20,
// je reste appuyé sur la ligne du milieu et hop, je peux la slider en bas ou
// en haut »*).
//
// Un devis de paysage posé sur la base de démonstration (trois lignes à 20 %,
// une à 10 %, inventées), l'écran au repos, puis l'appui long d'aujourd'hui
// joué pour de vrai sur la ligne du milieu : sa feuille « Déplacer cette
// ligne » est figée telle que l'appli la peint. Usage, le serveur tournant sur
// la base de démo, avec un rôle qui traverse la RLS pour poser les lignes :
//   ATLAS_ADRESSE=http://localhost:3001 DATABASE_URL=postgresql://postgres@localhost:5432/atlas_test \
//     node appli/scripts/devis-glisser-une-ligne/figer.mjs <dossier>
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const [S] = process.argv.slice(2);
mkdirSync(S, { recursive: true });
const sql = (q) => execFileSync("psql", [process.env.DATABASE_URL, "-tAqc", q]).toString().trim();

const chantier = sql("SELECT id FROM chantiers WHERE nom = 'Pose de clôture' AND deleted_at IS NULL LIMIT 1");
if (!chantier) throw new Error("Le chantier « Pose de clôture » de la démonstration est absent : la base n'est pas amorcée.");
const LIGNES = [
  ["Taille de la haie de charmille", "40", "ml", "12.50", null],
  ["Débroussaillage du talus", "1", "forfait", "380.00", null],
  ["Évacuation des déchets verts", "1", "forfait", "180.00", null],
  ["Charmilles en motte, 125/150", "12", "u", "32.50", "10.00"],
];
sql(`DELETE FROM lignes_prix WHERE chantier_id = '${chantier}'`);
LIGNES.forEach(([libelle, q, u, pu, tva], ordre) => {
  const montant = (Number(q) * Number(pu)).toFixed(2);
  sql(
    `INSERT INTO lignes_prix (entreprise_id, chantier_id, libelle, montant, quantite, prix_unitaire, unite, taux_tva, ordre)
     SELECT entreprise_id, id, '${libelle.replace(/'/g, "''")}', '${montant}', '${q}', '${pu}', '${u}', ${tva ? `'${tva}'` : "NULL"}, ${ordre}
     FROM chantiers WHERE id = '${chantier}'`
  );
});

const { nav, contexte, page } = await ouvrir();
const ecrire = async (nom) => {
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForTimeout(700);
  writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/${nom}.png`, fullPage: true });
};

await page.goto(`${BASE}/chantiers/${chantier}/devis-complet`);
await page.locator('textarea[aria-label="Description 2"]').waitFor({ timeout: 120000 });
await page.waitForTimeout(2500);
writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
await ecrire("repos");

// L'appui long d'aujourd'hui, sur la ligne du milieu, hors de ses cases : là
// où l'appli l'écoute (`useAppuiLong`, les champs sont au téléphone).
const etiquette = page.locator('.atlas-ligne').nth(1).getByText("Qté", { exact: false }).first();
await etiquette.scrollIntoViewIfNeeded();
const boite = await etiquette.boundingBox();
await page.mouse.move(boite.x + 4, boite.y + boite.height / 2);
await page.mouse.down();
await page.waitForTimeout(800);
await page.mouse.up();
await page.getByText("Déplacer cette ligne").waitFor();
await page.waitForTimeout(600);
await ecrire("feuille");
await nav.close();
console.log("figé :", S);
