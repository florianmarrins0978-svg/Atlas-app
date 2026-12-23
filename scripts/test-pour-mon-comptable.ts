import assert from "node:assert/strict";
import {
  bornesDePeriode,
  libellePeriode,
  libelleDansLeDossier,
  debutCouvert,
  totauxDuReleve,
  categorieDeLaLigne,
  checkUp,
  JOURS_AVANT_LA_REMISE,
  remisesDesReglements,
  clePeriode,
  etatDeLaPeriode,
  resumerPeriodes,
  ressembleAUnVirement,
  periodeDuDossierEnCours,
  refusDArret,
  debutDuDossierEnMots,
  rienAArreter,
  dansLeDossier,
  type FenetreDuDossier,
  gardeJusquAu,
  echeanceProche,
  tailleLisible,
  tailleEtLignes,
  etatDeVerification,
  noteDuRejet,
  avancementDeLaVerification,
  estMotif,
  libelleMotif,
  motifsDuSens,
  ecartDeMontant,
  ecartEnMots,
  suiteDeLaPiece,
  ecartSignale,
  justesDAbord,
  ticketsPerdusEnMots,
  piecesDuDossier,
  pointSansBanque,
  bilanDuCheckUp,
  etatDeLaCaseDuDossier,
  fenetreDesJours,
  totalSigne,
  arretQuiRange,
  ligneFigee,
  refusDExercice,
  finProposee,
  refusDuDossierCompose,
  reglementSaisiLe,
  type LigneDuDossier,
} from "../src/lib/pour-mon-comptable";
import { CHARTES, contraste } from "../src/lib/chartes";
import { ecrituresEquilibrees, type EcritureFec } from "../src/lib/fec-import";
import { enEuros as enEurosAttendu } from "../src/lib/euros";
import { jourDeLettre, jourEtMois } from "../src/lib/jour";

// POUR MON COMPTABLE, LOT 2 — les règles du dossier, avec les chiffres de la
// planche `appli/pour-mon-comptable.html`.
//
// **Les cas qui comptent le plus sont ceux où le Check up doit SE TAIRE** :
// un ticket relié à la mauvaise ligne, c'est un dossier faux que le comptable
// valide en confiance.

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

// ─── Le Check up ─────────────────────────────────────────────────────────────

test("un seul ticket tombe juste : Atlas le relie seul", () => {
  const v = checkUp([{ id: "kilou", jour: "2026-10-16", montant: "1194.00" }], [{ id: "t1", dateAchat: "2026-10-15", totalTtc: "1194.00" }]);
  assert.deepEqual(v.get("kilou"), { genre: "relie", ticketId: "t1" });
});

test("le même jour que la banque, il relie aussi", () => {
  const v = checkUp([{ id: "s", jour: "2026-10-12", montant: "318.90" }], [{ id: "t", dateAchat: "2026-10-12", totalTtc: "318.9" }]);
  assert.equal(v.get("s")?.genre, "relie");
});

test("deux tickets du même montant : il demande (Intermarché, 23,80 €)", () => {
  const v = checkUp(
    [{ id: "inter", jour: "2026-10-18", montant: "23.80" }],
    [
      { id: "a", dateAchat: "2026-10-17", totalTtc: "23.80" },
      { id: "b", dateAchat: "2026-10-14", totalTtc: "23.80" },
    ]
  );
  assert.deepEqual(v.get("inter"), { genre: "choix", ticketIds: ["a", "b"] });
});

test("deux pleins identiques la même semaine : aucun n'est relié seul", () => {
  const v = checkUp(
    [
      { id: "s1", jour: "2026-10-14", montant: "62.40" },
      { id: "s2", jour: "2026-10-15", montant: "62.40" },
    ],
    [{ id: "t", dateAchat: "2026-10-13", totalTtc: "62.40" }]
  );
  assert.equal(v.get("s1")?.genre, "choix");
  assert.equal(v.get("s2")?.genre, "choix");
});

test("aucun ticket : il prévient (TotalEnergies, 62,40 €)", () => {
  assert.deepEqual(checkUp([{ id: "total", jour: "2026-10-14", montant: "62.40" }], []).get("total"), { genre: "aucun" });
});

test("un montant approchant ne suffit pas : 62,04 € ne justifie pas 62,40 €", () => {
  const v = checkUp([{ id: "s", jour: "2026-10-14", montant: "62.40" }], [{ id: "t", dateAchat: "2026-10-13", totalTtc: "62.04" }]);
  assert.equal(v.get("s")?.genre, "aucun");
});

test("un ticket daté APRÈS la banque ne la justifie pas", () => {
  const v = checkUp([{ id: "s", jour: "2026-10-14", montant: "62.40" }], [{ id: "t", dateAchat: "2026-10-15", totalTtc: "62.40" }]);
  assert.equal(v.get("s")?.genre, "aucun");
});

test("un ticket de plus de cinq jours avant la banque ne la justifie pas", () => {
  const v = checkUp([{ id: "s", jour: "2026-10-14", montant: "62.40" }], [{ id: "t", dateAchat: "2026-10-08", totalTtc: "62.40" }]);
  assert.equal(v.get("s")?.genre, "aucun");
  const juste = checkUp([{ id: "s", jour: "2026-10-14", montant: "62.40" }], [{ id: "t", dateAchat: "2026-10-09", totalTtc: "62.40" }]);
  assert.equal(juste.get("s")?.genre, "relie");
});

test("un ticket sans total lu ne se relie jamais seul", () => {
  const v = checkUp([{ id: "s", jour: "2026-10-14", montant: "62.40" }], [{ id: "t", dateAchat: "2026-10-13", totalTtc: null }]);
  assert.equal(v.get("s")?.genre, "aucun");
});

