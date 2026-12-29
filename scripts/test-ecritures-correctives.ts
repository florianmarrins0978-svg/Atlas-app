import assert from "node:assert/strict";
import {
  REGLE_DU_REGLEMENT_NOTE,
  annulationDuReglement,
  caisseDesAnnulations,
  correctionsDuDossier,
  entreParSaLigne,
  entreeDuReglement,
  ligneDuReglement,
  ligneEnAttente,
  rentreAuDossierEnCours,
  type Correction,
} from "../src/lib/ecritures-correctives";
import { ecrituresDuDossier, ecrituresEquilibrees, libelleDeLAnnulation, type EcritureFec } from "../src/lib/fec-import";
import { fenetreDuDossierEnCours, type Arret } from "../src/lib/pour-mon-comptable";
import { annulationsAuRegistre, annulationsDuDossier, nomDuDossierArrete } from "../src/lib/annulations-au-registre";
import { encaisseDuDossier, type FactureDuDossier, type LigneComptable, type ReglementDuDossier } from "../src/lib/dossier-du-comptable";

// UN RÈGLEMENT RETIRÉ APRÈS L'ARRÊT DU DOSSIER QUI L'A RANGÉ — sa décision du
// 15 décembre 2026, refaite le 21 sur la règle du règlement noté (migration
// 0252). Ce que la suite défend, sans base :
//   · un dossier arrêté a écrit un règlement selon sa règle : tout règlement
//     depuis le 16 décembre, les espèces et ce qu'une ligne de banque apporte
//     avant ; rien d'autre, et rien à annuler pour le reste ;
//   · l'annulation reprend l'argent là où il est : au compte du moyen, ou au
//     471 quand une ligne de banque rangée l'a fait arriver ;
//   · le FEC du dossier suivant : le client redoit, le compte rend, la TVA
//     repasse en attente (aux encaissements seulement), et ce que la caisse
//     n'a plus est un apport ;
//   · un règlement qui entre après sa ligne rangée vide l'attente, ou le
//     compte que la remise arrêtée a vidé ; un chèque d'avant la règle entre
//     par sa ligne, par la banque ;
//   · quand seule sa ligne rangée l'avait écrit, son annulation ne reprend
//     que la remise : le client ne redoit rien ;
//   · le registre du PDF dit les mêmes annulations que le FEC, chacune avec
//     son dossier d'origine, son compte et ce que la facture doit encore.
// Les cas en base (retrait, remise, « oui » refusé) : test-dossiers-comptables-db.ts.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => void | Promise<void>) {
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

const instant = (iso: string, heure = "12:00") => new Date(`${iso}T${heure}:00Z`);
const avantLaRegle: Arret = { du: "2026-11-01", au: "2026-11-30", arreteLe: instant("2026-12-02") };
const sousLaRegle: Arret = { du: "2026-11-01", au: "2026-11-30", arreteLe: instant("2026-12-18") };
const COMPTES = { clients: "411", acomptesRecus: "4191", fournisseurs: "401", banque: "512", caisse: "530", chequesAEncaisser: "5112", cartesAEncaisser: "5115", aClasser: "471", apport: "108", ventes: "706", tvaCollectee: "44571", tvaEnAttente: "44574", tvaDeductible: "44566", tvaAutoliquidee: "4452" };

const correction = (c: Partial<Correction> = {}): Correction => ({
  reglementId: "r1",
  jour: "2026-12-19",
  saisieLe: instant("2026-12-19"),
  facture: "F-2026-040",
  client: "Mme Rendu",
  moyen: "especes",
  numero: null,
  compte: "caisse",
  montant: 5000,
  tva: 833,
  categorie: null,
  acompteHt: null,
  surSonDevis: false,
  jourDOrigine: "2026-11-20",
  saisieDOrigine: instant("2026-11-20"),
  virementId: null,
  reprise: null,
  ...c,
});

