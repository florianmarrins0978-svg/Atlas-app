import assert from "node:assert/strict";
import Decimal from "decimal.js";
import {
  dansLaPeriode,
  dontLaTvaAttend,
  enAttenteDeReglement,
  entreesDuReleve,
  etatPaiement,
  refusDuMontant,
  refusDuPaiement,
  regimeDeCeQuiEstFacture,
  resteDu,
  totalRegle,
  partsDeLAcompte,
  partsDesReglements,
  phraseDesAcomptesEnAttente,
  ecartDesAcomptes,
  type FacturePourTva,
  type Paiement,
  type TauxDeLaFacture,
} from "../src/lib/exigibilite-tva";

// **« Est-ce qu'il y a une possibilité pour que la facture rentre au relevé de
// TVA seulement une fois que le client m'a payé ? »** — le patron, le 14 août
// 2026. Puis : *« elle arrive dans un endroit en attente, et lorsque j'ai reçu
// le paiement, je clique sur valider et boum. »*
//
// **Ce que cette suite tient est ce qui part à l'administration.** Aucun autre
// module de ce dépôt n'a cette qualité-là : une erreur ici ne se voit pas sur un
// écran, elle se voit sur une déclaration de TVA, des mois plus tard, et c'est
// le patron qui la paie.
//
//   1. **le régime décide de la date**, et de rien d'autre ;
//   2. **un acompte n'apporte que SA part de TVA** — au prorata du TTC. Ni
//      tout, ni rien : 500 € sur 1 440 € apportent 83,33 € et non 240 € ;
//   3. **les centimes ne se perdent pas.** Trois acomptes arrondis chacun de
//      leur côté ne tombent pas sur le total ; la somme des lignes du relevé
//      doit valoir la facture, au centime ;
//   4. **un montant qui dépasse est REFUSÉ**, avec sa phrase — sinon le relevé
//      porterait plus de TVA que la facture n'en contient.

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

/** La facture qui sert d'exemple à tout le projet : 1 200 € HT, 20 % de TVA. */
const FACTURE: FacturePourTva = {
  dateEmission: "2026-08-05",
  totalHt: "1200.00",
  totalTva: "240.00",
  totalTtc: "1440.00",
  avoirs: [],
};

/** Ses taux : tout à 20 %, partagé à proportion comme avant le réglage de la migration 0268. */
const A_20: TauxDeLaFacture = { methode: "proportion", categories: [{ taux: "20.00", ht: "1200.00", tva: "240.00" }] };

console.log("\n=== Le régime décide de la date, et de rien d'autre ===");

cas("aux débits, la facture entre entière le jour de son émission", () => {
  const entrees = entreesDuReleve(FACTURE, [], "debits", A_20);
  assert.equal(entrees.length, 1);
  assert.equal(entrees[0].date, "2026-08-05");
  assert.equal(entrees[0].tva, "240.00");
  assert.equal(entrees[0].motif, "emission");
});

cas("aux débits, les règlements ne changent RIEN", () => {
  // C'est tout le sujet de sa question : sous ce régime, payer ou ne pas payer
  // ne déplace pas un centime de TVA.
  const avec = entreesDuReleve(FACTURE, [{ date: "2026-09-20", montant: "1440.00" }], "debits", A_20);
  assert.deepEqual(avec, entreesDuReleve(FACTURE, [], "debits", A_20));
});

cas("AUX ENCAISSEMENTS, UNE FACTURE IMPAYÉE N'APPORTE RIEN", () => {
  // La demande, en une ligne.
  assert.deepEqual(entreesDuReleve(FACTURE, [], "encaissements", A_20), []);
});

cas("payée en entier, elle entre à la date du RÈGLEMENT", () => {
  const entrees = entreesDuReleve(FACTURE, [{ date: "2026-10-02", montant: "1440.00" }], "encaissements", A_20);
  assert.equal(entrees.length, 1);
  assert.equal(entrees[0].date, "2026-10-02", "la date d'émission a été retenue au lieu de celle du paiement");
  assert.equal(entrees[0].tva, "240.00");
  assert.equal(entrees[0].motif, "paiement");
});

