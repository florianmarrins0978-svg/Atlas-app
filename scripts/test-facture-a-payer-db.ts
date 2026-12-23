import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { db, pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { ajouterMouvements } from "../src/server/repositories/banque";
import { appliquerCheckUp, facturesAPayer, releveDesJours, releveDuDossier } from "../src/server/repositories/pour-mon-comptable";
import { dossierEnCours, listerDossiers } from "../src/server/repositories/dossiers-comptables";
import { achatsAuPayeParADemander, creerAchatTva, dossierDesTickets, listerAchatsTva, noterLaFacturePayee, supprimerAchatTva, totalTvaDeductible } from "../src/server/repositories/achats-tva";
import { achatACorrigerAction, ajouterAchatAction, corrigerAchatAction, direLePaiementAction, payerLaFactureAction, trancherLeDoubleAction } from "../src/app/termines/tva/actions";
import { creerLienComptable, dossierParJeton, pieceParJeton, poserVerdictParJeton, verificationsDesDossiers } from "../src/server/repositories/verification-comptable";
import { accesDeLEntreprise, demanderUnCodeComptable, dossierEnCoursDuClient, entrerAvecLeCode, inviterUnComptable, pieceDuDossierAuCabinet, zipPourLeComptable } from "../src/server/repositories/acces-comptables";
import { arreterLeDossier, composerLeDossier, type DossierCompose } from "../src/server/dossier-comptable";
import { carteDeLaLigne } from "../src/app/termines/comptable/a-regarder";
import { DOSSIER_EN_COURS, rangsDuDossierEnCours } from "../src/lib/acces-comptable";
import { fenetreDuDossierRange } from "../src/lib/pour-mon-comptable";
import { enregistrerObjet } from "../src/server/storage";
import { empreinteDuCode } from "../src/server/empreinte-du-code";
import { getEnv } from "../src/server/env";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";
import { ecrituresDe, fautesDeFormat, le, ligneBanque, ligneDe, lireFec, onglet, serre, solde, texteDuPdf, type Ctx } from "./_simulation-du-dossier";

// ═══════════════════════════════════════════════════════════════════════════
// « PAS ENCORE PAYÉ » (sa demande du 23 décembre 2026, migration 0257)
// ═══════════════════════════════════════════════════════════════════════════
//
// Par ses portes, les actions de l'écran, sous `atlas_app` :
//   · la facture entre au dossier de sa date comme une somme due : l'arrêt
//     passe, le FEC laisse son fournisseur ouvert, et « À payer » la garde ;
//   · « Je l'ai payée » écrit son paiement dans le dossier SUIVANT, avec sa
//     facture à côté (PDF, Excel, FEC, .zip, espace de sa comptable), sans
//     recompter ni la charge ni la TVA, et l'ancien dossier ne bouge pas ;
//   · rejeté par sa comptable, le paiement se corrige seul, sans que l'achat
//     qu'elle a validé ne lui revienne ;
//   · la banque la paie aussi, sans délai, et le Check up demande quand le
//     montant seul ne prouve rien.
//
// Les attendus sont écrits ici, à la main : 480 € TTC, 400 HT, 80 de TVA.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message.split("\n").join("\n   ") : err}`);
    failed++;
  }
}

