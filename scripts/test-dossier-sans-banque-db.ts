import assert from "node:assert/strict";
import { Pool } from "pg";
import { eq, sql } from "drizzle-orm";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { ajouterMouvements, enregistrerLiaison, relierLaRemise } from "../src/server/repositories/banque";
import { achatsTva, paiementsFacture } from "../src/server/db/schema";
import { listerAchatsTva } from "../src/server/repositories/achats-tva";
import { etatDuDossier, pieceDuPatron, relierTicket, releveDesJours, releveDuDossier, ticketsLibres, type ReleveCompte } from "../src/server/repositories/pour-mon-comptable";
import { creerAchatTva, supprimerAchatTva } from "../src/server/repositories/achats-tva";
import { dossierEnCours } from "../src/server/repositories/dossiers-comptables";
import { reglementEnLigne } from "../src/lib/dossier-du-comptable";
import { piecesDuDossier, totauxDuReleve } from "../src/lib/pour-mon-comptable";
import { getOutil } from "../src/server/ai/tools/registre";
import { listerDossiers } from "../src/server/repositories/dossiers-comptables";
import { creerLienComptable, dossierASignerParJeton, dossierParJeton, poserVerdictParJeton, verificationsDesDossiers } from "../src/server/repositories/verification-comptable";
import { carteDeLaLigne } from "../src/app/termines/comptable/a-regarder";
import { lignesAVerifier } from "../src/app/comptable/[jeton]/lignes-a-verifier";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { arreterLeDossier, composerLeDossier, type DossierCompose } from "../src/server/dossier-comptable";
import { ajouterAchatAction, completerRepasAction, supprimerAchatAction } from "../src/app/termines/tva/actions";
import { fermerLimiteur } from "../src/server/rate-limit";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import { colonne, ecartsDeLaBalance, ecrituresDe, fautesDeFormat, le, ligneBanque, ligneDe, lireFec, noter, onglet, quatreChiffres, serre, solde, texteDuPdf, totalAu, vendre, type Ctx, type LigneFec } from "./_simulation-du-dossier";

// ═══════════════════════════════════════════════════════════════════════════
// LE DOSSIER DU COMPTABLE SANS BANQUE RELIÉE
// ═══════════════════════════════════════════════════════════════════════════
//
// **Sa règle du 20 décembre 2026 :** *« Même si j'ai pas de banque relier le
// dossier comptable doit pouvoir ce remplir manuellement »*, et *« un ticket
// scanné ou rempli, enfin ou pris en photo, même si j'ai pas de banque, il
// faut qu'il arrive »*. Son choix du 21 décembre : « Payé par » sur chaque
// ticket (carte, chèque, virement, espèces). Depuis sa règle du 22 décembre
// 2026, un ticket qui ne le dit pas attend sa réponse et n'entre pas au dossier.
//
// **Une suite BASE, sous `atlas_app`**, par la porte qu'il emprunte : chaque
// ticket entre par l'action de la feuille d'achat (`ajouterAchatAction`),
// jamais par une ligne posée à la main. Deux mois d'un artisan :
//   · novembre, sans aucune banque : une vente payée en espèces, quatre
//     tickets payés de quatre façons. Le dossier s'arrête, et l'un d'eux y
//     perd son paiement, comme un dossier arrêté avant cette règle ;
//   · décembre : un ticket de plus, puis la banque arrive et apporte la carte
//     de novembre, le virement d'un ticket resté non dit, et un retrait
//     qu'on voudrait relier au ticket payé en espèces ;
//   · sa comptable vérifie novembre par son lien : chaque ticket est une
//     entrée qu'elle valide ou rejette (migration 0246) ;
//   · à part, un dossier arrêté AVANT cette règle (0245 à NULL) : ce qu'il
//     n'a pas écrit entre au dossier suivant, ce qu'il a écrit n'y revient pas ;
//   · à part, deux repas d'un dossier arrêté, l'un entré seul, l'autre par sa
//     ligne : figés, sauf rejetés par sa comptable, et alors « corrigés » ;
//   · son relevé (« Mes relevés », un mois, l'assistant) : sans banque, ses
//     tickets et ses règlements ; un mois compte ce que l'année compte pour
//     lui ; une banque reliée reste la seule source.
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

/** Le formulaire de la feuille d'achat, tel que l'écran l'envoie. */
function feuille(t: { fournisseur: string; date: string; ttc: string; tva: string; moyen?: string }) {
  const fd = new FormData();
  fd.set("fournisseur", t.fournisseur);
  fd.set("dateAchat", t.date);
  fd.set("totalTtc", t.ttc);
  fd.set("tauxTva", "20");
  fd.set("tvaTicket", t.tva);
  fd.set("nature", "materiel");
  fd.set("saisie", "main");
  if (t.moyen) fd.set("moyen", t.moyen);
  return fd;
}
async function acheter(t: Parameters<typeof feuille>[0]): Promise<string> {
  const r = await ajouterAchatAction(feuille(t));
  assert.ok(r.ok, `le ticket de ${t.fournisseur} est refusé : ${!r.ok ? r.raison : ""}`);
  return r.id;
}

async function composer(ctx: Ctx, du: string | null, au: string, maintenant: string): Promise<DossierCompose> {
  const r = await composerLeDossier(ctx, { du, au, maintenant: le(maintenant) });
  assert.ok(r.ok, `le dossier ne se compose pas : ${!r.ok ? r.raison : ""}`);
  return r.dossier;
}

const duFournisseur = (fec: LigneFec[], nom: string) => fec.filter((l) => l.CompAuxLib === nom);
const sansEntete = (rangees: (string | number)[][]) => rangees.slice(1).filter((r) => r[0] !== "Total");
/** Ce qu'un relevé compte, tel que « Mes relevés » et l'assistant l'additionnent. */
const comptes = (r: ReleveCompte) => [...r.lignes, ...r.reglements.map(reglementEnLigne)];
const sorties = (r: ReleveCompte) => totauxDuReleve(comptes(r)).sorties;

