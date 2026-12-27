// Pose dans le compte de démonstration le cas de sa capture du 26 décembre 2026
// (la page « TVA collectée » de décembre) : trois factures, dont deux à deux
// taux, réglées en sept fois. Les noms et les montants sont inventés ; la forme
// est la sienne. Usage, sur une base de démonstration fraîche (`npm run db:seed`) :
//   npx tsx appli/scripts/tva-collectee-par-facture/poser-le-cas.mjs
// (`tsx` parce que les dépôts qu'il appelle sont en TypeScript ; le script,
// lui, ne se compile pas : comme `figer.mjs`, il ne touche que la base de démonstration.)
import { mettreAJourEntreprise } from "../../../src/server/repositories/entreprises";
import { leCompteDeDemo } from "../../../scripts/_compte-de-demo";
import { pool } from "../../../src/server/db/client";
import * as chantiersRepo from "../../../src/server/repositories/chantiers";
import * as clientsRepo from "../../../src/server/repositories/clients";
import * as devisRepo from "../../../src/server/repositories/devis";
import * as prixRepo from "../../../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../../../src/server/repositories/factures";
import { noterPaiement, reglerExigibilite } from "../../../src/server/repositories/paiements-facture";
import { fermerLimiteur } from "../../../src/server/rate-limit";

async function main() {
  const ctx = await leCompteDeDemo();
  await mettreAJourEntreprise(ctx, { periodiciteTva: "mensuelle" });
  await reglerExigibilite(ctx, "encaissements");

  async function facture(client, chantier, lignes, jour) {
    const c = await clientsRepo.creerClient(ctx, { nom: client });
    const ch = await chantiersRepo.creerChantier(ctx, { nom: chantier, clientId: c.id });
    for (const [libelle, montant, taux] of lignes) await prixRepo.ajouterLignePrix(ctx, ch.id, libelle, montant, { tauxTva: taux });
    const d = await devisRepo.getOuCreerDevisBrouillon(ctx, ch.id);
    await devisRepo.envoyerDevis(ctx, d.id);
    const quand = new Date(`${jour}T09:00:00Z`);
    const b = await terminerChantier(ctx, ch.id, quand);
    return emettreFacture(ctx, b.id, quand);
  }
  async function payer(id, date, montant) {
    const r = await noterPaiement(ctx, id, { date, montant, moyen: "virement" });
    if (!r.ok) throw new Error(r.raison);
  }

  const haie = await facture("Petit", "Haie", [["Taille", "166.67", "20.00"]], "2026-12-17");
  await payer(haie.id, "2026-12-17", "100");
  await payer(haie.id, "2026-12-17", "100");
  const massif = await facture("Petit", "Massif", [["Main d'œuvre", "420.00", "20.00"], ["Plantes", "250.00", "10.00"]], "2026-12-17");
  await payer(massif.id, "2026-12-17", "479");
  await payer(massif.id, "2026-12-17", "300");
  const terrasse = await facture("Roux", "Terrasse", [["Main d'œuvre", "400.00", "20.00"], ["Isolation", "563.03", "5.50"]], "2026-12-21");
  await payer(terrasse.id, "2026-12-21", "529.35");
  await payer(terrasse.id, "2026-12-23", "500");
  await payer(terrasse.id, "2026-12-23", "44.65");
  console.log(`Posé : ${haie.numeroCommercial}, ${massif.numeroCommercial}, ${terrasse.numeroCommercial}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await fermerLimiteur();
    await pool.end();
  });