cas("un règlement d'octobre ne tombe pas dans le trimestre de l'émission", () => {
  // Le cas qui coûte de l'argent : facturé en août, payé en octobre. La TVA
  // appartient au 4e trimestre, pas au 3e.
  const [entree] = entreesDuReleve(FACTURE, [{ date: "2026-10-02", montant: "1440.00" }], "encaissements", A_20);
  assert.equal(dansLaPeriode(entree, "2026-07-01", "2026-09-30"), false);
  assert.equal(dansLaPeriode(entree, "2026-10-01", "2026-12-31"), true);
});

console.log("\n=== Un acompte n'apporte que SA part de TVA ===");

cas("500 € sur 1 440 € apportent 83,33 € de TVA — ni 240, ni zéro", () => {
  const [entree] = entreesDuReleve(FACTURE, [{ date: "2026-08-20", montant: "500.00" }], "encaissements", A_20);
  assert.equal(entree.tva, "83.33", `l'acompte a apporté ${entree.tva} € de TVA`);
  assert.equal(entree.ht, "416.67");
  assert.equal(entree.ttc, "500.00");
});

cas("LES CENTIMES NE SE PERDENT PAS : trois acomptes retombent sur la facture", () => {
  // **Le contrôle qui protège la déclaration.** Trois tiers de 1 440 € arrondis
  // chacun de leur côté donnent 239,99 € ou 240,01 € de TVA. Le relevé ne
  // tomberait plus sur la facture, et personne ne saurait expliquer l'écart.
  const acomptes: Paiement[] = [
    { date: "2026-08-20", montant: "480.00" },
    { date: "2026-09-10", montant: "480.00" },
    { date: "2026-10-05", montant: "480.00" },
  ];
  const entrees = entreesDuReleve(FACTURE, acomptes, "encaissements", A_20);
  assert.equal(entrees.length, 3);
  const somme = (champ: "ht" | "tva" | "ttc") =>
    entrees.reduce((a, e) => a.plus(new Decimal(e[champ])), new Decimal(0)).toFixed(2);
  assert.equal(somme("tva"), "240.00", `la somme des TVA vaut ${somme("tva")} au lieu de 240,00`);
  assert.equal(somme("ht"), "1200.00");
  assert.equal(somme("ttc"), "1440.00");
});

cas("des tiers qui ne tombent pas rond retombent quand même juste", () => {
  const facture: FacturePourTva = { dateEmission: "2026-01-05", totalHt: "100.00", totalTva: "20.00", totalTtc: "120.00", avoirs: [] };
  const entrees = entreesDuReleve(
    facture,
    [
      { date: "2026-01-10", montant: "40.00" },
      { date: "2026-01-20", montant: "40.00" },
      { date: "2026-01-30", montant: "40.00" },
    ],
    "encaissements", A_20);
  const tva = entrees.reduce((a, e) => a.plus(new Decimal(e.tva)), new Decimal(0)).toFixed(2);
  assert.equal(tva, "20.00", `la somme des TVA vaut ${tva}`);
});

cas("les règlements se lisent dans l'ordre des dates, pas de la saisie", () => {
  // Il note le solde avant l'acompte, un soir de rattrapage : c'est la date qui
  // décide de la période, jamais l'ordre de saisie.
  const entrees = entreesDuReleve(
    FACTURE,
    [
      { date: "2026-10-05", montant: "940.00" },
      { date: "2026-08-20", montant: "500.00" },
    ],
    "encaissements", A_20);
  assert.deepEqual(entrees.map((e) => e.date), ["2026-08-20", "2026-10-05"]);
});

console.log("\n=== Ce qui reste dû, et où en est la facture ===");

cas("le reste dû se calcule, et ne devient jamais négatif", () => {
  assert.equal(resteDu(FACTURE, []), "1440.00");
  assert.equal(resteDu(FACTURE, [{ date: "2026-08-20", montant: "500.00" }]), "940.00");
  assert.equal(resteDu(FACTURE, [{ date: "2026-08-20", montant: "2000.00" }]), "0.00");
});

cas("les trois états d'une facture", () => {
  assert.equal(etatPaiement(FACTURE, []), "en_attente");
  assert.equal(etatPaiement(FACTURE, [{ date: "2026-08-20", montant: "500.00" }]), "partielle");
  assert.equal(etatPaiement(FACTURE, [{ date: "2026-08-20", montant: "1440.00" }]), "soldee");
});

cas("un centime manquant ne solde PAS la facture", () => {
  // Ce centime-là fera un avoir ou une relance. Ce n'est pas à une application
  // d'en décider par un arrondi.
  assert.equal(etatPaiement(FACTURE, [{ date: "2026-08-20", montant: "1439.99" }]), "partielle");
});

