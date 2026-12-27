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
import { mettreAJourEntreprise } from "../../../src/server/repositories/entreprises";
import { creerFactureSansDevis, ajouterLigneDeFacture, majLigneDeFacture } from "../../../src/server/repositories/factures";
import { leCompteDeDemo } from "../../../scripts/_compte-de-demo";

const ctx = await leCompteDeDemo();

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
// Le rappel des pénalités se règle sur l'entreprise, par l'appli, et le devis
// le fige à sa création : réglé après les deux factures, il ne les change pas.
await mettreAJourEntreprise(ctx, { conditions: { rappelerPenalites: true } });
await getOuCreerDevisBrouillon(ctx, chantierTardifs);

console.log(JSON.stringify({ chantierTardifs, chantierLemoine }));
await pool.end();
