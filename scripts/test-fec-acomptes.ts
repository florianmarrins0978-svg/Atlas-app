import assert from "node:assert/strict";
import { ecrituresDuDossier, ecrituresEquilibrees, libelleDeLAnnulation, libelleDuReglement, type EcritureFec } from "../src/lib/fec-import";
import { reglementsEtAcomptesDuDossier, registreDesVentes, type FactureDuDossier, type RangDuRegistre, type ReglementDuDossier } from "../src/lib/dossier-du-comptable";
import type { Correction } from "../src/lib/ecritures-correctives";
import type { FenetreDuDossier } from "../src/lib/pour-mon-comptable";
import { entreesDuReleve } from "../src/lib/exigibilite-tva";

// L'ACOMPTE REÇU AVANT SA FACTURE, DANS LE FEC — son choix « 1 » du 22 décembre
// 2026, et la question 12 à son comptable : à l'acompte, la trésorerie au
// débit, le 4191 au crédit de sa base, le 44571 au crédit de sa TVA ; à la
// facture, la base quitte le 4191 pour le 411, et sa TVA n'est pas déclarée
// deux fois. Exemples « Atelier Démo », aucun vrai client.

let passed = 0;
let failed = 0;
function test(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

const COMPTES = { clients: "411", acomptesRecus: "4191", fournisseurs: "401", banque: "512", caisse: "530", chequesAEncaisser: "5112", cartesAEncaisser: "5115", aClasser: "471", apport: "108", ventes: "706", tvaCollectee: "44571", tvaEnAttente: "44574", tvaDeductible: "44566", tvaAutoliquidee: "4452" };
const fec = (e: {
  ventes?: RangDuRegistre[];
  reglements?: ReglementDuDossier[];
  corrections?: (Correction & { apport: number })[];
  exigibilite?: "encaissements" | "debits";
  franchise?: boolean;
  facturesDAcompte?: Map<string, { numero: string; date: string }>;
}): EcritureFec[] =>
  ecrituresDuDossier({
    du: "2026-10-01",
    au: "2026-12-31",
    exigibilite: e.exigibilite ?? "encaissements",
    franchise: e.franchise ?? false,
    comptes: COMPTES,
    ventes: e.ventes ?? [],
    lignes: [],
    reglements: e.reglements ?? [],
    corrections: e.corrections ?? [],
    rectifications: [],
    facturesDAcompte: e.facturesDAcompte ?? new Map(),
  });
const solde = (e: readonly EcritureFec[], compte: string) => e.filter((x) => x.compte === compte).reduce((s, x) => s + x.debit - x.credit, 0);

// Le devis D-2026-018 de « SARL Bâtir Ouest » : 30 000 € HT à 20 %. Un chèque
// de 10 800 € reçu le 14 octobre (9 000 € HT, 1 800 € de TVA), puis la facture
// du 2 décembre, 36 000 € TTC, et son solde de 25 200 € par virement.
const FENETRE: FenetreDuDossier = { du: "2026-10-01", au: "2026-12-31", debut: null, apres: null, jusqua: null };
const facture: FactureDuDossier = {
  numero: "F-2026-044",
  date: "2026-12-02",
  methode: "proportion", emiseLe: null,
  client: "SARL Bâtir Ouest",
  chantier: "Extension de l'atelier",
  parTaux: [{ taux: "20.00", ht: 3000000, tva: 600000 }],
  ht: 3000000,
  tva: 600000,
  ttc: 3600000,
  categorie: null,
  avoirs: [],
  paiements: [
    { id: "a1", date: "2026-10-14", saisiLe: null, montant: 1080000, moyen: "cheque", numero: "1234567", figees: [{ taux: "20.00", ht: "9000.00", tva: "1800.00" }], methodeFigee: "proportion" },
    { id: "s1", date: "2026-12-10", saisiLe: null, montant: 2520000, moyen: "virement", numero: null, figees: null, methodeFigee: null },
  ],
};

test("l'acompte entre au 4191 pour sa base, sa TVA due au 44571 le jour reçu", () => {
  const reglements = reglementsEtAcomptesDuDossier([facture], [], FENETRE);
  const e = fec({ reglements: reglements.filter((r) => r.id === "a1") });
  assert.equal(solde(e, "5112"), 1080000);
  assert.equal(solde(e, "4191"), -900000);
  assert.equal(solde(e, "44571"), -180000);
  assert.equal(solde(e, "411"), 0);
});

test("la facture reprend l'acompte du 4191 au 411, et sa TVA n'est déclarée qu'une fois", () => {
  const { periode } = registreDesVentes([facture], FENETRE);
  const reglements = reglementsEtAcomptesDuDossier([facture], [], FENETRE);
  const e = fec({ ventes: periode, reglements });
  assert.deepEqual(ecrituresEquilibrees(e).desequilibrees, []);
  assert.equal(solde(e, "4191"), 0, "le 4191 revient à zéro");
  assert.equal(solde(e, "411"), 0, "le client ne doit plus rien");
  assert.equal(solde(e, "44574"), 0, "plus rien n'attend");
  assert.equal(solde(e, "44571"), -600000, "6 000 € de TVA due, une seule fois");
  // La vente et ce qui la solde au 411 sont lettrés ensemble.
  const lettres = new Set(e.filter((x) => x.compte === "411").map((x) => x.lettre));
  assert.equal(lettres.size, 1);
  assert.notEqual([...lettres][0], "");
});

test("aux débits, la même chose : la TVA due une seule fois", () => {
  const { periode } = registreDesVentes([facture], FENETRE);
  const e = fec({ ventes: periode, reglements: reglementsEtAcomptesDuDossier([facture], [], FENETRE), exigibilite: "debits" });
  assert.deepEqual(ecrituresEquilibrees(e).desequilibrees, []);
  assert.equal(solde(e, "44571"), -600000);
  assert.equal(solde(e, "4191"), 0);
});

test("un acompte que la facture n'a pas encore repris se lit sous le numéro de son devis", () => {
  const avant = { id: "a2", date: "2026-11-05", saisiLe: new Date("2026-11-05T10:00:00Z"), montant: 600000, moyen: "virement" as const, numero: null, devis: "D-2026-018", client: "SARL Bâtir Ouest", figees: [{ taux: "20.00", ht: "5000.00", tva: "1000.00" }], tvaDeLAcompte: {} };
  const r = reglementsEtAcomptesDuDossier([], [avant], FENETRE);
  assert.equal(r.length, 1);
  assert.equal(r[0].facture.numero, "D-2026-018");
  assert.deepEqual(r[0].acompte, { ht: 500000, tva: 100000 });
  const e = fec({ reglements: r });
  assert.equal(libelleDuReglement(r[0]), "Acompte par virement, SARL Bâtir Ouest");
  assert.equal(solde(e, "512"), 600000);
  assert.equal(solde(e, "4191"), -500000);
  assert.equal(solde(e, "44571"), -100000);
});

test("sa facture d'acompte faite, l'écriture de l'acompte porte son numéro et son jour ; sans elle, le devis", () => {
  const avant = { id: "a3", date: "2026-11-05", saisiLe: new Date("2026-11-05T10:00:00Z"), montant: 600000, moyen: "virement" as const, numero: null, devis: "D-2026-018", client: "SARL Bâtir Ouest", figees: [{ taux: "20.00", ht: "5000.00", tva: "1000.00" }], tvaDeLAcompte: {} };
  const reglements = reglementsEtAcomptesDuDossier([], [avant], FENETRE);
  const piecesDu4191 = (e: EcritureFec[]) => e.filter((x) => x.compte === "4191").map((x) => [x.date, x.piece, x.pieceDate]);
  const avec = fec({ reglements, facturesDAcompte: new Map([["a3", { numero: "F-2026-031", date: "2026-11-07" }]]) });
  assert.deepEqual(piecesDu4191(avec), [["2026-11-05", "F-2026-031", "2026-11-07"]], "l'écriture reste au jour reçu, sa pièce est la facture d'acompte");
  assert.deepEqual(new Set(avec.map((x) => x.piece)), new Set(["F-2026-031"]), "toute l'écriture porte la même pièce");
  assert.deepEqual(piecesDu4191(fec({ reglements })), [["2026-11-05", "D-2026-018", "2026-11-05"]]);
});

test("annulé après l'arrêt de son dossier, l'acompte non repris sort du 4191 avec sa TVA", () => {
  const annulation: Correction & { apport: number } = {
    reglementId: "a2",
    jour: "2026-12-05",
    saisieLe: new Date("2026-12-05T10:00:00Z"),
    facture: "D-2026-018",
    client: "SARL Bâtir Ouest",
    moyen: "cheque",
    numero: "7654321",
    compte: "chequesAEncaisser",
    reprise: null,
    montant: 600000,
    tva: 100000,
    categorie: null,
    acompteHt: 500000,
    surSonDevis: true,
    jourDOrigine: "2026-11-05",
    saisieDOrigine: new Date("2026-11-05T10:00:00Z"),
    virementId: null,
    apport: 0,
  };
  assert.equal(libelleDeLAnnulation(annulation), "Annulation de l'acompte par chèque n° 7654321 du 05/11/2026, SARL Bâtir Ouest");
  // Une remise reprise n'a pas de base au 4191, mais reste l'acompte de son devis.
  const repriseSansBase: Correction = { ...annulation, acompteHt: null };
  assert.match(libelleDeLAnnulation(repriseSansBase), /^Annulation de l'acompte/);
  const e = fec({ corrections: [annulation] });
  assert.deepEqual(ecrituresEquilibrees(e).desequilibrees, []);
  assert.equal(solde(e, "4191"), 500000);
  assert.equal(solde(e, "44571"), 100000);
  assert.equal(solde(e, "5112"), -600000);
  assert.equal(solde(e, "411"), 0);
});

// Trouvé par la revue du 22 décembre 2026 : soldée par ses seuls acomptes, la
// facture déclare à l'écran TVA, le jour de son émission, l'écart entre le
// devis et elle ; le FEC le laissait au 44574, et la comptable recevait une
// autre TVA que celle que le patron déclare.
test("soldée par ses seuls acomptes, la facture rend due l'écart avec le devis, comme à l'écran TVA", () => {
  // Le devis disait 20 %, la facture dit 10 % : le même argent, une autre TVA.
  const aDix: FactureDuDossier = {
    ...facture,
    numero: "F-2026-045",
    parTaux: [{ taux: "10.00", ht: 109091, tva: 10909 }],
    ht: 109091,
    tva: 10909,
    ttc: 120000,
    paiements: [{ id: "a2", date: "2026-10-14", saisiLe: null, montant: 120000, moyen: "cheque", numero: "1234568", figees: [{ taux: "20.00", ht: "1000.00", tva: "200.00" }], methodeFigee: "proportion" }],
  };
  const { periode } = registreDesVentes([aDix], FENETRE);
  const e = fec({ ventes: periode, reglements: reglementsEtAcomptesDuDossier([aDix], [], FENETRE) });
  assert.ok(ecrituresEquilibrees(e).ok);
  const ecran = entreesDuReleve(
    { dateEmission: aDix.date, totalHt: "1090.91", totalTva: "109.09", totalTtc: "1200.00", avoirs: [] },
    [{ date: "2026-10-14", montant: "1200.00", figees: aDix.paiements[0]!.figees }],
    "encaissements",
    { methode: "proportion", categories: [{ taux: "10.00", ht: "1090.91", tva: "109.09" }] }
  ).reduce((s, x) => s + Math.round(Number(x.tva) * 100), 0);
  assert.equal(ecran, 10909, "l'écran TVA déclare la TVA de la facture");
  assert.equal(solde(e, "44571"), -ecran, "le FEC rend due la même TVA que l'écran");
  assert.equal(solde(e, "44574"), 0, "rien ne reste en attente");
  assert.equal(solde(e, "4191"), 0);
  assert.equal(solde(e, "411"), 0);
});

// Sa réponse A du 27 décembre 2026 : la TVA d'une vente de biens est due à sa
// facture (CGI, art. 269, 2-a), même chez qui reverse aux encaissements.
test("une vente de biens aux encaissements : sa TVA au 44571 dès la facture, rien au 44574, son règlement ne la redéclare pas", () => {
  const vente: FactureDuDossier = { ...facture, numero: "F-2026-046", categorie: "biens", paiements: [{ id: "s2", date: "2026-12-10", saisiLe: null, montant: 3600000, moyen: "virement", numero: null, figees: null, methodeFigee: null }] };
  const { periode } = registreDesVentes([vente], FENETRE);
  const e = fec({ ventes: periode, reglements: reglementsEtAcomptesDuDossier([vente], [], FENETRE) });
  assert.deepEqual(ecrituresEquilibrees(e).desequilibrees, []);
  assert.deepEqual(e.filter((x) => x.journal === "VT" && x.compte.startsWith("445")).map((x) => [x.compte, x.credit]), [["44571", 600000]], "la vente écrit sa TVA due");
  assert.equal(solde(e, "44574"), 0, "rien n'attend le paiement");
  assert.equal(solde(e, "44571"), -600000, "6 000 € de TVA due, une seule fois");
  // Le témoin : la même facture en prestations attend au 44574 jusqu'au paiement.
  const prestation: FactureDuDossier = { ...vente, categorie: "prestations" };
  const t = fec({ ventes: registreDesVentes([prestation], FENETRE).periode, reglements: [] });
  assert.equal(solde(t, "44574"), -600000, "le témoin attend");
});

test("une vente de biens retirée après l'arrêt : rien ne repasse en attente", () => {
  const annulation: Correction & { apport: number } = {
    reglementId: "s2",
    jour: "2026-12-20",
    saisieLe: new Date("2026-12-20T10:00:00Z"),
    facture: "F-2026-046",
    client: "SARL Bâtir Ouest",
    moyen: "virement",
    numero: null,
    compte: "banque",
    reprise: null,
    montant: 3600000,
    tva: 600000,
    categorie: "biens",
    acompteHt: null,
    surSonDevis: false,
    jourDOrigine: "2026-12-10",
    saisieDOrigine: new Date("2026-12-10T10:00:00Z"),
    virementId: null,
    apport: 0,
  };
  const e = fec({ corrections: [annulation] });
  assert.deepEqual(ecrituresEquilibrees(e).desequilibrees, []);
  assert.equal(solde(e, "44574"), 0);
  assert.equal(solde(e, "44571"), 0);
  assert.equal(solde(e, "411"), 3600000, "le client redoit");
  // Le témoin : un règlement de prestations retiré fait repasser sa TVA en attente.
  const t = fec({ corrections: [{ ...annulation, categorie: "prestations" }] });
  assert.equal(solde(t, "44574"), -600000);
});

console.log(`\n${passed} passé(s), ${failed} échec(s).`);
process.exit(failed === 0 ? 0 : 1);
