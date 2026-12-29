import assert from "node:assert/strict";
import type { FenetreDuDossier } from "../src/lib/pour-mon-comptable";
import { inflateRawSync } from "node:zlib";
import {
  codeDuTiers,
  marcheDeLaCaisse,
  montantsDeLaLigne,
  refusDeLaCaisse,
  numerosDesPieces,
  ordreDesCategories,
  piecesDesAcomptes,
  registreDesVentes,
  reglementDe,
  tauxDuRegistre,
  type FactureDuDossier,
  type LigneComptable,
  reglementsDuDossier,
  encaisseDuDossier,
  surplusDeLaLigne,
} from "../src/lib/dossier-du-comptable";
import { entreesDuReleve } from "../src/lib/exigibilite-tva";
import { COLONNES_FEC, ecrituresDuDossier, ecrituresEquilibrees, enIso885915, montantFec, nomDuFec, texteDuFec, type EcritureFec, type EntreeDuFec } from "../src/lib/fec-import";
import { feuillesDuDossier, nomDeLExcel, sortiesDansLOrdre } from "../src/lib/excel-du-dossier";
import { ecrireClasseur, largeurDeLaColonne } from "../src/lib/xlsx";
import { lireClasseur } from "../src/server/import/lire-classeur";

// LE DOSSIER DU COMPTABLE EN TROIS FICHIERS — ce que le PDF, l'Excel et le FEC
// se partagent (sa planche du 24 novembre 2026,
// `appli/soignee/comptable-trois-fichiers.html`). Ce que la suite défend :
//   · le numéro d'une pièce suit l'année et ne se répète pas ;
//   · la TVA d'une ligne vient de sa pièce, au prorata du payé, et rien ne se
//     devine : une TVA non lue se dit ;
//   · le registre des ventes compte avoirs et règlements au dernier jour ;
//   · chaque écriture du FEC est équilibrée, à dix-huit colonnes, au format
//     de l'administration, et la TVA d'une vente suit son régime ;
//   · le fichier ne prend jamais le nom du FEC légal ;
//   · l'Excel s'ouvre, avec ses quatre onglets et ses totaux ;
//   · un paiement en espèces passe au journal de caisse, son dépôt passe de la
//     caisse à la banque par le 58, et la caisse ne passe jamais sous zéro
//     (sa planche « Le FEC, deux cas », validée le 29 novembre 2026).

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

const COMPTES = { clients: "411", acomptesRecus: "4191", fournisseurs: "401", banque: "512", caisse: "530", chequesAEncaisser: "5112", cartesAEncaisser: "5115", aClasser: "471", apport: "108", ventes: "706", tvaCollectee: "44571", tvaEnAttente: "44574", tvaDeductible: "44566", tvaAutoliquidee: "4452" };

/** Le dossier d'octobre, sans arrêt avant lui : ses jours seuls décident. */
const OCTOBRE: FenetreDuDossier = { du: "2026-10-01", au: "2026-10-31", debut: null, apres: null, jusqua: null };

const factures: FactureDuDossier[] = [
  { numero: "F-2026-038", date: "2026-09-17", methode: "proportion", emiseLe: null, client: "M. Lefèvre", chantier: "Création de massif", parTaux: [{ taux: "10.00", ht: 234000, tva: 23400 }], ht: 234000, tva: 23400, ttc: 257400, categorie: null, avoirs: [], paiements: [{ id: "p38", date: "2026-10-08", saisiLe: null, montant: 257400, moyen: "virement", numero: null, figees: null, methodeFigee: null }] },
  { numero: "F-2026-041", date: "2026-10-05", methode: "proportion", emiseLe: null, client: "Mairie de Cholet", chantier: "Élagage des platanes", parTaux: [{ taux: "20.00", ht: 315000, tva: 63000 }], ht: 315000, tva: 63000, ttc: 378000, categorie: null, avoirs: [], paiements: [{ id: "p41", date: "2026-10-20", saisiLe: null, montant: 378000, moyen: "virement", numero: null, figees: null, methodeFigee: null }] },
  {
    numero: "F-2026-042",
    date: "2026-10-12",
    methode: "proportion", emiseLe: null,
    client: "M. Roux",
    chantier: "Arrosage automatique",
    parTaux: [
      { taux: "10.00", ht: 290000, tva: 29000 },
      { taux: "20.00", ht: 40000, tva: 8000 },
    ],
    ht: 330000,
    tva: 37000,
    ttc: 367000,
    categorie: null,
    avoirs: [{ numero: "AV-2026-001", date: "2026-10-28", saisiLe: null, parTaux: [{ taux: "20.00", ht: 10000, tva: 2000 }], ht: 10000, tva: 2000, ttc: 12000 }],
    paiements: [
      { id: "p42a", date: "2026-10-25", saisiLe: null, montant: 100000, moyen: "virement", numero: null, figees: null, methodeFigee: null },
      { id: "p42b", date: "2026-11-03", saisiLe: null, montant: 50000, moyen: "virement", numero: null, figees: null, methodeFigee: null },
    ],
  },
];

const ligne = (l: Partial<LigneComptable> & Pick<LigneComptable, "ref" | "jour" | "libelle" | "sens" | "ttc" | "cle" | "compte">): LigneComptable => ({
  ht: l.ttc,
  tva: 0,
  tvaNonLue: false,
  compteTva: null,
  tiers: null,
  pieceDate: null,
  achat: false,
  facture: null,
  justificatif: "motif",
  pieceEnMots: "Par sa nature",
  ...l,
});

const lignes: LigneComptable[] = [
  ligne({ ref: "A 181", jour: "2026-10-02", libelle: "PRLV AXA FRANCE IARD", sens: "sortie", ttc: 10320, cle: "assurances", compte: "616" }),
  ligne({ ref: "F-2026-038", jour: "2026-10-08", libelle: "VIR M LEFEVRE", sens: "entree", ttc: 257400, cle: "clients", compte: "411", facture: reglementDe(factures[0]!, "p38"), justificatif: "facture-emise" }),
  ligne({ ref: "A 182", jour: "2026-10-13", libelle: "CB TOTALENERGIES", sens: "sortie", ttc: 8115, ht: 6762, tva: 1353, cle: "carburant", compte: "6061", compteTva: "44566", tiers: "TotalEnergies", justificatif: "ticket", pieceEnMots: "Ticket" }),
  ligne({ ref: "A 183", jour: "2026-10-15", libelle: "VIR SEPA PEPINIERES DURAND", sens: "sortie", ttc: 174000, ht: 145000, tva: 29000, cle: "materiaux", compte: "601", compteTva: "44566", tiers: "Pépinières Durand", pieceDate: "2026-09-29", achat: true, justificatif: "facture", pieceEnMots: "Facture 2026-418" }),
  ligne({ ref: "F-2026-041", jour: "2026-10-20", libelle: "VIR MAIRIE DE CHOLET", sens: "entree", ttc: 378000, cle: "clients", compte: "411", facture: reglementDe(factures[1]!, "p41"), justificatif: "facture-emise" }),
  ligne({ ref: "F-2026-042", jour: "2026-10-25", libelle: "VIR ROUX", sens: "entree", ttc: 100000, cle: "clients", compte: "411", facture: reglementDe(factures[2]!, "p42a"), justificatif: "facture-emise" }),
  ligne({ ref: "A 184", jour: "2026-10-28", libelle: "VIR SALAIRE OCTOBRE", sens: "sortie", ttc: 185000, cle: "salaires", compte: "421" }),
  ligne({ ref: "A 185", jour: "2026-10-30", libelle: "VIR LIVRET", sens: "entree", ttc: 50000, cle: "entreComptes", compte: "580" }),
];