cas("le total reçu s'additionne juste", () => {
  assert.equal(
    totalRegle([
      { date: "2026-08-20", montant: "500.00" },
      { date: "2026-10-05", montant: "940.00" },
    ]),
    "1440.00"
  );
});

console.log("\n=== Les refus, et leurs phrases ===");

cas("UN MONTANT PLUS GRAND QUE LE RESTE DÛ EST REFUSÉ", () => {
  // Sans ce refus, le relevé porterait plus de TVA que la facture n'en contient,
  // et c'est l'administration qui poserait la question.
  const refus = refusDuPaiement(FACTURE, [{ date: "2026-08-20", montant: "1000.00" }], {
    date: "2026-09-01",
    montant: "500.00",
  });
  assert.ok(refus, "un trop-perçu de 60 € a été accepté");
  assert.match(refus, /440,00 €|440.00 €/, `le refus ne dit pas ce qui reste : « ${refus} »`);
});

cas("un règlement antérieur à la facture est refusé", () => {
  const refus = refusDuPaiement(FACTURE, [], { date: "2026-07-30", montant: "100.00" });
  assert.ok(refus, "un règlement daté d'avant l'émission a été accepté");
  assert.match(refus, /avant la facture/i);
});

cas("un montant qui n'en est pas un est refusé", () => {
  for (const montant of ["", "zéro", "0", "-100"]) {
    assert.ok(refusDuPaiement(FACTURE, [], { date: "2026-08-20", montant }), `« ${montant} » a été accepté`);
  }
});

cas("UN MONTANT NÉGATIF SE DIT NÉGATIF : sa réponse du 18 décembre 2026", () => {
  // « Le montant reçu doit être un nombre positif. » était la phrase de
  // « -100 » comme d'une case vide : il ne savait pas ce qu'il avait mal tapé.
  assert.equal(refusDuPaiement(FACTURE, [], { date: "2026-08-20", montant: "-100" }), "Un montant ne se tape pas en négatif.");
  assert.equal(refusDuPaiement(FACTURE, [], { date: "2026-08-20", montant: "" }), "Le montant reçu doit être un nombre positif.");
  assert.equal(refusDuPaiement(FACTURE, [], { date: "2026-08-20", montant: "zéro" }), "« zéro » n'est pas un montant.");
});

cas("UN MONTANT TAPÉ SE LIT PAR LA RÈGLE DES MONTANTS (vague 2 des doublons, 17 décembre 2026)", () => {
  // Le refus lisait le texte en décimal, le dépôt l'écrivait en nombre à
  // virgule : « 1e3 » et « 0x10 » passaient le refus et s'écrivaient 1 000 € et
  // 16 €, « 0,004 » passait et s'écrivait 0,00 €. Une seule lecture désormais,
  // `montantLu`, pour juger comme pour écrire.
  for (const montant of ["1e3", "0x10", "12/03", "0,004"]) {
    assert.ok(refusDuPaiement(FACTURE, [], { date: "2026-08-20", montant }), `« ${montant} » a été accepté`);
  }
  for (const montant of ["1 234,56", "1 234,56", "8 €", "1,005"]) {
    assert.equal(refusDuPaiement(FACTURE, [], { date: "2026-08-20", montant }), null, `« ${montant} » a été refusé`);
  }
  // Le demi-centime se juge arrondi, comme il s'écrit : 1 440,004 € n'est pas
  // plus que le reste dû de 1 440,00 €.
  assert.equal(refusDuPaiement(FACTURE, [], { date: "2026-08-20", montant: "1440,004" }), null);
});

cas("une date qui n'en est pas une est refusée", () => {
  for (const date of ["", "20/08/2026", "2026-8-5"]) {
    assert.ok(refusDuPaiement(FACTURE, [], { date, montant: "100.00" }), `« ${date} » a été acceptée`);
  }
});

cas("un règlement qui tombe juste est ACCEPTÉ", () => {
  assert.equal(refusDuPaiement(FACTURE, [], { date: "2026-08-20", montant: "1440.00" }), null);
  assert.equal(
    refusDuPaiement(FACTURE, [{ date: "2026-08-20", montant: "500.00" }], { date: "2026-09-01", montant: "940.00" }),
    null
  );
});

console.log("\n=== Ce qui attend, et qu'il faut ANNONCER ===");

