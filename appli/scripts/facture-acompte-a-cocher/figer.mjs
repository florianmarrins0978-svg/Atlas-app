// Fige les vrais écrans de la planche « L'acompte se coche quand il est reçu »
// (`appli/soignee/facture-acompte-a-cocher.html`). Sa demande du 17 décembre
// 2026, sa capture de la facture à l'appui : *« il faudrait que l'acompte soit
// décoché par défaut ! mais facilement recochable, si il a été payé ou si un
// virement a été reçu que l'appli capte que c'est sur ce devis une fois que
// l'utilisateur l'a accepté il se remet automatiquement »*.
//
// Quatre écrans, joués comme lui sur une base d'essai amorcée :
//   · la facture d'un devis à acompte, avec un règlement reçu (la ligne cochée)
//     puis sans (la ligne attendue) ;
//   · le choix du moyen de « Facture acquittée », sur une facture partie ;
//   · la carte « Virement reçu » de l'accueil, puis sa réponse après « Oui ».
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=<rôle propriétaire ou postgres> \
//     node appli/scripts/facture-acompte-a-cocher/figer.mjs <dossier>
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

// La facture en brouillon d'un devis qui porte un acompte, et son règlement.
const f = await ligne(`
  SELECT f.id, f.chantier_id, f.entreprise_id, d.numero_commercial AS devis, c.id AS client
  FROM factures f JOIN devis d ON d.id = f.devis_id
  JOIN acomptes_devis a ON a.devis_id = d.id
  JOIN chantiers ch ON ch.id = f.chantier_id JOIN clients c ON c.id = ch.client_id
  WHERE f.statut = 'brouillon' ORDER BY f.created_at DESC LIMIT 1`);
// Une facture partie, pour le choix du moyen et la carte du virement.
const partie = await ligne(`
  SELECT f.id, f.chantier_id, f.total_ttc FROM factures f
  WHERE f.statut = 'emise' AND f.entreprise_id = $1
    AND NOT EXISTS (SELECT 1 FROM paiements_facture p WHERE p.facture_id = f.id)
  ORDER BY f.created_at DESC LIMIT 1`, [f.entreprise_id]);
if (!f || !partie) throw new Error("base d'essai sans facture à acompte ou sans facture partie à régler");
// Le journal des paiements écrit sous la RLS de l'entreprise : sans son
// contexte, la moindre retouche d'un règlement est refusée.
const proprietaire = await ligne("SELECT utilisateur_id FROM membres_entreprise WHERE entreprise_id = $1 LIMIT 1", [f.entreprise_id]);
await base.query("SELECT set_config('app.entreprise_id', $1, false), set_config('app.utilisateur_id', $2, false)", [
  f.entreprise_id,
  proprietaire?.utilisateur_id ?? "",
]);

// Le nom d'essai porte un horodatage ; la planche montre un nom de client.
await base.query("UPDATE clients SET nom = 'Mme Grospiron' WHERE id = $1", [f.client]);
await base.query("UPDATE chantiers SET nom = 'Mme Grospiron' WHERE id = $1 AND nom LIKE 'Mme Grospiron %'", [f.chantier_id]);
await base.query("UPDATE factures SET client_nom = 'Mme Grospiron' WHERE id = $1", [f.id]);
// Le règlement reçu se nomme par son rang, comme dans l'appli : « Acompte 30 % ».
await base.query("UPDATE paiements_facture SET libelle = NULL, moyen = 'virement' WHERE facture_id = $1", [f.id]);
const deja = await ligne("SELECT count(*)::int AS n FROM paiements_facture WHERE facture_id = $1", [f.id]);
if (deja.n === 0) {
  await base.query(
    `INSERT INTO paiements_facture (entreprise_id, facture_id, date_paiement, montant, moyen, origine)
     SELECT f.entreprise_id, f.id, current_date, round(d.total_ttc * a.taux_cumule / 100, 2), 'virement', 'saisi'
     FROM factures f JOIN devis d ON d.id = f.devis_id JOIN acomptes_devis a ON a.devis_id = d.id AND a.rang = 1
     WHERE f.id = $1`,
    [f.id]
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
  // 1. La facture, son acompte reçu : la ligne telle qu'elle s'écrit cochée.
  await aller(`/chantiers/${f.chantier_id}/facture`, '[data-atlas="reglement-recu"]');
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  await figer("facture-avec");

  // 2. La même, sans règlement : ce qu'il voit en arrivant.
  await base.query("DELETE FROM paiements_facture WHERE facture_id = $1", [f.id]);
  await aller(`/chantiers/${f.chantier_id}/facture`, '[data-atlas="net-a-payer"]');
  await figer("facture-sans");

  // 3. Le choix du moyen, sur une facture partie : « Facture acquittée » le demande.
  await aller(`/chantiers/${partie.chantier_id}/facture`, '[data-atlas="facture-acquittee"]');
  await page.locator('[data-atlas="facture-acquittee"]').click();
  await page.locator('[data-atlas="moyen-du-solde"]').waitFor({ timeout: 30000 });
  await figer("moyen");

  // 4. L'accueil et sa carte « Virement reçu », au montant de la facture partie.
  await base.query(
    `INSERT INTO virements_recus (entreprise_id, cle, jour, montant, payeur, libelle)
     VALUES ($1, 'planche-acompte-' || $2::text, current_date, $3, 'MME GROSPIRON', 'VIR SEPA MME GROSPIRON')
     ON CONFLICT DO NOTHING`,
    [f.entreprise_id, partie.id, partie.total_ttc]
  );
  // La carte du virement passe devant les autres quand elle est la plus
  // récente ; sinon elle est rangée sous « N autres … à regarder ».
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

  writeFileSync(`${S}/donnees.json`, JSON.stringify({ devis: f.devis }));
} finally {
  await nav.close();
  await base.end();
}
