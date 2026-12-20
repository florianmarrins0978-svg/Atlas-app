// Fige les vrais écrans de la planche « Les acomptes au fil du chantier »
// (`appli/soignee/acomptes-au-fil-du-chantier.html`). Sa demande du
// 19 décembre 2026 : *« il faut qu'il soit noté en tant que chèque. Et comment
// on peut faire pour l'ajouter avant la facture ? Si c'est un chantier qui dure
// sur 6 mois, il faut pouvoir noter tous les acomptes. Il y en aura peut-être
// 5 ou 6. Il faut les noter au fur et à mesure. »*
//
// Quatre écrans, joués comme lui sur la base d'essai amorcée :
//   · le planning, la feuille d'un chantier en cours (devis accepté) ouverte ;
//   · l'accueil et sa carte « Virement reçu », sur une remise de chèque, puis
//     sa réponse après « Oui » ;
//   · la facture d'un chantier fini, ses acomptes reçus cochés ;
//   · la feuille du moyen, ouverte sur l'acompte d'un devis.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=<rôle propriétaire ou postgres> \
//     node appli/scripts/acomptes-au-fil-du-chantier/figer.mjs <dossier>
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
const NOM = "M. Aubert";

// Le chantier en cours : un devis parti, pas encore de facture.
const enCours = await ligne(`
  SELECT c.id, c.entreprise_id, c.client_id FROM chantiers c
  WHERE c.nom IN ('Reprise de toiture', $1) AND c.deleted_at IS NULL AND c.termine_at IS NULL LIMIT 1`, [NOM]);
// La facture en brouillon d'un devis SANS échéancier : un devis envoyé est
// immuable (trigger `empecher_modification_devis_envoye`), et ses acomptes
// prévus se compteraient sur son total à lui. Les acomptes notés au fil du
// chantier n'ont, eux, aucun rang : ils arrivent tels quels.
const f = await ligne(`
  SELECT f.id, f.chantier_id, c.client_id FROM factures f
  JOIN chantiers c ON c.id = f.chantier_id
  WHERE f.statut = 'brouillon' AND f.entreprise_id = $1 AND f.devis_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM acomptes_devis a WHERE a.devis_id = f.devis_id)
  ORDER BY f.created_at ASC LIMIT 1`, [enCours?.entreprise_id]);
if (!enCours || !f) throw new Error("base d'essai sans chantier « Reprise de toiture » ou sans facture à régler");
const proprietaire = await ligne("SELECT utilisateur_id FROM membres_entreprise WHERE entreprise_id = $1 LIMIT 1", [enCours.entreprise_id]);
await base.query("SELECT set_config('app.entreprise_id', $1, false), set_config('app.utilisateur_id', $2, false)", [
  enCours.entreprise_id,
  proprietaire?.utilisateur_id ?? "",
]);

// Le chantier en cours : posé cette semaine, devis accepté, au nom du client.
await base.query("UPDATE chantiers SET nom = $2, date_planifiee = current_date - 2, duree_demi_journees = 20 WHERE id = $1", [enCours.id, NOM]);
await base.query("UPDATE clients SET nom = $2 WHERE id = $1", [enCours.client_id, NOM]);
await base.query("UPDATE envois_devis SET reponse = 'acceptee', date_retenue = current_date - 2 WHERE chantier_id = $1", [enCours.id]);