cas("l'attente compte les factures non soldées, et leur TVA", () => {
  const attente = enAttenteDeReglement([
    { taux: A_20, facture: FACTURE, paiements: [], regime: "encaissements" },
    { taux: A_20, facture: FACTURE, paiements: [{ date: "2026-08-20", montant: "1440.00" }], regime: "encaissements" },
  ]);
  assert.equal(attente.nombre, 1);
  assert.equal(attente.ttc, "1440.00");
  assert.equal(attente.tva, "240.00");
});

cas("une facture à moitié réglée n'attend plus que sa moitié", () => {
  const attente = enAttenteDeReglement([{ taux: A_20, facture: FACTURE, paiements: [{ date: "2026-08-20", montant: "500.00" }], regime: "encaissements" }]);
  assert.equal(attente.ttc, "940.00");
  assert.equal(attente.tva, "156.67");
});

cas("aux débits, rien n'attend — tout est déjà déclaré", () => {
  const attente = enAttenteDeReglement([{ taux: A_20, facture: FACTURE, paiements: [], regime: "debits" }]);
  assert.deepEqual(attente, { nombre: 0, ttc: "0.00", tva: "0.00" });
});

cas("une vente n'attend rien, même aux encaissements : sa TVA est déjà au relevé", () => {
  // Le régime de chaque facture, sa réponse A du 27 décembre 2026.
  const prestation = { taux: A_20, facture: FACTURE, paiements: [], regime: regimeDeCeQuiEstFacture("prestations", "encaissements") };
  const vente = { taux: A_20, facture: FACTURE, paiements: [], regime: regimeDeCeQuiEstFacture("biens", "encaissements") };
  const attente = enAttenteDeReglement([prestation, vente]);
  assert.equal(attente.nombre, 1);
  assert.equal(attente.tva, "240.00");
});

cas("Ma TVA ne garde en attente que les factures dont la TVA attend le paiement", () => {
  const factures = [
    { n: "vente", categorie: "biens" as const },
    { n: "prestation", categorie: "prestations" as const },
    { n: "ancienne", categorie: null },
  ];
  assert.deepEqual(dontLaTvaAttend(factures, "encaissements").map((f) => f.n), ["prestation", "ancienne"]);
  assert.deepEqual(dontLaTvaAttend(factures, "debits"), []);
});

cas("le régime de ce qui est facturé : une vente comme aux débits, le reste suit le réglage", () => {
  assert.equal(regimeDeCeQuiEstFacture("biens", "encaissements"), "debits");
  assert.equal(regimeDeCeQuiEstFacture("biens", "debits"), "debits");
  assert.equal(regimeDeCeQuiEstFacture("prestations", "encaissements"), "encaissements");
  assert.equal(regimeDeCeQuiEstFacture("les_deux", "encaissements"), "encaissements");
  assert.equal(regimeDeCeQuiEstFacture("prestations", "debits"), "debits");
  // Une facture d'avant la migration 0262, ou un réglage sans réponse.
  assert.equal(regimeDeCeQuiEstFacture(null, "encaissements"), "encaissements");
});

cas("une vente aux encaissements entre au relevé le mois de sa facture, l'acompte reçu avant le sien", () => {
  const vente = { ...FACTURE, dateEmission: "2026-09-10" };
  const acompte = { date: "2026-08-20", montant: "480.00", figees: [{ taux: "20.00", ht: "400.00", tva: "80.00" }] };
  const entrees = entreesDuReleve(vente, [acompte, { date: "2026-10-05", montant: "960.00" }], regimeDeCeQuiEstFacture("biens", "encaissements"), A_20);
  assert.deepEqual(
    entrees.map((e) => [e.date, e.tva, e.motif]),
    [
      ["2026-08-20", "80.00", "acompte"],
      ["2026-09-10", "160.00", "emission"],
    ],
    "le règlement d'octobre ne déclare rien : la vente a tout déclaré à sa facture"
  );
});

console.log("\n=== Ce qui ne doit pas casser ===");

cas("une facture à zéro n'apporte rien, et ne divise pas par zéro", () => {
  const gratuite: FacturePourTva = { dateEmission: "2026-08-05", totalHt: "0.00", totalTva: "0.00", totalTtc: "0.00", avoirs: [] };
  assert.deepEqual(entreesDuReleve(gratuite, [{ date: "2026-08-20", montant: "10.00" }], "encaissements", A_20), []);
  assert.equal(enAttenteDeReglement([{ taux: A_20, facture: gratuite, paiements: [], regime: "encaissements" }]).tva, "0.00");
});