const fec = (e: { corrections?: (Correction & { apport: number })[]; reglements?: ReglementDuDossier[]; lignes?: LigneComptable[]; exigibilite?: "encaissements" | "debits"; franchise?: boolean }): EcritureFec[] =>
  ecrituresDuDossier({
    du: "2026-12-01",
    au: "2026-12-31",
    exigibilite: e.exigibilite ?? "encaissements",
    franchise: e.franchise ?? false,
    comptes: COMPTES,
    ventes: [],
    lignes: e.lignes ?? [],
    reglements: e.reglements ?? [],
    corrections: e.corrections ?? [],
    rectifications: [],
    facturesDAcompte: new Map(),
  });
const solde = (e: readonly EcritureFec[], compte: string) => e.filter((x) => x.compte === compte).reduce((s, x) => s + x.debit - x.credit, 0);

async function main() {
  await test("la règle du règlement noté commence au commit qui l'a posée sur main", () => {
    assert.equal(REGLE_DU_REGLEMENT_NOTE.toISOString(), "2026-12-16T06:42:04.000Z");
  });

  const sansLigne = { arret: null, enAttente: false } as const;
  const rangeeSous = { arret: sousLaRegle, enAttente: false } as const;
  const rangeeAvant = { arret: avantLaRegle, enAttente: false } as const;
  const enAttente = { arret: sousLaRegle, enAttente: true } as const;

  await test("sous la règle, un dossier arrêté a écrit tout règlement rangé chez lui, et l'annulation le reprend au compte de son moyen", () => {
    const attendu = { especes: "caisse", cheque: "chequesAEncaisser", carte: "cartesAEncaisser", virement: "banque", avance_immediate: "banque", autre: "aClasser" } as const;
    for (const [moyen, compte] of Object.entries(attendu)) {
      assert.deepEqual(annulationDuReglement(sousLaRegle, moyen as keyof typeof attendu, sansLigne), { compte, reprise: null }, `${moyen} rangé sous la règle`);
    }
    assert.deepEqual(annulationDuReglement(sousLaRegle, null, sansLigne), { compte: "aClasser", reprise: null });
    assert.equal(annulationDuReglement(null, "cheque", sansLigne), null, "rangé nulle part, rien d'écrit, rien à annuler");
  });

  await test("avant la règle, seuls les espèces et ce qu'une ligne de banque rangée apporte avaient été écrits", () => {
    assert.deepEqual(annulationDuReglement(avantLaRegle, "especes", sansLigne), { compte: "caisse", reprise: null });
    assert.equal(annulationDuReglement(avantLaRegle, "cheque", sansLigne), null, "un chèque noté à la main s'annulerait sans avoir été écrit");
    assert.equal(annulationDuReglement(avantLaRegle, "virement", sansLigne), null);
    assert.deepEqual(annulationDuReglement(avantLaRegle, "cheque", rangeeAvant), { compte: "aClasser", reprise: null }, "la ligne rangée l'avait écrit");
  });

  await test("apporté par une ligne rangée, l'argent du règlement annulé est à la banque : il attend au 471 ce qu'il paie", () => {
    assert.deepEqual(annulationDuReglement(sousLaRegle, "cheque", rangeeSous), { compte: "aClasser", reprise: null }, "un chèque remis par une ligne arrêtée est à la banque, pas au 5112");
    assert.deepEqual(annulationDuReglement(sousLaRegle, "virement", rangeeSous), { compte: "aClasser", reprise: null });
  });

  // Un acompte coché sur son chantier le 2 décembre, quand la banque l'avait
  // reçu le 28 novembre : relié à sa ligne, il entre en décembre, sa ligne en
  // novembre. Novembre arrêté, la ligne y a écrit sa remise, pas le règlement.
  await test("un règlement que seule sa ligne rangée a écrit : son annulation reprend la remise, le client ne redoit rien", () => {
    assert.deepEqual(annulationDuReglement(null, "cheque", rangeeSous), { compte: "aClasser", reprise: "chequesAEncaisser" }, "la ligne arrêtée a vidé un 5112 que rien ne remplit plus");
    assert.deepEqual(annulationDuReglement(null, "virement", rangeeSous), { compte: "aClasser", reprise: "banque" }, "l'argent arrivé à la banque n'est plus écrit nulle part");
    assert.deepEqual(annulationDuReglement(null, "cheque", rangeeAvant), { compte: "aClasser", reprise: null }, "l'ancienne règle écrivait l'encaissement par la ligne : le client redoit");
    assert.equal(annulationDuReglement(null, "cheque", enAttente), null, "le règlement qui vidait l'attente n'est écrit nulle part : l'attente reste");
  });

  await test("un règlement du dossier en cours entre par le compte de son moyen, par le 471 s'il vide l'attente de sa ligne", () => {
    assert.equal(entreeDuReglement("cheque", sansLigne), "chequesAEncaisser");
    assert.equal(entreeDuReglement("cheque", rangeeSous), "chequesAEncaisser", "sa ligne arrêtée l'a remis depuis le 5112 : il doit y entrer");
    assert.equal(entreeDuReglement("virement", rangeeSous), "banque");
    assert.equal(entreeDuReglement("cheque", enAttente), "aClasser");
    assert.equal(entreeDuReglement("cheque", { arret: avantLaRegle, enAttente: true }), "aClasser");
    assert.equal(entreeDuReglement("cheque", rangeeAvant), null, "l'ancienne règle l'a écrit par sa ligne : il entrerait deux fois");
  });

  await test("un chèque rangé avant la règle entre par sa ligne ; les espèces, rangées sous elle, ou nulle part, non", () => {
    assert.equal(entreParSaLigne(avantLaRegle, "cheque"), true);
    assert.equal(entreParSaLigne(avantLaRegle, "especes"), false);
    assert.equal(entreParSaLigne(sousLaRegle, "cheque"), false);
    assert.equal(entreParSaLigne(null, "cheque"), false);
  });

  await test("une annulation va au dossier de sa saisie, même datée d'un jour déjà arrêté", () => {
    const decembre = fenetreDuDossierEnCours(instant("2026-12-21"), [{ du: "2026-12-01", au: "2026-12-10", arreteLe: instant("2026-12-11") }]);
    const toutes = [
      correction({ reglementId: "avant", jour: "2026-12-05", saisieLe: instant("2026-12-05") }),
      correction({ reglementId: "apres", jour: "2026-12-12", saisieLe: instant("2026-12-12") }),
      correction({ reglementId: "tardive", jour: "2026-12-10", saisieLe: instant("2026-12-15") }),
    ];
    assert.deepEqual(correctionsDuDossier(toutes, decembre).map((c) => c.reglementId), ["apres", "tardive"]);
  });

  await test("la caisse d'avant reprend les espèces annulées à leur origine, et leur annulation à sa saisie", () => {
    const decembre = fenetreDuDossierEnCours(instant("2026-12-21"), [{ du: "2026-11-01", au: "2026-12-10", arreteLe: instant("2026-12-11") }]);
    const toutes = [
      correction({ reglementId: "passee", jour: "2026-12-05", saisieLe: instant("2026-12-05"), jourDOrigine: "2026-11-20", saisieDOrigine: instant("2026-11-20") }),
      correction({ reglementId: "en-cours", jour: "2026-12-15", saisieLe: instant("2026-12-15"), jourDOrigine: "2026-11-22", saisieDOrigine: instant("2026-11-22") }),
      correction({ reglementId: "cheque", compte: "chequesAEncaisser", moyen: "cheque" }),
    ];
    const { recues, reprises } = caisseDesAnnulations(toutes, decembre);
    assert.deepEqual(recues.map((r) => r.jour), ["2026-11-20", "2026-11-22"], "la caisse d'avant perd des espèces qu'un dossier arrêté avait reçues");
    assert.deepEqual(reprises.map((r) => r.jour), ["2026-12-05"], "une annulation de ce dossier sort deux fois de la caisse");
  });

  await test("un « oui » sur une ligne figée ne passe que si son argent attend au 471", () => {
    const toutes = [correction({ compte: "aClasser", moyen: "virement", virementId: "v1" }), correction({ compte: "banque", moyen: "virement", virementId: "v2" })];
    assert.equal(ligneEnAttente(toutes, "v1"), true);
    assert.equal(ligneEnAttente(toutes, "v2"), false, "un virement noté à la main n'a rien mis en attente");
    assert.equal(ligneEnAttente(toutes, "v3"), false);
  });

  await test("une ligne rangée attend au 471 pour un règlement annulé avant lui, ou relié après son arrêt", () => {
    const sous = (relieeLe: Date | null) => ({ arret: sousLaRegle, virementId: "v1", relieeLe });
    assert.deepEqual(ligneDuReglement(null, []), sansLigne);
    assert.deepEqual(ligneDuReglement({ arret: null, virementId: "v1", relieeLe: instant("2026-12-20") }, []), sansLigne, "une ligne rangée nulle part n'attend rien");
    assert.deepEqual(ligneDuReglement(sous(instant("2026-12-10")), []), rangeeSous, "relié avant l'arrêt, l'arrêté a écrit sa remise");
    assert.deepEqual(ligneDuReglement(sous(null), []), rangeeSous, "relié sans date gardée, il l'a été avant");
    assert.deepEqual(ligneDuReglement(sous(instant("2026-12-20")), []), enAttente, "relié après l'arrêt, le compte du moyen le compterait deux fois");
    assert.deepEqual(ligneDuReglement(sous(instant("2026-12-10")), [correction({ compte: "aClasser", virementId: "v1" })]), enAttente);
    assert.equal(entreeDuReglement("virement", ligneDuReglement(sous(instant("2026-12-20")), [])), "aClasser");
  });

  await test("remis, un règlement rangé ne rentre au dossier en cours que si l'arrêté ne le porte plus", () => {
    const saisiLe = instant("2026-11-15");
    const retrait = (retireLe: Date) => ({ reglementId: "r1", retireLe, saisiLe });
    assert.equal(rentreAuDossierEnCours(null, retrait(instant("2026-12-20")), []), false, "rangé nulle part, il garde sa saisie");
    assert.equal(rentreAuDossierEnCours(sousLaRegle, retrait(instant("2026-12-10")), []), true, "retiré avant l'arrêt, l'arrêté l'a manqué");
    assert.equal(rentreAuDossierEnCours(sousLaRegle, retrait(instant("2026-12-20")), []), false, "retiré après sans annulation, l'arrêté le porte encore");
    assert.equal(rentreAuDossierEnCours(sousLaRegle, retrait(instant("2026-12-20")), [correction({ reglementId: "r1", saisieDOrigine: saisiLe })]), true);
    assert.equal(
      rentreAuDossierEnCours(sousLaRegle, retrait(instant("2026-12-20")), [correction({ reglementId: "r1", saisieDOrigine: instant("2026-10-01") })]),
      false,
      "l'annulation d'un autre rangement le fait rentrer"
    );
  });

  await test("le libellé dit ce qu'elle annule, et de quand", () => {
    assert.equal(libelleDeLAnnulation(correction()), "Annulation du règlement en espèces du 20/11/2026, Mme Rendu");
    assert.equal(libelleDeLAnnulation(correction({ moyen: "cheque", numero: "1234567" })), "Annulation du règlement par chèque n° 1234567 du 20/11/2026, Mme Rendu");
  });

  await test("des espèces annulées : le client redoit, la caisse rend, la TVA repasse en attente, au journal de caisse", () => {
    const e = fec({ corrections: [{ ...correction(), apport: 0 }] });
    assert.deepEqual(ecrituresEquilibrees(e).desequilibrees, []);
    assert.deepEqual([...new Set(e.map((x) => x.journal))], ["CA"]);
    assert.equal(solde(e, "411"), 5000);
    assert.equal(solde(e, "530"), -5000);
    assert.equal(solde(e, "44571"), 833);
    assert.equal(solde(e, "44574"), -833);
    assert.ok(e.every((x) => x.date === "2026-12-19" && x.lettre === ""), "datée du retrait, et jamais lettrée");
  });

  await test("ce que la caisse n'a plus pour les rendre est un apport, en opérations diverses", () => {
    const e = fec({ corrections: [{ ...correction({ montant: 10000 }), apport: 6000 }] });
    assert.deepEqual(ecrituresEquilibrees(e).desequilibrees, []);
    assert.equal(solde(e, "411"), 10000);
    assert.equal(solde(e, "530"), -4000);
    assert.equal(solde(e, "108"), -6000);
    assert.deepEqual(e.filter((x) => x.compte === "108").map((x) => x.journal), ["OD"]);
  });

  await test("aux débits ou en franchise, l'annulation ne touche pas la TVA", () => {
    for (const e of [fec({ exigibilite: "debits", corrections: [{ ...correction(), apport: 0 }] }), fec({ franchise: true, corrections: [{ ...correction(), apport: 0 }] })]) {
      assert.equal(e.filter((x) => x.compte.startsWith("445")).length, 0);
    }
  });

  await test("un virement d'une ligne arrêtée attend au 471, et le règlement qui entre ensuite l'en sort", () => {
    const facture = { numero: "F-2026-041", client: "M. Juste", tvaDue: 833, dAbordLePlusHaut: false, categorie: null, paiement: { moyen: "virement" as const, montant: 5000, cle: "aClasser" as const } };
    const e = fec({
      corrections: [{ ...correction({ moyen: "virement", compte: "aClasser", client: "Mme Erreur", virementId: "v1" }), apport: 0 }],
      reglements: [{ id: "r2", jour: "2026-12-20", montant: 5000, moyen: "virement", numero: null, cle: "aClasser", facture, acompte: null }],
    });
    assert.deepEqual(ecrituresEquilibrees(e).desequilibrees, []);
    assert.ok(e.every((x) => x.journal === "OD"), "le compte d'attente passe en opérations diverses");
    assert.equal(solde(e, "471"), 0);
    assert.equal(solde(e, "512"), 0, "la banque reçoit deux fois un argent que l'arrêté a déjà compté");
    assert.equal(solde(e.filter((x) => x.auxLib === "Mme Erreur"), "411"), 5000);
    assert.equal(solde(e.filter((x) => x.auxLib === "M. Juste"), "411"), -5000);
  });

  await test("la remise d'une ligne arrêtée reprise : le 5112 la reprend, le 471 l'attend, ni client ni TVA", () => {
    const e = fec({ corrections: [{ ...correction({ moyen: "cheque", numero: "7", compte: "aClasser", reprise: "chequesAEncaisser", tva: 0, virementId: "v1" }), apport: 0 }] });
    assert.deepEqual(ecrituresEquilibrees(e).desequilibrees, []);
    assert.equal(solde(e, "5112"), 5000);
    assert.equal(solde(e, "471"), -5000);
    assert.equal(solde(e, "411"), 0, "le client redoit un règlement qu'aucun dossier ne lui a compté");
    assert.equal(e.filter((x) => x.compte.startsWith("445")).length, 0);
    assert.deepEqual([...new Set(e.map((x) => x.journal))], ["BQ"]);
  });

  await test("un règlement « autre » que sa ligne arrêtée a mis au 471 : rien ne bouge, l'attente est déjà là", () => {
    const e = fec({ corrections: [{ ...correction({ moyen: null, compte: "aClasser", reprise: "aClasser", tva: 0, virementId: "v1" }), apport: 0 }] });
    assert.deepEqual(e, []);
  });

  await test("une ligne qui apporte un chèque d'avant la règle l'écrit par la banque, sans rien remettre du 5112", () => {
    const facture = { numero: "F-2026-030", client: "Mme Chèque", tvaDue: 2000, dAbordLePlusHaut: false, categorie: null, paiement: { moyen: "cheque" as const, montant: 12000, cle: "banque" as const } };
    const ligne: LigneComptable = {
      ref: "F-2026-030", jour: "2026-12-18", libelle: "REMISE CHEQUE", sens: "entree", ttc: 12000, ht: 12000, tva: 0, tvaNonLue: false,
      cle: "clients", compte: "411", compteTva: null, tiers: "Mme Chèque", pieceDate: null, achat: false, facture, justificatif: "facture-emise", pieceEnMots: "Facture F-2026-030",
    };
    const e = fec({ lignes: [ligne], reglements: [{ id: "r3", jour: "2026-12-18", montant: 12000, moyen: "cheque", numero: "7", cle: "banque", facture, acompte: null }] });
    assert.deepEqual(ecrituresEquilibrees(e).desequilibrees, []);
    assert.equal(solde(e, "5112"), 0, "la ligne remet du 5112 un chèque que l'ancienne règle n'y avait jamais mis");
    assert.deepEqual(e.filter((x) => x.compte === "512" && x.credit > 0), [], "la ligne ne remet pas de la banque à la banque ce qui y est déjà");
    assert.equal(solde(e, "512"), 12000);
    assert.equal(solde(e, "411"), -12000);
    assert.equal(solde(e, "44571"), -2000, "sa TVA ne devient jamais due");
  });

  // Sa réponse du 22 décembre 2026 : « 1 ok », « Encaissé » baisse des annulations.
  await test("l'encaissé du dossier est ce que le FEC porte au client, annulations comprises", () => {
    const reglements: ReglementDuDossier[] = [{ id: "r2", jour: "2026-12-10", montant: 12000, moyen: "virement", numero: null, cle: "banque", facture: { numero: "F-2026-041", client: "M. Juste", tvaDue: 2000, dAbordLePlusHaut: false, categorie: null, paiement: { moyen: "virement", montant: 12000, cle: "banque" } }, acompte: null }];
    const corrections = [
      { ...correction(), apport: 3000 },
      { ...correction({ reglementId: "r3", moyen: "cheque", compte: "aClasser", reprise: "chequesAEncaisser", tva: 0, montant: 7000 }), apport: 0 },
    ];
    assert.equal(encaisseDuDossier(reglements, [], corrections), 7000, "une remise reprise, que le client ne redoit pas, a baissé l'encaissé");
    assert.equal(-solde(fec({ reglements, corrections }), "411"), 7000);
  });

  // Son choix C du 22 décembre 2026 : ce que le registre du PDF en montre.
  const facture = (f: Partial<FactureDuDossier> = {}): FactureDuDossier => ({ numero: "F-2026-040", date: "2026-11-10", client: "Mme Rendu", chantier: null, parTaux: [], ht: 150000, tva: 30000, ttc: 180000, methode: "proportion", emiseLe: instant("2026-11-10"), categorie: null, avoirs: [], paiements: [], ...f });
  const auRegistre = (c: Partial<Correction> & { apport?: number }, autour: { f?: FactureDuDossier; noms?: [string, string][]; arrets?: Arret[] } = {}) =>
    annulationsAuRegistre({
      annulations: [{ ...correction(c), apport: c.apport ?? 0 }],
      factures: [autour.f ?? facture()],
      fenetre: { du: "2026-12-01", au: "2026-12-31", debut: "2026-11-01", apres: sousLaRegle.arreteLe, jusqua: instant("2026-12-31") },
      arrets: autour.arrets ?? [sousLaRegle],
      noms: new Map(autour.noms ?? [["r1", "Acompte"]]),
      compte: (cle) => COMPTES[cle],
    });

  await test("au registre : le nom du règlement, son dossier d'origine, son compte, et ce que le client redoit", () => {
    assert.deepEqual(auRegistre({ moyen: "cheque", compte: "chequesAEncaisser", montant: 60000 }), [
      { facture: "F-2026-040", jour: "2026-12-19", client: "Mme Rendu", quoi: "Acompte par chèque, dossier de novembre", compte: "5112", montant: 60000, reste: 180000 },
    ]);
    const payee = facture({ paiements: [{ id: "r2", date: "2026-12-20", saisiLe: instant("2026-12-20"), montant: 100000, moyen: "virement", numero: null, figees: null, methodeFigee: null }] });
    assert.equal(auRegistre({}, { f: payee })[0]!.reste, 80000, "le reste dû ignore ce que le client a payé depuis");
  });

  await test("au registre : ce que la caisse n'avait plus se dit à l'apport, en tout ou en partie", () => {
    const partie = auRegistre({ apport: 3000 })[0]!;
    assert.equal(partie.compte, "530");
    assert.match(partie.quoi, /^Acompte en espèces, dossier de novembre, dont 30,00\s€ au 108$/);
    const tout = auRegistre({ apport: 5000 })[0]!;
    assert.deepEqual([tout.compte, tout.quoi], ["108", "Acompte en espèces, dossier de novembre"]);
  });

  await test("au registre : une remise reprise dit son compte, et ce que le FEC n'écrit pas ne s'y lit pas", () => {
    const reprise = auRegistre({ moyen: "cheque", numero: "7", compte: "aClasser", reprise: "chequesAEncaisser" }, { arrets: [] })[0]!;
    assert.deepEqual([reprise.compte, reprise.quoi], ["471", "Acompte par chèque n° 7, du 20/11/2026, repris au 5112"]);
    assert.deepEqual(auRegistre({ moyen: null, compte: "aClasser", reprise: "aClasser" }), []);
  });

  // Trouvé en fusionnant ce lot avec celui des acomptes (22 décembre 2026) : un
  // acompte qu'aucune facture n'avait repris s'annule sous son devis (0255).
  // Le registre cherchait sa facture, et le PDF et les écrans de la comptable
  // tombaient sur « La facture … manque au dossier ».
  await test("un acompte annulé sous son devis se lit sans reste dû ni facture à ouvrir, au PDF comme chez la comptable", () => {
    const surLeDevis = { facture: "D-2026-018", surSonDevis: true, acompteHt: 50000, moyen: "cheque" as const, compte: "chequesAEncaisser" as const, montant: 60000, tva: 10000 };
    assert.deepEqual(auRegistre(surLeDevis), [
      { facture: "D-2026-018", jour: "2026-12-19", client: "Mme Rendu", quoi: "Acompte par chèque, dossier de novembre", compte: "5112", montant: 60000, reste: null },
    ]);
    const fenetre = { du: "2026-12-01", au: "2026-12-31", debut: "2026-11-01", apres: sousLaRegle.arreteLe, jusqua: instant("2026-12-31") };
    const lue = annulationsDuDossier({ annulations: [correction(surLeDevis)], toutes: [correction(surLeDevis)], factures: [facture()], fenetre, arrets: [sousLaRegle], noms: new Map([["r1", "Acompte"]]) });
    assert.equal(lue[0]!.reste, null);
    // Un devis et une facture peuvent porter le même numéro (chacun sa suite, son format) : la base dit lequel.
    assert.equal(auRegistre(surLeDevis, { f: facture({ numero: "D-2026-018" }) })[0]!.reste, null, "le devis a pris le reste d'une facture de même numéro");
    assert.throws(() => auRegistre({ facture: "F-2026-099" }), /F-2026-099 manque au dossier/, "un règlement sans sa facture reste une incohérence");
    // Retiré depuis l'arrêt, il ne revient pas sur la facture qui porterait le numéro de son devis.
    const homonyme = facture({ numero: "D-2026-018" });
    const retireDepuis = correction({ ...surLeDevis, reglementId: "a9", jour: "2027-01-08", saisieLe: instant("2027-01-08") });
    const relue = annulationsDuDossier({ annulations: [correction({ moyen: "cheque", compte: "chequesAEncaisser", montant: 60000, facture: "D-2026-018" })], toutes: [retireDepuis], factures: [homonyme], fenetre, arrets: [sousLaRegle], noms: new Map([["r1", "Acompte"]]) });
    assert.equal(relue[0]!.reste, 180000, "l'acompte du devis a payé la facture de même numéro");
    // Noté sur le chantier, il n'a laissé aucun nom : sous son devis, c'est un acompte.
    assert.match(auRegistre(surLeDevis, { noms: [] })[0]!.quoi, /^Acompte par chèque/);
    assert.match(auRegistre({}, { noms: [] })[0]!.quoi, /^Règlement en espèces/);
  });

  // Les écrans de la comptable relisent un dossier arrêté : ils doivent dire le reste dû de SON PDF.
  await test("relu après son arrêt, un dossier dit le même reste dû, même si un autre règlement en est retiré depuis", () => {
    const annulee = correction({ moyen: "cheque", compte: "chequesAEncaisser", montant: 60000 });
    const fenetre = { du: "2026-12-01", au: "2026-12-31", debut: "2026-11-01", apres: sousLaRegle.arreteLe, jusqua: instant("2026-12-31") };
    const noms = new Map([["r1", "Acompte"]]);
    const lu = (toutes: Correction[], f: FactureDuDossier) => annulationsDuDossier({ annulations: [annulee], toutes, factures: [f], fenetre, arrets: [sousLaRegle], noms });
    const deux = { id: "r2", date: "2026-12-20", saisiLe: instant("2026-12-20"), montant: 100000, moyen: "virement" as const, numero: null, figees: null, methodeFigee: null };
    assert.deepEqual(lu([annulee], facture({ paiements: [deux] })), [
      { cle: `r1-${annulee.saisieLe.getTime()}`, facture: "F-2026-040", jour: "2026-12-19", client: "Mme Rendu", nom: "Acompte par chèque", origine: "dossier de novembre", montant: 60000, reste: 80000 },
    ]);
    const retireEnJanvier = correction({ reglementId: "r2", jour: "2027-01-08", saisieLe: instant("2027-01-08"), jourDOrigine: "2026-12-20", saisieDOrigine: instant("2026-12-20"), montant: 100000 });
    assert.equal(lu([annulee, retireEnJanvier], facture())[0]!.reste, 80000, "le retrait de janvier change ce que dit le dossier de décembre");
  });

  await test("un dossier arrêté se nomme par son mois quand il le couvre, par ses jours sinon, avec l'année quand elle change", () => {
    const nom = (du: string, au: string, retrait = "2026-12-19") => nomDuDossierArrete({ du, au }, retrait);
    assert.equal(nom("2026-10-01", "2026-10-31"), "dossier d'octobre");
    assert.equal(nom("2026-12-01", "2026-12-31", "2027-01-08"), "dossier de décembre 2026");
    assert.equal(nom("2026-11-01", "2026-11-15"), "dossier du 1ᵉʳ au 15 novembre");
    assert.equal(nom("2026-12-18", "2026-12-18"), "dossier du 18 décembre 2026");
    assert.equal(nom("2025-12-15", "2026-01-31"), "dossier du 15 décembre 2025 au 31 janvier 2026");
  });

  console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
  if (failed > 0) process.exit(1);
}

main();
