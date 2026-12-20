// Fige les vrais écrans de la planche « Les acomptes : Terminés et le
// quatrième » (`appli/soignee/acomptes-termines-et-quatrieme.html`). Ses
// réponses du 20 décembre 2026 : *« 3 oui dessine »* (où vit « Les acomptes »
// d'un chantier déjà rangé dans Terminés) et *« Le 4eme accompte pq il est pas
// fait ? »* (le devis s'arrête à trois acomptes, faute d'un mot pour le
// quatrième).
//
// Joués comme lui, sur la base d'essai fraîchement amorcée (`npm run db:seed` :
// « Créer la facture » est joué, un second passage ne la retrouverait pas), avec le code des acomptes notés
// (branche `lot/acomptes-notes`) :
//   · Terminés, un chantier passé et pas encore facturé ;
//   · sa facture avant « Créer la facture » ;
//   · la feuille du chantier au planning, « Les acomptes » déplié, et la
//     feuille du moyen de « Noter un acompte » : la pièce que la planche pose
//     sur la facture ;
//   · la facture née, ses acomptes notés cochés ;
//   · un devis à deux acomptes et la feuille « Un acompte » ouverte sur le
//     troisième, puis le même devis à trois, où l'ajout ne s'offre plus.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=<rôle propriétaire ou postgres> \
//     node appli/scripts/acomptes-termines-et-quatrieme/figer.mjs <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { feuilles, corps, ouvrir, BASE } from "../../../scripts/planche-figee/figer.mjs";

const exiger = createRequire(import.meta.url);
const { Client } = exiger("pg");
const S = process.argv[2];
mkdirSync(S, { recursive: true });

const base = new Client({ connectionString: process.env.DATABASE_URL });
await base.connect();
const ligne = async (sql, p = []) => (await base.query(sql, p)).rows[0];

const demo = await ligne(`
  SELECT m.entreprise_id, m.utilisateur_id FROM membres_entreprise m
  JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`);
if (!demo) throw new Error("base d'essai sans le compte de démonstration");
await base.query("SELECT set_config('app.entreprise_id', $1, false), set_config('app.utilisateur_id', $2, false)", [
  demo.entreprise_id,
  demo.utilisateur_id,
]);

// Le chantier passé, pas encore facturé : un devis accepté, aucune facture.
// Ses noms restent ceux de l'amorce : la facture reprend le client du devis
// envoyé, un nom changé ici ne la suivrait pas.
const passe = await ligne(`
  SELECT c.id FROM chantiers c
  WHERE c.entreprise_id = $1 AND c.deleted_at IS NULL AND c.client_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM factures f WHERE f.chantier_id = c.id)
    AND EXISTS (SELECT 1 FROM devis d WHERE d.chantier_id = c.id)
  ORDER BY c.created_at ASC LIMIT 1`, [demo.entreprise_id]);
if (!passe) throw new Error("base d'essai sans chantier à facturer");
await base.query("UPDATE chantiers SET date_planifiee = current_date - 6, duree_demi_journees = 4, termine_at = NULL WHERE id = $1", [passe.id]);
await base.query("UPDATE envois_devis SET reponse = 'acceptee', date_retenue = current_date - 6 WHERE chantier_id = $1", [passe.id]);
await base.query("DELETE FROM paiements_facture WHERE chantier_id = $1 AND facture_id IS NULL", [passe.id]);
// Deux acomptes sous le total du devis amorcé (1 990,80 € TTC).
for (const [jour, montant, moyen] of [
  ["2026-11-04", "600.00", "cheque"],
  ["2026-12-02", "400.00", "virement"],
]) {
  await base.query(
    `INSERT INTO paiements_facture (entreprise_id, chantier_id, facture_id, date_paiement, montant, moyen, origine)
     VALUES ($1, $2, NULL, $3, $4, $5, 'saisi')`,
    [demo.entreprise_id, passe.id, jour, montant, moyen]
  );
}

// Le devis du quatrième acompte : un devis qui n'est pas parti (un devis
// envoyé est immuable, `empecher_modification_devis_envoye`), deux acomptes
// d'abord, pour que la feuille s'ouvre sur le troisième. La base amorcée n'en
// a pas : un autre chantier reçoit les lignes du chantier passé, et l'écran du
// devis crée le brouillon en s'ouvrant (`getOuCreerDevisBrouillon`), comme
// chez lui.
const chercherDevisLibre = () =>
  ligne(`
  SELECT d.id, d.chantier_id FROM devis d
  WHERE d.entreprise_id = $1 AND d.statut = 'brouillon' AND d.chantier_id <> $2
    AND NOT EXISTS (SELECT 1 FROM envois_devis e WHERE e.devis_id = d.id)
  ORDER BY d.created_at ASC LIMIT 1`, [demo.entreprise_id, passe.id]);
const COLONNES_LIGNE = `entreprise_id, libelle, montant, ordre, quantite, prix_unitaire, unite, a_chiffrer, taux_tva,
  prix_ancien, prix_grille, main_doeuvre, part_main_doeuvre, jours_main_doeuvre, part_ancienne, part_grille,
  hommes_main_doeuvre, achat_retenu, mise_en_forme, lignes_du_forfait`;
