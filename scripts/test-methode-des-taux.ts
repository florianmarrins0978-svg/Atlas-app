import assert from "node:assert/strict";
import Decimal from "decimal.js";
import {
  enAttenteDeReglement,
  entreesDuReleve,
  partsDeLAcompte,
  partsDesReglements,
  pourquoiDeLAcompte,
  type FacturePourTva,
  type Paiement,
  type TauxDeLaFacture,
} from "../src/lib/exigibilite-tva";
import { methodeDeLAcompte, methodeDeLaFacture, partsDAbordLePlusHaut, pourquoiCesTaux } from "../src/lib/methode-des-taux";
import { regrouperParPiece, type LigneDUnePiece } from "../src/lib/tva-par-taux";
import { lignesDeLaFactureDAcompte } from "../src/lib/facture-d-acompte";
import { enEuros } from "../src/lib/euros";
import { phraseDeLaMethode, reglementDe, type FactureDuDossier } from "../src/lib/dossier-du-comptable";
import type { CeQueLOnFacture } from "../src/lib/cadre-de-facturation";

// **D'ABORD LE TAUX LE PLUS HAUT** — sa décision du 27 décembre 2026, sur la
// planche `appli/soignee/tva-acomptes-a-part.html` : « Une facture à deux taux
// je choisis la D / Et pour les accompte je veux que tu fasse aussi la D »,
// puis « Oui code la D avec le réglage ».
//
// Ce que cette suite tient, sans base :
//   1. chaque taux retombe au centime sur ce que la pièce porte, quel que soit
//      l'ordre et le nombre des règlements ;
//   2. la TVA n'est jamais en retard sur la proportion : la part au taux le
//      plus haut part la première ;
//   3. le règlement qui solde régularise, un taux négatif compris, quand un
//      acompte en avait pris plus que la facture n'en porte ;
//   4. une pièce à un seul taux donne exactement ce que donnait la proportion ;
//   5. les mots de la planche, et la facture d'acompte qui nomme sa part.
//
// Les montants sont ceux du cas de la planche : la salle de bains de Garnier,
// un meuble vasque à 20 % (600 € HT) et la pose à 10 % (900 € HT).