test("le passage d'un mois à l'autre se compte en jours, pas en chiffres", () => {
  const v = checkUp([{ id: "s", jour: "2026-11-02", montant: "40.00" }], [{ id: "t", dateAchat: "2026-10-30", totalTtc: "40.00" }]);
  assert.equal(v.get("s")?.genre, "relie");
});

// « Pas encore payé » (sa demande du 23 décembre 2026) : une facture se paie à
// trente ou soixante jours. Un ticket, lui, garde ses cinq jours.
test("une facture à payer n'a pas de délai, mais loin de sa date le montant ne suffit plus : il choisit", () => {
  const facture = { id: "f", dateAchat: "2026-10-10", totalTtc: "480.00", aPayer: true };
  assert.deepEqual(checkUp([{ id: "s", jour: "2026-12-05", montant: "480.00" }], [facture]).get("s"), { genre: "choix", ticketIds: ["f"] });
  assert.deepEqual(checkUp([{ id: "s", jour: "2026-10-12", montant: "480.00" }], [facture]).get("s"), { genre: "relie", ticketId: "f" });
  assert.equal(checkUp([{ id: "s", jour: "2026-10-09", montant: "480.00" }], [facture]).get("s")?.genre, "aucun");
});

test("dite payée, sa ligne se cherche autour de ce jour-là, avant comme après, jamais avant l'achat", () => {
  const facture = { id: "f", dateAchat: "2026-10-10", totalTtc: "480.00", payeLe: "2026-12-06" };
  const genre = (jour: string) => checkUp([{ id: "s", jour, montant: "480.00" }], [facture]).get("s")?.genre;
  assert.deepEqual(["2026-12-05", "2026-12-08", "2026-10-12", "2026-12-20"].map(genre), ["relie", "relie", "aucun", "aucun"]);
  assert.equal(checkUp([{ id: "s", jour: "2026-10-09", montant: "480.00" }], [{ ...facture, payeLe: "2026-10-11" }]).get("s")?.genre, "aucun");
});

// ─── La couleur ──────────────────────────────────────────────────────────────

// ─── La remise d'un règlement déjà noté (sa planche du 15 décembre 2026) ────

test("la remise d'un chèque noté se relie à lui : le même montant, noté avant elle", () => {
  const r = remisesDesReglements([{ id: "remise", jour: "2026-11-14", montant: "1100.00" }], [{ id: "cheque", date: "2026-11-10", montant: "1100.00" }], []);
  assert.equal(r.get("remise"), "cheque");
});

test("deux règlements notés du même montant : la remise ne se relie à aucun seule", () => {
  const r = remisesDesReglements(
    [{ id: "remise", jour: "2026-11-14", montant: "600.00" }],
    [
      { id: "petit", date: "2026-11-10", montant: "600.00" },
      { id: "roux", date: "2026-11-12", montant: "600.00" },
    ],
    []
  );
  assert.equal(r.size, 0);
});

test("deux remises du même montant pour un seul règlement : aucune ne le prend seule", () => {
  const r = remisesDesReglements(
    [
      { id: "a", jour: "2026-11-14", montant: "600.00" },
      { id: "b", jour: "2026-11-15", montant: "600.00" },
    ],
    [{ id: "carte", date: "2026-11-12", montant: "600.00" }],
    []
  );
  assert.equal(r.size, 0);
});

test("une facture en attente du même reste : la ligne peut être son virement, rien ne se relie seul", () => {
  const r = remisesDesReglements([{ id: "remise", jour: "2026-11-14", montant: "800.00" }], [{ id: "acompte", date: "2026-11-10", montant: "800.00" }], ["1600.00", "800.00"]);
  assert.equal(r.size, 0);
});

test("un règlement noté après la ligne, ou trop longtemps avant, ne se relie pas", () => {
  const ligne = [{ id: "remise", jour: "2026-11-14", montant: "300.00" }];
  assert.equal(remisesDesReglements(ligne, [{ id: "apres", date: "2026-11-15", montant: "300.00" }], []).size, 0);
  assert.equal(JOURS_AVANT_LA_REMISE, 60);
  assert.equal(remisesDesReglements(ligne, [{ id: "vieux", date: "2026-09-14", montant: "300.00" }], []).size, 0, "61 jours avant");
  assert.equal(remisesDesReglements(ligne, [{ id: "juste", date: "2026-09-15", montant: "300.00" }], []).get("remise"), "juste", "60 jours avant");
});

test("au centime : 600,10 € ne remet pas un règlement de 600 €", () => {
  assert.equal(remisesDesReglements([{ id: "remise", jour: "2026-11-14", montant: "600.10" }], [{ id: "carte", date: "2026-11-12", montant: "600" }], []).size, 0);
});

test("la couleur vient du ticket, pas du libellé", () => {
  assert.equal(categorieDeLaLigne({ sens: "sortie", libelle: "CB INTERMARCHE", natureDuTicket: "carburant", justification: "ticket" }), "carburant");
});

test("une entrée est un virement reçu", () => {
  assert.equal(categorieDeLaLigne({ sens: "entree", libelle: "VIR LALA", natureDuTicket: null, justification: null }), "recu");
});

test("un virement envoyé se voit comme tel, même sans pièce", () => {
  assert.equal(categorieDeLaLigne({ sens: "sortie", libelle: "VIR SEPA PEPINIERES DURAND", natureDuTicket: null, justification: null }), "virement");
  assert.equal(categorieDeLaLigne({ sens: "sortie", libelle: "PRLV URSSAF", natureDuTicket: null, justification: null }), "virement");
});

