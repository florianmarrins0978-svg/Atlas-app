import assert from "node:assert";
import Decimal from "decimal.js";
import { Pool } from "pg";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import {
  emettreFacture,
  piecesDuReleve,
  releveTvaCollectee,
  terminerChantier,
} from "../src/server/repositories/factures";
import { tvaDeLaPeriode } from "../src/server/tva-courante";
import { noterPaiement, reglerExigibilite } from "../src/server/repositories/paiements-facture";
import { faireUnAvoir } from "../src/server/repositories/avoirs";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";
import { surlignageDeLaPiece } from "../src/lib/tva-par-taux";

// Les pièces comme les pages les lisent : le relevé de `tvaDeLaPeriode`, puis
// ses pièces, sans seconde lecture.
async function lesPieces(c: Parameters<typeof tvaDeLaPeriode>[0], debut: string, fin: string) {
  const { releve } = await tvaDeLaPeriode(c, { debut, fin });
  return { releve, pieces: await piecesDuReleve(c, releve) };
}

// **LA PAGE « TVA COLLECTÉE » À LA CALCULETTE, EN BASE** — sa planche du
// 25 septembre 2026 (`appli/tva-collectee-a-la-calculette.html`).
//
// La répartition est éprouvée sans base (`test-tva-par-taux.ts`). Cette suite
// tient ce qu'aucune règle pure ne peut tenir, sous `atlas_app`, RLS comprise :
//
//   1. les taux se lisent sur les LIGNES de la facture, pas sur sa moyenne ;
//   2. le total de la page est, au centime, celui de Ma TVA ;
//   3. un avoir sur la ligne à 10 % se lit à 10 %, aux deux régimes ;
//   4. rien ne se voit d'une entreprise à l'autre.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

type Ctx = { utilisateurId: string; entrepriseId: string };
const MAINTENANT = new Date("2026-09-10T09:00:00Z");
const DEBUT = "2026-09-01";
const FIN = "2026-09-30";
const somme = (xs: readonly string[]) => xs.reduce((a, x) => a.plus(new Decimal(x)), new Decimal(0)).toFixed(2);

async function contexte(suffixe: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Atelier Calculette" },
    { email: `calculette-${suffixe}-${Date.now()}@t.test` }
  );
  return { utilisateurId, entrepriseId: entreprise.id };
}