type Achat = { fournisseur: string; date: string; ttc?: string; tva?: string; moyen?: string; photoCle?: string; autoliquidation?: boolean; payeLe?: string };
/** Le formulaire de la feuille d'achat, tel que l'écran l'envoie. */
function feuille(t: Achat) {
  const fd = new FormData();
  const champs = { fournisseur: t.fournisseur, dateAchat: t.date, totalTtc: t.ttc, tauxTva: "20", tvaTicket: t.tva, nature: "materiel", saisie: "main", moyen: t.moyen, photoCle: t.photoCle, payeLe: t.payeLe, autoliquidation: t.autoliquidation ? "20" : undefined };
  for (const [k, v] of Object.entries(champs)) if (v !== undefined) fd.set(k, v);
  return fd;
}
async function acheter(t: Achat): Promise<string> {
  const r = await ajouterAchatAction(feuille(t));
  assert.ok(r.ok, `l'achat chez ${t.fournisseur} est refusé : ${!r.ok ? r.raison : ""}`);
  return r.id;
}
async function composer(ctx: Ctx, du: string, au: string, maintenant: string): Promise<DossierCompose> {
  const r = await composerLeDossier(ctx, { du, au, maintenant: le(maintenant) });
  assert.ok(r.ok, `le dossier ne se compose pas : ${!r.ok ? r.raison : ""}`);
  return r.dossier;
}
async function entreprise(nom: string): Promise<Ctx> {
  const { entreprise: e, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom }, { email: `${nom.replace(/\W/g, "").toLowerCase()}-${Date.now()}@t.test` });
  process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;
  return { utilisateurId, entrepriseId: e.id };
}
const aPayer = async (ctx: Ctx) => (await facturesAPayer(ctx)).map((t) => t.id);
const NOVEMBRE = ["2026-11-01", "2026-11-30", "2026-12-02"] as const;
const DECEMBRE = ["2026-12-01", "2026-12-31", "2027-01-03"] as const;
const CLAIRE = "claire@cabinet.test";

/** Le dossier arrêté relu, comme son écran et sa comptable le relisent. */
async function relu(ctx: Ctx, du: string) {
  const dossiers = await listerDossiers(ctx);
  const arrets = dossiers.map((d) => ({ du: d.du, au: d.au, arreteLe: d.arreteLe, parLaPiece: true }));
  const d = arrets.find((x) => x.du === du);
  assert.ok(d, `le dossier du ${du} n'est pas arrêté`);
  return (await releveDuDossier(ctx, fenetreDuDossierRange(d, arrets))).lignes.map((l) => [l.id, l.jour, l.montant, l.libelle, l.attente, l.justifieLe?.toISOString() ?? null]);
}