cas("UNE FACTURE À ZÉRO N'ATTEND AUCUN RÈGLEMENT — vu sur son écran", () => {
  // Le 9 septembre 2026, sa capture porte « 2 factures » en attente dont une à
  // 0,00 €. Elle y serait restée pour toujours : le relevé n'en veut pas, et
  // « Payée » ne pouvait pas la solder — un règlement de 0 € est refusé, à
  // juste titre. Un bouton qui ne peut qu'échouer, sur l'écran même où il vient
  // vérifier que rien n'entre tout seul.
  const gratuite: FacturePourTva = { dateEmission: "2026-08-05", totalHt: "0.00", totalTva: "0.00", totalTtc: "0.00", avoirs: [] };
  assert.equal(etatPaiement(gratuite, []), "soldee");
  assert.equal(refusDuPaiement(gratuite, [], { date: "2026-09-09", montant: "0.00" }) === null, false);
  assert.deepEqual(enAttenteDeReglement([{ taux: A_20, facture: gratuite, paiements: [], regime: "encaissements" }]), {
    nombre: 0,
    ttc: "0.00",
    tva: "0.00",
  });
});

cas("UNE FACTURE ÉMISE N'ENTRE AU RELEVÉ QU'APRÈS UN RÈGLEMENT NOTÉ", () => {
  // **Sa règle du 9 septembre 2026 :** *« ça ne doit pas rentrer au compteur
  // tout seul, il faut que l'utilisateur appuie sur payer »*. Le rythme du
  // relevé n'y change rien — c'est un découpage de périodes, pas une échéance
  // qui déclarerait à sa place. Tenu ici sur la règle pure ; le parcours entier
  // l'est par `test-tva-au-paiement-e2e.ts`.
  assert.deepEqual(entreesDuReleve(FACTURE, [], "encaissements", A_20), []);
  const [entree] = entreesDuReleve(FACTURE, [{ date: "2026-09-30", montant: "1440.00" }], "encaissements", A_20);
  assert.equal(entree.tva, "240.00");
  assert.equal(entree.motif, "paiement");
});

cas("une facture en franchise de TVA passe sans encombre", () => {
  const franchise: FacturePourTva = { dateEmission: "2026-08-05", totalHt: "500.00", totalTva: "0.00", totalTtc: "500.00", avoirs: [] };
  const [entree] = entreesDuReleve(franchise, [{ date: "2026-09-01", montant: "500.00" }], "encaissements", A_20);
  assert.equal(entree.tva, "0.00");
  assert.equal(entree.ht, "500.00");
});

console.log("\n=== Les avoirs (migration 0101) ===");

// L'avoir de sa planche du 24 septembre : 300 € TTC retirés de la facture de
// 1 440 €, soit 250 € HT et 50 € de TVA.
const AVOIR_300 = { numero: "A2026-000001", date: "2026-09-10", ht: "250.00", tva: "50.00", ttc: "300.00", parTaux: [{ taux: "20.00", ht: "250.00", tva: "50.00" }] };
const AVEC_AVOIR: FacturePourTva = { ...FACTURE, avoirs: [AVOIR_300] };

cas("après un avoir de 300 €, il ne doit plus que 1 140 €", () => {
  assert.equal(resteDu(AVEC_AVOIR, []), "1140.00");
  assert.equal(etatPaiement(AVEC_AVOIR, []), "en_attente");
});

cas("1 140 € reçus soldent la facture corrigée, et pas un centime de plus n'est accepté", () => {
  assert.equal(etatPaiement(AVEC_AVOIR, [{ date: "2026-09-20", montant: "1140.00" }]), "soldee");
  assert.notEqual(refusDuPaiement(AVEC_AVOIR, [], { date: "2026-09-20", montant: "1140.01" }), null);
  assert.equal(refusDuPaiement(AVEC_AVOIR, [], { date: "2026-09-20", montant: "1140.00" }), null);
});

cas("aux encaissements, le paiement qui solde n'apporte que la TVA de la facture corrigée", () => {
  const [entree] = entreesDuReleve(AVEC_AVOIR, [{ date: "2026-09-20", montant: "1140.00" }], "encaissements", A_20);
  assert.equal(entree.tva, "190.00");
  assert.equal(entree.ht, "950.00");
});