async function main() {
  await nettoyerBase();
  const marque = Date.now();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom: "Atelier Sans Banque" }, { email: `sans-banque-${marque}@t.test` });
  const ctx: Ctx = { utilisateurId, entrepriseId: entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;

  // ─── Avant le tout premier dossier ────────────────────────────────────────
  // Des espèces reçues, puis un achat payé avec : aucun dossier ne les écrit,
  // mais la caisse dont part novembre les compte, les deux.
  const avantTout = await vendre(ctx, "M. Morel", [{ ht: "166.67", taux: "20.00" }], "2026-10-15");
  await noter(ctx, avantTout.id, { date: "2026-10-15", montant: "200", moyen: "especes" });
  await acheter({ fournisseur: "Bricomarché", date: "2026-10-20", ttc: "150", tva: "25", moyen: "especes" });

  // ─── Novembre, sans banque ────────────────────────────────────────────────
  const roux = await vendre(ctx, "Mme Roux", [{ ht: "300", taux: "20.00" }], "2026-11-02");
  await noter(ctx, roux.id, { date: "2026-11-02", montant: "360", moyen: "especes" });

  const pointP = await acheter({ fournisseur: "Point P", date: "2026-11-05", ttc: "120", tva: "20", moyen: "carte" });
  const brico = await acheter({ fournisseur: "Brico Dépôt", date: "2026-11-08", ttc: "48", tva: "8", moyen: "especes" });
  const leroy = await acheter({ fournisseur: "Leroy Merlin", date: "2026-11-12", ttc: "240", tva: "40", moyen: "virement" });
  await acheter({ fournisseur: "Cedeo", date: "2026-11-15", ttc: "60", tva: "10", moyen: "cheque" });

  await test("un moyen de paiement inconnu se refuse avec ses mots, et rien ne s'enregistre", async () => {
    const avant = (await listerAchatsTva(ctx, "2026-11-01", "2026-11-30")).length;
    const r = await ajouterAchatAction(feuille({ fournisseur: "Station", date: "2026-11-20", ttc: "30", tva: "5", moyen: "bitcoin" }));
    assert.deepEqual(r, { ok: false, raison: "Ce moyen de paiement n'est pas connu." });
    assert.equal((await listerAchatsTva(ctx, "2026-11-01", "2026-11-30")).length, avant);
  });

  const nov = await composer(ctx, "2026-11-01", "2026-11-30", "2026-12-02");
  const fecNov = lireFec(nov.fec);

  await test("sans banque, son relevé de novembre est fait de ses tickets et de son règlement noté", async () => {
    const r = await releveDesJours(ctx, "2026-11-01", "2026-11-30");
    assert.deepEqual(
      r.lignes.map((l) => [l.origine, l.ticket?.fournisseur, l.libelle, l.montant]),
      [
        ["ticket", "Point P", "Payé par carte", "120.00"],
        ["ticket", "Brico Dépôt", "Payé en espèces", "48.00"],
        ["ticket", "Leroy Merlin", "Payé par virement", "240.00"],
        ["ticket", "Cedeo", "Payé par chèque", "60.00"],
      ]
    );
    assert.deepEqual(r.reglements.map((x) => [x.jour, x.montant, x.facture.client]), [["2026-11-02", 36000, "Mme Roux"]]);
    assert.deepEqual(totauxDuReleve(comptes(r)), { entrees: 36000, sorties: 46800 });
    assert.equal(piecesDuDossier(comptes(r)), "4 achats, 1 règlement");
  });

  await test("son dossier en cours compte ce qu'il a noté depuis le 1ᵉʳ janvier, octobre compris", async () => {
    const r = await releveDuDossier(ctx, await dossierEnCours(ctx, le("2026-11-30")));
    assert.equal(piecesDuDossier(comptes(r)), "5 achats, 2 règlements");
    assert.deepEqual(totauxDuReleve(comptes(r)), { entrees: 56000, sorties: 61800 });
  });

  await test("la case de Terminés dit ce qu'il a noté, jamais « Tout est justifié » sans banque", async () => {
    assert.deepEqual(await etatDuDossier(ctx, await dossierEnCours(ctx, le("2026-11-30"))), { texte: "5 achats, 2 règlements", ton: "neutre" });
    const vide = await entreprisesRepo.creerEntreprise({ nom: "Atelier Vide" }, { email: `vide-${marque}@t.test` });
    const ctxVide: Ctx = { utilisateurId: vide.utilisateurId, entrepriseId: vide.entreprise.id };
    assert.deepEqual(await etatDuDossier(ctxVide, await dossierEnCours(ctxVide, le("2026-11-30"))), { texte: "Aucune banque reliée", ton: "neutre" });
  });

  await test("l'assistant dit les chiffres de l'écran, sans banque", async () => {
    const r = (await getOutil("LireReleve")!.executer({ ctx, chantierId: null }, { du: "2026-11-01", au: "2026-11-30" })) as { trouve: boolean; entrees: string; sorties: string };
    assert.equal(r.trouve, true, "sans banque, l'assistant ne trouve rien");
    assert.equal(r.sorties.replace(/\s/g, ""), "\u2212468,00€");
    assert.equal(r.entrees.replace(/\s/g, ""), "+360,00€");
  });

  await test("sans banque, rien n'attend : le dossier de novembre se compose entier", () => {
    assert.equal(nov.enAttente, 0);
    assert.deepEqual(nov.desequilibrees, []);
    assert.deepEqual(fautesDeFormat(nov.fec, "2026-11-01", "2026-11-30"), []);
    assert.deepEqual(ecartsDeLaBalance(nov, fecNov), []);
  });

  await test("chaque ticket entre au journal des achats, à sa date : HT au 601, TVA au 44566, TTC au 401 de son fournisseur", () => {
    const attendu = [
      ["Point P", "20261105", 100, 20, 120],
      ["Brico Dépôt", "20261108", 40, 8, 48],
      ["Leroy Merlin", "20261112", 200, 40, 240],
      ["Cedeo", "20261115", 50, 10, 60],
    ] as const;
    for (const [nom, date, ht, tva, ttc] of attendu) {
      const ha = ecrituresDe(fecNov, nom, "HA");
      assert.ok(ha.length > 0, `le ticket de ${nom} n'est pas au journal des achats`);
      assert.deepEqual(
        { date: [...new Set(ha.map((l) => l.EcritureDate))], ht: totalAu(ha, "601", "debit"), tva: totalAu(ha, "44566", "debit"), ttc: totalAu(ha, "401", "credit") },
        { date: [date], ht, tva, ttc },
        nom
      );
    }
    assert.equal(totalAu(fecNov, "44566", "debit"), 78);
  });

  await test("« Payé par » dit par quel compte l'achat sort : carte, virement et chèque au 512, espèces au 530", () => {
    assert.deepEqual(
      Object.fromEntries(["Point P", "Cedeo", "Brico Dépôt", "Leroy Merlin"].map((n) => [n, solde(fecNov, "401", (l) => l.CompAuxLib === n)])),
      { "Point P": 0, Cedeo: 0, "Brico Dépôt": 0, "Leroy Merlin": 0 }
    );
    assert.equal(totalAu(ecrituresDe(fecNov, "Point P", "BQ"), "512", "credit"), 120);
    assert.equal(totalAu(ecrituresDe(fecNov, "Cedeo", "BQ"), "512", "credit"), 60);
    assert.equal(totalAu(ecrituresDe(fecNov, "Brico Dépôt", "CA"), "530", "credit"), 48);
    assert.equal(totalAu(ecrituresDe(fecNov, "Leroy Merlin", "BQ"), "512", "credit"), 240);
    assert.equal(totalAu(fecNov, "512", "credit"), 420, "la banque paie autre chose que la carte, le virement et le chèque");
    // La vente en espèces entre à la caisse, l'achat en espèces en sort.
    assert.equal(solde(fecNov, "530"), 312);
    // Payé, le fournisseur est lettré.
    const lettres = (n: string) => duFournisseur(fecNov, n).filter((l) => l.CompteNum === "401").map((l) => l.EcritureLet);
    assert.equal(new Set(lettres("Point P")).size, 1);
    assert.ok(lettres("Point P")[0], "le paiement par carte n'est pas lettré avec son achat");
  });

  await test("l'Excel range les quatre tickets aux Achats, numérotés dans l'ordre des jours, et rien à la Banque", () => {
    const achats = onglet(nov, "Achats");
    const [piece, paye, ligne] = [colonne(achats, "Pièce"), colonne(achats, "Payé à"), colonne(achats, "Paiement")];
    assert.deepEqual(
      sansEntete(achats).map((r) => [r[piece], r[paye], r[ligne]]),
      [
        ["A 001", "Point P", "Payé par carte"],
        ["A 002", "Brico Dépôt", "Payé en espèces"],
        ["A 003", "Leroy Merlin", "Payé par virement"],
        ["A 004", "Cedeo", "Payé par chèque"],
      ]
    );
    assert.deepEqual(sansEntete(onglet(nov, "Banque")), [], "un achat sans ligne de banque paraît à l'onglet Banque");
  });

  await test("le PDF porte chaque ticket et la façon dont il a été payé, et ses dépenses sont les quatre tickets", async () => {
    const pdf = serre(await texteDuPdf(nov.pdf));
    // Facturé : la vente d'octobre n'est pas du dossier. Encaissé : rien de novembre.
    assert.equal(quatreChiffres(pdf)?.[3], "-468,00€");
    for (const mots of ["Payé par carte", "Payé en espèces", "Payé par virement", "Payé par chèque", "Leroy Merlin", "Brico Dépôt"]) {
      assert.ok(pdf.includes(serre(mots)), `le PDF ne dit pas « ${mots} »`);
    }
  });

  const arret = await arreterLeDossier(ctx, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-02") });
  assert.ok(arret.ok, `novembre ne s'arrête pas : ${!arret.ok ? arret.raison : ""}`);
  // Un dossier arrêté avant sa règle du 22 décembre 2026 portait des tickets
  // sans leur paiement : celui de Leroy Merlin le perd, comme s'il ne l'avait
  // jamais dit. Sa comptable le lit, et sa ligne de décembre le paie.
  const muets = await withEntreprise(utilisateurId, entreprise.id, (tx) => tx.update(achatsTva).set({ moyenPaiement: null }).where(eq(achatsTva.id, leroy)).returning({ id: achatsTva.id }));
  assert.equal(muets.length, 1, "le ticket n'est pas redevenu muet : la suite ne mesure rien");

  await test("un ticket rangé dans un dossier arrêté ne s'efface plus", async () => {
    assert.deepEqual(await supprimerAchatAction(pointP), { ok: false, raison: "Cet achat est dans un dossier arrêté. Il ne s'efface plus." });
    assert.ok((await listerAchatsTva(ctx, "2026-11-01", "2026-11-30")).some((t) => t.id === pointP));
  });

  // ─── Sa comptable vérifie novembre ────────────────────────────────────────
  const [novRange] = await listerDossiers(ctx);
  const lien = await creerLienComptable(ctx, novRange!.id, new Date());
  assert.ok(lien.ok, "le lien de sa comptable ne se crée pas");
  const jeton = (lien as { jeton: string }).jeton;

  await test("sa comptable vérifie les quatre tickets de novembre, chacun avec la façon dont il a été payé", async () => {
    const d = await dossierParJeton(jeton);
    assert.ok(d, "le lien n'ouvre rien");
    assert.deepEqual(
      d.lignes.map((l) => [l.origine, l.ticket?.fournisseur, l.libelle, l.verification.etat]),
      [
        ["ticket", "Point P", "Payé par carte", "a_verifier"],
        ["ticket", "Brico Dépôt", "Payé en espèces", "a_verifier"],
        ["ticket", "Leroy Merlin", "Paiement non dit", "a_verifier"],
        ["ticket", "Cedeo", "Payé par chèque", "a_verifier"],
      ]
    );
    // Son choix B du 22 décembre 2026 : à l'écran, sous « Paiement », la pièce et son paiement.
    const aLEcran = lignesAVerifier(d.lignes);
    assert.deepEqual(aLEcran.map((l) => l.libelle), ["Ticket Point P, payé par carte", "Ticket Brico Dépôt, payé en espèces", "Ticket Leroy Merlin, paiement non dit", "Ticket Cedeo, payé par chèque"]);
    assert.ok(aLEcran.every((l) => l.parSaPiece), "un ticket entré seul ne nomme pas sa colonne « Paiement »");
  });

  await test("elle rejette un ticket : son verdict vise le ticket, et Mes dossiers le compte", async () => {
    assert.deepEqual(await poserVerdictParJeton(jeton, pointP, "rejete", "Photo illisible"), { ok: true });
    const d = (await dossierParJeton(jeton))!;
    assert.deepEqual(d.lignes.find((l) => l.id === pointP)?.verification, { etat: "rejete", note: "Photo illisible", avaitValide: false });
    const [v] = await verificationsDesDossiers(ctx);
    assert.equal(v.total, 4, "Mes dossiers ne compte pas les tickets entrés seuls");
    assert.deepEqual(v.rejets.map((r) => [r.ligne.ticket?.fournisseur, r.note]), [["Point P", "Photo illisible"]]);
  });

  // Son choix B du 22 décembre 2026 : chez elle, l'attestation aussi dit la
  // pièce ET comment elle a été payée ; Mes dossiers garde le nom de la pièce.
  await test("sur l'attestation qu'elle signe, un ticket entré seul porte le nom de sa pièce et comment il a été payé ; dans Mes dossiers, sa pièce", async () => {
    for (const l of (await dossierParJeton(jeton))!.lignes.filter((x) => x.id !== pointP)) assert.deepEqual(await poserVerdictParJeton(jeton, l.id, "valide", null), { ok: true });
    const a = await dossierASignerParJeton(jeton, new Date());
    assert.ok(a.ok, `le dossier à signer ne s'ouvre pas : ${a.ok ? "" : a.raison}`);
    assert.deepEqual(a.dossier.lignes.map((l) => l.libelle), ["Ticket Point P, payé par carte", "Ticket Brico Dépôt, payé en espèces", "Ticket Leroy Merlin, paiement non dit", "Ticket Cedeo, payé par chèque"]);
    const [v] = await verificationsDesDossiers(ctx);
    assert.equal(carteDeLaLigne(v.rejets[0]!.ligne, [], [], "Photo illisible").qui, "Point P", "la carte du rejet s'appelle comme son paiement");
  });

  await test("rejeté, un ticket rangé ne s'efface toujours pas : il quitterait le dossier qu'elle vérifie", async () => {
    assert.deepEqual(await supprimerAchatAction(pointP), { ok: false, raison: "Cet achat est dans un dossier arrêté. Il ne s'efface plus." });
  });

  await test("la base refuse un verdict qui vise une ligne et un ticket, ou rien", async () => {
    for (const [mouvement, achat] of [[pointP, pointP], [null, null]] as const) {
      const code = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
        tx.execute(sql`INSERT INTO verdicts_comptable (entreprise_id, dossier_id, mouvement_id, achat_id, verdict) VALUES (${ctx.entrepriseId}, ${novRange!.id}, ${mouvement}, ${achat}, 'valide')`)
      ).then(
        () => "accepté",
        (err: { code?: string; cause?: { code?: string } }) => err?.cause?.code ?? err?.code
      );
      assert.equal(code, "23514", `un verdict (${mouvement}, ${achat}) passe la base`);
    }
  });

  // ─── Décembre : un ticket, puis la banque arrive ──────────────────────────
  const pointPDec = await acheter({ fournisseur: "Point P", date: "2026-12-03", ttc: "36", tva: "6", moyen: "carte" });

  await test("un ticket d'un autre dossier ne se vérifie pas par ce lien", async () => {
    assert.deepEqual(await poserVerdictParJeton(jeton, pointPDec, "valide", null), { ok: false, raison: "Cette ligne n'est pas dans le dossier." });
  });
  await ajouterMouvements(ctx, [
    ligneBanque("sb-pointp", "2026-12-04", "120.00", "sortie", "CB POINT P"),
    ligneBanque("sb-leroy", "2026-12-06", "240.00", "sortie", "VIR LEROY MERLIN"),
    ligneBanque("sb-brico", "2026-12-08", "48.00", "sortie", "CB BRICO DEPOT"),
  ]);
  const ligneDec = (libelle: string) => ligneDe(ctx, libelle, "2026-12-01", "2026-12-31");

  await test("un ticket payé en espèces ne se relie à aucune ligne de banque, et ne s'y propose pas", async () => {
    assert.deepEqual(await relierTicket(ctx, (await ligneDec("CB BRICO DEPOT")).id, brico, "patron"), {
      ok: false,
      raison: "Ce ticket est payé en espèces : aucune ligne de banque ne le paie.",
    });
    const libres = await ticketsLibres(ctx, "2026-11-01", "2026-12-31");
    assert.ok(libres.some((t) => t.id === leroy), "le contrôle ne mesure rien : aucun ticket libre");
    assert.ok(!libres.some((t) => t.id === brico), "le ticket payé en espèces est proposé à une ligne de banque");
  });

  for (const [libelle, ticket] of [["CB POINT P", pointP], ["VIR LEROY MERLIN", leroy]] as const) {
    const r = await relierTicket(ctx, (await ligneDec(libelle)).id, ticket, "patron");
    assert.ok(r.ok, `« ${libelle} » ne se relie pas : ${!r.ok ? r.raison : ""}`);
  }

  await test("la banque arrivée, un mois compte ce que l'année compte pour lui : chaque achat une fois", async () => {
    const deuxMois = await releveDesJours(ctx, "2026-11-01", "2026-12-31");
    const novembre = await releveDesJours(ctx, "2026-11-01", "2026-11-30");
    const decembre = await releveDesJours(ctx, "2026-12-01", "2026-12-31");
    // 468 de tickets en novembre, 36 en décembre, et le retrait de 48 qu'aucun ticket n'explique.
    assert.equal(sorties(deuxMois), 55200);
    // Point P et Leroy Merlin sont payés par leur ligne de décembre : ils ne comptent plus en novembre.
    assert.deepEqual(novembre.lignes.map((l) => l.ticket?.fournisseur), ["Brico Dépôt", "Cedeo"]);
    assert.equal(sorties(novembre) + sorties(decembre), sorties(deuxMois), "un achat compte dans un mois et encore dans l'autre");
    assert.ok(!deuxMois.lignes.some((l) => l.origine === "ticket" && (l.id === pointP || l.id === leroy)), "un ticket payé par sa ligne compte deux fois");
  });

  await test("un achat en espèces que la caisse ne couvre pas se compose : ce qu'elle n'avait pas, il l'a apporté, la caisse d'avant comptée", async () => {
    // 200 reçus et 150 sortis avant le premier dossier, 360 reçus et 48
    // sortis en novembre : il reste 362. Un achat de 380 en prend 362 à la
    // caisse et 18 de sa poche, et seulement si les 150 et les 48 sont bien
    // comptés (sans eux, 512 ou 410 le couvriraient, et rien ne serait
    // apporté). L'entreprise n'a pas de capital : l'apport va au 108. Le même
    // calcul ouvre « Voir le dossier » (`apercu/page.tsx`). Effacé quoi qu'il
    // arrive : resté, il fausserait les numéros de décembre, et un autre test
    // serait accusé à sa place.
    const gros = await acheter({ fournisseur: "Quincaillerie", date: "2026-12-10", ttc: "380", tva: "63.33", moyen: "especes" });
    try {
      const fec = lireFec((await composer(ctx, null, "2026-12-31", "2027-01-02")).fec);
      assert.equal(totalAu(ecrituresDe(fec, "Quincaillerie", "CA"), "530", "credit"), 362, "la caisse ne donne pas ce qu'elle avait");
      assert.deepEqual(ecrituresDe(fec, "Quincaillerie", "OD").map((l) => [l.CompteNum, l.debit, l.credit]), [["401", 18, 0], ["108", 0, 18]]);
      assert.deepEqual([...new Set(ecrituresDe(fec, "Quincaillerie", "OD").map((l) => l.EcritureLib))], ["Apport personnel, Quincaillerie"], "l'apport ne dit pas quel achat il a payé");
      assert.equal(solde(fec, "401", (l) => l.CompAuxLib === "Quincaillerie"), 0, "le fournisseur payé reste dû");
      assert.equal(new Set(duFournisseur(fec, "Quincaillerie").map((l) => l.EcritureLet)).size, 1, "ses trois lignes ne portent pas la même lettre");
    } finally {
      assert.deepEqual(await supprimerAchatAction(gros), { ok: true }, "un ticket d'aucun dossier arrêté s'efface");
    }
  });

  const dec = await composer(ctx, null, "2026-12-31", "2027-01-02");
  const fecDec = lireFec(dec.fec);

  await test("décembre tient son format, et seul le retrait non justifié attend", () => {
    assert.equal(dec.enAttente, 1);
    assert.deepEqual(dec.desequilibrees, []);
    assert.deepEqual(fautesDeFormat(dec.fec, "2026-12-01", "2026-12-31"), []);
    assert.deepEqual(ecartsDeLaBalance(dec, fecDec), []);
  });

  await test("les numéros de décembre prennent la suite des tickets de novembre", () => {
    const achats = onglet(dec, "Achats");
    const banque = onglet(dec, "Banque");
    assert.deepEqual(
      sansEntete(achats).map((r) => [r[colonne(achats, "Pièce")], r[colonne(achats, "TTC")]]),
      [["A 005", 36]]
    );
    assert.deepEqual(
      sansEntete(banque).map((r) => [r[colonne(banque, "Libellé de la banque")], r[colonne(banque, "Pièce")]]),
      [
        ["CB POINT P", "A 006"],
        ["VIR LEROY MERLIN", "A 007"],
      ]
    );
  });

  await test("la banque qui paie un ticket non dit d'un dossier arrêté solde son fournisseur, sans le racheter", () => {
    assert.equal(totalAu(ecrituresDe(fecDec, "Leroy Merlin", "BQ"), "512", "credit"), 240);
    assert.deepEqual(ecrituresDe(fecDec, "Leroy Merlin", "HA"), [], "le ticket de novembre est racheté en décembre");
    // Novembre n'avait écrit que son achat : c'est lui que la ligne solde.
    const dette = (fec: LigneFec[], journal: string) => solde(ecrituresDe(fec, "Leroy Merlin", journal), "401");
    assert.equal(dette(fecNov, "HA") + dette(fecDec, "BQ"), 0);
  });

  await test("le PDF de décembre ne recompte pas les tickets de novembre que sa banque paie", async () => {
    const pdf = serre(await texteDuPdf(dec.pdf));
    assert.equal(quatreChiffres(pdf)?.[3], "-36,00€", "une dépense de novembre est recomptée en décembre");
    assert.ok(pdf.includes(serre("Déjà payé au dossier d'avant")), "la ligne déjà payée par carte ne dit pas qu'elle n'écrit rien");
  });

  await test("la banque qui paie un ticket déjà payé par carte n'écrit rien : il n'est payé qu'une fois", () => {
    const pointPEnDec = duFournisseur(fecDec, "Point P");
    assert.deepEqual([...new Set(pointPEnDec.map((l) => l.EcritureDate))], ["20261203"], "la carte de novembre est payée une seconde fois");
    assert.equal(solde(fecDec, "401", (l) => l.CompAuxLib === "Point P"), 0);
    assert.equal(totalAu(fecDec, "512", "credit"), 276, "la banque de décembre paie autre chose que 36 + 240");
    const banque = onglet(dec, "Banque");
    const cb = sansEntete(banque).find((r) => r[colonne(banque, "Libellé de la banque")] === "CB POINT P");
    assert.equal(cb?.[colonne(banque, "Compte")], "", "la ligne déjà payée affiche un compte qu'elle n'écrit pas");
  });

  // ─── Un dossier arrêté avant cette règle ──────────────────────────────────
  const avant = await entreprisesRepo.creerEntreprise({ nom: "Atelier Avant" }, { email: `avant-${marque}@t.test` });
  const ctxAvant: Ctx = { utilisateurId: avant.utilisateurId, entrepriseId: avant.entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = avant.utilisateurId;
  await acheter({ fournisseur: "Gedimat", date: "2026-10-05", ttc: "60", tva: "10", moyen: "carte" });
  const parSaLigne = await acheter({ fournisseur: "Würth", date: "2026-10-10", ttc: "120", tva: "20", moyen: "carte" });
  await ajouterMouvements(ctxAvant, [ligneBanque("av-wurth", "2026-10-10", "120.00", "sortie", "CB WURTH")]);
  assert.ok((await relierTicket(ctxAvant, (await ligneDe(ctxAvant, "CB WURTH", "2026-10-01", "2026-10-31")).id, parSaLigne, "patron")).ok);
  const octobre = await arreterLeDossier(ctxAvant, { du: "2026-10-01", au: "2026-10-31", maintenant: le("2026-11-02") });
  assert.ok(octobre.ok, `octobre ne s'arrête pas : ${!octobre.ok ? octobre.raison : ""}`);
  // Le dossier rangé avant la migration 0245 porte NULL : on le remet dans cet
  // état, sous le rôle propriétaire (`atlas_app` ne réécrit aucun dossier).
  const admin = new Pool({ connectionString: process.env.DATABASE_ADMIN_URL });
  try {
    const client = await admin.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('app.entreprise_id', $1, true)", [ctxAvant.entrepriseId]);
      const r = await client.query("UPDATE dossiers_comptables SET achats_par_la_piece = NULL WHERE au = '2026-10-31'");
      assert.equal(r.rowCount, 1, "le dossier d'octobre n'a pas été remis dans l'ancienne règle : la suite ne mesure rien");
      await client.query("COMMIT");
    } finally {
      client.release();
    }
  } finally {
    await admin.end();
  }
  const novAvant = await composer(ctxAvant, null, "2026-11-30", "2026-12-02");
  const fecAvant = lireFec(novAvant.fec);

  await test("un ticket qu'un dossier de l'ancienne règle n'a pas écrit entre au premier dossier de la nouvelle", () => {
    assert.equal(totalAu(ecrituresDe(fecAvant, "Gedimat", "HA"), "401", "credit"), 60);
    assert.equal(totalAu(ecrituresDe(fecAvant, "Gedimat", "BQ"), "512", "credit"), 60);
    const achats = onglet(novAvant, "Achats");
    // Octobre, ancienne règle, a rangé une pièce : sa ligne de banque.
    assert.deepEqual(sansEntete(achats).map((r) => [r[colonne(achats, "Pièce")], r[colonne(achats, "Payé à")]]), [["A 002", "Gedimat"]]);
  });

  await test("un ticket que sa ligne a écrit dans un dossier de l'ancienne règle n'y revient jamais", () => {
    assert.deepEqual(duFournisseur(fecAvant, "Würth"), []);
  });

  // ─── Une caisse vidée avant le tout premier dossier ───────────────────────
  // Un achat en espèces de 100 sans rien en caisse, avant tout dossier : il les
  // a sortis de sa poche, la caisse reste à zéro. Comptée comme une simple
  // somme, elle partirait de -100, et les 50 reçus en novembre ne la
  // remonteraient pas : novembre serait refusé pour un trou qui n'existe pas.
  const vide = await entreprisesRepo.creerEntreprise({ nom: "Atelier Caisse Vide" }, { email: `caisse-vide-${marque}@t.test` });
  const ctxVide: Ctx = { utilisateurId: vide.utilisateurId, entrepriseId: vide.entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = vide.utilisateurId;
  await acheter({ fournisseur: "Bigmat", date: "2026-10-20", ttc: "100", tva: "16.67", moyen: "especes" });
  const leroux = await vendre(ctxVide, "M. Leroux", [{ ht: "41.67", taux: "20.00" }], "2026-11-03");
  await noter(ctxVide, leroux.id, { date: "2026-11-03", montant: "50", moyen: "especes" });
  await acheter({ fournisseur: "Tout Faire", date: "2026-11-15", ttc: "30", tva: "5", moyen: "especes" });

  await test("ce qu'un achat d'avant le premier dossier a pris de sa poche ne creuse pas la caisse dont il part", async () => {
    const fec = lireFec((await composer(ctxVide, "2026-11-01", "2026-11-30", "2026-12-02")).fec);
    assert.equal(totalAu(ecrituresDe(fec, "Tout Faire", "CA"), "530", "credit"), 30, "la caisse ne paie pas l'achat de novembre");
    assert.deepEqual(ecrituresDe(fec, "Tout Faire", "OD"), [], "l'achat de novembre est apporté alors que la caisse le couvre");
    assert.deepEqual(duFournisseur(fec, "Bigmat"), [], "un achat d'avant le premier dossier y est écrit");
  });

  // ─── Un ticket d'avant un arrêt, saisi après lui ──────────────────────────
  // Octobre est arrêté avec 100 reçus le 25. Un ticket en espèces du 20,
  // saisi ensuite, entre à novembre, qui le paie par ces 100 : sa caisse finit
  // à zéro. Décembre doit partir de zéro. Une seule marche sur tout
  // l'historique, dans l'ordre des jours, mettrait le ticket du 20 avant les
  // 100 du 25, en ferait un apport, et ferait partir décembre de 100 que les
  // FEC d'octobre et de novembre n'ont plus : le 530 passerait sous zéro.
  const tard = await entreprisesRepo.creerEntreprise({ nom: "Atelier Saisi Tard" }, { email: `saisi-tard-${marque}@t.test` });
  const ctxTard: Ctx = { utilisateurId: tard.utilisateurId, entrepriseId: tard.entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = tard.utilisateurId;
  const blanc = await vendre(ctxTard, "Mme Blanc", [{ ht: "83.33", taux: "20.00" }], "2026-10-25");
  await noter(ctxTard, blanc.id, { date: "2026-10-25", montant: "100", moyen: "especes" });
  const octTard = await arreterLeDossier(ctxTard, { du: "2026-10-01", au: "2026-10-31", maintenant: le("2026-11-02") });
  assert.ok(octTard.ok, `octobre ne s'arrête pas : ${!octTard.ok ? octTard.raison : ""}`);
  await acheter({ fournisseur: "Point Vert", date: "2026-10-20", ttc: "100", tva: "16.67", moyen: "especes" });
  const novTard = await arreterLeDossier(ctxTard, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-02") });
  assert.ok(novTard.ok, `novembre ne s'arrête pas : ${!novTard.ok ? novTard.raison : ""}`);
  await acheter({ fournisseur: "Jardiland", date: "2026-12-10", ttc: "100", tva: "16.67", moyen: "especes" });

  await test("la caisse d'un dossier part de celle que les dossiers d'avant ont laissée, chacun avec ce qu'il a écrit", async () => {
    const fec = lireFec((await composer(ctxTard, "2026-12-01", "2026-12-31", "2027-01-02")).fec);
    assert.deepEqual(ecrituresDe(fec, "Jardiland", "CA"), [], "la caisse paie avec des espèces que novembre a déjà sorties");
    assert.equal(totalAu(ecrituresDe(fec, "Jardiland", "OD"), "108", "credit"), 100, "l'achat de décembre n'est pas apporté");
  });

  // ─── Un repas d'un dossier arrêté ─────────────────────────────────────────
  const auRestaurant = await entreprisesRepo.creerEntreprise({ nom: "Atelier Repas" }, { email: `repas-${marque}@t.test` });
  const ctxRepas: Ctx = { utilisateurId: auRestaurant.utilisateurId, entrepriseId: auRestaurant.entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = auRestaurant.utilisateurId;
  const repasSansPreuves = (fournisseur: string, date: string, ttc: string, tva: string) => {
    const fd = feuille({ fournisseur, date, ttc, tva, moyen: "carte" });
    fd.set("nature", "repas");
    fd.set("repas", "affaires");
    return fd;
  };
  const repas = await ajouterAchatAction(repasSansPreuves("Le Relais", "2026-11-10", "55", "5"));
  assert.ok(repas.ok, `le repas est refusé : ${!repas.ok ? repas.raison : ""}`);
  // Le second entre par sa ligne de banque, du même mois.
  const bistrot = await ajouterAchatAction(repasSansPreuves("Le Bistrot", "2026-11-20", "33", "3"));
  assert.ok(bistrot.ok, `le second repas est refusé : ${!bistrot.ok ? bistrot.raison : ""}`);
  await ajouterMouvements(ctxRepas, [ligneBanque("rp-bistrot", "2026-11-20", "33.00", "sortie", "CB LE BISTROT")]);
  const ligneBistrot = await ligneDe(ctxRepas, "CB LE BISTROT", "2026-11-01", "2026-11-30");
  assert.ok((await relierTicket(ctxRepas, ligneBistrot.id, bistrot.id, "patron")).ok);
  const novRepas = await arreterLeDossier(ctxRepas, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-02") });
  assert.ok(novRepas.ok, `novembre ne s'arrête pas : ${!novRepas.ok ? novRepas.raison : ""}`);
  const [novRepasRange] = await listerDossiers(ctxRepas);
  const lienRepas = await creerLienComptable(ctxRepas, novRepasRange!.id, new Date());
  assert.ok(lienRepas.ok);
  const jetonRepas = (lienRepas as { jeton: string }).jeton;
  const preuves = () => {
    const fd = new FormData();
    fd.set("avecQui", "M. Durand");
    fd.set("pourquoi", "Devis du jardin");
    fd.set("justificatif", "oui");
    return fd;
  };
  const tvaDu = async (id: string) => (await listerAchatsTva(ctxRepas, "2026-11-01", "2026-11-30")).find((x) => x.id === id)?.tvaDeductible;
  const etatDe = async (id: string) => (await dossierParJeton(jetonRepas))!.lignes.find((l) => l.id === id)?.verification.etat;
  const FIGE = { ok: false, raison: "Ce repas est dans un dossier arrêté. Ses preuves ne se complètent plus, sauf si votre comptable le rejette." };

  await test("un repas rangé dans un dossier arrêté ne se complète plus : Ma TVA garderait ce que le FEC a reçu", async () => {
    assert.deepEqual(await completerRepasAction(repas.id, preuves()), FIGE);
    assert.deepEqual(await completerRepasAction(bistrot.id, preuves()), FIGE, "le repas porté par sa ligne se complète après l'arrêt");
    assert.equal(await tvaDu(repas.id), "0.00", "la TVA du repas a changé après l'arrêt");
    // Validé, il reste ce que le FEC a reçu.
    assert.ok((await poserVerdictParJeton(jetonRepas, repas.id, "valide", null)).ok);
    assert.deepEqual(await completerRepasAction(repas.id, preuves()), FIGE, "un repas validé se complète");
  });

  await test("rejeté par sa comptable, le repas entré seul se complète, et lui revient « corrigé »", async () => {
    assert.ok((await poserVerdictParJeton(jetonRepas, repas.id, "rejete", "Avec qui ?")).ok);
    assert.equal(await etatDe(repas.id), "rejete");
    assert.deepEqual(await completerRepasAction(repas.id, preuves()), { ok: true, id: repas.id });
    assert.equal(await tvaDu(repas.id), "5.00");
    assert.equal(await etatDe(repas.id), "corrigee");
  });

  await test("rejeté, le repas porté par sa ligne se complète, et c'est sa ligne qui revient « corrigée »", async () => {
    assert.ok((await poserVerdictParJeton(jetonRepas, ligneBistrot.id, "rejete", "Avec qui ?")).ok);
    assert.equal(await etatDe(ligneBistrot.id), "rejete");
    assert.deepEqual(await completerRepasAction(bistrot.id, preuves()), { ok: true, id: bistrot.id });
    assert.equal(await tvaDu(bistrot.id), "3.00");
    assert.equal(await etatDe(ligneBistrot.id), "corrigee", "la pièce a changé, sa comptable ne le voit pas");
  });

  // ─── Une banque reliée, et la pièce d'un ticket seul ──────────────────────
  const reliee = await entreprisesRepo.creerEntreprise({ nom: "Atelier Relié" }, { email: `reliee-${marque}@t.test` });
  const ctxRelie: Ctx = { utilisateurId: reliee.utilisateurId, entrepriseId: reliee.entreprise.id };
  const especes = await creerAchatTva(ctxRelie, { dateAchat: "2026-11-10", fournisseur: "Boulangerie", totalTtc: 12, tauxTva: 5.5, tvaTicket: 0.63, nature: "autre", saisie: "main", moyenPaiement: "especes", photoCle: `tickets/${ctxRelie.entrepriseId}/boulangerie.jpg` });
  const vente = await vendre(ctxRelie, "M. Blanc", [{ ht: "100", taux: "20.00" }], "2026-11-03");
  await noter(ctxRelie, vente.id, { date: "2026-11-04", montant: "120", moyen: "especes" });
  // Un chèque noté, puis remis à la banque, et la remise reliée à lui : l'argent entre par elle.
  const cheque = await vendre(ctxRelie, "Mme Vert", [{ ht: "200", taux: "20.00" }], "2026-11-03");
  await noter(ctxRelie, cheque.id, { date: "2026-11-05", montant: "240", moyen: "cheque" });
  await ajouterMouvements(ctxRelie, [
    ligneBanque("rl-retrait", "2026-11-09", "50.00", "sortie", "RETRAIT DAB"),
    ligneBanque("rl-remise", "2026-11-07", "240.00", "entree", "REMISE CHEQUES"),
  ]);
  const [paiementDuCheque] = await withEntreprise(ctxRelie.utilisateurId, ctxRelie.entrepriseId, (tx) => tx.select({ id: paiementsFacture.id }).from(paiementsFacture).where(sql`${paiementsFacture.factureId} = ${cheque.id}`));
  const remise = await relierLaRemise(ctxRelie, (await ligneDe(ctxRelie, "REMISE CHEQUES", "2026-11-01", "2026-11-30")).id, paiementDuCheque!.id);
  assert.ok(remise.ok, `la remise ne se relie pas : ${!remise.ok ? remise.raison : ""}`);

  await test("sans banque reliée, un ticket entré seul s'ouvre par lui-même ; effacé ou d'une autre entreprise, non", async () => {
    assert.deepEqual(await pieceDuPatron(ctxRelie, especes.id), { cle: `tickets/${ctxRelie.entrepriseId}/boulangerie.jpg`, nature: "photo" });
    assert.equal(await pieceDuPatron(ctx, especes.id), null, "la pièce d'une autre entreprise s'ouvre");
    const efface = await creerAchatTva(ctxRelie, { dateAchat: "2026-11-11", fournisseur: "Kiosque", totalTtc: 3, tauxTva: 20, tvaTicket: 0.5, nature: "autre", saisie: "main", photoCle: `tickets/${ctxRelie.entrepriseId}/kiosque.jpg` });
    await supprimerAchatTva(ctxRelie, efface.id);
    assert.equal(await pieceDuPatron(ctxRelie, efface.id), null, "la pièce d'un ticket effacé s'ouvre encore");
  });

  await test("sans banque reliée, le retrait, le ticket en espèces et le règlement en liquide comptent ; le chèque remis, par sa remise", async () => {
    const r = await releveDesJours(ctxRelie, "2026-11-01", "2026-11-30");
    assert.deepEqual(r.reglements.map((x) => x.facture.client), ["M. Blanc"], "le chèque remis compte encore à côté de sa remise");
    assert.deepEqual(totauxDuReleve(comptes(r)), { entrees: 36000, sorties: 6200 });
  });

  await enregistrerLiaison(ctxRelie, { session: "essai", comptes: ["compte"], banque: "Banque d'essai", accordJusquAu: le("2027-03-01") });
  await test("une banque reliée reste la seule source : le liquide y passe par le retrait, il ne compte pas deux fois", async () => {
    const r = await releveDesJours(ctxRelie, "2026-11-01", "2026-11-30");
    assert.deepEqual(r.lignes.map((l) => [l.origine, l.libelle]), [["banque", "REMISE CHEQUES"], ["banque", "RETRAIT DAB"]]);
    assert.deepEqual(r.reglements, []);
    const enCours = await releveDuDossier(ctxRelie, await dossierEnCours(ctxRelie, le("2026-11-30")));
    assert.deepEqual(totauxDuReleve(comptes(enCours)), { entrees: 24000, sorties: 5000 });
    // La case parle comme avec une banque : le retrait attend sa pièce.
    assert.deepEqual(await etatDuDossier(ctxRelie, await dossierEnCours(ctxRelie, le("2026-11-30"))), { texte: "1 à justifier", ton: "rouge" });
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
