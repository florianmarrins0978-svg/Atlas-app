import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { terminerChantier, emettreFacture, getFacturePourChantier } from "../src/server/repositories/factures";
import {
  cocherAcompte,
  poserReglementRecu,
  reglementsRecus,
  remettrePaiement,
  retirerPaiement,
  retirerReglementRecu,
} from "../src/server/repositories/paiements-facture";
import { acomptesACocher, montantDuReglementRecu, nomAcompte, netAPayer } from "../src/lib/acomptes-facture";
import type { Ctx } from "../src/server/repositories/context";

/**
 * L'ACOMPTE SE COCHE — sa demande du 17 décembre 2026, la feuille A de la
 * planche `appli/soignee/facture-acompte-a-cocher.html` :
 *
 *   « il faudrait que l'acompte soit décoché par défaut ! mais facilement
 *   recochable »
 *
 * Par le dépôt, sous `atlas_app`, donc sous la RLS : chaque acompte du devis
 * arrive décoché sur le brouillon ; le cocher le note reçu au montant du
 * devis, avec le moyen touché ; le décocher le rend ; un acompte ne se coche
 * qu'une fois, même par deux appuis partis ensemble ; une facture émise ne
 * se coche plus ; le rang survit au retrait et à la remise.
 */

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const MAINTENANT = new Date("2026-12-10T10:00:00Z");
const AUJOURDHUI = "2026-12-19";

