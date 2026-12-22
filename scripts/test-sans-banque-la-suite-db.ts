import assert from "node:assert/strict";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { ajouterMouvements, enregistrerLiaison } from "../src/server/repositories/banque";
import { appliquerCheckUp, etatDuDossier, facturesRecuesLibres, pieceDuPatron, relierTicket, releveDesJours, releveDuDossier, ticketsLibres } from "../src/server/repositories/pour-mon-comptable";
import { creerSociete, getDevisRecu, poserTotauxDuDevisRecu } from "../src/server/repositories/fournisseurs-partenaires";
import { deposerDevisRecuAction, taperLesTotauxAction } from "../src/app/reglages/fournisseurs/actions";
import { totauxATaper } from "../src/lib/achat-tva";
import { enregistrerObjet, lireObjet } from "../src/server/storage";
import { _reinitialiserFabriqueLLM } from "../src/server/ai/providers/llm/fabrique";
import { lendemain, resumerPeriodes, titreDeLaPiece } from "../src/lib/pour-mon-comptable";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { dossierEnCours, listerDossiers } from "../src/server/repositories/dossiers-comptables";
import { creerLienComptable, dossierParJeton, poserVerdictParJeton, verificationsDesDossiers } from "../src/server/repositories/verification-comptable";
import { carteDeLaLigne } from "../src/app/termines/comptable/a-regarder";
import { arreterLeDossier, composerLeDossier, type DossierCompose } from "../src/server/dossier-comptable";
import { achatsAuPayeParADemander, achatsEnDoubleDeLaPeriode, creerAchatTva, dossierDesTickets, listerAchatsTva, supprimerAchatTva, totalTvaDeductible } from "../src/server/repositories/achats-tva";
import { achatACorrigerAction, ajouterAchatAction, corrigerAchatAction, direLePaiementAction, joindrePhotoAchatAction, noterPaiementAction, soldeFactureAction, rangerPhotoSeuleAction, rangerTicketAction, trancherLeDoubleAction } from "../src/app/termines/tva/actions";
import { photoDeTicket } from "./_photo-de-ticket";
import { recuLePaiementAction } from "../src/app/chantiers/[id]/facture/actions";
import { facturesAvecPaiements } from "../src/server/repositories/paiements-facture";
import { confirmerEntreeAction, joindreFactureAction, poserCategorieAction } from "../src/app/termines/comptable/actions";
import { fermerLimiteur } from "../src/server/rate-limit";
import { eq } from "drizzle-orm";
import { pool } from "../src/server/db/client";
import { achatsTva } from "../src/server/db/schema";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { jourIso } from "../src/lib/jour";
import { nettoyerBase } from "./_test-db";
import { ecrituresDe, le, ligneBanque, ligneDe, lireFec, solde, totalAu, vendre, type Ctx, type LigneFec } from "./_simulation-du-dossier";

// ═══════════════════════════════════════════════════════════════════════════
// SANS BANQUE, LA SUITE
// ═══════════════════════════════════════════════════════════════════════════
//
// Ses choix du 21 décembre 2026 sur la planche
// `appli/soignee/sans-banque-suite.html`, chacun par la porte qu'il emprunte
// (l'action de l'écran), jamais par une ligne posée à la main :
//   · « Autre » : sans banque, un ticket se range d'un appui dans une
//     catégorie, comme une ligne ; le FEC écrit le compte choisi au lieu du
//     471 d'attente. Un ticket qu'un dossier arrêté a écrit ne se range plus,
//     sauf rejeté par sa comptable, et il lui revient « corrigé ». La ligne
//     de banque qui arrive ensuite garde le choix fait sur son ticket.
//   · « Payé par » : sous un ticket déjà saisi qui ne le dit pas, un appui, et
//     le dossier écrit son paiement. Ni sous celui que sa ligne de banque
//     paie, ni sous celui qu'un dossier arrêté a figé, sauf rejeté.
//   · « Fournisseur » : une facture déposée sur la fiche d'un fournisseur,
//     ses deux totaux lus, rejoint Ma TVA et entre au dossier de son jour par
//     sa pièce, « Facture » ; la ligne de banque qui la paie ensuite paie son
//     achat, sans la recompter.
//   · « Rejeter » : la carte d'un ticket seul rejeté ne lui propose plus de
//     se relier à lui-même ; il se reprend en photo, ou sa feuille se rouvre
//     sur ce qu'il avait écrit. Corrigé, il revient « corrigé » ; sa date ne
//     le fait pas changer de dossier.
//   · Sa plainte du 22 décembre 2026 : un ticket de carburant scanné deux fois
//     sans que rien ne le dise, et un ticket sans « Payé par » entré au
//     dossier. Le second scan pose « En double ? », un achat ne s'enregistre
//     plus sans son paiement, et ce qui attend l'une ou l'autre réponse reste
//     hors des trois fichiers, arrêt compris.
//
// Les attendus sont écrits ici, calculés à la main, jamais repris des
// fonctions qu'ils contrôlent.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => void | Promise<void>) {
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

/** Le formulaire de la feuille d'achat, tel que l'écran l'envoie, pour un ticket « Autre » ou un plein. */
function feuille(t: { fournisseur: string; date: string; ttc: string; tva: string; moyen?: string; nature?: "carburant"; photoCle?: string }) {
  const fd = new FormData();
  fd.set("fournisseur", t.fournisseur);
  fd.set("dateAchat", t.date);
  fd.set("totalTtc", t.ttc);
  fd.set("tauxTva", "20");
  fd.set("tvaTicket", t.tva);
  fd.set("nature", t.nature ?? "autre");
  if (t.nature === "carburant") fd.set("vehicule", "utilitaire");
  fd.set("saisie", t.photoCle ? "scan" : "main");
  if (t.photoCle) fd.set("photoCle", t.photoCle);
  if (t.moyen) fd.set("moyen", t.moyen);
  return fd;
}
async function acheter(t: Parameters<typeof feuille>[0]): Promise<string> {
  const r = await ajouterAchatAction(feuille(t));
  assert.ok(r.ok, `le ticket de ${t.fournisseur} est refusé : ${!r.ok ? r.raison : ""}`);
  return r.id;
}

/** Un ticket déjà en base sans son paiement : enregistré avant sa règle du 22 décembre 2026, la feuille n'en laisse plus passer. */
async function dAvantLaRegle(ctx: Ctx, t: { fournisseur: string; date: string; ttc: number; tva: number; nature?: "carburant"; photoCle?: string }): Promise<string> {
  const a = await creerAchatTva(ctx, { dateAchat: t.date, fournisseur: t.fournisseur, totalTtc: t.ttc, tauxTva: 20, tvaTicket: t.tva, nature: t.nature ?? "autre", vehicule: t.nature ? "utilitaire" : null, saisie: t.photoCle ? "scan" : "main", photoCle: t.photoCle ?? null });
  return a!.id;
}

async function composer(ctx: Ctx, du: string, au: string, maintenant: string): Promise<DossierCompose> {
  const r = await composerLeDossier(ctx, { du, au, maintenant: le(maintenant) });
  assert.ok(r.ok, `le dossier ne se compose pas : ${!r.ok ? r.raison : ""}`);
  return r.dossier;
}

/** Le compte de charge où l'achat d'un fournisseur entre au journal des achats : la ligne au débit qui n'est pas sa TVA. */
function compteDeCharge(fec: LigneFec[], fournisseur: string): string[] {
  const nums = new Set(fec.filter((l) => l.JournalCode === "HA" && l.CompAuxLib === fournisseur).map((l) => l.EcritureNum));
  return [...new Set(fec.filter((l) => l.JournalCode === "HA" && nums.has(l.EcritureNum) && l.debit > 0 && l.CompteNum !== "44566").map((l) => String(l.CompteNum)))];
}

