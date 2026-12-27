// Pose dans le compte de démonstration les cas des planches
// `appli/soignee/ce-que-vous-facturez.html` et `appli/soignee/les-mots-du-devis.html` :
// Jardins Tardifs, une entreprise avec son SIRET, sa facture en brouillon et
// son devis (rappel des pénalités allumé) ; Paysages Lemoine, une entreprise
// sans SIRET ni adresse, sa facture en brouillon. Les noms et les montants sont
// inventés. Usage, sur une base de démonstration fraîche (`npm run db:seed`) :
//   npx tsx appli/scripts/ce-que-vous-facturez/poser-le-cas.mjs
// Il écrit les adresses des écrans à figer, pour `figer.mjs`.
import { pool } from "../../../src/server/db/client";
import * as chantiersRepo from "../../../src/server/repositories/chantiers";
import * as clientsRepo from "../../../src/server/repositories/clients";
import * as prixRepo from "../../../src/server/repositories/lignes-prix";
import { getOuCreerDevisBrouillon } from "../../../src/server/repositories/devis";
import { creerFactureSansDevis, ajouterLigneDeFacture, majLigneDeFacture } from "../../../src/server/repositories/factures";

const { rows } = await pool.query(
  `SELECT e.id AS entreprise, u.id AS utilisateur FROM entreprises e JOIN users u ON u.email = 'demo@atlas.local' WHERE e.nom = 'Atelier Démo'`
);
if (!rows[0]) throw new Error("Le compte de démonstration manque : npm run db:seed d'abord.");
const ctx = { utilisateurId: rows[0].utilisateur, entrepriseId: rows[0].entreprise };

async function factureDe(clientId, chantier, libelle, prix) {
  const ch = await chantiersRepo.creerChantier(ctx, { nom: chantier, clientId });
  const f = await creerFactureSansDevis(ctx, ch.id);
  const l = await ajouterLigneDeFacture(ctx, f.id);
  if (l.ok) await majLigneDeFacture(ctx, f.id, l.ligne.id, { libelle, prixUnitaire: prix });
  return ch.id;
}

const tardifs = await clientsRepo.creerClient(ctx, { nom: "Jardins Tardifs", adresse: "3 rue du Port, 44000 Nantes" });
const chantierTardifs = await factureDe(tardifs.id, "Haies des Jardins Tardifs", "Taille de haies", "300");
await clientsRepo.mettreAJourClient(ctx, tardifs.id, { civilite: "entreprise", siret: "552 100 554 00025" });
const lemoine = await clientsRepo.creerClient(ctx, { nom: "Paysages Lemoine", civilite: "entreprise" });
const chantierLemoine = await factureDe(lemoine.id, "Massifs Lemoine", "Plantation de vivaces", "480");

await prixRepo.ajouterLignePrix(ctx, chantierTardifs, "Taille de haies", "300");
const d = await getOuCreerDevisBrouillon(ctx, chantierTardifs);
await pool.query(`UPDATE entreprises SET rappeler_penalites_devis = true WHERE id = $1`, [rows[0].entreprise]);
await pool.query(`UPDATE devis SET rappeler_penalites = true WHERE id = $1`, [d.id]);

console.log(JSON.stringify({ chantierTardifs, chantierLemoine }));
await pool.end();
