import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { db, pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { LIGNE_ARRETEE, rangerDossier } from "../src/server/repositories/dossiers-comptables";
import { ajouterMouvements } from "../src/server/repositories/banque";
import { creerAchatTva } from "../src/server/repositories/achats-tva";
import { marquerTicketPerdu, poserCategorie, relierTicket } from "../src/server/repositories/pour-mon-comptable";
import { lignesDuReleve } from "./_simulation-du-dossier";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../src/server/repositories/factures";
import { jourIso } from "../src/lib/jour";
import { DOSSIER_EN_COURS, piecesTrouvees } from "../src/lib/acces-comptable";
import {
  accesDeLEntreprise,
  clientDuComptable,
  comptableDeLaSession,
  demanderUnCodeComptable,
  dossierEnCoursDuClient,
  pieceDuDossierAuCabinet,
  piecesDeLExercice,
  entrerAvecLeCode,
  fermerLaSessionComptable,
  fichierPourLeComptable,
  inviterUnComptable,
  noterLeZip,
  nouveautesDesClients,
  passerChezLeClient,
  reglerCeQueLeComptableVoit,
  retirerUnComptable,
  zipPourLeComptable,
} from "../src/server/repositories/acces-comptables";
import {
  dossierAVerifierAuCabinet,
  fichierDeLAttestationAuCabinet,
  poserVerdictAuCabinet,
  renvoyerAuCabinet,
  verificationsDesDossiers,
} from "../src/server/repositories/verification-comptable";
import { signerLAttestation } from "../src/server/attestation-comptable";
import { lireLaSaisie } from "../src/lib/attestation-comptable";
import { empreinteDuCode, empreinteDuJeton } from "../src/server/empreinte-du-code";
import { enregistrerObjet } from "../src/server/storage";
import { getEnv } from "../src/server/env";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";

// ═══════════════════════════════════════════════════════════════════════════
// L'ACCÈS PERMANENT DU COMPTABLE, lot A (migration 0231)
// ═══════════════════════════════════════════════════════════════════════════
//
// **Une suite BASE, sous `atlas_app`** : le comptable n'a aucune adhésion, et
// tout ce qu'il voit passe par des politiques dédiées. Une suite navigateur
// traverse la RLS et ne verrait pas une fuite (`CLAUDE.md` §5). Ce qu'elle
// défend :
//   · le patron invite, l'adresse entre en minuscules, trois au plus ;
//   · une autre entreprise ne voit ni ne retire ces accès ;
//   · une adresse jamais invitée ne reçoit rien, et la réponse est la même ;
//   · le code juste ouvre une session, dont la base ne garde que l'empreinte ;
//   · la session voit TOUS ses clients, et rien d'autre ;
//   · un dossier se télécharge, et le patron le lit au journal ;
//   · retirer coupe à l'instant ; se déconnecter et expirer aussi ;
//   · le dossier en cours (lot B1) : celui de SON client, depuis le dernier
//     arrêt, ses ventes et ses lignes ; rien quand le patron ne le montre pas.
//   · « Nouveau depuis votre passage » (migration 0251) : ce qui a bougé
//     depuis sa séance d'avant, noté sur SON accès, et sur rien d'autre.
//   · « Vérifier ligne à ligne » (sa planche du 8 décembre) : elle valide et
//     rejette les lignes d'un dossier arrêté de SON client, le patron lit ses
//     rejets ; rien d'autre ne s'ouvre ni ne s'écrit.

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

async function contexte(nom: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom }, { email: `${nom.replace(/\W/g, "").toLowerCase()}-${Date.now()}@t.test` });
  return { utilisateurId, entrepriseId: entreprise.id };
}

// L'heure réelle, et non une date figée : le ménage des sessions finies lit
// `now()` en base, et une date figée deviendrait « passée » dès demain.
const MAINTENANT = new Date();
const plus = (minutes: number) => new Date(MAINTENANT.getTime() + minutes * 60_000);
const PORTE = "http://localhost:3000/comptable/connexion";
const CLAIRE = "c.martin@cabinet.test";

/** Ce que la base garde sous l'adresse : le code se lit par la même politique que le dépôt. */
async function sousLAdresse<T>(email: string, fn: (tx: typeof db) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.comptable_email', ${email}, true)`);
    return fn(tx as unknown as typeof db);
  });
}