let echecs = 0;
function cas(nom: string, verifier: () => void): void {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const SALLE_DE_BAINS = [
  { taux: "20.00", ht: "600.00", tva: "120.00" },
  { taux: "10.00", ht: "900.00", tva: "90.00" },
];
const FACTURE: FacturePourTva = { dateEmission: "2026-12-05", totalHt: "1500.00", totalTva: "210.00", totalTtc: "1710.00", avoirs: [] };
const D: TauxDeLaFacture = { methode: "taux_haut", categories: SALLE_DE_BAINS };
const PROPORTION: TauxDeLaFacture = { methode: "proportion", categories: SALLE_DE_BAINS };

const somme = (xs: readonly { tva: string }[]) => xs.reduce((s, x) => s.plus(x.tva), new Decimal(0)).toFixed(2);
const auTaux = (parts: readonly { taux: string; ht: string; tva: string }[][], taux: string) =>
  parts
    .flat()
    .filter((p) => new Decimal(p.taux).equals(new Decimal(taux)))
    .reduce((s, p) => ({ ttc: s.ttc.plus(p.ht).plus(p.tva), tva: s.tva.plus(p.tva) }), { ttc: new Decimal(0), tva: new Decimal(0) });

console.log("\n=== Le partage, d'abord au taux le plus haut ===");

cas("513 € vont à la part à 20 %, puis chaque taux retombe au centime", () => {
  const parts = partsDAbordLePlusHaut(SALLE_DE_BAINS, ["513.00", "500.00", "697.00"], true);
  assert.deepEqual(parts[0], [{ taux: "20.00", ht: "427.50", tva: "85.50" }]);
  // Le deuxième finit la part à 20 % (207 €, sa TVA exacte de 34,50 €), puis commence la suivante.
  assert.deepEqual(parts[1], [
    { taux: "20.00", ht: "172.50", tva: "34.50" },
    { taux: "10.00", ht: "266.36", tva: "26.64" },
  ]);
  assert.deepEqual(parts[2], [{ taux: "10.00", ht: "633.64", tva: "63.36" }]);
  assert.equal(auTaux(parts, "20.00").tva.toFixed(2), "120.00");
  assert.equal(auTaux(parts, "10.00").tva.toFixed(2), "90.00");
  assert.equal(auTaux(parts, "20.00").ttc.plus(auTaux(parts, "10.00").ttc).toFixed(2), "1710.00");
});

cas("au hasard des montants, chaque taux retombe sur la facture, et jamais en retard", () => {
  // Un générateur fixe : la suite rejoue les mêmes cas à chaque passage.
  let graine = 7;
  const auHasard = () => (graine = (graine * 48271) % 2147483647) / 2147483647;
  for (let n = 0; n < 300; n++) {
    const coupes = Array.from({ length: 1 + Math.floor(auHasard() * 4) }, () => auHasard());
    const total = coupes.reduce((a, b) => a + b, 0);
    let reste = 171000;
    const montants = coupes.map((c, k) => {
      const m = k === coupes.length - 1 ? reste : Math.max(1, Math.round((171000 * c) / total));
      reste -= m;
      return m;
    });
    if (reste !== 0 || montants.some((m) => m <= 0)) continue;
    const paiements: Paiement[] = montants.map((m, k) => ({ date: `2026-12-${String(10 + k).padStart(2, "0")}`, montant: (m / 100).toFixed(2) }));
    const d = partsDesReglements(FACTURE, paiements, D);
    const p = partsDesReglements(FACTURE, paiements, PROPORTION);
    assert.equal(somme(d), "210.00", `${montants} : la TVA des règlements vaut ${somme(d)}`);
    assert.equal(auTaux(d.map((x) => [...x.parts!]), "20.00").tva.toFixed(2), "120.00");
    assert.equal(auTaux(d.map((x) => [...x.parts!]), "10.00").tva.toFixed(2), "90.00");
    let cumulD = new Decimal(0);
    let cumulP = new Decimal(0);
    d.forEach((x, k) => {
      cumulD = cumulD.plus(x.tva);
      cumulP = cumulP.plus(p[k]!.tva);
      assert.ok(cumulD.greaterThanOrEqualTo(cumulP.minus("0.01")), `${montants} : en retard au règlement ${k + 1} (${cumulD} contre ${cumulP})`);
    });
  }
});

cas("une facture à un seul taux donne exactement ce que donnait la proportion", () => {
  const seul: TauxDeLaFacture = { methode: "taux_haut", categories: [{ taux: "20.00", ht: "1200.00", tva: "240.00" }] };
  const facture: FacturePourTva = { dateEmission: "2026-12-05", totalHt: "1200.00", totalTva: "240.00", totalTtc: "1440.00", avoirs: [] };
  const paiements = [
    { date: "2026-12-10", montant: "480.00" },
    { date: "2026-12-11", montant: "480.00" },
    { date: "2026-12-12", montant: "480.00" },
  ];
  assert.deepEqual(partsDesReglements(facture, paiements, seul), partsDesReglements(facture, paiements, { ...seul, methode: "proportion" }));
});

cas("les acomptes ont fini la part à 20 % : le solde va tout entier à 10 %, et non à proportion de la facture", () => {
  // Trouvé par `test-methode-des-taux-db.ts` : il ne restait qu'un taux à
  // payer, et le solde retombait sur la proportion de toute la facture.
  const acomptes: Paiement[] = [
    { date: "2026-11-03", montant: "513.00", figees: [{ taux: "20.00", ht: "427.50", tva: "85.50" }] },
    { date: "2026-11-20", montant: "500.00", figees: [{ taux: "20.00", ht: "172.50", tva: "34.50" }, { taux: "10.00", ht: "266.36", tva: "26.64" }] },
  ];
  const [, , solde] = partsDesReglements(FACTURE, [...acomptes, { date: "2026-12-10", montant: "697.00" }], D);
  assert.deepEqual(solde!.parts, [{ taux: "10.00", ht: "633.64", tva: "63.36" }]);
  const [, , avant] = partsDesReglements(FACTURE, [...acomptes, { date: "2026-12-10", montant: "300.00" }], D);
  assert.deepEqual(avant!.parts, [{ taux: "10.00", ht: "272.73", tva: "27.27" }]);
});

cas("une facture émise à proportion après un acompte payé d'abord à 20 % finit dans le même ordre", () => {
  // Il revient à la proportion (sa comptable refuse) quand un acompte est déjà
  // reçu : partagé à proportion de toute la facture, le solde laisserait le
  // 20 % à 156,64 € de TVA pour 120 € imprimés.
  assert.equal(methodeDeLaFacture("proportion", ["taux_haut"]), "taux_haut");
  assert.equal(methodeDeLaFacture("proportion", ["proportion"]), "proportion");
  // Un acompte sans le mot a été figé à proportion : un devis à un taux, ou reçu avant ce réglage.
  assert.equal(methodeDeLAcompte({}), "proportion");
  assert.equal(methodeDeLAcompte({ methode: "taux_haut" }), "taux_haut");
  assert.equal(methodeDeLaFacture("taux_haut", []), "taux_haut");
  const acompte: Paiement = { date: "2026-11-03", montant: "513.00", figees: [{ taux: "20.00", ht: "427.50", tva: "85.50" }] };
  const taux: TauxDeLaFacture = { methode: methodeDeLaFacture("proportion", ["taux_haut"]), categories: SALLE_DE_BAINS };
  const tout = partsDesReglements(FACTURE, [acompte, { date: "2026-12-10", montant: "1197.00" }], taux);
  assert.equal(auTaux(tout.map((x) => [...x.parts!]), "20.00").tva.toFixed(2), "120.00");
  assert.equal(auTaux(tout.map((x) => [...x.parts!]), "10.00").tva.toFixed(2), "90.00");
});

cas("à proportion, rien ne change : les parts restent à la pièce, d'un seul arrondi", () => {
  const p = partsDesReglements(FACTURE, [{ date: "2026-12-10", montant: "513.00" }], PROPORTION);
  assert.equal(p[0]!.parts, null);
  assert.equal(p[0]!.tva, "63.00");
});

console.log("\n=== L'acompte, d'abord au taux le plus haut ===");

const DEVIS = { totalTtc: "1710.00", parTaux: SALLE_DE_BAINS };

cas("un acompte de 513 € paie la part à 20 % du devis, et le garde écrit", () => {
  const fige = partsDeLAcompte("513.00", DEVIS, "taux_haut", [])!;
  assert.deepEqual(fige.parts, [{ taux: "20.00", ht: "427.50", tva: "85.50" }]);
  assert.equal(fige.methode, "taux_haut");
  assert.deepEqual(fige.devisParTaux, SALLE_DE_BAINS);
});

cas("le deuxième acompte prend ce qui reste à 20 %, puis passe à 10 %", () => {
  const premier = partsDeLAcompte("513.00", DEVIS, "taux_haut", [])!.parts;
  const second = partsDeLAcompte("500.00", DEVIS, "taux_haut", [premier])!.parts;
  assert.deepEqual(second, [
    { taux: "20.00", ht: "172.50", tva: "34.50" },
    { taux: "10.00", ht: "266.36", tva: "26.64" },
  ]);
});

cas("un devis à un seul taux garde le chemin de toujours, sans méthode écrite", () => {
  const seul = { totalTtc: "1440.00", parTaux: [{ taux: "20.00", ht: "1200.00", tva: "240.00" }] };
  assert.deepEqual(partsDeLAcompte("500.00", seul, "taux_haut", []), partsDeLAcompte("500.00", seul, "proportion", []));
  assert.equal("methode" in partsDeLAcompte("500.00", seul, "taux_haut", [])!, false);
});

cas("sa facture d'acompte nomme la part qu'il paie", () => {
  const fige = partsDeLAcompte("513.00", DEVIS, "taux_haut", [])!;
  assert.deepEqual(
    lignesDeLaFactureDAcompte({ devis: "2026-000005", travaux: null }, fige).map((l) => l.libelle),
    ["Acompte sur la part à 20 % du devis n° 2026-000005"]
  );
  // Sans devis (migration 0274), la part se nomme sur les travaux.
  assert.deepEqual(
    lignesDeLaFactureDAcompte({ devis: null, travaux: "Pose de la terrasse" }, fige).map((l) => l.libelle),
    ["Acompte sur la part à 20 % des travaux : Pose de la terrasse"]
  );
  const proportion = partsDeLAcompte("513.00", DEVIS, "proportion", [])!;
  assert.deepEqual(
    lignesDeLaFactureDAcompte({ devis: "2026-000005", travaux: null }, proportion).map((l) => l.libelle),
    ["Acompte sur le devis n° 2026-000005, TVA 20 %", "Acompte sur le devis n° 2026-000005, TVA 10 %"]
  );
});

console.log("\n=== La facture qui suit des acomptes payés d'abord au taux le plus haut ===");

// Le devis portait 720 € à 20 % ; la facture n'en porte plus que 300 €
// (un meuble retiré). L'acompte de 513 € a donc déclaré trop de 20 %.
const FACTURE_REDUITE: FacturePourTva = { dateEmission: "2026-12-20", totalHt: "1150.00", totalTva: "140.00", totalTtc: "1290.00", avoirs: [] };
const REDUITE: TauxDeLaFacture = {
  methode: "taux_haut",
  categories: [
    { taux: "20.00", ht: "250.00", tva: "50.00" },
    { taux: "10.00", ht: "900.00", tva: "90.00" },
  ],
};
const ACOMPTE_D: Paiement = { date: "2026-12-10", montant: "513.00", figees: [{ taux: "20.00", ht: "427.50", tva: "85.50" }] };

cas("le règlement qui solde régularise : la part à 20 % revient en négatif", () => {
  const [, avant, solde] = partsDesReglements(
    FACTURE_REDUITE,
    [ACOMPTE_D, { date: "2026-12-22", montant: "400.00" }, { date: "2026-12-28", montant: "377.00" }],
    REDUITE
  );
  assert.deepEqual(avant!.parts, [{ taux: "10.00", ht: "363.64", tva: "36.36" }]);
  assert.deepEqual(solde!.parts, [
    { taux: "20.00", ht: "-177.50", tva: "-35.50" },
    { taux: "10.00", ht: "536.36", tva: "53.64" },
  ]);
  const tout = partsDesReglements(FACTURE_REDUITE, [ACOMPTE_D, { date: "2026-12-22", montant: "400.00" }, { date: "2026-12-28", montant: "377.00" }], REDUITE);
  assert.equal(somme(tout), "140.00");
});

cas("aux débits, l'émission déclare chaque taux moins ce que l'acompte a pris, négatif compris", () => {
  const [, emission] = entreesDuReleve(FACTURE_REDUITE, [ACOMPTE_D], "debits", REDUITE);
  assert.equal(emission!.tva, "54.50");
  assert.deepEqual(emission!.repartition, {
    parts: [
      { taux: "20.00", ht: "-177.50", tva: "-35.50" },
      { taux: "10.00", ht: "900.00", tva: "90.00" },
    ],
  });
});

cas("ce qui attend est la TVA de la facture moins ce que ses règlements ont déclaré", () => {
  const attente = enAttenteDeReglement([{ facture: FACTURE, paiements: [{ date: "2026-12-10", montant: "513.00" }], taux: D, regime: "encaissements" }]);
  assert.equal(attente.ttc, "1197.00");
  assert.equal(attente.tva, "124.50");
  const avant = enAttenteDeReglement([{ facture: FACTURE, paiements: [{ date: "2026-12-10", montant: "513.00" }], taux: PROPORTION, regime: "encaissements" }]);
  assert.equal(avant.tva, "147.00");
});

console.log("\n=== La page par taux lit les parts que la règle a comptées ===");

const ligne = (l: Partial<LigneDUnePiece> & Pick<LigneDUnePiece, "totalTva" | "totalTtc" | "repartition">): LigneDUnePiece => ({
  factureId: "f1",
  numeroCommercial: "F2026-000010",
  motif: "paiement",
  dateEmission: "2026-12-10",
  ...l,
});

cas("une facture payée d'abord au taux le plus haut retombe sur ses taux, au centime", () => {
  const entrees = entreesDuReleve(
    FACTURE,
    [
      { date: "2026-12-10", montant: "513.00" },
      { date: "2026-12-15", montant: "500.00" },
      { date: "2026-12-20", montant: "697.00" },
    ],
    "encaissements",
    D
  );
  const [piece] = regrouperParPiece(entrees.map((e) => ligne({ dateEmission: e.date, totalTva: e.tva, totalTtc: e.ttc, repartition: e.repartition })));
  assert.deepEqual(piece!.parts, [
    { taux: "20.00", tva: "120.00", ttc: "720.00" },
    { taux: "10.00", tva: "90.00", ttc: "990.00" },
  ]);
});

cas("une régularisation négative reste négative à son taux", () => {
  const [piece] = regrouperParPiece([
    ligne({ totalTva: "18.14", totalTtc: "377.00", repartition: { parts: [{ taux: "20.00", ht: "-177.50", tva: "-35.50" }, { taux: "10.00", ht: "536.36", tva: "53.64" }] } }),
  ]);
  assert.deepEqual(piece!.parts, [
    { taux: "20.00", tva: "-35.50", ttc: "-213.00" },
    { taux: "10.00", tva: "53.64", ttc: "590.00" },
  ]);
});

cas("l'argent reçu en trop va au taux le plus haut, sans TVA", () => {
  const [piece] = regrouperParPiece([ligne({ totalTva: "20.00", totalTtc: "150.00", repartition: { parts: [{ taux: "20.00", ht: "100.00", tva: "20.00" }] } })]);
  assert.deepEqual(piece!.parts, [{ taux: "20.00", tva: "20.00", ttc: "150.00" }]);
});

console.log("\n=== Pourquoi ce règlement a ces taux : les mots de la planche ===");

const parts = (...xs: [string, string][]) => xs.map(([taux, ttc]) => ({ taux, ttc }));

cas("à proportion, la part de chaque taux de la facture", () => {
  assert.equal(
    pourquoiCesTaux({ methode: "proportion", piece: "facture", qui: "reglement", categories: SALLE_DE_BAINS, parts: [], solde: false }),
    "Un règlement paie toute la facture, à proportion de ses taux : 42 % à 20 %, 58 % à 10 %."
  );
});

cas("à proportion de trois taux égaux, les parts dites font 100 %", () => {
  const TROIS_TAUX = [
    { taux: "20.00", ht: "100.00", tva: "20.00" },
    { taux: "10.00", ht: "109.09", tva: "10.91" },
    { taux: "5.50", ht: "113.74", tva: "6.26" },
  ];
  assert.equal(
    pourquoiCesTaux({ methode: "proportion", piece: "facture", qui: "reglement", categories: TROIS_TAUX, parts: [], solde: false }),
    "Un règlement paie toute la facture, à proportion de ses taux : 34 % à 20 %, 33 % à 10 %, 33 % à 5,5 %."
  );
});

cas("d'abord au taux le plus haut, les trois cas de la planche", () => {
  const dAbord = (p: { taux: string; ttc: string }[]) => pourquoiCesTaux({ methode: "taux_haut", piece: "facture", qui: "reglement", categories: SALLE_DE_BAINS, parts: p, solde: false });
  assert.equal(dAbord(parts(["20.00", "513.00"])), `Il va à la part à 20 % de la facture (${enEuros("720.00")}), payée en premier.`);
  assert.equal(dAbord(parts(["20.00", "207.00"], ["10.00", "293.00"])), `Il finit la part à 20 % de la facture (${enEuros("720.00")}), payée en premier, puis commence la suivante.`);
  assert.equal(dAbord(parts(["10.00", "697.00"])), "La part à 20 % de la facture est déjà payée : il va à la part à 10 %.");
  assert.equal(dAbord(parts(["20.00", "-213.00"], ["10.00", "990.00"])), "Il solde la facture, taux par taux.");
});

cas("une pièce à un seul taux n'a rien à expliquer", () => {
  assert.equal(pourquoiCesTaux({ methode: "taux_haut", piece: "facture", qui: "reglement", categories: [SALLE_DE_BAINS[0]!], parts: parts(["20.00", "100.00"]), solde: false }), null);
});

cas("le règlement qui solde finit toutes les parts : il n'en commence aucune", () => {
  // Trouvé par la revue du lot : payée d'un coup, ou finie par un dernier
  // règlement qui prend le reste des deux taux, la facture disait « il finit
  // la part à 20 %, puis commence la suivante », alors qu'il n'y en a plus.
  const D: TauxDeLaFacture = { methode: "taux_haut", categories: SALLE_DE_BAINS };
  const pourquoi = (montants: string[]) =>
    entreesDuReleve(FACTURE, montants.map((montant, k) => ({ date: `2026-12-${String(10 + k)}`, montant })), "encaissements", D).map((e) => e.pourquoi);
  assert.deepEqual(pourquoi(["1710.00"]), ["Il solde la facture, taux par taux."]);
  assert.deepEqual(pourquoi(["500.00", "1210.00"]), [
    `Il va à la part à 20 % de la facture (${enEuros("720.00")}), payée en premier.`,
    "Il solde la facture, taux par taux.",
  ]);
  // Le dernier qui ne paie plus qu'un taux garde sa phrase : elle dit pourquoi ce taux.
  assert.deepEqual(pourquoi(["800.00", "910.00"]), [
    `Il finit la part à 20 % de la facture (${enEuros("720.00")}), payée en premier, puis commence la suivante.`,
    "La part à 20 % de la facture est déjà payée : il va à la part à 10 %.",
  ]);
});

cas("l'acompte dit la part du devis qu'il paie", () => {
  const fige = partsDeLAcompte("513.00", DEVIS, "taux_haut", [])!;
  assert.equal(pourquoiDeLAcompte({ devis: "2026-000005", client: null, ...fige }), `Il va à la part à 20 % du devis (${enEuros("720.00")}), payée en premier.`);
  const proportion = partsDeLAcompte("513.00", DEVIS, "proportion", [])!;
  assert.equal(pourquoiDeLAcompte({ devis: "2026-000005", client: null, ...proportion }), "Un acompte paie tout le devis, à proportion de ses taux : 42 % à 20 %, 58 % à 10 %.");
  // Sans devis (migration 0274), sa pièce est la facture où il est posé : un acompte, pas un règlement.
  const sansDevis = { devis: null, factureDAcompte: "F2026-000017", client: null };
  assert.equal(pourquoiDeLAcompte({ ...sansDevis, ...fige }), `Il va à la part à 20 % de la facture (${enEuros("720.00")}), payée en premier.`);
  assert.equal(pourquoiDeLAcompte({ ...sansDevis, ...proportion }), "Un acompte paie toute la facture, à proportion de ses taux : 42 % à 20 %, 58 % à 10 %.");
});

// Sa réponse « A » du 27 décembre 2026 : le registre des ventes du dossier le
// dit, seulement quand une pièce du registre a payé d'abord le taux le plus haut.
// Ce qu'un règlement a payé ainsi vient de la règle de l'écran TVA
// (`partsDesReglements`), par `reglementDe` : aucun second calcul.
cas("un règlement dit s'il a payé d'abord le taux le plus haut, comme la règle de l'écran TVA l'a partagé", () => {
  const paiement = (id: string, montant: number, fige: Pick<FactureDuDossier["paiements"][number], "figees" | "methodeFigee"> = { figees: null, methodeFigee: null }) =>
    ({ id, date: `2026-12-1${id.length}`, saisiLe: null, montant, moyen: "virement" as const, numero: null, ...fige });
  const facture = (methode: "proportion" | "taux_haut", paiements: FactureDuDossier["paiements"], avoirs: FactureDuDossier["avoirs"] = []): FactureDuDossier => ({
    numero: "F2026-000002",
    date: "2026-12-02",
    client: "Mme Garnier",
    chantier: null,
    parTaux: [{ taux: "20.00", ht: 60000, tva: 12000 }, { taux: "10.00", ht: 90000, tva: 9000 }],
    methode,
    categorie: null,
    ht: 150000,
    tva: 21000,
    ttc: 171000,
    emiseLe: null,
    avoirs,
    paiements,
  });
  const dAbord = (f: FactureDuDossier, id: string) => reglementDe(f, id).dAbordLePlusHaut;
  assert.equal(dAbord(facture("taux_haut", [paiement("r", 50000)]), "r"), true, "500 € sur 1 710 € vont d'abord à 20 %");
  assert.equal(dAbord(facture("taux_haut", [paiement("r", 171000)]), "r"), false, "payée seule d'un coup, chaque part l'est, comme à proportion");
  const enDeux = facture("taux_haut", [paiement("r", 50000), paiement("rr", 121000)]);
  assert.deepEqual([dAbord(enDeux, "r"), dAbord(enDeux, "rr")], [true, true], "le solde paie ce qui reste à chaque taux");
  assert.equal(dAbord(facture("proportion", [paiement("r", 50000)]), "r"), false);
  const avoirDuDix = { numero: "AV2026-000001", date: "2026-12-05", saisiLe: null, parTaux: [{ taux: "10.00", ht: 90000, tva: 9000 }], ht: 90000, tva: 9000, ttc: 99000 };
  assert.equal(dAbord(facture("taux_haut", [paiement("r", 30000)], [avoirDuDix]), "r"), false, "l'avoir a retiré le taux à 10 % : il ne reste qu'un taux, rien ne se partage");
  const fige = [{ taux: "20.00", ht: "427.50", tva: "85.50" }];
  assert.equal(dAbord(facture("taux_haut", [paiement("a", 51300, { figees: fige, methodeFigee: "taux_haut" })]), "a"), true, "l'acompte garde la méthode du jour reçu");
  assert.equal(dAbord(facture("taux_haut", [paiement("a", 51300, { figees: fige, methodeFigee: "proportion" })]), "a"), false, "un acompte figé à proportion, sur une facture émise ensuite d'abord au taux le plus haut");
  assert.equal(reglementDe(facture("taux_haut", [paiement("r", 50000)]), null).dAbordLePlusHaut, false, "retiré de la facture, il ne paie rien");
});

cas("le registre dit la méthode seulement quand une pièce du registre a payé d'abord le taux le plus haut", () => {
  const ce = (dAbordLePlusHaut: boolean, categorie: CeQueLOnFacture | null = null) => ({ numero: "F2026-000002", client: "Mme Garnier", tvaDue: 0, dAbordLePlusHaut, paiement: null, categorie });
  const acompte = (d: boolean) => ({ acompte: { ht: 42750, tva: 8550 }, facture: ce(d) });
  const reglement = (d: boolean, categorie: CeQueLOnFacture | null = null) => ({ acompte: null, facture: ce(d, categorie) });
  const phrase = (
    exigibilite: "encaissements" | "debits",
    reglements: Parameters<typeof phraseDeLaMethode>[0]["reglements"],
    facturesDAcompte: { dAbordLePlusHaut: boolean }[] = [],
    franchise = false,
    vousFacturez: CeQueLOnFacture | null = null
  ) => phraseDeLaMethode({ exigibilite, vousFacturez, franchise, reglements, facturesDAcompte });
  const ENCAISSEMENTS = "Un acompte ou un règlement paie d'abord la part au taux le plus haut, puis la suivante.";
  const DEBITS = "Un acompte paie d'abord la part au taux le plus haut, puis la suivante.";
  assert.equal(phrase("encaissements", [acompte(true)]), ENCAISSEMENTS);
  assert.equal(phrase("debits", [acompte(true)]), DEBITS);
  assert.equal(phrase("encaissements", [acompte(false)]), null, "un acompte figé à proportion fait parler le registre");
  assert.equal(phrase("encaissements", [reglement(true)]), ENCAISSEMENTS);
  assert.equal(phrase("debits", [reglement(true)]), null, "aux débits, un règlement ne partage rien");
  assert.equal(phrase("encaissements", [reglement(false)]), null);
  // Une facture d'acompte faite dans le dossier, son acompte reçu dans un dossier d'avant.
  assert.equal(phrase("encaissements", [], [{ dAbordLePlusHaut: true }]), ENCAISSEMENTS);
  assert.equal(phrase("debits", [], [{ dAbordLePlusHaut: true }]), DEBITS);
  assert.equal(phrase("debits", [], [{ dAbordLePlusHaut: false }]), null);
  assert.equal(phrase("encaissements", [acompte(true), reglement(true)], [{ dAbordLePlusHaut: true }], true), null, "en franchise, il n'y a pas de TVA à partager");
  assert.equal(phrase("encaissements", []), null);
  // Le régime de chaque facture (sa réponse A du 27 décembre 2026) : la TVA
  // d'une vente est due à sa facture, son règlement ne partage rien.
  assert.equal(phrase("encaissements", [reglement(true, "biens")], [], false, "les_deux"), null, "le règlement d'une vente a fait parler le registre");
  assert.equal(phrase("encaissements", [reglement(true, "prestations")], [], false, "les_deux"), ENCAISSEMENTS);
  assert.equal(phrase("encaissements", [acompte(true)], [], false, "biens"), DEBITS, "chez qui ne vend que des biens, le registre promet un règlement qui partage");
  // Une prestation d'avant qu'il ne vende plus que des biens : son règlement a partagé.
  assert.equal(phrase("encaissements", [reglement(true, "prestations")], [], false, "biens"), ENCAISSEMENTS);
});

if (echecs > 0) {
  console.error(`\n❌ ${echecs} vérification(s) en échec.`);
  process.exit(1);
}
console.log("\n✅ Toutes les vérifications passent.");
