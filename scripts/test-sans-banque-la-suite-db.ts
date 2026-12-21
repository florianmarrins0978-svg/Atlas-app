import assert from "node:assert/strict";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { ajouterMouvements } from "../src/server/repositories/banque";
import { relierTicket, releveDesJours } from "../src/server/repositories/pour-mon-comptable";
import { listerDossiers } from "../src/server/repositories/dossiers-comptables";
import { creerLienComptable, dossierParJeton, poserVerdictParJeton } from "../src/server/repositories/verification-comptable";
import { arreterLeDossier, composerLeDossier, type DossierCompose } from "../src/server/dossier-comptable";
import { achatsAuPayeParADemander } from "../src/server/repositories/achats-tva";
import { ajouterAchatAction, direLePaiementAction } from "../src/app/termines/tva/actions";
import { poserCategorieAction } from "../src/app/termines/comptable/actions";
import { fermerLimiteur } from "../src/server/rate-limit";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import { ecrituresDe, le, ligneBanque, ligneDe, lireFec, solde, totalAu, type Ctx, type LigneFec } from "./_simulation-du-dossier";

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

/** Le formulaire de la feuille d'achat, tel que l'écran l'envoie, pour un ticket « Autre ». */
function feuille(t: { fournisseur: string; date: string; ttc: string; tva: string; moyen?: string }) {
  const fd = new FormData();
  fd.set("fournisseur", t.fournisseur);
  fd.set("dateAchat", t.date);
  fd.set("totalTtc", t.ttc);
  fd.set("tauxTva", "20");
  fd.set("tvaTicket", t.tva);
  fd.set("nature", "autre");
  fd.set("saisie", "main");
  if (t.moyen) fd.set("moyen", t.moyen);
  return fd;
}
async function acheter(t: Parameters<typeof feuille>[0]): Promise<string> {
  const r = await ajouterAchatAction(feuille(t));
  assert.ok(r.ok, `le ticket de ${t.fournisseur} est refusé : ${!r.ok ? r.raison : ""}`);
  return r.id;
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

  await test("la ligne de banque qui arrive garde le choix fait sur son ticket, et son propre choix l'emporte", async () => {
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
  });

  // ─── « Payé par » sous un ticket déjà saisi ───────────────────────────────
  const apres = await entreprisesRepo.creerEntreprise({ nom: "Atelier Payé Par" }, { email: `paye-par-${marque}@t.test` });
  const ctxP: Ctx = { utilisateurId: apres.utilisateurId, entrepriseId: apres.entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = apres.utilisateurId;
  const moreau = await acheter({ fournisseur: "Quincaillerie Moreau", date: "2026-11-05", ttc: "84", tva: "14" });
  const cedeo = await acheter({ fournisseur: "Cedeo", date: "2026-11-07", ttc: "60", tva: "10" });
  await acheter({ fournisseur: "Point P", date: "2026-11-08", ttc: "120", tva: "20", moyen: "carte" });
  const bigmat = await acheter({ fournisseur: "Bigmat", date: "2026-11-10", ttc: "36", tva: "6" });
  await ajouterMouvements(ctxP, [ligneBanque("pp-bigmat", "2026-11-10", "36.00", "sortie", "CB BIGMAT")]);
  assert.ok((await relierTicket(ctxP, (await ligneDe(ctxP, "CB BIGMAT", "2026-11-01", "2026-11-30")).id, bigmat, "patron")).ok);
  const aDemander = async () => [...(await achatsAuPayeParADemander(ctxP, "2026-11-01", "2026-11-30"))].sort();

  await test("« Payé par » se demande sous les tickets qui ne le disent pas, jamais sous celui que sa ligne de banque paie", async () => {
    assert.deepEqual(await aDemander(), [moreau, cedeo].sort());
  });

  await test("dit d'un appui, le dossier écrit son paiement, et la question disparaît", async () => {
    let fec = lireFec((await composer(ctxP, "2026-11-01", "2026-11-30", "2026-12-02")).fec);
    assert.equal(solde(fec, "401", (l) => l.CompAuxLib === "Quincaillerie Moreau"), -84, "avant, la dette au fournisseur reste ouverte");
    assert.deepEqual(await direLePaiementAction(moreau, "cheque"), { ok: true });
    fec = lireFec((await composer(ctxP, "2026-11-01", "2026-11-30", "2026-12-02")).fec);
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
    assert.equal(solde(fec, "401", (l) => l.CompAuxLib === "Cedeo"), -60);
  });

  const arretP = await arreterLeDossier(ctxP, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-02") });
  assert.ok(arretP.ok, `novembre ne s'arrête pas : ${!arretP.ok ? arretP.raison : ""}`);
  const lienP = await creerLienComptable(ctxP, (await listerDossiers(ctxP))[0]!.id, new Date());
  assert.ok(lienP.ok);
  const jetonP = (lienP as { jeton: string }).jeton;

  await test("un ticket qu'un dossier arrêté a écrit sans son paiement ne le demande plus, sauf rejeté, et revient « corrigé »", async () => {
    assert.deepEqual(await aDemander(), []);
    assert.deepEqual(await direLePaiementAction(cedeo, "carte"), ARRETE);
    assert.ok((await poserVerdictParJeton(jetonP, cedeo, "rejete", "Payé comment ?")).ok);
    assert.deepEqual(await aDemander(), [cedeo]);
    assert.deepEqual(await direLePaiementAction(cedeo, "carte"), { ok: true });
    assert.equal((await dossierParJeton(jetonP))!.lignes.find((l) => l.id === cedeo)?.verification.etat, "corrigee");
    assert.deepEqual(await aDemander(), []);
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