let chantierDuDevis = (await chercherDevisLibre())?.chantier_id;
if (!chantierDuDevis) {
  const autre = await ligne(`
    SELECT c.id FROM chantiers c
    WHERE c.entreprise_id = $1 AND c.deleted_at IS NULL AND c.client_id IS NOT NULL AND c.id <> $2
      AND NOT EXISTS (SELECT 1 FROM devis d WHERE d.chantier_id = c.id)
    ORDER BY c.created_at ASC LIMIT 1`, [demo.entreprise_id, passe.id]);
  if (!autre) throw new Error("base d'essai sans chantier pour le devis en préparation");
  await base.query(
    `INSERT INTO lignes_prix (chantier_id, ${COLONNES_LIGNE})
     SELECT $1, ${COLONNES_LIGNE} FROM lignes_prix WHERE chantier_id = $2`,
    [autre.id, passe.id]
  );
  chantierDuDevis = autre.id;
}
// Les lignes de prix amorcées ne portent que leur montant (`seed.ts`) : leur
// prix unitaire est à zéro, et l'écran du devis, qui le multiplie par la
// quantité (`listerLignesPrix`), tombait à 0 €.
await base.query(
  "UPDATE lignes_prix SET prix_unitaire = montant / quantite WHERE chantier_id = $1 AND prix_unitaire = 0 AND quantite > 0",
  [chantierDuDevis]
);
let devisLibre = null;
const poserAcomptes = async (taux) => {
  await base.query("DELETE FROM acomptes_devis WHERE devis_id = $1", [devisLibre.id]);
  for (const [i, t] of taux.entries()) {
    await base.query("INSERT INTO acomptes_devis (entreprise_id, devis_id, rang, taux_cumule) VALUES ($1, $2, $3, $4)", [
      demo.entreprise_id,
      devisLibre.id,
      i + 1,
      t,
    ]);
  }
};

const { nav, contexte, page } = await ouvrir();
const figer = async (nom) => {
  writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
  console.log("figé :", nom);
};
const aller = async (chemin, attendre) => {
  await page.goto(`${BASE}${chemin}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.locator(attendre).first().waitFor({ timeout: 120000 });
  await page.waitForTimeout(1500);
};

try {
  // 0. Le devis en préparation naît de son écran, puis reçoit deux acomptes.
  await aller(`/chantiers/${chantierDuDevis}/devis-complet`, '[data-atlas="ajouter-acompte"]');
  devisLibre = await chercherDevisLibre();
  if (!devisLibre) throw new Error("l'écran du devis n'a pas créé le brouillon");
  await poserAcomptes(["30", "50"]);

  // 1. Terminés : le chantier passé, sa ligne « à facturer ».
  await aller("/termines", '[data-atlas="liste-termines"]');
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  await page.locator(`#chantier-${passe.id}`).waitFor({ timeout: 30000 });
  await figer("termines");
  writeFileSync(`${S}/ids.json`, JSON.stringify({ chantier: passe.id, devis: devisLibre.id }));

  // 2. Le planning : « Les acomptes » déplié, puis la feuille de « Noter un
  // acompte ». La planche en prend la pièce, telle que l'appli la peint.
  await aller(`/planning?chantier=${passe.id}`, '[data-atlas="porte-acomptes"]');
  await page.locator('[data-atlas="porte-acomptes"]').click();
  await page.locator('[data-atlas="acompte-note"]').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);
  await figer("planning-acomptes");
  await page.locator('[data-atlas="noter-un-acompte"]').click();
  await page.locator('[data-atlas="feuille-du-moyen"]').waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);
  await figer("planning-noter");

  // 3. Sa facture, avant « Créer la facture ».
  await aller(`/chantiers/${passe.id}/facture`, 'button:has-text("Créer la facture")');
  await figer("facture-a-creer");

  // 4. « Créer la facture » : la facture née, les acomptes notés cochés.
  await page.getByRole("button", { name: "Créer la facture" }).first().click();
  await page.locator('[data-atlas="net-a-payer"]').first().waitFor({ timeout: 120000 });
  await page.waitForTimeout(1500);
  await page.locator('[data-atlas="reglements-recus"]').first().scrollIntoViewIfNeeded();
  await figer("facture-nee");

  // 5. Le devis à deux acomptes, la feuille « Un acompte » ouverte sur le
  // troisième ; puis le même à trois, l'ajout ne s'offre plus.
  await aller(`/chantiers/${devisLibre.chantier_id}/devis-complet`, '[data-atlas="ajouter-acompte"]');
  await page.locator('[data-atlas="ajouter-acompte"]').click();
  await page.waitForTimeout(900);
  await figer("devis-feuille-acompte");
  await poserAcomptes(["30", "50", "75"]);
  await aller(`/chantiers/${devisLibre.chantier_id}/devis-complet`, '[data-atlas="taux-acompte"]');
  await page.locator('[data-atlas="conditions-imprimees"]').scrollIntoViewIfNeeded();
  await figer("devis-trois");
} finally {
  await nav.close();
  await base.end();
}
