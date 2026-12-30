// Les jours d'école d'un apprenti : sans base de données (`src/lib/jours-d-ecole.ts`).
//
// Sa planche du 9 décembre 2026 (`appli/soignee/apprentie-ecole.html`). Ce que
// la fiche et l'action relisent de la même façon, et la couleur de chacun.

import assert from "node:assert/strict";
import {
  ajouterDesPeriodes,
  basculerUnJour,
  fenetreDuCalendrierDEcole,
  couleurDejaPrise,
  couleursDesApprentis,
  fondDesJoursDEcole,
  joursDesPeriodes,
  moisDuCalendrierDEcole,
  motDuLot,
  PALETTE_ECOLE,
  peintureDuJour,
  periodesDuLot,
  periodesDesJours,
  phraseDesJoursDEcole,
  premiersJoursDEcole,
  quiEstALEcole,
  rangsALEcole,
  relirePeriodesDEcole,
  sansLesJoursDEcole,
  toucherLaLigne,
  toucherLeLot,
  variablesDesApprentis,
  type PeriodeEnAttente,
  type AbsenceAuPlanning,
} from "../src/lib/jours-d-ecole";
import { lendemain } from "../src/lib/jour";
import { CHARTES } from "../src/lib/chartes";

let echecs = 0;
function essai(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

console.log("=== Les jours d'école d'un apprenti ===");

essai("une ligne vide s'efface, une ligne à moitié se refuse", () => {
  const r = relirePeriodesDEcole([
    { premierJour: "2026-12-14", dernierJour: "2026-12-18" },
    { premierJour: "", dernierJour: "" },
  ]);
  assert.deepEqual(r, { ok: true, periodes: [{ premierJour: "2026-12-14", dernierJour: "2026-12-18" }] });
  assert.deepEqual(relirePeriodesDEcole([{ premierJour: "2027-03-08", dernierJour: "" }]), {
    ok: false,
    raison: "Une période n'a pas ses deux dates.",
  });
});

essai("une période qui finit avant de commencer se refuse, une date impossible aussi", () => {
  assert.deepEqual(relirePeriodesDEcole([{ premierJour: "2027-03-08", dernierJour: "2027-03-05" }]), {
    ok: false,
    raison: "Une période finit avant de commencer.",
  });
  assert.equal(relirePeriodesDEcole([{ premierJour: "2027-02-30", dernierJour: "2027-03-02" }]).ok, false);
});

essai("les périodes se trient, et celles qui se touchent n'en font qu'une", () => {
  const r = relirePeriodesDEcole([
    { premierJour: "2027-01-11", dernierJour: "2027-01-15" },
    { premierJour: "2026-12-14", dernierJour: "2026-12-16" },
    { premierJour: "2026-12-17", dernierJour: "2026-12-18" },
  ]);
  assert.deepEqual(r, {
    ok: true,
    periodes: [
      { premierJour: "2026-12-14", dernierJour: "2026-12-18" },
      { premierJour: "2027-01-11", dernierJour: "2027-01-15" },
    ],
  });
});

essai("le calendrier n'allume que les jours ouvrés, jamais le week-end ni le férié", () => {
  const jours = joursDesPeriodes([{ premierJour: "2026-12-21", dernierJour: "2026-12-27" }]);
  // Le 25 est Noël, le 26 et le 27 un samedi et un dimanche.
  assert.deepEqual([...jours], ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"]);
});

essai("le vendredi et le lundi suivant ne font qu'une période", () => {
  assert.deepEqual(periodesDesJours(["2026-12-18", "2026-12-21", "2026-12-14"]), [
    { premierJour: "2026-12-14", dernierJour: "2026-12-14" },
    { premierJour: "2026-12-18", dernierJour: "2026-12-21" },
  ]);
});

essai("un jour touché entre ou sort, et une ligne pas remplie reste", () => {
  const avant = [
    { premierJour: "2026-12-14", dernierJour: "2026-12-18" },
    { premierJour: "", dernierJour: "" },
  ];
  assert.deepEqual(basculerUnJour(avant, "2026-12-16"), [
    { premierJour: "2026-12-14", dernierJour: "2026-12-15" },
    { premierJour: "2026-12-17", dernierJour: "2026-12-18" },
    { premierJour: "", dernierJour: "" },
  ]);
  // Un samedi ne s'allume pas.
  assert.deepEqual(basculerUnJour([], "2026-12-19"), []);
});

essai("sa ligne d'Équipe dit sa prochaine période, rien quand tout est passé", () => {
  const periodes = [
    { premierJour: "2026-11-02", dernierJour: "2026-11-06" },
    { premierJour: "2026-12-14", dernierJour: "2026-12-18" },
  ];
  assert.equal(phraseDesJoursDEcole(periodes, "2026-12-09"), "À l'école du 14 au 18 décembre");
  assert.equal(phraseDesJoursDEcole(periodes, "2026-12-19"), null);
  assert.equal(phraseDesJoursDEcole([{ premierJour: "2027-01-29", dernierJour: "2027-02-02" }], "2027-01-01"), "À l'école du 29 janvier au 2 février");
});

essai("chacun sa couleur : la sienne, sinon la première libre, par rang", () => {
  const c = couleursDesApprentis([
    { rang: 3, couleur: PALETTE_ECOLE[0].fond },
    { rang: 1, couleur: null },
    { rang: 2, couleur: null },
  ]);
  assert.equal(c.get(3), PALETTE_ECOLE[0].fond);
  assert.equal(c.get(1), PALETTE_ECOLE[1].fond);
  assert.equal(c.get(2), PALETTE_ECOLE[2].fond);
});

essai("une couleur déjà portée par un autre apprenti se refuse", () => {
  const apprentis = [
    { rang: 1, couleur: "#F1E3B5" },
    { rang: 3, couleur: null },
  ];
  assert.equal(couleurDejaPrise(apprentis, 3, "#f1e3b5"), 1);
  assert.equal(couleurDejaPrise(apprentis, 1, "#f1e3b5"), null);
  assert.equal(couleurDejaPrise(apprentis, 3, "#cfe6df"), null);
});

essai("plusieurs à l'école le même jour : une bande chacun", () => {
  assert.equal(fondDesJoursDEcole([]), null);
  assert.equal(fondDesJoursDEcole([3]), "var(--atlas-etat-ecole-3)");
  assert.equal(
    fondDesJoursDEcole([1, 3]),
    "linear-gradient(90deg, var(--atlas-etat-ecole-1) 0% 50%, var(--atlas-etat-ecole-3) 50% 100%)"
  );
  assert.equal(quiEstALEcole(["Jean", "Léa"]), "Jean et Léa à l'école");
  assert.equal(quiEstALEcole(["Jean", "Pierre", "Léa"]), "Jean, Pierre et Léa à l'école");
});

essai("le chiffre se lit sur sa couleur, dans toutes les chartes", () => {
  for (const charte of CHARTES) {
    const v = variablesDesApprentis(
      PALETTE_ECOLE.map((p, i) => ({ rang: i + 1, couleur: p.fond })),
      charte
    );
    assert.equal(Object.keys(v).length, PALETTE_ECOLE.length * 2);
  }
});

// Le planning : qui est à l'école ce jour-là, et ce que la légende nomme.
const absencesDuPlanning: AbsenceAuPlanning[] = [
  { rang: 2, premierJour: "2026-12-14", dernierJour: "2026-12-20", nature: "ecole" },
  { rang: 1, premierJour: "2026-12-16", dernierJour: "2026-12-16", nature: "ecole" },
  { rang: 1, premierJour: "2026-12-14", dernierJour: "2026-12-14", nature: "conge" },
  { rang: 3, premierJour: "2026-12-14", dernierJour: "2026-12-18", nature: "ecole" },
  { rang: 2, premierJour: "2026-12-21", dernierJour: "2026-12-25", nature: "ecole" },
];
const apprentisDuPlanning = new Set([1, 2]);

essai("le planning ne peint que l'école des apprentis, par rang", () => {
  // Le congé du rang 1 n'est pas de l'école ; le rang 3 n'est plus apprenti.
  assert.deepEqual(rangsALEcole(absencesDuPlanning, "2026-12-14", apprentisDuPlanning), [2]);
  assert.deepEqual(rangsALEcole(absencesDuPlanning, "2026-12-16", apprentisDuPlanning), [1, 2]);
  assert.deepEqual(rangsALEcole(absencesDuPlanning, "2026-12-17", new Set<number>()), []);
});

essai("le week-end n'est jamais peint, et Noël reste Noël", () => {
  assert.deepEqual(rangsALEcole(absencesDuPlanning, "2026-12-19", apprentisDuPlanning), []);
  assert.deepEqual(rangsALEcole(absencesDuPlanning, "2026-12-25", apprentisDuPlanning), []);
  assert.deepEqual(rangsALEcole(absencesDuPlanning, "2026-12-24", apprentisDuPlanning), [2]);
});

essai("la légende nomme le premier jour de chacun, et rien de plus", () => {
  const jours = Array.from({ length: 31 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);
  const legende = premiersJoursDEcole([...jours].reverse(), (j) =>
    rangsALEcole(absencesDuPlanning, j, apprentisDuPlanning)
  );
  assert.deepEqual(legende, [
    { rang: 1, premier: "2026-12-16" },
    { rang: 2, premier: "2026-12-14" },
  ]);
  assert.deepEqual(
    premiersJoursDEcole(["2026-11-02"], (j) => rangsALEcole(absencesDuPlanning, j, apprentisDuPlanning)),
    []
  );
});

essai("les absences qu'on règle à la main laissent l'école à sa fiche", () => {
  const reglables = sansLesJoursDEcole(absencesDuPlanning);
  assert.deepEqual(
    reglables.map((a) => a.nature),
    ["conge"]
  );
  assert.equal(sansLesJoursDEcole([{ nature: null }, { nature: undefined }]).length, 2);
});

// ─── Sa planche du 25 décembre 2026 : « A, plusieurs d'un coup » ─────────

const touchers = (jours: string[], deja = new Set<string>()) =>
  jours.reduce<PeriodeEnAttente[]>((lot, j) => toucherLeLot(lot, j, deja), []);

essai("sa séquence : le 8 puis le 15, le 25 puis le 29, deux périodes d'un coup", () => {
  const lot = touchers(["2027-01-08", "2027-01-15", "2027-01-25", "2027-01-29"]);
  assert.deepEqual(periodesDuLot(lot), [
    { premierJour: "2027-01-08", dernierJour: "2027-01-15" },
    { premierJour: "2027-01-25", dernierJour: "2027-01-29" },
  ]);
  assert.equal(motDuLot(lot), "Ajouter les 2 périodes");
});

essai("un jour avant le début le remplace ; le même jour retouché se retire, comme sur la planche", () => {
  assert.deepEqual(touchers(["2027-01-27", "2027-01-20"]), [{ premierJour: "2027-01-20", dernierJour: null }]);
  assert.deepEqual(touchers(["2027-01-20", "2027-01-20"]), []);
});

essai("un jour d'une période en attente la retire, un jour déjà enregistré ne bouge pas", () => {
  const lot = touchers(["2027-01-08", "2027-01-15", "2027-01-12"]);
  assert.deepEqual(lot, []);
  assert.equal(motDuLot(lot), "Fermer");
  assert.deepEqual(touchers(["2027-01-12"], new Set(["2027-01-12"])), []);
});

essai("une période laissée ouverte est le seul jour touché", () => {
  const lot = touchers(["2027-01-08", "2027-01-15", "2027-02-03"]);
  assert.equal(motDuLot(lot), "Ajouter les 2 périodes");
  assert.deepEqual(periodesDuLot(lot)[1], { premierJour: "2027-02-03", dernierJour: "2027-02-03" });
  assert.equal(motDuLot(touchers(["2027-02-03"])), "Ajouter la période");
});

essai("« Du » puis « Au » d'une ligne : un seul calendrier pour les deux dates", () => {
  const du = toucherLaLigne({ premierJour: "", dernierJour: "" }, "2027-01-11", "du");
  assert.deepEqual(du, { periode: { premierJour: "2027-01-11", dernierJour: "" }, attend: "au" });
  assert.deepEqual(toucherLaLigne(du.periode, "2027-01-15", "au"), {
    periode: { premierJour: "2027-01-11", dernierJour: "2027-01-15" },
    attend: null,
  });
  // Un « Au » avant « Du » devient le nouveau « Du ».
  assert.deepEqual(toucherLaLigne({ premierJour: "2027-01-11", dernierJour: "2027-01-15" }, "2027-01-04", "au"), {
    periode: { premierJour: "2027-01-04", dernierJour: "" },
    attend: "au",
  });
});

essai("la peinture : les bouts, les jours ouvrés entre, puis les jours déjà pris", () => {
  const enChoix = [{ premierJour: "2027-01-08", dernierJour: "2027-01-15" }];
  const deja = new Set(["2027-01-20"]);
  assert.equal(peintureDuJour("2027-01-08", enChoix, deja), "bout");
  assert.equal(peintureDuJour("2027-01-11", enChoix, deja), "entre");
  assert.equal(peintureDuJour("2027-01-09", enChoix, deja), null, "un samedi entre deux bouts ne s'allume pas");
  assert.equal(peintureDuJour("2027-01-20", enChoix, deja), "pris");
  assert.equal(peintureDuJour("2027-01-21", enChoix, deja), null);
});

essai("ajouter des périodes : sans doubler, rangées par date, une ligne incomplète à la fin", () => {
  const r = ajouterDesPeriodes(
    [
      { premierJour: "2027-02-01", dernierJour: "2027-02-05" },
      { premierJour: "", dernierJour: "" },
    ],
    [
      { premierJour: "2027-01-11", dernierJour: "2027-01-15" },
      { premierJour: "2027-02-01", dernierJour: "2027-02-05" },
    ]
  );
  assert.deepEqual(
    r.map((p) => p.premierJour),
    ["2027-01-11", "2027-02-01", ""]
  );
});

essai("la fenêtre du calendrier : ce mois-ci et les douze suivants, l'année qui change comprise", () => {
  assert.deepEqual(fenetreDuCalendrierDEcole("2026-12-25"), { premierMois: "2026-12", dernierMois: "2027-12" });
  assert.deepEqual(fenetreDuCalendrierDEcole("2027-01-04"), { premierMois: "2027-01", dernierMois: "2028-01" });
  // Le mois d'une ligne, ramené dans la fenêtre des deux côtés.
  assert.equal(moisDuCalendrierDEcole("2027-03-08", "2026-12-25"), "2027-03");
  assert.equal(moisDuCalendrierDEcole("2026-10-05", "2026-12-25"), "2026-12");
  assert.equal(moisDuCalendrierDEcole("2029-05-07", "2026-12-25"), "2027-12");
  assert.equal(moisDuCalendrierDEcole("", "2026-12-25"), "2026-12");
});

essai("sans limite de période (sa demande du 25 décembre 2026) : soixante et une se relisent", () => {
  const jours: { premierJour: string; dernierJour: string }[] = [];
  for (let j = "2027-01-04"; jours.length < 61; ) {
    jours.push({ premierJour: j, dernierJour: j });
    for (let k = 0; k < 7; k++) j = lendemain(j);
  }
  const r = relirePeriodesDEcole(jours);
  assert.ok(r.ok, r.ok ? "" : r.raison);
  assert.equal(r.ok && r.periodes.length, 61);
});

if (echecs) {
  console.log(`\n❌ ${echecs} échec(s).`);
  process.exit(1);
}
console.log("\n✅ Les jours d'école se lisent juste.");
