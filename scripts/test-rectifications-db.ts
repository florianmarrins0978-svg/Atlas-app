import assert from "node:assert/strict";
import { mettreEnRegle } from "./_entreprise-en-regle";
import { Client } from "pg";
import { ajouterMouvements, confirmerLaLigneRecue } from "../src/server/repositories/banque";
import { delier, joindreFactureRecue, poserCategorie, poserMotif, relierTicket } from "../src/server/repositories/pour-mon-comptable";
import { ajouterDevisRecu, creerSociete, poserTotauxDuDevisRecu } from "../src/server/repositories/fournisseurs-partenaires";
import { questionsDeDouble, creerAchatTva, listerAchatsTva, poserCategorieDuTicket, tvaDesAchats } from "../src/server/repositories/achats-tva";
import { facturesAvecPaiements, retirerPaiement } from "../src/server/repositories/paiements-facture";
import { corrigerAchatAction, payerLaFactureAction, supprimerAchatAction, trancherLeDoubleAction } from "../src/app/termines/tva/actions";
import { emporterLeDossier, regarderLeDossier } from "../src/server/dossier-comptable";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { faireLaFactureDAcompte } from "../src/server/repositories/factures-d-acompte";
import { fermerLimiteur } from "../src/server/rate-limit";
import { pool } from "../src/server/db/client";
import { acompteNote, devisParti } from "./_facture-d-acompte";
import { nettoyerBase } from "./_test-db";
import { atelier, arreter, comptes, courant, emporte, j, od, rejeter, sortie, COURANT, DEUX, MAINTENANT, SUIVANT, UN } from "./_dossier-arrete";
import { acheter, arrondi, fecArrete, feuille, ligneBanque, ligneDe, lireFec, noter, onglet, serre, texteDuPdf, vendre, type LigneFec } from "./_simulation-du-dossier";

// ═══════════════════════════════════════════════════════════════════════════
// UNE LIGNE D'UN DOSSIER ARRÊTÉ, CORRIGÉE DEPUIS (migration 0258)
// ═══════════════════════════════════════════════════════════════════════════
//
// Sa plainte du 23 décembre 2026 : « j'ai pu rentrer 2 fois le même ticket ».
// Trois trous d'un dossier arrêté, chacun par ses portes, sous `atlas_app` :
//   1. deux copies d'un ticket déjà arrêtées y restaient deux dépenses ;
//   2. un ticket rejeté puis corrigé changeait à l'écran, dans aucun FEC ;
//   3. un paiement rejeté puis redit autrement, de même.
//
// **La preuve ne lit aucune règle du produit** : l'arrêté et le dossier qui
// suit, additionnés compte par compte, doivent donner les comptes d'un artisan
// qui aurait tout saisi juste du premier coup. Ces comptes sont écrits ici, à
// la main.
//
// Les jours se comptent depuis aujourd'hui : la correction porte le jour de la
// base, et une date écrite sortirait un jour de la fenêtre du dossier.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? (err.stack ?? err.message).split("\n").slice(0, 14).join("\n   ") : err}`);
    failed++;
  }
}

/** Sous le rôle propriétaire : ce qu'un code d'avant a laissé en base, et que l'application ne sait pas écrire. */
// `entreprises` aussi, sous son verrou (`ARCHITECTURE.md` §779) : un de ses états d'avant s'y écrit.
const TABLES_COMME_AVANT = ["dossiers_comptables", "achats_tva", "entreprises"];

async function commeAvant(requete: string, valeurs: unknown[]) {
  const c = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
  await c.connect();
  try {
    await c.query("BEGIN");
    for (const t of TABLES_COMME_AVANT) await c.query(`ALTER TABLE ${t} NO FORCE ROW LEVEL SECURITY`);
    const r = await c.query(requete, valeurs);
    for (const t of TABLES_COMME_AVANT) await c.query(`ALTER TABLE ${t} FORCE ROW LEVEL SECURITY`);
    await c.query("COMMIT");
    assert.ok((r.rowCount ?? 0) > 0, "rien n'a été touché");
  } finally {
    await c.end();
  }
}