async function main() {
  await nettoyerBase();
  const marque = Date.now();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom: "Atelier La Suite" }, { email: `la-suite-${marque}@t.test` });
  const ctx: Ctx = { utilisateurId, entrepriseId: entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;

  // ─── « Autre » : ranger un ticket seul ───────────────────────────────────
  const kiosque = await acheter({ fournisseur: "Kiosque", date: "2026-11-06", ttc: "60", tva: "10", moyen: "carte" });
  const quincaillerie = await acheter({ fournisseur: "Quincaillerie", date: "2026-11-09", ttc: "24", tva: "4", moyen: "especes" });

  await test("un ticket « Autre » sans catégorie entre au 471 d'attente", async () => {
    const fec = lireFec((await composer(ctx, "2026-11-01", "2026-11-30", "2026-12-02")).fec);
    assert.deepEqual(compteDeCharge(fec, "Kiosque"), ["471"]);
  });

  await test("rangé d'un appui, son relevé dit la catégorie choisie, et le FEC écrit son compte", async () => {
    assert.deepEqual(await poserCategorieAction("ticket", kiosque, "outillage"), { ok: true });
    const r = await releveDesJours(ctx, "2026-11-01", "2026-11-30");
    assert.equal(r.lignes.find((l) => l.ticket?.fournisseur === "Kiosque")?.categorieChoisie, "outillage");
    const fec = lireFec((await composer(ctx, "2026-11-01", "2026-11-30", "2026-12-02")).fec);
    assert.deepEqual(compteDeCharge(fec, "Kiosque"), ["6063"]);
    assert.equal(totalAu(fec.filter((l) => l.JournalCode === "HA"), "6063", "debit"), 50, "le HT du ticket");
    assert.deepEqual(compteDeCharge(fec, "Quincaillerie"), ["471"], "le choix a touché un autre ticket");
  });

  await test("« À classer » rendu, le ticket revient au compte que sa nature dit", async () => {
    assert.deepEqual(await poserCategorieAction("ticket", quincaillerie, "carburant"), { ok: true });
    assert.deepEqual(await poserCategorieAction("ticket", quincaillerie, null), { ok: true });
    const fec = lireFec((await composer(ctx, "2026-11-01", "2026-11-30", "2026-12-02")).fec);
    assert.deepEqual(compteDeCharge(fec, "Quincaillerie"), ["471"]);
  });

  await test("une catégorie de l'argent qui entre, une adresse fausse ou le ticket d'un autre se refusent", async () => {
    assert.deepEqual(await poserCategorieAction("ticket", quincaillerie, "ventes"), { ok: false, raison: "Cette catégorie va à l'argent qui entre." });
    assert.deepEqual(await poserCategorieAction("ticket", "pas-un-uuid", "outillage"), { ok: false, raison: "Cette ligne n'existe pas." });
    const autre = await entreprisesRepo.creerEntreprise({ nom: "Atelier Voisin" }, { email: `voisin-${marque}@t.test` });
    process.env.AUTH_TEST_UTILISATEUR_ID = autre.utilisateurId;
    assert.deepEqual(await poserCategorieAction("ticket", kiosque, "carburant"), { ok: false, raison: "Cet achat n'existe plus." });
    process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;
    const fec = lireFec((await composer(ctx, "2026-11-01", "2026-11-30", "2026-12-02")).fec);
    assert.deepEqual(compteDeCharge(fec, "Kiosque"), ["6063"], "un refus a changé le ticket");
  });

  // ─── Un dossier arrêté ────────────────────────────────────────────────────
  const arret = await arreterLeDossier(ctx, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-02") });
  assert.ok(arret.ok, `novembre ne s'arrête pas : ${!arret.ok ? arret.raison : ""}`);
  const [novembre] = await listerDossiers(ctx);
  const lien = await creerLienComptable(ctx, novembre!.id, new Date());
  assert.ok(lien.ok);
  const jeton = (lien as { jeton: string }).jeton;
  const ARRETE = { ok: false, raison: "Cet achat est dans un dossier arrêté. Il ne change plus, sauf si votre comptable le rejette." };
  const etatDe = async (id: string) => (await dossierParJeton(jeton))!.lignes.find((l) => l.id === id)?.verification.etat;

  await test("un ticket qu'un dossier arrêté a écrit ne se range plus, validé ou non", async () => {
    assert.deepEqual(await poserCategorieAction("ticket", quincaillerie, "outillage"), ARRETE);
    assert.ok((await poserVerdictParJeton(jeton, kiosque, "valide", null)).ok);
    assert.deepEqual(await poserCategorieAction("ticket", kiosque, "carburant"), ARRETE);
  });

  await test("rejeté par sa comptable, il se range, et lui revient « corrigé »", async () => {
    assert.ok((await poserVerdictParJeton(jeton, quincaillerie, "rejete", "Quel compte ?")).ok);
    assert.equal(await etatDe(quincaillerie), "rejete");
    assert.deepEqual(await poserCategorieAction("ticket", quincaillerie, "outillage"), { ok: true });
    assert.equal(await etatDe(quincaillerie), "corrigee");
  });

  // ─── La banque arrive ensuite ─────────────────────────────────────────────
  const station = await acheter({ fournisseur: "Station", date: "2026-12-04", ttc: "72", tva: "12", moyen: "carte" });

  await test("la ligne de banque qui arrive garde le choix fait sur son ticket, son propre choix l'emporte, et « Reprendre celle que dit la pièce » la rend à sa nature", async () => {
    assert.deepEqual(await poserCategorieAction("ticket", station, "carburant"), { ok: true });
    await ajouterMouvements(ctx, [ligneBanque("ls-station", "2026-12-04", "72.00", "sortie", "CB STATION")]);
    const ligne = await ligneDe(ctx, "CB STATION", "2026-12-01", "2026-12-31");
    assert.ok((await relierTicket(ctx, ligne.id, station, "patron")).ok);
    const r = await releveDesJours(ctx, "2026-12-01", "2026-12-31");
    assert.deepEqual(r.lignes.map((l) => [l.origine, l.libelle, l.categorieChoisie]), [["banque", "CB STATION", "carburant"]]);
    let fec = lireFec((await composer(ctx, "2026-12-01", "2026-12-31", "2027-01-02")).fec);
    assert.deepEqual(compteDeCharge(fec, "Station"), ["6061"]);
    assert.deepEqual(await poserCategorieAction("banque", ligne.id, "transport"), { ok: true });
    fec = lireFec((await composer(ctx, "2026-12-01", "2026-12-31", "2027-01-02")).fec);
    assert.deepEqual(compteDeCharge(fec, "Station"), ["6251"]);
    assert.deepEqual(await poserCategorieAction("banque", ligne.id, null), { ok: true });
    fec = lireFec((await composer(ctx, "2026-12-01", "2026-12-31", "2027-01-02")).fec);
    assert.deepEqual(compteDeCharge(fec, "Station"), ["471"], "rendue à la pièce, elle retombe sur le choix fait sur le ticket seul");
  });

  // ─── « Payé par » sous un ticket déjà saisi ───────────────────────────────
  const apres = await entreprisesRepo.creerEntreprise({ nom: "Atelier Payé Par" }, { email: `paye-par-${marque}@t.test` });
  const ctxP: Ctx = { utilisateurId: apres.utilisateurId, entrepriseId: apres.entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = apres.utilisateurId;
  const moreau = await dAvantLaRegle(ctxP, { fournisseur: "Quincaillerie Moreau", date: "2026-11-05", ttc: 84, tva: 14 });
  const cedeo = await dAvantLaRegle(ctxP, { fournisseur: "Cedeo", date: "2026-11-07", ttc: 60, tva: 10 });
  await acheter({ fournisseur: "Point P", date: "2026-11-08", ttc: "120", tva: "20", moyen: "carte" });
  const bigmat = await dAvantLaRegle(ctxP, { fournisseur: "Bigmat", date: "2026-11-10", ttc: 36, tva: 6 });
  await ajouterMouvements(ctxP, [ligneBanque("pp-bigmat", "2026-11-10", "36.00", "sortie", "CB BIGMAT")]);
  assert.ok((await relierTicket(ctxP, (await ligneDe(ctxP, "CB BIGMAT", "2026-11-01", "2026-11-30")).id, bigmat, "patron")).ok);
  const aDemander = async () => [...(await achatsAuPayeParADemander(ctxP, "2026-11-01", "2026-11-30"))].sort();

  await test("« Payé par » se demande sous les tickets qui ne le disent pas, jamais sous celui que sa ligne de banque paie", async () => {
    assert.deepEqual(await aDemander(), [moreau, cedeo].sort());
  });

  await test("sa plainte : un achat ne s'ajoute pas sans « Payé par », et rien ne s'enregistre", async () => {
    assert.deepEqual(await ajouterAchatAction(feuille({ fournisseur: "Station", date: "2026-11-12", ttc: "10", tva: "1,67", nature: "carburant" })), { ok: false, raison: "Dites comment il a été payé." });
    assert.equal((await listerAchatsTva(ctxP, "2026-11-01", "2026-11-30")).length, 4, "l'achat refusé est en base");
  });

  await test("sans son paiement, un ticket n'entre dans aucun des trois fichiers, et le dossier ne s'arrête pas", async () => {
    const d = await composer(ctxP, "2026-11-01", "2026-11-30", "2026-12-02");
    const fec = lireFec(d.fec);
    assert.equal(d.enAttente, 2);
    assert.deepEqual([compteDeCharge(fec, "Quincaillerie Moreau"), compteDeCharge(fec, "Cedeo"), compteDeCharge(fec, "Point P"), compteDeCharge(fec, "Bigmat")], [[], [], ["471"], ["471"]]);
    assert.deepEqual(await arreterLeDossier(ctxP, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-02") }), { ok: false, raison: "2 lignes à justifier avant cette date. Réglez-les d'abord sous « À justifier »." });
    // Le relevé du mois le dit sous lui, et sa carte porte « Payé par » : il se répare d'où il se voit.
    const r = await releveDesJours(ctxP, "2026-11-01", "2026-11-30");
    const attend = r.lignes.filter((l) => l.attente !== null);
    assert.deepEqual(attend.map((l) => [l.id, l.libelle, l.attente]).sort(), [[moreau, "Paiement non dit", { paiement: true, double: null }], [cedeo, "Paiement non dit", { paiement: true, double: null }]].sort());
    assert.deepEqual(carteDeLaLigne(attend[0]!, [], []).attente, { paiement: true, double: null });
    assert.deepEqual(await etatDuDossier(ctxP, await dossierEnCours(ctxP, le("2026-11-30"))), { texte: "2 à justifier", ton: "rouge" });
  });

  await test("dit d'un appui, le dossier écrit son paiement, et la question disparaît", async () => {
    assert.deepEqual(await direLePaiementAction(moreau, "cheque"), { ok: true });
    const fec = lireFec((await composer(ctxP, "2026-11-01", "2026-11-30", "2026-12-02")).fec);
    assert.equal(solde(fec, "401", (l) => l.CompAuxLib === "Quincaillerie Moreau"), 0);
    assert.equal(totalAu(ecrituresDe(fec, "Quincaillerie Moreau", "BQ"), "512", "credit"), 84);
    assert.deepEqual(await aDemander(), [cedeo]);
  });

  await test("déjà dit, payé par sa ligne, inconnu ou d'une autre entreprise, il se refuse et rien ne change", async () => {
    assert.deepEqual(await direLePaiementAction(moreau, "especes"), { ok: false, raison: "Son paiement est déjà dit." });
    assert.deepEqual(await direLePaiementAction(bigmat, "carte"), { ok: false, raison: "Son paiement est déjà dit." });
    assert.deepEqual(await direLePaiementAction(cedeo, "bitcoin"), { ok: false, raison: "Ce moyen de paiement n'est pas connu." });
    assert.deepEqual(await direLePaiementAction(cedeo, ""), { ok: false, raison: "Choisissez comment il a été payé." });
    process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;
    assert.deepEqual(await direLePaiementAction(cedeo, "carte"), { ok: false, raison: "Cet achat n'existe plus." });
    process.env.AUTH_TEST_UTILISATEUR_ID = apres.utilisateurId;
    const fec = lireFec((await composer(ctxP, "2026-11-01", "2026-11-30", "2026-12-02")).fec);
    assert.equal(solde(fec, "401", (l) => l.CompAuxLib === "Quincaillerie Moreau"), 0);
    assert.deepEqual(await aDemander(), [cedeo], "un refus a dit un paiement");
  });

  // Un dossier arrêté avant sa règle du 22 décembre 2026 pouvait porter un
  // ticket sans son paiement : celui-ci, arrêté payé par carte, redevient muet.
  assert.deepEqual(await direLePaiementAction(cedeo, "carte"), { ok: true });
  const arretP = await arreterLeDossier(ctxP, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-02") });
  assert.ok(arretP.ok, `novembre ne s'arrête pas : ${!arretP.ok ? arretP.raison : ""}`);
  const lienP = await creerLienComptable(ctxP, (await listerDossiers(ctxP))[0]!.id, new Date());
  assert.ok(lienP.ok);
  const jetonP = (lienP as { jeton: string }).jeton;

  const rendus = await withEntreprise(ctxP.utilisateurId, ctxP.entrepriseId, (tx) => tx.update(achatsTva).set({ moyenPaiement: null }).where(eq(achatsTva.id, cedeo)).returning({ id: achatsTva.id }));
  assert.equal(rendus.length, 1, "le ticket n'est pas redevenu muet : la suite ne mesure rien");

  await test("un ticket qu'un dossier arrêté a écrit sans son paiement ne le demande plus, sauf rejeté, et revient « corrigé »", async () => {
    assert.deepEqual(await aDemander(), []);
    assert.deepEqual((await releveDesJours(ctxP, "2026-11-01", "2026-11-30")).lignes.filter((l) => l.attente !== null), [], "le dossier arrêté se relit autrement que son PDF");
    assert.deepEqual(await direLePaiementAction(cedeo, "carte"), ARRETE);
    assert.ok((await poserVerdictParJeton(jetonP, cedeo, "rejete", "Payé comment ?")).ok);
    assert.deepEqual(await aDemander(), [cedeo]);
    assert.deepEqual(await direLePaiementAction(cedeo, "carte"), { ok: true });
    assert.equal((await dossierParJeton(jetonP))!.lignes.find((l) => l.id === cedeo)?.verification.etat, "corrigee");
    assert.deepEqual(await aDemander(), []);
  });

  // ─── Un ticket seul rejeté, dans Mes dossiers ─────────────────────────────
  const corrige = await entreprisesRepo.creerEntreprise({ nom: "Atelier Corrigé" }, { email: `corrige-${marque}@t.test` });
  const ctxC: Ctx = { utilisateurId: corrige.utilisateurId, entrepriseId: corrige.entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = corrige.utilisateurId;
  const moreauC = await acheter({ fournisseur: "Quincaillerie Moreau", date: "2026-11-12", ttc: "84", tva: "14", moyen: "carte" });
  const kiloutou = await acheter({ fournisseur: "Kiloutou", date: "2026-11-14", ttc: "60", tva: "10", moyen: "carte" });
  const arretC = await arreterLeDossier(ctxC, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-02") });
  assert.ok(arretC.ok, `novembre ne s'arrête pas : ${!arretC.ok ? arretC.raison : ""}`);
  const lienC = await creerLienComptable(ctxC, (await listerDossiers(ctxC))[0]!.id, new Date());
  assert.ok(lienC.ok);
  const jetonC = (lienC as { jeton: string }).jeton;
  const etatC = async (id: string) => (await dossierParJeton(jetonC))!.lignes.find((l) => l.id === id)?.verification.etat;
  const achatC = async (id: string) => (await listerAchatsTva(ctxC, "2026-11-01", "2026-11-30")).find((x) => x.id === id);
  const photo = `${dossierDesTickets(ctxC.entrepriseId)}/moreau.jpg`;

  await test("avant son rejet, un ticket d'un dossier arrêté ne se corrige ni ne prend de photo", async () => {
    assert.deepEqual(await corrigerAchatAction(kiloutou, feuille({ fournisseur: "Kiloutou", date: "2026-11-14", ttc: "96", tva: "16", moyen: "carte" })), ARRETE);
    assert.deepEqual(await joindrePhotoAchatAction(moreauC, photo, null), ARRETE);
    assert.equal((await achatC(kiloutou))?.totalTtc, "60.00");
  });

  assert.ok((await poserVerdictParJeton(jetonC, moreauC, "rejete", "Il manque la photo du ticket")).ok);
  assert.ok((await poserVerdictParJeton(jetonC, kiloutou, "rejete", "Le ticket dit 96 €")).ok);

  await test("rejeté, sa carte ne lui propose plus de se relier à lui-même", async () => {
    const [v] = await verificationsDesDossiers(ctxC);
    const rejet = v!.rejets.find((r) => r.ligne.id === moreauC)!;
    const libres = await ticketsLibres(ctxC, "2026-11-01", "2026-11-30");
    assert.ok(libres.some((t) => t.id === moreauC), "le contrôle ne mesure rien : le ticket ne se proposerait pas");
    const carte = carteDeLaLigne(rejet.ligne, libres.filter((t) => t.id === moreauC), [], rejet.note);
    assert.deepEqual([carte.genre, carte.tickets, carte.rejet], ["ticket", [], "Il manque la photo du ticket"]);
  });

  await test("« Prendre le ticket en photo » : la photo le rejoint, et il revient « corrigé »", async () => {
    assert.deepEqual(await joindrePhotoAchatAction(moreauC, `entreprises/${ctx.entrepriseId}/tickets/moreau.jpg`, null), { ok: false, raison: "Cette photo de ticket n'est pas reconnue." });
    assert.equal(await pieceDuPatron(ctxC, moreauC), null);
    assert.deepEqual(await joindrePhotoAchatAction(moreauC, photo, null), { ok: true });
    assert.deepEqual(await pieceDuPatron(ctxC, moreauC), { cle: photo, nature: "photo" });
    assert.equal(await etatC(moreauC), "corrigee");
  });

  await test("reprise une seconde fois, l'ancienne photo part dans la file à purger, et seule elle", async () => {
    const seconde = `${dossierDesTickets(ctxC.entrepriseId)}/moreau-2.jpg`;
    assert.deepEqual(await joindrePhotoAchatAction(moreauC, seconde, null), { ok: true });
    assert.deepEqual(await pieceDuPatron(ctxC, moreauC), { cle: seconde, nature: "photo" });
    const { rows } = await pool.query<{ storage_key: string }>("SELECT storage_key FROM fichiers_a_purger WHERE storage_key LIKE $1", [`${dossierDesTickets(ctxC.entrepriseId)}/%`]);
    assert.deepEqual(rows.map((r) => r.storage_key), [photo], "l'ancienne photo reste orpheline dans le stockage");
  });

  await test("la photo d'un ticket déjà saisi se range sans être lue : aucune lecture d'IA pour rien", async () => {
    let lectures = 0;
    _reinitialiserFabriqueLLM({
      nom: "compteur de lectures",
      genererTexte: async () => ({ succes: true, texte: "" }),
      lireImages: async () => {
        lectures++;
        return { succes: true, texte: "{}" };
      },
    });
    try {
      const fd = new FormData();
      fd.set("ticket", new File([new Uint8Array(await photoDeTicket())], "ticket.jpg", { type: "image/jpeg" }));
      const r = await rangerPhotoSeuleAction(fd);
      assert.ok(r.ok, `la photo n'est pas rangée : ${!r.ok ? r.raison : ""}`);
      assert.equal(lectures, 0, "la photo a été lue, et sa lecture jetée");
      await rangerTicketAction(fd);
      assert.ok(lectures > 0, "le compteur ne voit pas les lectures : il ne mesure rien");
    } finally {
      _reinitialiserFabriqueLLM(null);
    }
  });

  await test("« Corriger le ticket » : sa feuille se rouvre sur ce qu'il avait écrit", async () => {
    const r = await achatACorrigerAction(kiloutou);
    assert.ok(r.ok);
    const a = (r as { achat: Record<string, unknown> }).achat;
    assert.deepEqual([a.fournisseur, a.dateAchat, a.totalTtc, a.tvaTicket, a.nature, a.moyenPaiement], ["Kiloutou", "2026-11-14", "60.00", "10.00", "autre", "carte"]);
  });

  await test("corrigé, ses chiffres se recalculent par la règle de l'ajout, et il revient « corrigé »", async () => {
    assert.deepEqual(await corrigerAchatAction(kiloutou, feuille({ fournisseur: "Kiloutou", date: "2026-11-16", ttc: "96", tva: "16", moyen: "cheque" })), { ok: true });
    const a = await achatC(kiloutou);
    assert.deepEqual([a?.dateAchat, a?.totalTtc, a?.tvaDeductible], ["2026-11-16", "96.00", "16.00"]);
    assert.equal(await etatC(kiloutou), "corrigee");
  });

  await test("corrigé sans « Payé par », il se refuse comme à l'ajout", async () => {
    assert.deepEqual(await corrigerAchatAction(kiloutou, feuille({ fournisseur: "Kiloutou", date: "2026-11-16", ttc: "96", tva: "16" })), { ok: false, raison: "Dites comment il a été payé." });
  });

  await test("à une date d'un autre dossier, un nombre négatif, ou d'une autre entreprise, la correction se refuse", async () => {
    assert.deepEqual(await corrigerAchatAction(kiloutou, feuille({ fournisseur: "Kiloutou", date: "2026-12-03", ttc: "96", tva: "16", moyen: "carte" })), { ok: false, raison: "À cette date, il changerait de dossier. Gardez une date du même dossier." });
    assert.equal((await corrigerAchatAction(kiloutou, feuille({ fournisseur: "Kiloutou", date: "2026-11-16", ttc: "-96", tva: "16" }))).ok, false);
    process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;
    assert.deepEqual(await achatACorrigerAction(kiloutou), { ok: false, raison: "Cet achat n'existe plus." });
    assert.deepEqual(await corrigerAchatAction(kiloutou, feuille({ fournisseur: "Kiloutou", date: "2026-11-16", ttc: "1", tva: "0" })), { ok: false, raison: "Cet achat n'existe plus." });
    process.env.AUTH_TEST_UTILISATEUR_ID = corrige.utilisateurId;
    const a = await achatC(kiloutou);
    assert.deepEqual([a?.dateAchat, a?.totalTtc], ["2026-11-16", "96.00"], "un refus a changé le ticket");
  });

  // ─── « Fournisseur » : sa facture entre aux achats ────────────────────────
  // Déposée sur la fiche du fournisseur, lue (un faux lecteur rend ses deux
  // totaux, comme l'IA chez lui) : elle rejoint Ma TVA, entre au dossier de
  // son jour par sa pièce, et la ligne de banque qui la paie ensuite ne la
  // recompte pas.
  const fournisseurs = await entreprisesRepo.creerEntreprise({ nom: "Atelier Fournisseur" }, { email: `fournisseur-${marque}@t.test` });
  const ctxF: Ctx = { utilisateurId: fournisseurs.utilisateurId, entrepriseId: fournisseurs.entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = fournisseurs.utilisateurId;
  let lu = { total_ht: "1041.67", total_ttc: "1250.00" };
  _reinitialiserFabriqueLLM({
    nom: "lecteur de la suite",
    genererTexte: async () => ({ succes: true, texte: "" }),
    lireImages: async () => ({ succes: true, texte: JSON.stringify({ lignes: [], ...lu }) }),
  });
  const papier = await PDFDocument.create();
  papier.addPage([300, 300]).drawText("Facture", { x: 40, y: 200, size: 18, font: await papier.embedFont(StandardFonts.Helvetica) });
  const pdf = await papier.save();
  const deposer = async (societeId: string, nom: string) => {
    const fd = new FormData();
    fd.set("societeId", societeId);
    fd.set("genre", "facture");
    fd.set("nom", nom);
    fd.set("fichier", new File([pdf], `${nom}.pdf`, { type: "application/pdf" }));
    const r = await deposerDevisRecuAction(fd);
    assert.ok(r.ok, `la facture « ${nom} » n'est pas gardée : ${!r.ok ? r.raison : ""}`);
    return r.devisId;
  };
  const pepiniere = await creerSociete(ctxF, "fournisseur", "Pépinière des Coteaux");
  const arbustes = await deposer(pepiniere.id, "Arbustes");
  const [achat] = await listerAchatsTva(ctxF, "2000-01-01", "2100-12-31");
  assert.ok(achat, "la facture déposée n'est pas entrée aux achats : la suite ne mesure rien");
  const jour = achat.dateAchat;
  const mois = `${jour.slice(0, 8)}01`;
  const ensuite = lendemain(jour);

  await test("déposée sur la fiche, ses deux totaux lus, elle rejoint Ma TVA à son jour, et sa TVA compte", async () => {
    const achats = await listerAchatsTva(ctxF, "2000-01-01", "2100-12-31");
    assert.equal(achats.length, 1, "la facture n'est pas entrée aux achats");
    assert.deepEqual([achats[0]!.fournisseur, achats[0]!.totalTtc, achats[0]!.tvaDeductible, achats[0]!.facture], ["Pépinière des Coteaux", "1250.00", "208.33", true]);
    assert.equal(await totalTvaDeductible(ctxF, mois, jour), 208.33);
    assert.ok((await achatsAuPayeParADemander(ctxF, mois, jour)).has(achats[0]!.id), "« Payé par » ne se demande pas sous elle");
  });

  await test("sans banque, son paiement dit, le dossier l'écrit à son jour, en matériaux et plants avec sa TVA, et la dit « Facture »", async () => {
    assert.equal((await composer(ctxF, mois, jour, ensuite)).enAttente, 1, "sans son paiement, elle entre au dossier");
    assert.deepEqual(await direLePaiementAction(achat.id, "virement"), { ok: true });
    const fec = lireFec((await composer(ctxF, mois, jour, ensuite)).fec);
    assert.deepEqual(compteDeCharge(fec, "Pépinière des Coteaux"), ["601"]);
    const ha = ecrituresDe(fec, "Pépinière des Coteaux", "HA");
    assert.deepEqual([totalAu(ha, "601", "debit"), totalAu(ha, "44566", "debit")], [1041.67, 208.33]);
    assert.ok(ha.every((l) => l.EcritureDate === jour.replaceAll("-", "")), "elle n'est pas écrite à son jour");
    const r = await releveDesJours(ctxF, mois, jour);
    const entree = r.lignes.find((l) => l.ticket?.fournisseur === "Pépinière des Coteaux");
    assert.ok(entree, "elle n'entre pas au relevé");
    assert.equal(titreDeLaPiece(entree), "Facture Pépinière des Coteaux");
  });

  await test("payée d'un autre montant, le Check up ne la trouve pas, et elle reste parmi les factures rangées tant qu'aucune ligne ne la paie", async () => {
    // Un escompte de 1 % : aucun Check up ne la relie, « Ou une facture déjà
    // rangée » (chaque carte d'une sortie) reste le seul geste qui la joint.
    await ajouterMouvements(ctxF, [ligneBanque("pep-virement", jour, "1237.50", "sortie", "VIR PEPINIERE DES COTEAUX")]);
    const bilan = await appliquerCheckUp(ctxF, { du: mois, au: jour, debut: null, apres: null, jusqua: null });
    assert.equal(bilan.relies.length, 0, "le Check up a relié une facture d'un autre montant");
    assert.ok((await facturesRecuesLibres(ctxF)).some((f) => f.id === arbustes), "entrée aux achats, elle ne se joint plus à un virement d'un autre montant ou d'un autre jour");
  });

  await test("la ligne de banque qui la paie, jointe à la facture malgré l'écart, paie son achat sans la recompter", async () => {
    const ligne = await ligneDe(ctxF, "VIR PEPINIERE DES COTEAUX", mois, jour);
    assert.equal((await joindreFactureAction(ligne.id, arbustes)).ok, false, "l'écart passe sans son accord");
    assert.deepEqual(await joindreFactureAction(ligne.id, arbustes, true), { ok: true });
    const apres = await ligneDe(ctxF, "VIR PEPINIERE DES COTEAUX", mois, jour);
    assert.deepEqual([apres.justification, apres.ticket?.id], ["ticket", achat.id], "la ligne ne paie pas l'achat");
    const fec = lireFec((await composer(ctxF, mois, jour, ensuite)).fec);
    // L'écart accepté s'écrit au payé, TVA au prorata (`montantsDeLaLigne`) : une seule dépense, de 1 237,50 €.
    const ha = fec.filter((l) => l.JournalCode === "HA");
    const charges = ha.filter((l) => l.CompteNum !== "44566" && l.debit > 0);
    assert.deepEqual([charges.length, totalAu(charges, "601", "debit"), totalAu(ha, "44566", "debit")], [1, 1031.25, 206.25], "la dépense est comptée deux fois");
    assert.ok(!(await facturesRecuesLibres(ctxF)).some((f) => f.id === arbustes), "payée, elle se propose encore à une autre ligne");
  });

  await test("un seul total lu, ou une autre entreprise : aucun achat ne naît", async () => {
    lu = { total_ht: null as unknown as string, total_ttc: "300.00" };
    const seule = await deposer(pepiniere.id, "Terreau");
    assert.equal((await listerAchatsTva(ctxF, "2000-01-01", "2100-12-31")).length, 1, "un achat est né sans sa TVA");
    assert.ok((await facturesRecuesLibres(ctxF)).some((f) => f.id === seule), "sans achat, elle doit se joindre comme avant");
    const voisin = await entreprisesRepo.creerEntreprise({ nom: "Atelier d'à côté" }, { email: `cote-${marque}@t.test` });
    const ctxV: Ctx = { utilisateurId: voisin.utilisateurId, entrepriseId: voisin.entreprise.id };
    await poserTotauxDuDevisRecu(ctxV, seule, { totalHt: "250.00", totalTtc: "300.00" }, `${dossierDesTickets(ctxV.entrepriseId)}/x.pdf`);
    assert.equal((await listerAchatsTva(ctxF, "2000-01-01", "2100-12-31")).length, 1, "une autre entreprise a fait naître un achat ici");
    assert.equal((await listerAchatsTva(ctxV, "2000-01-01", "2100-12-31")).length, 0, "une facture d'ailleurs a fait naître un achat chez le voisin");
  });
  await test("la facture d'un partenaire entre « Autre », que sa comptable range", async () => {
    lu = { total_ht: "500.00", total_ttc: "600.00" };
    const paysagiste = await creerSociete(ctxF, "partenaire", "Élagage Martin");
    await deposer(paysagiste.id, "Élagage");
    const a = (await listerAchatsTva(ctxF, "2000-01-01", "2100-12-31")).find((x) => x.fournisseur === "Élagage Martin");
    assert.deepEqual([a?.nature, a?.tvaDeductible, a?.facture], ["autre", "100.00", true]);
  });
  await test("payée en espèces, elle ne se propose à aucune ligne de banque", async () => {
    const elagage = (await listerAchatsTva(ctxF, "2000-01-01", "2100-12-31")).find((x) => x.fournisseur === "Élagage Martin")!;
    const piece = (await facturesRecuesLibres(ctxF)).find((f) => f.societe === "Élagage Martin");
    assert.ok(piece, "sans ligne qui la paie, elle doit se proposer");
    assert.deepEqual(await direLePaiementAction(elagage.id, "especes"), { ok: true });
    assert.ok(!(await facturesRecuesLibres(ctxF)).some((f) => f.id === piece.id), "payée de la caisse, une ligne de banque la paierait deux fois");
  });
  await test("une facture sans TVA (HT égal au TTC) n'entre pas d'office : autoliquidée ou en franchise, rien ne le dit", async () => {
    lu = { total_ht: "800.00", total_ttc: "800.00" };
    const sousTraitant = await creerSociete(ctxF, "partenaire", "Terrassement Roux");
    const terrassement = await deposer(sousTraitant.id, "Terrassement");
    assert.ok(!(await listerAchatsTva(ctxF, "2000-01-01", "2100-12-31")).some((x) => x.fournisseur === "Terrassement Roux"), "elle est entrée avec une TVA de zéro, sans son autoliquidation");
    assert.ok((await facturesRecuesLibres(ctxF)).some((f) => f.id === terrassement), "sans achat, elle doit se joindre comme avant");
    const lue = await getDevisRecu(ctxF, terrassement);
    assert.equal(totauxATaper(lue!), false, "lue sans TVA, ses totaux sont là : la fiche ne doit pas dire « Totaux non lus »");
  });
  // Son choix du 22 décembre 2026 (planche sans-banque-quatre-choix, « Facture
  // illisible ») : ses totaux se tapent, et elle entre comme une facture lue.
  let terreau = "";
  await test("illisible, ses totaux se tapent : elle entre à Ma TVA comme une facture lue, avec une copie de son fichier", async () => {
    lu = { total_ht: null as unknown as string, total_ttc: null as unknown as string };
    terreau = await deposer(pepiniere.id, "Terreau, chantier Moreau");
    const avant = await getDevisRecu(ctxF, terreau);
    assert.ok(avant && totauxATaper(avant), "illisible, elle ne demande pas ses totaux");
    const fd = new FormData();
    fd.set("totalTtc", "312,00");
    fd.set("tauxTva", "20");
    fd.set("tvaTicket", "52,00");
    assert.deepEqual(await taperLesTotauxAction(terreau, fd), { ok: true });
    const achats = (await listerAchatsTva(ctxF, "2000-01-01", "2100-12-31")).filter((a) => a.totalTtc === "312.00");
    assert.deepEqual(achats.map((a) => [a.fournisseur, a.tvaDeductible, a.facture, a.nature]), [["Pépinière des Coteaux", "52.00", true, "materiel"]]);
    assert.ok(achats[0]!.photoCle?.startsWith(dossierDesTickets(ctxF.entrepriseId)), "sa pièce n'est pas une copie parmi les tickets");
    assert.ok((await lireObjet(achats[0]!.photoCle!)).length > 0, "la copie de son fichier est vide");
    const date = achats[0]!.dateAchat;
    assert.ok((await achatsAuPayeParADemander(ctxF, `${date.slice(0, 8)}01`, date)).has(achats[0]!.id), "« Payé par » ne se demande pas sous elle");
    const apres = await getDevisRecu(ctxF, terreau);
    assert.deepEqual([apres?.totalHt, apres?.totalTtc, totauxATaper(apres!)], ["260.00", "312.00", false]);
  });

  await test("tapés deux fois, sans TVA, négatifs, ou sur une facture inconnue : refusés, et rien ne naît", async () => {
    const compter = async () => (await listerAchatsTva(ctxF, "2000-01-01", "2100-12-31")).length;
    const avant = await compter();
    const fd = (ttc: string, tva: string) => {
      const f = new FormData();
      f.set("totalTtc", ttc);
      f.set("tauxTva", "");
      f.set("tvaTicket", tva);
      return f;
    };
    assert.deepEqual(await taperLesTotauxAction(terreau, fd("312,00", "52,00")), { ok: false, raison: "Ses totaux sont déjà connus." });
    lu = { total_ht: null as unknown as string, total_ttc: null as unknown as string };
    const autre = await deposer(pepiniere.id, "Graviers");
    assert.deepEqual(await taperLesTotauxAction(autre, fd("200,00", "")), { ok: false, raison: "Une facture sans TVA se note dans Ma TVA, où l’autoliquidation se choisit." });
    assert.equal((await taperLesTotauxAction(autre, fd("-200,00", "10,00"))).ok, false);
    assert.deepEqual(await taperLesTotauxAction(autre, fd("200,00", "250,00")), { ok: false, raison: "Cette TVA dépasse le total de la facture." });
    assert.deepEqual(await taperLesTotauxAction("00000000-0000-0000-0000-000000000000", fd("200,00", "33,33")), { ok: false, raison: "Cette facture n’existe plus." });
    assert.deepEqual(await taperLesTotauxAction("pas-un-id", fd("200,00", "33,33")), { ok: false, raison: "Cette facture n’existe plus." });
    assert.equal(await compter(), avant, "un refus a fait naître un achat");
  });

  // ─── « En double ? » : son choix B du 22 décembre 2026 ─────────────────────
  // Pris en photo en novembre, la même facture déposée sur la fiche : deux
  // achats, deux fois sa TVA. Ma TVA le demande sous la facture, une fois
  // « Payé par » dit (sa demande : « il faut d'abord sélectionner le mode de
  // paiement avant de pouvoir la valider ou non »).
  const double = await entreprisesRepo.creerEntreprise({ nom: "Atelier En Double" }, { email: `en-double-${marque}@t.test` });
  const ctxD: Ctx = { utilisateurId: double.utilisateurId, entrepriseId: double.entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = double.utilisateurId;
  // Écrit à la main, sans accent ni majuscules : le même fournisseur.
  const enPhoto = await acheter({ fournisseur: "pepiniere des  coteaux", date: "2026-11-03", ttc: "1250", tva: "208,33", moyen: "carte" });
  const plein = await acheter({ fournisseur: "Station Total", date: "2026-11-04", ttc: "1250", tva: "208,33", moyen: "carte" });
  lu = { total_ht: "1041.67", total_ttc: "1250.00" };
  const pepiniereD = await creerSociete(ctxD, "fournisseur", "Pépinière des Coteaux");
  await deposer(pepiniereD.id, "Arbustes de novembre");
  const factureD = (await listerAchatsTva(ctxD, "2000-01-01", "2100-12-31")).find((a) => a.facture)!;
  assert.ok(factureD, "la facture déposée n'est pas entrée aux achats : la suite ne mesure rien");
  const tout = ["2000-01-01", "2100-12-31"] as const;
  const enDouble = async () => [...(await achatsEnDoubleDeLaPeriode(ctxD, ...tout)).entries()].map(([f, q]) => [f, q.autreId]);
  const deductibleD = () => totalTvaDeductible(ctxD, ...tout);

  await test("« En double ? » se pose sous la facture, face à l'achat du même fournisseur et du même montant, jamais face au plein d'un autre", async () => {
    assert.deepEqual(await enDouble(), [[factureD.id, enPhoto]]);
    assert.equal(await deductibleD(), 624.99, "les trois achats ne comptent pas leur TVA avant la réponse");
  });

  await test("tant que « Payé par » n'est pas dit sous elle, ni « La même » ni « Une autre » ne passent, et rien ne change", async () => {
    const attendre = { ok: false, raison: "Dites d'abord comment elle a été payée." };
    assert.deepEqual(await trancherLeDoubleAction(factureD.id, enPhoto, "la_meme"), attendre);
    assert.deepEqual(await trancherLeDoubleAction(factureD.id, enPhoto, "une_autre"), attendre);
    assert.deepEqual(await enDouble(), [[factureD.id, enPhoto]]);
    assert.equal((await listerAchatsTva(ctxD, ...tout)).length, 3);
  });

  await test("une autre entreprise, deux achats qui ne se ressemblent pas, une adresse fausse ou une réponse inconnue : refusés", async () => {
    assert.deepEqual(await direLePaiementAction(factureD.id, "carte"), { ok: true });
    assert.deepEqual(await trancherLeDoubleAction(factureD.id, plein, "la_meme"), { ok: false, raison: "Ces deux achats ne se ressemblent pas." });
    assert.deepEqual(await trancherLeDoubleAction(enPhoto, factureD.id, "la_meme"), { ok: false, raison: "Ces deux achats ne se ressemblent pas." }, "la question se tranche à l'envers");
    assert.deepEqual(await trancherLeDoubleAction("pas-un-id", enPhoto, "la_meme"), { ok: false, raison: "Cet achat n'existe plus." });
    assert.deepEqual(await trancherLeDoubleAction(factureD.id, enPhoto, "les_deux" as "la_meme"), { ok: false, raison: "Cet achat n'existe plus." });
    process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;
    assert.deepEqual(await trancherLeDoubleAction(factureD.id, enPhoto, "la_meme"), { ok: false, raison: "Cet achat n'existe plus." });
    process.env.AUTH_TEST_UTILISATEUR_ID = double.utilisateurId;
    assert.equal((await listerAchatsTva(ctxD, ...tout)).length, 3, "un refus a retiré un achat");
  });

  await test("« La même » : la facture reste, payée par carte, l'achat en photo se retire, et sa TVA ne compte plus qu'une fois", async () => {
    assert.deepEqual(await trancherLeDoubleAction(factureD.id, enPhoto, "la_meme"), { ok: true });
    const restent = await listerAchatsTva(ctxD, ...tout);
    assert.deepEqual(restent.map((a) => a.id).sort(), [factureD.id, plein].sort());
    assert.equal(await deductibleD(), 416.66);
    assert.deepEqual(await enDouble(), []);
    const ecrits = lireFec((await composer(ctxD, "2026-11-01", "2026-11-30", "2026-12-02")).fec);
    assert.ok(!ecrits.some((l) => /COTEAUX/i.test(l.CompAuxLib ?? "") && l.EcritureDate === "20261103"), "le dossier de novembre écrit encore l'achat retiré");
  });

  await test("« Une autre » : les deux restent, et la question ne revient plus", async () => {
    const encore = await acheter({ fournisseur: "Pépinière des Coteaux", date: "2026-11-20", ttc: "1250", tva: "208,33", moyen: "especes" });
    assert.deepEqual(await enDouble(), [[factureD.id, encore]], "un second achat du même montant ne pose pas la question");
    assert.deepEqual(await trancherLeDoubleAction(factureD.id, encore, "une_autre"), { ok: true });
    assert.deepEqual(await enDouble(), []);
    assert.equal((await listerAchatsTva(ctxD, ...tout)).length, 3);
    assert.deepEqual(await trancherLeDoubleAction(factureD.id, encore, "une_autre"), { ok: true }, "redite, la même réponse ne doit pas lever");
  });

  await test("l'achat en photo qu'un dossier arrêté a écrit ne se retire plus : « La même » retire la facture, dont la TVA n'a compté nulle part", async () => {
    const arrete = await entreprisesRepo.creerEntreprise({ nom: "Atelier Double Arrêté" }, { email: `double-arrete-${marque}@t.test` });
    const ctxA: Ctx = { utilisateurId: arrete.utilisateurId, entrepriseId: arrete.entreprise.id };
    process.env.AUTH_TEST_UTILISATEUR_ID = arrete.utilisateurId;
    const vieux = await acheter({ fournisseur: "Pépinière des Coteaux", date: "2026-11-03", ttc: "1250", tva: "208,33", moyen: "carte" });
    assert.ok((await arreterLeDossier(ctxA, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-02") })).ok, "le dossier de novembre ne s'arrête pas");
    await deposer((await creerSociete(ctxA, "fournisseur", "Pépinière des Coteaux")).id, "Arbustes déjà comptés");
    const facture = (await listerAchatsTva(ctxA, ...tout)).find((a) => a.facture)!;
    assert.deepEqual([...(await achatsEnDoubleDeLaPeriode(ctxA, ...tout)).keys()], [facture.id]);
    assert.deepEqual(await direLePaiementAction(facture.id, "carte"), { ok: true });
    assert.deepEqual(await trancherLeDoubleAction(facture.id, vieux, "la_meme"), { ok: true });
    assert.deepEqual((await listerAchatsTva(ctxA, ...tout)).map((a) => a.id), [vieux]);
    assert.equal(await totalTvaDeductible(ctxA, ...tout), 208.33);
    process.env.AUTH_TEST_UTILISATEUR_ID = double.utilisateurId;
  });

  await test("les deux déjà tenus (la photo dans un dossier arrêté, la facture payée par sa ligne) : aucune réponse n'y peut rien, la question ne se pose pas", async () => {
    const tenus = await entreprisesRepo.creerEntreprise({ nom: "Atelier Double Tenu" }, { email: `double-tenu-${marque}@t.test` });
    const ctxT: Ctx = { utilisateurId: tenus.utilisateurId, entrepriseId: tenus.entreprise.id };
    process.env.AUTH_TEST_UTILISATEUR_ID = tenus.utilisateurId;
    const vieux = await acheter({ fournisseur: "Pépinière des Coteaux", date: "2026-11-03", ttc: "1250", tva: "208,33", moyen: "carte" });
    assert.ok((await arreterLeDossier(ctxT, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-02") })).ok, "le dossier de novembre ne s'arrête pas");
    const deposee = await deposer((await creerSociete(ctxT, "fournisseur", "Pépinière des Coteaux")).id, "Arbustes payés par virement");
    const facture = (await listerAchatsTva(ctxT, ...tout)).find((a) => a.facture)!;
    assert.deepEqual([...(await achatsEnDoubleDeLaPeriode(ctxT, ...tout)).keys()], [facture.id], "avant sa ligne, la facture se retire encore : la question doit se poser");
    await ajouterMouvements(ctxT, [ligneBanque("tenu-virement", facture.dateAchat, "1250.00", "sortie", "VIR PEPINIERE DES COTEAUX")]);
    const ligne = await ligneDe(ctxT, "VIR PEPINIERE DES COTEAUX", `${facture.dateAchat.slice(0, 8)}01`, facture.dateAchat);
    assert.deepEqual(await joindreFactureAction(ligne.id, deposee), { ok: true });
    assert.deepEqual([...(await achatsEnDoubleDeLaPeriode(ctxT, ...tout)).keys()], [], "la question reste, quand rien ne peut plus se retirer");
    assert.deepEqual(await trancherLeDoubleAction(facture.id, vieux, "la_meme"), { ok: false, raison: "Les deux sont déjà dans un dossier ou payés par la banque. Dites-le à votre comptable." });
    assert.equal((await listerAchatsTva(ctxT, ...tout)).length, 2);
    process.env.AUTH_TEST_UTILISATEUR_ID = double.utilisateurId;
  });
  _reinitialiserFabriqueLLM(null);

  // ─── Le même ticket scanné deux fois ──────────────────────────────────────
  // Sa plainte du 22 décembre 2026 : « j'ai scanné 2 fois le même ticket, il
  // s'en est pas aperçu. Et il y en a un où je n'ai pas sélectionné le mode de
  // paiement et il est quand même passé ». Du carburant, 10 euros.
  const leTicket = { ttc: "10", tva: "1,67", nature: "carburant" as const };
  const pleinDAvant = { ttc: 10, tva: 1.67, nature: "carburant" as const };
  const scans = await entreprisesRepo.creerEntreprise({ nom: "Atelier Deux Scans" }, { email: `deux-scans-${marque}@t.test` });
  const ctxS: Ctx = { utilisateurId: scans.utilisateurId, entrepriseId: scans.entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = scans.utilisateurId;
  const questions = async (c: Ctx) => [...(await achatsEnDoubleDeLaPeriode(c, ...tout)).entries()].map(([p, q]) => [p, q.autreId]);
  const restent = async (c: Ctx) => (await listerAchatsTva(c, ...tout)).map((a) => a.id).sort();
  const pleinsAuFec = async (c: Ctx, du: string, au: string, le_: string) => lireFec((await composer(c, du, au, le_)).fec).filter((l) => l.JournalCode === "HA" && l.CompteNum === "6061");
  const photoS = (await enregistrerObjet(dossierDesTickets(ctxS.entrepriseId), Buffer.from(await photoDeTicket()), ".jpg")).storageKey;
  // Lu deux fois, le nom n'est pas toujours écrit pareil : le jour, le montant et la nature suffisent.
  const premier = await dAvantLaRegle(ctxS, { ...pleinDAvant, fournisseur: "TotalEnergies", date: "2026-11-20" });
  const second = await acheter({ ...leTicket, fournisseur: "TOTAL", date: "2026-11-20", moyen: "carte", photoCle: photoS });

  await test("sa plainte : le second scan du même ticket pose « En double ? » sous lui, et n'entre pas au dossier tant qu'il n'a pas répondu", async () => {
    assert.deepEqual(await questions(ctxS), [[second, premier]]);
    const d = await composer(ctxS, "2026-11-01", "2026-11-30", "2026-12-02");
    assert.equal(d.enAttente, 2, "le premier attend son paiement, le second sa réponse");
    assert.deepEqual(await pleinsAuFec(ctxS, "2026-11-01", "2026-11-30", "2026-12-02"), []);
    assert.equal((await arreterLeDossier(ctxS, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-02") })).ok, false, "le dossier s'arrête avec le doublon");
    const q = (await releveDesJours(ctxS, "2026-11-01", "2026-11-30")).lignes.find((l) => l.id === second)!.attente;
    // L'un des deux dit son paiement : « Le même » peut se répondre tout de suite.
    assert.deepEqual(q, { paiement: false, double: { porteurId: second, autreId: premier, face: { dateAchat: "2026-11-20", facture: false }, facture: false, paiementDAbord: false } });
  });

  await test("« Le même » : un seul plein reste, il prend le paiement et la photo de l'autre, et le dossier l'écrit une fois", async () => {
    assert.deepEqual(await trancherLeDoubleAction(second, premier, "la_meme"), { ok: true });
    assert.deepEqual(await restent(ctxS), [premier]);
    assert.equal(await totalTvaDeductible(ctxS, ...tout), 1.67);
    assert.deepEqual(await pieceDuPatron(ctxS, premier), { cle: photoS, nature: "photo" });
    const [retire] = await withEntreprise(ctxS.utilisateurId, ctxS.entrepriseId, (tx) => tx.select({ photoCle: achatsTva.photoCle }).from(achatsTva).where(eq(achatsTva.id, second)));
    assert.equal(retire!.photoCle, null, "deux achats nomment le même fichier : la purge de l'un l'effacerait à l'autre");
    const ecrits = await pleinsAuFec(ctxS, "2026-11-01", "2026-11-30", "2026-12-02");
    assert.deepEqual(ecrits.map((l) => l.debit), [8.33]);
    assert.deepEqual([...(await achatsAuPayeParADemander(ctxS, ...tout))], []);
  });

  await test("deux tickets muets : la réponse attend que l'un dise son paiement", async () => {
    const a = await dAvantLaRegle(ctxS, { ...pleinDAvant, fournisseur: "Esso", date: "2026-11-21" });
    const b = await dAvantLaRegle(ctxS, { ...pleinDAvant, fournisseur: "Esso", date: "2026-11-21" });
    assert.equal((await achatsEnDoubleDeLaPeriode(ctxS, ...tout)).get(b)?.paiementDAbord, true);
    assert.deepEqual(await trancherLeDoubleAction(b, a, "la_meme"), { ok: false, raison: "Dites d'abord comment il a été payé." });
    assert.deepEqual(await direLePaiementAction(b, "especes"), { ok: true });
    assert.deepEqual(await trancherLeDoubleAction(b, a, "la_meme"), { ok: true });
    assert.deepEqual(await restent(ctxS), [premier, a].sort());
  });

  await test("« Un autre » : deux pleins du même montant le même jour entrent tous les deux, et la question ne revient pas", async () => {
    const a = await acheter({ ...leTicket, fournisseur: "Shell", date: "2026-11-22", moyen: "carte" });
    const b = await acheter({ ...leTicket, fournisseur: "Shell", date: "2026-11-22", moyen: "carte" });
    assert.deepEqual(await questions(ctxS), [[b, a]]);
    assert.deepEqual(await trancherLeDoubleAction(b, a, "une_autre"), { ok: true });
    assert.deepEqual(await questions(ctxS), []);
    assert.equal((await pleinsAuFec(ctxS, "2026-11-01", "2026-11-30", "2026-12-02")).length, 4);
    // Scanné une troisième fois, il se compare à l'un, puis à l'autre.
    const c = await acheter({ ...leTicket, fournisseur: "Shell", date: "2026-11-22", moyen: "carte" });
    for (let i = 0; i < 2; i++) {
      const [[porteur, autre]] = (await questions(ctxS)) as [[string, string]];
      assert.equal(porteur, c);
      assert.deepEqual(await trancherLeDoubleAction(porteur, autre, i === 0 ? "une_autre" : "la_meme"), { ok: true });
    }
    assert.deepEqual(await questions(ctxS), []);
    assert.ok(!(await restent(ctxS)).includes(c));
  });

  await test("un autre jour, un autre montant, ou ni le même lieu ni la même nature : aucune question", async () => {
    await acheter({ ...leTicket, fournisseur: "Shell", date: "2026-11-24", moyen: "carte" });
    await acheter({ ...leTicket, fournisseur: "Shell", ttc: "10,01", date: "2026-11-22", moyen: "carte" });
    await acheter({ fournisseur: "Boulangerie", ttc: "10", tva: "0,52", date: "2026-11-22", moyen: "carte" });
    assert.deepEqual(await questions(ctxS), []);
  });

  await test("la date d'un des deux scans non lue, posée à aujourd'hui : la question se pose quand même", async () => {
    const lu = await acheter({ ...leTicket, fournisseur: "Avia", date: "2026-11-23", moyen: "carte" });
    const nonLu = await acheter({ ...leTicket, fournisseur: "AVIA", date: jourIso(new Date()), moyen: "carte" });
    assert.deepEqual(await questions(ctxS), [[nonLu, lu]]);
    assert.deepEqual(await trancherLeDoubleAction(nonLu, lu, "la_meme"), { ok: true });
    // Le même jour, un autre lieu : deux achats.
    const ailleurs = await acheter({ ...leTicket, fournisseur: "Elan", date: jourIso(new Date()), moyen: "carte" });
    assert.deepEqual(await questions(ctxS), []);
    // Il laisse ses comptes de novembre comme il les a trouvés.
    await supprimerAchatTva(ctxS, lu);
    await supprimerAchatTva(ctxS, ailleurs);
  });

  await test("rangé dans un dossier arrêté, le premier reste : c'est le second qui se retire, et le dossier arrêté se relit pareil", async () => {
    const avant = await composer(ctxS, "2026-11-01", "2026-11-30", "2026-12-02");
    const arret = await arreterLeDossier(ctxS, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-02") });
    assert.ok(arret.ok, `novembre ne s'arrête pas : ${!arret.ok ? arret.raison : ""}`);
    const tard = await acheter({ ...leTicket, fournisseur: "Total", date: "2026-11-20", moyen: "carte" });
    assert.deepEqual(await questions(ctxS), [[tard, premier]]);
    const [novembreS] = await listerDossiers(ctxS);
    const lienS = await creerLienComptable(ctxS, novembreS!.id, new Date());
    assert.ok(lienS.ok);
    const relu = (await dossierParJeton((lienS as { jeton: string }).jeton))!.lignes;
    assert.equal(relu.length, lireFec(avant.fec).filter((l) => l.JournalCode === "HA" && l.credit > 0).length, "le dossier arrêté ne porte plus les mêmes achats");
    // Le dossier suivant ne le prend pas, et ne s'arrête pas sans sa réponse.
    assert.equal((await composer(ctxS, "2026-12-01", "2026-12-31", "2027-01-02")).enAttente, 1);
    assert.deepEqual(await trancherLeDoubleAction(tard, premier, "la_meme"), { ok: true });
    assert.ok((await restent(ctxS)).includes(premier) && !(await restent(ctxS)).includes(tard));
    assert.equal((await composer(ctxS, "2026-12-01", "2026-12-31", "2027-01-02")).enAttente, 0);
  });

  const reliee = await entreprisesRepo.creerEntreprise({ nom: "Atelier Deux Scans Relié" }, { email: `deux-scans-relie-${marque}@t.test` });
  const ctxR: Ctx = { utilisateurId: reliee.utilisateurId, entrepriseId: reliee.entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = reliee.utilisateurId;
  await test("avec une banque, le ticket sans ligne qui attend se compte et se montre, sans entrer dans les sommes", async () => {
    await enregistrerLiaison(ctxR, { session: "essai", comptes: ["compte"], banque: "Banque d'essai", accordJusquAu: le("2027-03-01") });
    const muet = await dAvantLaRegle(ctxR, { ...pleinDAvant, fournisseur: "Total", date: "2026-11-20" });
    const enCours = await dossierEnCours(ctxR, le("2026-11-30"));
    const r = await releveDuDossier(ctxR, enCours);
    assert.deepEqual([r.lignes, r.horsCompte.map((l) => l.id)], [[], [muet]]);
    assert.deepEqual((await releveDesJours(ctxR, "2026-11-01", "2026-11-30")).horsCompte.map((l) => l.id), [muet]);
    assert.deepEqual(resumerPeriodes([], "mois", r.horsCompte).map((p) => [p.cle, p.sorties, p.aJustifier]), [["2026-11", 0, 1]]);
    assert.deepEqual(await etatDuDossier(ctxR, enCours), { texte: "1 à justifier", ton: "rouge" });
    assert.equal((await composer(ctxR, "2026-11-01", "2026-11-30", "2026-12-02")).enAttente, 1, "l'écran compte autre chose que l'arrêt");
    // Sa ligne arrive et le paie : plus rien à demander, et la feuille rouverte ne l'exige pas.
    await ajouterMouvements(ctxR, [ligneBanque("plein-relie", "2026-11-21", "10.00", "sortie", "CB TOTAL")]);
    assert.ok((await relierTicket(ctxR, (await ligneDe(ctxR, "CB TOTAL", "2026-11-01", "2026-11-30")).id, muet, "patron")).ok);
    assert.deepEqual(await etatDuDossier(ctxR, enCours), { texte: "Tout est justifié", ton: "vert" });
    const rouvert = await achatACorrigerAction(muet);
    assert.equal(rouvert.ok && rouvert.achat.payeParSaLigne, true);
    assert.deepEqual(await corrigerAchatAction(muet, feuille({ ...leTicket, fournisseur: "Total Access", date: "2026-11-20" })), { ok: true });
  });

  // ─── L'argent des clients ─────────────────────────────────────────────────
  // « On va vérifier ailleurs si c'est pas possible de rentrer des tickets ou
  // des factures sans préciser le mode de paiement » : les portes d'un règlement.
  const aPayer = await vendre(ctxR, "M. Vidal", [{ ht: "300", taux: "20.00" }], "2026-11-10");
  const moyensNotes = async () => (await facturesAvecPaiements(ctxR)).find((f) => f.id === aPayer.id)!.paiements.map((p) => p.moyen);
  const TOUCHEZ = "Choisissez comment le client a payé.";

  await test("un règlement de client ne se note pas sans son moyen, d'aucune des trois portes de la facture", async () => {
    const sans = undefined as never;
    assert.deepEqual(await noterPaiementAction(aPayer.id, "2026-11-12", "100", sans), { ok: false, raison: TOUCHEZ });
    assert.deepEqual(await soldeFactureAction(aPayer.id, "2026-11-12", sans), { ok: false, raison: TOUCHEZ });
    assert.deepEqual(await recuLePaiementAction(aPayer.id, { date: "2026-11-12", montant: "100", moyen: sans, numero: null }), { succes: false, erreur: TOUCHEZ });
    assert.deepEqual(await moyensNotes(), []);
  });

  await test("depuis sa ligne du dossier, un virement qui ne dit pas son moyen le demande, puis le note tel qu'il l'a touché", async () => {
    await ajouterMouvements(ctxR, [ligneBanque("vidal", "2026-11-13", "120.00", "entree", "ACOMPTE VIDAL")]);
    const ligne = await ligneDe(ctxR, "ACOMPTE VIDAL", "2026-11-01", "2026-11-30");
    const ecart = await confirmerEntreeAction(ligne.id, aPayer.id);
    assert.ok(!ecart.ok && ecart.ecart, "120 euros reçus pour 360 dus ne montrent plus l'écart d'abord");
    assert.deepEqual(await confirmerEntreeAction(ligne.id, aPayer.id, true), { ok: false, raison: TOUCHEZ, moyenAToucher: true });
    assert.deepEqual(await moyensNotes(), []);
    assert.equal((await confirmerEntreeAction(ligne.id, aPayer.id, true, "bitcoin" as never)).ok, false, "un moyen inconnu passe");
    assert.equal((await confirmerEntreeAction(ligne.id, aPayer.id, true, "especes")).ok, true);
    assert.deepEqual(await moyensNotes(), ["especes"]);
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
