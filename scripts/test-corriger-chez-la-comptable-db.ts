import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { parLeCabinet } from "../src/server/repositories/acces-comptables";
import { ajouterMouvements, confirmerLaLigneRecue, relierLaRemise } from "../src/server/repositories/banque";
import { noterAcompteDuChantier } from "../src/server/repositories/paiements-facture";
import { creerSociete, ajouterDevisRecu } from "../src/server/repositories/fournisseurs-partenaires";
import { joindreFactureRecue, poserMotif, relierTicket } from "../src/server/repositories/pour-mon-comptable";
import { poserCategorieDuTicket } from "../src/server/repositories/achats-tva";
import { listerLesRetenues, nePlusRetenir } from "../src/server/repositories/categories-retenues";
import { parLePatron } from "../src/server/repositories/dossiers-comptables";
import { cartesDeMonComptable, dossierAVerifierAuCabinet, dossierParJeton, parLeLien, type LigneAVerifierDuDossier } from "../src/server/repositories/verification-comptable";
import { corrigerLaLigne, direOuSEcritLaCorrection } from "../src/server/corrections-du-comptable";
import { corrigerAchatAction, supprimerAchatAction } from "../src/app/termines/tva/actions";
import { emporterLeDossier, regarderLeDossier } from "../src/server/dossier-comptable";
import type { CleCompta } from "../src/lib/categories-comptables";
import type { CorrectionDemandee } from "../src/lib/corriger-une-ligne";
import { fermerLimiteur } from "../src/server/rate-limit";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { achatsTva } from "../src/server/db/schema";
import { nettoyerBase } from "./_test-db";
import { arreter, atelier, comptes, courant, emporte, j, od, rejeter, sortie, COURANT, DEUX, MAINTENANT, SUIVANT } from "./_dossier-arrete";
import { EMAIL_DU_CABINET, entrer, inviterLeCabinet } from "./_session-de-la-comptable";
import { acheter, colonne, composer, feuille, ligneBanque, ligneDe, onglet, serre, texteDuPdf, vendre, type Ctx } from "./_simulation-du-dossier";
import { devisParti } from "./_facture-d-acompte";

// ═══════════════════════════════════════════════════════════════════════════
// SA COMPTABLE CORRIGE UNE LIGNE, SANS IMPORTER LE DOSSIER CHEZ ELLE
// ═══════════════════════════════════════════════════════════════════════════
//
// Sa demande du 23 décembre 2026 : « elle peut cliquer sur les lignes pour
// modifier les intitulés ou les chiffres », et « que les prochaines fois, le
// dossier se remplisse avec ces intitulés ». Sous `atlas_app`, par le lien et
// par son espace.
//
// La preuve est la même que pour les corrections du patron : les comptes de
// l'arrêté et du dossier qui suit, additionnés, écrits ici à la main.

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

/** Un ticket tel que la base le garde. */
const enBase = (ctx: Ctx, id: string) =>
  withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => (await tx.select().from(achatsTva).where(eq(achatsTva.id, id)))[0]!);
const categorieDuTicket = async (ctx: Ctx, id: string) => (await enBase(ctx, id)).categorieComptable;

const corriger = (jeton: string, ligne: string, c: CorrectionDemandee) => corrigerLaLigne(parLeLien(jeton, new Date()), ligne, c);
const montant = (total: string, tva: string): CorrectionDemandee => ({ quoi: "montant", total, tva });
const ranger = (cle: CleCompta, toujours = false): CorrectionDemandee => ({ quoi: "categorie", cle, toujours });

/** Ce que l'écran dit d'une correction, l'espace insécable des euros rendue simple. */
const dit = (mots: readonly string[] | undefined) => (mots ?? []).map((m) => m.replace(/\s/g, " "));

async function ligne(jeton: string, id: string): Promise<LigneAVerifierDuDossier> {
  const l = (await dossierParJeton(jeton))!.lignes.find((x) => x.id === id);
  assert.ok(l, "la ligne n'est pas à l'écran");
  return l;
}