const registre = registreDesVentes(factures, OCTOBRE);
const entree = (autour: Partial<EntreeDuFec> = {}): EntreeDuFec => ({
  du: "2026-10-01",
  au: "2026-10-31",
  exigibilite: "encaissements",
  franchise: false,
  comptes: COMPTES,
  ventes: registre.periode,
  lignes,
  reglements: reglementsDuDossier(factures, OCTOBRE),
  corrections: [],
  rectifications: [],
  facturesDAcompte: new Map(),
  ...autour,
});

async function main() {
  await test("le numéro d'une pièce suit l'année, et une ligne payée par une facture de Cause porte son numéro", () => {
    const n = numerosDesPieces(
      [
        { jour: "2026-12-29", factureEmise: null },
        { jour: "2026-12-30", factureEmise: "F-2026-090" },
        { jour: "2026-12-31", factureEmise: null },
        { jour: "2027-01-02", factureEmise: null },
      ],
      { "2026": 180 }
    );
    assert.deepEqual(n, ["A 181", "F-2026-090", "A 182", "A 001"]);
    assert.equal(numerosDesPieces([{ jour: "2026-03-01", factureEmise: null }], {})[0], "A 001");
    assert.equal(numerosDesPieces(Array.from({ length: 1000 }, () => ({ jour: "2026-05-01", factureEmise: null })), {}).at(-1), "A 1000");
  });

  await test("la TVA d'une ligne vient de sa pièce, ramenée au prorata de ce qui est sorti du compte", () => {
    const base = { cle: "carburant" as const, sens: "sortie" as const, franchise: false, perdu: false };
    assert.deepEqual(montantsDeLaLigne({ ...base, ttc: 8115, piece: { genre: "ticket", tva: 1353, ttc: 8115 } }), { ht: 6762, tva: 1353, tvaNonLue: false, autoliquidee: 0 });
    // Le ticket dit 52,00 € dont 8,67 € de TVA, la banque 54,10 € : la TVA suit le payé.
    assert.equal(montantsDeLaLigne({ ...base, ttc: 5410, piece: { genre: "ticket", tva: 867, ttc: 5200 } }).tva, 902);
    // Une facture payée en partie déduit sa part de TVA, pas toute.
    assert.equal(montantsDeLaLigne({ ...base, cle: "materiaux", ttc: 60000, piece: { genre: "facture", ht: 100000, ttc: 120000 } }).tva, 10000);
  });

  await test("rien ne se devine : une TVA non lue se dit, et ce qui ne déduit pas rend zéro", () => {
    const base = { sens: "sortie" as const, ttc: 12000, franchise: false, perdu: false };
    assert.deepEqual(montantsDeLaLigne({ ...base, cle: "materiaux", piece: { genre: "non-lue" } }), { ht: 12000, tva: 0, tvaNonLue: true, autoliquidee: 0 });
    assert.deepEqual(montantsDeLaLigne({ ...base, cle: "materiaux", piece: { genre: "facture", ht: null, ttc: 12000 } }), { ht: 12000, tva: 0, tvaNonLue: true, autoliquidee: 0 });
    // Sans TVA sur ses totaux, une facture est autoliquidée ou d'un fournisseur
    // en franchise : rien ne dit lequel, la comptable le lit sur la pièce. Des
    // totaux qui se contredisent ne donnent pas de TVA non plus.
    for (const [ht, ttc] of [[12000, 12000], [0, 12000], [13000, 12000]]) {
      assert.deepEqual(montantsDeLaLigne({ ...base, cle: "materiaux", piece: { genre: "facture", ht, ttc } }), { ht: 12000, tva: 0, tvaNonLue: true, autoliquidee: 0 }, `HT ${ht}, TTC ${ttc}`);
    }
    assert.equal(montantsDeLaLigne({ ...base, cle: "assurances", piece: { genre: "facture", ht: 10000, ttc: 12000 } }).tva, 0, "une assurance n'a pas de TVA à déduire");
    assert.equal(montantsDeLaLigne({ ...base, cle: "carburant", perdu: true, piece: { genre: "aucune" } }).tva, 0, "un ticket perdu ne déduit rien");
    assert.equal(montantsDeLaLigne({ ...base, cle: "carburant", franchise: true, piece: { genre: "ticket", tva: 2000, ttc: 12000 } }).tva, 0, "en franchise, rien ne se déduit");
    assert.equal(montantsDeLaLigne({ ...base, cle: "carburant", piece: { genre: "ticket", tva: 99999, ttc: 12000 } }).tva, 12000, "une TVA plus grande que le payé est bornée");
  });

  await test("le registre compte les avoirs et les règlements au dernier jour du dossier", () => {
    assert.deepEqual(
      registre.periode.map((r) => [r.numero, r.genre, r.ttc, r.reste]),
      [
        ["F-2026-041", "facture", 378000, 0],
        ["F-2026-042", "facture", 367000, 255000],
        ["AV-2026-001", "avoir", -12000, 0],
      ]
    );
    const roux = registre.periode[1]!;
    assert.equal(roux.payeeLe, "2026-10-25", "le règlement du 3 novembre n'est pas encore arrivé au 31 octobre");
    assert.equal(roux.enPartie, true);
    assert.deepEqual(registre.avant.map((r) => [r.numero, r.payeeLe, r.reste]), [["F-2026-038", "2026-10-08", 0]]);
    assert.deepEqual(tauxDuRegistre(registre.periode), ["10.00", "20.00"]);
  });

  const ecritures = ecrituresDuDossier(entree());
  const texte = texteDuFec(ecritures);
  const rangees = texte.replace(/\r\n$/, "").split("\r\n").map((l) => l.split("\t"));

  await test("chaque écriture du FEC est équilibrée, et le fichier entier aussi", () => {
    const { ok, desequilibrees } = ecrituresEquilibrees(ecritures);
    assert.ok(ecritures.length > 20, "trop peu d'écritures : le contrôle ne mesure rien");
    assert.ok(ok, `écritures déséquilibrées : ${desequilibrees.join(", ")}`);
  });

  await test("le FEC a ses dix-huit colonnes, au format de l'administration", () => {
    assert.deepEqual(rangees[0], [...COLONNES_FEC]);
    for (const r of rangees) assert.equal(r.length, 18, `une ligne a ${r.length} colonnes : ${r.join("|")}`);
    for (const r of rangees.slice(1)) {
      assert.match(r[3]!, /^\d{8}$/, "EcritureDate");
      assert.match(r[9]!, /^\d{8}$/, "PieceDate");
      assert.match(r[11]!, /^\d+,\d{2}$/, "Debit");
      assert.match(r[12]!, /^\d+,\d{2}$/, "Credit");
      assert.ok(r[11] === "0,00" || r[12] === "0,00", "un mouvement est au débit ET au crédit");
      assert.equal(r[15], "", "ValidDate : c'est le comptable qui valide, pas Cause");
    }
    assert.deepEqual([...new Set(rangees.slice(1).map((r) => r[0]))], ["VT", "HA", "BQ"], "les journaux ne se suivent pas");
    assert.equal(montantFec(123456), "1234,56");
    assert.equal(montantFec(5), "0,05");
  });

  await test("la TVA d'une vente aux encaissements attend le paiement, puis passe due au prorata", () => {
    const de = (piece: string, journal: string) => ecritures.filter((x) => x.piece === piece && x.journal === journal);
    assert.equal(de("F-2026-041", "VT").find((x) => x.compte === "44574")?.credit, 63000);
    const paiement = de("F-2026-041", "BQ");
    assert.equal(paiement.find((x) => x.compte === "44574")?.debit, 63000);
    assert.equal(paiement.find((x) => x.compte === "44571")?.credit, 63000);
    // M. Roux paie 1 000 € sur 3 550 € (avoir retiré) : 35 000 × 100 000 / 355 000.
    assert.equal(de("F-2026-042", "BQ").find((x) => x.compte === "44571")?.credit, 9859);
    // L'avoir retire de la TVA en attente.
    assert.equal(de("AV-2026-001", "VT").find((x) => x.compte === "44574")?.debit, 2000);
  });

  await test("aux débits la TVA est due dès la facture, et en franchise il n'y en a pas", () => {
    const debits = ecrituresDuDossier(entree({ exigibilite: "debits" }));
    assert.equal(debits.find((x) => x.piece === "F-2026-041" && x.journal === "VT" && x.compte === "44571")?.credit, 63000);
    assert.ok(!debits.some((x) => x.compte === "44574"), "aux débits, rien n'attend le paiement");
    // En franchise, les lignes ne déduisent rien (`montantsDeLaLigne`) : le FEC ne fait que les écrire.
    const franchise = ecrituresDuDossier(entree({ franchise: true, lignes: lignes.map((l) => ({ ...l, ht: l.ttc, tva: 0 })) }));
    assert.ok(!franchise.some((x) => x.compte.startsWith("445")), "une franchise a écrit de la TVA");
    assert.equal(franchise.find((x) => x.piece === "F-2026-041" && x.compte === "706")?.credit, 378000);
    assert.ok(ecrituresEquilibrees(debits).ok && ecrituresEquilibrees(franchise).ok);
  });

  // L'autoliquidation d'un sous-traitant (sa planche, validée le 30 novembre
  // 2026) : sa facture de 2 400 € HT arrive sans TVA, payée 2 400 € ; 480 €
  // dus au 4452, déduits au 44566, au jour du paiement ; en franchise, la
  // charge les porte.
  await test("une facture autoliquidée : hors taxe payé, 480 € dus et déduits au jour du paiement", () => {
    const base = { cle: "soustraitance" as const, sens: "sortie" as const, franchise: false, perdu: false };
    assert.deepEqual(montantsDeLaLigne({ ...base, ttc: 240000, piece: { genre: "ticket", tva: 0, ttc: 240000, autoliquidee: 48000 } }), { ht: 240000, tva: 0, tvaNonLue: false, autoliquidee: 48000 });
    assert.equal(montantsDeLaLigne({ ...base, franchise: true, ttc: 240000, piece: { genre: "ticket", tva: 0, ttc: 240000, autoliquidee: 48000 } }).autoliquidee, 48000, "en franchise, elle reste due");
    assert.equal(montantsDeLaLigne({ ...base, ttc: 120000, piece: { genre: "ticket", tva: 0, ttc: 240000, autoliquidee: 48000 } }).autoliquidee, 24000, "payée à moitié, la moitié est due");
    const martin = ligne({ ref: "A 190", jour: "2026-10-29", libelle: "VIR TERRASSEMENT MARTIN", sens: "sortie", ttc: 240000, ht: 240000, tva: 0, autoliquidee: 48000, cle: "soustraitance", compte: "604", tiers: "Terrassement Martin", justificatif: "ticket", pieceEnMots: "Ticket", pieceDate: "2026-10-20" });
    const avec = ecrituresDuDossier(entree({ lignes: [...lignes, martin] }));
    const od = avec.filter((x) => x.piece === "A 190" && x.journal === "OD");
    assert.deepEqual(od.map((x) => [x.compte, x.debit, x.credit, x.date]), [["44566", 48000, 0, "2026-10-29"], ["4452", 0, 48000, "2026-10-29"]]);
    assert.ok(ecrituresEquilibrees(avec).ok);
    const enFranchise = ecrituresDuDossier(entree({ franchise: true, lignes: [martin] }));
    assert.deepEqual(enFranchise.filter((x) => x.journal === "OD").map((x) => [x.compte, x.debit, x.credit]), [["604", 48000, 0], ["4452", 0, 48000]]);
    assert.ok(ecrituresEquilibrees(enFranchise).ok);
  });

  await test("le lettrage relie ce qui se solde ICI, et seulement cela", () => {
    const client = (piece: string) => ecritures.filter((x) => x.piece === piece && x.compte === "411").map((x) => x.lettre);
    const [vente, paiement] = client("F-2026-041");
    assert.ok(vente && vente === paiement, "la facture soldée n'est pas lettrée avec son virement");
    assert.deepEqual([...new Set(client("F-2026-042"))], [""], "une facture en partie payée a été lettrée");
    assert.deepEqual(client("F-2026-038"), [""], "une facture d'avant a été lettrée sans sa vente");
    const durand = ecritures.filter((x) => x.piece === "A 183" && x.compte === "401");
    assert.equal(durand.length, 2);
    assert.ok(durand[0]!.lettre && durand[0]!.lettre === durand[1]!.lettre, "la facture du fournisseur n'est pas lettrée avec son paiement");
    assert.equal(ecritures.find((x) => x.piece === "A 183" && x.journal === "HA")?.date, "2026-09-29", "un achat se date de sa facture");
  });

  await test("le salaire va au 421, l'argent entre deux comptes au 580, sans TVA", () => {
    const salaire = ecritures.filter((x) => x.piece === "A 184");
    assert.deepEqual(salaire.map((x) => [x.compte, x.debit, x.credit]), [["421", 185000, 0], ["512", 0, 185000]]);
    const livret = ecritures.filter((x) => x.piece === "A 185");
    assert.deepEqual(livret.map((x) => [x.compte, x.debit, x.credit]), [["512", 50000, 0], ["580", 0, 50000]]);
  });

  await test("le fichier s'écrit en ISO 8859-15, l'euro et les accents compris", () => {
    const o = enIso885915("é€œ’— z");
    assert.deepEqual([...o], [0xe9, 0xa4, 0xbd, 0x27, 0x2d, 0x20, 0x7a]);
    assert.equal(enIso885915("Ʃ")[0], 0x3f, "un caractère inconnu se voit");
    const octets = enIso885915(texte);
    assert.ok(octets.every((b) => b < 0x100));
    assert.ok(Buffer.from(octets).includes(Buffer.from([0xe8])), "le « è » de Lefèvre a été perdu");
  });

  await test("le nom du fichier n'est jamais celui du FEC légal", () => {
    assert.equal(nomDuFec("123 456 789 00012", "2026-10-01", "2026-10-31"), "123456789_import_FEC_2026-10.txt");
    assert.equal(nomDuFec("12345678900012", "2026-10-01", "2026-10-15"), "123456789_import_FEC_2026-10-01_2026-10-15.txt");
    assert.equal(nomDuFec(null, "2026-02-01", "2026-02-28"), "sans-siren_import_FEC_2026-02.txt");
    assert.doesNotMatch(nomDuFec("12345678900012", "2026-01-01", "2026-12-31"), /^\d{9}FEC\d{8}/);
    assert.equal(nomDeLExcel("123456789_import_FEC_2026-10.txt"), "Dossier 2026-10.xlsx");
    assert.equal(nomDeLExcel("123456789_import_FEC_2026-10-01_2026-10-15.txt"), "Dossier 2026-10-01 au 2026-10-15.xlsx");
  });

  await test("un tiers garde le même code d'un dossier à l'autre", () => {
    assert.equal(codeDuTiers("Mairie de Cholet"), "MAIRIEDECHOLET");
    assert.equal(codeDuTiers("Pépinières Durand"), "PEPINIERESDURAND");
    assert.equal(codeDuTiers(null), "DIVERS");
  });

  await test("l'Excel s'ouvre, avec ses quatre onglets, ses nombres et ses totaux", async () => {
    const feuilles = feuillesDuDossier({
      ventes: registre.periode,
      facturesDAcompte: [],
      piecesDesAcomptes: new Map(),
      lignes,
      corrections: [],
      ecritures,
      comptes: { ...COMPTES, tvaDeductible: "44566", tvaImmobilisations: "44562" },
      compteDesVentes: "706",
      pageDe: { materiaux: 4, carburant: 5 },
    });
    assert.deepEqual(feuilles.map((f) => f.nom), ["Ventes", "Achats", "Banque", "Comptes"]);
    const octets = await ecrireClasseur(feuilles, new Date("2026-11-02T10:00:00Z"));
    const ventes = lireClasseur(octets);
    assert.deepEqual(ventes[0], ["N° de facture", "Date", "Client", "Chantier", "Compte", "HT", "TVA 10 %", "TVA 20 %", "TTC", "Payée le", "Reste dû"]);
    assert.equal(ventes.length, 5, "trois rangées et leur total");
    assert.equal(ventes[4]![0], "Total");
    assert.equal(Number(ventes[4]![8]), 7330, "le total TTC des ventes, avoir retiré");
    // Les quatre feuilles sont bien là, et la balance retombe à zéro.
    const fichiers = entreesDuZip(octets);
    assert.ok(["xl/worksheets/sheet1.xml", "xl/worksheets/sheet4.xml", "xl/styles.xml"].every((f) => fichiers.has(f)));
    assert.match(fichiers.get("xl/workbook.xml")!, /<sheet name="Comptes"/);
    const balance = fichiers.get("xl/worksheets/sheet4.xml")!;
    const soldeTotal = [...balance.matchAll(/<c r="F(\d+)"[^>]*><f>[^<]*<\/f><v>([^<]*)<\/v>/g)].at(-1);
    assert.equal(Number(soldeTotal?.[2]), 0, "la balance du dossier ne retombe pas à zéro");
    assert.match(fichiers.get("xl/worksheets/sheet2.xml")!, /Facture 2026-418/);
    // La balance nomme un compte par son intitulé, jamais par celui d'une de
    // ses lignes (« TVA en attente, 20 % » n'est pas le nom du 44574).
    assert.doesNotMatch(balance, /%/, "l'intitulé d'un compte de la balance porte le taux d'une de ses lignes");
    // Les sorties de l'onglet Achats suivent l'ordre du PDF : catégorie, puis date.
    assert.deepEqual(sortiesDansLOrdre(lignes).map((l) => l.cle), ["materiaux", "carburant", "assurances", "salaires"]);
    assert.ok(ordreDesCategories().indexOf("clients") === 0);
  });

  // Son choix A du 23 décembre 2026 (`appli/soignee/factures-d-acompte-au-dossier.html`) :
  // à son rang parmi les factures, au 4191, hors du total.
  await test("l'Excel range la facture d'acompte à son numéro, au 4191, et ne la compte pas au total", async () => {
    const acompte = { numero: "F-2026-040", date: "2026-10-01", creeeLe: new Date("2026-10-01T09:00:00Z"), client: "SARL Bâtir Ouest", devis: "D-2026-004", travaux: null, paiementId: "pa", payeLe: "2026-10-01", parTaux: [{ taux: "20.00", ht: 90000, tva: 18000 }], ht: 90000, tva: 18000, ttc: 108000, dAbordLePlusHaut: false };
    // La facture des travaux F-2026-041 reprend l'acompte que la facture d'acompte a facturé.
    const ventes = registre.periode.map((r) => (r.numero === "F-2026-041" ? { ...r, acomptes: [{ ht: 90000, tva: 18000, ttc: 108000, paiementId: "pa" }] } : r));
    const feuilles = feuillesDuDossier({
      ventes,
      facturesDAcompte: [acompte],
      piecesDesAcomptes: piecesDesAcomptes([acompte]),
      lignes,
      ecritures,
      comptes: { ...COMPTES, tvaDeductible: "44566", tvaImmobilisations: "44562" },
      corrections: [],
      compteDesVentes: "706",
      pageDe: {},
    });
    const lues = lireClasseur(await ecrireClasseur(feuilles, new Date("2026-11-02T10:00:00Z")));
    assert.deepEqual(
      lues.slice(1, -1).map((r) => r[0]),
      ["F-2026-040", "F-2026-041", "F-2026-042", "AV-2026-001 (avoir sur F-2026-042)"],
      "la facture d'acompte n'est pas à son rang"
    );
    const rang = lues[1]!;
    assert.equal(rang[3], "Facture d'acompte, devis D-2026-004");
    assert.equal(rang[4], "4191");
    assert.equal(Number(rang[8]), 1080);
    assert.equal(Number(lues.at(-1)![8]), 7330, "la facture d'acompte compte au total des ventes");
    assert.equal(lues[2]![3], "Élagage des platanes. Moins l'acompte F-2026-040", "la facture des travaux ne nomme pas sa facture d'acompte");
    const formule = feuilles[0]!.lignes.at(-1)![8] as { t: string; f: string };
    assert.equal(formule.f, 'SUMIF(E2:E5,"706",I2:I5)', "le total de l'Excel recalculé compterait la facture d'acompte");
  });

  // Sa « La A » du 28 décembre 2026 : sans devis, la pièce nomme ses travaux
  // (migration 0274) ; la ligne de l'Excel aussi.
  await test("sans devis, la ligne de l'Excel nomme les travaux de la facture d'acompte, jamais « devis null »", async () => {
    const acompte = { numero: "F-2026-040", date: "2026-10-01", creeeLe: new Date("2026-10-01T09:00:00Z"), client: "Mme Garnier", devis: null, travaux: "Terrasse Garnier", paiementId: "pa", payeLe: "2026-10-01", parTaux: [{ taux: "20.00", ht: 90000, tva: 18000 }], ht: 90000, tva: 18000, ttc: 108000, dAbordLePlusHaut: false };
    const feuilles = feuillesDuDossier({
      ventes: registre.periode,
      facturesDAcompte: [acompte],
      piecesDesAcomptes: piecesDesAcomptes([acompte]),
      lignes,
      ecritures,
      comptes: { ...COMPTES, tvaDeductible: "44566", tvaImmobilisations: "44562" },
      corrections: [],
      compteDesVentes: "706",
      pageDe: {},
    });
    const lues = lireClasseur(await ecrireClasseur(feuilles, new Date("2026-11-02T10:00:00Z")));
    const sienne = lues.find((r) => r[0] === "F-2026-040");
    assert.equal(sienne?.[3], "Facture d'acompte, Terrasse Garnier");
    assert.equal(sienne?.[4], "4191");
    assert.ok(!lues.flat().some((c) => /devis null|\bnull\b/.test(c)), "une cellule dit « null »");
  });

  // Sa réponse « Ok » du 28 décembre 2026 : l'Excel n'a pas la phrase du
  // registre (sa première ligne porte les titres, figés et filtrés) ; la ligne
  // de la facture d'acompte payée d'abord au taux le plus haut le dit.
  await test("l'Excel dit sur sa ligne qu'une facture d'acompte a payé d'abord la part au taux le plus haut, et seulement elle", async () => {
    const base = { date: "2026-10-01", creeeLe: new Date("2026-10-01T09:00:00Z"), client: "SARL Bâtir Ouest", travaux: null, payeLe: "2026-10-01", parTaux: [{ taux: "20.00", ht: 42750, tva: 8550 }], ht: 42750, tva: 8550, ttc: 51300 };
    const dAbord = { ...base, numero: "F-2026-040", devis: "D-2026-004", paiementId: "pa", dAbordLePlusHaut: true };
    const aProportion = { ...base, numero: "F-2026-039", devis: "D-2026-003", paiementId: "pb", dAbordLePlusHaut: false };
    const feuilles = feuillesDuDossier({
      ventes: registre.periode,
      facturesDAcompte: [aProportion, dAbord],
      piecesDesAcomptes: piecesDesAcomptes([aProportion, dAbord]),
      lignes,
      ecritures,
      comptes: { ...COMPTES, tvaDeductible: "44566", tvaImmobilisations: "44562" },
      corrections: [],
      compteDesVentes: "706",
      pageDe: {},
    });
    const lues = lireClasseur(await ecrireClasseur(feuilles, new Date("2026-11-02T10:00:00Z")));
    const ligne = (numero: string) => lues.find((r) => r[0] === numero);
    assert.equal(ligne("F-2026-040")?.[3], "Facture d'acompte, devis D-2026-004. D'abord la part au taux le plus haut");
    assert.equal(ligne("F-2026-039")?.[3], "Facture d'acompte, devis D-2026-003", "une facture d'acompte à proportion dit une méthode");
    assert.equal(lues[0]![0], "N° de facture", "la première ligne n'est plus celle des titres : le filtre et le tri tombent");
    assert.ok(!lues.flat().some((c) => c.includes("puis la suivante")), "la phrase du registre est entrée dans l'Excel");
    // Trouvé par la revue : écrits dans une colonne de 26 caractères, à côté du
    // 4191, ces mots étaient coupés à l'écran. La colonne prend le plus long de
    // ses textes, et chaque autre garde sa largeur quand rien n'y déborde.
    const feuille = entreesDuZip(await ecrireClasseur(feuilles, new Date("2026-11-02T10:00:00Z"))).get("xl/worksheets/sheet1.xml") ?? "";
    const largeurs = [...feuille.matchAll(/<col min="(\d+)" max="\d+" width="(\d+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
    const texte = "Facture d'acompte, devis D-2026-004. D'abord la part au taux le plus haut";
    assert.deepEqual(largeurs.find(([k]) => k === 4), [4, texte.length + 1], "la colonne du chantier coupe la ligne de la facture d'acompte");
    assert.deepEqual(largeurs.find(([k]) => k === 5), [5, 9], "la colonne du compte s'est élargie sans texte qui déborde");
  });

  await test("une colonne de l'Excel s'élargit jusqu'au plus long de ses textes, entre sa largeur et 100 caractères", async () => {
    const T = (v: string) => ({ t: "texte" as const, v });
    assert.equal(largeurDeLaColonne({ lignes: [[T("Client")], [T("Mme Petit")]] }, 0, 22), 22);
    assert.equal(largeurDeLaColonne({ lignes: [[T("Client")], [T("SARL Les Jardins du Val de Loire et de la Sèvre")]] }, 0, 22), 48);
    assert.equal(largeurDeLaColonne({ lignes: [[T("x".repeat(300))]] }, 0, 22), 100);
    assert.equal(largeurDeLaColonne({ lignes: [[{ t: "nombre", v: 1234567890123 }]] }, 0, 12), 12, "un nombre a son format, sa largeur reste");
  });

  await test("sans banque, l'Excel nomme la colonne « Paiement » et dit l'apport, comme le PDF", async () => {
    // Un achat en espèces que la caisse ne couvrait qu'à moitié : 30 € pris
    // dans la caisse, 20 € de sa poche (`marcheDeLaCaisse`).
    const espece = ligne({ ref: "A 191", jour: "2026-10-30", libelle: "Payé en espèces", sens: "sortie", ttc: 5000, ht: 4167, tva: 833, cle: "outillage", compte: "6063", compteTva: "44566", tiers: "Quincaillerie", justificatif: "ticket", pieceEnMots: "Ticket", sansLigne: { paiement: "caisse", apport: 2000 } });
    const avec = [...lignes, espece];
    const feuilles = feuillesDuDossier({
      ventes: registre.periode,
      facturesDAcompte: [],
      piecesDesAcomptes: new Map(),
      lignes: avec,
      corrections: [],
      ecritures: ecrituresDuDossier(entree({ lignes: avec })),
      comptes: { ...COMPTES, tvaDeductible: "44566", tvaImmobilisations: "44562" },
      compteDesVentes: "706",
      pageDe: {},
    });
    const achats = feuilles.find((f) => f.nom === "Achats")!;
    const texte = (c: unknown) => (c as { t: string; v?: unknown }).v;
    const tete = achats.lignes[0]!.map(texte);
    assert.ok(tete.includes("Paiement") && !tete.includes("Ligne de banque"), "la colonne d'un achat sans banque s'appelle « Ligne de banque »");
    const rang = achats.lignes.find((r) => texte(r[0]) === "A 191")!.map(texte);
    assert.ok(rang.some((c) => typeof c === "string" && /^Payé en espèces, dont un apport personnel de 20,00\s€$/.test(c)), `l'apport n'est pas dit : ${JSON.stringify(rang)}`);
  });

  await test("l'Excel dit l'autoliquidée : sa colonne dans Achats, et sa catégorie au 4452 dans Comptes", async () => {
    const martin = ligne({ ref: "A 190", jour: "2026-10-29", libelle: "VIR TERRASSEMENT MARTIN", sens: "sortie", ttc: 240000, ht: 240000, tva: 0, autoliquidee: 48000, cle: "soustraitance", compte: "604", tiers: "Terrassement Martin", justificatif: "ticket", pieceEnMots: "Ticket", pieceDate: "2026-10-20" });
    const avec = [...lignes, martin];
    const feuilles = feuillesDuDossier({
      ventes: registre.periode,
      facturesDAcompte: [],
      piecesDesAcomptes: new Map(),
      lignes: avec,
      corrections: [],
      ecritures: ecrituresDuDossier(entree({ lignes: avec })),
      comptes: { ...COMPTES, tvaDeductible: "44566", tvaImmobilisations: "44562" },
      compteDesVentes: "706",
      pageDe: {},
    });
    const fichiers = entreesDuZip(await ecrireClasseur(feuilles, new Date("2026-11-02T10:00:00Z")));
    const achats = fichiers.get("xl/worksheets/sheet2.xml")!;
    const rangs = achats.split("<row ").slice(1);
    const cellules = (r: string) => [...r.matchAll(/<c r="([A-Z]+)\d+"[^>]*>(.*?)<\/c>/g)].map((m) => [m[1]!, (/<v>([^<]*)<\/v>/.exec(m[2]!)?.[1] ?? m[2]!.replace(/<[^>]+>/g, ""))] as const);
    const tete = cellules(rangs[0]!);
    const col = tete.find(([, t]) => t === "TVA autoliquidée")?.[0];
    const colTva = tete.find(([, t]) => t === "TVA")?.[0];
    assert.ok(col, "la colonne de l'autoliquidée manque");
    const martinRang = cellules(rangs.find((r) => r.includes(">A 190<"))!);
    assert.equal(Number(martinRang.find(([c]) => c === col)?.[1]), 480);
    assert.equal(Number(martinRang.find(([c]) => c === colTva)?.[1]), 0, "une facture autoliquidée ne porte aucune TVA payée");
    assert.equal(Number(cellules(rangs.at(-1)!).find(([c]) => c === col)?.[1]), 480, "le total de la colonne");
    const balance = fichiers.get("xl/worksheets/sheet4.xml")!;
    const r4452 = balance.split("<row ").find((r) => r.includes(">4452<"));
    assert.ok(r4452, "le 4452 manque de la balance");
    assert.match(r4452, /TVA autoliquidée/, "le 4452 ne dit pas sa catégorie");
  });

  // ─── Les espèces : la planche « Le FEC, deux cas », validée le 29 novembre 2026.
  // Mme Garnier paie sa facture de 660 € en espèces le 14 ; l'argent est
  // déposé à la banque le 21.
  const garnier: FactureDuDossier = {
    numero: "F-2026-050",
    date: "2026-10-09",
    methode: "proportion", emiseLe: null,
    client: "Mme Garnier",
    chantier: "Taille de haie",
    parTaux: [{ taux: "10.00", ht: 60000, tva: 6000 }],
    ht: 60000,
    tva: 6000,
    ttc: 66000,
    categorie: null,
    avoirs: [],
    paiements: [{ id: "p50", date: "2026-10-14", saisiLe: null, montant: 66000, moyen: "especes", numero: null, figees: null, methodeFigee: null }],
  };
  const avecGarnier = [...factures, garnier];
  const depot = ligne({ ref: "A 186", jour: "2026-10-21", libelle: "VERSEMENT ESPECES", sens: "entree", ttc: 66000, cle: "especesDeposees", compte: "580" });
  const especes = ecrituresDuDossier(
    entree({ ventes: registreDesVentes(avecGarnier, OCTOBRE).periode, lignes: [...lignes, depot], reglements: reglementsDuDossier(avecGarnier, OCTOBRE) })
  );

  await test("un paiement en espèces passe au journal de caisse, et sa TVA devient due", () => {
    const caisse = especes.filter((x) => x.piece === "F-2026-050" && x.journal === "CA");
    assert.deepEqual(
      caisse.map((x) => [x.date, x.compte, x.debit, x.credit]),
      [
        ["2026-10-14", "530", 66000, 0],
        ["2026-10-14", "411", 0, 66000],
        ["2026-10-14", "44574", 6000, 0],
        ["2026-10-14", "44571", 0, 6000],
      ]
    );
    assert.equal(caisse.find((x) => x.compte === "411")?.aux, "MMEGARNIER");
    // La facture est soldée ICI, par ses espèces : elle se lettre.
    const client = especes.filter((x) => x.piece === "F-2026-050" && x.compte === "411").map((x) => x.lettre);
    assert.equal(client.length, 2);
    assert.ok(client[0] && client[0] === client[1], "la facture payée en espèces n'est pas lettrée avec son règlement");
    // Un paiement qui passe par la banque ne passe jamais aussi par la caisse.
    assert.ok(!especes.some((x) => x.journal === "CA" && x.piece === "F-2026-041"), "un virement a été écrit en caisse");
    assert.ok(ecrituresEquilibrees(especes).ok);
  });

  await test("le dépôt des espèces passe de la caisse à la banque par le 58", () => {
    const d = especes.filter((x) => x.piece === "A 186");
    assert.deepEqual(
      d.map((x) => [x.journal, x.compte, x.debit, x.credit]),
      [
        ["BQ", "512", 66000, 0],
        ["BQ", "580", 0, 66000],
        ["CA", "580", 66000, 0],
        ["CA", "530", 0, 66000],
      ].sort((a, b) => ["VT", "HA", "BQ", "CA"].indexOf(a[0] as string) - ["VT", "HA", "BQ", "CA"].indexOf(b[0] as string))
    );
    // Le 58 revient à zéro, et la caisse aussi.
    const solde = (compte: string) => especes.filter((x) => x.compte === compte && (x.piece === "A 186" || x.piece === "F-2026-050")).reduce((s, x) => s + x.debit - x.credit, 0);
    assert.equal(solde("580"), 0);
    assert.equal(solde("530"), 0);
    assert.deepEqual([...new Set(especes.map((x) => x.journal))], ["VT", "HA", "BQ", "CA"], "le journal de caisse ne suit pas les autres");
  });

  await test("la caisse ne passe jamais sous zéro : un dépôt qu'elle ne couvre pas se dit, un achat qu'elle ne couvre pas est un apport", () => {
    const sans = { recues: [], deposees: [], achats: [] };
    const manque = (avant: number, m: Partial<Parameters<typeof marcheDeLaCaisse>[1]>) => marcheDeLaCaisse(avant, { ...sans, ...m }).manque;
    assert.equal(manque(0, { recues: [{ jour: "2026-10-14", montant: 66000 }], deposees: [{ jour: "2026-10-21", montant: 66000 }] }), null);
    // Reçu et déposé le même jour : la caisse ne manque pas.
    assert.equal(manque(0, { deposees: [{ jour: "2026-10-14", montant: 30000 }], recues: [{ jour: "2026-10-14", montant: 30000 }] }), null);
    assert.deepEqual(manque(10000, { recues: [{ jour: "2026-10-14", montant: 66000 }], deposees: [{ jour: "2026-10-21", montant: 82000 }] }), { jour: "2026-10-21", manque: 6000 });
    // Le premier jour seulement, même si elle remonte ensuite.
    assert.deepEqual(manque(0, { deposees: [{ jour: "2026-10-03", montant: 100 }], recues: [{ jour: "2026-10-04", montant: 50000 }] }), { jour: "2026-10-03", manque: 100 });
    // Un achat plus gros que la caisse : elle donne ce qu'elle a, le reste vient de sa poche.
    assert.deepEqual(marcheDeLaCaisse(0, { ...sans, recues: [{ jour: "2026-10-01", montant: 5000 }], achats: [{ jour: "2026-10-02", montant: 8000 }] }), { solde: 0, manque: null, apports: [3000] });
    assert.deepEqual(marcheDeLaCaisse(0, { ...sans, achats: [{ jour: "2026-10-02", montant: 8000 }] }), { solde: 0, manque: null, apports: [8000] });
    // Le même jour : reçu, puis déposé, puis acheté. Le dépôt passe avant l'achat.
    assert.deepEqual(
      marcheDeLaCaisse(0, { achats: [{ jour: "2026-10-05", montant: 6000 }], deposees: [{ jour: "2026-10-05", montant: 6000 }], recues: [{ jour: "2026-10-05", montant: 10000 }] }),
      { solde: 0, manque: null, apports: [2000] }
    );
    // Un apport par achat, dans l'ordre donné, quel que soit l'ordre des jours.
    assert.deepEqual(
      marcheDeLaCaisse(0, { ...sans, recues: [{ jour: "2026-10-01", montant: 5000 }], achats: [{ jour: "2026-10-05", montant: 8000 }, { jour: "2026-10-02", montant: 3000 }] }).apports,
      [6000, 0]
    );
    // Une caisse déjà sous zéro (un dépôt d'avant) : l'achat n'y prend rien, et le refus le dit.
    assert.deepEqual(marcheDeLaCaisse(-500, { ...sans, achats: [{ jour: "2026-10-02", montant: 1000 }] }), { solde: -500, manque: { jour: "2026-10-02", manque: 500 }, apports: [1000] });
    assert.equal(refusDeLaCaisse(null), null);
    assert.equal(
      // Les montants s'écrivent avec l'espace insécable de l'appli devant « € ».
      refusDeLaCaisse({ jour: "2026-10-21", manque: 6000 })?.replace(/\s/g, " "),
      "La caisse passerait sous zéro le 21/10/2026 : il manque 60,00 € d'espèces reçues. Notez le paiement en espèces, ou rangez autrement le dépôt qui la vide."
    );
    // Seuls les paiements en espèces de la période entrent en caisse.
    assert.deepEqual(
      reglementsDuDossier(avecGarnier, OCTOBRE)
        .filter((x) => x.moyen === "especes")
        .map((x) => [x.jour, x.montant, x.facture.numero, x.facture.tvaDue]),
      [["2026-10-14", 66000, "F-2026-050", 6000]]
    );
  });

  // La TVA qu'un règlement rend due, aux encaissements : le FEC donne à la
  // comptable la MÊME que l'écran TVA donne au patron (`entreesDuReleve`), au
  // centime près. Deux calculs finiraient par donner deux déclarations.
  const centimesEnTexte = (c: number) => (c / 100).toFixed(2);
  const enEurosParTaux = (parts: FactureDuDossier["parTaux"]) => parts.map((t) => ({ taux: t.taux, ht: centimesEnTexte(t.ht), tva: centimesEnTexte(t.tva) }));
  const tvaDuReleve = (f: FactureDuDossier) =>
    entreesDuReleve(
      {
        dateEmission: f.date,
        totalHt: centimesEnTexte(f.ht),
        totalTva: centimesEnTexte(f.tva),
        totalTtc: centimesEnTexte(f.ttc),
        avoirs: f.avoirs.map((a) => ({ numero: a.numero, date: a.date, ht: centimesEnTexte(a.ht), tva: centimesEnTexte(a.tva), ttc: centimesEnTexte(a.ttc), parTaux: enEurosParTaux(a.parTaux) })),
      },
      f.paiements.map((p) => ({ date: p.date, montant: centimesEnTexte(p.montant) })),
      "encaissements",
      { methode: f.methode, categories: enEurosParTaux(f.parTaux) }
    ).reduce((s, e) => s + Math.round(Number(e.tva) * 100), 0);
  const tvaRendueDue = (ecritures: readonly { compte: string; credit: number; journal: string }[]) =>
    ecritures.filter((x) => x.compte === "44571" && x.journal !== "VT").reduce((s, x) => s + x.credit, 0);

  await test("une facture payée en trois fois rend due exactement sa TVA, celle de l'écran TVA", () => {
    const enTrois: FactureDuDossier = {
      numero: "F-2026-060",
      date: "2026-10-02",
      methode: "proportion", emiseLe: null,
      client: "Mme Perrin",
      chantier: null,
      parTaux: [{ taux: "20.00", ht: 83333, tva: 16667 }],
      ht: 83333,
      tva: 16667,
      ttc: 100000,
      categorie: null,
      avoirs: [],
      paiements: [
        { id: "p1", date: "2026-10-05", saisiLe: null, montant: 33333, moyen: "especes", numero: null, figees: null, methodeFigee: null },
        { id: "p2", date: "2026-10-12", saisiLe: null, montant: 33333, moyen: "especes", numero: null, figees: null, methodeFigee: null },
        { id: "p3", date: "2026-10-19", saisiLe: null, montant: 33334, moyen: "especes", numero: null, figees: null, methodeFigee: null },
      ],
    };
    const registreEnTrois = registreDesVentes([enTrois], OCTOBRE);
    const ecr = ecrituresDuDossier(entree({ ventes: registreEnTrois.periode, lignes: [], reglements: reglementsDuDossier([enTrois], OCTOBRE) }));
    assert.equal(tvaDuReleve(enTrois), 16667, "l'écran TVA solde la facture au centime");
    assert.equal(tvaRendueDue(ecr), 16667, "le FEC rend due une autre TVA que l'écran TVA");
    const enAttente = ecr.filter((x) => x.compte === "44574").reduce((s, x) => s + x.credit - x.debit, 0);
    assert.equal(enAttente, 0, "une facture soldée laisse de la TVA en attente");
  });

  await test("un virement plus grand que ce qui restait dû ne rend due que la TVA du règlement noté", () => {
    // Le client vire 1 000 € ; il ne restait que 900 € : le patron en note 900
    // (`montantANoter`), les 100 € de trop restent au crédit du client.
    const surpaye: FactureDuDossier = {
      numero: "F-2026-061",
      date: "2026-10-02",
      methode: "proportion", emiseLe: null,
      client: "M. Caron",
      chantier: null,
      parTaux: [{ taux: "20.00", ht: 75000, tva: 15000 }],
      ht: 75000,
      tva: 15000,
      ttc: 90000,
      categorie: null,
      avoirs: [],
      paiements: [{ id: "p9", date: "2026-10-09", saisiLe: null, montant: 90000, moyen: "virement", numero: null, figees: null, methodeFigee: null }],
    };
    const vir = ligne({ ref: "F-2026-061", jour: "2026-10-09", libelle: "VIR CARON", sens: "entree", ttc: 100000, cle: "clients", compte: "411", facture: reglementDe(surpaye, "p9"), justificatif: "facture-emise" });
    const ecr = ecrituresDuDossier(entree({ ventes: registreDesVentes([surpaye], OCTOBRE).periode, lignes: [vir], reglements: reglementsDuDossier([surpaye], OCTOBRE) }));
    assert.equal(tvaRendueDue(ecr), tvaDuReleve(surpaye));
    assert.equal(tvaRendueDue(ecr), 15000);
    assert.equal(ecr.filter((x) => x.compte === "411" && x.journal === "BQ").reduce((s, x) => s + x.credit, 0), 100000, "le client est crédité de tout ce qu'il a viré");
    assert.ok(ecrituresEquilibrees(ecr).ok);
  });

  await test("un virement dont le règlement a été retiré de la facture ne rend aucune TVA due", () => {
    const retire: FactureDuDossier = { numero: "F-2026-062", date: "2026-10-02", methode: "proportion", emiseLe: null, client: "M. Gilles", chantier: null, parTaux: [{ taux: "20.00", ht: 50000, tva: 10000 }], ht: 50000, tva: 10000, ttc: 60000, categorie: null, avoirs: [], paiements: [] };
    const vir = ligne({ ref: "F-2026-062", jour: "2026-10-09", libelle: "VIR GILLES", sens: "entree", ttc: 60000, cle: "clients", compte: "411", facture: reglementDe(retire, null), justificatif: "facture-emise" });
    const ecr = ecrituresDuDossier(entree({ ventes: registreDesVentes([retire], OCTOBRE).periode, lignes: [vir], reglements: reglementsDuDossier([retire], OCTOBRE) }));
    assert.equal(tvaRendueDue(ecr), tvaDuReleve(retire));
    assert.equal(tvaRendueDue(ecr), 0);
    assert.ok(ecrituresEquilibrees(ecr).ok);
  });

  // ─── Un paiement noté va partout : sa planche du 15 décembre 2026.
  // M. Durand paie 1 100 € (1 000 HT à 10 %). Selon le moyen noté, le
  // règlement entre par un autre compte ; la ligne de la banque qui l'apporte
  // le fait passer à la banque, et le règlement ne se compte qu'une fois.
  const durand = (moyen: FactureDuDossier["paiements"][number]["moyen"], numero: string | null = null): FactureDuDossier => ({
    numero: "F-2026-070",
    date: "2026-10-05",
    methode: "proportion", emiseLe: null,
    client: "M. Durand",
    chantier: null,
    parTaux: [{ taux: "10.00", ht: 100000, tva: 10000 }],
    ht: 100000,
    tva: 10000,
    ttc: 110000,
    categorie: null,
    avoirs: [],
    paiements: [{ id: "p70", date: "2026-10-10", saisiLe: null, montant: 110000, moyen, numero, figees: null, methodeFigee: null }],
  });
  const remise = (f: FactureDuDossier, libelle: string) =>
    ligne({ ref: "F-2026-070", jour: "2026-10-14", libelle, sens: "entree", ttc: 110000, cle: "clients", compte: "411", facture: reglementDe(f, "p70"), justificatif: "facture-emise" });
  const dossierDe = (f: FactureDuDossier, avecLaBanque: LigneComptable[]) =>
    ecrituresDuDossier(entree({ ventes: registreDesVentes([f], OCTOBRE).periode, lignes: avecLaBanque, reglements: reglementsDuDossier([f], OCTOBRE) }));
  const mouvements = (ecr: readonly EcritureFec[], journal: string) => ecr.filter((x) => x.journal === journal).map((x) => [x.date, x.compte, x.debit, x.credit]);

  await test("un chèque noté entre au 5112, avec son numéro, et sa TVA devient due le jour où il est reçu", () => {
    const f = durand("cheque", "1234567");
    const ecr = dossierDe(f, []);
    assert.deepEqual(mouvements(ecr, "BQ"), [
      ["2026-10-10", "5112", 110000, 0],
      ["2026-10-10", "411", 0, 110000],
      ["2026-10-10", "44574", 10000, 0],
      ["2026-10-10", "44571", 0, 10000],
    ]);
    assert.equal(ecr.find((x) => x.compte === "5112")?.lib, "Règlement par chèque n° 1234567, M. Durand");
    assert.equal(ecr.find((x) => x.compte === "5112")?.compteLib, "Chèques à encaisser");
    assert.ok(ecrituresEquilibrees(ecr).ok);
  });

  await test("sa remise à la banque le fait passer du 5112 au 512, sans payer une seconde fois", () => {
    const f = durand("cheque", "1234567");
    const ecr = dossierDe(f, [remise(f, "REMISE CHEQUE 1234567")]);
    const laRemise = ecr.filter((x) => x.lib === "REMISE CHEQUE 1234567").map((x) => [x.date, x.compte, x.debit, x.credit]);
    assert.deepEqual(laRemise, [
      ["2026-10-14", "512", 110000, 0],
      ["2026-10-14", "5112", 0, 110000],
    ]);
    const solde = (compte: string) => ecr.filter((x) => x.compte === compte).reduce((s, x) => s + x.debit - x.credit, 0);
    assert.equal(solde("5112"), 0, "le chèque remis reste à encaisser");
    assert.equal(solde("411"), 0, "le client a payé deux fois, ou pas du tout");
    assert.equal(tvaRendueDue(ecr), 10000, "la TVA est devenue due deux fois");
  });

  await test("une carte notée passe par le 5115 jusqu'à son versement", () => {
    const f = durand("carte");
    const ecr = dossierDe(f, [remise(f, "REMISE CB")]);
    assert.equal(ecr.find((x) => x.compte === "5115" && x.debit > 0)?.lib, "Règlement par carte, M. Durand");
    assert.deepEqual(
      ecr.filter((x) => x.lib === "REMISE CB").map((x) => [x.compte, x.debit, x.credit]),
      [
        ["512", 110000, 0],
        ["5115", 0, 110000],
      ]
    );
    assert.equal(ecr.filter((x) => x.compte === "5115").reduce((s, x) => s + x.debit - x.credit, 0), 0);
  });

  await test("un virement noté puis vu par la banque : une seule écriture, à sa date", () => {
    const f = durand("virement");
    const ecr = dossierDe(f, [remise(f, "VIR M DURAND")]);
    assert.deepEqual(mouvements(ecr, "BQ"), [
      ["2026-10-10", "512", 110000, 0],
      ["2026-10-10", "411", 0, 110000],
      ["2026-10-10", "44574", 10000, 0],
      ["2026-10-10", "44571", 0, 10000],
    ]);
    assert.equal(ecr.find((x) => x.compte === "512")?.lib, "Règlement par virement, M. Durand");
  });

  await test("un moyen non dit attend au 471, en opérations diverses, jusqu'à ce que la banque l'apporte", () => {
    for (const moyen of [null, "autre"] as const) {
      const f = durand(moyen);
      const ecr = dossierDe(f, [remise(f, "VIR DURAND")]);
      assert.deepEqual(mouvements(ecr, "OD").slice(0, 2), [
        ["2026-10-10", "471", 110000, 0],
        ["2026-10-10", "411", 0, 110000],
      ]);
      assert.equal(ecr.filter((x) => x.compte === "471").reduce((s, x) => s + x.debit - x.credit, 0), 0, "la banque ne vide pas le compte d'attente");
      assert.ok(ecrituresEquilibrees(ecr).ok);
    }
  });

  await test("le chèque soldé est lettré avec sa facture ; sa remise n'ajoute rien au client", () => {
    const f = durand("cheque", "1234567");
    const ecr = dossierDe(f, [remise(f, "REMISE CHEQUE 1234567")]);
    const client = ecr.filter((x) => x.compte === "411");
    assert.equal(client.length, 2, "la remise a touché le compte du client");
    assert.ok(client[0]!.lettre && client.every((x) => x.lettre === client[0]!.lettre));
  });

  await test("l'encaissé du dossier : chaque règlement, quel que soit son moyen, plus ce qu'une ligne apporte au-delà", () => {
    const f = durand("cheque", "1234567");
    const regles = reglementsDuDossier([f], OCTOBRE);
    assert.equal(encaisseDuDossier(regles, [remise(f, "REMISE CHEQUE 1234567")], []), 110000, "la remise est comptée avec son chèque");
    assert.equal(encaisseDuDossier(regles, [], []), 110000, "le chèque noté n'est pas encaissé tant que la banque ne l'a pas");
    const trop = { ...remise(f, "VIR DURAND"), ttc: 120000 };
    assert.equal(encaisseDuDossier(regles, [trop], []), 120000);
    assert.equal(surplusDeLaLigne(trop), 10000);
    assert.equal(surplusDeLaLigne(ligne({ ref: "F-2026-070", jour: "2026-10-14", libelle: "VIR", sens: "entree", ttc: 50000, cle: "clients", compte: "411", facture: reglementDe(f, null) })), 50000);
  });

  await test("un compte garde un seul intitulé ; le taux d'une TVA se lit sur sa ligne", () => {
    const ecr = ecrituresDuDossier(entree({}));
    const intitules = new Map<string, Set<string>>();
    for (const x of ecr) intitules.set(x.compte, (intitules.get(x.compte) ?? new Set()).add(x.compteLib));
    assert.deepEqual([...intitules].filter(([, i]) => i.size > 1).map(([c, i]) => `${c} : ${[...i].join(" / ")}`), []);
    assert.ok(!ecr.some((x) => x.compteLib.includes("%")), "un intitulé de compte porte un taux");
    assert.match(ecr.find((x) => x.journal === "VT" && x.compte === "44574")?.lib ?? "", /, TVA 20 %$/);
  });

  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  if (failed > 0) process.exit(1);
}

/** Les fichiers d'un ZIP, lus à la main : stockés ou gonflés. */
function entreesDuZip(octets: Uint8Array): Map<string, string> {
  const b = Buffer.from(octets);
  const sortie = new Map<string, string>();
  let i = 0;
  while (b.readUInt32LE(i) === 0x04034b50) {
    const methode = b.readUInt16LE(i + 8);
    const taille = b.readUInt32LE(i + 18);
    const lNom = b.readUInt16LE(i + 26);
    const lExtra = b.readUInt16LE(i + 28);
    const nom = b.subarray(i + 30, i + 30 + lNom).toString("utf8");
    const debut = i + 30 + lNom + lExtra;
    const brut = b.subarray(debut, debut + taille);
    sortie.set(nom, (methode === 8 ? inflateRawSync(brut) : brut).toString("utf8"));
    i = debut + taille;
  }
  return sortie;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
