// Les règlements de décembre de chaque facture, avec la TVA que l'appli leur
// compte, lus par le relevé lui-même (`releveTvaCollectee`) : les variantes B,
// C et D les écrivent.
//
// `parts` : la part de chaque règlement à chaque taux, telle que l'appli la
// compte aujourd'hui (`ventilerParTaux`, sur les taux de la facture) ; C la
// montre quand on touche le règlement.
// `dAbord` : SA PROPOSITION du 27 décembre (« si on fait un acompte a 20 et a
// la fin l'ensemble de la facture on régule »), que l'appli ne fait pas : les
// règlements, dans l'ordre où l'argent est entré, paient d'abord la part au
// taux le plus haut, puis la suivante. Calculée ici pour la planche seulement ;
// la TVA de chaque part se calcule sur son montant, et la dernière part d'un
// taux ramène exactement la TVA de ce taux sur la facture.
// Usage, après `poser-le-cas.mjs` :
//   npx tsx appli/scripts/tva-acomptes-a-part/lire-les-reglements.mjs <dossier de figer.mjs>
import { writeFileSync } from "node:fs";
import { pool } from "../../../src/server/db/client";
import Decimal from "decimal.js";
import { piecesDuReleve, releveTvaCollectee } from "../../../src/server/repositories/factures";
import { ventilerParTaux } from "../../../src/lib/tva-par-taux";
import { fermerLimiteur } from "../../../src/server/rate-limit";

const S = process.argv[2];
if (!S) throw new Error("Usage : lire-les-reglements.mjs <dossier>");

async function main() {
  const { rows } = await pool.query(
    `SELECT e.id AS entreprise, u.id AS utilisateur FROM entreprises e JOIN users u ON u.email = 'demo@atlas.local' WHERE e.nom = 'Atelier Démo'`
  );
  const [demo] = rows;
  if (!demo) throw new Error("Le compte de démonstration manque : npm run db:seed d'abord.");
  const ctx = { utilisateurId: demo.utilisateur, entrepriseId: demo.entreprise };
  const releve = await releveTvaCollectee(ctx, "2026-12-01", "2026-12-31");
  const pieces = await piecesDuReleve(ctx, releve);
  const reglements = {};
  for (const l of releve.lignes.filter((x) => x.motif === "paiement").sort((a, b) => a.dateEmission.localeCompare(b.dateEmission))) {
    (reglements[l.numeroCommercial] ??= []).push({ montant: l.totalTtc, tva: l.totalTva, date: l.dateEmission });
  }
  for (const [numero, liste] of Object.entries(reglements)) {
    const piece = pieces.find((p) => p.lignes[0].motif === "paiement" && p.lignes[0].numeroCommercial === numero);
    // Les taux de la facture entière : le cas la solde dans le mois, sinon la
    // pièce du mois ne dirait que sa part reçue.
    const recu = liste.reduce((a, r) => a.plus(r.montant), new Decimal(0));
    if (!piece || !recu.equals(piece.totalTtc)) throw new Error(`${numero} n'est pas soldée dans le mois : ses taux ne sont pas ceux de la facture.`);
    const categories = piece.parts.map((x) => ({ taux: x.taux, ht: new Decimal(x.ttc).minus(x.tva).toFixed(2), tva: x.tva }));
    for (const r of liste) r.parts = ventilerParTaux({ tva: r.tva, ttc: r.montant }, categories).map((x) => ({ taux: x.taux, ttc: x.ttc, tva: x.tva }));

    const restes = [...piece.parts]
      .sort((a, b) => new Decimal(b.taux).comparedTo(a.taux))
      .map((x) => ({ taux: x.taux, ttc: new Decimal(x.ttc), tva: new Decimal(x.tva), ttcPris: new Decimal(0), tvaPrise: new Decimal(0) }));
    for (const r of liste) {
      let aPayer = new Decimal(r.montant);
      r.dAbord = [];
      for (const t of restes) {
        const libre = t.ttc.minus(t.ttcPris);
        if (aPayer.isZero() || libre.isZero()) continue;
        const pris = Decimal.min(aPayer, libre);
        const finit = pris.equals(libre);
        const tva = finit ? t.tva.minus(t.tvaPrise) : pris.times(t.taux).dividedBy(new Decimal(100).plus(t.taux)).toDecimalPlaces(2);
        t.ttcPris = t.ttcPris.plus(pris);
        t.tvaPrise = t.tvaPrise.plus(tva);
        aPayer = aPayer.minus(pris);
        r.dAbord.push({ taux: t.taux, ttc: pris.toFixed(2), tva: tva.toFixed(2) });
      }
    }
  }
  writeFileSync(`${S}/reglements.json`, JSON.stringify(reglements, null, 2));
  console.log(JSON.stringify(reglements, null, 1));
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
