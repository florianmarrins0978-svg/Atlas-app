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
// `acomptes` : chaque acompte reçu sur un devis, avant sa facture, avec ses
// parts d'aujourd'hui (celles que l'appli a figées le jour reçu, au prorata du
// devis) et `dAbord`, la même proposition appliquée au devis (sa demande du
// 27 décembre : « pour les accompte je veux que tu fasse aussi la D »).
// Usage, après `poser-le-cas.mjs` :
//   npx tsx appli/scripts/tva-acomptes-a-part/lire-les-reglements.mjs <dossier de figer.mjs>
import { writeFileSync } from "node:fs";
import { pool } from "../../../src/server/db/client";
import Decimal from "decimal.js";
import { piecesDuReleve, releveTvaCollectee } from "../../../src/server/repositories/factures";
import { listerChantiers } from "../../../src/server/repositories/chantiers";
import { lireTvaDuDevisQuiFaitFoi } from "../../../src/server/repositories/devis";
import { withEntreprise } from "../../../src/server/db/with-entreprise";
import { ventilerParTaux } from "../../../src/lib/tva-par-taux";
import { fermerLimiteur } from "../../../src/server/rate-limit";

const S = process.argv[2];

// Les règlements, dans l'ordre où l'argent est entré, paient d'abord la part
// au taux le plus haut. `parts` : ce que la pièce entière doit à chaque taux.
function dAbord(liste, parts) {
  const restes = [...parts]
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
    if (!aPayer.isZero()) throw new Error(`Le règlement de ${r.montant} dépasse la pièce.`);
  }
}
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
    dAbord(liste, piece.parts);
  }

  // Un acompte se lit sur le devis qui fait foi de son chantier : le cas n'en
  // pose qu'un, celui de la salle de bains.
  const acomptes = {};
  const chantier = (await listerChantiers(ctx)).find((c) => c.nom === "Salle de bains");
  if (!chantier) throw new Error("Le chantier de l'acompte manque : poser-le-cas.mjs d'abord.");
  const devis = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireTvaDuDevisQuiFaitFoi(tx, chantier.id));
  if (!devis) throw new Error("Le devis de l'acompte manque.");
  const duDevis = devis.parTaux.map((c) => ({ taux: c.taux, ttc: new Decimal(c.ht).plus(c.tva).toFixed(2), tva: c.tva }));
  for (const l of releve.lignes.filter((x) => x.motif === "acompte")) {
    if (l.numeroCommercial !== devis.numero) throw new Error(`L'acompte de ${l.numeroCommercial} n'est pas celui du cas.`);
    const r = {
      montant: l.totalTtc,
      tva: l.totalTva,
      date: l.dateEmission,
      parts: l.figees.map((x) => ({ taux: x.taux, ttc: new Decimal(x.ht).plus(x.tva).toFixed(2), tva: x.tva })),
    };
    (acomptes[l.numeroCommercial] ??= { devis: duDevis, liste: [] }).liste.push(r);
  }
  for (const { devis: parts, liste } of Object.values(acomptes)) dAbord(liste, parts);

  writeFileSync(`${S}/reglements.json`, JSON.stringify({ factures: reglements, acomptes }, null, 2));
  console.log(JSON.stringify({ factures: reglements, acomptes }, null, 1));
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