cas("aux débits, l'avoir se déclare en négatif le jour où il est émis, sous son numéro", () => {
  const entrees = entreesDuReleve(AVEC_AVOIR, [], "debits", A_20);
  assert.equal(entrees.length, 2);
  assert.equal(entrees[0].tva, "240.00");
  assert.equal(entrees[1].motif, "avoir");
  assert.equal(entrees[1].date, "2026-09-10");
  assert.equal(entrees[1].tva, "-50.00");
  assert.equal(entrees[1].numeroAvoir, "A2026-000001");
});

cas("un avoir total solde la facture sans aucun paiement, et rien n'attend plus", () => {
  const annulee: FacturePourTva = {
    ...FACTURE,
    avoirs: [{ numero: "A2026-000002", date: "2026-09-10", ht: "1200.00", tva: "240.00", ttc: "1440.00", parTaux: A_20.categories }],
  };
  assert.equal(resteDu(annulee, []), "0.00");
  assert.equal(etatPaiement(annulee, []), "soldee");
  assert.deepEqual(entreesDuReleve(annulee, [], "encaissements", A_20), []);
  assert.equal(enAttenteDeReglement([{ taux: A_20, facture: annulee, paiements: [], regime: "encaissements" }]).nombre, 0);
});

cas("ce qui attend se compte après l'avoir : 1 140 € et 190 € de TVA", () => {
  const attente = enAttenteDeReglement([{ taux: A_20, facture: AVEC_AVOIR, paiements: [], regime: "encaissements" }]);
  assert.equal(attente.ttc, "1140.00");
  assert.equal(attente.tva, "190.00");
});


console.log("\n=== L'acompte reçu avant la facture : sa TVA au jour reçu (migration 0255) ===");

// Sa décision du 20 décembre 2026 : « Elle doit rentrer au relevé de tva et son
// justificatif c'est l'acompte ». Le devis : 1 000 € HT à 10 %, 500 € HT à 20 %.
const DEVIS = { totalTtc: "1700.00", parTaux: [{ taux: "10.00", ht: "1000.00", tva: "100.00" }, { taux: "20.00", ht: "500.00", tva: "100.00" }] };

cas("un acompte prend sa part de chaque taux du devis, au prorata, et retombe au centime", () => {
  const { parts } = partsDeLAcompte("510.00", DEVIS, "proportion", [])!;
  // Le plus fort taux en tête, comme la page par taux (`ventilerParTaux`).
  assert.deepEqual(parts, [
    { taux: "20.00", ht: "150.00", tva: "30.00" },
    { taux: "10.00", ht: "300.00", tva: "30.00" },
  ]);
  const des = (x: { ht: string; tva: string }[]) => x.reduce((s, p) => s.plus(p.ht).plus(p.tva), new Decimal(0)).toFixed(2);
  assert.equal(des(parts), "510.00");
  // Un montant qui ne tombe pas rond : la somme reste le montant reçu.
  assert.equal(des(partsDeLAcompte("333.33", DEVIS, "proportion", [])!.parts), "333.33");
});

cas("sans devis qui vaille, aucune part : rien ne se devine", () => {
  assert.equal(partsDeLAcompte("100.00", { totalTtc: "0.00", parTaux: [] }, "proportion", []), null);
  assert.equal(partsDeLAcompte("0.00", DEVIS, "proportion", []), null);
});

// La facture des travaux : 1 200 € HT, 240 € de TVA, 1 440 € TTC. Un acompte de
// 300 € reçu en juillet a figé 50 € de TVA (son devis était à 20 %).
const ACOMPTE: Paiement = { date: "2026-07-10", montant: "300.00", figees: [{ taux: "20.00", ht: "250.00", tva: "50.00" }] };

cas("AUX ENCAISSEMENTS, L'ACOMPTE ENTRE AU MOIS REÇU AVEC SA TVA FIGÉE", () => {
  const e = entreesDuReleve(FACTURE, [ACOMPTE], "encaissements", A_20);
  assert.equal(e.length, 1);
  assert.deepEqual(e[0], { date: "2026-07-10", ht: "250.00", tva: "50.00", ttc: "300.00", motif: "acompte", acompte: ACOMPTE, repartition: { parts: ACOMPTE.figees } });
});