test("une carte sans ticket reste « autre » : aucune catégorie ne se devine", () => {
  assert.equal(categorieDeLaLigne({ sens: "sortie", libelle: "CB TOTALENERGIES", natureDuTicket: null, justification: null }), "autre");
  assert.equal(categorieDeLaLigne({ sens: "sortie", libelle: "CB TOTALENERGIES", natureDuTicket: null, justification: "ticket_perdu" }), "autre");
});

test("un libellé qui contient VIR au milieu n'est pas un virement", () => {
  assert.equal(ressembleAUnVirement("CB VIRGIN MEGASTORE"), false);
  assert.equal(ressembleAUnVirement("CB LE VIRAGE"), false);
});

// ─── Les périodes ────────────────────────────────────────────────────────────

const l = (jour: string, montant: string, o: Partial<LigneDuDossier> = {}): LigneDuDossier => ({
  jour,
  montant,
  sens: "sortie",
  categorie: "carburant",
  aJustifier: false,
  ticketPerdu: false,
  ...o,
});

test("les clés de période", () => {
  assert.equal(clePeriode("2026-10-14", "mois"), "2026-10");
  assert.equal(clePeriode("2026-10-14", "trimestre"), "2026-T4");
  assert.equal(clePeriode("2026-03-31", "trimestre"), "2026-T1");
  assert.equal(clePeriode("2026-04-01", "trimestre"), "2026-T2");
  assert.equal(clePeriode("2026-10-14", "annee"), "2026");
});

test("les totaux se font en centimes, sans erreur de virgule", () => {
  const lignes = Array.from({ length: 10 }, (_, i) => l(`2026-10-${String(i + 1).padStart(2, "0")}`, "0.10"));
  const [oct] = resumerPeriodes(lignes, "mois");
  assert.equal(oct.sorties, 100);
});

test("entrées et sorties séparées, sorties par catégorie, manques et tickets perdus comptés", () => {
  const [oct] = resumerPeriodes(
    [
      l("2026-10-14", "62.40", { aJustifier: true }),
      l("2026-10-14", "81.15"),
      l("2026-10-12", "318.90", { categorie: "materiel" }),
      l("2026-10-09", "24.50", { categorie: "repas", ticketPerdu: true }),
      l("2026-10-21", "1200.00", { sens: "entree", categorie: "recu" }),
    ],
    "mois"
  );
  assert.equal(oct.sorties, 48695);
  assert.equal(oct.entrees, 120000);
  assert.equal(oct.parCategorie.carburant, 14355);
  assert.equal(oct.parCategorie.recu, undefined);
  assert.equal(oct.aJustifier, 1);
  assert.equal(oct.ticketsPerdus, 1);
});

test("les périodes vont de la plus récente à la plus ancienne", () => {
  const r = resumerPeriodes([l("2026-07-01", "1"), l("2026-10-01", "1"), l("2026-08-01", "1")], "trimestre");
  assert.deepEqual(r.map((x) => x.cle), ["2026-T4", "2026-T3"]);
});

test("les phrases d'état de la planche", () => {
  assert.equal(etatDeLaPeriode({ aJustifier: 3, ticketsPerdus: 0 }), "3 à justifier");
  assert.equal(etatDeLaPeriode({ aJustifier: 0, ticketsPerdus: 0 }), "Tout est justifié");
  // Les tickets perdus se disent à part, en bas de la période (planche du 25 octobre).
  assert.equal(etatDeLaPeriode({ aJustifier: 0, ticketsPerdus: 1 }), "Tout est justifié");
  assert.equal(ticketsPerdusEnMots(0), null);
  assert.equal(ticketsPerdusEnMots(1), "1 ticket perdu");
  assert.equal(ticketsPerdusEnMots(2), "2 tickets perdus");
});

// ─── Les bornes et les noms des périodes ─────────────────────────────────────

test("les bornes d'un mois, d'un trimestre, d'une année", () => {
  assert.deepEqual(bornesDePeriode("2026-10"), { du: "2026-10-01", au: "2026-10-31" });
  assert.deepEqual(bornesDePeriode("2026-02"), { du: "2026-02-01", au: "2026-02-28" });
  assert.deepEqual(bornesDePeriode("2028-02"), { du: "2028-02-01", au: "2028-02-29" });
  assert.deepEqual(bornesDePeriode("2026-T4"), { du: "2026-10-01", au: "2026-12-31" });
  assert.deepEqual(bornesDePeriode("2026-T1"), { du: "2026-01-01", au: "2026-03-31" });
  assert.deepEqual(bornesDePeriode("2026"), { du: "2026-01-01", au: "2026-12-31" });
});

test("une adresse tapée à la main n'ouvre pas un relevé au hasard", () => {
  for (const c of ["2026-13", "2026-00", "2026-T5", "26-10", "octobre", "", "2026-10-01"]) assert.equal(bornesDePeriode(c), null, c);
});

test("les noms des périodes et des jours", () => {
  assert.equal(libellePeriode("2026-10"), "Octobre 2026");
  assert.equal(libellePeriode("2026-T1"), "1ᵉʳ trimestre 2026");
  assert.equal(libellePeriode("2026-T4"), "4ᵉ trimestre 2026");
  assert.equal(libellePeriode("2026"), "2026");
  assert.equal(jourEtMois("2026-10-14"), "14 octobre");
  assert.equal(jourEtMois("2026-01-01"), "1ᵉʳ janvier");
});

// ─── Les couleurs, sur les huit chartes ──────────────────────────────────────