async function main() {
  await nettoyerBase();

  await test("trou 2 : un ticket de 10 € lu 100 €, rejeté puis corrigé ; le dossier suivant écrit la différence, une seule fois", async () => {
    const ctx = await atelier("Mal Lu");
    const ticket = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "100", tva: "16,67", moyen: "carte" });
    await acheter({ fournisseur: "Cedeo", date: j(-18), ttc: "60", tva: "10", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX);
    assert.deepEqual(comptes(arrete.fec), { "44566": 26.67, "512": -160, "601": 133.33 });
    assert.deepEqual(od((await courant(ctx)).fec), [], "sans correction, le dossier suivant n'a rien à dire");

    assert.equal((await corrigerAchatAction(ticket, feuille({ fournisseur: "Jardiland", date: j(-20), ttc: "10", tva: "1,67", moyen: "carte" }))).ok, false, "un ticket qu'elle n'a pas rejeté se corrige");
    await rejeter(arrete.jeton, ticket, "10 € sur le ticket, pas 100");
    assert.deepEqual(await corrigerAchatAction(ticket, feuille({ fournisseur: "Jardiland", date: j(-20), ttc: "10", tva: "1,67", moyen: "carte" })), { ok: true });

    const { d, fec } = await courant(ctx);
    assert.deepEqual(comptes(od(fec)), { "44566": -15, "512": 90, "601": -75 });
    assert.deepEqual([...new Set(od(fec).map((l) => [l.JournalCode, l.PieceRef, l.EcritureDate].join(" ")))], [`OD A 001 ${j(0).replaceAll("-", "")}`]);
    // Ce qu'un artisan qui l'aurait saisi 10 € du premier coup aurait écrit.
    assert.deepEqual(comptes(arrete.fec, fec), { "44566": 11.67, "512": -70, "601": 58.33 });

    // Les deux autres fichiers le disent aussi.
    const pdf = serre(await texteDuPdf(d.pdf));
    assert.ok(pdf.includes("Lescorrections"), "le PDF n'a pas sa page");
    assert.ok(pdf.includes("10,00€aulieude100,00€"), "le PDF ne dit pas ce qui a changé");
    assert.equal(onglet(d, "Corrections").slice(1, -1).length, 3);

    // Corrigé une seconde fois avant l'arrêt : une seule écriture, la somme.
    await rejeter(arrete.jeton, ticket, "12 €, en fait");
    assert.deepEqual(await corrigerAchatAction(ticket, feuille({ fournisseur: "Jardiland", date: j(-20), ttc: "12", tva: "2", moyen: "carte" })), { ok: true });
    const second = await courant(ctx);
    assert.deepEqual(comptes(od(second.fec)), { "44566": -14.67, "512": 88, "601": -73.33 });

    // Rangée, la différence ne s'écrit plus ; une correction de plus n'écrit que la sienne.
    const rangee = await arreter(ctx, COURANT);
    assert.deepEqual(od((await courant(ctx, SUIVANT)).fec), []);
    assert.deepEqual(comptes(arrete.fec, rangee.fec), { "44566": 12, "512": -72, "601": 60 });
  });

  await test("trou 2, remis comme avant : la correction s'annule, et rien ne s'écrit", async () => {
    const ctx = await atelier("Remis");
    const ticket = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "100", tva: "16,67", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX);
    await rejeter(arrete.jeton, ticket, "?");
    for (const [ttc, tva] of [["10", "1,67"], ["100", "16,67"]]) assert.deepEqual(await corrigerAchatAction(ticket, feuille({ fournisseur: "Jardiland", date: j(-20), ttc, tva, moyen: "carte" })), { ok: true });
    const { d, fec } = await courant(ctx);
    assert.deepEqual(od(fec), []);
    assert.equal(d.feuilles.some((f) => f.nom === "Corrections"), false);
  });

  await test("trou 1 : deux copies d'un ticket, toutes deux arrêtées ; « En double ? » se pose, et le dossier suivant annule la seconde", async () => {
    const ctx = await atelier("Deux Scans");
    const plein = { dateAchat: j(-20), fournisseur: "TotalEnergies", totalTtc: 10, tauxTva: 20, tvaTicket: 1.67, nature: "carburant" as const, vehicule: "utilitaire" as const, saisie: "main" as const, moyenPaiement: "carte" as const };
    const premier = (await creerAchatTva(ctx, plein))!.id;
    const arrete = await arreter(ctx, DEUX);
    assert.deepEqual(comptes(arrete.fec), { "44566": 1.67, "512": -10, "6061": 8.33 });
    // Avant la question du 22 décembre 2026, rien n'empêchait la seconde copie d'être arrêtée avec la première ;
    // et un dossier arrêté avant la migration 0258 n'a gardé ni ses réglages, ni ses numéros.
    const second = (await creerAchatTva(ctx, plein))!.id;
    await commeAvant("UPDATE achats_tva SET created_at = (SELECT created_at + interval '1 millisecond' FROM achats_tva WHERE id = $2), updated_at = created_at WHERE id = $1", [second, premier]);
    await commeAvant("UPDATE dossiers_comptables SET reglages = NULL, pieces = NULL WHERE id = $1", [arrete.id]);

    const questions = await questionsDeDouble(ctx, (await listerAchatsTva(ctx, j(-70), j(0))).map((a) => a.id));
    assert.deepEqual([...questions.keys()], [second], "la question ne se pose pas sous la seconde copie");
    assert.deepEqual(await trancherLeDoubleAction(second, premier, "la_meme"), { ok: true });
    assert.deepEqual((await listerAchatsTva(ctx, j(-70), j(0))).map((a) => a.id), [premier]);

    const { d, fec } = await courant(ctx);
    // Ce que l'arrêté avait écrit de la seconde copie, repris en entier.
    assert.deepEqual(comptes(od(fec)), { "44566": -1.67, "512": 10, "6061": -8.33 });
    assert.deepEqual([...new Set(od(fec).map((l) => l.PieceRef))], ["A 002"]);
    assert.ok(serre(await texteDuPdf(d.pdf)).includes("Retiré,10,00€"));

    // Son numéro ne sert pas à un autre : le ticket suivant est A 003.
    await acheter({ fournisseur: "Cedeo", date: j(-3), ttc: "60", tva: "10", moyen: "carte" });
    const suite = (await courant(ctx)).fec;
    assert.deepEqual([...new Set(suite.filter((l) => l.CompAuxLib === "Cedeo").map((l) => l.PieceRef))], ["A 003"]);
  });

  await test("trou 3 : une facture d'un dossier, payée dans le suivant par virement ; rejeté, le paiement se redit en espèces, et les comptes suivent", async () => {
    const ctx = await atelier("Paiement Redit");
    const facture = await acheter({ fournisseur: "Point P", date: j(-60), ttc: "480", tva: "80", moyen: "pas_encore" });
    const un = await arreter(ctx, UN, new Date(MAINTENANT.getTime() - 38 * 86_400_000));
    assert.deepEqual(comptes(un.fec), { "401": -480, "44566": 80, "601": 400 });
    assert.deepEqual(await payerLaFactureAction(facture, "virement", j(-15)), { ok: true });
    const deux = await arreter(ctx, DEUX);
    assert.deepEqual(comptes(deux.fec), { "401": 480, "512": -480 });

    await rejeter(deux.jeton, facture, "Rien à la banque");
    assert.deepEqual(await payerLaFactureAction(facture, "especes", j(-15)), { ok: true });
    const { fec } = await courant(ctx);
    // La caisse n'a rien : il l'a payée de sa poche, comme tout achat en espèces sans caisse.
    assert.deepEqual(comptes(od(fec)), { "108": -480, "512": 480 });
    assert.deepEqual(comptes(un.fec, deux.fec, fec), { "108": -480, "44566": 80, "601": 400 });
  });

  await test("ce même paiement, daté d'un autre dossier : l'arrêté le rend, et celui d'aujourd'hui l'écrit à son jour", async () => {
    const ctx = await atelier("Paiement Deplace");
    const facture = await acheter({ fournisseur: "Point P", date: j(-60), ttc: "480", tva: "80", moyen: "pas_encore" });
    const un = await arreter(ctx, UN, new Date(MAINTENANT.getTime() - 38 * 86_400_000));
    assert.deepEqual(await payerLaFactureAction(facture, "virement", j(-15)), { ok: true });
    const deux = await arreter(ctx, DEUX);
    await rejeter(deux.jeton, facture, "Payée plus tard");
    assert.deepEqual(await payerLaFactureAction(facture, "virement", j(-2)), { ok: true });
    const { fec } = await courant(ctx);
    assert.deepEqual(comptes(od(fec)), { "401": -480, "512": 480 });
    assert.deepEqual(comptes(un.fec, deux.fec, fec), { "44566": 80, "512": -480, "601": 400 });
  });

  await test("un ticket daté du mauvais mois quitte l'arrêté : il entre au dossier d'aujourd'hui, même daté d'un autre dossier arrêté, qui ne l'a jamais écrit", async () => {
    const ctx = await atelier("Mauvais Mois");
    await acheter({ fournisseur: "Cedeo", date: j(-60), ttc: "60", tva: "10", moyen: "carte" });
    // Saisi avant les deux arrêts : à sa nouvelle date, le premier devrait l'avoir, et ne l'a pas.
    const ticket = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "24", tva: "4", moyen: "carte" });
    const un = await arreter(ctx, UN, new Date(MAINTENANT.getTime() - 38 * 86_400_000));
    const deux = await arreter(ctx, DEUX);
    await rejeter(deux.jeton, ticket, "Pas ce mois-ci");
    for (const jour of [j(-50), j(-3)]) {
      assert.deepEqual(await corrigerAchatAction(ticket, feuille({ fournisseur: "Jardiland", date: jour, ttc: "24", tva: "4", moyen: "carte" })), { ok: true });
      const { fec } = await courant(ctx);
      assert.deepEqual(comptes(od(fec)), { "44566": -4, "512": 24, "601": -20 }, jour);
      assert.deepEqual(comptes(un.fec, deux.fec, fec), { "44566": 14, "512": -84, "601": 70 }, jour);
    }
    // Rendu à sa première date, rien n'a bougé.
    assert.deepEqual(await corrigerAchatAction(ticket, feuille({ fournisseur: "Jardiland", date: j(-20), ttc: "24", tva: "4", moyen: "carte" })), { ok: true });
    assert.deepEqual((await courant(ctx)).fec, []);
  });

  await test("un ticket rejeté se retire ; validé, ou jamais regardé, il reste", async () => {
    const ctx = await atelier("Retire");
    const ticket = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "100", tva: "16,67", moyen: "especes" });
    const arrete = await arreter(ctx, DEUX);
    assert.deepEqual(comptes(arrete.fec), { "108": -100, "44566": 16.67, "601": 83.33 });
    assert.equal((await supprimerAchatAction(ticket)).ok, false);
    await rejeter(arrete.jeton, ticket, "Ce n'est pas à vous");
    assert.deepEqual(await supprimerAchatAction(ticket), { ok: true });
    const { fec } = await courant(ctx);
    // Payé de sa poche, c'est à lui que l'argent revient, pas à la caisse.
    assert.deepEqual(comptes(arrete.fec, fec), {});
  });

  await test("sa catégorie touchée après un rejet passe au dossier suivant, avec le numéro que l'arrêté avait écrit pour l'ancienne", async () => {
    const ctx = await atelier("Categorie");
    const ticket = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "24", tva: "4", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX);
    await rejeter(arrete.jeton, ticket, "Des végétaux");
    // Entre-temps, il a changé le numéro de l'ancienne catégorie : l'arrêté, lui, a écrit 601.
    await commeAvant("UPDATE entreprises SET numeros_comptes = '{\"materiaux\": \"605\"}'::jsonb WHERE id = $1", [ctx.entrepriseId]);
    assert.deepEqual(await poserCategorieDuTicket(ctx, ticket, "outillage"), { ok: true });
    const { fec } = await courant(ctx);
    assert.deepEqual(comptes(od(fec)), { "601": -20, "6063": 20 });
  });

  await test("une ligne de la banque rejetée : son motif, sa catégorie et son ticket changent, et le dossier suivant les écrit", async () => {
    const ctx = await atelier("Ligne");
    await ajouterMouvements(ctx, [
      ligneBanque("loyer", j(-30), "350.00", "sortie", "PRLV SCI"),
      ligneBanque("cb", j(-25), "60.00", "sortie", "CB STATION"),
      ligneBanque("perso", j(-24), "500.00", "entree", "VIR PERSO"),
    ]);
    const loyer = await ligneDe(ctx, "PRLV SCI", ...DEUX);
    const cb = await ligneDe(ctx, "CB STATION", ...DEUX);
    const perso = await ligneDe(ctx, "VIR PERSO", ...DEUX);
    const ticket = await acheter({ fournisseur: "Station du Val", date: j(-25), ttc: "60", tva: "10", moyen: "carte", nature: "carburant" });
    assert.ok((await relierTicket(ctx, cb.id, ticket, "patron")).ok);
    assert.ok((await poserMotif(ctx, loyer.id, "loyer")).ok);
    assert.ok((await poserMotif(ctx, perso.id, "perso")).ok);
    const arrete = await arreter(ctx, DEUX);
    assert.deepEqual(comptes(arrete.fec), { "108": -500, "44566": 10, "512": 90, "6061": 50, "6132": 350 });
    assert.equal((await poserCategorie(ctx, loyer.id, "assurances")).ok, false);

    for (const id of [loyer.id, cb.id, perso.id]) await rejeter(arrete.jeton, id, "À revoir");
    assert.ok((await poserCategorie(ctx, loyer.id, "assurances")).ok);
    // Le ticket se détache : la ligne attend sa pièce au 471, le ticket entre au dossier d'aujourd'hui par lui-même.
    assert.ok((await delier(ctx, cb.id)).ok);
    const detache = (await courant(ctx)).fec;
    assert.deepEqual(comptes(arrete.fec, detache), { "108": -500, "44566": 10, "471": 60, "512": 30, "6061": 50, "616": 350 });
    // Relié de nouveau, il reprend sa place : la ligne n'a rien à corriger.
    assert.ok((await relierTicket(ctx, cb.id, ticket, "patron")).ok);
    assert.deepEqual(comptes(arrete.fec, (await courant(ctx)).fec), { "108": -500, "44566": 10, "512": 90, "6061": 50, "616": 350 });
    assert.deepEqual([...new Set(od((await courant(ctx)).fec).map((l) => String(l.PieceRef)))], ["A 001"]);
  });

  await test("une facture illisible jointe à sa ligne, ses totaux tapés ensuite : la dépense s'écrit une fois ; arrêtée, elle attend le rejet", async () => {
    const ctx = await atelier("Illisible");
    const jointe = async (cle: string, jour: string) => {
      const societe = await creerSociete(ctx, "fournisseur", `Pépinière ${cle}`);
      const facture = await ajouterDevisRecu(ctx, societe.id, { nom: `Facture ${cle}`, fichierCle: `factures/${ctx.entrepriseId}/${cle}.jpg`, fichierNom: null, nature: "photo", genre: "facture" });
      await ajouterMouvements(ctx, [ligneBanque(cle, jour, "120.00", "sortie", `CB ${cle}`)]);
      const ligne = await ligneDe(ctx, `CB ${cle}`, UN[0], j(0));
      assert.ok((await joindreFactureRecue(ctx, ligne.id, facture.id)).ok);
      return { ligne, taper: () => poserTotauxDuDevisRecu(ctx, facture.id, { totalHt: "100.00", totalTtc: "120.00" }, `tickets/${ctx.entrepriseId}/${cle}.jpg`) };
    };
    const rangee = await jointe("RANGEE", j(-20));
    const arrete = await arreter(ctx, DEUX);
    // Sans aucun total lu, sa catégorie ne se devine pas : le compte d'attente.
    assert.deepEqual(comptes(arrete.fec), { "471": 120, "512": -120 });

    const enCours = await jointe("ENCOURS", j(-2));
    assert.deepEqual(await enCours.taper(), { ok: true });
    assert.deepEqual(comptes((await courant(ctx)).fec), { "44566": 20, "512": -120, "601": 100 });

    assert.equal((await rangee.taper()).ok, false, "les totaux d'une ligne que sa comptable n'a pas rejetée changent");
    await rejeter(arrete.jeton, rangee.ligne.id, "Quelle TVA ?");
    assert.deepEqual(await rangee.taper(), { ok: true });
    assert.deepEqual(comptes(arrete.fec, (await courant(ctx)).fec), { "44566": 40, "512": -240, "601": 200 });
  });

  await test("un client qui a trop versé : son règlement retiré après l'arrêt, ne laisse rien derrière lui", async () => {
    const ctx = await atelier("Trop Verse");
    const f = await vendre(ctx, "Mme Roux", [{ ht: "750", taux: "20.00" }], j(-30));
    await ajouterMouvements(ctx, [ligneBanque("vir", j(-25), "1000.00", "entree", "VIR MME ROUX")]);
    const ligne = await ligneDe(ctx, "VIR MME ROUX", ...DEUX);
    assert.ok((await confirmerLaLigneRecue(ctx, ligne.id, f.id, "900.00", "virement")).ok);
    const arrete = await arreter(ctx, DEUX);
    assert.deepEqual(comptes(arrete.fec), { "411": -100, "44571": -150, "512": 1000, "706": -750 });
    const [p] = (await facturesAvecPaiements(ctx)).find((x) => x.id === f.id)!.paiements;
    assert.equal(await retirerPaiement(ctx, p!.id), null);
    // Elle redoit tout, et ses 1 000 € attendent au 471 ce qu'ils paient.
    const { fec } = await courant(ctx);
    const total = comptes(arrete.fec, fec);
    assert.equal(total["411"], 900);
    assert.equal(total["471"], -1000);
    assert.equal(total["512"], 1000);
  });

  // ─── Tant que personne n'a emporté ses fichiers, l'arrêté se refait ────────

  await test("corrigé avant que personne ne l'emporte, l'arrêté part juste ; après, sa correction va au dossier suivant", async () => {
    const ctx = await atelier("Refait");
    const ticket = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "100", tva: "16,67", moyen: "carte" });
    await acheter({ fournisseur: "Cedeo", date: j(-18), ttc: "60", tva: "10", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX, MAINTENANT, true);
    const saisir = (ttc: string, tva: string) => corrigerAchatAction(ticket, feuille({ fournisseur: "Jardiland", date: j(-20), ttc, tva, moyen: "carte" }));
    await rejeter(arrete.jeton, ticket, "10 € sur le ticket, pas 100");
    assert.deepEqual(await saisir("10", "1,67"), { ok: true });

    // Le regarder montre la correction, et ne l'emporte pas : rien n'est rangé, rien ne s'écrit au suivant.
    const vu = serre(await texteDuPdf((await regarderLeDossier(ctx, arrete.id))!.contenu));
    assert.ok(vu.includes("10,00€") && !vu.includes("100,00€"), "la visionneuse montre encore l'ancien montant");
    assert.deepEqual(await sortie(ctx, arrete.id), { sorti: false, refait: false });
    assert.deepEqual(od((await courant(ctx)).fec), []);

    // Emporté, il est ce qu'il aurait été saisi juste du premier coup, dans ses trois fichiers.
    const refait = await emporte(ctx, arrete.id);
    assert.deepEqual(comptes(refait), { "44566": 11.67, "512": -70, "601": 58.33 });
    assert.deepEqual([...new Set(refait.map((l) => l.PieceRef))].sort(), ["A 001", "A 002"], "les numéros de pièce ont bougé");
    assert.deepEqual(await sortie(ctx, arrete.id), { sorti: true, refait: true });
    const pdf = serre(await texteDuPdf((await emporterLeDossier(ctx, arrete.id, "pdf"))!.contenu));
    assert.ok(pdf.includes("10,00€") && !pdf.includes("100,00€"), "le PDF emporté porte l'ancien montant");
    assert.equal(Buffer.from((await emporterLeDossier(ctx, arrete.id, "excel"))!.contenu.subarray(0, 2)).toString("latin1"), "PK");
    assert.deepEqual(od((await courant(ctx)).fec), [], "la correction s'écrit deux fois");

    // Corrigé de nouveau : l'exemplaire emporté ne bouge plus, et la différence part de lui.
    await rejeter(arrete.jeton, ticket, "12 €, en fait");
    assert.deepEqual(await saisir("12", "2"), { ok: true });
    assert.deepEqual(await emporte(ctx, arrete.id), refait);
    const { fec } = await courant(ctx);
    assert.deepEqual(comptes(od(fec)), { "44566": 0.33, "512": -2, "601": 1.67 });
    assert.deepEqual(comptes(refait, fec), { "44566": 12, "512": -72, "601": 60 });
  });

  await test("deux personnes l'emportent au même instant : une seule version refaite, la même pour les deux", async () => {
    const ctx = await atelier("Ensemble");
    const ticket = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "100", tva: "16,67", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX, MAINTENANT, true);
    await rejeter(arrete.jeton, ticket, "10 €");
    assert.deepEqual(await corrigerAchatAction(ticket, feuille({ fournisseur: "Jardiland", date: j(-20), ttc: "10", tva: "1,67", moyen: "carte" })), { ok: true });
    const [un, deux] = await Promise.all([emporterLeDossier(ctx, arrete.id, "pdf"), emporterLeDossier(ctx, arrete.id, "pdf")]);
    assert.deepEqual(Buffer.from(un!.contenu), Buffer.from(deux!.contenu));
  });

  await test("un dossier où tout se croise se refait à l'identique, hors de la ligne corrigée", async () => {
    const ctx = await atelier("Tout Croise");
    const roux = await vendre(ctx, "Mme Roux", [{ ht: "750", taux: "20.00" }, { ht: "100", taux: "10.00" }], j(-30));
    const petit = await vendre(ctx, "M. Petit", [{ ht: "200", taux: "20.00" }], j(-28));
    await noter(ctx, petit.id, { date: j(-26), montant: "100.00", moyen: "especes" });
    await noter(ctx, petit.id, { date: j(-24), montant: "50.00", moyen: "cheque", numero: "12" });
    await ajouterMouvements(ctx, [
      ligneBanque("vir", j(-25), "500.00", "entree", "VIR MME ROUX"),
      ligneBanque("loyer", j(-24), "350.00", "sortie", "PRLV SCI"),
      ligneBanque("cb", j(-23), "60.00", "sortie", "CB STATION"),
      ligneBanque("depot", j(-22), "30.00", "entree", "VERSEMENT ESPECES"),
    ]);
    const la = async (nom: string) => (await ligneDe(ctx, nom, ...DEUX)).id;
    assert.ok((await confirmerLaLigneRecue(ctx, await la("VIR MME ROUX"), roux.id, "1010.00", "virement")).ok);
    assert.ok((await poserMotif(ctx, await la("PRLV SCI"), "loyer")).ok);
    assert.ok((await poserMotif(ctx, await la("VERSEMENT ESPECES"), "especes")).ok);
    const plein = await acheter({ fournisseur: "Station du Val", date: j(-23), ttc: "60", tva: "10", moyen: "carte", nature: "carburant" });
    assert.ok((await relierTicket(ctx, await la("CB STATION"), plein, "patron")).ok);
    const especes = await acheter({ fournisseur: "Jardiland", date: j(-21), ttc: "24", tva: "4", moyen: "especes" });
    await acheter({ fournisseur: "Cedeo", date: j(-20), ttc: "90", tva: "15", moyen: "especes" });
    await acheter({ fournisseur: "Paysagiste Sud", date: j(-19), ttc: "300", moyen: "carte", autoliquidation: true });
    const arrete = await arreter(ctx, DEUX, MAINTENANT, true);
    const avant = comptes(arrete.fec);

    // Un achat en espèces rejeté : la caisse en rend 12, et l'achat d'après, qui la vidait, prend moins de la poche.
    await rejeter(arrete.jeton, especes, "12 €");
    assert.deepEqual(await corrigerAchatAction(especes, feuille({ fournisseur: "Jardiland", date: j(-21), ttc: "12", tva: "2", moyen: "especes" })), { ok: true });
    const refait = await emporte(ctx, arrete.id);
    assert.deepEqual(await sortie(ctx, arrete.id), { sorti: true, refait: true }, "ses fichiers ne se sont pas refaits");
    const apres = comptes(refait);
    const de = (c: Record<string, number>, compte: string) => c[compte] ?? 0;
    const changes = Object.fromEntries([...new Set([...Object.keys(avant), ...Object.keys(apres)])].flatMap((c) => (arrondi(de(apres, c) - de(avant, c)) === 0 ? [] : [[c, arrondi(de(apres, c) - de(avant, c))]])));
    assert.equal(arrondi((changes["530"] ?? 0) + (changes["108"] ?? 0)), 12);
    delete changes["530"];
    delete changes["108"];
    assert.deepEqual(changes, { "44566": -2, "601": -10 });
    const saPiece = arrete.fec.find((l) => l.CompAuxLib === "Jardiland")!.PieceRef;
    const horsLui = (fec: LigneFec[]) => [...new Set(fec.map((l) => l.PieceRef))].filter((r) => r !== saPiece).map((r) => [r, comptes(fec.filter((l) => l.PieceRef === r && !["530", "108"].includes(String(l.CompteNum))))]);
    assert.deepEqual(horsLui(refait), horsLui(arrete.fec));
    assert.deepEqual(od((await courant(ctx)).fec), []);
  });

  await test("une facture d'acompte faite après l'arrêt : l'arrêté refait garde le devis pour pièce, le dossier suivant la range", async () => {
    const ctx = await atelier("Acompte Apres");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { acomptePourcent: "30" } });
    // Une facture d'acompte est une facture : Mon entreprise en règle, ce qu'il
    // facture compris (migration 0262), sans quoi elle se refuse.
    await mettreEnRegle(ctx);
    const pro = await devisParti(ctx, { nom: "SARL Les Halles", civilite: "entreprise", adresse: "4 place du Marché, 13000 Marseille", siret: "552 100 554 00025" });
    const acompte = await acompteNote(ctx, pro.chantierId);
    const ticket = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "24", tva: "4", moyen: "carte" });
    const arrete = await arreter(ctx, [DEUX[0], j(0)], new Date(), true);
    const deLAcompte = (fec: LigneFec[]) => fec.filter((l) => String(l.CompteNum).startsWith("4191")).map((l) => [l.PieceRef, l.PieceDate, l.debit, l.credit]);
    assert.deepEqual([...new Set(deLAcompte(arrete.fec).map((l) => l[0]))], [pro.devis], "sans facture d'acompte, sa pièce est le devis");

    const faite = await faireLaFactureDAcompte(ctx, acompte);
    assert.ok(faite.ok, faite.ok ? "" : faite.raison);
    await rejeter(arrete.jeton, ticket, "12 €");
    assert.deepEqual(await corrigerAchatAction(ticket, feuille({ fournisseur: "Jardiland", date: j(-20), ttc: "12", tva: "2", moyen: "carte" })), { ok: true });

    const vu = serre(await texteDuPdf((await regarderLeDossier(ctx, arrete.id))!.contenu));
    assert.ok(vu.includes("12,00€"), "l'arrêté ne se refait plus : la facture d'acompte faite depuis change la pièce de son acompte");
    assert.equal(vu.includes(faite.factureDAcompte.numero), false, "le PDF refait nomme une facture d'acompte faite après l'arrêt");
    const refait = await emporte(ctx, arrete.id);
    assert.deepEqual(await sortie(ctx, arrete.id), { sorti: true, refait: true }, "ses fichiers ne se sont pas refaits");
    assert.deepEqual(deLAcompte(refait), deLAcompte(arrete.fec), "corriger un ticket a changé la pièce de l'acompte");

    const suivant = await courant(ctx, SUIVANT);
    assert.deepEqual(onglet(suivant.d, "Ventes").slice(1, -1).map((r) => r[0]), [faite.factureDAcompte.numero], "le dossier suivant ne range pas la facture d'acompte");
  });

  await test("un règlement retiré entre-temps : l'arrêté ne se refait plus, garde ses fichiers, et tout s'écrit au suivant, aperçu compris", async () => {
    const ctx = await atelier("Ne Se Refait Pas");
    const f = await vendre(ctx, "Mme Roux", [{ ht: "750", taux: "20.00" }], j(-30));
    await noter(ctx, f.id, { date: j(-25), montant: "900.00", moyen: "cheque", numero: "77" });
    const ticket = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "100", tva: "16,67", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX, MAINTENANT, true);
    const [p] = (await facturesAvecPaiements(ctx)).find((x) => x.id === f.id)!.paiements;
    assert.equal(await retirerPaiement(ctx, p!.id), null);
    await rejeter(arrete.jeton, ticket, "10 €");
    assert.deepEqual(await corrigerAchatAction(ticket, feuille({ fournisseur: "Jardiland", date: j(-20), ttc: "10", tva: "1,67", moyen: "carte" })), { ok: true });

    const { fec } = await courant(ctx);
    assert.deepEqual(comptes(od(fec)), { "44566": -15, "512": 90, "601": -75 });
    assert.deepEqual(await sortie(ctx, arrete.id), { sorti: true, refait: false });
    assert.deepEqual(await emporte(ctx, arrete.id), arrete.fec);
    assert.deepEqual(comptes(arrete.fec, fec), { "411": 900, "44566": 1.67, "44574": -150, "512": -10, "601": 8.33, "706": -750 });
  });

  await test("arrêter le suivant ferme celui d'avant : sa correction y entre, et le nouveau n'en dit rien", async () => {
    const ctx = await atelier("Le Suivant");
    const ticket = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "100", tva: "16,67", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX, MAINTENANT, true);
    await rejeter(arrete.jeton, ticket, "10 €");
    assert.deepEqual(await corrigerAchatAction(ticket, feuille({ fournisseur: "Jardiland", date: j(-20), ttc: "10", tva: "1,67", moyen: "carte" })), { ok: true });
    await acheter({ fournisseur: "Cedeo", date: j(-3), ttc: "60", tva: "10", moyen: "carte" });
    const suivant = await arreter(ctx, COURANT, MAINTENANT, true);
    assert.deepEqual(await sortie(ctx, arrete.id), { sorti: true, refait: true });
    assert.deepEqual(await sortie(ctx, suivant.id), { sorti: false, refait: false });
    const range = lireFec(await fecArrete(ctx, suivant.id));
    assert.deepEqual(od(range), []);
    assert.deepEqual(comptes(await emporte(ctx, arrete.id), range), { "44566": 11.67, "512": -70, "601": 58.33 });
  });

  await test("Ma TVA : le mois arrêté garde ce qu'il a déclaré, et chaque correction se compte au mois où elle est faite", async () => {
    const ctx = await atelier("Ma TVA");
    const lu = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "120", tva: "20", moyen: "carte" });
    const retire = await acheter({ fournisseur: "Cedeo", date: j(-19), ttc: "60", tva: "10", moyen: "carte" });
    const roux = await acheter({ fournisseur: "SARL Roux", date: j(-18), ttc: "1000", tva: "0", moyen: "virement", autoliquidation: true });
    const redate = await acheter({ fournisseur: "Point P", date: j(-17), ttc: "36", tva: "6", moyen: "carte" });
    const tva = async ([debut, fin]: readonly [string, string]) => {
      const t = await tvaDesAchats(ctx, debut, fin);
      return {
        achats: t.achats.map((a) => [a.fournisseur, a.tvaDeductible, a.ensuite && (a.ensuite.retire ? "retiré" : "corrigé")]),
        corrections: Object.fromEntries(t.corrections.map((c) => [c.fournisseur, c.parts.map((p) => [p.montant, p.deductible, p.autoliquidee])])),
        totaux: [t.deductible, t.autoliquide.tva, t.autoliquide.base],
      };
    };
    const [arretee, neuve] = [await tva(DEUX), await tva(COURANT)];
    assert.deepEqual(arretee.totaux, [23600, 20000, 100000]);
    assert.deepEqual(neuve, { achats: [], corrections: {}, totaux: [0, 0, 0] });

    const arrete = await arreter(ctx, DEUX);
    for (const id of [lu, retire, roux, redate]) await rejeter(arrete.jeton, id, "À revoir");
    assert.deepEqual(await corrigerAchatAction(lu, feuille({ fournisseur: "Jardiland", date: j(-20), ttc: "12", tva: "2", moyen: "carte" })), { ok: true });
    assert.deepEqual(await supprimerAchatAction(retire), { ok: true });
    assert.deepEqual(await corrigerAchatAction(roux, feuille({ fournisseur: "SARL Roux", date: j(-18), ttc: "800", tva: "0", moyen: "virement", autoliquidation: true })), { ok: true });
    assert.deepEqual(await corrigerAchatAction(redate, feuille({ fournisseur: "Point P", date: j(-2), ttc: "36", tva: "6", moyen: "carte" })), { ok: true });

    const apres = await tva(DEUX);
    assert.deepEqual(apres.totaux, arretee.totaux, "un mois déclaré a changé");
    assert.deepEqual(apres.achats, [["Point P", "6.00", null], ["SARL Roux", "200.00", "corrigé"], ["Cedeo", "10.00", "retiré"], ["Jardiland", "20.00", "corrigé"]]);
    const ici = await tva(COURANT);
    assert.deepEqual(ici.corrections, { Jardiland: [[-10800, -1800, 0]], Cedeo: [[-6000, -1000, 0]], "SARL Roux": [[-20000, -4000, -4000]] });
    assert.deepEqual([ici.achats, ici.totaux], [[], [-6800, -4000, -20000]]);
    // Un trimestre qui porte l'achat et sa correction dit l'achat tel qu'il est.
    const ensemble = await tva([DEUX[0], COURANT[1]]);
    assert.deepEqual(ensemble.achats.map(([qui, combien]) => [qui, combien]), [["Point P", "6.00"], ["SARL Roux", "160.00"], ["Jardiland", "2.00"]]);
    assert.deepEqual([ensemble.corrections, ensemble.totaux], [{}, [16800, 16000, 80000]]);
    // Ce que le FEC a mis au compte de la TVA dit la même chose.
    assert.deepEqual([comptes(arrete.fec)["44566"], comptes((await courant(ctx)).fec)["44566"]], [236, -68]);
  });

  await test("Ma TVA : tant que personne n'a emporté le dossier, la correction entre dans son mois", async () => {
    const ctx = await atelier("Ma TVA Chez Lui");
    const ticket = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "120", tva: "20", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX, MAINTENANT, true);
    await rejeter(arrete.jeton, ticket, "Mal lu");
    assert.deepEqual(await corrigerAchatAction(ticket, feuille({ fournisseur: "Jardiland", date: j(-20), ttc: "12", tva: "2", moyen: "carte" })), { ok: true });
    assert.deepEqual([(await tvaDesAchats(ctx, ...DEUX)).deductible, (await tvaDesAchats(ctx, ...COURANT)).deductible], [200, 0]);
  });

  await test("Ma TVA : un ticket détaché de sa ligne arrêtée compte une fois, et relié à une ligne arrêtée, au jour du geste", async () => {
    const ctx = await atelier("Ma TVA Relie");
    await ajouterMouvements(ctx, [ligneBanque("un", j(-20), "120.00", "sortie", "CB JARDILAND"), ligneBanque("deux", j(-19), "60.00", "sortie", "CB CEDEO")]);
    const ticket = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "120", tva: "20", moyen: "carte" });
    const [un, deux] = [await ligneDe(ctx, "CB JARDILAND", ...DEUX), await ligneDe(ctx, "CB CEDEO", ...DEUX)];
    if (un.justification !== "ticket") assert.ok((await relierTicket(ctx, un.id, ticket, "patron")).ok);
    assert.ok((await poserMotif(ctx, deux.id, "perso")).ok);
    const arrete = await arreter(ctx, DEUX);
    const mois = async () => [(await tvaDesAchats(ctx, ...DEUX)).deductible, (await tvaDesAchats(ctx, ...COURANT)).deductible];
    assert.deepEqual(await mois(), [2000, 0]);
    await rejeter(arrete.jeton, un.id, "Pas la bonne pièce");
    assert.ok((await delier(ctx, un.id)).ok);
    assert.deepEqual(await mois(), [2000, 0], "détaché, il compte deux fois ou plus du tout");
    await rejeter(arrete.jeton, deux.id, "Il manque le ticket");
    assert.ok((await delier(ctx, deux.id)).ok);
    const cedeo = await acheter({ fournisseur: "Cedeo", date: j(-19), ttc: "60", tva: "10", moyen: "carte" });
    if ((await ligneDe(ctx, "CB CEDEO", ...DEUX)).justification !== "ticket") assert.ok((await relierTicket(ctx, deux.id, cedeo, "patron")).ok);
    assert.deepEqual(await mois(), [2000, 1000]);
    assert.deepEqual([comptes(arrete.fec)["44566"], comptes((await courant(ctx)).fec)["44566"]], [20, 10]);
  });

  console.log(`\n${passed} réussis, ${failed} échoués.`);
  process.exitCode = failed === 0 ? 0 : 1;
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await fermerLimiteur();
    await pool.end();
  });