async function main() {
  await nettoyerBase();
  const ctx = await entreprise("Atelier A Payer");
  const facture = await enregistrerObjet(dossierDesTickets(ctx.entrepriseId), readFileSync("public/apple-touch-icon.png"), ".png", "image/png");

  // ─── La facture entre, sans être payée ────────────────────────────────────
  await test("« Pas encore payé » se refuse sans total, et sous une facture autoliquidée", async () => {
    // La feuille exige un total ; un ticket d'avant peut n'en porter aucun, et c'est sous lui que « Payé par » se demande.
    const sansTotal = await creerAchatTva(ctx, { dateAchat: "2026-11-08", fournisseur: "Sans total", totalTtc: null, tauxTva: 20, tvaTicket: 3, nature: "autre", saisie: "main" });
    assert.deepEqual(await direLePaiementAction(sansTotal!.id, "pas_encore"), { ok: false, raison: "Écrivez son total, c'est ce qu'il reste à payer." });
    assert.ok((await supprimerAchatTva(ctx, sansTotal!.id)).ok);
    assert.deepEqual(await ajouterAchatAction(feuille({ fournisseur: "Élagage Sud", date: "2026-11-10", ttc: "480", moyen: "pas_encore", autoliquidation: true })), {
      ok: false,
      raison: "Une facture autoliquidée se note le jour où vous la payez.",
    });
    assert.deepEqual(await listerAchatsTva(ctx, NOVEMBRE[0], NOVEMBRE[1]), []);
  });

  const pointP = await acheter({ fournisseur: "Point P", date: "2026-11-10", ttc: "480", tva: "80", moyen: "pas_encore", photoCle: facture.storageKey });
  const carte = await acheter({ fournisseur: "Kiloutou", date: "2026-11-12", ttc: "60", tva: "10", moyen: "carte" });

  await test("elle est « À payer », sa TVA compte, et la question « Payé par » ne revient pas", async () => {
    assert.deepEqual(await aPayer(ctx), [pointP]);
    assert.equal(await totalTvaDeductible(ctx, NOVEMBRE[0], NOVEMBRE[1]), 90);
    assert.deepEqual([...(await achatsAuPayeParADemander(ctx, NOVEMBRE[0], NOVEMBRE[1]))], []);
    assert.deepEqual(await direLePaiementAction(pointP, "carte"), { ok: false, raison: "Son paiement est déjà dit." });
  });

  let pdfDeNovembre = "";
  await test("le dossier l'écrit comme une somme due : sa charge et sa TVA, le fournisseur ouvert, rien à la banque", async () => {
    const d = await composer(ctx, ...NOVEMBRE);
    assert.equal(d.enAttente, 0, "elle bloque l'arrêt");
    const fec = lireFec(d.fec);
    assert.deepEqual(fautesDeFormat(d.fec, NOVEMBRE[0], NOVEMBRE[1]), []);
    assert.equal(solde(fec, "401", (l) => l.CompAuxLib === "Point P"), -480);
    assert.equal(solde(fec, "401", (l) => l.CompAuxLib === "Kiloutou"), 0);
    assert.equal(solde(fec, "44566"), 90);
    assert.equal(solde(fec, "512"), -60);
    pdfDeNovembre = serre(await texteDuPdf(d.pdf));
    assert.ok(pdfDeNovembre.includes("Pasencorepayé"), "le PDF ne dit pas qu'elle reste à payer");
    assert.ok(!d.feuilles.some((f) => f.nom === "Factures payées"));
  });

  assert.ok((await arreterLeDossier(ctx, { du: NOVEMBRE[0], au: NOVEMBRE[1], maintenant: le(NOVEMBRE[2]) })).ok, "une facture à payer empêche l'arrêt");
  const novembreAvant = await relu(ctx, NOVEMBRE[0]);
  const lienN = await creerLienComptable(ctx, (await listerDossiers(ctx)).find((d) => d.du === NOVEMBRE[0])!.id, new Date());
  assert.ok(lienN.ok);
  const jetonN = (lienN as { jeton: string }).jeton;
  assert.ok((await poserVerdictParJeton(jetonN, pointP, "valide", null)).ok);

  // ─── « Je l'ai payée » ────────────────────────────────────────────────────
  await test("arrêtée avec novembre, elle reste « À payer » ; une date, un moyen, une adresse ou une entreprise fausse se refusent", async () => {
    assert.deepEqual(await aPayer(ctx), [pointP]);
    assert.deepEqual(await payerLaFactureAction(pointP, "virement", "2026-11-09"), { ok: false, raison: "Le paiement ne peut pas précéder l'achat, du 10 novembre." });
    assert.deepEqual(await payerLaFactureAction(pointP, "virement", "2999-01-01"), { ok: false, raison: "Ce jour n'est pas encore passé." });
    assert.deepEqual(await payerLaFactureAction(pointP, "virement", "demain"), { ok: false, raison: "La date du paiement n'est pas lisible." });
    assert.equal((await payerLaFactureAction(pointP, "pas_encore", "2026-12-05")).ok, false);
    assert.equal((await payerLaFactureAction(pointP, "troc", "2026-12-05")).ok, false);
    assert.deepEqual(await payerLaFactureAction("pas-un-uuid", "virement", "2026-12-05"), { ok: false, raison: "Cet achat n'existe plus." });
    assert.deepEqual(await payerLaFactureAction(carte, "virement", "2026-12-05"), { ok: false, raison: "Son paiement est déjà dit." });
    await entreprise("Atelier Voisin");
    assert.deepEqual(await payerLaFactureAction(pointP, "virement", "2026-12-05"), { ok: false, raison: "Cet achat n'existe plus." });
    process.env.AUTH_TEST_UTILISATEUR_ID = ctx.utilisateurId;
    assert.deepEqual(await aPayer(ctx), [pointP], "un refus l'a payée");
  });

  await test("« Je l'ai payée » : elle quitte « À payer », une fois pour toutes, et novembre ne bouge pas", async () => {
    assert.deepEqual(await payerLaFactureAction(pointP, "virement", "2026-12-05"), { ok: true });
    assert.deepEqual(await aPayer(ctx), []);
    assert.deepEqual(await payerLaFactureAction(pointP, "carte", "2026-12-06"), { ok: false, raison: "Son paiement est déjà dit." });
    assert.deepEqual(await relu(ctx, NOVEMBRE[0]), novembreAvant, "le dossier arrêté se relit autrement que son PDF");
    assert.equal((await dossierParJeton(jetonN))!.lignes.find((l) => l.id === pointP)?.verification.etat, "valide", "l'achat validé revient à vérifier");
    assert.equal(await totalTvaDeductible(ctx, NOVEMBRE[0], NOVEMBRE[1]), 90);
    assert.equal(await totalTvaDeductible(ctx, DECEMBRE[0], DECEMBRE[1]), 0, "sa TVA compte deux fois");
    assert.equal((await supprimerAchatTva(ctx, pointP)).ok, false);
  });

  await test("décembre écrit son paiement, sans charge ni TVA, avec sa facture à côté", async () => {
    const d = await composer(ctx, ...DECEMBRE);
    const fec = lireFec(d.fec);
    assert.deepEqual(fautesDeFormat(d.fec, DECEMBRE[0], DECEMBRE[1]), []);
    assert.deepEqual(fec.map((l) => [l.JournalCode, l.CompteNum, l.CompAuxLib, l.debit, l.credit, l.EcritureDate]), [
      ["BQ", "401", "Point P", 480, 0, "20261205"],
      ["BQ", "512", "", 0, 480, "20261205"],
    ]);
    const pdf = serre(await texteDuPdf(d.pdf));
    assert.ok(pdf.includes(serre("Payé par virement, achat du 10/11/2026")), "le PDF ne dit pas de quelle facture");
    assert.ok(pdf.includes(serre("Le paiement d'un achat écrit dans un dossier d'avant : il solde son fournisseur.")));
    assert.ok(pdf.includes(serre("Voir la photo")), "sa facture n'est pas à côté du paiement");
    assert.deepEqual(onglet(d, "Factures payées")[1], ["A 003", "2026-12-05", "Point P", "2026-11-10", "Payé par virement, achat du 10/11/2026", "401", 480, onglet(d, "Factures payées")[1]![7]]);
    assert.equal(onglet(d, "Achats").length, 2, "elle est rangée comme un achat de décembre");
    assert.equal(onglet(d, "Banque").length, 2, "elle est rangée comme une ligne de banque");
  });

  await test("le relevé d'un mois dit la même chose : due en novembre, un paiement en décembre, sans catégorie à y choisir", async () => {
    const mois = async (du: string, au: string) => (await releveDesJours(ctx, du, au)).lignes.filter((l) => l.id === pointP).map((l) => [l.jour, l.paiementAPart]);
    assert.deepEqual(await mois(NOVEMBRE[0], NOVEMBRE[1]), [["2026-11-10", "a-payer"]]);
    assert.deepEqual(await mois(DECEMBRE[0], DECEMBRE[1]), [["2026-12-05", "paye"]], "décembre propose de ranger un achat déjà rangé en novembre");
  });

  // ─── Chez sa comptable ────────────────────────────────────────────────────
  assert.ok((await inviterUnComptable(ctx, { email: CLAIRE, nom: "Claire Martin" }, "http://localhost:3000/comptable/connexion")).ok);
  await demanderUnCodeComptable(CLAIRE, new Date());
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.comptable_email', ${CLAIRE}, true)`);
    await tx.execute(sql`UPDATE codes_comptables SET empreinte = ${empreinteDuCode("424242", CLAIRE, getEnv().authSecret)}`);
  });
  const session = await entrerAvecLeCode(CLAIRE, "424242", new Date());
  assert.ok(session.ok);
  const acces = (await accesDeLEntreprise(ctx)).personnes[0]!.id;

  await test("son dossier en cours montre le paiement et ouvre la facture", async () => {
    const enCours = await dossierEnCoursDuClient(session.jeton, acces);
    assert.ok(enCours && enCours !== "cache");
    const r = rangsDuDossierEnCours(enCours);
    assert.deepEqual(r.achats.map((a) => [a.cle, a.nom, a.situation, a.sansPiece]), [[pointP, "Ticket Point P, payé par virement, achat du 10/11/2026", "Le 5 décembre.", false]]);
    assert.deepEqual(await pieceDuDossierAuCabinet(session.jeton, acces, DOSSIER_EN_COURS, pointP), { cle: facture.storageKey });
  });

  assert.ok((await arreterLeDossier(ctx, { du: DECEMBRE[0], au: DECEMBRE[1], maintenant: le(DECEMBRE[2]) })).ok);
  const decembre = (await listerDossiers(ctx)).find((d) => d.du === DECEMBRE[0])!;

  await test("le .zip de chaque mois porte la facture : l'achat en novembre, le paiement en décembre", async () => {
    const novembre = (await listerDossiers(ctx)).find((d) => d.du === NOVEMBRE[0])!;
    const achats = async (id: string) => (await zipPourLeComptable(session.jeton, acces, id))!.fichiers.filter((f) => f.chemin.startsWith("Achats"));
    assert.deepEqual(await achats(novembre.id), [{ chemin: "Achats et frais/ticket-2026-11-10-point-p.png", cle: facture.storageKey }]);
    assert.deepEqual(await achats(decembre.id), [{ chemin: "Achats et frais/ticket-paye-2026-12-05-point-p.png", cle: facture.storageKey }]);
  });

  // ─── Son paiement rejeté ──────────────────────────────────────────────────
  const lienD = await creerLienComptable(ctx, decembre.id, new Date());
  assert.ok(lienD.ok);
  const jetonD = (lienD as { jeton: string }).jeton;
  const etatD = async () => (await dossierParJeton(jetonD))!.lignes.find((l) => l.id === pointP)?.verification.etat;

  await test("rejeté par sa comptable, le paiement se corrige par la même case, sans quitter son dossier ni rouvrir l'achat", async () => {
    assert.deepEqual(await pieceParJeton(jetonD, pointP), { cle: facture.storageKey, nature: "photo" });
    assert.ok((await poserVerdictParJeton(jetonD, pointP, "rejete", "C'était un chèque")).ok);
    const rejet = (await verificationsDesDossiers(ctx)).find((v) => v.dossierId === decembre.id)!.rejets[0]!;
    assert.deepEqual(carteDeLaLigne(rejet.ligne, [], [], rejet.note).paiement, { id: pointP, dateAchat: "2026-11-10", facture: false, depart: { moyen: "virement", jour: "2026-12-05" } });
    // Le 10 janvier, le paiement sortirait de décembre, que sa comptable vérifie.
    assert.deepEqual(await noterLaFacturePayee(ctx, pointP, { moyen: "cheque", jour: "2027-01-10" }, le("2027-01-20")), { ok: false, raison: "À cette date, il changerait de dossier. Gardez une date du même dossier." });
    assert.deepEqual(await payerLaFactureAction(pointP, "cheque", "2026-12-08"), { ok: true });
    assert.equal(await etatD(), "corrigee");
    assert.deepEqual((await relu(ctx, DECEMBRE[0])).map((l) => [l[1], l[3]]), [["2026-12-08", "Payé par chèque, achat du 10/11/2026"]]);
    assert.deepEqual(await relu(ctx, NOVEMBRE[0]), novembreAvant);
    assert.equal((await dossierParJeton(jetonN))!.lignes.find((l) => l.id === pointP)?.verification.etat, "valide");
  });

  await test("l'achat rejeté se corrige sans redemander son paiement, et son total reste tenu par le dossier qui l'a payé", async () => {
    assert.ok((await poserVerdictParJeton(jetonD, pointP, "valide", null)).ok);
    assert.ok((await poserVerdictParJeton(jetonN, pointP, "rejete", "Quel fournisseur ?")).ok);
    const r = await achatACorrigerAction(pointP);
    assert.ok(r.ok);
    assert.equal((r as { achat: { payeAilleurs: boolean } }).achat.payeAilleurs, true);
    assert.equal((await corrigerAchatAction(pointP, feuille({ fournisseur: "Point P Lyon", date: "2026-11-10", ttc: "500", tva: "80" }))).ok, false);
    assert.deepEqual(await corrigerAchatAction(pointP, feuille({ fournisseur: "Point P Lyon", date: "2026-11-10", ttc: "480", tva: "80", photoCle: facture.storageKey })), { ok: true });
    assert.deepEqual((await relu(ctx, DECEMBRE[0])).map((l) => [l[1], l[2], l[3]]), [["2026-12-08", "480.00", "Payé par chèque, achat du 10/11/2026"]]);
  });

  // ─── Payée dans le même dossier ───────────────────────────────────────────
  const meme = await entreprise("Atelier Meme Mois");
  await test("payée avant l'arrêt : une seule entrée, au jour du paiement, charge et banque ensemble", async () => {
    const id = await acheter({ fournisseur: "Cedeo", date: "2026-11-10", ttc: "480", tva: "80", moyen: "pas_encore" });
    assert.deepEqual(await payerLaFactureAction(id, "especes", "2026-11-25"), { ok: true });
    const d = await composer(meme, ...NOVEMBRE);
    const fec = lireFec(d.fec);
    assert.deepEqual(fautesDeFormat(d.fec, NOVEMBRE[0], NOVEMBRE[1]), []);
    assert.equal(solde(fec, "401"), 0);
    assert.equal(solde(fec, "44566"), 80);
    assert.equal(ecrituresDe(fec, "Cedeo", "HA").length, 3);
    // Sa caisse est vide : tout sort de sa poche.
    assert.equal(solde(fec, "108"), -480);
    assert.ok(serre(await texteDuPdf(d.pdf)).includes(serre("Payé de sa poche, la caisse était vide")));
  });

  // Comme une ligne de banque arrivée en retard (`test-dossiers-comptables-db.ts`) :
  // au dossier suivant, sans que sa date soit maquillée.
  await test("payée en novembre mais dite après son arrêt : son paiement va à décembre, à son vrai jour", async () => {
    const id = await acheter({ fournisseur: "Loxam", date: "2026-11-12", ttc: "120", tva: "20", moyen: "pas_encore" });
    assert.ok((await arreterLeDossier(meme, { du: NOVEMBRE[0], au: NOVEMBRE[1], maintenant: le(NOVEMBRE[2]) })).ok);
    assert.deepEqual(await payerLaFactureAction(id, "carte", "2026-11-28"), { ok: true });
    const d = await composer(meme, ...DECEMBRE);
    assert.deepEqual(fautesDeFormat(d.fec, "2026-11-28", DECEMBRE[1]), []);
    const fec = lireFec(d.fec);
    assert.deepEqual([solde(fec, "401"), solde(fec, "512"), fec.length], [120, -120, 2]);
    assert.equal(onglet(d, "Factures payées")[1]![1], "2026-11-28");
  });

  // ─── « En double ? » ──────────────────────────────────────────────────────
  const double = await entreprise("Atelier Double");
  await test("la même facture deux fois, l'une à payer, l'autre par carte : celle qui reste est payée, au jour de l'autre", async () => {
    const due = await acheter({ fournisseur: "Point P", date: "2026-11-10", ttc: "480", tva: "80", moyen: "pas_encore" });
    const payee = await acheter({ fournisseur: "Point P", date: "2026-11-10", ttc: "480", tva: "80", moyen: "carte" });
    assert.deepEqual(await trancherLeDoubleAction(payee, due, "la_meme"), { ok: true });
    const restent = await listerAchatsTva(double, NOVEMBRE[0], NOVEMBRE[1]);
    assert.deepEqual(restent.map((a) => a.id), [due]);
    assert.deepEqual(await aPayer(double), []);
    const fec = lireFec((await composer(double, ...NOVEMBRE)).fec);
    assert.deepEqual([solde(fec, "401"), solde(fec, "512"), solde(fec, "44566")], [0, -480, 80]);
  });

  // ─── La banque la paie ────────────────────────────────────────────────────
  const banque = await entreprise("Atelier Banque");
  await test("sa ligne de banque arrive un mois après : le Check up la propose, il ne décide pas ; à quelques jours, il la relie", async () => {
    const loin = await acheter({ fournisseur: "Point P", date: "2026-11-01", ttc: "480", tva: "80", moyen: "pas_encore" });
    const pres = await acheter({ fournisseur: "Cedeo", date: "2026-12-01", ttc: "96", tva: "16", moyen: "pas_encore" });
    await ajouterMouvements(banque, [ligneBanque("b1", "2026-12-05", "480.00", "sortie", "VIR POINT P"), ligneBanque("b2", "2026-12-03", "96.00", "sortie", "CB CEDEO")]);
    const bilan = await appliquerCheckUp(banque, await dossierEnCours(banque, le("2026-12-10")));
    const ligneLoin = await ligneDe(banque, "VIR POINT P", "2026-12-01", "2026-12-31");
    const lignePres = await ligneDe(banque, "CB CEDEO", "2026-12-01", "2026-12-31");
    assert.deepEqual(bilan.relies, [lignePres.id]);
    assert.deepEqual([...bilan.choix], [[ligneLoin.id, [loin]]]);
    assert.deepEqual(await aPayer(banque), [loin], `${pres} payée par sa ligne reste à payer`);
  });

  await test("« Je l'ai payée », dite le lendemain du débit : sa ligne déjà là la rejoint, et rien ne se compte deux fois", async () => {
    const [loin] = await aPayer(banque);
    assert.deepEqual(await payerLaFactureAction(loin!, "virement", "2026-12-06"), { ok: true });
    const ligne = await ligneDe(banque, "VIR POINT P", "2026-12-01", "2026-12-31");
    assert.equal(ligne.ticket?.id, loin);
    const d = await composer(banque, "2026-11-01", "2026-12-31", "2027-01-03");
    const fec = lireFec(d.fec);
    assert.deepEqual(fautesDeFormat(d.fec, "2026-11-01", "2026-12-31"), []);
    assert.deepEqual([solde(fec, "401"), solde(fec, "512"), solde(fec, "44566")], [0, -576, 96]);
  });

  await test("la base refuse d'elle-même une facture à la fois payée et à payer, ou payée avant sa date", async () => {
    const id = await acheter({ fournisseur: "Base", date: "2026-12-10", ttc: "12", tva: "2", moyen: "pas_encore" });
    const forcer = (champs: string) => withEntreprise(banque.utilisateurId, banque.entrepriseId, (tx) => tx.execute(sql.raw(`UPDATE achats_tva SET ${champs} WHERE id = '${id}'`)));
    await assert.rejects(forcer("moyen_paiement = 'carte'"));
    await assert.rejects(forcer("a_payer = false, moyen_paiement = 'carte', paye_le = '2026-12-01', paye_note_le = now()"));
    await assert.rejects(forcer("a_payer = false, paye_le = '2026-12-12', paye_note_le = now()"));
    assert.deepEqual(await noterLaFacturePayee(banque, id, { moyen: "carte", jour: "2027-01-15" }, le("2027-01-20")), { ok: true });
  });

  console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
  await fermerLimiteur();
  await pool.end();
  if (failed > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  await fermerLimiteur();
  await pool.end();
  process.exit(1);
});