/** Une facture de jardin : 400 € de main d'œuvre à 20 %, 100 € de plantes à 10 %. */
async function factureMixte(ctx: Ctx) {
  const client = await clientsRepo.creerClient(ctx, { nom: "Julien" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Massif", clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Main d'œuvre", "400.00", { tauxTva: "20.00" });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Plantes", "100.00", { tauxTva: "10.00" });
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  const brouillon = await terminerChantier(ctx, chantier.id, MAINTENANT);
  return emettreFacture(ctx, brouillon.id, MAINTENANT);
}

async function main() {
  await nettoyerBase();
  const ctx = await contexte("a");
  const facture = await factureMixte(ctx);

  await test("la facture émise porte bien 90 € de TVA sur 590 € : la suite part d'un vrai mélange", async () => {
    assert.equal(facture.totalTva, "90.00");
    assert.equal(facture.totalTtc, "590.00");
  });

  await test("un acompte de 296 € se découpe à 20 % et à 10 %, jamais à la moyenne", async () => {
    const r = await noterPaiement(ctx, facture.id, { date: "2026-09-12", montant: "296", moyen: "virement" });
    assert.ok(r.ok, r.ok ? "" : r.raison);
    const { pieces } = await lesPieces(ctx, DEBUT, FIN);
    assert.equal(pieces.length, 1);
    const [l] = pieces;
    // L'ancien taux de la ligne : TVA ÷ HT de la facture entière, 18 %.
    assert.equal(l!.lignes[0].tauxTva, "18.00", "la moyenne a changé : relire ce que ce contrôle défend");
    assert.deepEqual(
      l!.parts.map((p) => p.taux),
      ["20.00", "10.00"]
    );
    assert.equal(somme(l!.parts.map((p) => p.ttc)), "296.00");
    assert.equal(somme(l!.parts.map((p) => p.tva)), l!.totalTva);
  });

  await test("le total de la page est celui de Ma TVA, au centime", async () => {
    const ma = await releveTvaCollectee(ctx, DEBUT, FIN);
    const { releve, pieces } = await lesPieces(ctx, DEBUT, FIN);
    assert.equal(releve.totalTva, ma.totalTva);
    assert.equal(somme(pieces.flatMap((l) => l.parts.map((p) => p.tva))), ma.totalTva);
  });

  await test("un avoir sur la ligne à 10 % : le règlement qui suit ne se lit plus qu'à 20 %", async () => {
    const admin = new Pool({ connectionString: process.env.DATABASE_ADMIN_URL });
    let ligneAuDix: string;
    try {
      const c = await admin.connect();
      try {
        await c.query("BEGIN");
        await c.query("SELECT set_config('app.entreprise_id', $1, true)", [ctx.entrepriseId]);
        const { rows } = await c.query(
          "SELECT id FROM lignes_facture WHERE facture_id = $1 AND taux_tva = 10",
          [facture.id]
        );
        assert.equal(rows.length, 1, "la ligne à 10 % n'est pas sur la facture");
        ligneAuDix = rows[0].id;
        await c.query("COMMIT");
      } finally {
        c.release();
      }
    } finally {
      await admin.end();
    }
    const a = await faireUnAvoir(ctx, facture.id, { portee: ligneAuDix, montantTtc: "110", motif: "Plantes reprises" }, MAINTENANT);
    assert.ok(a.ok, a.ok ? "" : a.refus);
    const r = await noterPaiement(ctx, facture.id, { date: "2026-09-20", montant: "184", moyen: "virement" });
    assert.ok(r.ok, r.ok ? "" : r.raison);
    // Les deux règlements font une pièce : après l'avoir, toute la facture
    // se lit à 20 %, comme `entreesDuReleve` compte chaque règlement.
    const { pieces } = await lesPieces(ctx, DEBUT, FIN);
    assert.equal(pieces.length, 1);
    assert.deepEqual(pieces[0]!.lignes.map((l) => l.dateEmission), ["2026-09-20", "2026-09-12"]);
    assert.deepEqual(pieces[0]!.parts.map((p) => p.taux), ["20.00"]);
  });

  await test("aux débits, la ligne de l'avoir se lit à 10 %, en négatif", async () => {
    await reglerExigibilite(ctx, "debits");
    const { pieces } = await lesPieces(ctx, DEBUT, FIN);
    const avoir = pieces.find((l) => l.lignes[0].motif === "avoir")!;
    assert.ok(avoir, "la ligne de l'avoir manque au relevé des débits");
    assert.deepEqual(avoir.parts, [{ taux: "10.00", tva: "-10.00", ttc: "-110.00" }]);
    // Un avoir est sa propre pièce : il ne s'ouvre pas sur la facture.
    assert.equal(avoir.ttcDeLaFacture, null);
    const emission = pieces.find((l) => l.lignes[0].motif === "emission")!;
    assert.deepEqual(emission.parts, [
      { taux: "20.00", tva: "80.00", ttc: "480.00" },
      { taux: "10.00", tva: "10.00", ttc: "110.00" },
    ]);
  });

  // **Sa capture du 26 décembre 2026** : une facture payée en trois fois
  // revenait trois fois, coupée par taux. Elle fait une pièce, et soldée dans
  // le mois elle retombe sur les taux qu'elle imprime : ce que la facture
  // ouverte surligne.
  await test("payée en trois fois dans le mois : UNE pièce, sur les taux de la facture, et son total surligné", async () => {
    await reglerExigibilite(ctx, "encaissements");
    const seconde = await factureMixte(ctx);
    for (const [date, montant] of [["2026-09-14", "200"], ["2026-09-16", "190"], ["2026-09-18", "200"]] as const) {
      const r = await noterPaiement(ctx, seconde.id, { date, montant, moyen: "virement" });
      assert.ok(r.ok, r.ok ? "" : r.raison);
    }
    const { releve, pieces } = await lesPieces(ctx, DEBUT, FIN);
    const sienne = pieces.filter((p) => p.lignes[0].factureId === seconde.id);
    assert.equal(sienne.length, 1, "la facture revient sur plusieurs rangées");
    const [piece] = sienne;
    assert.equal(piece!.lignes.length, 3);
    assert.equal(piece!.totalTtc, "590.00");
    assert.equal(piece!.ttcDeLaFacture, "590.00");
    assert.deepEqual(piece!.parts, [
      { taux: "20.00", tva: "80.00", ttc: "480.00" },
      { taux: "10.00", tva: "10.00", ttc: "110.00" },
    ]);
    assert.deepEqual(surlignageDeLaPiece(piece!, piece!.ttcDeLaFacture!, "Encaissé en septembre").libelles, [
      "TVA 20 %",
      "TVA 10 %",
      "Total TTC",
      "Total à payer",
    ]);
    // Le regroupement ne touche pas au total : c'est toujours celui de Ma TVA.
    const ma = await releveTvaCollectee(ctx, DEBUT, FIN);
    assert.equal(releve.totalTva, ma.totalTva);
    assert.equal(somme(pieces.flatMap((p) => p.parts.map((x) => x.tva))), ma.totalTva);
    assert.equal(
      somme(pieces.map((p) => p.totalTtc)),
      somme(ma.lignes.map((l) => l.totalTtc)),
      "une ligne du relevé s'est perdue en regroupant"
    );
  });

  await test("rien ne se voit d'une entreprise à l'autre", async () => {
    const autre = await contexte("b");
    const { pieces } = await lesPieces(autre, DEBUT, FIN);
    assert.equal(pieces.length, 0);
  });

  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  await fermerLimiteur();
  await pool.end();
  process.exit(failed === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
