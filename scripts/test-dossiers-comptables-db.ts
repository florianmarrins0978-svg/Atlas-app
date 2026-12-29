import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { ajouterMouvements, ajouterVirements, confirmerLaLigneRecue, confirmerVirement, defaireReponse, ecarterVirement, relierLaRemise, virementsDepuis, type MouvementEnBase } from "../src/server/repositories/banque";
import { delier, ligneAJustifier, marquerTicketPerdu, pieceDuPatron, poserCategorie, poserMotif } from "../src/server/repositories/pour-mon-comptable";
import { categoriesDuSens } from "../src/lib/categories-comptables";
import { ajouterBilan, dossierEnCours, fichierDuBilan, listerDossiers, rangerDossier, retirerBilan } from "../src/server/repositories/dossiers-comptables";
import { arreterLeDossier, composerLeDossier, emporterLeDossier, regarderLeDossier, type DossierCompose } from "../src/server/dossier-comptable";
import { creerLienComptable, dossierParJeton, poserVerdictParJeton, venteParJeton, verificationsDesDossiers } from "../src/server/repositories/verification-comptable";
import { enIso885915 } from "../src/lib/fec-import";
import { jourIso, jourNumerique } from "../src/lib/jour";
import { lendemain } from "../src/lib/pour-mon-comptable";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, majCategorieDeLaFacture, terminerChantier } from "../src/server/repositories/factures";
import { basculerAcquittee, facturesAvecPaiements, noterAcompteDuChantier, noterPaiement, poserReglementRecu, reglerExigibilite, remettrePaiement, retirerPaiement } from "../src/server/repositories/paiements-facture";
import { creerAchatTva } from "../src/server/repositories/achats-tva";
import { faireUnAvoir } from "../src/server/repositories/avoirs";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";
import { nomDuDossierArrete } from "../src/lib/annulations-au-registre";
import { texteDuPapier } from "../src/lib/texte-pdf";
import { fecArrete, lignesDuReleve, quatreChiffres, serre, texteDuPdf } from "./_simulation-du-dossier";

// ═══════════════════════════════════════════════════════════════════════════
// POUR MON COMPTABLE, LOT 3 — arrêter le dossier, le ranger, son bilan
// ═══════════════════════════════════════════════════════════════════════════
//
// **Une suite BASE, sous `atlas_app`** (`CLAUDE.md` §5). Ce qu'elle défend :
//   · le premier dossier part du jour qu'il choisit, les suivants du lendemain
//     du précédent, et jamais d'un autre jour ;
//   · un dossier ne s'arrête pas tant qu'une ligne attend sa pièce ;
//   · un dossier rangé ne se réécrit ni ne s'efface : la base le refuse ;
//   · le PDF rangé est bien un PDF, relu du stockage ;
//   · le bilan s'ajoute et se retire, et une autre entreprise ne voit rien ;
//   · un dépôt d'espèces qu'aucun paiement noté n'explique fait refuser le
//     dossier, avec le jour : la caisse ne passe jamais sous zéro (sa
//     planche « Le FEC, deux cas », validée le 29 novembre 2026).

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

async function contexte(suffixe: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `Atelier Dossier ${suffixe}` },
    { email: `dossier-${suffixe}-${Date.now()}@t.test` }
  );
  return { utilisateurId, entrepriseId: entreprise.id };
}

const sortie = (cle: string, jour: string, montant: string): MouvementEnBase => ({
  cle,
  date: jour,
  montant,
  sens: "sortie",
  contrepartie: null,
  libelle: `CB ${cle}`,
});

/** Le code PostgreSQL d'un refus, que Drizzle range dans `cause`. */
async function codeDuRefus(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (err) {
    const e = err as { code?: string; cause?: { code?: string } };
    return e?.cause?.code ?? e?.code ?? "inconnu";
  }
}

const MAINTENANT = new Date("2026-10-24T10:00:00Z");