// La facture : un chantier de six mois, 36 000 € TTC, et les acomptes notés
// au fil des mois. Les montants sont ceux de la planche.
await base.query("UPDATE chantiers SET nom = $2 WHERE id = $1", [f.chantier_id, NOM]);
await base.query("UPDATE clients SET nom = $2 WHERE id = $1", [f.client_id, NOM]);
await base.query("UPDATE factures SET client_nom = $2, total_ht = 30000, total_tva = 6000, total_ttc = 36000 WHERE id = $1", [f.id, NOM]);
await base.query(
  `UPDATE lignes_facture SET libelle = 'Reprise complète de la toiture', quantite = 1, prix_unitaire = 30000, montant = 30000
   WHERE id = (SELECT id FROM lignes_facture WHERE facture_id = $1 ORDER BY ordre LIMIT 1)`,
  [f.id]
);
await base.query("DELETE FROM lignes_facture WHERE facture_id = $1 AND id <> (SELECT id FROM lignes_facture WHERE facture_id = $1 ORDER BY ordre LIMIT 1)", [f.id]);
await base.query("DELETE FROM paiements_facture WHERE facture_id = $1", [f.id]);
const ACOMPTES = [
  ["2026-07-14", "10800.00", "cheque"],
  ["2026-09-02", "5000.00", "virement"],
  ["2026-10-01", "5000.00", "cheque"],
  ["2026-11-03", "5000.00", "virement"],
  ["2026-12-19", "5000.00", "cheque"],
];
for (const [jour, montant, moyen] of ACOMPTES) {
  await base.query(
    `INSERT INTO paiements_facture (entreprise_id, facture_id, date_paiement, montant, moyen, origine)
     VALUES ($1, $2, $3, $4, $5, 'saisi')`,
    [enCours.entreprise_id, f.id, jour, montant, moyen]
  );
}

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
  // 1. Le planning, la feuille du chantier en cours ouverte.
  await aller(`/planning?chantier=${enCours.id}`, '[data-atlas="feuille-chantier-nom"]');
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  await figer("planning");

  // 2. La facture du chantier fini : les cinq acomptes reçus, cochés.
  await aller(`/chantiers/${f.chantier_id}/facture`, '[data-atlas="net-a-payer"]');
  await page.locator('[data-atlas="reglements-recus"]').first().scrollIntoViewIfNeeded();
  await figer("facture");

  // 3. La feuille du moyen, telle que l'appli la monte sur l'acompte d'un
  // devis : la planche y ajoute le montant, et rien d'autre.
  const aCocher = await ligne(`
    SELECT f.chantier_id FROM factures f
    WHERE f.statut = 'brouillon' AND f.entreprise_id = $1
      AND EXISTS (SELECT 1 FROM acomptes_devis a WHERE a.devis_id = f.devis_id
        AND NOT EXISTS (SELECT 1 FROM paiements_facture p WHERE p.facture_id = f.id AND p.acompte_rang = a.rang))
    ORDER BY f.created_at ASC LIMIT 1`, [enCours.entreprise_id]);
  if (!aCocher) throw new Error("base d'essai sans acompte de devis à cocher");
  await aller(`/chantiers/${aCocher.chantier_id}/facture`, '[data-atlas="rond-acompte"]');
  await page.locator('[data-atlas="acompte-a-cocher"] [data-atlas="rond-acompte"]').first().click();
  await page.locator('[data-atlas="feuille-du-moyen"]').waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);
  await figer("feuille-du-moyen");

  // 4. L'accueil et sa carte. Elle ne questionne qu'une ligne qu'une facture
  // explique au centime : la vraie carte se fige sur une facture partie, et la
  // planche y écrit la remise de chèque de 5 000 €.
  // Rejouable : la remise d'un passage précédent, et le règlement que son
  // « Oui » avait noté, s'en vont avant d'être reposés.
  const ancienne = await ligne("SELECT id, paiement_id FROM virements_recus WHERE cle = 'planche-acomptes-remise'");
  if (ancienne) {
    await base.query("DELETE FROM virements_recus WHERE id = $1", [ancienne.id]);
    if (ancienne.paiement_id) await base.query("DELETE FROM paiements_facture WHERE id = $1", [ancienne.paiement_id]);
  }
  const partie = await ligne(`
    SELECT f.total_ttc FROM factures f
    WHERE f.statut = 'emise' AND f.entreprise_id = $1
      AND NOT EXISTS (SELECT 1 FROM paiements_facture p WHERE p.facture_id = f.id)
    ORDER BY f.created_at DESC LIMIT 1`, [enCours.entreprise_id]);
  if (!partie) throw new Error("base d'essai sans facture partie à régler");
  await base.query(
    `INSERT INTO virements_recus (entreprise_id, cle, jour, montant, payeur, libelle)
     VALUES ($1, 'planche-acomptes-remise', current_date, $2, NULL, 'REMISE CHEQUE 7654321')
     ON CONFLICT DO NOTHING`,
    [enCours.entreprise_id, partie.total_ttc]
  );
  await aller("/", '[data-atlas="compteur"]');
  if (!(await page.locator('[data-atlas="carte-virement"]').count())) {
    await page.getByRole("button", { name: /autres .* à regarder/ }).first().click();
  }
  await page.locator('[data-atlas="carte-virement"]').first().waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  await figer("accueil");
  await page.locator('[data-atlas="carte-virement"]').getByRole("button", { name: "Oui", exact: true }).click();
  await page.locator('[data-atlas="carte-virement"]').getByText("Annuler").waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);
  await figer("accueil-oui");
} finally {
  await nav.close();
  await base.end();
}
