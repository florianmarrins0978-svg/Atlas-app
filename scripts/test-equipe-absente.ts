import assert from "node:assert/strict";
import {
  absenteCeCreneau,
  cocheRefusee,
  joursPresentsSurLeChantier,
  joursDuChantier,
  type AbsenceDUneEquipe,
  type ChantierPourAbsence,
} from "../src/lib/equipe-absente";

// **On ne coche pas quelqu'un qui n'est pas là** — son signalement du
// 7 septembre 2026 : *« j'ai mis Julien en congé, la feuille le dit aussi, or je
// peux quand même sélectionner Julien ce jour. »*
//
// Ce que cette suite défend : la RÈGLE, jamais une allure d'écran
// (`CLAUDE.md` §5 bis). Le gris se mesure au navigateur ; ici on fixe qui peut
// être coché, et c'est ce que le serveur applique aussi.

let echecs = 0;
function cas(nom: string, verifier: () => void) {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Julien (rang 1) est en congé le jeudi 10 — la situation de sa capture. */
const CONGE: AbsenceDUneEquipe[] = [
  { rang: 1, premierJour: "2026-09-10", dernierJour: "2026-09-10" },
];

/** Un chantier d'une journée, le 10. */
const LE_10: ChantierPourAbsence = {
  datePlanifiee: "2026-09-10",
  creneauDebut: "matin",
  dureeDemiJournees: 2,
  creneaux: null,
};

console.log("=== On ne coche pas quelqu'un qui n'est pas là ===");

// ── Ce que le chantier traverse ────────────────────────────────────────────

cas("un chantier d'une journée ne traverse qu'un jour", () => {
  assert.deepEqual(joursDuChantier(LE_10), ["2026-09-10"]);
});

cas("un chantier de deux jours en traverse DEUX — la coche vaut pour les deux", () => {
  assert.deepEqual(
    joursDuChantier({ ...LE_10, dureeDemiJournees: 4 }),
    ["2026-09-10", "2026-09-11"]
  );
});

cas("un chantier PAS ENCORE POSÉ ne traverse rien, et ne refuse rien", () => {
  const nulPart: ChantierPourAbsence = { datePlanifiee: null, creneauDebut: null, dureeDemiJournees: null, creneaux: null };
  assert.deepEqual(joursDuChantier(nulPart), []);
  assert.equal(cocheRefusee(1, nulPart, CONGE, false, "matin"), false);
});

cas("sans créneau écrit (avant la migration 0019), il part du matin", () => {
  assert.deepEqual(joursDuChantier({ ...LE_10, creneauDebut: null }), ["2026-09-10"]);
});

// **Un chantier posé en morceaux ne traverse pas les jours d'entre eux.** Le
// bloc recalculé de sa date et de sa durée (le 10, le 11) n'est pas là où il
// est posé (le 10, le 14) : la coche se jugeait sur d'autres jours.
const LE_10_ET_LE_14: ChantierPourAbsence = {
  datePlanifiee: "2026-09-10",
  creneauDebut: "matin",
  dureeDemiJournees: 4,
  creneaux: [
    { jour: "2026-09-10", moment: "matin" },
    { jour: "2026-09-10", moment: "apres_midi" },
    { jour: "2026-09-14", moment: "matin" },
    { jour: "2026-09-14", moment: "apres_midi" },
  ],
};

cas("posé le 10 et le 14, il traverse le 10 et le 14, pas le 11", () => {
  assert.deepEqual(joursDuChantier(LE_10_ET_LE_14), ["2026-09-10", "2026-09-14"]);
});

cas("posé le 10 et le 14 : en congé le 11, il vient les deux jours ; en congé le 14, il ne vient que le 10", () => {
  const le11: AbsenceDUneEquipe[] = [{ rang: 1, premierJour: "2026-09-11", dernierJour: "2026-09-11" }];
  const le14: AbsenceDUneEquipe[] = [{ rang: 1, premierJour: "2026-09-14", dernierJour: "2026-09-14" }];
  assert.deepEqual(joursPresentsSurLeChantier(1, LE_10_ET_LE_14, le11), ["2026-09-10", "2026-09-14"]);
  assert.deepEqual(joursPresentsSurLeChantier(1, LE_10_ET_LE_14, le14), ["2026-09-10"]);
});

cas("posé le 10 et le 14, en congé ces deux jours-là : la coche est refusée, même s'il est là le 11", () => {
  const lesDeux: AbsenceDUneEquipe[] = [
    { rang: 1, premierJour: "2026-09-10", dernierJour: "2026-09-10" },
    { rang: 1, premierJour: "2026-09-14", dernierJour: "2026-09-14" },
  ];
  assert.equal(cocheRefusee(1, LE_10_ET_LE_14, lesDeux, false, "matin"), true);
});

// ── Qui est absent, et quand ───────────────────────────────────────────────

cas("les bornes de l'absence sont INCLUSES des deux côtés", () => {
  const semaine: AbsenceDUneEquipe[] = [
    { rang: 1, premierJour: "2026-09-10", dernierJour: "2026-09-14" },
  ];
  assert.equal(absenteCeCreneau(1, "2026-09-09", undefined, semaine), false, "la veille");
  assert.equal(absenteCeCreneau(1, "2026-09-10", undefined, semaine), true, "le premier jour");
  assert.equal(absenteCeCreneau(1, "2026-09-12", undefined, semaine), true, "au milieu");
  assert.equal(absenteCeCreneau(1, "2026-09-14", undefined, semaine), true, "le dernier jour");
  assert.equal(absenteCeCreneau(1, "2026-09-15", undefined, semaine), false, "le lendemain");
});

cas("le congé de Julien ne dit rien d'Antoine", () => {
  assert.equal(absenteCeCreneau(2, "2026-09-10", undefined, CONGE), false);
  assert.equal(cocheRefusee(2, LE_10, CONGE, false, "matin"), false);
});

// ── LE CAS DE SA CAPTURE ───────────────────────────────────────────────────

cas("SA CAPTURE : Julien en congé le 10 ne peut PAS être coché sur le 10", () => {
  assert.equal(cocheRefusee(1, LE_10, CONGE, false, "matin"), true);
});

cas("MAIS il peut être DÉCOCHÉ — sinon l'état faux est sans issue", () => {
  // Sa capture montre Julien COCHÉ un jour où il est absent : la coche est
  // antérieure au congé, et il n'existe aucun autre chemin pour la retirer.
  assert.equal(cocheRefusee(1, LE_10, CONGE, true, "matin"), false);
});

cas("deux jours dont UN SEUL de congé : ACCEPTÉ, et l'écran dira lequel", () => {
  /*
   * **Contrôle retourné le 8 septembre 2026 — son choix C.**
   *
   * Il défendait la veille l'inverse : refus dès un jour d'absence. C'était un
   * contournement, faute de pouvoir exprimer « Julien vendredi mais pas
   * jeudi ». C l'exprime : la pastille porte les jours de présence.
   */
  const deuxJours = { ...LE_10, dureeDemiJournees: 4 };
  assert.deepEqual(joursPresentsSurLeChantier(1, deuxJours, CONGE), ["2026-09-11"]);
  assert.equal(cocheRefusee(1, deuxJours, CONGE, false, "matin"), false);
});

cas("un congé qui couvre TOUT le chantier refuse encore", () => {
  // La seule interdiction qui reste : cocher quelqu'un qui ne vient aucun jour
  // ferait partir le chantier avec un nom qui n'y sera jamais.
  const deuxJours = { ...LE_10, dureeDemiJournees: 4 };
  const toutCouvert = [{ rang: 1, premierJour: "2026-09-10", dernierJour: "2026-09-11" }];
  assert.deepEqual(joursPresentsSurLeChantier(1, deuxJours, toutCouvert), []);
  assert.equal(cocheRefusee(1, deuxJours, toutCouvert, false, "matin"), true);
});

cas("LA DEMI-JOURNÉE COMPTE : un congé d'après-midi ne retire pas le matin", () => {
  // Depuis D2 (8 septembre 2026), une absence peut ne prendre qu'une moitié.
  // Sur la ligne du MATIN, un congé d'après-midi ne doit pas retirer le jour :
  // la pastille annoncerait un jour de moins que la vérité, et le patron
  // enverrait quelqu'un d'autre pour rien.
  const deuxJours = { ...LE_10, dureeDemiJournees: 4 };
  const apresMidi = [{
    rang: 1, premierJour: "2026-09-10", dernierJour: "2026-09-10",
    premierDemi: "apres_midi", dernierDemi: "apres_midi",
  }];
  assert.deepEqual(
    joursPresentsSurLeChantier(1, deuxJours, apresMidi, "matin"),
    ["2026-09-10", "2026-09-11"],
    "le matin a été retiré par un congé d'après-midi"
  );
  assert.deepEqual(
    joursPresentsSurLeChantier(1, deuxJours, apresMidi, "apres_midi"),
    ["2026-09-11"],
    "l'après-midi n'a pas été retiré"
  );
  // Sans préciser la moitié, on répond sur la journée — le résumé d'un jour.
  assert.deepEqual(joursPresentsSurLeChantier(1, deuxJours, apresMidi), ["2026-09-11"]);
});

cas("SANS congé, elle est là tous les jours — rien à écrire sur la pastille", () => {
  const deuxJours = { ...LE_10, dureeDemiJournees: 4 };
  assert.deepEqual(joursPresentsSurLeChantier(1, deuxJours, []), ["2026-09-10", "2026-09-11"]);
});

cas("un chantier LOIN du congé ne refuse rien", () => {
  const plusTard = { ...LE_10, datePlanifiee: "2026-09-17" };
  assert.equal(cocheRefusee(1, plusTard, CONGE, false, "matin"), false);
});

cas("aucune absence : rien ne change, et c'est le cas de tous les jours", () => {
  assert.equal(cocheRefusee(1, LE_10, [], false, "matin"), false);
});

// ── Le contrôle sait-il rougir ? ───────────────────────────────────────────

cas("il rougirait contre la version d'avant", () => {
  // La version d'avant ne consultait AUCUNE absence : elle aurait laissé
  // cocher dans tous les cas. Si ce contrôle passait quand même, il ne
  // prouverait rien.
  assert.equal(cocheRefusee(1, LE_10, CONGE, false, "matin"), true, "le cas qu'il a signalé");
  // Et il rougirait aussi contre la version d'HIER, qui refusait dès un jour.
  assert.equal(
    cocheRefusee(1, { ...LE_10, dureeDemiJournees: 4 }, CONGE, false, "matin"),
    false,
    "le refus d'hier tient encore : le choix C n'est pas appliqué"
  );
});

// **Son signalement du 28 septembre 2026**, capture à l'appui : *« J'ai mis
// Julien absent le matin, mais je ne peux pas le cocher l'après-midi. »* La
// coche se pose sur UNE demi-journée : la refuser se décide sur cette moitié.
cas("absent le matin, il se coche l'après-midi, et pas le matin", () => {
  const matin: AbsenceDUneEquipe[] = [{
    rang: 1, premierJour: "2026-09-10", dernierJour: "2026-09-10",
    premierDemi: "matin", dernierDemi: "matin",
  }];
  assert.equal(cocheRefusee(1, LE_10, matin, false, "apres_midi"), false, "l'après-midi est refusé");
  assert.equal(cocheRefusee(1, LE_10, matin, false, "matin"), true, "le matin est accepté");
});

// ── Les autres formes d'une absence à la demi-journée (28 septembre 2026) ──
// Sa question, après la correction : *« tu as testé les autres formes ? »*
const deuxJours: ChantierPourAbsence = { ...LE_10, dureeDemiJournees: 4 };
const absence = (premierJour: string, premierDemi: string, dernierJour: string, dernierDemi: string, rang = 1) =>
  [{ rang, premierJour, dernierJour, premierDemi, dernierDemi }] as AbsenceDUneEquipe[];

cas("absent l'après-midi : le matin se coche, l'après-midi non", () => {
  const a = absence("2026-09-10", "apres_midi", "2026-09-10", "apres_midi");
  assert.equal(cocheRefusee(1, LE_10, a, false, "matin"), false);
  assert.equal(cocheRefusee(1, LE_10, a, false, "apres_midi"), true);
});

cas("absent la journée entière : ni le matin, ni l'après-midi", () => {
  const a = absence("2026-09-10", "matin", "2026-09-10", "apres_midi");
  assert.equal(cocheRefusee(1, LE_10, a, false, "matin"), true);
  assert.equal(cocheRefusee(1, LE_10, a, false, "apres_midi"), true);
});

cas("du jeudi après-midi au vendredi matin : chaque moitié garde un jour de présence", () => {
  const a = absence("2026-09-10", "apres_midi", "2026-09-11", "matin");
  // Deux jours : le matin du jeudi et l'après-midi du vendredi restent.
  assert.equal(cocheRefusee(1, deuxJours, a, false, "matin"), false);
  assert.equal(cocheRefusee(1, deuxJours, a, false, "apres_midi"), false);
  // Un seul jour, le jeudi : le matin reste, l'après-midi est pris.
  assert.equal(cocheRefusee(1, LE_10, a, false, "matin"), false);
  assert.equal(cocheRefusee(1, LE_10, a, false, "apres_midi"), true);
});

cas("absent jeudi entier et vendredi matin : le matin est refusé, l'après-midi non", () => {
  const a = absence("2026-09-10", "matin", "2026-09-11", "matin");
  assert.equal(cocheRefusee(1, deuxJours, a, false, "matin"), true, "aucun matin de présence");
  assert.equal(cocheRefusee(1, deuxJours, a, false, "apres_midi"), false, "le vendredi après-midi reste");
});

cas("une absence sans borne de demi-journée vaut la journée entière, comme avant", () => {
  assert.equal(cocheRefusee(1, LE_10, CONGE, false, "matin"), true);
  assert.equal(cocheRefusee(1, LE_10, CONGE, false, "apres_midi"), true);
});

cas("déjà coché, on peut toujours le décocher, sur l'une ou l'autre moitié", () => {
  const a = absence("2026-09-10", "matin", "2026-09-10", "apres_midi");
  assert.equal(cocheRefusee(1, LE_10, a, true, "matin"), false);
  assert.equal(cocheRefusee(1, LE_10, a, true, "apres_midi"), false);
});

cas("l'absence de Julien ne touche pas Antoine", () => {
  const a = absence("2026-09-10", "matin", "2026-09-10", "matin", 1);
  assert.equal(cocheRefusee(2, LE_10, a, false, "matin"), false);
  assert.equal(cocheRefusee(2, LE_10, a, false, "apres_midi"), false);
});

console.log(echecs === 0 ? "\n✅ On ne coche pas un absent" : `\n❌ ${echecs} cas`);
process.exit(echecs === 0 ? 0 : 1);