/** Une facture émise pour de bon, à l'instant donné (sa date en sort). */
async function factureEmise(ctx: Ctx, client: string, ht: string, quand: Date) {
  const c = await clientsRepo.creerClient(ctx, { nom: client, telephone: "0612345678" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Taille", clientId: c.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de haie", ht);
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  return emettreFacture(ctx, (await terminerChantier(ctx, chantier.id, quand)).id, quand);
}

const veilleDe = (jour: string) => {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

/**
 * Un exercice qui finit à six mois d'aujourd'hui. Un cas daté de la veille ou
 * du lendemain ne passe alors jamais sa fin (`refusDExercice`), quel que soit
 * le jour où la suite tourne : au 1er janvier, « hier et aujourd'hui » passent
 * celle d'un exercice civil.
 */
async function exerciceLoinDAujourdhui(ctx: Ctx) {
  const mois = new Date().getUTCMonth() + 1;
  await entreprisesRepo.mettreAJourEntreprise(ctx, { moisFinExercice: ((mois + 5) % 12) + 1 });
}

async function main() {
  await nettoyerBase();
  const ctx = await contexte("a");
  const autre = await contexte("b");

  await test("le tout premier dossier se dit « premier », et part du 1er janvier par défaut", async () => {
    const d = await dossierEnCours(ctx, MAINTENANT);
    assert.deepEqual({ du: d.du, au: d.au, premier: d.premier, apres: d.apres }, { du: "2026-01-01", au: "2026-10-24", premier: true, apres: null });
  });

  await ajouterMouvements(ctx, [sortie("GASOIL", "2026-03-10", "61.40"), sortie("ROUEN", "2026-06-02", "18.00")]);

  await test("un dossier ne s'arrête pas tant qu'une ligne attend sa pièce", async () => {
    const r = await arreterLeDossier(ctx, { du: "2026-02-01", au: "2026-06-30", maintenant: MAINTENANT });
    assert.equal(r.ok, false);
    assert.match((r as { raison: string }).raison, /^2 lignes à justifier avant cette date/);
    assert.equal((await listerDossiers(ctx)).length, 0, "rien ne doit avoir été rangé");
  });

  await test("une date d'arrêt dans le futur est refusée", async () => {
    const r = await arreterLeDossier(ctx, { du: "2026-02-01", au: "2026-12-31", maintenant: MAINTENANT });
    assert.equal(r.ok, false);
  });

  // Sa demande du 30 novembre 2026 : voir le dossier avant de l'arrêter. Puis
  // celle du 4 décembre : le voir AVANT d'avoir tout justifié (planche
  // `appli/soignee/voir-le-dossier-avant-de-tout-justifier.html`). L'aperçu se
  // compose sans les lignes qui attendent, et les compte ; l'arrêt, lui,
  // refuse toujours (le test au-dessus).
  await test("l'aperçu se compose sans les lignes qui attendent, et dit combien attendent", async () => {
    const r = await composerLeDossier(ctx, { du: "2026-02-01", au: "2026-06-30", maintenant: MAINTENANT });
    assert.equal(r.ok, true, JSON.stringify(r));
    const d = (r as { dossier: DossierCompose }).dossier;
    assert.equal(d.enAttente, 2);
    assert.doesNotMatch(d.fec, /GASOIL|ROUEN/, "une ligne qui attend sa pièce est entrée dans le FEC");
    assert.equal((await listerDossiers(ctx)).length, 0, "l'aperçu ne doit rien ranger");
  });

  let apercu: DossierCompose | null = null;
  await test("l'aperçu compose les trois fichiers sans rien ranger", async () => {
    for (const l of await lignesDuReleve(ctx, "2026-01-01", "2026-06-30")) {
      const r = await marquerTicketPerdu(ctx, l.id);
      assert.equal(r.ok, true);
    }
    const r = await composerLeDossier(ctx, { du: "2026-02-01", au: "2026-06-30", maintenant: MAINTENANT });
    assert.equal(r.ok, true, JSON.stringify(r));
    apercu = (r as { dossier: DossierCompose }).dossier;
    assert.equal(apercu.enAttente, 0);
    assert.equal(Buffer.from(apercu.pdf).subarray(0, 5).toString("latin1"), "%PDF-");
    assert.equal(Buffer.from(apercu.excel).subarray(0, 2).toString("latin1"), "PK");
    assert.deepEqual(apercu.feuilles.map((f) => f.nom), ["Ventes", "Achats", "Banque", "Comptes"]);
    assert.match(apercu.fec, /^JournalCode\tJournalLib\tEcritureNum/);
    assert.equal((await listerDossiers(ctx)).length, 0, "l'aperçu ne doit rien ranger");
  });

  let premierId = "";
  await test("une fois justifié, le premier dossier se range du jour choisi au jour d'arrêt", async () => {
    const r = await arreterLeDossier(ctx, { du: "2026-02-01", au: "2026-06-30", maintenant: MAINTENANT });
    assert.equal(r.ok, true, JSON.stringify(r));
    premierId = (r as { id: string }).id;
    const [d] = await listerDossiers(ctx);
    assert.equal(d.du, "2026-02-01");
    assert.equal(d.au, "2026-06-30");
    assert.equal(d.gardeJusquAu, "2036-06-30");
    assert.ok(d.tailleOctets > 1000, `un PDF de ${d.tailleOctets} octets ne porte rien`);
  });

  await test("le fichier rangé est un PDF, relu du stockage", async () => {
    for (const f of [await regarderLeDossier(ctx, premierId), await emporterLeDossier(ctx, premierId, "pdf")]) {
      assert.ok(f, "le dossier rangé est introuvable");
      assert.equal(Buffer.from(f.contenu.subarray(0, 5)).toString("latin1"), "%PDF-");
    }
  });

  // Ses choix du 24 novembre 2026 : le dossier sort en trois fichiers, rangés
  // ensemble au même instant, et chaque pièce porte un numéro.
  await test("l'Excel et le FEC d'import sont rangés avec le PDF, et relus du stockage", async () => {
    const [excel, import_] = [await emporterLeDossier(ctx, premierId, "excel"), await emporterLeDossier(ctx, premierId, "fec")];
    assert.ok(excel && import_, "le dossier n'a pas ses trois fichiers");
    assert.equal(Buffer.from(excel.contenu.subarray(0, 2)).toString("latin1"), "PK", "l'Excel n'est pas un classeur");
    const fec = Buffer.from(import_.contenu).toString("latin1").split("\r\n").filter(Boolean);
    assert.match(fec[0]!, /^JournalCode\tJournalLib\tEcritureNum/);
    // Deux tickets perdus, rangés « À classer » : chacun au 471 contre la banque.
    assert.equal(fec.length, 1 + 4, fec.join("\n"));
    assert.deepEqual([...new Set(fec.slice(1).map((l) => l.split("\t")[8]))], ["A 001", "A 002"], "les pièces ne portent pas leur numéro");
    assert.ok(fec.slice(1).some((l) => l.split("\t")[4] === "471"));
    // Ce qu'il a vu dans l'aperçu est exactement ce qui part au comptable.
    assert.ok(apercu, "l'aperçu n'a pas été composé");
    assert.deepEqual(Buffer.from(import_.contenu), Buffer.from(enIso885915(apercu.fec)), "le FEC rangé n'est pas celui de l'aperçu");
    const [d] = (await listerDossiers(ctx)).filter((x) => x.id === premierId);
    assert.deepEqual([d?.excel, d?.fec], [true, true]);
  });

  await test("le dossier suivant part du lendemain, et la date demandée est ignorée", async () => {
    const d = await dossierEnCours(ctx, MAINTENANT);
    assert.deepEqual({ du: d.du, au: d.au, premier: d.premier, debut: d.debut }, { du: "2026-07-01", au: "2026-10-24", premier: false, debut: "2026-02-01" });
    assert.ok(d.apres instanceof Date, "le dossier en cours sait quand le précédent a été arrêté");
    const r = await arreterLeDossier(ctx, { du: "2025-01-01", au: "2026-09-30", maintenant: MAINTENANT });
    assert.equal(r.ok, true, JSON.stringify(r));
    const [dernier] = await listerDossiers(ctx);
    assert.equal(dernier.du, "2026-07-01", "deux dossiers ne couvrent jamais un même jour");
  });

  await test("le même dossier ne se range pas deux fois (deux appuis rapprochés)", async () => {
    const r = await rangerDossier(ctx, { du: "2026-07-01", au: "2026-09-30", fichierCle: "x", tailleOctets: 1, empreinte: "0".repeat(64), arreteLe: new Date(), gardeJusquAu: "2036-09-30", excelCle: null, fecCle: null });
    assert.deepEqual(r, { ok: false, raison: "Ce dossier est déjà rangé." });
  });

  await test("un dossier rangé ne se réécrit pas : la base refuse l'UPDATE", async () => {
    const code = await codeDuRefus(() =>
      withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => tx.execute(sql`UPDATE dossiers_comptables SET au = '2026-12-31' WHERE id = ${premierId}`))
    );
    assert.equal(code, "42501");
  });

  await test("un dossier rangé ne s'efface pas : la base refuse le DELETE", async () => {
    const code = await codeDuRefus(() =>
      withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => tx.execute(sql`DELETE FROM dossiers_comptables WHERE id = ${premierId}`))
    );
    assert.equal(code, "42501");
    assert.equal((await listerDossiers(ctx)).length, 2);
  });

  await test("chaque dossier compte ses lignes de relevé, et seulement les siennes (« 60 lignes »)", async () => {
    // Une ligne de l'autre entreprise, dans la même période : la RLS ne doit
    // pas la laisser grossir le compte.
    await ajouterMouvements(autre, [sortie("AUTRE", "2026-03-11", "9.00")]);
    // Le compte de « Mes dossiers » est celui de la vérification : une seule lecture.
    const parId = new Map((await verificationsDesDossiers(ctx)).map((v) => [v.dossierId, v]));
    assert.equal(parId.get(premierId)?.total, 2, "le premier dossier couvre GASOIL et ROUEN");
    const second = [...parId.values()].find((v) => v.dossierId !== premierId);
    assert.equal(second?.total, 0, "aucun mouvement entre juillet et septembre");
    const releve = await lignesDuReleve(ctx, "2026-02-01", "2026-06-30");
    assert.equal(parId.get(premierId)?.total, releve.length, "sans ticket entré seul, le dossier compte ses lignes de relevé");
  });

  let bilanId = "";
  await test("le bilan du comptable se range avec son dossier", async () => {
    const r = await ajouterBilan(ctx, { dossierId: premierId, fichierCle: "entreprises/x/bilans/b.pdf", fichierNom: "Bilan 2026.pdf", nature: "pdf", tailleOctets: 1200, empreinte: "1".repeat(64) });
    assert.equal(r.ok, true, JSON.stringify(r));
    bilanId = (r as { id: string }).id;
    const d = (await listerDossiers(ctx)).find((x) => x.id === premierId);
    assert.equal(d?.bilans.length, 1);
    assert.equal(d?.bilans[0].fichierNom, "Bilan 2026.pdf");
  });

  await test("une autre entreprise ne voit ni les dossiers, ni les bilans", async () => {
    assert.equal((await listerDossiers(autre)).length, 0);
    assert.equal(await regarderLeDossier(autre, premierId), null);
    assert.equal(await emporterLeDossier(autre, premierId, "pdf"), null);
    assert.equal(await fichierDuBilan(autre, bilanId), null);
    assert.equal(await retirerBilan(autre, bilanId), null);
    assert.ok(await fichierDuBilan(ctx, bilanId), "le bilan a été retiré par l'autre entreprise");
  });

  await test("une autre entreprise ne peut pas poser un bilan sur un dossier qui n'est pas le sien", async () => {
    const r = await ajouterBilan(autre, { dossierId: premierId, fichierCle: "y", fichierNom: null, nature: "photo", tailleOctets: 1, empreinte: "2".repeat(64) });
    assert.deepEqual(r, { ok: false, raison: "Ce dossier n'existe pas." });
  });

  await test("un bilan ajouté par erreur se retire, et rend sa clé pour effacer le fichier", async () => {
    assert.equal(await retirerBilan(ctx, bilanId), "entreprises/x/bilans/b.pdf");
    assert.equal(await fichierDuBilan(ctx, bilanId), null);
  });

  await test("des espèces déposées sans paiement noté font refuser le dossier, avec le jour ; rangées autrement, il part", async () => {
    const caisse = await contexte("c");
    await ajouterMouvements(caisse, [{ cle: "VERSEMENT-ESP", date: "2026-03-05", montant: "300.00", sens: "entree", contrepartie: null, libelle: "VERSEMENT ESPECES" }]);
    const [depot] = await lignesDuReleve(caisse, "2026-01-01", "2026-06-30");
    assert.equal((await poserMotif(caisse, depot!.id, "especes")).ok, true, "la base refuse la réponse « Espèces déposées »");
    const r = await arreterLeDossier(caisse, { du: "2026-02-01", au: "2026-06-30", maintenant: MAINTENANT });
    assert.equal(r.ok, false);
    assert.equal(
      (r as { raison: string }).raison.replace(/\s/g, " "),
      "La caisse passerait sous zéro le 05/03/2026 : il manque 300,00 € d'espèces reçues. Notez le paiement en espèces, ou rangez autrement le dépôt qui la vide."
    );
    assert.equal((await listerDossiers(caisse)).length, 0, "rien ne doit avoir été rangé");
    assert.equal((await poserMotif(caisse, depot!.id, "entre_comptes")).ok, true);
    const ok = await arreterLeDossier(caisse, { du: "2026-02-01", au: "2026-06-30", maintenant: MAINTENANT });
    assert.equal(ok.ok, true, JSON.stringify(ok));
  });

  // Trouvé le 15 décembre 2026, en vérifiant l'aspect comptable à sa demande :
  // la date seule décidait de ce qu'un dossier contient. Une facture faite le
  // soir d'un arrêt au jour même, un avoir, un paiement noté après coup, une
  // ligne de banque arrivée en retard n'entraient dans AUCUN dossier. Les
  // horodatages sont ceux de la base, réels : la suite travaille au jour vrai.
  await test("ce qui est saisi après un arrêt, daté d'un jour déjà arrêté, entre au dossier suivant, et une seule fois", async () => {
    const tard = await contexte("tard");
    await exerciceLoinDAujourdhui(tard);
    const aujourdhui = jourIso(new Date());
    const hier = veilleDe(aujourdhui);
    await ajouterMouvements(tard, [sortie("TARD-AVANT", hier, "10.00")]);
    const [avant] = await lignesDuReleve(tard, hier, hier);
    assert.equal((await marquerTicketPerdu(tard, avant!.id)).ok, true);
    const f1 = await factureEmise(tard, "Mme Avant", "100", new Date());
    const arret = await arreterLeDossier(tard, { du: hier, au: aujourdhui, maintenant: new Date() });
    assert.equal(arret.ok, true, JSON.stringify(arret));

    // Après l'arrêt, tout daté d'un jour déjà arrêté.
    const f2 = await factureEmise(tard, "M. Le Soir", "200", new Date());
    const numeroF2 = (f2 as { numeroCommercial: string }).numeroCommercial;
    await ajouterMouvements(tard, [sortie("TARD-BANQUE", hier, "48.11")]);
    const enRetard = (await lignesDuReleve(tard, hier, hier)).find((l) => l.libelle === "CB TARD-BANQUE");
    assert.equal((await marquerTicketPerdu(tard, enRetard!.id)).ok, true);
    const idF1 = (f1 as { id: string }).id;
    assert.equal((await noterPaiement(tard, idF1, { date: aujourdhui, montant: "50.00", moyen: "especes" })).ok, true);
    const avoir = await faireUnAvoir(tard, idF1, { portee: null, montantTtc: "24", motif: "Geste commercial" });
    assert.equal(avoir.ok, true, JSON.stringify(avoir));
    const numeroAvoir = (avoir as { avoir: { numero: string } }).avoir.numero;

    const demain = new Date(Date.now() + 86_400_000);
    const enCours = await dossierEnCours(tard, demain);
    assert.equal(enCours.du, lendemain(aujourdhui));
    const suivant = await composerLeDossier(tard, { du: null, au: jourIso(demain), maintenant: demain });
    assert.equal(suivant.ok, true, JSON.stringify(suivant).slice(0, 200));
    const { fec } = (suivant as { dossier: DossierCompose }).dossier;
    assert.match(fec, new RegExp(`\\tFacture ${numeroF2}, M\\. Le Soir\\t`), "la facture du soir manque au dossier suivant");
    assert.match(fec, new RegExp(`\\tAvoir ${numeroAvoir} sur `), "l'avoir fait après l'arrêt manque");
    assert.match(fec, /\tRèglement en espèces, Mme Avant\t/, "les espèces notées après l'arrêt manquent");
    assert.match(fec, /\tCB TARD-BANQUE\t/, "la ligne de banque arrivée en retard manque");
    // Sa pièce suit celles du dossier arrêté : A 001 y est déjà donnée.
    const pieces = [...new Set(fec.split("\r\n").filter((r) => r.includes("\tCB TARD-BANQUE\t")).map((r) => r.split("\t")[8]))];
    assert.deepEqual(pieces, ["A 002"], "la ligne arrivée en retard reprend un numéro déjà donné");
    assert.doesNotMatch(fec, /CB TARD-AVANT/, "une ligne du dossier arrêté revient au suivant");
    assert.doesNotMatch(fec, /\tFacture [^\t]*, Mme Avant\t/, "la facture du dossier arrêté revient au suivant");

    // Le dossier arrêté, relu, ne compte que ce qu'il a reçu.
    const [range] = await verificationsDesDossiers(tard);
    assert.equal(range!.total, 1, "le dossier arrêté s'approprie la ligne arrivée après lui");
  });

  // Trouvé le 15 décembre 2026 en vérifiant l'aspect comptable à sa demande :
  // aucune action serveur ne refusait de retoucher une ligne d'un dossier
  // arrêté. Déliée ou recatégorisée après coup, elle aurait changé la relecture
  // du dossier par son comptable, sans changer le PDF qu'il a reçu, et sans
  // entrer au dossier suivant. Seul un rejet du comptable la rouvre
  // (`test-verification-comptable-db.ts`).
  await test("une ligne d'un dossier arrêté ne se retouche plus ; arrivée après lui, datée d'avant, oui", async () => {
    const fige = await contexte("fige");
    await exerciceLoinDAujourdhui(fige);
    const aujourdhui = jourIso(new Date());
    const hier = veilleDe(aujourdhui);
    await ajouterMouvements(fige, [sortie("FIGE-RANGEE", hier, "12.00")]);
    const [rangee] = await lignesDuReleve(fige, hier, hier);
    assert.equal((await marquerTicketPerdu(fige, rangee!.id)).ok, true);
    const arret = await arreterLeDossier(fige, { du: hier, au: aujourdhui, maintenant: new Date() });
    assert.equal(arret.ok, true, JSON.stringify(arret));

    const refuse = /dossier arrêté/;
    for (const [geste, r] of [
      ["délier", await delier(fige, rangee!.id)],
      ["la catégorie", await poserCategorie(fige, rangee!.id, categoriesDuSens("sortie")[0]!)],
      ["un motif", await poserMotif(fige, rangee!.id, "fournisseur")],
    ] as const) {
      assert.equal(r.ok, false, `${geste} a retouché une ligne d'un dossier arrêté`);
      assert.match((r as { raison: string }).raison, refuse);
    }
    const [relue] = await lignesDuReleve(fige, hier, hier);
    assert.equal(relue!.justification, "ticket_perdu", "la ligne rangée a changé malgré le refus");

    // Arrivée après l'arrêt, elle appartient au dossier suivant : elle se règle.
    await ajouterMouvements(fige, [sortie("FIGE-TARD", hier, "7.00")]);
    const tard = (await lignesDuReleve(fige, hier, hier)).find((l) => l.libelle === "CB FIGE-TARD")!;
    assert.equal((await marquerTicketPerdu(fige, tard.id)).ok, true);
    assert.equal((await delier(fige, tard.id)).ok, true, "une ligne du dossier suivant doit rester réglable");
  });

  // Trouvé le 15 décembre 2026 avec le FEC tiré au hasard
  // (`test-fec-au-hasard.ts`) : un virement plus grand que le dû rendait due la
  // TVA du montant viré, pas celle du règlement noté. Ici, le chemin entier :
  // le « oui » du patron, la ligne relue, le FEC composé.
  await test("un virement plus grand que le dû ne rend due au FEC que la TVA du règlement noté, celle de l'écran TVA", async () => {
    const vir = await contexte("virement");
    await reglerExigibilite(vir, "encaissements");
    const aujourdhui = jourIso(new Date());
    const f = (await factureEmise(vir, "M. Caron", "100", new Date())) as { id: string; totalTva: string; totalTtc: string };
    const ttc = Number(f.totalTtc);
    await ajouterMouvements(vir, [{ cle: "VIR-CARON", date: aujourdhui, montant: (ttc + 10).toFixed(2), sens: "entree", contrepartie: null, libelle: "VIR CARON" }]);
    const [ligne] = await lignesDuReleve(vir, aujourdhui, aujourdhui);
    assert.equal((await confirmerLaLigneRecue(vir, ligne!.id, f.id, f.totalTtc)).ok, true);

    const compose = await composerLeDossier(vir, { du: null, au: aujourdhui, maintenant: new Date() });
    assert.equal(compose.ok, true, JSON.stringify(compose).slice(0, 200));
    const rangees = (compose as { dossier: DossierCompose }).dossier.fec.split("\r\n").map((r) => r.split("\t"));
    // Depuis le 16 décembre 2026, la TVA passe avec le règlement noté, à son
    // écriture à lui ; la ligne de la banque n'écrit que les 10 € de trop.
    // La règle éprouvée ne bouge pas : au FEC, la TVA du règlement, une fois.
    const banque = rangees.filter((r) => r[0] === "BQ");
    const enEuros = (x: string) => Math.round(Number(x.replace(",", ".")) * 100);
    const tvaRendueDue = banque.filter((r) => r[4]!.startsWith("44571") && r[12] !== "0,00").map((r) => r[12]);
    assert.deepEqual(tvaRendueDue, [Number(f.totalTva).toFixed(2).replace(".", ",")], "le FEC rend due la TVA du montant viré");
    const auClient = banque.filter((r) => r[4]!.startsWith("411")).reduce((s, r) => s + enEuros(r[12]!), 0);
    assert.equal(auClient, Math.round((ttc + 10) * 100), "le client n'est pas crédité de tout ce qu'il a viré, une fois");
    const enBanque = banque.filter((r) => r[4]!.startsWith("512")).reduce((s, r) => s + enEuros(r[11]!) - enEuros(r[12]!), 0);
    assert.equal(enBanque, Math.round((ttc + 10) * 100), "la banque ne porte pas exactement ce qui y est entré");

    // Sa réponse du 23 décembre 2026 : « pareil pour les factures, que ça les
    // ouvre ». Son relevé, puis le lien de sa comptable, ouvrent son PDF.
    const [emise] = await withEntreprise(vir.utilisateurId, vir.entrepriseId, (tx) =>
      tx.execute<{ numero: string; cle: string }>(sql`SELECT numero_commercial AS numero, pdf_storage_key AS cle FROM factures WHERE id = ${f.id}`)
    ).then((r) => r.rows);
    assert.ok(emise?.cle, "l'émission n'a pas rangé de PDF : rien à ouvrir");
    assert.deepEqual(await pieceDuPatron(vir, ligne!.id), { cle: emise.cle, nature: "pdf" }, "le relevé du patron n'ouvre pas la facture que la ligne paie");
    assert.equal((await arreterLeDossier(vir, { du: null, au: aujourdhui, maintenant: new Date() })).ok, true);
    const [range] = await listerDossiers(vir);
    const lien = await creerLienComptable(vir, range!.id, new Date());
    assert.ok(lien.ok, lien.ok ? "" : lien.raison);
    assert.deepEqual(await venteParJeton(lien.jeton, `facture-${emise.numero}`), { cle: emise.cle }, "le lien n'ouvre pas la facture que la ligne paie");
  });

  // Trouvé le 15 décembre 2026 : un acompte noté sur la facture encore en
  // brouillon prenait l'heure de sa saisie. Saisi avant un arrêt, facture émise
  // après : le dossier arrêté ne lisait pas la facture, le suivant croyait
  // l'acompte déjà rangé. Il manquait aux deux FEC, et le client restait
  // débiteur de tout chez son comptable.
  // Sa décision du 20 décembre 2026 et son « 1 » du 22 (migration 0255) : un
  // acompte reçu avant la facture, sur un devis parti, entre au dossier du jour
  // reçu, au 4191 ; le dossier où la facture est émise le reprend au 411.
  await test("un acompte noté sur le brouillon entre au dossier du jour reçu, et la facture le reprend au dossier de son émission", async () => {
    const acompte = await contexte("acompte");
    await exerciceLoinDAujourdhui(acompte);
    await reglerExigibilite(acompte, "encaissements");
    const ilYa = (n: number) => {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - n);
      return jourIso(d);
    };
    const c = await clientsRepo.creerClient(acompte, { nom: "M. Avance", telephone: "0612345678" });
    const chantier = await chantiersRepo.creerChantier(acompte, { nom: "Taille", clientId: c.id });
    await prixRepo.ajouterLignePrix(acompte, chantier.id, "Taille de haie", "100");
    await devisRepo.envoyerDevis(acompte, (await devisRepo.getOuCreerDevisBrouillon(acompte, chantier.id)).id);
    const brouillon = await terminerChantier(acompte, chantier.id, new Date());
    assert.equal((await poserReglementRecu(acompte, brouillon.id, { date: ilYa(3), montant: "50", moyen: "especes", numero: null })).ok, true);
    const avant = await composerLeDossier(acompte, { du: ilYa(3), au: ilYa(2), maintenant: new Date() });
    assert.equal(avant.ok, true, JSON.stringify(avant).slice(0, 200));
    const recu = (avant as { dossier: DossierCompose }).dossier.fec.split("\r\n").map((r) => r.split("\t"));
    assert.ok(recu.some((r) => r[0] === "CA" && r[4]!.startsWith("530") && r[11] === "50,00"), "l'acompte en espèces manque au dossier du jour reçu");
    assert.ok(recu.some((r) => r[0] === "CA" && r[4] === "4191"), "l'acompte n'entre pas au 4191");
    const arret = await arreterLeDossier(acompte, { du: ilYa(3), au: ilYa(2), maintenant: new Date() });
    assert.equal(arret.ok, true, JSON.stringify(arret));
    await emettreFacture(acompte, brouillon.id, new Date());

    const suivant = await composerLeDossier(acompte, { du: null, au: jourIso(new Date()), maintenant: new Date() });
    assert.equal(suivant.ok, true, JSON.stringify(suivant).slice(0, 200));
    const rangees = (suivant as { dossier: DossierCompose }).dossier.fec.split("\r\n").map((r) => r.split("\t"));
    assert.equal(rangees.filter((r) => r[0] === "CA").length, 0, "l'acompte, déjà au dossier arrêté, est écrit une seconde fois");
    const reprise = rangees.filter((r) => r[0] === "OD");
    assert.ok(reprise.some((r) => r[4]!.startsWith("411") && r[12] === "50,00"), "la facture ne reprend pas l'acompte au 411");
    assert.ok(reprise.some((r) => r[4] === "4191" && Number(r[11]!.replace(",", ".")) > 0), "l'acompte ne quitte pas le 4191");
  });

  // Trouvé le 15 décembre 2026 : rien n'empêchait un dossier de passer la fin
  // d'exercice, et son FEC mêlait alors deux exercices.
  await test("un dossier ne passe pas la fin de l'exercice, ni à l'aperçu ni à l'arrêt", async () => {
    const ex = await contexte("exercice");
    const passe = await composerLeDossier(ex, { du: "2025-12-01", au: "2026-01-15", maintenant: MAINTENANT });
    assert.deepEqual(passe, { ok: false, raison: "Un dossier ne passe pas la fin de votre exercice. Arrêtez celui-ci au 31 décembre 2025." });
    const arret = await arreterLeDossier(ex, { du: "2025-12-01", au: "2026-01-15", maintenant: MAINTENANT });
    assert.equal(arret.ok, false);
    assert.equal((await listerDossiers(ex)).length, 0, "rien ne doit avoir été rangé");
    const juste = await composerLeDossier(ex, { du: "2025-12-01", au: "2025-12-31", maintenant: MAINTENANT });
    assert.equal(juste.ok, true, JSON.stringify(juste).slice(0, 200));

    // Une société close au 30 juin : c'est SON exercice qui compte.
    await entreprisesRepo.mettreAJourEntreprise(ex, { moisFinExercice: 6 });
    const juin = await composerLeDossier(ex, { du: "2026-06-01", au: "2026-07-15", maintenant: MAINTENANT });
    assert.match((juin as { raison?: string }).raison ?? "", /au 30 juin 2026\.$/);
    assert.equal((await composerLeDossier(ex, { du: "2026-07-01", au: "2026-10-24", maintenant: MAINTENANT })).ok, true);
  });


  // ─── Un règlement retiré après l'arrêt (sa décision du 15 décembre 2026) ───
  // Le dossier qui l'a rangé ne change plus ; le suivant écrit son annulation,
  // datée du jour du retrait, au compte où l'argent se trouve maintenant.
  const fecDuSuivant = async (c: Ctx) => {
    const demain = new Date(Date.now() + 86_400_000);
    const suivant = await composerLeDossier(c, { du: null, au: jourIso(demain), maintenant: demain });
    assert.equal(suivant.ok, true, JSON.stringify(suivant).slice(0, 300));
    const { fec, desequilibrees } = (suivant as { dossier: DossierCompose }).dossier;
    assert.deepEqual(desequilibrees, []);
    return fec.split("\r\n").slice(1).map((r) => r.split("\t")).filter((r) => r.length > 12);
  };
  const euros = (x: string | undefined) => Number((x ?? "0").replace(",", "."));
  const soldeDe = (rangees: string[][], garder: (r: string[]) => boolean) => Math.round(rangees.filter(garder).reduce((s, r) => s + euros(r[11]) - euros(r[12]), 0) * 100) / 100;
  const annulations = (rangees: string[][]) => rangees.filter((r) => r[10]!.startsWith("Annulation du règlement"));
  const arreterHierEtAujourdhui = async (c: Ctx) => {
    const aujourdhui = jourIso(new Date());
    const arret = await arreterLeDossier(c, { du: veilleDe(aujourdhui), au: aujourdhui, maintenant: new Date() });
    assert.equal(arret.ok, true, JSON.stringify(arret).slice(0, 300));
  };
  const premierReglement = async (c: Ctx, factureId: string) => (await facturesAvecPaiements(c)).find((x) => x.id === factureId)!.paiements[0]!;
  const premierRetire = async (c: Ctx, factureId: string) => (await facturesAvecPaiements(c)).find((x) => x.id === factureId)!.retires[0]!;

  // Lot 2 de la vague 2 des acomptes, sa décision du 20 décembre 2026 :
  // « son justificatif c'est l'acompte ». La ligne de banque d'un acompte
  // reçu avant sa facture ne fait plus attendre l'arrêt ; elle n'en fait que
  // la remise (512 une fois) ; et relue après l'émission, elle garde sa pièce
  // et son numéro « A », que le dossier suivant compte.
  await test("la ligne d'un acompte reçu avant sa facture est justifiée par lui : le dossier s'arrête sans la facture", async () => {
    const av = await contexte("ligne-acompte");
    await exerciceLoinDAujourdhui(av);
    await reglerExigibilite(av, "encaissements");
    const aujourdhui = jourIso(new Date());
    const hier = veilleDe(aujourdhui);
    const c = await clientsRepo.creerClient(av, { nom: "M. Virement", telephone: "0612345678" });
    const chantier = await chantiersRepo.creerChantier(av, { nom: "Taille", clientId: c.id });
    await prixRepo.ajouterLignePrix(av, chantier.id, "Taille de haie", "100");
    const devis = await devisRepo.getOuCreerDevisBrouillon(av, chantier.id);
    await devisRepo.envoyerDevis(av, devis.id);
    const note = await noterAcompteDuChantier(av, chantier.id, { date: hier, montant: "60", moyen: "virement" });
    assert.equal(note.ok, true, JSON.stringify(note));
    const acompteId = (note as { acomptes: { notes: { id: string }[] } }).acomptes.notes[0]!.id;
    await ajouterMouvements(av, [{ cle: "VIR-AVANCE", date: hier, montant: "60.00", sens: "entree", contrepartie: null, libelle: "VIR M VIREMENT" }]);
    const [ligne] = await lignesDuReleve(av, hier, hier);
    assert.ok(ligne, "la ligne n'est pas rangée : le cas ne mesure rien");
    assert.equal((await relierLaRemise(av, ligne.id, acompteId)).ok, true);
    const [reliee] = await lignesDuReleve(av, hier, hier);
    assert.equal(ligneAJustifier(reliee!), false, "la ligne de l'acompte attend encore sa facture");

    const compose = await composerLeDossier(av, { du: hier, au: hier, maintenant: new Date() });
    assert.equal(compose.ok, true, JSON.stringify(compose).slice(0, 300));
    const { fec, desequilibrees } = (compose as { dossier: DossierCompose }).dossier;
    assert.deepEqual(desequilibrees, []);
    const rangees = fec.split("\r\n").slice(1).map((r) => r.split("\t")).filter((r) => r.length > 12);
    assert.equal(soldeDe(rangees, (r) => r[4] === "512"), 60, "la banque porte l'acompte deux fois, ou pas du tout");
    assert.equal(soldeDe(rangees, (r) => r[4] === "4191"), -50, "l'acompte n'entre pas au 4191 pour son hors taxe");
    assert.equal(soldeDe(rangees, (r) => r[4] === "44571"), -10, "la TVA de l'acompte n'est pas due le jour reçu");
    const premier = await arreterLeDossier(av, { du: hier, au: hier, maintenant: new Date() });
    assert.equal(premier.ok, true, JSON.stringify(premier).slice(0, 300));

    // La facture émise ensuite : la ligne, relue, reste l'acompte de son devis.
    const brouillon = await terminerChantier(av, chantier.id, new Date());
    await emettreFacture(av, brouillon.id, new Date());
    const [relue] = await lignesDuReleve(av, hier, hier);
    assert.equal(relue!.acompteRecu?.devis, devis.numeroCommercial, "émise, la facture a pris la place de l'acompte sur une ligne rangée");
    // Son numéro « A » reste compté : la pièce suivante de l'année prend A 002.
    await ajouterMouvements(av, [sortie("LOYER-APRES", aujourdhui, "30.00")]);
    const loyer = (await lignesDuReleve(av, aujourdhui, aujourdhui)).find((l) => l.libelle === "CB LOYER-APRES");
    assert.equal((await poserMotif(av, loyer!.id, "loyer")).ok, true);
    const second = await composerLeDossier(av, { du: null, au: aujourdhui, maintenant: new Date() });
    assert.equal(second.ok, true, JSON.stringify(second).slice(0, 300));
    const suivant = (second as { dossier: DossierCompose }).dossier.fec.split("\r\n").slice(1).map((r) => r.split("\t")).filter((r) => r.length > 12);
    assert.deepEqual([...new Set(suivant.filter((r) => r[10] === "CB LOYER-APRES").map((r) => r[8]))], ["A 002"], "le numéro de l'acompte rangé se redonne");
    assert.equal(soldeDe(suivant, (r) => r[4] === "512"), -30, "la ligne de l'acompte, déjà rangée, est réécrite");
    assert.ok(suivant.some((r) => r[0] === "OD" && r[4]!.startsWith("411") && r[12] === "60,00"), "la facture ne reprend pas l'acompte au 411");
    const deuxieme = await arreterLeDossier(av, { du: null, au: aujourdhui, maintenant: new Date() });
    assert.equal(deuxieme.ok, true, JSON.stringify(deuxieme).slice(0, 300));

    // Retiré de la facture qui l'a repris dans un dossier arrêté, il s'annule
    // par le 411 ; la ligne rangée, relue, reste l'acompte de son devis : le
    // règlement retiré a gardé sa TVA figée (`reponsesALArret`).
    await retirerPaiement(av, acompteId);
    const [apresRetrait] = await lignesDuReleve(av, hier, hier);
    assert.equal(apresRetrait!.acompteRecu?.devis, devis.numeroCommercial, "retiré, l'acompte rangé se relit sous sa facture");
    assert.equal(apresRetrait!.factureEmise, null);
  });

  await test("des espèces retirées après l'arrêt s'annulent au dossier suivant : la caisse les rend, la TVA repasse en attente", async () => {
    const esp = await contexte("annule");
    await exerciceLoinDAujourdhui(esp);
    await reglerExigibilite(esp, "encaissements");
    const aujourdhui = jourIso(new Date());
    const f = (await factureEmise(esp, "Mme Rendu", "100", new Date())) as { id: string; numeroCommercial: string };
    assert.equal((await noterPaiement(esp, f.id, { date: aujourdhui, montant: "50.00", moyen: "especes" })).ok, true);
    await arreterHierEtAujourdhui(esp);
    await retirerPaiement(esp, (await premierReglement(esp, f.id)).id);

    const annulation = annulations(await fecDuSuivant(esp));
    assert.deepEqual([...new Set(annulation.map((r) => r[10]))], [`Annulation du règlement en espèces du ${jourNumerique(aujourdhui)}, Mme Rendu`]);
    assert.equal(annulation[0]?.[0], "CA", "l'annulation manque au journal de caisse du dossier suivant");
    assert.equal(annulation[0]?.[3], aujourdhui.replaceAll("-", ""), "l'annulation n'est pas datée du jour du retrait");
    assert.equal(soldeDe(annulation, (r) => r[4]!.startsWith("411")), 50, "le client ne redoit pas l'acompte retiré");
    assert.equal(soldeDe(annulation, (r) => r[4] === "530"), -50, "la caisse ne rend pas les espèces retirées");
    assert.ok(soldeDe(annulation, (r) => r[4] === "44571") > 0, "la TVA rendue due par l'acompte ne repasse pas en attente");
    assert.equal(soldeDe(annulation, (r) => r[4] === "44571"), -soldeDe(annulation, (r) => r[4] === "44574"));

    // Le dossier arrêté garde ce qu'il a reçu.
    const [range] = await listerDossiers(esp);
    const fecRange = await fecArrete(esp, range!.id);
    assert.match(fecRange, /\tRèglement en espèces, Mme Rendu\t/, "le dossier arrêté a perdu l'acompte");
  });

  // Sa réponse A du 27 décembre 2026 : la TVA d'une vente de biens est due à
  // sa facture (CGI, art. 269, 2-a), même chez qui reverse aux encaissements.
  // Chez qui fait les deux : c'est la facture qui le dit, pas l'entreprise.
  await test("une vente de biens aux encaissements : sa TVA due au 44571 dès la facture, et rien n'y repasse quand son règlement est retiré après l'arrêt", async () => {
    const vente = await contexte("vente");
    await exerciceLoinDAujourdhui(vente);
    await reglerExigibilite(vente, "encaissements");
    await entreprisesRepo.reglerCeQueVousFacturez(vente, "les_deux");
    const aujourdhui = jourIso(new Date());
    const c = await clientsRepo.creerClient(vente, { nom: "Mme Plant", telephone: "0612345678" });
    const chantier = await chantiersRepo.creerChantier(vente, { nom: "Plants livrés", clientId: c.id });
    await prixRepo.ajouterLignePrix(vente, chantier.id, "Charmilles en godet", "100");
    await devisRepo.envoyerDevis(vente, (await devisRepo.getOuCreerDevisBrouillon(vente, chantier.id)).id);
    const brouillonDeVente = await terminerChantier(vente, chantier.id, new Date());
    assert.equal((await majCategorieDeLaFacture(vente, brouillonDeVente.id, "biens")).ok, true);
    const f = (await emettreFacture(vente, brouillonDeVente.id, new Date())) as { id: string; totalTtc: string; totalTva: string };
    assert.equal((await noterPaiement(vente, f.id, { date: aujourdhui, montant: f.totalTtc, moyen: "especes" })).ok, true);
    await arreterHierEtAujourdhui(vente);
    const [range] = await listerDossiers(vente);
    const rangees = (await fecArrete(vente, range!.id)).split("\r\n").slice(1).map((r) => r.split("\t")).filter((r) => r.length > 12);
    // Au journal des ventes même : payée dans le dossier, une vente passée par
    // le 44574 en ressortirait aussi, et le solde seul ne le verrait pas.
    const auxVentes = rangees.filter((r) => r[0] === "VT");
    assert.equal(soldeDe(auxVentes, (r) => r[4] === "44574"), 0, "la vente a attendu le paiement au 44574");
    assert.equal(soldeDe(auxVentes, (r) => r[4] === "44571"), -Number(f.totalTva), "la TVA de la vente n'est pas due au 44571 dès la facture");
    assert.equal(soldeDe(rangees, (r) => r[4] === "44571"), -Number(f.totalTva), "son règlement l'a déclarée une seconde fois");

    await retirerPaiement(vente, (await premierReglement(vente, f.id)).id);
    const annulation = annulations(await fecDuSuivant(vente));
    assert.ok(annulation.length > 0, "l'annulation manque au dossier suivant");
    assert.equal(soldeDe(annulation, (r) => r[4]!.startsWith("411")), Number(f.totalTtc), "le client ne redoit pas la vente");
    assert.equal(soldeDe(annulation, (r) => r[4] === "44574"), 0, "la TVA d'une vente est repassée en attente");
    assert.equal(soldeDe(annulation, (r) => r[4] === "44571"), 0);
  });

  // La trouvaille 1 de la revue du second temps : le dossier lisait la règle
  // sur un régime qu'elle avait déjà rendu, et une prestation partie avant
  // « Des ventes de biens » passait au 44571 sans avoir été payée.
  await test("une prestation partie avant « Des ventes de biens » : sa TVA reste au 44574, et le registre dit pourquoi", async () => {
    const pres = await contexte("prestation-puis-vente");
    await exerciceLoinDAujourdhui(pres);
    await reglerExigibilite(pres, "encaissements");
    await entreprisesRepo.reglerCeQueVousFacturez(pres, "prestations");
    const f = (await factureEmise(pres, "M. Taillé", "100", new Date())) as { id: string; totalTva: string };
    await entreprisesRepo.reglerCeQueVousFacturez(pres, "biens");
    const aujourdhui = jourIso(new Date());
    const compose = await composerLeDossier(pres, { du: veilleDe(aujourdhui), au: aujourdhui, maintenant: new Date() });
    assert.equal(compose.ok, true, JSON.stringify(compose).slice(0, 300));
    const { fec, pdf } = (compose as { dossier: DossierCompose }).dossier;
    const auxVentes = fec.split("\r\n").slice(1).map((r) => r.split("\t")).filter((r) => r.length > 12 && r[0] === "VT");
    assert.equal(soldeDe(auxVentes, (r) => r[4] === "44574"), -Number(f.totalTva), "la prestation impayée a quitté le 44574");
    assert.equal(soldeDe(auxVentes, (r) => r[4] === "44571"), 0, "la prestation impayée est due au 44571");
    assert.ok(serre(await texteDuPdf(pdf)).includes(serre("TVA en attente du paiement au 44574")), "le registre tait le 44574 qu'il écrit");
  });

  await test("des espèces retirées que la caisse a déjà dépensées : elle rend ce qu'elle a, le reste est un apport", async () => {
    const dep = await contexte("depense");
    await exerciceLoinDAujourdhui(dep);
    const aujourdhui = jourIso(new Date());
    const f = (await factureEmise(dep, "M. Dépensé", "100", new Date())) as { id: string };
    assert.equal((await noterPaiement(dep, f.id, { date: aujourdhui, montant: "100.00", moyen: "especes" })).ok, true);
    await creerAchatTva(dep, { dateAchat: aujourdhui, fournisseur: "Quincaillerie", totalTtc: 60, tauxTva: 20, tvaTicket: 10, nature: "materiel", saisie: "main", moyenPaiement: "especes", photoCle: `tickets/${dep.entrepriseId}/q.jpg` });
    await arreterHierEtAujourdhui(dep);
    await retirerPaiement(dep, (await premierReglement(dep, f.id)).id);

    const annulation = annulations(await fecDuSuivant(dep));
    assert.equal(soldeDe(annulation, (r) => r[4]!.startsWith("411")), 100);
    assert.equal(soldeDe(annulation, (r) => r[4] === "530"), -40, "la caisse rend plus qu'elle n'a");
    assert.equal(soldeDe(annulation, (r) => r[4] === "108"), -60, "ce que la caisse n'a plus n'est pas un apport");
  });

  await test("un chèque noté sans banque, retiré après l'arrêt, quitte les chèques à encaisser au dossier suivant", async () => {
    const chq = await contexte("cheque");
    await exerciceLoinDAujourdhui(chq);
    const aujourdhui = jourIso(new Date());
    const f = (await factureEmise(chq, "Mme Chèque", "100", new Date())) as { id: string; numeroCommercial: string };
    assert.equal((await noterPaiement(chq, f.id, { date: aujourdhui, montant: "120.00", moyen: "cheque", numero: "1234567" })).ok, true);
    await arreterHierEtAujourdhui(chq);
    await retirerPaiement(chq, (await premierReglement(chq, f.id)).id);

    const annulation = annulations(await fecDuSuivant(chq));
    assert.deepEqual([...new Set(annulation.map((r) => r[10]))], [`Annulation du règlement par chèque n° 1234567 du ${jourNumerique(aujourdhui)}, Mme Chèque`]);
    assert.equal(annulation[0]?.[0], "BQ");
    assert.equal(soldeDe(annulation, (r) => r[4]!.startsWith("411")), 120);
    assert.equal(soldeDe(annulation, (r) => r[4] === "5112"), -120, "le chèque reste à encaisser alors qu'il n'est plus noté");

    // Le PDF le dit aussi, et l'aperçu avec lui (son choix C du 22 décembre 2026).
    const demain = new Date(Date.now() + 86_400_000);
    const pdfDuSuivant = async () => serre(await texteDuPdf(((await composerLeDossier(chq, { du: null, au: jourIso(demain), maintenant: demain })) as { dossier: DossierCompose }).dossier.pdf));
    const annulee = (reste: string) =>
      serre(`${f.numeroCommercial} ${jourNumerique(aujourdhui)} Mme Chèque Solde par chèque n° 1234567, ${nomDuDossierArrete({ du: veilleDe(aujourdhui), au: aujourdhui }, aujourdhui)}`) + serre(`5112 -120,00 € ${reste}`);
    // L'exposant du papier (« 1er ») n'est pas celui de l'écran (« 1ᵉʳ »).
    const surLePapier = (t: string) => serre(texteDuPapier(t));
    const lu = await pdfDuSuivant();
    // Sa réponse du 22 décembre 2026 : « Encaissé » baisse de ce qui est annulé.
    assert.equal(quatreChiffres(lu)?.[1], "-120,00€", "« Encaissé » compte encore un règlement que le client n'a pas payé");
    assert.ok(lu.includes(surLePapier(annulee("120,00 €"))), `le PDF tait l'annulation que son FEC écrit : ${lu.slice(lu.indexOf("Lesannulations"))}`);

    // Remis avant l'arrêt suivant : l'annulation reste dite, sous le même nom, et le client ne doit plus rien.
    assert.equal((await remettrePaiement(chq, (await premierRetire(chq, f.id)).id)).ok, true);
    const luRemis = await pdfDuSuivant();
    assert.equal(quatreChiffres(luRemis)?.[1], "0,00€", "remis, le règlement et son annulation ne se compensent pas");
    assert.ok(luRemis.includes(surLePapier(annulee("0,00 €"))), "remis, le règlement annulé perd son nom ou son reste dû");
  });

  await test("un virement retiré après l'arrêt attend au 471, et en sort pour la facture qu'il paie vraiment", async () => {
    const vir = await contexte("delie");
    await exerciceLoinDAujourdhui(vir);
    const aujourdhui = jourIso(new Date());
    const hier = veilleDe(aujourdhui);
    const erreur = (await factureEmise(vir, "Mme Erreur", "100", new Date())) as { id: string };
    const juste = (await factureEmise(vir, "M. Juste", "100", new Date())) as { id: string };
    await ajouterMouvements(vir, [{ cle: "VIR-ACOMPTE", date: aujourdhui, montant: "50.00", sens: "entree", contrepartie: null, libelle: "VIR ACOMPTE" }]);
    const [ligne] = await lignesDuReleve(vir, aujourdhui, aujourdhui);
    assert.equal((await confirmerLaLigneRecue(vir, ligne!.id, erreur.id, "50.00")).ok, true);
    await arreterHierEtAujourdhui(vir);

    const p = await premierReglement(vir, erreur.id);
    await retirerPaiement(vir, p.id);
    const [v] = await virementsDepuis(vir, hier);
    assert.equal(v?.etat, "nouveau", "retiré, le virement dit encore qu'il paie la facture");
    // Remis : le virement repaie la même facture.
    assert.equal((await remettrePaiement(vir, (await premierRetire(vir, erreur.id)).id)).ok, true);
    assert.equal((await virementsDepuis(vir, hier))[0]?.etat, "confirme", "remis, le règlement a perdu son virement");
    // Retiré pour de bon, puis donné à la facture qu'il paie vraiment.
    await retirerPaiement(vir, p.id);
    const oui = await confirmerVirement(vir, v!.id, juste.id, "50.00");
    assert.equal(oui.ok, true, JSON.stringify(oui));
    // Son virement paie une autre facture : le remettre la ferait payer deux fois.
    assert.equal((await remettrePaiement(vir, (await premierRetire(vir, erreur.id)).id)).ok, false, "remis alors que son virement paie une autre facture");

    const rangees = await fecDuSuivant(vir);
    assert.equal(annulations(rangees).length > 0 && annulations(rangees).every((r) => r[0] === "OD"), true, "l'annulation d'un virement n'est pas une opération diverse");
    assert.equal(soldeDe(rangees, (r) => r[4] === "471"), 0, "le compte d'attente ne revient pas à zéro");
    assert.equal(soldeDe(rangees, (r) => r[4]!.startsWith("411") && r[7] === "Mme Erreur"), 50, "Mme Erreur ne redoit pas l'acompte");
    assert.equal(soldeDe(rangees, (r) => r[4]!.startsWith("411") && r[7] === "M. Juste"), -50, "M. Juste n'est pas crédité du virement");
    assert.equal(soldeDe(rangees, (r) => r[4] === "512"), 0, "la banque compte deux fois un virement déjà au dossier arrêté");
  });

  // Le chemin qu'aucune porte ne refusait : un « oui » donné après l'arrêt à
  // un virement que l'arrêté a rangé par un motif. Le FEC arrêté le garde en
  // remboursement ; Cause le croirait payer une facture, et la banque doublerait.
  await test("un virement qu'un dossier arrêté a rangé par un motif ne se donne plus à une facture", async () => {
    const motif = await contexte("motif");
    await exerciceLoinDAujourdhui(motif);
    const aujourdhui = jourIso(new Date());
    const hier = veilleDe(aujourdhui);
    const f = (await factureEmise(motif, "Mme Motif", "100", new Date())) as { id: string };
    const vir = { cle: "VIR-MOTIF", date: aujourdhui, montant: "50.00", payeur: null, libelle: "VIR MOTIF" };
    await ajouterMouvements(motif, [{ cle: vir.cle, date: vir.date, montant: vir.montant, sens: "entree", contrepartie: null, libelle: vir.libelle }]);
    await ajouterVirements(motif, [vir]);
    const [ligne] = await lignesDuReleve(motif, aujourdhui, aujourdhui);
    assert.equal((await poserMotif(motif, ligne!.id, "remboursement")).ok, true);
    await arreterHierEtAujourdhui(motif);

    // Le « non » qu'y a mis le motif ne se défait pas : il laisserait à
    // l'accueil une question dont le « oui » est refusé.
    const [v] = await virementsDepuis(motif, hier);
    assert.equal(v?.etat, "ecarte");
    assert.equal((await defaireReponse(motif, v!.id)).ok, false, "le « non » d'une ligne arrêtée se défait en une question sans réponse");
    assert.equal((await virementsDepuis(motif, hier))[0]?.etat, "ecarte");
    const parLaLigne = await confirmerLaLigneRecue(motif, ligne!.id, f.id, "50.00");
    assert.equal(parLaLigne.ok, false, "un virement rangé par un motif paie une facture après l'arrêt, depuis sa ligne");
    assert.equal((await facturesAvecPaiements(motif)).find((x) => x.id === f.id)!.paiements.length, 0);
  });

  await test("un virement retiré puis remis dans le même dossier n'y entre qu'une fois", async () => {
    const une = await contexte("une-fois");
    await exerciceLoinDAujourdhui(une);
    const aujourdhui = jourIso(new Date());
    const f = (await factureEmise(une, "M. Unique", "100", new Date())) as { id: string };
    await ajouterMouvements(une, [{ cle: "VIR-UNIQUE", date: aujourdhui, montant: "50.00", sens: "entree", contrepartie: null, libelle: "VIR UNIQUE" }]);
    const [ligne] = await lignesDuReleve(une, aujourdhui, aujourdhui);
    assert.equal((await confirmerLaLigneRecue(une, ligne!.id, f.id, "50.00")).ok, true);
    await retirerPaiement(une, (await premierReglement(une, f.id)).id);
    assert.equal((await remettrePaiement(une, (await premierRetire(une, f.id)).id)).ok, true);

    const c = await composerLeDossier(une, { du: veilleDe(aujourdhui), au: aujourdhui, maintenant: new Date() });
    assert.equal(c.ok, true, JSON.stringify(c).slice(0, 300));
    const rangees = (c as { dossier: DossierCompose }).dossier.fec.split("\r\n").slice(1).map((r) => r.split("\t")).filter((r) => r.length > 12);
    assert.equal(soldeDe(rangees, (r) => r[4] === "512"), 50, "la banque compte deux fois le virement remis");
    assert.equal(soldeDe(rangees, (r) => r[0] !== "VT" && r[4]!.startsWith("411")), -50, "le client paie deux fois");
  });

  await test("des espèces retirées avant l'arrêt et remises après entrent au dossier suivant, sans annulation", async () => {
    const remis = await contexte("remis");
    await exerciceLoinDAujourdhui(remis);
    const aujourdhui = jourIso(new Date());
    const f = (await factureEmise(remis, "M. Remis", "100", new Date())) as { id: string };
    assert.equal((await noterPaiement(remis, f.id, { date: aujourdhui, montant: "40.00", moyen: "especes" })).ok, true);
    await retirerPaiement(remis, (await premierReglement(remis, f.id)).id);
    await arreterHierEtAujourdhui(remis);
    assert.equal((await remettrePaiement(remis, (await premierRetire(remis, f.id)).id)).ok, true);

    const rangees = await fecDuSuivant(remis);
    assert.equal(soldeDe(rangees.filter((r) => r[10] === "Règlement en espèces, M. Remis"), (r) => r[4]!.startsWith("411")), -40, "remis après l'arrêt, l'acompte n'entre dans aucun dossier");
    assert.deepEqual(annulations(rangees), [], "un retrait qu'aucun dossier n'a reçu s'annule quand même");
  });

  // Un chèque noté le lendemain du jour où la banque l'a remis, puis relié à
  // sa ligne : la ligne entre à l'arrêté (elle y vide le 5112), le règlement
  // au dossier suivant (il le remplit). Retiré, seule sa remise avait été
  // écrite : le 5112 la reprend, le 471 attend, le client ne redoit rien.
  await test("un chèque relié à la remise d'un jour arrêté entre au 5112 après lui, et son retrait ne reprend que la remise", async () => {
    const tard = await contexte("tard");
    await exerciceLoinDAujourdhui(tard);
    const aujourdhui = jourIso(new Date());
    const demain = jourIso(new Date(Date.now() + 86_400_000));
    const f = (await factureEmise(tard, "Mme Tard", "100", new Date())) as { id: string };
    assert.equal((await noterPaiement(tard, f.id, { date: demain, montant: "50.00", moyen: "cheque", numero: "77" })).ok, true);
    await ajouterMouvements(tard, [{ cle: "REM-TARD", date: aujourdhui, montant: "50.00", sens: "entree", contrepartie: null, libelle: "REMISE CHEQUE" }]);
    const [ligne] = await lignesDuReleve(tard, aujourdhui, aujourdhui);
    const r = await premierReglement(tard, f.id);
    assert.equal((await relierLaRemise(tard, ligne!.id, r.id)).ok, true);
    await arreterHierEtAujourdhui(tard);
    const [rangee] = await listerDossiers(tard);
    const arrete = (await fecArrete(tard, rangee!.id)).split("\r\n").slice(1).map((x) => x.split("\t")).filter((x) => x.length > 12);
    assert.equal(soldeDe(arrete, (x) => x[4] === "5112"), -50, "la ligne arrêtée n'a pas remis le chèque du 5112");

    const avant = await fecDuSuivant(tard);
    assert.equal(soldeDe(avant, (x) => x[4] === "5112"), 50, "le chèque n'entre pas au 5112 que la ligne arrêtée a vidé");
    assert.equal(soldeDe(avant, (x) => x[4] === "471"), 0, "le chèque entre par une attente qui n'existe pas");

    await retirerPaiement(tard, r.id);
    const apres = await fecDuSuivant(tard);
    assert.equal(soldeDe(apres, (x) => x[4] === "5112"), 50, "la remise arrêtée reste sans chèque au 5112");
    assert.equal(soldeDe(apres, (x) => x[4] === "471"), -50, "l'argent remis n'attend pas au 471");
    assert.equal(soldeDe(apres, (x) => x[0] !== "VT" && x[4]!.startsWith("411")), 0, "le client redoit un chèque qu'aucun dossier ne lui a compté");
    assert.equal(apres.filter((x) => x[4]!.startsWith("445")).length, 0, "une TVA bouge pour un règlement jamais écrit");

    // La ligne redevient une question, à laquelle on peut répondre : son argent attend.
    const [v] = await virementsDepuis(tard, veilleDe(aujourdhui));
    assert.equal(v?.etat, "nouveau");
    const oui = await confirmerVirement(tard, v!.id, f.id, "50.00");
    assert.equal(oui.ok, true, JSON.stringify(oui));
    const fin = await fecDuSuivant(tard);
    assert.equal(soldeDe(fin, (x) => x[4] === "471"), 0, "le règlement redonné à la ligne ne vide pas l'attente");
    assert.equal(soldeDe(fin, (x) => x[0] !== "VT" && x[4]!.startsWith("411")), -50);
  });

  // La revue du 21 décembre 2026 : la relecture d'un dossier arrêté se fait en
  // direct (`completer`), et le retrait rend le virement à sa question (0252).
  await test("un dossier arrêté se relit tel qu'il a été arrêté, après le retrait du règlement de sa ligne et sa nouvelle réponse", async () => {
    const relu = await contexte("relu");
    await exerciceLoinDAujourdhui(relu);
    const aujourdhui = jourIso(new Date());
    const erreur = (await factureEmise(relu, "Mme Avant", "100", new Date())) as { id: string; numeroCommercial: string };
    const juste = (await factureEmise(relu, "M. Apres", "100", new Date())) as { id: string };
    await ajouterMouvements(relu, [{ cle: "VIR-RELU", date: aujourdhui, montant: "50.00", sens: "entree", contrepartie: null, libelle: "VIR RELU" }]);
    const [ligne] = await lignesDuReleve(relu, aujourdhui, aujourdhui);
    assert.equal((await confirmerLaLigneRecue(relu, ligne!.id, erreur.id, "50.00")).ok, true);
    await arreterHierEtAujourdhui(relu);
    const [rangee] = await listerDossiers(relu);
    const lien = await creerLienComptable(relu, rangee!.id, new Date());
    assert.equal(lien.ok, true, JSON.stringify(lien));
    const lue = async () => (await dossierParJeton((lien as { jeton: string }).jeton))!.lignes.find((l) => l.id === ligne!.id)!;
    assert.equal((await lue()).factureEmise?.numero, erreur.numeroCommercial, "le montage ne mesure rien : la ligne arrêtée ne dit pas sa facture");

    await retirerPaiement(relu, (await premierReglement(relu, erreur.id)).id);
    assert.equal((await lue()).factureEmise?.numero, erreur.numeroCommercial, "retiré après l'arrêt, le dossier arrêté relit sa ligne « à justifier »");
    const [v] = await virementsDepuis(relu, veilleDe(aujourdhui));
    assert.equal((await confirmerVirement(relu, v!.id, juste.id, "50.00")).ok, true);
    assert.equal((await lue()).factureEmise?.numero, erreur.numeroCommercial, "redonnée après l'arrêt, la ligne arrêtée change de facture");
  });

  await test("une ligne arrêtée que sa comptable rejette, donnée après à une facture : le règlement attend au 471, la banque ne double pas", async () => {
    const rej = await contexte("rejet-oui");
    await exerciceLoinDAujourdhui(rej);
    const aujourdhui = jourIso(new Date());
    const f = (await factureEmise(rej, "M. Rejet", "100", new Date())) as { id: string };
    const vir = { cle: "VIR-REJET", date: aujourdhui, montant: "50.00", payeur: null, libelle: "VIR REJET" };
    await ajouterMouvements(rej, [{ cle: vir.cle, date: vir.date, montant: vir.montant, sens: "entree", contrepartie: null, libelle: vir.libelle }]);
    await ajouterVirements(rej, [vir]);
    const [ligne] = await lignesDuReleve(rej, aujourdhui, aujourdhui);
    assert.equal((await poserMotif(rej, ligne!.id, "remboursement")).ok, true);
    await arreterHierEtAujourdhui(rej);
    const [rangee] = await listerDossiers(rej);
    const lien = await creerLienComptable(rej, rangee!.id, new Date());
    assert.equal(lien.ok, true, JSON.stringify(lien));
    assert.deepEqual(await poserVerdictParJeton((lien as { jeton: string }).jeton, ligne!.id, "rejete", "C'est le paiement de M. Rejet"), { ok: true });

    assert.equal((await delier(rej, ligne!.id)).ok, true, "une ligne rejetée ne se délie pas");
    const oui = await confirmerLaLigneRecue(rej, ligne!.id, f.id, "50.00");
    assert.equal(oui.ok, true, JSON.stringify(oui));
    const suivant = await fecDuSuivant(rej);
    assert.equal(soldeDe(suivant, (x) => x[4] === "512"), 0, "la banque compte deux fois une ligne déjà au dossier arrêté");
    assert.equal(soldeDe(suivant, (x) => x[4] === "471"), 50, "le règlement relié après l'arrêt n'attend pas au 471 que sa comptable reclasse");
    assert.equal(soldeDe(suivant, (x) => x[0] !== "VT" && x[4]!.startsWith("411")), -50);
  });

  // « Annuler », juste après un « oui » qui a relié la ligne arrêtée à un
  // règlement noté à la main : l'arrêté ne porte pas ce lien, il se défait.
  // Une fois le dossier suivant arrêté, qui l'a fait entrer par l'attente, non.
  await test("un « oui » qui relie une ligne arrêtée à un règlement noté depuis se défait, jusqu'à l'arrêt qui le porte", async () => {
    const lien = await contexte("lien-defait");
    await exerciceLoinDAujourdhui(lien);
    const aujourdhui = jourIso(new Date());
    const veille = veilleDe(aujourdhui);
    const jourDeLaLigne = veilleDe(veille);
    const f = (await factureEmise(lien, "Mme Lien", "100", new Date(Date.now() - 3 * 86_400_000))) as { id: string };
    await ajouterMouvements(lien, [{ cle: "VIR-LIEN", date: jourDeLaLigne, montant: "50.00", sens: "entree", contrepartie: null, libelle: "VIR LIEN" }]);
    const [ligne] = await lignesDuReleve(lien, jourDeLaLigne, jourDeLaLigne);
    assert.equal((await confirmerLaLigneRecue(lien, ligne!.id, f.id, "50.00")).ok, true);
    const premier = await arreterLeDossier(lien, { du: veilleDe(jourDeLaLigne), au: jourDeLaLigne, maintenant: new Date() });
    assert.equal(premier.ok, true, JSON.stringify(premier).slice(0, 300));
    await retirerPaiement(lien, (await premierReglement(lien, f.id)).id);
    assert.equal((await noterPaiement(lien, f.id, { date: jourDeLaLigne, montant: "50.00", moyen: "virement" })).ok, true);
    const note = await premierReglement(lien, f.id);
    const [v] = await virementsDepuis(lien, jourDeLaLigne);
    const oui = await confirmerVirement(lien, v!.id, f.id, "50.00");
    assert.equal(oui.ok && oui.rattache, true, `le « oui » n'a pas relié le règlement noté : la suite ne mesure rien (${JSON.stringify(oui)})`);

    const defait = await defaireReponse(lien, v!.id);
    assert.equal(defait.ok, true, `« Annuler » refusé sur un lien que l'arrêté ne porte pas : ${JSON.stringify(defait)}`);
    assert.equal((await virementsDepuis(lien, jourDeLaLigne))[0]?.etat, "nouveau");
    assert.equal((await premierReglement(lien, f.id)).id, note.id, "« Annuler » a emporté le règlement noté à la main");
    const seul = await fecDuSuivant(lien);
    assert.equal(soldeDe(seul, (x) => x[4] === "471"), -50, "l'argent de la ligne n'attend plus au 471");
    assert.equal(soldeDe(seul, (x) => x[0] !== "VT" && x[4]!.startsWith("411")), 0);

    assert.equal((await confirmerVirement(lien, v!.id, f.id, "50.00")).ok, true, "la ligne ne se relie plus");
    const fin = await fecDuSuivant(lien);
    assert.equal(soldeDe(fin, (x) => x[4] === "471"), 0, "relié de nouveau, le règlement ne vide pas l'attente");
    assert.equal(soldeDe(fin, (x) => x[4] === "512"), 0, "la banque compte deux fois l'argent de la ligne arrêtée");

    const second = await arreterLeDossier(lien, { du: veille, au: aujourdhui, maintenant: new Date() });
    assert.equal(second.ok, true, JSON.stringify(second).slice(0, 300));
    assert.equal((await defaireReponse(lien, v!.id)).ok, false, "le lien que le dossier suivant a fait entrer par l'attente se défait");
  });

  // Un retrait d'avant la migration 0252 : son virement restait « confirmé »
  // sans règlement (0238), et sa trace ne le nommait pas.
  const enAncienRetrait = async (c: Ctx, factureId: string, reglementId: string, virementId: string) => {
    const t = (await facturesAvecPaiements(c)).find((x) => x.id === factureId)!.retires.find((x) => x.id === reglementId)!;
    assert.ok(t, "le règlement n'a pas de trace de retrait : la suite ne mesure rien");
    await withEntreprise(c.utilisateurId, c.entrepriseId, async (tx) => {
      const [r] = (await tx.execute(sql`DELETE FROM reglements_retires WHERE id = ${t.id} RETURNING *`)).rows as Record<string, unknown>[];
      assert.ok(r, "la trace du retrait est introuvable : la suite ne mesure rien");
      await tx.execute(sql`INSERT INTO reglements_retires (id, entreprise_id, facture_id, date_paiement, montant, moyen, note, numero, libelle, solde, origine, acompte_rang, created_at, retire_le, retire_par)
        VALUES (${r.id}, ${r.entreprise_id}, ${r.facture_id}, ${r.date_paiement}, ${r.montant}, ${r.moyen}, ${r.note}, ${r.numero}, ${r.libelle}, ${r.solde}, ${r.origine}, ${r.acompte_rang}, ${r.created_at}, ${r.retire_le}, ${r.retire_par})`);
      await tx.execute(sql`UPDATE virements_recus SET etat = 'confirme', facture_id = ${factureId}, paiement_id = NULL WHERE id = ${virementId}`);
    });
    return t;
  };

  await test("un retrait d'avant 0252, remis : son virement resté confirmé lui est relié, la banque ne compte qu'une fois", async () => {
    const vieux = await contexte("vieux-retrait");
    await exerciceLoinDAujourdhui(vieux);
    const aujourdhui = jourIso(new Date());
    const f = (await factureEmise(vieux, "M. Ancien", "100", new Date())) as { id: string };
    await ajouterMouvements(vieux, [{ cle: "VIR-VIEUX", date: aujourdhui, montant: "50.00", sens: "entree", contrepartie: null, libelle: "VIR VIEUX" }]);
    const [ligne] = await lignesDuReleve(vieux, aujourdhui, aujourdhui);
    assert.equal((await confirmerLaLigneRecue(vieux, ligne!.id, f.id, "50.00")).ok, true);
    const reglement = await premierReglement(vieux, f.id);
    await retirerPaiement(vieux, reglement.id);
    const [v] = await virementsDepuis(vieux, veilleDe(aujourdhui));
    const trace = await enAncienRetrait(vieux, f.id, reglement.id, v!.id);

    assert.equal((await remettrePaiement(vieux, trace.id)).ok, true);
    const relie = await withEntreprise(vieux.utilisateurId, vieux.entrepriseId, (tx) => tx.execute(sql`SELECT paiement_id FROM virements_recus WHERE id = ${v!.id}`));
    assert.equal((relie.rows[0] as { paiement_id: string | null }).paiement_id, trace.id, "remis, le règlement ne retrouve pas le virement resté confirmé");
    const c = await composerLeDossier(vieux, { du: veilleDe(aujourdhui), au: aujourdhui, maintenant: new Date() });
    assert.equal(c.ok, true, JSON.stringify(c).slice(0, 300));
    const rangees = (c as { dossier: DossierCompose }).dossier.fec.split("\r\n").slice(1).map((r) => r.split("\t")).filter((r) => r.length > 12);
    assert.equal(soldeDe(rangees, (r) => r[4] === "512"), 50, "la banque compte deux fois le virement remis");
    assert.equal(soldeDe(rangees, (r) => r[0] !== "VT" && r[4]!.startsWith("411")), -50, "le client paie deux fois");
  });

  // Deux lignes du même montant sur la même facture : rien ne dit laquelle
  // apportait quel retrait, et elles se valent pour elle. Chaque remise en
  // relie une ; sans quoi la ligne restée sans règlement paie une seconde fois.
  await test("deux retraits d'avant 0252 du même montant, remis : chacun retrouve un virement, la banque ne compte qu'une fois", async () => {
    const deux = await contexte("deux-vieux");
    await exerciceLoinDAujourdhui(deux);
    const aujourdhui = jourIso(new Date());
    const f = (await factureEmise(deux, "M. Double", "100", new Date())) as { id: string };
    await ajouterMouvements(deux, [
      { cle: "VIR-UN", date: aujourdhui, montant: "50.00", sens: "entree", contrepartie: null, libelle: "VIR UN" },
      { cle: "VIR-DEUX", date: aujourdhui, montant: "50.00", sens: "entree", contrepartie: null, libelle: "VIR DEUX" },
    ]);
    for (const ligne of await lignesDuReleve(deux, aujourdhui, aujourdhui)) assert.equal((await confirmerLaLigneRecue(deux, ligne.id, f.id, "50.00")).ok, true);
    const reglements = (await facturesAvecPaiements(deux)).find((x) => x.id === f.id)!.paiements;
    assert.equal(reglements.length, 2, "les deux lignes n'ont pas noté deux règlements : la suite ne mesure rien");
    for (const r of reglements) await retirerPaiement(deux, r.id);
    const virements = await virementsDepuis(deux, veilleDe(aujourdhui));
    assert.equal(virements.length, 2);
    for (const [i, r] of reglements.entries()) await enAncienRetrait(deux, f.id, r.id, virements[i]!.id);

    const fec = async () => {
      const c = await composerLeDossier(deux, { du: veilleDe(aujourdhui), au: aujourdhui, maintenant: new Date() });
      assert.equal(c.ok, true, JSON.stringify(c).slice(0, 300));
      return (c as { dossier: DossierCompose }).dossier.fec.split("\r\n").slice(1).map((r) => r.split("\t")).filter((r) => r.length > 12);
    };
    for (const r of reglements) {
      assert.equal((await remettrePaiement(deux, r.id)).ok, true);
      const rangees = await fec();
      assert.equal(soldeDe(rangees, (x) => x[4] === "512"), 100, "la banque compte deux fois un virement remis");
      assert.equal(soldeDe(rangees, (x) => x[0] !== "VT" && x[4]!.startsWith("411")), -100, "le client paie deux fois");
    }
    const relies = await withEntreprise(deux.utilisateurId, deux.entrepriseId, (tx) => tx.execute(sql`SELECT paiement_id FROM virements_recus WHERE facture_id = ${f.id} ORDER BY paiement_id`));
    assert.deepEqual(
      (relies.rows as { paiement_id: string | null }[]).map((x) => x.paiement_id).sort(),
      reglements.map((r) => r.id).sort(),
      "chaque règlement remis ne retrouve pas son propre virement"
    );
  });

  await test("un retrait après l'arrêt d'avant 0252, sans annulation, remis : il reste au dossier arrêté qui le porte", async () => {
    const porte = await contexte("porte");
    await exerciceLoinDAujourdhui(porte);
    const aujourdhui = jourIso(new Date());
    const f = (await factureEmise(porte, "Mme Porte", "100", new Date())) as { id: string };
    assert.equal((await noterPaiement(porte, f.id, { date: aujourdhui, montant: "50.00", moyen: "cheque", numero: "12" })).ok, true);
    await arreterHierEtAujourdhui(porte);
    const r = await premierReglement(porte, f.id);
    await retirerPaiement(porte, r.id);
    // Avant 0252, le retrait n'écrivait aucune annulation : on l'efface sous le
    // rôle propriétaire (`atlas_app` n'efface aucune écriture).
    const admin = new Pool({ connectionString: process.env.DATABASE_ADMIN_URL });
    try {
      const client = await admin.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT set_config('app.entreprise_id', $1, true)", [porte.entrepriseId]);
        const d = await client.query("DELETE FROM ecritures_correctives WHERE reglement_id = $1", [r.id]);
        assert.equal(d.rowCount, 1, "le retrait n'avait pas d'annulation à effacer : la suite ne mesure rien");
        await client.query("COMMIT");
      } finally {
        client.release();
      }
    } finally {
      await admin.end();
    }

    assert.equal((await remettrePaiement(porte, (await premierRetire(porte, f.id)).id)).ok, true);
    const suivant = await fecDuSuivant(porte);
    assert.equal(soldeDe(suivant, (x) => x[4] === "5112"), 0, "remis, le chèque que l'arrêté porte entre une seconde fois");
    assert.equal(soldeDe(suivant, (x) => x[0] !== "VT" && x[4]!.startsWith("411")), 0, "le client paie deux fois");
  });

  await test("« acquittée » décochée après l'arrêt annule ses règlements au dossier suivant", async () => {
    const acq = await contexte("acquittee");
    await exerciceLoinDAujourdhui(acq);
    const aujourdhui = jourIso(new Date());
    const f = (await factureEmise(acq, "M. Acquitte", "100", new Date())) as { id: string };
    assert.equal((await basculerAcquittee(acq, f.id, true, aujourdhui, "cheque")).ok, true);
    await arreterHierEtAujourdhui(acq);
    assert.equal((await basculerAcquittee(acq, f.id, false, aujourdhui)).ok, true);
    const suivant = await fecDuSuivant(acq);
    assert.equal(annulations(suivant).length > 0, true, "décochée après l'arrêt, le règlement n'est annulé nulle part");
    assert.equal(soldeDe(suivant, (x) => x[0] !== "VT" && x[4]!.startsWith("411")), 120, "le client ne redoit pas ce que l'arrêté lui a compté");
    assert.equal(soldeDe(suivant, (x) => x[4] === "5112"), -120, "le chèque reste à encaisser");
  });

  await test("un « non » sur la ligne arrêtée revenue à sa question laisse son argent au 471, et se défait", async () => {
    const non = await contexte("non-revenu");
    await exerciceLoinDAujourdhui(non);
    const aujourdhui = jourIso(new Date());
    const f = (await factureEmise(non, "Mme Non", "100", new Date())) as { id: string };
    await ajouterMouvements(non, [{ cle: "VIR-NON", date: aujourdhui, montant: "50.00", sens: "entree", contrepartie: null, libelle: "VIR NON" }]);
    const [ligne] = await lignesDuReleve(non, aujourdhui, aujourdhui);
    assert.equal((await confirmerLaLigneRecue(non, ligne!.id, f.id, "50.00")).ok, true);
    await arreterHierEtAujourdhui(non);
    await retirerPaiement(non, (await premierReglement(non, f.id)).id);
    const [v] = await virementsDepuis(non, veilleDe(aujourdhui));
    assert.equal((await ecarterVirement(non, v!.id)).ok, true);
    assert.equal(soldeDe(await fecDuSuivant(non), (x) => x[4] === "471"), -50, "l'argent arrivé quitte le compte d'attente sans réponse");
    assert.equal((await defaireReponse(non, v!.id)).ok, true, "le « non » d'une ligne en attente ne se défait pas");
    assert.equal((await virementsDepuis(non, veilleDe(aujourdhui)))[0]?.etat, "nouveau");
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