// Trouvé le 22 décembre 2026 : un acompte retiré d'une facture émise ne se
// remettait plus, « daté d'avant la facture ». Remis, seul le montant compte :
// sa date a été acceptée le jour où il est entré.
cas("un règlement qu'on remet n'est borné que par ce qui reste dû, pas par sa date", () => {
  assert.equal(refusDuMontant(FACTURE, [], ACOMPTE.montant), null);
  assert.match(refusDuPaiement(FACTURE, [], { date: ACOMPTE.date, montant: ACOMPTE.montant }) ?? "", /daté d'avant la facture/);
  assert.match(refusDuMontant(FACTURE, [{ date: "2026-09-01", montant: "1440.00" }], "300.00") ?? "", /Il ne reste que 0.00/);
});

cas("les règlements de la facture se partagent ce que l'acompte n'a pas déclaré", () => {
  const solde = { date: "2026-09-01", montant: "1140.00" };
  const parts = partsDesReglements(FACTURE, [ACOMPTE, solde], A_20);
  assert.equal(parts[1].tva, "190.00");
  const total = parts.reduce((s, p) => s.plus(p.tva), new Decimal(0)).toFixed(2);
  assert.equal(total, "240.00");
});

cas("AUX DÉBITS, L'ACOMPTE ENTRE AU MOIS REÇU ET L'ÉMISSION NE DÉCLARE QUE LE RESTE", () => {
  const e = entreesDuReleve(FACTURE, [ACOMPTE], "debits", A_20);
  assert.deepEqual(e[0], { date: "2026-07-10", ht: "250.00", tva: "50.00", ttc: "300.00", motif: "acompte", acompte: ACOMPTE, repartition: { parts: ACOMPTE.figees } });
  assert.equal(e[1].motif, "emission");
  assert.equal(e[1].tva, "190.00");
  assert.equal(e[1].ttc, "1140.00");
});

cas("soldée par ses seuls acomptes, la facture déclare à l'émission l'écart avec le devis", () => {
  // Deux acomptes qui couvrent les 1 440 € mais n'ont déclaré que 239,99 €.
  const a = { date: "2026-07-10", montant: "720.00", figees: [{ taux: "20.00", ht: "600.01", tva: "119.99" }] };
  const b = { date: "2026-08-01", montant: "720.00", figees: [{ taux: "20.00", ht: "600.00", tva: "120.00" }] };
  assert.deepEqual(ecartDesAcomptes(FACTURE, [a, b]), { ht: "-0.01", tva: "0.01" });
  const e = entreesDuReleve(FACTURE, [a, b], "encaissements", A_20);
  const tva = e.reduce((s, x) => s.plus(x.tva), new Decimal(0)).toFixed(2);
  assert.equal(tva, "240.00");
  assert.equal(e.at(-1)!.date, FACTURE.dateEmission);
});

// Trouvé le 22 décembre 2026 : un avoir venu après l'émission rendait
// « soldée par ses acomptes » une facture qui ne l'était pas, et l'écart
// entrait au mois de l'émission, peut-être déjà rangé chez le comptable.
cas("un avoir venu après l'émission ne réécrit pas l'écart déclaré à l'émission", () => {
  const a = { date: "2026-07-10", montant: "1140.00", figees: [{ taux: "20.00", ht: "950.00", tva: "190.00" }] };
  assert.equal(ecartDesAcomptes(FACTURE, [a]), null, "les acomptes ne couvrent pas la facture émise");
  assert.equal(ecartDesAcomptes(AVEC_AVOIR, [a]), null, "l'avoir a fait naître un écart au mois de l'émission");
});

cas("ce qu'un acompte a déclaré n'attend plus le paiement", () => {
  const attente = enAttenteDeReglement([{ taux: A_20, facture: FACTURE, paiements: [ACOMPTE], regime: "encaissements" }]);
  assert.equal(attente.ttc, "1140.00");
  assert.equal(attente.tva, "190.00");
});

cas("Ma TVA dit les acomptes sans devis, et ne dit rien quand il n'y en a pas", () => {
  assert.equal(phraseDesAcomptesEnAttente(0), null);
  assert.equal(phraseDesAcomptesEnAttente(1), "1 acompte sans devis : sa TVA attend la facture.");
  assert.equal(phraseDesAcomptesEnAttente(3), "3 acomptes sans devis : leur TVA attend la facture.");
});

console.log(`\n${echecs === 0 ? "✅ Toutes les vérifications passent." : `❌ ${echecs} échec(s).`}`);
process.exit(echecs === 0 ? 0 : 1);
