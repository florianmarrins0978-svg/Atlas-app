import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { db, pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { accesDeLEntreprise, demanderUnCodeComptable, dossierEnCoursDuClient, entrerAvecLeCode, inviterUnComptable, pieceDuDossierAuCabinet, piecesDeLExercice } from "../src/server/repositories/acces-comptables";
import { creerLienComptable, dossierAVerifierAuCabinet, dossierParJeton, factureAnnuleeParJeton } from "../src/server/repositories/verification-comptable";
import { listerDossiers } from "../src/server/repositories/dossiers-comptables";
import { facturesAvecPaiements, retirerPaiement } from "../src/server/repositories/paiements-facture";
import { DOSSIER_EN_COURS, piecesTrouvees } from "../src/lib/acces-comptable";
import { annulationsALire } from "../src/app/comptable/[jeton]/lignes-a-verifier";
import { exerciceDuJour } from "../src/lib/exercice";
import { empreinteDuCode } from "../src/server/empreinte-du-code";
import { getEnv } from "../src/server/env";
import { fermerLimiteur } from "../src/server/rate-limit";
import { acompteAnnule, acompteSousSonDevisAnnule, arreter, ilYA, cleDuPdf } from "./_annulation-au-dossier";
import { noter, vendre, type Ctx } from "./_simulation-du-dossier";
import { nettoyerBase } from "./_test-db";

// ═══════════════════════════════════════════════════════════════════════════
// LES RÈGLEMENTS ANNULÉS, CHEZ LA COMPTABLE (son choix du 22 décembre 2026,
// `appli/soignee/annulations-chez-la-comptable.html`, A et A), sous `atlas_app` :
//   · le dossier en cours, l'espace et le lien disent la même annulation ;
//   · la facture annulée s'ouvre par chacune des trois portes, et elle seule ;
//   · un autre client de la même comptable n'en voit rien ;
//   · arrêté, un dossier garde le reste dû de son PDF, quoi qu'il arrive depuis.
// ═══════════════════════════════════════════════════════════════════════════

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

const EMAIL = "claire@cabinet.test";

async function contexte(nom: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom }, { email: `${nom}-${Date.now()}@t.test` });
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  const invite = await inviterUnComptable(ctx, { email: EMAIL, nom: "Claire Martin" }, "http://localhost:3000/comptable/connexion");
  assert.ok(invite.ok, JSON.stringify(invite));
  return ctx;
}

async function entrer(): Promise<string> {
  await demanderUnCodeComptable(EMAIL, new Date());
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.comptable_email', ${EMAIL}, true)`);
    await tx.execute(sql`UPDATE codes_comptables SET empreinte = ${empreinteDuCode("424242", EMAIL, getEnv().authSecret)}`);
  });
  const r = await entrerAvecLeCode(EMAIL, "424242", new Date());
  assert.ok(r.ok, JSON.stringify(r));
  return r.jeton;
}