test("chaque couleur du dossier se lit sur le fond et la plage des huit chartes", () => {
  const cles = ["catCarburant", "catRepas", "catMateriel", "catHotel", "catTransport", "catAutre", "catVirement", "catRecu", "montantEntree", "montantSortie"] as const;
  assert.equal(CHARTES.length, 8);
  for (const c of CHARTES) {
    for (const cle of cles) {
      const v = c.jetons[cle];
      assert.match(v, /^#[0-9a-f]{6}$/i, `${c.nom} : ${cle} n'est pas une couleur (${v})`);
      assert.ok(contraste(v, c.jetons.cream) >= 4.5, `${c.nom} : ${cle} ne se lit pas sur le fond`);
      assert.ok(contraste(v, c.jetons.card) >= 4.5, `${c.nom} : ${cle} ne se lit pas sur la plage`);
    }
  }
});

test("les catégories restent distinctes l'une de l'autre en Nuit", () => {
  const nuit = CHARTES.find((c) => c.nom === "nuit")!;
  const cles = ["catCarburant", "catRepas", "catMateriel", "catHotel", "catTransport", "catVirement"] as const;
  assert.equal(new Set(cles.map((k) => nuit.jetons[k])).size, cles.length);
});

// ─── Lot 3 : le dossier en cours, son arrêt, sa garde ───────────────────────

test("sans dossier arrêté, le dossier en cours part du 1ᵉʳ janvier", () => {
  assert.deepEqual(periodeDuDossierEnCours(new Date("2026-10-24T10:00:00Z"), null), { du: "2026-01-01", au: "2026-10-24" });
});

test("après un arrêt, le dossier suivant part du lendemain, même en fin d'année", () => {
  assert.equal(periodeDuDossierEnCours(new Date("2027-02-01T10:00:00Z"), "2026-12-31").du, "2027-01-01");
  assert.equal(periodeDuDossierEnCours(new Date("2026-10-24T10:00:00Z"), "2026-06-30").du, "2026-07-01");
});

test("un arrêt dans le futur, avant le début, ou illisible est refusé", () => {
  const aujourdhui = "2026-10-24";
  assert.equal(refusDArret({ du: "2026-01-01", au: "2026-10-24", aujourdhui }), null);
  assert.match(refusDArret({ du: "2026-01-01", au: "2026-10-25", aujourdhui }) ?? "", /pas encore passée/);
  assert.match(refusDArret({ du: "2026-05-01", au: "2026-04-30", aujourdhui }) ?? "", /avant le début/);
  assert.match(refusDArret({ du: "2026-01-01", au: "24/10/2026", aujourdhui }) ?? "", /pas lisible/);
  assert.match(refusDArret({ du: "2026-01-01", au: "2026-10-24x", aujourdhui }) ?? "", /pas lisible/);
});

// Trouvé le 15 décembre 2026, en vérifiant l'aspect comptable : rien
// n'empêchait un dossier de passer la fin d'exercice. Arrêté le 15 janvier
// depuis le 1er décembre, son FEC mêlait deux exercices, et le comptable ne
// pouvait plus le ranger dans l'un ou l'autre.
test("un dossier ne passe pas la fin de l'exercice, et la phrase dit la date", () => {
  assert.equal(refusDExercice({ du: "2026-01-01", au: "2026-12-31", moisFin: 12 }), null);
  assert.equal(refusDExercice({ du: "2026-12-31", au: "2026-12-31", moisFin: 12 }), null);
  assert.equal(
    refusDExercice({ du: "2026-12-01", au: "2027-01-15", moisFin: 12 }),
    "Un dossier ne passe pas la fin de votre exercice. Arrêtez celui-ci au 31 décembre 2026."
  );
  // Une société qui finit au 30 juin : juin et juillet ne vont pas ensemble.
  assert.match(refusDExercice({ du: "2026-06-01", au: "2026-07-15", moisFin: 6 }) ?? "", /au 30 juin 2026\.$/);
  assert.equal(refusDExercice({ du: "2026-07-01", au: "2027-06-30", moisFin: 6 }), null);
  // Février d'une année bissextile, pour un exercice clos fin février.
  assert.match(refusDExercice({ du: "2028-02-01", au: "2028-03-01", moisFin: 2 }) ?? "", /au 29 février 2028\.$/);
});

test("l'écran propose d'arrêter au plus tard à la fin de l'exercice", () => {
  assert.equal(finProposee({ du: "2026-12-01", aujourdhui: "2026-12-15", moisFin: 12 }), "2026-12-15");
  assert.equal(finProposee({ du: "2026-12-01", aujourdhui: "2027-01-15", moisFin: 12 }), "2026-12-31");
  // Le premier dossier part du 1er janvier : une société close au 30 juin s'arrête d'abord là.
  assert.equal(finProposee({ du: "2026-01-01", aujourdhui: "2026-12-15", moisFin: 6 }), "2026-06-30");
  // Ce qui est proposé, le serveur l'accepte.
  for (const [du, aujourdhui, moisFin] of [["2026-12-01", "2027-01-15", 12], ["2026-01-01", "2026-12-15", 6], ["2025-03-01", "2026-12-15", 3]] as const) {
    assert.equal(refusDExercice({ du, au: finProposee({ du, aujourdhui, moisFin }), moisFin }), null);
  }
});

// Sa capture du 15 décembre 2026 : arrêté au jour même, l'écran proposait
// « Le dossier ira du 16 décembre 2026 au 15 décembre 2026 », puis l'aperçu
// refusait. Le lendemain du dernier arrêt est demain : rien à arrêter avant.
test("le jour d'un arrêt, il n'y a plus rien à arrêter avant demain", () => {
  const aujourdhui = "2026-12-15";
  const { du } = periodeDuDossierEnCours(new Date("2026-12-15T05:55:00Z"), aujourdhui);
  assert.equal(du, "2026-12-16");
  assert.equal(rienAArreter({ du, aujourdhui }), true);
  assert.equal(rienAArreter({ du: "2026-12-15", aujourdhui }), false, "arrêté la veille, aujourd'hui s'arrête");
  assert.equal(rienAArreter({ du: "2026-01-01", aujourdhui }), false);
  // Ce que disent l'en-tête, la case du relevé et la banque : jamais « en cours depuis demain ».
  assert.deepEqual(debutDuDossierEnMots({ du, aujourdhui }), { titre: "Prochain dossier", depuis: "à partir du" });
  assert.deepEqual(debutDuDossierEnMots({ du: "2026-12-01", aujourdhui }), { titre: "Dossier en cours", depuis: "depuis le" });
});

// Trouvé le 15 décembre 2026 en vérifiant l'aspect comptable, à sa demande :
// une facture faite le soir d'un arrêt au jour même, une ligne de banque qui
// arrive trois jours après, un paiement noté après coup n'entraient dans
// AUCUN dossier. Ce qui fait partie d'un dossier se lit par la date ET par le
// moment où la chose a été saisie.
test("ce qui arrive après un arrêt, daté d'un jour déjà arrêté, va au dossier suivant, et une seule fois", () => {
  const arret15 = new Date("2026-12-15T05:55:00Z");
  const arret31 = new Date("2027-01-02T09:00:00Z");
  const premier: FenetreDuDossier = { du: "2026-12-01", au: "2026-12-15", debut: "2026-12-01", apres: null, jusqua: arret15 };
  const second: FenetreDuDossier = { du: "2026-12-16", au: "2026-12-31", debut: "2026-12-01", apres: arret15, jusqua: arret31 };
  const enCours: FenetreDuDossier = { du: "2027-01-01", au: "2027-01-05", debut: "2026-12-01", apres: arret31, jusqua: null };
  const dossiers = [premier, second, enCours];
  const ou = (jour: string, saisiLe: Date | null) => dossiers.flatMap((f, i) => (dansLeDossier(f, jour, saisiLe) ? [i] : []));

  assert.deepEqual(ou("2026-12-10", new Date("2026-12-10T10:00:00Z")), [0], "saisie à son jour");
  assert.deepEqual(ou("2026-12-15", new Date("2026-12-15T17:00:00Z")), [1], "la facture du soir de l'arrêt");
  assert.deepEqual(ou("2026-12-11", new Date("2026-12-18T08:00:00Z")), [1], "la ligne de banque en retard");
  assert.deepEqual(ou("2026-12-31", new Date("2027-01-03T08:00:00Z")), [2], "la ligne du 31 arrivée le 3 janvier");
  assert.deepEqual(ou("2026-12-20", new Date("2026-12-20T08:00:00Z")), [1]);
  assert.deepEqual(ou("2026-11-28", new Date("2026-12-18T08:00:00Z")), [], "avant le tout premier dossier, rien n'entre jamais");
  assert.deepEqual(ou("2027-01-06", new Date("2027-01-06T08:00:00Z")), [], "après le dernier jour, pas encore");
  assert.deepEqual(ou("2026-12-10", null), [0], "saisie d'avant les horodatages : sa date seule décide");
});

test("un dossier est gardé dix ans, et un 29 février devient le 28", () => {
  assert.equal(gardeJusquAu("2026-12-31"), "2036-12-31");
  assert.equal(gardeJusquAu("2028-02-29"), "2038-02-28");
});

test("la carte prévient dans les trois mois avant l'effacement, ni avant, ni après", () => {
  assert.equal(echeanceProche("2036-12-31", "2036-10-01"), true);
  assert.equal(echeanceProche("2036-12-31", "2036-12-31"), true);
  assert.equal(echeanceProche("2036-12-31", "2036-09-29"), false);
  assert.equal(echeanceProche("2036-12-31", "2037-01-01"), false);
});

test("le nom d'un dossier et sa taille se lisent", () => {
  assert.equal(jourDeLettre("2026-01-01"), "1ᵉʳ janvier 2026");
  assert.equal(tailleLisible(42_000), "42 Ko");
  assert.equal(tailleLisible(300), "1 Ko", "un fichier n'a jamais l'air vide");
  assert.equal(tailleLisible(3_450_000), "3,5 Mo");
});

test("la ligne du fichier dit sa taille et ses lignes, comme la planche A du 27 octobre", () => {
  assert.equal(tailleEtLignes(774_000, 60), "774 Ko, 60 lignes");
  assert.equal(tailleEtLignes(42_000, 1), "42 Ko, 1 ligne");
  assert.equal(tailleEtLignes(42_000, 0), "42 Ko, aucune ligne");
});

// ─── Lot 4 : le verdict du comptable ─────────────────────────────────────────

test("le verdict tient tant que la justification de la ligne n'a pas bougé", () => {
  const le = new Date("2026-10-20T10:00:00Z");
  assert.deepEqual(etatDeVerification(null, le), { etat: "a_verifier" });
  assert.deepEqual(etatDeVerification({ verdict: "valide", note: null, avaitValide: false, ligneJustifieeLe: le }, new Date(le)), { etat: "valide" });
  assert.deepEqual(
    etatDeVerification({ verdict: "rejete", note: "Pas le bon", avaitValide: true, ligneJustifieeLe: le }, new Date(le)),
    { etat: "rejete", note: "Pas le bon", avaitValide: true }
  );
});

test("le patron re-justifie : un rejet devient « corrigée », une validation repart à vérifier", () => {
  const avant = new Date("2026-10-20T10:00:00Z");
  const apres = new Date("2026-10-21T10:00:00Z");
  assert.deepEqual(etatDeVerification({ verdict: "rejete", note: "x", avaitValide: false, ligneJustifieeLe: avant }, apres), { etat: "corrigee", note: "x" });
  assert.deepEqual(etatDeVerification({ verdict: "valide", note: null, avaitValide: false, ligneJustifieeLe: avant }, apres), { etat: "a_verifier" });
  assert.deepEqual(etatDeVerification({ verdict: "valide", note: null, avaitValide: false, ligneJustifieeLe: avant }, null), { etat: "a_verifier" });
});

test("la raison d'un rejet se nettoie, et rien d'écrit reste rien", () => {
  assert.equal(noteDuRejet("  Pas   le bon\n ticket "), "Pas le bon ticket");
  assert.equal(noteDuRejet("   "), null);
  assert.equal(noteDuRejet(null), null);
  assert.equal(noteDuRejet("x".repeat(1500))?.length, 1000);
});

test("l'avancement compte les validées et les rejetées, jamais les corrigées", () => {
  assert.deepEqual(
    avancementDeLaVerification([{ etat: "valide" }, { etat: "rejete", note: null, avaitValide: false }, { etat: "corrigee", note: null }, { etat: "a_verifier" }]),
    { verifiees: 2, rejetees: 1, total: 4 }
  );
});

// ─── Le virement reçu sans facture d'Atlas, et l'écart de montant ───────────
// Sa remarque du 25 octobre 2026 : un virement reçu qu'aucune facture d'Atlas
// n'explique ne pouvait se régler nulle part, et le dossier ne s'arrêtait plus.
// Et le même jour : « je pouvais valider une facture qui n'était pas du montant ».

test("un virement reçu a ses six réponses à lui, et un virement envoyé les siennes", () => {
  assert.deepEqual(motifsDuSens("entree").map((m) => libelleMotif(m, "entree")), [
    "Un remboursement",
    "Mon argent perso",
    "Un prêt",
    "Une aide, une subvention",
    "Entre mes comptes",
    "Espèces déposées",
  ]);
  assert.deepEqual(motifsDuSens("sortie").map((m) => libelleMotif(m, "sortie")), [
    "Un fournisseur",
    "Un salaire",
    "Un loyer",
    "Impôts, cotisations",
    "Un prêt",
    "Pour moi",
  ]);
});

test("une réponse d'un sens ne vaut pas pour l'autre", () => {
  assert.equal(estMotif("remboursement", "entree"), true);
  assert.equal(estMotif("remboursement", "sortie"), false);
  assert.equal(estMotif("salaire", "entree"), false);
  assert.equal(estMotif("salaire", "sortie"), true);
  assert.equal(estMotif("perso", "entree"), true);
  assert.equal(estMotif("n'importe quoi", "entree"), false);
  assert.equal(estMotif(undefined, "sortie"), false);
});

test("une entrée justifiée par sa nature reste un virement reçu, de sa couleur", () => {
  assert.equal(categorieDeLaLigne({ sens: "entree", libelle: "VIR M DUPONT", natureDuTicket: null, justification: "motif" }), "recu");
  assert.equal(categorieDeLaLigne({ sens: "entree", libelle: "VIR M DUPONT", natureDuTicket: null, justification: "facture_hors_atlas" }), "recu");
});

test("une sortie justifiée par une facture jointe est un virement, de sa couleur", () => {
  assert.equal(categorieDeLaLigne({ sens: "sortie", libelle: "PRLV TOTALENERGIES", natureDuTicket: null, justification: "facture_hors_atlas" }), "virement");
});

test("l'écart se mesure au centime, et un montant illisible n'est pas un écart", () => {
  assert.deepEqual(ecartDeMontant("62.40", "62.40"), { genre: "juste" });
  assert.deepEqual(ecartDeMontant("1450.00", "1450"), { genre: "juste" });
  assert.deepEqual(ecartDeMontant("0.30", "0.3"), { genre: "juste" });
  assert.deepEqual(ecartDeMontant("67.89", "62.40"), { genre: "ecart", ligne: 6789, piece: 6240 });
  assert.deepEqual(ecartDeMontant("62.40", "62.04"), { genre: "ecart", ligne: 6240, piece: 6204 });
  assert.deepEqual(ecartDeMontant("62.40", null), { genre: "inconnu" });
  assert.deepEqual(ecartDeMontant("62.40", "soixante"), { genre: "inconnu" });
});

test("l'écart se dit dans le sens de la ligne", () => {
  assert.equal(ecartEnMots({ ligne: 6789, piece: 6240 }, "sortie"), `Il manque une pièce de ${enEurosAttendu(5.49)}.`);
  assert.equal(ecartEnMots({ ligne: 4890, piece: 5200 }, "sortie"), `La pièce dépasse la ligne de ${enEurosAttendu(3.1)}.`);
  assert.equal(ecartEnMots({ ligne: 86400, piece: 172800 }, "entree"), `Ce virement en paie une partie, il restera ${enEurosAttendu(864)}.`);
  assert.equal(ecartEnMots({ ligne: 172800, piece: 86400 }, "entree"), `Le virement dépasse la facture de ${enEurosAttendu(864)}.`);
});

test("la pièce qui ne tombe pas juste se signale partout de la même façon", () => {
  assert.equal(suiteDeLaPiece({ genre: "juste" }, "sortie"), "");
  assert.equal(suiteDeLaPiece({ genre: "inconnu" }, "sortie"), "");
  assert.equal(suiteDeLaPiece({ genre: "ecart", ligne: 145000, piece: 138640 }, "sortie"), ` de ${enEurosAttendu(1386.4)}, pas le montant`);
  assert.equal(suiteDeLaPiece({ genre: "ecart", ligne: 86400, piece: 172800 }, "entree"), ", payée en partie");
  assert.equal(suiteDeLaPiece({ genre: "ecart", ligne: 172800, piece: 86400 }, "entree"), ` de ${enEurosAttendu(864)}, pas le montant`);
  // Payée en partie se dit sans alerte ; le reste s'alerte.
  assert.equal(ecartSignale({ genre: "ecart", ligne: 86400, piece: 172800 }, "entree"), false);
  assert.equal(ecartSignale({ genre: "ecart", ligne: 172800, piece: 86400 }, "entree"), true);
  assert.equal(ecartSignale({ genre: "ecart", ligne: 6789, piece: 6240 }, "sortie"), true);
  assert.equal(ecartSignale({ genre: "juste" }, "sortie"), false);
});

test("les pièces du même montant viennent d'abord, sans changer l'ordre des autres", () => {
  const pieces = [
    { nom: "A", montant: "386.40" },
    { nom: "B", montant: "1450.00" },
    { nom: "C", montant: null },
    { nom: "D", montant: "1450" },
  ];
  assert.deepEqual(
    justesDAbord(pieces, "1450.00", (p) => p.montant).map((p) => p.nom),
    ["B", "D", "A", "C"]
  );
});

test("un total nul s'écrit sans signe, les autres avec le leur", () => {
  assert.equal(totalSigne(0, "sortie"), enEurosAttendu(0));
  assert.equal(totalSigne(0, "entree"), enEurosAttendu(0));
  assert.equal(totalSigne(145000, "sortie"), `−${enEurosAttendu(1450)}`);
  assert.equal(totalSigne(86400, "entree"), `+${enEurosAttendu(864)}`);
  assert.equal(totalSigne(6789, "sortie", "-"), `-${enEurosAttendu(67.89)}`);
});

// **« 2026 » ne compte plus dix jours en se disant l'année** — sa remarque du
// 8 novembre 2026 sur « Pour mon comptable » : « si c'est dossier en cours
// depuis le 28 octobre, il ne faut pas que ça nous induise en erreur ». Une
// période que le dossier ne couvre qu'en partie dit où elle commence ; une
// période entière garde son nom.
test("une période entamée par le dossier dit où elle commence, une période entière garde son nom", () => {
  assert.equal(libelleDansLeDossier("2026", "2026-10-28"), "2026, depuis le 28 octobre");
  assert.equal(libelleDansLeDossier("2026-T4", "2026-10-28"), "4ᵉ trimestre 2026, depuis le 28 octobre");
  assert.equal(libelleDansLeDossier("2026-10", "2026-10-28"), "Octobre 2026, depuis le 28 octobre");
  assert.equal(libelleDansLeDossier("2026-11", "2026-10-28"), "Novembre 2026");
  assert.equal(libelleDansLeDossier("2026-10", "2026-10-01"), "Octobre 2026");
  assert.equal(libelleDansLeDossier("2026", "2026-01-01"), "2026");
});

// **« Depuis le 1er janvier » ne se dit que s'il est vrai** : une banque qui ne
// donne que 90 jours fait commencer l'année au premier jour donné, et l'écran
// comme l'assistant le disent (sa demande du 8 novembre 2026).
test("l'année commence au premier jour que la banque a donné, jamais avant", () => {
  assert.equal(debutCouvert("2026-01-01", "2026-08-12"), "2026-08-12");
  assert.equal(debutCouvert("2026-01-01", "2025-03-02"), "2026-01-01");
  assert.equal(debutCouvert("2026-01-01", null), "2026-01-01");
});

test("les totaux d'un relevé se comptent en centimes, entrées et sorties à part", () => {
  const t = totauxDuReleve([
    { montant: "62.40", sens: "sortie" },
    { montant: "0.10", sens: "sortie" },
    { montant: "0.20", sens: "sortie" },
    { montant: "500.00", sens: "entree" },
  ]);
  assert.deepEqual(t, { entrees: 50000, sorties: 6270 });
  // Une facture à payer n'est pas sortie ; dite payée ensuite, elle l'est.
  assert.equal(totauxDuReleve([{ montant: "480.00", sens: "sortie", paiementAPart: "a-payer" }]).sorties, 0);
  assert.equal(totauxDuReleve([{ montant: "480.00", sens: "sortie", paiementAPart: "paye" }]).sorties, 48000);
});

// Le 15 décembre 2026 : ce qu'un dossier arrêté a reçu ne se retouche plus,
// sauf la ligne que son comptable a rejetée.
test("le dossier qui range une ligne : celui qui l'a reçue à son arrêt, jamais le suivant", () => {
  const janvier = { id: "jan", du: "2026-01-01", au: "2026-01-31", arreteLe: new Date("2026-02-05T10:00:00Z") };
  const fevrier = { id: "fev", du: "2026-02-01", au: "2026-02-28", arreteLe: new Date("2026-03-04T10:00:00Z") };
  const arrets = [janvier, fevrier];
  assert.equal(arretQuiRange(arrets, "2026-01-20", new Date("2026-01-21T08:00:00Z"))?.id, "jan");
  // Datée de janvier, saisie après son arrêt : elle va au dossier de février.
  assert.equal(arretQuiRange(arrets, "2026-01-20", new Date("2026-02-10T08:00:00Z"))?.id, "fev");
  // Saisie après le dernier arrêt : elle est dans l'en cours, aucun ne la range.
  assert.equal(arretQuiRange(arrets, "2026-02-20", new Date("2026-03-05T08:00:00Z")), null);
  assert.equal(arretQuiRange([], "2026-01-20", new Date("2026-01-21T08:00:00Z")), null);
});

test("une ligne rangée est figée, sauf si le comptable l'a rejetée", () => {
  assert.equal(ligneFigee(false, null), false);
  assert.equal(ligneFigee(true, null), true);
  assert.equal(ligneFigee(true, "valide"), true);
  assert.equal(ligneFigee(true, "rejete"), false);
});

// Le 15 décembre 2026 : `ecrituresEquilibrees` ne tournait qu'en suite.
// Un FEC qui ne tombe pas juste se rangerait, et ne changerait plus.
test("un dossier dont le FEC ne tombe pas juste ne s'arrête pas", () => {
  const ecriture = (num: string, debit: number, credit: number) => ({ num, debit, credit }) as EcritureFec;
  const juste = ecrituresEquilibrees([ecriture("VT202601010001", 1200, 0), ecriture("VT202601010001", 0, 1200)]);
  assert.equal(refusDuDossierCompose({ enAttente: 0, desequilibrees: juste.desequilibrees }), null);
  const faux = ecrituresEquilibrees([ecriture("BQ202601010002", 1200, 0), ecriture("BQ202601010002", 0, 1199)]);
  assert.match(refusDuDossierCompose({ enAttente: 0, desequilibrees: faux.desequilibrees }) ?? "", /^Le FEC de ce dossier ne tombe pas juste \(écriture BQ202601010002\)\. C'est une erreur de Cause/);
  assert.match(refusDuDossierCompose({ enAttente: 2, desequilibrees: [] }) ?? "", /^2 lignes à justifier avant cette date/);
  assert.match(refusDuDossierCompose({ enAttente: 1, desequilibrees: [] }) ?? "", /^1 ligne à justifier avant cette date/);
});

test("le Check up ne dit « Tout est justifié » que si plus rien n'attend au dossier, ticket sans paiement compris", () => {
  assert.equal(bilanDuCheckUp({ vues: 3, relies: 3, restent: 0 }), "3 lignes vues, 3 reliées. Tout est justifié.");
  assert.equal(bilanDuCheckUp({ vues: 1, relies: 1, restent: 1 }), "1 ligne vue, 1 reliée. 1 attend votre réponse.");
  assert.equal(bilanDuCheckUp({ vues: 0, relies: 0, restent: 2 }), "2 lignes attendent votre réponse.");
  assert.equal(bilanDuCheckUp({ vues: 0, relies: 0, restent: 0 }), "Rien à vérifier.");
});

test("un règlement entre en comptabilité à sa saisie, ou à l'émission de sa facture si elle est plus tardive", () => {
  const saisi = new Date("2026-11-03T09:00:00Z");
  const emise = new Date("2026-12-05T10:00:00Z");
  assert.equal(reglementSaisiLe(saisi, emise, false).getTime(), emise.getTime());
  assert.equal(reglementSaisiLe(emise, saisi, false).getTime(), emise.getTime());
  assert.equal(reglementSaisiLe(saisi, null, false).getTime(), saisi.getTime());
  // Un acompte dont la TVA est figée entre à sa saisie, même noté avant l'émission (migration 0255).
  assert.equal(reglementSaisiLe(saisi, emise, true).getTime(), saisi.getTime());
});

test("sans banque, le point compte ses pièces, et ne dit pas ce qui est à zéro", () => {
  const sortie = { sens: "sortie" as const };
  const entree = { sens: "entree" as const };
  assert.equal(piecesDuDossier([sortie, sortie, sortie, entree, entree]), "3 achats, 2 règlements");
  assert.equal(piecesDuDossier([sortie]), "1 achat");
  assert.equal(piecesDuDossier([entree]), "1 règlement");
  // L'achat à payer est un achat de ce dossier ; le paiement d'un achat d'avant n'en est pas un de plus.
  assert.equal(piecesDuDossier([{ ...sortie, paiementAPart: "a-payer" }, { ...sortie, paiementAPart: "paye" }, entree]), "1 achat, 1 facture payée, 1 règlement");
});

test("la case de Terminés dit le point de son écran : sans banque, ce qu'il a noté, jamais « Tout est justifié »", () => {
  const sortie = { sens: "sortie" as const };
  const entree = { sens: "entree" as const };
  assert.deepEqual(etatDeLaCaseDuDossier({ banqueReliee: false, aJustifier: 0, pieces: [sortie, sortie, entree] }), { texte: "2 achats, 1 règlement", ton: "neutre" });
  assert.deepEqual(etatDeLaCaseDuDossier({ banqueReliee: false, aJustifier: 0, pieces: [] }), { texte: "Aucune banque reliée", ton: "neutre" });
  // Une ligne lue autrefois qui attend sa pièce se dit toujours, banque ou non.
  assert.deepEqual(etatDeLaCaseDuDossier({ banqueReliee: false, aJustifier: 2, pieces: [sortie, sortie] }), { texte: "2 à justifier", ton: "rouge" });
  assert.deepEqual(etatDeLaCaseDuDossier({ banqueReliee: true, aJustifier: 0, pieces: [sortie] }), { texte: "Tout est justifié", ton: "vert" });
  assert.deepEqual(etatDeLaCaseDuDossier({ banqueReliee: true, aJustifier: 0, pieces: [] }), { texte: "Tout est justifié", ton: "vert" });
  assert.equal(pointSansBanque({ banqueReliee: true, aJustifier: 0, pieces: [sortie] }), null);
  assert.equal(pointSansBanque({ banqueReliee: false, aJustifier: 1, pieces: [sortie] }), null);
  assert.equal(pointSansBanque({ banqueReliee: false, aJustifier: 0, pieces: [] }), null);
});

test("une fenêtre de jours n'est découpée par aucun arrêt : ce qui est saisi plus tard d'un jour d'avant n'y entre pas", () => {
  const f = fenetreDesJours("2026-11-01", "2026-11-30");
  assert.equal(dansLeDossier(f, "2026-11-15", new Date("2026-12-20T10:00:00Z")), true);
  assert.equal(dansLeDossier(f, "2026-10-31", new Date("2026-11-20T10:00:00Z")), false);
  assert.equal(dansLeDossier(f, "2026-12-01", null), false);
});

console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
if (failed > 0) process.exit(1);