async function main() {
  await nettoyerBase();

  await test("un ticket mal lu : elle tape le total, la TVA suit ; la ligne est verte, et les trois fichiers partent justes", async () => {
    const ctx = await atelier("Mal Lu Elle");
    const ticket = await acheter({ fournisseur: "Garage du Pont", date: j(-20), ttc: "148", tva: "24,67", moyen: "carte" });
    await acheter({ fournisseur: "Cedeo", date: j(-18), ttc: "60", tva: "10", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX, MAINTENANT, true);
    const avant = await ligne(arrete.jeton, ticket);
    assert.deepEqual(avant.ecrite.seCorrige.montant, { total: 148, tva: 24.67, regle: { taux: 20, part: 1 } });
    assert.equal(avant.ecrite.correction, null);
    const empreinte = async () => (await dossierParJeton(arrete.jeton))!.empreinte;
    const alArret = await empreinte();
    assert.ok(alArret);

    assert.deepEqual(await corriger(arrete.jeton, ticket, montant("48,00", "8,00")), { ok: true, ou: "refaits" });
    const apres = await ligne(arrete.jeton, ticket);
    assert.deepEqual(apres.verification, { etat: "valide" });
    const { mots, ...reste } = apres.ecrite.correction!;
    assert.deepEqual(dit(mots), ["48,00 € au lieu de 148,00 €", "TVA 8,00 € au lieu de 24,67 €"]);
    assert.deepEqual(reste, { par: "comptable", ou: "arrete", auChoix: false });

    // L'attestation qu'elle relit ne cite pas l'empreinte d'un fichier qui va changer.
    assert.equal(await empreinte(), null);

    // Personne ne l'a emporté : le regarder le montre juste, l'emporter le range juste, le suivant n'en dit rien.
    assert.ok(serre(await texteDuPdf((await regarderLeDossier(ctx, arrete.id))!.contenu)).includes("48,00€"));
    assert.deepEqual(comptes(await emporte(ctx, arrete.id)), { "44566": 18, "512": -108, "601": 90 });
    assert.deepEqual(await sortie(ctx, arrete.id), { sorti: true, refait: true });
    assert.deepEqual(od((await courant(ctx)).fec), []);
    // Une fois refait, l'empreinte est celle des fichiers partis.
    assert.ok((await empreinte()) && (await empreinte()) !== alArret);
  });

  await test("les refus se disent, et rien ne bouge : une TVA plus grande que le total, un montant illisible, une ligne d'ailleurs, un lien mort", async () => {
    const ctx = await atelier("Refus Elle");
    const ticket = await acheter({ fournisseur: "Garage du Pont", date: j(-20), ttc: "148", tva: "24,67", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX);
    const dAujourdhui = await acheter({ fournisseur: "Cedeo", date: j(-5), ttc: "60", tva: "10", moyen: "carte" });
    assert.deepEqual(await corriger(arrete.jeton, ticket, montant("48", "50")), { ok: false, raison: "La TVA ne dépasse pas le total." });
    assert.deepEqual(await corriger(arrete.jeton, ticket, montant("beaucoup", "8")), { ok: false, raison: "Un montant se lit en euros, 48,00." });
    assert.deepEqual(await corriger(arrete.jeton, dAujourdhui, montant("48", "8")), { ok: false, raison: "Cette ligne n'est pas dans le dossier." });
    assert.deepEqual(await corriger(arrete.jeton, ticket, { quoi: "remettre" }), { ok: false, raison: "Cette ligne n'est pas corrigée." });
    assert.equal(await corriger("un-jeton-qui-n-existe-pas-du-tout", ticket, montant("48", "8")), null);
    assert.deepEqual((await ligne(arrete.jeton, ticket)).verification, { etat: "a_verifier" });
    assert.deepEqual(comptes((await courant(ctx)).fec), { "44566": 10, "512": -60, "601": 50 });
  });

  await test("déjà emporté : sa correction s'écrit au dossier suivant, sauf « Déjà fait dans mon logiciel » ; une seconde ne ramène pas la première", async () => {
    const ctx = await atelier("Emporte Elle");
    const ticket = await acheter({ fournisseur: "Garage du Pont", date: j(-20), ttc: "148", tva: "24,67", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX);
    assert.deepEqual(await corriger(arrete.jeton, ticket, montant("48", "8")), { ok: true, ou: "suivant" });
    assert.equal((await ligne(arrete.jeton, ticket)).ecrite.correction?.ou, "suivant");
    assert.equal((await ligne(arrete.jeton, ticket)).ecrite.correction?.auChoix, true);
    assert.deepEqual(comptes(arrete.fec, (await courant(ctx)).fec), { "44566": 8, "512": -48, "601": 40 });

    const dire = (ailleurs: boolean) => direOuSEcritLaCorrection(parLeLien(arrete.jeton, new Date()), ticket, ailleurs);
    assert.deepEqual(await dire(true), { ok: true });
    assert.equal((await ligne(arrete.jeton, ticket)).ecrite.correction?.ou, "ailleurs");
    assert.deepEqual(od((await courant(ctx)).fec), []);
    assert.deepEqual(await dire(false), { ok: true });
    assert.deepEqual(comptes(od((await courant(ctx)).fec)), { "44566": -16.67, "512": 100, "601": -83.33 });

    assert.deepEqual(await dire(true), { ok: true });
    assert.deepEqual(await corriger(arrete.jeton, ticket, montant("54", "9")), { ok: true, ou: "suivant" });
    assert.deepEqual(comptes(od((await courant(ctx)).fec)), { "44566": 1, "512": -6, "601": 5 });
    assert.deepEqual(await dire(true), { ok: true });
    assert.deepEqual(await dire(false), { ok: true });

    // Le dossier suivant arrêté, sa réponse ne se change plus.
    await arreter(ctx, COURANT);
    assert.deepEqual(await dire(true), { ok: false, raison: "Cette correction est déjà écrite." });
    assert.equal((await ligne(arrete.jeton, ticket)).ecrite.correction?.auChoix, false);
  });

  await test("« Remettre comme avant », par elle ou par lui : chaque valeur revient, et rien ne s'écrit", async () => {
    const ctx = await atelier("Remettre Elle");
    const ticket = await acheter({ fournisseur: "Garage du Pont", date: j(-20), ttc: "60", tva: "10", moyen: "carte", nature: "carburant" });
    const arrete = await arreter(ctx, DEUX);
    const dAvant = await enBase(ctx, ticket);
    const deSuite = async (...corrections: CorrectionDemandee[]): Promise<void> => {
      for (const c of corrections) assert.deepEqual(await corriger(arrete.jeton, ticket, c), { ok: true, ou: "suivant" }, JSON.stringify(c));
    };
    await deSuite(montant("48", "7"), { quoi: "fournisseur", nom: "Station du Val" }, ranger("entretien"), { quoi: "compte", numero: "615500", intitule: "Entretien du camion" });
    const { correction, etat } = (await ligne(arrete.jeton, ticket)).ecrite;
    assert.deepEqual([etat.tiers, etat.cle, etat.compte, etat.intitule], ["Station du Val", "entretien", "615500", "Entretien du camion"]);
    assert.deepEqual(dit(correction?.mots), ["48,00 € au lieu de 60,00 €", "TVA 7,00 € au lieu de 10,00 €", "Entretien et réparations au lieu de Carburant", "Station du Val au lieu de Garage du Pont"]);

    assert.deepEqual(await corriger(arrete.jeton, ticket, { quoi: "remettre" }), { ok: true, ou: "suivant" });
    assert.equal((await ligne(arrete.jeton, ticket)).ecrite.correction, null);
    assert.deepEqual((await ligne(arrete.jeton, ticket)).verification, { etat: "a_verifier" });
    assert.deepEqual(od((await courant(ctx)).fec), []);
        const valeurs = (t: typeof dAvant) => [t.fournisseur, t.totalTtc, t.tauxTva, t.tvaTicket, t.tvaDeductible, t.nature, t.categorieComptable];
    assert.deepEqual(valeurs(await enBase(ctx, ticket)), valeurs(dAvant));

    // Le patron, lui, le peut dans un dossier arrêté, et elle le lit sur sa ligne.
    await deSuite(montant("48", "7"), ranger("entretien"));
    assert.deepEqual(await corrigerLaLigne(parLePatron(ctx, arrete.id, {}), ticket, { quoi: "remettre" }), { ok: true, ou: "suivant" });
    assert.deepEqual(valeurs(await enBase(ctx, ticket)), valeurs(dAvant));
    const reprise = (await ligne(arrete.jeton, ticket)).ecrite.correction;
    assert.equal(reprise?.par, "patron");
    assert.equal(dit(reprise?.mots)[0], "60,00 € au lieu de 48,00 €");
    assert.deepEqual(od((await courant(ctx)).fec), []);
    await assert.rejects(() => corrigerLaLigne(parLePatron(ctx, arrete.id, {}), ticket, montant("1", "0")));
  });

  await test("un numéro de compte : toute la catégorie du dossier le prend, les prochains aussi ; « Remettre comme avant » rend l'ancien", async () => {
    const ctx = await atelier("Numero Elle");
    const un = await acheter({ fournisseur: "Jardiland", date: j(-20), ttc: "60", tva: "10", moyen: "carte" });
    const deux = await acheter({ fournisseur: "Cedeo", date: j(-18), ttc: "120", tva: "20", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX, MAINTENANT, true);
    await acheter({ fournisseur: "Point P", date: j(-3), ttc: "12", tva: "2", moyen: "carte" });
    assert.deepEqual(await corriger(arrete.jeton, un, { quoi: "compte", numero: "6068", intitule: "Fournitures de chantier" }), { ok: true, ou: "refaits" });
    assert.deepEqual((await ligne(arrete.jeton, un)).verification, { etat: "valide" });
    const autre = await ligne(arrete.jeton, deux);
    assert.deepEqual([autre.verification.etat, autre.ecrite.etat.compte, autre.ecrite.etat.intitule], ["a_verifier", "6068", "Fournitures de chantier"]);
    assert.deepEqual(dit(autre.ecrite.correction?.mots), ["compte 6068 au lieu de 601", "Fournitures de chantier au lieu de Achats stockés, matières premières et fournitures"]);
    assert.deepEqual(comptes((await courant(ctx)).fec), { "44566": 2, "512": -12, "6068": 10 });
    assert.ok((await courant(ctx)).fec.some((l) => l.CompteNum === "6068" && l.CompteLib === "Fournitures de chantier"));

    assert.deepEqual(await corriger(arrete.jeton, un, { quoi: "remettre" }), { ok: true, ou: "refaits" });
    assert.equal((await ligne(arrete.jeton, deux)).ecrite.correction, null);
    const { choisis, intitules } = await entreprisesRepo.numerosDesComptes(ctx);
    assert.deepEqual([choisis, intitules], [{}, {}], "un numéro rendu à celui de Cause reste écrit comme choisi");

    assert.ok((await corriger(arrete.jeton, un, { quoi: "compte", numero: "6068", intitule: "Fournitures de chantier" }))?.ok);
    assert.deepEqual(comptes(await emporte(ctx, arrete.id)), { "44566": 30, "512": -180, "6068": 150 });
    assert.deepEqual(od((await courant(ctx)).fec), []);
  });

  await test("« Toujours pour Garage du Pont » : le ticket suivant et la ligne de la banque se rangent seuls, l'arrêté ne bouge pas ; « Ne plus retenir » l'oublie", async () => {
    const ctx = await atelier("Toujours Elle");
    const un = await acheter({ fournisseur: "Garage du Pont", date: j(-20), ttc: "60", tva: "10", moyen: "carte" });
    const deux = await acheter({ fournisseur: "Garage du pont", date: j(-15), ttc: "24", tva: "4", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX, MAINTENANT, true);
    const deja = await acheter({ fournisseur: "GARAGE DU PONT", date: j(-5), ttc: "36", tva: "6", moyen: "carte" });
    const range = await acheter({ fournisseur: "Garage du Pont", date: j(-4), ttc: "12", tva: "2", moyen: "carte" });
    assert.ok((await poserCategorieDuTicket(ctx, range, "assurances")).ok);
    assert.equal((await ligne(arrete.jeton, un)).ecrite.seCorrige.toujoursPour, "Garage du Pont");
    assert.deepEqual(await corriger(arrete.jeton, un, ranger("entretien", true)), { ok: true, ou: "refaits" });
    assert.equal((await ligne(arrete.jeton, deux)).ecrite.etat.cle, "materiaux", "une autre ligne de l'arrêté a changé");

    const neuf = await acheter({ fournisseur: "Garage  du Pont", date: j(-1), ttc: "48", tva: "8", moyen: "carte" });
    await ajouterMouvements(ctx, [{ ...ligneBanque("pont", j(-1), "80.00", "sortie", "GARAGE DU PONT"), contrepartie: "Garage du Pont" }]);
    assert.deepEqual([await categorieDuTicket(ctx, deja), await categorieDuTicket(ctx, range), await categorieDuTicket(ctx, neuf)], ["entretien", "assurances", "entretien"]);
    assert.equal((await ligneDe(ctx, "GARAGE DU PONT", ...COURANT)).categorieChoisie, "entretien");

    // Reliée à un ticket rangé à la main, la ligne de la banque prend ce choix-là, pas celui que Cause a posé.
    const aLaMain = await acheter({ fournisseur: "Garage du Pont", date: j(-1), ttc: "80", tva: "13,33", moyen: "carte" });
    assert.ok((await poserCategorieDuTicket(ctx, aLaMain, "assurances")).ok);
    assert.ok((await relierTicket(ctx, (await ligneDe(ctx, "GARAGE DU PONT", ...COURANT)).id, aLaMain, "patron")).ok);
    assert.equal((await ligneDe(ctx, "GARAGE DU PONT", ...COURANT)).categorieChoisie, "assurances");

    const [retenue] = await listerLesRetenues(ctx);
    assert.deepEqual([retenue!.fournisseur, retenue!.categorie, retenue!.par], ["Garage du Pont", "entretien", "votre comptable"]);
    await nePlusRetenir(ctx, retenue!.id);
    const apres = await acheter({ fournisseur: "Garage du Pont", date: j(-1), ttc: "6", tva: "1", moyen: "carte" });
    assert.deepEqual([await categorieDuTicket(ctx, apres), await categorieDuTicket(ctx, neuf)], [null, "entretien"]);
  });

  await test("« Remettre comme avant » défait tout ce que « Toujours » a fait : les tickets que Cause a rangés seule reviennent, ceux rangés à la main restent, et ce qu'une autre ligne retenait vaut à nouveau", async () => {
    const ctx = await atelier("Toujours Remis");
    const garage = (jours: number) => acheter({ fournisseur: "Garage du Pont", date: j(jours), ttc: "60", tva: "10", moyen: "carte" });
    const [un, deux] = [await garage(-20), await garage(-15)];
    const arrete = await arreter(ctx, DEUX);
    const [deja, aLaMain] = [await garage(-5), await garage(-4)];
    assert.ok((await poserCategorieDuTicket(ctx, aLaMain, "entretien")).ok);
    const remettre = async (id: string) => assert.ok((await corrigerLaLigne(parLePatron(ctx, arrete.id, {}), id, { quoi: "remettre" }))?.ok);

    assert.ok((await corriger(arrete.jeton, un, ranger("entretien", true)))?.ok);
    const neuf = await garage(-1);
    const rangees = async () => [await categorieDuTicket(ctx, deja), await categorieDuTicket(ctx, neuf), await categorieDuTicket(ctx, aLaMain), (await listerLesRetenues(ctx)).map((r) => r.categorie)];
    assert.deepEqual(await rangees(), ["entretien", "entretien", "entretien", ["entretien"]]);
    assert.ok((await corriger(arrete.jeton, deux, ranger("outillage", true)))?.ok);
    assert.deepEqual(await rangees(), ["outillage", "outillage", "entretien", ["outillage"]]);
    assert.deepEqual([(await ligne(arrete.jeton, un)).ecrite.retenuPour, (await ligne(arrete.jeton, deux)).ecrite.retenuPour], [null, "Garage du Pont"]);
    await remettre(deux);
    assert.deepEqual(await rangees(), ["entretien", "entretien", "entretien", ["entretien"]]);
    await remettre(un);
    assert.deepEqual(await rangees(), [null, null, "entretien", []]);
  });

  await test("chez le patron : ce qu'elle a corrigé, un compte dit une fois pour toutes ses lignes ; il remet, et « Toujours » s'oublie ; l'arrêt suivant referme la carte", async () => {
    const ctx = await atelier("Carte Patron");
    const mal = await acheter({ fournisseur: "Garage du Pont", date: j(-20), ttc: "148", tva: "24,67", moyen: "carte" });
    const cedeo = await acheter({ fournisseur: "Cedeo", date: j(-19), ttc: "60", tva: "10", moyen: "carte" });
    await acheter({ fournisseur: "Jardiland", date: j(-18), ttc: "12", tva: "2", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX);
    const cartes = async () => (await cartesDeMonComptable(ctx)).map((c) => [c.titre, c.corrections.map((x) => [x.titre.replace(/, .*/, ""), dit(x.mots), dit([x.remise])[0], x.piece])] as const);
    assert.deepEqual(await cartes(), []);

    assert.ok((await corriger(arrete.jeton, mal, montant("48", "8")))?.ok);
    const garage = ["Garage du Pont", ["48,00 € au lieu de 148,00 €", "TVA 8,00 € au lieu de 24,67 €"], "Remis à 148,00 €.", { achatId: mal, facture: false, fichier: null }];
    assert.deepEqual(await cartes(), [["Votre comptable a corrigé 1 ticket", [garage]]]);

    assert.ok((await corriger(arrete.jeton, cedeo, ranger("entretien", true)))?.ok);
    assert.ok((await corriger(arrete.jeton, mal, { quoi: "compte", numero: "6068", intitule: "Fournitures" }))?.ok);
    const [[titre, corrections]] = (await cartes()) as [[string, unknown[][]]];
    assert.equal(titre, "Votre comptable a corrigé 3 lignes");
    // Jardiland n'a changé que de compte : la catégorie le dit une fois. Le garage, corrigé aussi, le dit chez lui.
    assert.deepEqual(corrections.map(([t, mots]) => [t, mots]), [
      ["Garage du Pont", [...(garage[1] as string[]), "Compte 6068 au lieu de 601", "Fournitures au lieu de Achats stockés, matières premières et fournitures"]],
      ["Cedeo", ["Entretien et réparations au lieu de Matériaux et plants"]],
      ["Matériaux et plants", ["Compte 6068 au lieu de 601", "Fournitures au lieu de Achats stockés, matières premières et fournitures"]],
    ]);

    assert.equal((await listerLesRetenues(ctx)).length, 1);
    assert.deepEqual(await corrigerLaLigne(parLePatron(ctx, arrete.id, {}), cedeo, { quoi: "remettre" }), { ok: true, ou: "suivant" });
    assert.deepEqual(await listerLesRetenues(ctx), []);
    assert.equal((await cartes())[0]![0], "Votre comptable a corrigé 2 lignes");

    await arreter(ctx, COURANT, new Date(Date.now() + 1000));
    assert.deepEqual(await cartes(), []);
  });

  await test("chaque sorte de ligne montre ce qui s'y corrige, et le serveur refuse le reste", async () => {
    const ctx = await atelier("Sortes Elle");
    await ajouterMouvements(ctx, [
      ligneBanque("loyer", j(-30), "350.00", "sortie", "PRLV SCI"),
      ligneBanque("cb", j(-25), "60.00", "sortie", "CB STATION"),
      ligneBanque("fac", j(-24), "240.00", "sortie", "VIR PEPINIERE"),
      ligneBanque("perso", j(-22), "500.00", "entree", "VIR PERSO"),
    ]);
    const [loyer, cb, fac, perso] = [await ligneDe(ctx, "PRLV SCI", ...DEUX), await ligneDe(ctx, "CB STATION", ...DEUX), await ligneDe(ctx, "VIR PEPINIERE", ...DEUX), await ligneDe(ctx, "VIR PERSO", ...DEUX)];
    const station = await acheter({ fournisseur: "Station du Val", date: j(-25), ttc: "60", tva: "10", moyen: "carte", nature: "carburant" });
    assert.ok((await relierTicket(ctx, cb.id, station, "patron")).ok);
    assert.ok((await poserMotif(ctx, loyer.id, "loyer")).ok);
    assert.ok((await poserMotif(ctx, perso.id, "perso")).ok);
    const societe = await creerSociete(ctx, "fournisseur", "La Pépinière");
    const recue = await ajouterDevisRecu(ctx, societe.id, { nom: "Plants", fichierCle: `factures/${ctx.entrepriseId}/plants.pdf`, fichierNom: null, nature: "pdf", genre: "facture" });
    assert.ok((await joindreFactureRecue(ctx, fac.id, recue.id)).ok);
    const arrete = await arreter(ctx, DEUX);
    const sorte = async (id: string) => (await ligne(arrete.jeton, id)).ecrite.seCorrige;
    assert.deepEqual(await sorte(loyer.id), { fournisseur: null, montant: null, categorie: true, compte: true, toujoursPour: (await sorte(loyer.id)).toujoursPour });
    assert.deepEqual((await sorte(cb.id)).montant, { total: null, tva: 10, regle: null }, "payé par la banque au même montant, seul sa TVA se corrige");
    assert.equal((await sorte(cb.id)).fournisseur, "Station du Val", "le nom qui part au FEC vient du ticket : il se corrige aussi");
    // Une facture que personne n'a rangée attend au 471, où aucune TVA ne compte : sa catégorie d'abord.
    assert.deepEqual([(await sorte(fac.id)).montant, (await sorte(fac.id)).categorie], [null, true]);
    assert.ok((await corriger(arrete.jeton, fac.id, ranger("materiaux")))?.ok);
    assert.deepEqual((await sorte(fac.id)).montant, { total: null, tva: 0, regle: null });
    assert.deepEqual([(await sorte(perso.id)).montant, (await sorte(perso.id)).categorie], [null, true]);

    assert.ok((await corriger(arrete.jeton, cb.id, { quoi: "fournisseur", nom: "Station du Lac" }))?.ok);
    assert.equal((await ligne(arrete.jeton, cb.id)).ecrite.etat.tiers, "Station du Lac");
    // Le montant d'une ligne de banque ne se touche pas : taper un total n'y change rien, seule la TVA compte.
    assert.ok((await corriger(arrete.jeton, cb.id, montant("1", "8")))?.ok);
    assert.deepEqual([(await ligne(arrete.jeton, cb.id)).ecrite.etat.ttc, (await ligne(arrete.jeton, cb.id)).ecrite.etat.tva], [6000, 800]);
    assert.ok((await corriger(arrete.jeton, fac.id, montant("", "40")))?.ok);
    assert.deepEqual([(await ligne(arrete.jeton, fac.id)).ecrite.etat.ht, (await ligne(arrete.jeton, fac.id)).ecrite.etat.tva], [20000, 4000]);
    assert.deepEqual(await corriger(arrete.jeton, loyer.id, montant("300", "0")), { ok: false, raison: "Cela ne se corrige pas sur cette ligne." });
    assert.deepEqual(await corriger(arrete.jeton, loyer.id, { quoi: "fournisseur", nom: "X" }), { ok: false, raison: "Cela ne se corrige pas sur cette ligne." });
    assert.equal((await corriger(arrete.jeton, perso.id, ranger("materiaux")))?.ok, false, "de l'argent reçu rangé en achat");
    assert.deepEqual(comptes(arrete.fec, (await courant(ctx)).fec), { "108": -500, "44566": 48, "512": -150, "601": 200, "6061": 52, "6132": 350 });
    for (const id of [cb.id, fac.id]) assert.deepEqual(await corriger(arrete.jeton, id, { quoi: "remettre" }), { ok: true, ou: "suivant" });
    assert.deepEqual(od((await courant(ctx)).fec), []);
  });
  await test("l'argent d'un client : son numéro seul se change, et vaut pour les prochains dossiers ; un acompte dit le 4191, comme le FEC et l'Excel", async () => {
    const ctx = await atelier("Client Elle");
    const facture = await vendre(ctx, "Mme Roux", [{ ht: "100", taux: "20.00" }], j(-30));
    const { chantierId } = await devisParti(ctx, { nom: "M. Avance", civilite: "mr" });
    await ajouterMouvements(ctx, [ligneBanque("vir-1", j(-20), "120.00", "entree", "VIR MME ROUX"), ligneBanque("vir-2", j(-19), "360.00", "entree", "VIR M AVANCE")]);
    const lignes = { facture: await ligneDe(ctx, "VIR MME ROUX", ...DEUX), acompte: await ligneDe(ctx, "VIR M AVANCE", ...DEUX) };
    assert.ok((await confirmerLaLigneRecue(ctx, lignes.facture.id, facture.id, "120.00")).ok);
    const note = await noterAcompteDuChantier(ctx, chantierId, { date: j(-19), montant: "360.00", moyen: "virement" });
    assert.ok(note.ok);
    assert.ok((await relierLaRemise(ctx, lignes.acompte.id, note.acomptes.notes[0]!.id)).ok);

    const banque = onglet(await composer(ctx, ...DEUX, j(0)), "Banque");
    const compteDansLExcel = (libelle: string) => banque.find((r) => r.includes(libelle))![colonne(banque, "Compte")];
    const arrete = await arreter(ctx, DEUX);
    for (const [quoi, libelle, compte] of [["facture", "VIR MME ROUX", "411"], ["acompte", "VIR M AVANCE", "4191"]] as const) {
      const { etat, seCorrige } = (await ligne(arrete.jeton, lignes[quoi].id)).ecrite;
      assert.deepEqual([etat.compte, seCorrige.categorie, seCorrige.compte], [compte, false, true], `la ligne d'un ${quoi}, chez sa comptable`);
      assert.equal(compteDansLExcel(libelle), compte, `la ligne d'un ${quoi}, dans l'Excel`);
      assert.ok(arrete.fec.some((l) => l.CompteNum === compte && l.credit > 0), `rien n'entre au ${compte} dans le FEC`);
    }

    assert.deepEqual(await corriger(arrete.jeton, lignes.acompte.id, { quoi: "compte", numero: "41910", intitule: null }), { ok: true, ou: "prochains" });
    assert.deepEqual((await entreprisesRepo.numerosDesComptes(ctx)).choisis, { acomptesRecus: "41910" }, "le numéro changé sur un acompte touche un autre compte");
  });

  await test("en franchise, aucune case de TVA ; autoliquidée, seul le hors taxe se corrige et sa TVA se recalcule", async () => {
    const ctx = await atelier("Regimes Elle");
    const sousTraitant = await acheter({ fournisseur: "SARL Terrasse", date: j(-20), ttc: "1000", tva: "0", moyen: "virement", autoliquidation: true });
    const arrete = await arreter(ctx, DEUX);
    assert.deepEqual((await ligne(arrete.jeton, sousTraitant)).ecrite.seCorrige.montant?.tva, null);
    assert.deepEqual(await corriger(arrete.jeton, sousTraitant, montant("800", "12")), { ok: true, ou: "suivant" });
    const e = (await ligne(arrete.jeton, sousTraitant)).ecrite.etat;
    assert.deepEqual([e.ttc, e.tva, e.autoliquidee], [80000, 0, 16000]);
    assert.deepEqual((await courant(ctx)).d.desequilibrees, []);

    const libre = await atelier("Franchise Elle");
    await entreprisesRepo.mettreAJourEntreprise(libre, { regimeTva: "franchise" });
    const ticket = await acheter({ fournisseur: "Cedeo", date: j(-20), ttc: "60", tva: "10", moyen: "carte" });
    const sien = await arreter(libre, DEUX);
    assert.equal((await ligne(sien.jeton, ticket)).ecrite.seCorrige.montant?.tva, null);
    assert.deepEqual(await corriger(sien.jeton, ticket, montant("48", "")), { ok: true, ou: "suivant" });
    assert.deepEqual(comptes(sien.fec, (await courant(libre)).fec), { "512": -48, "601": 48 });
  });

  await test("depuis son espace : son nom sur la correction, et un ticket retiré ensuite reste à l'écran", async () => {
    const ctx = await atelier("Espace Elle");
    const ticket = await acheter({ fournisseur: "Garage du Pont", date: j(-20), ttc: "148", tva: "24,67", moyen: "carte" });
    const double = await acheter({ fournisseur: "Cedeo", date: j(-18), ttc: "60", tva: "10", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX);
    const acces = await inviterLeCabinet(ctx);
    const session = await entrer(EMAIL_DU_CABINET);
    const porte = parLeCabinet(session, acces, arrete.id);
    assert.deepEqual(await corrigerLaLigne(porte, ticket, ranger("entretien", true)), { ok: true, ou: "suivant" });
    assert.equal((await listerLesRetenues(ctx))[0]!.par, "Claire Martin");
    assert.equal(await corrigerLaLigne(parLeCabinet(session, acces, "00000000-0000-4000-8000-000000000000"), ticket, ranger("entretien")), null);

    await rejeter(arrete.jeton, double, "Le même deux fois");
    assert.ok((await supprimerAchatAction(double)).ok);
    const vu = (await dossierAVerifierAuCabinet(session, acces, arrete.id))!;
    assert.deepEqual(vu.lignes.map((l) => l.id), [ticket]);
    assert.deepEqual(vu.retirees.map((r) => [r.id, r.etat.tiers, dit(r.correction.mots), r.correction.ou]), [[double, "Cedeo", ["Retiré, 60,00 €"], "suivant"]]);
    assert.deepEqual(await direOuSEcritLaCorrection(porte, double, true), { ok: true });
    assert.deepEqual(comptes(od((await courant(ctx)).fec)), { "601": -123.33, "6155": 123.33 });
  });

  await test("il corrige après elle : c'est sa correction à lui qui se lit, et « Remettre » ne défait plus rien", async () => {
    const ctx = await atelier("Apres Elle");
    const ticket = await acheter({ fournisseur: "Garage du Pont", date: j(-20), ttc: "148", tva: "24,67", moyen: "carte" });
    const arrete = await arreter(ctx, DEUX);
    assert.ok((await corriger(arrete.jeton, ticket, montant("48", "8")))?.ok);
    assert.equal((await corrigerAchatAction(ticket, feuille({ fournisseur: "Garage du Pont", date: j(-20), ttc: "50", tva: "8,33", moyen: "carte" }))).ok, false, "validé, il ne se corrige plus par lui");
    await rejeter(arrete.jeton, ticket, "50 €, je crois");
    assert.ok((await corrigerAchatAction(ticket, feuille({ fournisseur: "Garage du Pont", date: j(-20), ttc: "50", tva: "8,33", moyen: "carte" }))).ok);
    const l = await ligne(arrete.jeton, ticket);
    assert.equal(l.verification.etat, "corrigee");
    assert.deepEqual([l.ecrite.correction?.par, dit(l.ecrite.correction?.mots)[0]], ["patron", "50,00 € au lieu de 48,00 €"]);
    assert.deepEqual(await corriger(arrete.jeton, ticket, { quoi: "remettre" }), { ok: false, raison: "Cette ligne n'est pas corrigée." });
    assert.deepEqual(comptes(arrete.fec, (await courant(ctx, SUIVANT)).fec), { "44566": 8.33, "512": -50, "601": 41.67 });
    assert.ok(await emporterLeDossier(ctx, arrete.id, "pdf"));
  });

  console.log(`\n${passed} ok, ${failed} KO`);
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
