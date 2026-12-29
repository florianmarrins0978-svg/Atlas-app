import assert from "node:assert/strict";
import {
  moisDeLaPeriode,
  finDeLaPeriode,
  periodeEnLettres,
  passagesDeLaPrestation,
  totauxDuContrat,
  mensualites,
  jourDArrivee,
  passagesArrives,
  clePassage,
  lirePassage,
  ligneDuPassage,
  ttcDuPassage,
  relireContrat,
  ceQuiManque,
  ligneDuContratEnCours,
  designationSurLePapier,
  facturesDuContrat,
  jourDuContrat,
  type PrestationContrat,
  type PeriodeContrat,
} from "../src/lib/contrats-entretien";
import { getPlanificationEtat } from "../src/lib/chantier-etat";
import { ongletDuChantier } from "../src/lib/onglet-chantier";
import { ligneDeTvaFranchise } from "../src/lib/franchise-tva";

// Les règles du contrat d'entretien, sans base ni réseau.
//
// **Les chiffres viennent de SA planche** (129, 26 septembre 2026) et sont
// recomptés à la main dans chaque cas : 14 tontes à 45 €, deux tailles à 180 €,
// un ramassage à 60 €, soit 17 passages et 1 050 € HT sur mars 2027 à février
// 2028. Un calcul qui dériverait se verrait ici avant de se voir sur un contrat.