async function main() {
  await nettoyerBase();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Eden Nature" },
    { email: `coche-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  const ctx: Ctx = { utilisateurId, entrepriseId: entreprise.id };
  await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { acomptePourcent: "30" } });

  const client = await clientsRepo.creerClient(ctx, { nom: "Grospiron", civilite: "mme", telephone: "0698765432" });
  const chantier = await chantiersRepo.creerChantier(ctx, {
    nom: "Haie",
    adresseChantier: "8 rue des Lilas, 84000 Avignon",
    clientId: client.id,
  });
  // 1 000 € HT à 20 % : 1 200 € TTC. 30 % à la signature (360 €), 50 %
  // cumulés à mi-parcours (240 €).
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de la haie", "1000.00", { quantite: "1", prixUnitaire: "1000.00", unite: "forfait", tauxTva: "20.00" });
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.poserAcompteSuivant(ctx, devis.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  await terminerChantier(ctx, chantier.id, MAINTENANT);
  const nee = await getFacturePourChantier(ctx, chantier.id);
  assert.ok(nee, "la facture n'est pas née de la fin de chantier");
  const factureId = nee.facture.id;
  const totalTtc = nee.facture.totalTtc;
  const promesse = await devisRepo.getPromesseDuDevis(ctx, devis.id);

  console.log("\n=== L'acompte se coche ===\n");

  await essai("les deux acomptes du devis arrivent DÉCOCHÉS : rien n'est reçu, le net à payer est entier", async () => {
    assert.equal(totalTtc, "1200.00");
    const r = await reglementsRecus(ctx, factureId);
    assert.deepEqual(r, []);
    assert.deepEqual(acomptesACocher(promesse, totalTtc, r).map((a) => [a.rang, a.nom, a.montant]), [
      [1, "Acompte 30 %", "360.00"],
      [2, "Acompte 50 %", "240.00"],
    ]);
    assert.equal(netAPayer(totalTtc, r), "1200.00");
  });

  await essai("« Règlement reçu » propose ce qui reste, les acomptes décochés mis à part", async () => {
    const r = await reglementsRecus(ctx, factureId);
    assert.equal(montantDuReglementRecu(totalTtc, r, acomptesACocher(promesse, totalTtc, r)), "600.00");
  });

  let premier = "";
  await essai("cocher le premier le note reçu : le montant du devis, le moyen touché, la date du jour", async () => {
    const r = await cocherAcompte(ctx, factureId, 1, "cheque", AUJOURDHUI);
    assert.ok(r.ok, JSON.stringify(r));
    assert.equal(r.reglements.length, 1);
    const g = r.reglements[0];
    premier = g.id;
    assert.deepEqual([g.acompteRang, g.montant, g.moyen, g.date, g.solde, g.libelle], [1, "360.00", "cheque", AUJOURDHUI, false, null]);
    assert.equal(nomAcompte(g, promesse.acomptes), "Acompte 30 %");
    assert.equal(netAPayer(totalTtc, r.reglements), "840.00");
    assert.deepEqual(acomptesACocher(promesse, totalTtc, r.reglements).map((a) => a.rang), [2]);
  });

  await essai("le même acompte ne se coche pas deux fois", async () => {
    const r = await cocherAcompte(ctx, factureId, 1, "virement", AUJOURDHUI);
    assert.deepEqual(r, { ok: false, raison: "Cet acompte est déjà coché." });
    assert.equal((await reglementsRecus(ctx, factureId)).length, 1);
  });

  await essai("des appuis partis ENSEMBLE sur le second n'en notent qu'un, et les autres le DISENT", async () => {
    // Sans le verrou de la facture, ils liraient tous « pas encore coché » :
    // l'index unique en refuserait cinq par une exception, que l'écran ne
    // sait pas dire (`AGENTS.md`, piège 0 ter).
    //
    // La course se provoque à coup sûr : la table des règlements est tenue le
    // temps que les six soient tous arrêtés sur un verrou. Sans celui de la
    // facture, les six ont lu « pas encore coché » avant d'écrire ; avec lui,
    // un seul a lu, les cinq autres attendent la facture.
    const tenue = await pool.connect();
    let arretes = 0;
    let tous: Awaited<ReturnType<typeof cocherAcompte>>[] = [];
    try {
      await tenue.query("BEGIN");
      await tenue.query("LOCK TABLE paiements_facture IN SHARE MODE");
      const partis = Array.from({ length: 6 }, () => cocherAcompte(ctx, factureId, 2, "virement", AUJOURDHUI));
      for (let essaiDeLecture = 0; essaiDeLecture < 200 && arretes < 6; essaiDeLecture++) {
        // Dans une transaction, `pg_stat_activity` est une photo prise à la
        // première lecture : on la jette avant chaque relevé.
        await tenue.query("SELECT pg_stat_clear_snapshot()");
        const { rows } = await tenue.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
        );
        arretes = rows[0].n;
        if (arretes < 6) await new Promise((r) => setTimeout(r, 25));
      }
      await tenue.query("COMMIT");
      tous = await Promise.all(partis);
    } finally {
      tenue.release();
    }
    assert.equal(arretes, 6, "les six appuis ne se sont pas croisés : l'épreuve ne mesurerait rien");
    assert.equal(tous.filter((x) => x.ok).length, 1, JSON.stringify(tous));
    for (const x of tous.filter((x) => !x.ok)) assert.deepEqual(x, { ok: false, raison: "Cet acompte est déjà coché." });
    const r = await reglementsRecus(ctx, factureId);
    assert.deepEqual(r.map((g) => g.acompteRang).sort(), [1, 2]);
  });

  await essai("décocher le PREMIER : le second garde son nom, le premier redevient à cocher", async () => {
    const r = await retirerReglementRecu(ctx, premier);
    assert.ok(r.ok, JSON.stringify(r));
    assert.deepEqual(r.reglements.map((g) => [g.acompteRang, g.montant]), [[2, "240.00"]]);
    assert.equal(nomAcompte(r.reglements[0], promesse.acomptes), "Acompte 50 %");
    assert.deepEqual(acomptesACocher(promesse, totalTtc, r.reglements).map((a) => a.rang), [1]);
  });

  await essai("recocher le premier, avec un autre moyen", async () => {
    const r = await cocherAcompte(ctx, factureId, 1, "especes", AUJOURDHUI);
    assert.ok(r.ok, JSON.stringify(r));
    assert.deepEqual(r.reglements.map((g) => [g.acompteRang, g.moyen]).sort(), [[1, "especes"], [2, "virement"]]);
  });

  await essai("un moyen hors des quatre tuiles est refusé, avec ses mots", async () => {
    for (const moyen of ["autre", "avance_immediate"] as const) {
      const r = await cocherAcompte(ctx, factureId, 1, moyen, AUJOURDHUI);
      assert.deepEqual(r, { ok: false, raison: "Choisissez comment le client a payé." });
    }
  });

  await essai("un rang que le devis ne prévoit pas est refusé", async () => {
    const r = await cocherAcompte(ctx, factureId, 3, "cheque", AUJOURDHUI);
    assert.deepEqual(r, { ok: false, raison: "Le devis de cette facture ne prévoit pas cet acompte." });
  });

  await essai("le montant ne vient JAMAIS de l'écran : un acompte qui ne tient plus dans le reste est refusé", async () => {
    // Le premier décoché, il reste 960 € à payer. Un règlement de 700 € n'en
    // laisse que 260 € : l'acompte de 360 € n'y tient plus.
    const un = (await reglementsRecus(ctx, factureId)).find((g) => g.acompteRang === 1);
    assert.ok(un);
    await retirerReglementRecu(ctx, un.id);
    const pose = await poserReglementRecu(ctx, factureId, { date: AUJOURDHUI, montant: "700", moyen: "virement", numero: null });
    assert.ok(pose.ok, JSON.stringify(pose));
    assert.deepEqual(acomptesACocher(promesse, totalTtc, pose.reglements), [], "l'écran proposerait un acompte qui ne tient plus");
    const refus = await cocherAcompte(ctx, factureId, 1, "cheque", AUJOURDHUI);
    assert.equal(refus.ok, false, "l'acompte a été noté au-delà du reste à payer");
    const autre = pose.reglements.find((g) => g.acompteRang === null);
    assert.ok(autre);
    // Ce qu'il pose par « Règlement reçu » ne porte aucun rang : il s'appelle « Acompte ».
    assert.equal(nomAcompte(autre, promesse.acomptes), "Acompte");
    await retirerReglementRecu(ctx, autre.id);
    const r = await cocherAcompte(ctx, factureId, 1, "cheque", AUJOURDHUI);
    assert.ok(r.ok, JSON.stringify(r));
  });

  await essai("une autre entreprise ne coche rien sur cette facture", async () => {
    const autre = await entreprisesRepo.creerEntreprise(
      { nom: "Voisin" },
      { email: `voisin-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Voisin" }
    );
    const r = await cocherAcompte({ utilisateurId: autre.utilisateurId, entrepriseId: autre.entreprise.id }, factureId, 1, "cheque", AUJOURDHUI);
    assert.equal(r.ok, false);
  });

  console.log("\n=== La facture émise ===\n");

  await essai("émise, elle ne se coche plus ; le rang survit au retrait et à la remise", async () => {
    await emettreFacture(ctx, factureId, MAINTENANT);
    const avant = await reglementsRecus(ctx, factureId);
    const deux = avant.find((g) => g.acompteRang === 2);
    assert.ok(deux);
    await retirerPaiement(ctx, deux.id);
    const refus = await cocherAcompte(ctx, factureId, 2, "virement", AUJOURDHUI);
    assert.equal(refus.ok, false, "une facture émise a reçu un acompte coché");
    const remis = await remettrePaiement(ctx, deux.id);
    assert.ok(remis.ok, JSON.stringify(remis));
    const apres = await reglementsRecus(ctx, factureId);
    assert.deepEqual(apres.find((g) => g.id === deux.id)?.acompteRang, 2, "le retrait a perdu l'acompte qu'il était");
    assert.equal(nomAcompte(apres.find((g) => g.id === deux.id)!, promesse.acomptes), "Acompte 50 %");
  });

  await pool.end();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} L'acompte se coche, en base — ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
