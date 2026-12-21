import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { ajouterMouvements, confirmerLaLigneRecue, type MouvementEnBase } from "../src/server/repositories/banque";
import { delier, marquerTicketPerdu, lignesDuReleve, poserCategorie, poserMotif } from "../src/server/repositories/pour-mon-comptable";
import { categoriesDuSens } from "../src/lib/categories-comptables";
import { ajouterBilan, dossierEnCours, fichierDuBilan, fichierDuDossier, listerDossiers, rangerDossier, retirerBilan } from "../src/server/repositories/dossiers-comptables";
import { arreterLeDossier, composerLeDossier, type DossierCompose } from "../src/server/dossier-comptable";
import { verificationsDesDossiers } from "../src/server/repositories/verification-comptable";
import { enIso885915 } from "../src/lib/fec-import";
import { jourIso } from "../src/lib/jour";
import { lendemain } from "../src/lib/pour-mon-comptable";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../src/server/repositories/factures";
import { noterPaiement, poserReglementRecu, reglerExigibilite } from "../src/server/repositories/paiements-facture";
import { faireUnAvoir } from "../src/server/repositories/avoirs";
import { lireObjet } from "../src/server/storage";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";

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
    assert.match((r as { raison: string }).raison, /^2 lignes attendent encore un justificatif/);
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
    const f = await fichierDuDossier(ctx, premierId);
    assert.ok(f, "le dossier rangé est introuvable");
    const octets = await lireObjet(f.cle);
    assert.equal(octets.subarray(0, 5).toString("latin1"), "%PDF-");
  });

  // Ses choix du 24 novembre 2026 : le dossier sort en trois fichiers, rangés
  // ensemble au même instant, et chaque pièce porte un numéro.
  await test("l'Excel et le FEC d'import sont rangés avec le PDF, et relus du stockage", async () => {
    const f = await fichierDuDossier(ctx, premierId);
    assert.ok(f?.excelCle && f.fecCle, "le dossier n'a pas ses trois fichiers");
    const excel = await lireObjet(f.excelCle);
    assert.equal(excel.subarray(0, 2).toString("latin1"), "PK", "l'Excel n'est pas un classeur");
    const fec = (await lireObjet(f.fecCle)).toString("latin1").split("\r\n").filter(Boolean);
    assert.match(fec[0]!, /^JournalCode\tJournalLib\tEcritureNum/);
    // Deux tickets perdus, rangés « À classer » : chacun au 471 contre la banque.
    assert.equal(fec.length, 1 + 4, fec.join("\n"));
    assert.deepEqual([...new Set(fec.slice(1).map((l) => l.split("\t")[8]))], ["A 001", "A 002"], "les pièces ne portent pas leur numéro");
    assert.ok(fec.slice(1).some((l) => l.split("\t")[4] === "471"));
    // Ce qu'il a vu dans l'aperçu est exactement ce qui part au comptable.
    assert.ok(apercu, "l'aperçu n'a pas été composé");
    assert.deepEqual(await lireObjet(f.fecCle), Buffer.from(enIso885915(apercu.fec)), "le FEC rangé n'est pas celui de l'aperçu");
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
    assert.equal(await fichierDuDossier(autre, premierId), null);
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
      "La caisse passerait sous zéro le 05/03/2026 : il manque 300,00 € d'espèces reçues. Notez le paiement en espèces, ou rangez autrement le dépôt ou l'achat qui la vide."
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
  });

  // Trouvé le 15 décembre 2026 : un acompte noté sur la facture encore en
  // brouillon prenait l'heure de sa saisie. Saisi avant un arrêt, facture émise
  // après : le dossier arrêté ne lisait pas la facture, le suivant croyait
  // l'acompte déjà rangé. Il manquait aux deux FEC, et le client restait
  // débiteur de tout chez son comptable.
  await test("un acompte noté sur le brouillon entre au dossier où la facture est émise", async () => {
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
    const arret = await arreterLeDossier(acompte, { du: ilYa(3), au: ilYa(2), maintenant: new Date() });
    assert.equal(arret.ok, true, JSON.stringify(arret));
    await emettreFacture(acompte, brouillon.id, new Date());

    const suivant = await composerLeDossier(acompte, { du: null, au: jourIso(new Date()), maintenant: new Date() });
    assert.equal(suivant.ok, true, JSON.stringify(suivant).slice(0, 200));
    const rangees = (suivant as { dossier: DossierCompose }).dossier.fec.split("\r\n").map((r) => r.split("\t"));
    const caisse = rangees.filter((r) => r[0] === "CA");
    assert.ok(caisse.some((r) => r[4]!.startsWith("411") && r[12] === "50,00"), "l'acompte en espèces manque au FEC du dossier où la facture est émise");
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