async function codesEnBase(email: string): Promise<number> {
  const r = await sousLAdresse(email, (tx) => tx.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM codes_comptables`));
  return (r as unknown as { rows: { n: number }[] }).rows[0].n;
}

/**
 * Le code part par e-mail et ne se lit nulle part : la suite pose le sien,
 * par la même politique, comme si elle avait lu l'e-mail.
 */
async function poserLeCode(email: string, code: string) {
  await sousLAdresse(email, (tx) =>
    tx.execute(sql`UPDATE codes_comptables SET empreinte = ${empreinteDuCode(code, email, getEnv().authSecret)}`)
  );
}

/** Une facture émise aujourd'hui : le chemin du patron, du devis à l'émission. */
async function factureEmise(ctx: Ctx, client: string, ht: string) {
  const c = await clientsRepo.creerClient(ctx, { nom: client, telephone: "0612345678" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Taille", clientId: c.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de haie", ht);
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  return emettreFacture(ctx, (await terminerChantier(ctx, chantier.id, MAINTENANT)).id, MAINTENANT);
}

async function entrer(email: string, quand: Date): Promise<string> {
  assert.deepEqual(await demanderUnCodeComptable(email, quand), { ok: true });
  await poserLeCode(email, "424242");
  const r = await entrerAvecLeCode(email, "424242", quand);
  assert.ok(r.ok, JSON.stringify(r));
  return (r as { jeton: string }).jeton;
}

async function main() {
  await nettoyerBase();
  const a = await contexte("Atelier Démo");
  const b = await contexte("Bâti Sud");

  // Un dossier chez chacun, avec son PDF rangé pour de vrai, arrêté une fois
  // sa ligne de novembre arrivée.
  const sortie = (libelle: string, date: string, montant: string) => ({ cle: `${libelle}-${date}`, date, montant, sens: "sortie" as const, contrepartie: null, libelle });
  await ajouterMouvements(a, [sortie("CB NOVEMBRE", "2026-11-20", "10.00")]);
  // Son ticket est photographié avant l'arrêt : la recherche l'ouvre dans le dossier arrêté.
  const ticketNovembre = await creerAchatTva(a, { dateAchat: "2026-11-20", fournisseur: "BRICO DEPOT", totalTtc: 10, tauxTva: 20, tvaTicket: 1.67, nature: "materiel", photoCle: "entreprises/a/tickets/novembre.jpg", saisie: "main" });
  const novembre = (await lignesDuReleve(a, "2026-11-01", "2026-11-30")).find((l) => l.libelle === "CB NOVEMBRE")!;
  assert.equal((await relierTicket(a, novembre.id, ticketNovembre.id, "patron")).ok, true);
  const pdfA = await enregistrerObjet(`entreprises/${a.entrepriseId}/dossiers`, Buffer.from("%PDF A novembre"), ".pdf", "application/pdf");
  const dossierA = await rangerDossier(a, { du: "2026-11-01", au: "2026-11-30", fichierCle: pdfA.storageKey, tailleOctets: pdfA.tailleOctets, empreinte: "a".repeat(64), arreteLe: new Date(), gardeJusquAu: "2036-11-30", excelCle: null, fecCle: null });
  assert.ok(dossierA.ok);
  const idA = (dossierA as { id: string }).id;
  const pdfB = await enregistrerObjet(`entreprises/${b.entrepriseId}/dossiers`, Buffer.from("%PDF B octobre"), ".pdf", "application/pdf");
  const dossierB = await rangerDossier(b, { du: "2026-10-01", au: "2026-10-31", fichierCle: pdfB.storageKey, tailleOctets: pdfB.tailleOctets, empreinte: "b".repeat(64), arreteLe: new Date(), gardeJusquAu: "2036-10-31", excelCle: null, fecCle: null });
  const idB = (dossierB as { id: string }).id;

  await test("le patron invite : l'adresse entre en minuscules, la personne attend sa première connexion", async () => {
    const r = await inviterUnComptable(a, { email: "  C.Martin@Cabinet.TEST ", nom: " Claire   Martin " }, PORTE);
    assert.deepEqual(r, { ok: true, envoye: true });
    const { personnes, journal } = await accesDeLEntreprise(a);
    assert.equal(personnes.length, 1);
    assert.equal(personnes[0].email, CLAIRE);
    assert.equal(personnes[0].nom, "Claire Martin");
    assert.equal(personnes[0].premiereConnexion, null);
    assert.equal(journal.length, 0);
  });

  await test("les refus de l'invitation : déjà invitée, adresse, nom, et trois au plus", async () => {
    assert.deepEqual(await inviterUnComptable(a, { email: CLAIRE, nom: "Claire" }, PORTE), { ok: false, raison: "Cette personne est déjà invitée." });
    assert.deepEqual(await inviterUnComptable(a, { email: "pas-une-adresse", nom: "X" }, PORTE), { ok: false, raison: "Cette adresse e-mail ne semble pas complète." });
    assert.deepEqual(await inviterUnComptable(a, { email: "x@cabinet.test", nom: "  " }, PORTE), { ok: false, raison: "Son nom manque." });
    assert.ok((await inviterUnComptable(a, { email: "expert@cabinet.test", nom: "Paul Lemoine" }, PORTE)).ok);
    assert.ok((await inviterUnComptable(a, { email: "stagiaire@cabinet.test", nom: "Léa" }, PORTE)).ok);
    assert.deepEqual(await inviterUnComptable(a, { email: "quatre@cabinet.test", nom: "Quatre" }, PORTE), { ok: false, raison: "Trois personnes ont déjà accès. Retirez-en une d’abord." });
    assert.equal((await accesDeLEntreprise(a)).personnes.length, 3);
  });

  await test("une autre entreprise ne voit ni ne retire ces accès", async () => {
    assert.equal((await accesDeLEntreprise(b)).personnes.length, 0);
    const [claire] = (await accesDeLEntreprise(a)).personnes;
    assert.deepEqual(await retirerUnComptable(b, claire.id, MAINTENANT), { ok: false, raison: "Cet accès n’existe plus." });
    assert.equal((await accesDeLEntreprise(a)).personnes.length, 3);
  });

  await test("une adresse jamais invitée : la même réponse, et aucun code en base", async () => {
    assert.deepEqual(await demanderUnCodeComptable("inconnue@ailleurs.test", MAINTENANT), { ok: true });
    assert.equal(await codesEnBase("inconnue@ailleurs.test"), 0);
    assert.deepEqual(await entrerAvecLeCode("inconnue@ailleurs.test", "000000", MAINTENANT), { ok: false, raison: "Code incorrect.", codeMort: false });
  });

  await test("un code redemandé trop vite ne repart pas, et la réponse ne le dit pas", async () => {
    assert.deepEqual(await demanderUnCodeComptable(CLAIRE, MAINTENANT), { ok: true });
    assert.equal(await codesEnBase(CLAIRE), 1);
    await poserLeCode(CLAIRE, "111111");
    assert.deepEqual(await demanderUnCodeComptable(CLAIRE, plus(0.1)), { ok: true });
    // Le code d'avant vit toujours : aucun nouveau n'a été tiré.
    assert.ok((await entrerAvecLeCode(CLAIRE, "111111", plus(0.2))).ok);
  });

  await test("cinq mauvais codes tuent le code, le bon ne passe plus", async () => {
    assert.deepEqual(await demanderUnCodeComptable(CLAIRE, plus(1)), { ok: true });
    await poserLeCode(CLAIRE, "123456");
    for (let i = 0; i < 4; i++) assert.deepEqual(await entrerAvecLeCode(CLAIRE, "654321", plus(1)), { ok: false, raison: "Code incorrect.", codeMort: false });
    assert.deepEqual(await entrerAvecLeCode(CLAIRE, "654321", plus(1)), { ok: false, raison: "Trop d’essais. Demandez un nouveau code.", codeMort: true });
    assert.equal((await entrerAvecLeCode(CLAIRE, "123456", plus(1))).ok, false);
  });

  await test("un code expiré ne passe plus", async () => {
    assert.deepEqual(await demanderUnCodeComptable(CLAIRE, plus(20)), { ok: true });
    await poserLeCode(CLAIRE, "777777");
    assert.deepEqual(await entrerAvecLeCode(CLAIRE, "777777", plus(40)), { ok: false, raison: "Ce code a expiré. Demandez-en un nouveau.", codeMort: true });
  });

  let jeton = "";
  await test("le code juste ouvre une session : la base n'en garde que l'empreinte, le patron lit la connexion", async () => {
    jeton = await entrer(CLAIRE, plus(60));
    assert.equal(jeton.length, 43);
    const s = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config('app.session_comptable', ${empreinteDuJeton(jeton)}, true)`);
      return tx.execute<{ jeton_empreinte: string; email: string }>(sql`SELECT jeton_empreinte, email FROM sessions_comptables`);
    });
    const lignes = (s as unknown as { rows: { jeton_empreinte: string; email: string }[] }).rows;
    assert.equal(lignes.length, 1);
    assert.equal(lignes[0].email, CLAIRE);
    assert.notEqual(lignes[0].jeton_empreinte, jeton);
    assert.equal(await codesEnBase(CLAIRE), 0);
    const claire = (await accesDeLEntreprise(a)).personnes.find((p) => p.email === CLAIRE)!;
    assert.ok(claire.premiereConnexion);
  });

  await test("la session voit son client, et seulement lui", async () => {
    const moi = await comptableDeLaSession(jeton);
    assert.ok(moi);
    assert.equal(moi.email, CLAIRE);
    assert.deepEqual(moi.clients.map((c) => [c.entreprise, c.dossiers, c.dernierAu]), [["Atelier Démo", 1, "2026-11-30"]]);
  });

  await test("un second artisan l'invite : son client apparaît dans la même session", async () => {
    assert.ok((await inviterUnComptable(b, { email: CLAIRE, nom: "Claire Martin" }, PORTE)).ok);
    const moi = (await comptableDeLaSession(jeton))!;
    assert.deepEqual(moi.clients.map((c) => c.entreprise), ["Atelier Démo", "Bâti Sud"]);
  });

  await test("chaque client montre ses dossiers, jamais ceux d'un autre", async () => {
    const moi = (await comptableDeLaSession(jeton))!;
    const [accesA, accesB] = moi.clients.map((c) => c.accesId);
    const chezA = (await clientDuComptable(jeton, accesA))!;
    assert.equal(chezA.entreprise, "Atelier Démo");
    assert.deepEqual(chezA.dossiers.map((d) => d.id), [idA]);
    const chezB = (await clientDuComptable(jeton, accesB))!;
    assert.deepEqual(chezB.dossiers.map((d) => d.id), [idB]);
    // Le dossier de B ne se télécharge pas par l'accès de A.
    assert.equal(await fichierPourLeComptable(jeton, accesA, idB, "pdf", plus(62)), null);
  });

  // Sa planche du 8 décembre 2026 : les dossiers se rangent par exercice, et
  // la ligne sous le nom dit quand il se clôt. Chaque client a le sien.
  await test("chaque client donne sa forme et sa clôture, pour ranger ses dossiers", async () => {
    await entreprisesRepo.mettreAJourEntreprise(b, { moisFinExercice: 3, formeJuridique: "SARL" });
    const [accesA, accesB] = (await comptableDeLaSession(jeton))!.clients.map((c) => c.accesId);
    const chezB = (await clientDuComptable(jeton, accesB))!;
    assert.deepEqual({ forme: chezB.forme, moisFin: chezB.moisFin }, { forme: "SARL", moisFin: 3 });
    assert.equal((await clientDuComptable(jeton, accesA))!.moisFin, 12);
  });

  await test("l'accès d'un autre comptable du même client ne s'ouvre pas avec sa session", async () => {
    const expert = (await accesDeLEntreprise(a)).personnes.find((p) => p.email === "expert@cabinet.test")!;
    assert.equal(await clientDuComptable(jeton, expert.id), null);
    assert.equal(await fichierPourLeComptable(jeton, expert.id, idA, "pdf", plus(62)), null);
  });

  await test("un dossier se télécharge, et le patron le lit au journal ; un FEC absent ne rend rien", async () => {
    const accesA = (await comptableDeLaSession(jeton))!.clients[0].accesId;
    const f = (await fichierPourLeComptable(jeton, accesA, idA, "pdf", plus(63)))!;
    assert.equal(Buffer.from(f.contenu).toString(), "%PDF A novembre");
    assert.equal(f.nom, "Dossier justifié du 2026-11-01 au 2026-11-30.pdf");
    assert.equal(await fichierPourLeComptable(jeton, accesA, idA, "fec", plus(63)), null);
    const { journal } = await accesDeLEntreprise(a);
    assert.deepEqual(journal.map((j) => [j.fichier, j.nom]), [["Dossier justifié du 2026-11-01 au 2026-11-30.pdf", "Claire Martin"]]);
    // Le journal de B ne voit rien de ce que A a donné.
    assert.equal((await accesDeLEntreprise(b)).journal.length, 0);
  });

  // Sa planche du 8 décembre, « Tout le mois, rangé ».
  await test("le .zip d'un dossier arrêté range ses pièces, et le patron ne le lit au journal qu'une fois parti", async () => {
    const [accesA, accesB] = (await comptableDeLaSession(jeton))!.clients.map((c) => c.accesId);
    const zip = (await zipPourLeComptable(jeton, accesA, idA))!;
    assert.equal(zip.nom, "Atelier Démo, novembre 2026.zip");
    assert.deepEqual(zip.fichiers, [
      { chemin: "Achats et frais/ticket-2026-11-20-brico-depot.jpg", cle: "entreprises/a/tickets/novembre.jpg" },
      { chemin: "Banque/Dossier justifié du 2026-11-01 au 2026-11-30.pdf", cle: pdfA.storageKey },
    ]);
    // Lire ce qu'il emporte n'écrit rien.
    assert.equal((await accesDeLEntreprise(a)).journal.length, 1);
    // Le dossier de Bâti Sud par l'accès de A, un dossier inventé, un autre comptable, sans session : rien.
    assert.equal(await zipPourLeComptable(jeton, accesA, idB), null);
    assert.equal(await zipPourLeComptable(jeton, accesB, idA), null);
    assert.equal(await zipPourLeComptable(jeton, accesA, "00000000-0000-4000-8000-000000000000"), null);
    assert.equal(await zipPourLeComptable(jeton, accesA, "../en-cours"), null);
    const expert = (await accesDeLEntreprise(a)).personnes.find((p) => p.email === "expert@cabinet.test")!;
    assert.equal(await zipPourLeComptable(jeton, expert.id, idA), null);
    assert.equal(await zipPourLeComptable("x".repeat(43), accesA, idA), null);
    // Parti : sa ligne au journal de A, et rien chez B. Un accès qui n'est pas le sien n'écrit rien.
    assert.equal(await noterLeZip(jeton, expert.id, zip.nom, plus(63)), false);
    assert.equal(await noterLeZip("x".repeat(43), accesA, zip.nom, plus(63)), false);
    assert.equal(await noterLeZip(jeton, accesA, zip.nom, plus(63.5)), true);
    assert.deepEqual((await accesDeLEntreprise(a)).journal.map((j) => [j.fichier, j.nom])[0], ["Atelier Démo, novembre 2026.zip", "Claire Martin"]);
    assert.equal((await accesDeLEntreprise(b)).journal.length, 0);
  });

  // Le dossier en cours : celui de décembre, après le dossier de novembre de A.
  const AUJOURDHUI = jourIso(MAINTENANT);
  // Une ligne de novembre que la banque donne après l'arrêt de novembre : elle
  // va au dossier en cours, et son comptable la voit là.
  await ajouterMouvements(a, [sortie("CB EN RETARD", "2026-11-28", "7.90"), sortie("CB LEROY", "2026-12-02", "48.11"), sortie("CB POSTE", "2026-12-03", "12.55")]);
  await ajouterMouvements(b, [sortie("CB DE BATI SUD", "2026-12-02", "99.00")]);
  const ticketA = await creerAchatTva(a, { dateAchat: "2026-12-02", fournisseur: "LEROY MERLIN", totalTtc: 48.11, tauxTva: 20, tvaTicket: 8.02, nature: "materiel", photoCle: "entreprises/a/tickets/leroy.jpg", saisie: "main" });
  const leroy = (await lignesDuReleve(a, "2026-12-01", AUJOURDHUI)).find((l) => l.libelle === "CB LEROY")!;
  assert.equal((await relierTicket(a, leroy.id, ticketA.id, "patron")).ok, true);
  const venteA = await factureEmise(a, "Mme Durand", "150.00");
  const venteB = await factureEmise(b, "M. Petit", "80.00");
  // Bâti Sud a aussi son ticket photographié : ce qui s'ouvre chez lui ne s'ouvre jamais par l'accès de A.
  const ticketB = await creerAchatTva(b, { dateAchat: "2026-12-02", fournisseur: "POINT P", totalTtc: 99, tauxTva: 20, tvaTicket: 16.5, nature: "materiel", photoCle: "entreprises/b/tickets/pointp.jpg", saisie: "main" });
  const ligneB = (await lignesDuReleve(b, "2026-12-01", AUJOURDHUI)).find((l) => l.libelle === "CB DE BATI SUD")!;
  assert.equal((await relierTicket(b, ligneB.id, ticketB.id, "patron")).ok, true);

  await test("le dossier en cours de son client : depuis le lendemain du dernier arrêt, ses lignes et ses ventes", async () => {
    const [accesA, accesB] = (await comptableDeLaSession(jeton))!.clients.map((c) => c.accesId);
    assert.deepEqual((await clientDuComptable(jeton, accesA, MAINTENANT))!.enCours, { du: "2026-12-01", au: AUJOURDHUI });
    const enCours = await dossierEnCoursDuClient(jeton, accesA, MAINTENANT);
    assert.ok(enCours && enCours !== "cache");
    assert.deepEqual([enCours.du, enCours.au], ["2026-12-01", AUJOURDHUI]);
    // Novembre est arrêté : sa ligne n'y est plus, celle arrivée après l'arrêt
    // si. Bâti Sud n'y entre jamais.
    assert.deepEqual(enCours.lignes.map((l) => [l.libelle, l.aJustifier]), [["CB EN RETARD", true], ["CB LEROY", false], ["CB POSTE", true]]);
    assert.equal(enCours.lignes[1].ticket?.fournisseur, "LEROY MERLIN");
    assert.deepEqual(enCours.ventes.map((v) => [v.numero, v.client, v.ttc]), [[venteA.numeroCommercial, "Mme Durand", 18000]]);
    const chezB = await dossierEnCoursDuClient(jeton, accesB, MAINTENANT);
    assert.ok(chezB && chezB !== "cache");
    assert.equal(chezB.du, "2026-11-01");
    assert.deepEqual(chezB.lignes.map((l) => l.libelle), ["CB DE BATI SUD"]);
    assert.deepEqual(chezB.ventes.map((v) => v.client), ["M. Petit"]);
  });

  await test("une pièce du dossier en cours s'ouvre : la photo du ticket, la facture émise, et rien d'autre", async () => {
    const [accesA, accesB] = (await comptableDeLaSession(jeton))!.clients.map((c) => c.accesId);
    const enCours = await dossierEnCoursDuClient(jeton, accesA, MAINTENANT);
    assert.ok(enCours && enCours !== "cache");
    assert.deepEqual(enCours.lignes.map((l) => [l.libelle, l.piece]), [["CB EN RETARD", false], ["CB LEROY", true], ["CB POSTE", false]]);
    assert.deepEqual(await pieceDuDossierAuCabinet(jeton, accesA, DOSSIER_EN_COURS, leroy.id, MAINTENANT), { cle: "entreprises/a/tickets/leroy.jpg" });
    assert.ok(venteA.pdfStorageKey);
    assert.deepEqual(await pieceDuDossierAuCabinet(jeton, accesA, DOSSIER_EN_COURS, `facture-${venteA.numeroCommercial}`, MAINTENANT), { cle: venteA.pdfStorageKey });
    // Une ligne sans pièce, une facture qui n'existe pas, un mot inventé : rien.
    const poste = enCours.lignes.find((l) => l.libelle === "CB POSTE")!;
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesA, DOSSIER_EN_COURS, poste.id, MAINTENANT), null);
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesA, DOSSIER_EN_COURS, "facture-2099-9999", MAINTENANT), null);
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesA, DOSSIER_EN_COURS, "../../etc/passwd", MAINTENANT), null);
    // Bâti Sud : son ticket s'ouvre par son accès, jamais par celui de A.
    assert.deepEqual(await pieceDuDossierAuCabinet(jeton, accesB, DOSSIER_EN_COURS, ligneB.id, MAINTENANT), { cle: "entreprises/b/tickets/pointp.jpg" });
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesA, DOSSIER_EN_COURS, ligneB.id, MAINTENANT), null);
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesB, DOSSIER_EN_COURS, leroy.id, MAINTENANT), null);
    // Les deux factures peuvent porter le même numéro : chacune ouvre la sienne.
    assert.deepEqual(await pieceDuDossierAuCabinet(jeton, accesB, DOSSIER_EN_COURS, `facture-${venteB.numeroCommercial}`, MAINTENANT), { cle: venteB.pdfStorageKey });
    assert.notEqual(venteA.pdfStorageKey, venteB.pdfStorageKey);
  });

  await test("la recherche parcourt tout l'exercice, et la pièce d'un dossier arrêté s'ouvre par lui seul", async () => {
    const [accesA, accesB] = (await comptableDeLaSession(jeton))!.clients.map((c) => c.accesId);
    const pieces = (await piecesDeLExercice(jeton, accesA, 2026, MAINTENANT))!;
    // Le dossier en cours : sa vente, puis ses lignes de banque ; un achat n'y sort pas deux fois.
    assert.deepEqual(
      pieces.filter((p) => p.dossier === DOSSIER_EN_COURS).map((p) => p.nom),
      [`Facture n\u00b0\u00a0${venteA.numeroCommercial}`, "CB EN RETARD", "CB LEROY", "CB POSTE"]
    );
    // Le dossier de novembre, arrêté : sa ligne et sa pièce.
    const deNovembre = pieces.filter((p) => p.dossier === idA);
    assert.deepEqual(deNovembre.map((p) => [p.nom, p.ouvre]), [["CB NOVEMBRE", novembre.id]]);
    assert.equal(pieces.length, 5);
    assert.deepEqual(piecesTrouvees(pieces, "brico").map((p) => p.cle), [novembre.id]);
    assert.deepEqual(await pieceDuDossierAuCabinet(jeton, accesA, idA, novembre.id, MAINTENANT), { cle: "entreprises/a/tickets/novembre.jpg" });
    // Chaque pièce par SON dossier : novembre ne s'ouvre pas par le dossier en cours, ni décembre par novembre.
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesA, DOSSIER_EN_COURS, novembre.id, MAINTENANT), null);
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesA, idA, leroy.id, MAINTENANT), null);
    // Le dossier de Bâti Sud, par l'accès de A : rien ; un dossier inventé non plus.
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesA, idB, novembre.id, MAINTENANT), null);
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesB, idA, novembre.id, MAINTENANT), null);
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesA, "00000000-0000-4000-8000-000000000000", novembre.id, MAINTENANT), null);
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesA, "../en-cours", leroy.id, MAINTENANT), null);
    // Un autre exercice n'a rien ; Bâti Sud ne voit que le sien, rangé par SA clôture.
    assert.deepEqual(await piecesDeLExercice(jeton, accesA, 2025, MAINTENANT), []);
    // Bâti Sud se clôt le 31 mars (plus haut) : novembre 2026 est de son exercice 2027.
    assert.deepEqual(await piecesDeLExercice(jeton, accesB, 2026, MAINTENANT), []);
    const chezB = (await piecesDeLExercice(jeton, accesB, 2027, MAINTENANT))!;
    assert.deepEqual(chezB.map((p) => p.nom).sort(), ["CB DE BATI SUD", `Facture n\u00b0\u00a0${venteB.numeroCommercial}`].sort());
  });

  // Sa réponse du 15 décembre 2026 : « il faut que la comptable puisse
  // rejeter une ligne ». Le geste du lien, depuis son espace : les mêmes
  // verdicts, rangés par dossier, que le patron lit au même endroit.
  await test("elle valide et rejette une ligne d'un dossier arrêté, et le patron lit son rejet", async () => {
    const accesA = (await comptableDeLaSession(jeton))!.clients[0].accesId;
    const avant = (await dossierAVerifierAuCabinet(jeton, accesA, idA))!;
    assert.equal(avant.entreprise, "Atelier Démo");
    // « Fermer » ramène à la carte du dossier dans SON exercice : la fin d'exercice de son client vient avec.
    assert.equal(avant.moisFin, 12);
    assert.deepEqual(avant.lignes.map((l) => [l.id, l.verification.etat]), [[novembre.id, "a_verifier"]]);
    // Sa pièce s'ouvre par la route de son espace, celle de la recherche.
    assert.deepEqual(await pieceDuDossierAuCabinet(jeton, accesA, idA, novembre.id, MAINTENANT), { cle: "entreprises/a/tickets/novembre.jpg" });
    // Le patron ne voit rien tant qu'elle n'a rien posé : aucun lien n'est parti.
    assert.equal((await verificationsDesDossiers(a)).find((v) => v.dossierId === idA)?.suivie, false);
    // La ligne est figée par l'arrêt : le patron n'y touche pas…
    assert.deepEqual(await poserCategorie(a, novembre.id, null), { ok: false, raison: LIGNE_ARRETEE });

    assert.deepEqual(await poserVerdictAuCabinet(jeton, accesA, idA, novembre.id, "valide", null, plus(70)), { ok: true });
    assert.deepEqual(await poserVerdictAuCabinet(jeton, accesA, idA, novembre.id, "rejete", "  Le ticket ne dit pas ce montant  ", plus(71)), { ok: true });
    const apres = (await dossierAVerifierAuCabinet(jeton, accesA, idA))!;
    assert.deepEqual(apres.lignes[0].verification, { etat: "rejete", note: "Le ticket ne dit pas ce montant", avaitValide: true });

    const chezLui = (await verificationsDesDossiers(a)).find((v) => v.dossierId === idA)!;
    assert.equal(chezLui.suivie, true, "son rejet ne paraît pas chez le patron");
    assert.deepEqual(
      chezLui.rejets.map((r) => [r.ligne.id, r.note]),
      [[novembre.id, "Le ticket ne dit pas ce montant"]]
    );

    // Renvoyer à corriger : le retour porte SON adresse, celle de sa session.
    const renvoi = await renvoyerAuCabinet(jeton, accesA, idA, { message: "Merci de revoir" }, plus(72));
    assert.ok(renvoi.ok, JSON.stringify(renvoi));
    assert.deepEqual(
      { message: renvoi.retour.message, email: renvoi.retour.email, rejetees: renvoi.retour.rejetees },
      { message: "Merci de revoir", email: CLAIRE, rejetees: 1 }
    );
    assert.equal((await verificationsDesDossiers(a)).find((v) => v.dossierId === idA)!.retour?.email, CLAIRE);
    // … sauf si sa comptable la rejette : c'est ce que dit le refus, et cela
    // vaut pour un rejet de son espace comme pour un rejet du lien.
    assert.deepEqual(await poserCategorie(a, novembre.id, null), { ok: true });
    // Enlever le verdict : la ligne redevient à vérifier.
    assert.deepEqual(await poserVerdictAuCabinet(jeton, accesA, idA, novembre.id, null, null, plus(73)), { ok: true });
    assert.equal((await dossierAVerifierAuCabinet(jeton, accesA, idA))!.lignes[0].verification.etat, "a_verifier");
    assert.deepEqual(await poserCategorie(a, novembre.id, null), { ok: false, raison: LIGNE_ARRETEE });
  });

  await test("son verdict ne s'écrit que sur une ligne du dossier ouvert, de SON client, par SA session", async () => {
    const [accesA, accesB] = (await comptableDeLaSession(jeton))!.clients.map((c) => c.accesId);
    const expert = (await accesDeLEntreprise(a)).personnes.find((p) => p.email === "expert@cabinet.test")!;
    const refuse = async (j: string, acces: string, dossier: string, ligne: string) => {
      const r = await poserVerdictAuCabinet(j, acces, dossier, ligne, "rejete", "non", plus(74));
      assert.equal(r.ok, false, `${acces} ${dossier} ${ligne}`);
    };
    await refuse(jeton, accesA, idA, leroy.id); // une ligne du dossier en cours
    await refuse(jeton, accesA, idB, novembre.id); // le dossier d'un autre client
    await refuse(jeton, accesB, idA, novembre.id); // le dossier de A par l'accès de B
    await refuse(jeton, expert.id, idA, novembre.id); // l'accès d'un autre comptable
    await refuse(jeton, accesA, "00000000-0000-4000-8000-000000000000", novembre.id);
    await refuse(jeton, accesA, DOSSIER_EN_COURS, leroy.id);
    await refuse("x".repeat(43), accesA, idA, novembre.id);
    assert.equal(await dossierAVerifierAuCabinet(jeton, accesB, idA), null);
    assert.equal(await dossierAVerifierAuCabinet(jeton, accesA, DOSSIER_EN_COURS), null);
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesA, idA, leroy.id, MAINTENANT), null);
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesB, idA, novembre.id, MAINTENANT), null);
    assert.equal((await renvoyerAuCabinet(jeton, accesB, idA, { message: null }, plus(74))).ok, false);
    // Rien ne s'est écrit : aucun verdict sur la ligne de novembre.
    assert.equal((await dossierAVerifierAuCabinet(jeton, accesA, idA))!.lignes[0].verification.etat, "a_verifier");
  });

  // Sa réponse du 16 décembre 2026 : « il faut qu'elle puisse signer l'attestation depuis son espace ».
  await test("elle signe l'attestation depuis son espace, une fois tout vérifié ; le patron la lit, et son PDF ne s'ouvre qu'à elle", async () => {
    const [accesA, accesB] = (await comptableDeLaSession(jeton))!.clients.map((c) => c.accesId);
    const lue = lireLaSaisie({
      conclusion: "conforme",
      observations: "",
      signataire: { nom: "Claire Martin", fonction: "expert_comptable", societe: "Cabinet Martin", ordre: "14-0001234", siren: "812 345 678", adresse: "1 rue du Port, 49100 Angers", email: CLAIRE, telephone: "02 41 00 00 00" },
    });
    assert.ok(lue.ok);
    const PNG = new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"));
    const porte = (acces: string) => ({ par: "cabinet" as const, session: jeton, acces, dossier: idA });

    assert.deepEqual(await signerLAttestation(porte(accesA), lue.valeur, PNG, plus(75)), { ok: false, raison: "Il reste des lignes à vérifier." });
    assert.deepEqual(await poserVerdictAuCabinet(jeton, accesA, idA, novembre.id, "valide", null, plus(75)), { ok: true });
    // Le dossier de A par l'accès de B : fermé, même tout vérifié.
    assert.deepEqual(await signerLAttestation(porte(accesB), lue.valeur, PNG, plus(76)), { ok: false, raison: "Ce dossier ne vous est plus ouvert." });

    const r = await signerLAttestation(porte(accesA), lue.valeur, PNG, plus(77));
    assert.ok(r.ok, JSON.stringify(r));
    assert.deepEqual(r.courriels.map((c) => c.a), [CLAIRE], "la copie part à son adresse ; le patron sans adresse n'en reçoit pas");
    assert.deepEqual(
      { conclusion: r.attestation.conclusion, lignes: r.attestation.lignes, rejetees: r.attestation.rejetees },
      { conclusion: "conforme", lignes: 1, rejetees: 0 }
    );
    const vue = (await dossierAVerifierAuCabinet(jeton, accesA, idA))!.attestation;
    assert.deepEqual([vue?.id, vue?.aJour], [r.attestation.id, true]);
    assert.equal((await verificationsDesDossiers(a)).find((v) => v.dossierId === idA)!.attestation?.id, r.attestation.id, "le patron ne lit pas son attestation");

    const fichier = await fichierDeLAttestationAuCabinet(jeton, accesA, idA);
    assert.match(fichier?.cle ?? "", /\/attestations\//);
    assert.equal(await fichierDeLAttestationAuCabinet(jeton, accesB, idA), null);
    assert.equal(await fichierDeLAttestationAuCabinet("x".repeat(43), accesA, idA), null);
  });

  // Sa règle du 20 décembre 2026 : sans ligne de banque, le ticket arrive quand même.
  await test("sans ligne de banque, un ticket entre au dossier en cours de son client, et sa photo s'ouvre", async () => {
    const seul = await creerAchatTva(a, { dateAchat: "2026-12-03", fournisseur: "BRICO DEPOT", totalTtc: 36, tauxTva: 20, tvaTicket: 6, nature: "materiel", photoCle: "entreprises/a/tickets/brico.jpg", saisie: "main", moyenPaiement: "carte" });
    const [accesA, accesB] = (await comptableDeLaSession(jeton))!.clients.map((c) => c.accesId);
    const enCours = await dossierEnCoursDuClient(jeton, accesA, MAINTENANT);
    assert.ok(enCours && enCours !== "cache");
    const entree = enCours.lignes.find((l) => l.id === seul.id);
    assert.deepEqual(entree && [entree.origine, entree.ticket?.fournisseur, entree.libelle, entree.piece], ["ticket", "BRICO DEPOT", "Payé par carte", true]);
    assert.deepEqual(await pieceDuDossierAuCabinet(jeton, accesA, DOSSIER_EN_COURS, seul.id, MAINTENANT), { cle: "entreprises/a/tickets/brico.jpg" });
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesB, DOSSIER_EN_COURS, seul.id, MAINTENANT), null);
    // La recherche de l'exercice lit les mêmes entrées : le ticket sans banque s'y trouve.
    assert.deepEqual(piecesTrouvees((await piecesDeLExercice(jeton, accesA, 2026, MAINTENANT))!, "brico").map((p) => [p.nom, p.cle]), [
      ["Ticket BRICO DEPOT, payé par carte", seul.id],
      ["CB NOVEMBRE", novembre.id],
    ]);
  });

  await test("« les dossiers arrêtés seulement » : le dossier en cours ne s'ouvre plus, les dossiers arrêtés si", async () => {
    const accesA = (await comptableDeLaSession(jeton))!.clients[0].accesId;
    assert.equal((await accesDeLEntreprise(a)).voitEnCours, true);
    await reglerCeQueLeComptableVoit(a, false);
    assert.equal((await accesDeLEntreprise(a)).voitEnCours, false);
    assert.equal(await dossierEnCoursDuClient(jeton, accesA, MAINTENANT), "cache");
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesA, DOSSIER_EN_COURS, leroy.id, MAINTENANT), null);
    // La recherche ne parcourt plus que les dossiers arrêtés, et leurs pièces s'ouvrent toujours.
    assert.deepEqual((await piecesDeLExercice(jeton, accesA, 2026, MAINTENANT))!.map((p) => p.dossier), [idA]);
    assert.deepEqual(await pieceDuDossierAuCabinet(jeton, accesA, idA, novembre.id, MAINTENANT), { cle: "entreprises/a/tickets/novembre.jpg" });
    const chezA = (await clientDuComptable(jeton, accesA, MAINTENANT))!;
    assert.equal(chezA.enCours, null);
    assert.deepEqual(chezA.dossiers.map((d) => d.id), [idA]);
    // Le réglage de A ne touche pas Bâti Sud.
    assert.equal((await accesDeLEntreprise(b)).voitEnCours, true);
    await reglerCeQueLeComptableVoit(a, true);
    assert.ok(await dossierEnCoursDuClient(jeton, accesA, MAINTENANT));
  });

  await test("le dossier en cours ne s'ouvre ni par l'accès d'un autre comptable, ni sans session", async () => {
    const expert = (await accesDeLEntreprise(a)).personnes.find((p) => p.email === "expert@cabinet.test")!;
    assert.equal(await dossierEnCoursDuClient(jeton, expert.id, MAINTENANT), null);
    assert.equal(await pieceDuDossierAuCabinet(jeton, expert.id, DOSSIER_EN_COURS, leroy.id, MAINTENANT), null);
    assert.equal(await pieceDuDossierAuCabinet(jeton, expert.id, idA, novembre.id, MAINTENANT), null);
    assert.equal(await piecesDeLExercice(jeton, expert.id, 2026, MAINTENANT), null);
    const accesA = (await comptableDeLaSession(jeton))!.clients[0].accesId;
    assert.equal(await dossierEnCoursDuClient("x".repeat(43), accesA, MAINTENANT), null);
    assert.equal(await pieceDuDossierAuCabinet("x".repeat(43), accesA, DOSSIER_EN_COURS, leroy.id, MAINTENANT), null);
    assert.equal(await piecesDeLExercice("x".repeat(43), accesA, 2026, MAINTENANT), null);
    assert.equal(await dossierEnCoursDuClient(jeton, "00000000-0000-4000-8000-000000000000", MAINTENANT), null);
  });

  await test("un jeton inventé ou mal formé n'ouvre rien", async () => {
    assert.equal(await comptableDeLaSession("x".repeat(43)), null);
    assert.equal(await comptableDeLaSession("court"), null);
    assert.equal(await comptableDeLaSession(`${jeton}'--`), null);
  });

  await test("« Nouveau depuis votre passage » : rien la première fois, puis ce qui a bougé depuis sa séance d'avant", async () => {
    const [accesA, accesB] = (await comptableDeLaSession(jeton))!.clients.map((c) => c.accesId);
    const heures = (h: number) => plus(h * 60);
    // Avant-hier, sa première séance : rien n'est « nouveau » pour qui n'est jamais venue.
    assert.deepEqual(await passerChezLeClient(jeton, accesA, heures(-48)), []);
    assert.deepEqual(await passerChezLeClient(jeton, accesA, heures(-47)), []);
    // Depuis, novembre a été arrêté, le ticket Leroy relié, le ticket Brico
    // entré sans banque, la facture émise ; deux lignes attendent leur pièce.
    // Sa liste le compte sans rien noter…
    assert.equal((await nouveautesDesClients(jeton, heures(1)))!.get(accesA), 2);
    assert.equal((await nouveautesDesClients(jeton, heures(1)))!.get(accesB), 0, "Bâti Sud : jamais ouvert");
    // … et la page du client dit les mêmes deux.
    const attendu = [
      { genre: "en-cours", ajoutees: 3, sansPiece: 2 },
      { genre: "arrete", id: idA, du: "2026-11-01", au: "2026-11-30" },
    ];
    const sansDate = (n: unknown[]) => n.map((x) => Object.fromEntries(Object.entries(x as object).filter(([k]) => k !== "arreteLe")));
    assert.deepEqual(sansDate((await passerChezLeClient(jeton, accesA, heures(1)))!), attendu);
    // Elle revient d'« En cours » : la même séance, les mêmes nouveautés.
    assert.deepEqual(sansDate((await passerChezLeClient(jeton, accesA, heures(1.5)))!), attendu);
    assert.equal((await nouveautesDesClients(jeton, heures(1.5)))!.get(accesA), 2);
    // La séance suivante : tout a été vu.
    assert.equal((await nouveautesDesClients(jeton, heures(5)))!.get(accesA), 0);
    assert.deepEqual(await passerChezLeClient(jeton, accesA, heures(5)), []);
  });

  await test("un passage ne se note que sur SON accès : ni l'expert du même client, ni un autre client, ni sans session", async () => {
    const [accesA, accesB] = (await comptableDeLaSession(jeton))!.clients.map((c) => c.accesId);
    const expert = (await accesDeLEntreprise(a)).personnes.find((p) => p.email === "expert@cabinet.test")!;
    assert.equal(await passerChezLeClient(jeton, expert.id, plus(400)), null);
    assert.equal(await passerChezLeClient("x".repeat(43), accesA, plus(400)), null);
    assert.equal(await passerChezLeClient(jeton, "00000000-0000-4000-8000-000000000000", plus(400)), null);
    assert.equal(await nouveautesDesClients("x".repeat(43), plus(400)), null);
    const passages = async (ctx: Ctx) =>
      (
        (await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
          tx.execute<{ email: string; dernier: Date | null }>(sql`SELECT email, dernier_passage AS dernier FROM acces_comptables ORDER BY email`)
        )) as unknown as { rows: { email: string; dernier: Date | null }[] }
      ).rows.map((r) => [r.email, r.dernier ? new Date(r.dernier).getTime() : null]);
    assert.deepEqual(await passages(a), [
      [CLAIRE, plus(5 * 60).getTime()],
      ["expert@cabinet.test", null],
      ["stagiaire@cabinet.test", null],
    ]);
    assert.deepEqual(await passages(b), [[CLAIRE, null]], "ouvrir Atelier Démo ne note rien chez Bâti Sud");
    assert.deepEqual(await passerChezLeClient(jeton, accesB, plus(400)), []);
    assert.deepEqual(await passages(a), [
      [CLAIRE, plus(5 * 60).getTime()],
      ["expert@cabinet.test", null],
      ["stagiaire@cabinet.test", null],
    ]);
  });

  // Sa réponse du 16 décembre 2026 : « Afficher une ligne corrigée depuis votre rejet. »
  await test("une ligne rejetée que le patron justifie autrement : « corrigée » à son passage suivant, et plus rien une fois revue", async () => {
    const expert = (await accesDeLEntreprise(a)).personnes.find((p) => p.email === "expert@cabinet.test")!;
    // Le patron corrige à l'heure de la machine : les séances se comptent depuis elle.
    const heures = (h: number) => new Date(Date.now() + h * 3_600_000);
    const jetonExpert = await entrer("expert@cabinet.test", heures(-49));
    const corrigees = async (quand: Date) => (await passerChezLeClient(jetonExpert, expert.id, quand))!.filter((n) => n.genre === "corrigees");
    // Sa séance d'avant-hier : elle rejette la ligne de novembre.
    assert.deepEqual(await passerChezLeClient(jetonExpert, expert.id, heures(-48)), []);
    assert.deepEqual(await poserVerdictAuCabinet(jetonExpert, expert.id, idA, novembre.id, "rejete", "Le ticket est illisible", heures(-47.5)), { ok: true });
    // Le patron la justifie autrement : son rejet lui a rouvert la ligne.
    assert.deepEqual(await marquerTicketPerdu(a, novembre.id), { ok: true });

    // La séance suivante : la page du client le dit, et sa liste le compte.
    const nouveautes = (await nouveautesDesClients(jetonExpert, heures(1)))!.get(expert.id);
    assert.deepEqual(await corrigees(heures(1)), [{ genre: "corrigees", id: idA, du: "2026-11-01", au: "2026-11-30", lignes: 1 }]);
    assert.equal((await passerChezLeClient(jetonExpert, expert.id, heures(1.2)))!.length, nouveautes, "sa liste et la page du client ne disent pas le même compte");
    // Le dossier de l'autre client ne porte aucun rejet : rien.
    assert.deepEqual((await passerChezLeClient(jeton, (await comptableDeLaSession(jeton))!.clients[1].accesId, heures(1)))!.filter((n) => n.genre === "corrigees"), []);

    // Elle la revoit et la valide : la même séance ne l'annonce plus.
    assert.deepEqual(await poserVerdictAuCabinet(jetonExpert, expert.id, idA, novembre.id, "valide", null, heures(1.3)), { ok: true });
    assert.deepEqual(await corrigees(heures(1.5)), []);
  });

  await test("retirer coupe à l'instant ; le journal garde ce qui a été téléchargé", async () => {
    const claire = (await accesDeLEntreprise(a)).personnes.find((p) => p.email === CLAIRE)!;
    const accesA = (await comptableDeLaSession(jeton))!.clients[0].accesId;
    assert.deepEqual(await retirerUnComptable(a, claire.id, plus(64)), { ok: true });
    assert.deepEqual((await comptableDeLaSession(jeton))!.clients.map((c) => c.entreprise), ["Bâti Sud"]);
    assert.equal(await clientDuComptable(jeton, accesA), null);
    assert.equal(await fichierPourLeComptable(jeton, accesA, idA, "pdf", plus(64)), null);
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesA, DOSSIER_EN_COURS, leroy.id, plus(64)), null);
    assert.equal(await pieceDuDossierAuCabinet(jeton, accesA, idA, novembre.id, plus(64)), null);
    assert.equal(await piecesDeLExercice(jeton, accesA, 2026, plus(64)), null);
    assert.equal(await zipPourLeComptable(jeton, accesA, idA), null);
    assert.equal(await noterLeZip(jeton, accesA, "Atelier Démo, novembre 2026.zip", plus(64)), false);
    assert.equal(await dossierAVerifierAuCabinet(jeton, accesA, idA), null);
    assert.equal((await poserVerdictAuCabinet(jeton, accesA, idA, novembre.id, "valide", null, plus(64))).ok, false);
    assert.equal(await fichierDeLAttestationAuCabinet(jeton, accesA, idA), null);
    assert.equal(await passerChezLeClient(jeton, accesA, plus(600)), null);
    assert.equal((await nouveautesDesClients(jeton, plus(600)))!.has(accesA), false);
    const apres = await accesDeLEntreprise(a);
    assert.equal(apres.personnes.some((p) => p.email === CLAIRE), false);
    // Le PDF de novembre et son .zip.
    assert.equal(apres.journal.length, 2);
    assert.deepEqual(await retirerUnComptable(a, claire.id, plus(65)), { ok: false, raison: "Cet accès n’existe plus." });
  });

  await test("se déconnecter ferme la session ; la suivante fait le ménage des sessions finies", async () => {
    await fermerLaSessionComptable(jeton, plus(70));
    assert.equal(await comptableDeLaSession(jeton), null);
    const finies = async () => {
      const r = await sousLAdresse(CLAIRE, (tx) => tx.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM sessions_comptables`));
      return (r as unknown as { rows: { n: number }[] }).rows[0].n;
    };
    // Sous la seule adresse, on ne voit que les sessions finies : celle-ci.
    assert.equal(await finies(), 1);
    const nouveau = await entrer(CLAIRE, plus(80));
    assert.equal(await finies(), 0);
    assert.ok(await comptableDeLaSession(nouveau));
  });

  // **Sa décision du 14 décembre 2026 : « tout le temps, sans limite ».** Une
  // session ne finit qu'à la déconnexion, ou quand plus aucun accès ne s'ouvre.
  await test("une session ne finit pas d'elle-même : rien ne la borne dans le temps", async () => {
    const nouveau = await entrer(CLAIRE, plus(90));
    assert.ok(await comptableDeLaSession(nouveau));
    // Aucune échéance en base : seules la déconnexion et le retrait la ferment.
    const { rows } = await pool.query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'sessions_comptables' ORDER BY column_name`
    );
    assert.deepEqual(rows.map((r: { column_name: string }) => r.column_name), ["email", "fermee_le", "id", "jeton_empreinte", "ouverte_le"]);
  });

  await test("une adresse dont tous les accès sont retirés n'entre plus", async () => {
    const chezB = (await accesDeLEntreprise(b)).personnes.find((p) => p.email === CLAIRE)!;
    assert.deepEqual(await retirerUnComptable(b, chezB.id, plus(100)), { ok: true });
    assert.deepEqual(await demanderUnCodeComptable(CLAIRE, plus(100)), { ok: true });
    assert.equal(await codesEnBase(CLAIRE), 0);
  });

  await test("sans contexte, aucune des quatre tables ne rend une ligne", async () => {
    const r = await db.transaction((tx) =>
      tx.execute<{ a: number; c: number; s: number; j: number }>(sql`SELECT
        (SELECT count(*) FROM acces_comptables)::int AS a,
        (SELECT count(*) FROM codes_comptables)::int AS c,
        (SELECT count(*) FROM sessions_comptables)::int AS s,
        (SELECT count(*) FROM journal_comptable)::int AS j`)
    );
    assert.deepEqual((r as unknown as { rows: unknown[] }).rows[0], { a: 0, c: 0, s: 0, j: 0 });
  });

  await test("le patron ne peut ni réécrire un accès ni effacer le journal", async () => {
    const [une] = (await accesDeLEntreprise(a)).personnes;
    const refus = async (requete: ReturnType<typeof sql>) => {
      try {
        await withEntreprise(a.utilisateurId, a.entrepriseId, (tx) => tx.execute(requete));
        return null;
      } catch (err) {
        const e = err as { code?: string; cause?: { code?: string } };
        return e?.cause?.code ?? e?.code ?? "inconnu";
      }
    };
    assert.equal(await refus(sql`UPDATE acces_comptables SET email = 'pirate@ailleurs.test' WHERE id = ${une.id}`), "42501");
    assert.equal(await refus(sql`DELETE FROM journal_comptable`), "42501");
  });

  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  await fermerLimiteur();
  await pool.end();
  if (failed) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end().catch(() => undefined);
  process.exit(1);
});