let echecs = 0;
function cas(nom: string, verifier: () => void) {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : e}`);
  }
}

const PLANCHE: PrestationContrat[] = [
  { libelle: "Tonte et ébarbage", famille: "Pelouse", mois: [4, 5, 6, 7, 8, 9, 10], foisParMois: 2, prixPassageHt: "45.00" },
  { libelle: "Taille de haie printemps", famille: "Tailles", mois: [5], foisParMois: 1, prixPassageHt: "180.00" },
  { libelle: "Taille de haie automne", famille: "Tailles", mois: [10], foisParMois: 1, prixPassageHt: "180.00" },
  { libelle: "Ramassage des feuilles", famille: "Propreté", mois: [11], foisParMois: 1, prixPassageHt: "60.00" },
];
const UN_AN: PeriodeContrat = { debut: "2027-03-01", dureeMois: 12 };

console.log("=== Le contrat d'entretien, ses règles ===");

cas("la période de sa planche : mars 2027 à février 2028, année bissextile comprise", () => {
  const mois = moisDeLaPeriode(UN_AN);
  assert.equal(mois.length, 12);
  assert.deepEqual(mois[0], { annee: 2027, mois: 3 });
  assert.deepEqual(mois[11], { annee: 2028, mois: 2 });
  assert.equal(finDeLaPeriode(UN_AN), "2028-02-29");
  assert.equal(periodeEnLettres(UN_AN), "Du 1ᵉʳ mars 2027 au 29 février 2028");
});

cas("les totaux de sa planche : 17 passages, 1 050 € HT, 1 260 € TTC", () => {
  const t = totauxDuContrat(PLANCHE, UN_AN, "20");
  assert.deepEqual(t, { passages: 17, totalHt: "1050.00", totalTva: "210.00", totalTtc: "1260.00" });
});

cas("six mois, de mars à août : la taille d'automne et les feuilles ne comptent plus", () => {
  const six = { debut: "2027-03-01", dureeMois: 6 };
  assert.equal(passagesDeLaPrestation(PLANCHE[0], six), 10);
  assert.equal(passagesDeLaPrestation(PLANCHE[2], six), 0);
  assert.equal(totauxDuContrat(PLANCHE, six, "20").totalHt, "630.00");
  assert.equal(ceQuiManque(PLANCHE, six), "À compléter : Taille de haie automne, Ramassage des feuilles.");
});

cas("dix-huit mois depuis avril : mai compte deux fois, 30 passages, 1 770 € HT", () => {
  const dixHuit = { debut: "2027-04-01", dureeMois: 18 };
  assert.equal(passagesDeLaPrestation(PLANCHE[1], dixHuit), 2);
  const t = totauxDuContrat(PLANCHE, dixHuit, "20");
  assert.equal(t.passages, 30);
  assert.equal(t.totalHt, "1770.00");
});

cas("une prestation à chiffrer ne pèse rien et bloque l'envoi", () => {
  const sansPrix = [{ ...PLANCHE[0], prixPassageHt: null }];
  assert.equal(totauxDuContrat(sansPrix, UN_AN, "20").totalHt, "0.00");
  assert.equal(ceQuiManque(sansPrix, UN_AN), "À compléter : Tonte et ébarbage.");
  assert.equal(ceQuiManque([], UN_AN), "Ajoutez une prestation.");
  assert.equal(ceQuiManque(PLANCHE, UN_AN), null);
});

cas("la ligne d'un contrat sur l'accueil : tant que le client n'a pas accepté", () => {
  const ligne = (
    statut: "brouillon" | "envoye" | "accepte" | "refuse",
    prestations = PLANCHE,
    envoyeLe: string | null = null,
    retireDeLaListeAt: Date | null = null,
    reponduLe: Date | null = null
  ) =>
    ligneDuContratEnCours(
      { statut, prestations, periode: UN_AN, envoyeLe, retireDeLaListeAt, reponduLe },
      new Date("2026-09-29T12:00:00Z")
    );
  assert.deepEqual(ligne("brouillon"), { etat: "Contrat prêt à envoyer", precision: null });
  assert.equal(ligne("brouillon", [{ ...PLANCHE[0], prixPassageHt: null }])?.etat, "Contrat à compléter");
  assert.equal(ligne("brouillon", [])?.etat, "Contrat à compléter");
  // Le jour d'envoi s'écrit comme sous « Devis envoyé ».
  const envoye = ligne("envoye", PLANCHE, "2026-09-26");
  assert.equal(envoye?.etat, "Contrat envoyé, sans réponse");
  assert.match(envoye?.precision ?? "", /^Samedi 26 septembre$/);
  assert.equal(ligne("refuse", PLANCHE, "2026-09-26")?.etat, "Contrat refusé");
  assert.equal(ligne("accepte", PLANCHE, "2026-09-26"), null);
  // Glissé hors de la liste pendant qu'il attend : caché ; refusé ensuite, il
  // revient ; glissé une fois refusé, il se cache aussi, sans rien effacer.
  const retrait = new Date("2026-09-28T10:00:00Z");
  assert.equal(ligne("envoye", PLANCHE, "2026-09-26", retrait), null);
  assert.equal(ligne("refuse", PLANCHE, "2026-09-26", retrait, new Date("2026-09-29T08:00:00Z"))?.etat, "Contrat refusé");
  assert.equal(ligne("refuse", PLANCHE, "2026-09-26", retrait, new Date("2026-09-27T08:00:00Z")), null);
});

cas("les mensualités retombent au centime sur le total, l'arrondi sur la dernière", () => {
  assert.deepEqual(mensualites("1050.00", 12), { nombre: 12, montant: "87.50", derniere: "87.50" });
  const m = mensualites("1170.00", 12);
  assert.equal(m.montant, "97.50");
  const bizarre = mensualites("1770.00", 18);
  assert.equal(bizarre.montant, "98.33");
  assert.equal(bizarre.derniere, "98.39");
  // La somme, recomptée : 17 × 98,33 + 98,39 = 1 770,00.
  assert.equal((17 * 9833 + 9839) / 100, 1770);
});

cas("les passages d'avril arrivent le 20 mars, ceux de janvier le 20 décembre d'avant", () => {
  assert.equal(jourDArrivee({ annee: 2027, mois: 4 }), "2027-03-20");
  assert.equal(jourDArrivee({ annee: 2028, mois: 1 }), "2027-12-20");
});

cas("l'arrivée : rien le 19 mars, les deux tontes d'avril le 20", () => {
  assert.deepEqual(passagesArrives(PLANCHE, UN_AN, "2027-03-19", "2027-01-10"), []);
  const le20 = passagesArrives(PLANCHE, UN_AN, "2027-03-20", "2027-01-10");
  assert.deepEqual(le20, [
    { prestation: 0, annee: 2027, mois: 4, rang: 1 },
    { prestation: 0, annee: 2027, mois: 4, rang: 2 },
  ]);
  // Fin avril : ceux de mai sont arrivés aussi, et rien au-delà.
  assert.equal(passagesArrives(PLANCHE, UN_AN, "2027-04-20", "2027-01-10").length, 5);
  assert.equal(clePassage(le20[1]), "0-2027-04-2");
});

cas("un contrat accepté en juin ne déverse pas avril et mai, mais garde juin et juillet", () => {
  const dus = passagesArrives(PLANCHE, UN_AN, "2027-06-25", "2027-06-10");
  assert.deepEqual([...new Set(dus.map((d) => d.mois))], [6, 7]);
  // Accepté avant, puis planning jamais ouvert : avril reste dû.
  assert.ok(passagesArrives(PLANCHE, UN_AN, "2027-06-25", "2027-03-01").some((d) => d.mois === 4));
});

cas("relire : un nom vide, un mois hors calendrier, 32 passages, un prix négatif se refusent en le disant", () => {
  const base = {
    prestations: [{ libelle: "Tonte", mois: [4], foisParMois: 2, prixPassageHt: "45" }],
    debut: "2027-03-01",
    dureeMois: 12,
    reconduit: true,
    facturation: "passage" as const,
    avecCompteRendu: true,
  };
  const r = relireContrat(base);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.contrat.prestations[0].prixPassageHt, "45.00");
  const refus = (m: Partial<typeof base>) => {
    const x = relireContrat({ ...base, ...m });
    assert.equal(x.ok, false);
    return x.ok ? "" : x.refus;
  };
  assert.match(refus({ prestations: [{ ...base.prestations[0], libelle: "   " }] }), /pas de nom/);
  assert.match(refus({ prestations: [{ ...base.prestations[0], mois: [13] }] }), /mois/);
  assert.match(refus({ prestations: [{ ...base.prestations[0], foisParMois: 32 }] }), /31 passages/);
  assert.match(refus({ prestations: [{ ...base.prestations[0], prixPassageHt: "-5" }] }), /prix/);
  assert.match(refus({ dureeMois: 37 }), /36 mois/);
  assert.match(refus({ debut: "2027-03-15" }), /mois/);
});

cas("l'automatisme n'existe qu'en B : en A, il s'éteint à la relecture", () => {
  const r = relireContrat({
    prestations: [], debut: "2027-03-01", dureeMois: 12, reconduit: false, facturation: "mois", avecCompteRendu: true,
  });
  assert.ok(r.ok && r.contrat.avecCompteRendu === false);
});

cas("la désignation sur le papier : une suite de mois, un mois seul, des mois épars", () => {
  assert.equal(designationSurLePapier(PLANCHE[0]), "Tonte et ébarbage, 2 passages par mois, d'avril à octobre");
  assert.equal(designationSurLePapier(PLANCHE[1]), "Taille de haie printemps, en mai");
  assert.equal(
    designationSurLePapier({ ...PLANCHE[3], mois: [3, 11] }),
    "Ramassage des feuilles, en mars et novembre"
  );
});

cas("un passage de contrat attend son jour sans devis : « Sans date », puis planifié", () => {
  assert.equal(getPlanificationEtat({ devisEnvoyeAt: null, datePlanifiee: null, contratEntretienId: "c1" }), "a_planifier");
  assert.equal(getPlanificationEtat({ devisEnvoyeAt: null, datePlanifiee: "2027-04-06", contratEntretienId: "c1" }), "planifie");
  assert.equal(getPlanificationEtat({ devisEnvoyeAt: null, datePlanifiee: null }), "non_concerne");
});

cas("un passage sans jour se range au planning, pas dans les chantiers à préparer", () => {
  assert.equal(ongletDuChantier({ creneauDebut: null, dureeDemiJournees: null, creneaux: null, statut: "brouillon", datePlanifiee: null, contratEntretienId: "c1" }, "2027-04-01"), "planning");
  assert.equal(ongletDuChantier({ creneauDebut: null, dureeDemiJournees: null, creneaux: null, statut: "brouillon", datePlanifiee: null }, "2027-04-01"), "chantiers");
  // Posé puis passé : Terminés, comme tout chantier.
  assert.equal(ongletDuChantier({ creneauDebut: null, dureeDemiJournees: null, creneaux: null, statut: "planifie", datePlanifiee: "2027-03-30", contratEntretienId: "c1" }, "2027-04-01"), "termines");
});

cas("la ligne de facture d'un passage : sa prestation, au prix du contrat, et son jour", () => {
  assert.deepEqual(lirePassage("0-2027-04-2"), { prestation: 0, annee: 2027, mois: 4, rang: 2 });
  assert.equal(lirePassage("n'importe quoi"), null);
  assert.deepEqual(ligneDuPassage(PLANCHE, "0-2027-04-2", "2027-04-06"), {
    libelle: "Tonte et ébarbage, passage du 6 avril 2027",
    prixUnitaireHt: "45.00",
  });
  assert.equal(ligneDuPassage(PLANCHE, "0-2027-04-2", null)?.libelle, "Tonte et ébarbage, passage d'avril 2027");
  assert.equal(ligneDuPassage(PLANCHE, "1-2027-05-1", null)?.libelle, "Taille de haie printemps, passage de mai 2027");
  // Une prestation disparue ou sans prix ne se facture pas au hasard.
  assert.equal(ligneDuPassage(PLANCHE, "9-2027-04-1", null), null);
  assert.equal(ligneDuPassage([{ ...PLANCHE[0], prixPassageHt: null }], "0-2027-04-1", null), null);
});

cas("le montant prévu d'un passage, TTC : 45 € HT à 20 % font 54 €", () => {
  assert.equal(ttcDuPassage(PLANCHE, "0-2027-04-1", "20.00"), "54.00");
  assert.equal(ttcDuPassage(PLANCHE, "0-2027-04-1", "10.00"), "49.50");
  assert.equal(ttcDuPassage(PLANCHE, "9-2027-04-1", "20.00"), null);
});

// **« 1 factures » pour un seul passage** (vu sur la photo du contrat le
// 19 décembre 2026) : l'écran écrivait le pluriel en dur dans trois phrases sur
// quatre. Une seule écriture du nombre de factures, pour les deux formules.
cas("les phrases de la facturation s'accordent au nombre de factures", () => {
  // L'euro s'écrit après une espace insécable (`enEuros`) : on lit la phrase.
  const lu = (t: string) => t.replace(/[\u00a0\u202f]/g, " ");
  const facturesDuContratLues = {
    chaqueMois: (...a: Parameters<typeof facturesDuContrat.chaqueMois>) => lu(facturesDuContrat.chaqueMois(...a)),
    apresChaquePassage: (...a: Parameters<typeof facturesDuContrat.apresChaquePassage>) => lu(facturesDuContrat.apresChaquePassage(...a)),
  };
  const unMois = { nombre: 1, montant: "45.00", derniere: "45.00" };
  assert.equal(facturesDuContratLues.chaqueMois("45.00", unMois), "1 facture de 45,00 € HT, le 1ᵉʳ de chaque mois.");
  assert.equal(facturesDuContratLues.chaqueMois("90.00", { nombre: 2, montant: "45.00", derniere: "45.00" }), "2 factures de 45,00 € HT, le 1ᵉʳ de chaque mois.");
  assert.equal(
    facturesDuContratLues.chaqueMois("100.00", { nombre: 2, montant: "33.33", derniere: "66.67" }),
    "1 facture de 33,33 € HT et une de 66,67 €, le 1ᵉʳ de chaque mois."
  );
  assert.equal(
    facturesDuContratLues.chaqueMois("100.00", { nombre: 3, montant: "33.33", derniere: "33.34" }),
    "2 factures de 33,33 € HT et une de 33,34 €, le 1ᵉʳ de chaque mois."
  );
  assert.equal(facturesDuContratLues.chaqueMois("0.00", unMois), "Rien à facturer.");
  assert.equal(facturesDuContratLues.apresChaquePassage(["45.00"]), "1 facture de 45,00 € HT, le jour du compte rendu.");
  assert.equal(facturesDuContratLues.apresChaquePassage(["45.00", "45.00"]), "2 factures de 45,00 € HT, le jour du compte rendu.");
  assert.equal(facturesDuContratLues.apresChaquePassage(["45.00", "60.00"]), "2 factures, de 45,00 € à 60,00 € HT, le jour du compte rendu.");
  assert.equal(facturesDuContratLues.apresChaquePassage([]), "Rien à facturer.");
});

// La revue du 27 décembre 2026 : la page du client datait la phrase de la
// franchise du jour où il l'ouvrait, le papier du jour de l'envoi. Un contrat
// parti en décembre 2026 et relu en 2027 citait sur sa page une autre loi que
// sur son PDF.
cas("le contrat se date de son envoi : relu en 2027, un contrat parti en 2026 cite la loi de 2026 ; un brouillon, celle du jour", () => {
  const ouvertEn2027 = new Date("2027-03-01T10:00:00Z");
  // 23 h 30 à Paris le 31 décembre : encore 2026 là-bas.
  const parti = new Date("2026-12-31T22:30:00Z");
  assert.equal(jourDuContrat(parti, ouvertEn2027), "2026-12-31");
  assert.equal(ligneDeTvaFranchise(jourDuContrat(parti, ouvertEn2027)), "TVA non applicable, art. 293 B du CGI");
  assert.equal(jourDuContrat(null, ouvertEn2027), "2027-03-01");
  assert.equal(ligneDeTvaFranchise(jourDuContrat(null, ouvertEn2027)), "TVA non applicable, art. L. 233-3 du CIBS");
});

if (echecs > 0) {
  console.error(`\n${echecs} cas en échec.`);
  process.exit(1);
}
console.log("\n✅ Le contrat d'entretien compte juste.");