async function main() {
  await nettoyerBase();
  const a = await contexte("alpha");
  const b = await contexte("beta");
  const session = await entrer();
  const [accesA, accesB] = [(await accesDeLEntreprise(a)).personnes[0]!.id, (await accesDeLEntreprise(b)).personnes[0]!.id];
  const durand = await acompteAnnule(a);
  const petit = await vendre(a, "M. Petit", [{ ht: "700", taux: "20" }], ilYA(10));
  const cle = { cle: await cleDuPdf(a, durand.id) };
  await cleDuPdf(a, petit.id);
  // Le même numéro chez B, sans annulation : c'est la facture de B, jamais celle de A.
  const chezB = await vendre(b, "Mme Autre", [{ ht: "100", taux: "20" }], ilYA(200));
  assert.equal(chezB.numero, durand.numero, "les deux entreprises ne partagent pas ce numéro : l'isolation ne se mesure pas");

  const DITE = { facture: durand.numero, jour: ilYA(0), client: "Mme Durand", nom: "Acompte par chèque", montant: 60000, reste: 120000 };
  const sansCle = (xs: readonly { cle: string; origine: string }[]) => xs.map((x) => {
      const { cle, origine, ...reste } = x;
      assert.ok(cle);
      assert.match(origine, /^dossier /);
      return reste;
    });

  await test("en cours : l'annulation se lit, sa facture s'ouvre, et la recherche la trouve par son montant", async () => {
    const lu = await dossierEnCoursDuClient(session, accesA, new Date());
    assert.ok(lu && lu !== "cache");
    assert.deepEqual(sansCle(lu.annulations), [DITE]);
    assert.ok(!lu.ventes.some((v) => v.numero === durand.numero) && !lu.ventesDAvant.some((v) => v.numero === durand.numero), "la facture annulée entre aussi au registre des ventes");
    assert.deepEqual(await pieceDuDossierAuCabinet(session, accesA, DOSSIER_EN_COURS, `facture-${durand.numero}`, new Date()), cle);
    const finExercice = ((new Date().getUTCMonth() + 6) % 12) + 1;
    const exercice = exerciceDuJour(ilYA(0), finExercice);
    const trouvees = piecesTrouvees((await piecesDeLExercice(session, accesA, exercice, new Date()))!, "600,00");
    assert.deepEqual(trouvees.map((p) => p.nom), ["Acompte par chèque annulé"]);
  });

  // Trouvé en fusionnant ce lot avec celui des acomptes : un acompte qu'aucune
  // facture n'avait repris s'annule sous son devis (0255), sans facture.
  await test("par le lien, une annulation dit son reste dû et ouvre sa facture ; sous son devis, ni l'un ni l'autre", async () => {
    const annulee = { cle: "r1-1", facture: durand.numero, jour: ilYA(0), client: "Mme Durand", nom: "Acompte par chèque", origine: "dossier de novembre", montant: 60000 };
    const [sienne, sousLeDevis] = annulationsALire([{ ...annulee, reste: 120000 }, { ...annulee, facture: "D-2026-018", reste: null }]);
    assert.deepEqual([sienne!.detail, sienne!.ouvre], ["Acompte par chèque, dossier de novembre. Reste dû 1\u00a0200,00\u00a0€.", `facture-${durand.numero}`]);
    assert.deepEqual([sousLeDevis!.detail, sousLeDevis!.ouvre], ["Acompte par chèque, dossier de novembre.", null]);
  });

  await test("un autre client de la même comptable n'en dit rien, et n'ouvre pas la facture de A", async () => {
    const lu = await dossierEnCoursDuClient(session, accesB, new Date());
    assert.ok(lu && lu !== "cache");
    assert.deepEqual(lu.annulations, []);
    const ouverte = await pieceDuDossierAuCabinet(session, accesB, DOSSIER_EN_COURS, `facture-${durand.numero}`, new Date());
    assert.notEqual(ouverte?.cle, cle.cle);
  });

  // Un second règlement compté par ce dossier : il sera retiré après l'arrêt.
  await noter(a, durand.id, { date: ilYA(5), montant: "200.00", moyen: "virement" });
  const premier = (await listerDossiers(a)).find((d) => d.du === ilYA(45))!.id;
  const suivant = await arreter(a, ilYA(29), ilYA(0));
  const lien = await creerLienComptable(a, suivant, new Date());
  assert.ok(lien.ok);
  const lienDAvant = await creerLienComptable(a, premier, new Date());
  assert.ok(lienDAvant.ok);
  const DITE_ARRETEE = { ...DITE, reste: 100000 };

  await test("arrêté : l'espace et le lien disent la même annulation, et le dossier qui comptait l'acompte ne la dit pas", async () => {
    assert.deepEqual(sansCle((await dossierAVerifierAuCabinet(session, accesA, suivant))!.annulations), [DITE_ARRETEE]);
    assert.deepEqual(sansCle((await dossierParJeton(lien.jeton))!.annulations), [DITE_ARRETEE]);
    assert.deepEqual((await dossierParJeton(lienDAvant.jeton))!.annulations, []);
  });

  await test("la facture annulée s'ouvre par l'espace et par le lien de SON dossier, et aucune autre par le lien", async () => {
    assert.deepEqual(await pieceDuDossierAuCabinet(session, accesA, suivant, `facture-${durand.numero}`, new Date()), cle);
    assert.deepEqual(await factureAnnuleeParJeton(lien.jeton, durand.numero), cle);
    assert.equal(await factureAnnuleeParJeton(lien.jeton, petit.numero), null, "une facture sans annulation s'ouvre par le lien");
    assert.equal(await factureAnnuleeParJeton(lienDAvant.jeton, durand.numero), null, "un dossier qui n'annule rien ouvre la facture");
    assert.equal(await factureAnnuleeParJeton("x".repeat(43), durand.numero), null);
    assert.equal(await pieceDuDossierAuCabinet(session, accesB, suivant, `facture-${durand.numero}`, new Date()), null);
  });

  await test("un règlement retiré après l'arrêt ne change pas le reste dû que dit le dossier arrêté", async () => {
    const reste = (await facturesAvecPaiements(a)).find((f) => f.id === durand.id)!.paiements;
    assert.equal(reste.length, 1);
    await retirerPaiement(a, reste[0]!.id);
    assert.deepEqual(sansCle((await dossierParJeton(lien.jeton))!.annulations), [DITE_ARRETEE]);
  });

  // Trouvé à la fusion avec le lot des acomptes : un acompte noté sur le
  // chantier, que son dossier arrêté avait rangé sous son devis, puis retiré.
  // Le registre lui cherchait une facture et tombait.
  const g = await contexte("gamma");
  const accesG = (await accesDeLEntreprise(g)).personnes[0]!.id;
  const leroy = await acompteSousSonDevisAnnule(g);
  const SOUS_LE_DEVIS = { facture: leroy.devis, jour: ilYA(0), client: "M. Leroy", nom: "Acompte par chèque", montant: 30000, reste: null };

  await test("un acompte annulé sous son devis se lit « Acompte », sans reste dû ni facture à ouvrir, en cours puis arrêté", async () => {
    const lu = await dossierEnCoursDuClient(session, accesG, new Date());
    assert.ok(lu && lu !== "cache");
    assert.deepEqual(sansCle(lu.annulations), [SOUS_LE_DEVIS]);
    assert.equal(await pieceDuDossierAuCabinet(session, accesG, DOSSIER_EN_COURS, `facture-${leroy.devis}`, new Date()), null);
    const dossier = await arreter(g, ilYA(29), ilYA(0));
    const lienG = await creerLienComptable(g, dossier, new Date());
    assert.ok(lienG.ok);
    assert.deepEqual(sansCle((await dossierParJeton(lienG.jeton))!.annulations), [SOUS_LE_DEVIS]);
    assert.equal(await factureAnnuleeParJeton(lienG.jeton, leroy.devis), null);
  });

  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  await fermerLimiteur();
  await pool.end();
  if (failed) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
