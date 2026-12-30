import assert from "node:assert/strict";
import {
  ceQueLeJourPorte,
  ditCeQuiResteAPoser,
  ditLaDureeDeLaLigne,
  ditLeResteAPoser,
  MANQUE_LA_DUREE,
  moitiesDOffice,
  poserLesMoities,
  creneauxOccupes,
  demiJourneesAPoser,
  deplacerCeQueLeJourPorte,
  departSansQuestion,
  momentsOfferts,
  resumeDesCreneaux,
} from "../src/lib/creneaux-chantier";
import type { Creneau } from "../src/lib/disponibilites";

/**
 * OÙ UN CHANTIER EST POSÉ — les règles, sans base ni écran.
 *
 * **Sa demande du 10 septembre 2026**, planche retenue : libérer une
 * demi-journée d'un chantier, la voir attendre dans « Sans date », et la
 * reposer ailleurs.
 *
 * **Ce que ces contrôles gardent, et c'est le point dangereux du lot :** un
 * chantier SANS créneau enregistré vaut encore son bloc d'un seul tenant. La
 * migration 0085 n'a rien recopié ; lire une liste vide comme « rien d'occupé »
 * libérerait d'un coup toutes les demi-journées déjà prises, et l'écran d'envoi
 * proposerait à un client un jour où quelqu'un travaille — la panne du 22 août
 * 2026, en pire.
 */

let echecs = 0;
function essai(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const c = (jour: string, moment: "matin" | "apres_midi"): Creneau =>
  ({ jour, moment }) as Creneau;

// ─── LE REPLI, ET C'EST LUI QUI PROTÈGE LE PLANNING ────────────────────────

essai("sans aucune ligne, le chantier vaut son bloc d'un seul tenant", () => {
  const pose = { jour: "2026-09-11", moment: "apres_midi" as const, dureeDemiJournees: 4 };
  assert.deepEqual(
    creneauxOccupes(pose, []).map((x) => `${x.jour} ${x.moment}`),
    [
      "2026-09-11 apres_midi",
      "2026-09-14 matin",
      "2026-09-14 apres_midi",
      "2026-09-15 matin",
    ],
    "le week-end n'est pas sauté, ou la durée n'est pas lue"
  );
});

essai("une durée absente vaut la journée, jamais rien", () => {
  const pose = { jour: "2026-09-14", moment: "matin" as const, dureeDemiJournees: null };
  assert.equal(creneauxOccupes(pose, []).length, 2);
});

essai("un chantier sans jour n'occupe rien", () => {
  assert.deepEqual(creneauxOccupes({ jour: null, moment: null, dureeDemiJournees: 4 }, []), []);
});

essai("dès qu'il y a des lignes, ce sont ELLES qui font foi", () => {
  const pose = { jour: "2026-09-11", moment: "apres_midi" as const, dureeDemiJournees: 4 };
  const lignes = [c("2026-09-14", "matin"), c("2026-09-22", "apres_midi")];
  assert.deepEqual(creneauxOccupes(pose, lignes), lignes, "le bloc d'origine reprend la main");
});

// ─── CE QUI ATTEND UNE PLACE ───────────────────────────────────────────────

essai("ce qui manque est la différence entre le demandé et le posé", () => {
  const pose = { jour: "2026-09-11", moment: "matin" as const, dureeDemiJournees: 4 };
  assert.equal(demiJourneesAPoser(pose, [c("2026-09-11", "matin")]), 3);
  assert.equal(demiJourneesAPoser(pose, []), 0, "un bloc entier n'attend rien");
});

essai("fini, il n'attend plus aucune demi-journée", () => {
  // La batterie commune du 28 décembre 2026 : déclaré terminé avant ses
  // dernières demi-journées, il les réclamait encore dans « Sans date ».
  const pose = { jour: "2026-09-11", moment: "matin" as const, dureeDemiJournees: 4 };
  assert.equal(demiJourneesAPoser({ ...pose, termineAt: "2026-09-11T18:00:00Z" }, [c("2026-09-11", "matin")]), 0);
  assert.equal(demiJourneesAPoser({ ...pose, factureEnvoyeeAt: "2026-09-12T08:00:00Z" }, [c("2026-09-11", "matin")]), 0);
  assert.equal(demiJourneesAPoser({ ...pose, termineAt: null, factureEnvoyeeAt: null }, [c("2026-09-11", "matin")]), 3);
});

essai("posé plus longtemps que demandé n'attend pas « moins un »", () => {
  const pose = { jour: "2026-09-11", moment: "matin" as const, dureeDemiJournees: 2 };
  const lignes = [c("2026-09-11", "matin"), c("2026-09-11", "apres_midi"), c("2026-09-14", "matin")];
  assert.equal(demiJourneesAPoser(pose, lignes), 0);
});

// ─── LIBÉRER, PUIS REPOSER — son geste ─────────────────────────────────────

essai("reposer un morceau l'ajoute à sa place dans le temps", () => {
  const pose = { jour: "2026-09-14", moment: "matin" as const, dureeDemiJournees: 3 };
  const lignes = [c("2026-09-14", "matin"), c("2026-09-14", "apres_midi")];
  const r = poserLesMoities(pose, lignes, "2026-09-11", ["apres_midi"]);
  assert.ok("creneaux" in r, "le morceau n'a pas pu se reposer");
  assert.deepEqual(
    r.creneaux.map((x) => x.jour),
    ["2026-09-11", "2026-09-14", "2026-09-14"],
    "le morceau reposé AVANT le reste doit passer devant"
  );
});

essai("reposer deux fois la même demi-journée n'occupe pas deux places", () => {
  const pose = { jour: "2026-09-14", moment: "matin" as const, dureeDemiJournees: 2 };
  const r = poserLesMoities(pose, [c("2026-09-14", "matin")], "2026-09-14", ["matin"]);
  assert.ok("refus" in r, "la même demi-journée a été posée deux fois");
  assert.match(r.refus, /déjà posé/i);
});

// ─── SA VERSION DE LA POSE — sa planche du 8 décembre 2026 ─────────────────
//
// *« Si le client a déjà une durée, pourquoi je peux poser seulement la
// demi-journée ? »* Le client touché, sa durée se coche seule ; une moitié
// décochée reste à poser ; plusieurs jours se posent jour par jour, où il veut.

const SANS_DATE = { jour: null, moment: null };

essai("une journée en attente coche le matin ET l'après-midi", () => {
  const faucher = { ...SANS_DATE, dureeDemiJournees: 2 };
  assert.deepEqual(moitiesDOffice(faucher, [], "2026-12-09", []), ["matin", "apres_midi"]);
});

essai("trois jours en attente cochent la journée touchée, pas plus", () => {
  const haie = { ...SANS_DATE, dureeDemiJournees: 6 };
  assert.deepEqual(moitiesDOffice(haie, [], "2026-12-15", []), ["matin", "apres_midi"]);
  assert.equal(ditLeResteAPoser(haie, [], "2026-12-15", ["matin", "apres_midi"]), "2 jours restent à poser.");
});

essai("une demi-journée coche la première moitié libre : le matin s'il l'est", () => {
  const demi = { ...SANS_DATE, dureeDemiJournees: 1 };
  assert.deepEqual(moitiesDOffice(demi, [], "2026-12-09", []), ["matin"]);
  assert.deepEqual(moitiesDOffice(demi, [], "2026-12-09", ["matin"]), ["apres_midi"], "le matin plein, l'après-midi");
  assert.deepEqual(moitiesDOffice(demi, [], "2026-12-09", ["matin", "apres_midi"]), ["matin"], "tout plein : le matin quand même, il le voit");
});

essai("une durée lue de la dictée vaut une durée en base", () => {
  const dicte = { ...SANS_DATE, dureeDemiJournees: null, dureePrevue: "3 jours" };
  assert.deepEqual(moitiesDOffice(dicte, [], "2026-12-15", []), ["matin", "apres_midi"]);
  assert.equal(ditLaDureeDeLaLigne(dicte, []), "3 jours");
});

essai("sans durée nulle part : rien de coché, et la ligne le dit", () => {
  const inconnue = { ...SANS_DATE, dureeDemiJournees: null };
  assert.deepEqual(moitiesDOffice(inconnue, [], "2026-12-09", []), []);
  assert.equal(ditLaDureeDeLaLigne(inconnue, []), "Sans durée");
  assert.equal(ditLeResteAPoser(inconnue, [], "2026-12-09", ["matin"]), null, "sans durée, rien ne reste");
});

essai("sans durée, les cases cochées deviennent sa durée", () => {
  const inconnue = { ...SANS_DATE, dureeDemiJournees: null };
  const r = poserLesMoities(inconnue, [], "2026-12-09", ["matin"]);
  assert.ok("creneaux" in r);
  assert.equal(r.duree, 1, "un matin coché fait une demi-journée");
  assert.deepEqual(r.creneaux, [c("2026-12-09", "matin")]);
});

essai("une moitié décochée reste à poser, et le dit", () => {
  const faucher = { ...SANS_DATE, dureeDemiJournees: 2 };
  assert.equal(ditLeResteAPoser(faucher, [], "2026-12-09", ["apres_midi"]), "Une demi-journée reste à poser.");
  assert.equal(ditLeResteAPoser(faucher, [], "2026-12-09", ["matin", "apres_midi"]), null, "tout posé d'un coup : rien à dire");
  const r = poserLesMoities(faucher, [], "2026-12-09", ["apres_midi"]);
  assert.ok("creneaux" in r);
  assert.deepEqual(r.creneaux, [c("2026-12-09", "apres_midi")], "seule la moitié cochée est posée");
  assert.equal(r.duree, 2, "la durée ne fond pas : l'autre moitié attend");
});

essai("posé le 15, puis le 23, puis le 9 : n'importe quel jour, à la suite ou non", () => {
  const haie = { ...SANS_DATE, dureeDemiJournees: 6 };
  const premier = poserLesMoities(haie, [], "2026-12-15", ["matin", "apres_midi"]);
  assert.ok("creneaux" in premier);
  const apres15 = { jour: "2026-12-15", moment: "matin" as const, dureeDemiJournees: 6 };
  assert.deepEqual(moitiesDOffice(apres15, premier.creneaux, "2026-12-23", []), ["matin", "apres_midi"]);
  assert.equal(ditLeResteAPoser(apres15, premier.creneaux, "2026-12-23", ["matin", "apres_midi"]), "Une journée reste à poser.");
  const second = poserLesMoities(apres15, premier.creneaux, "2026-12-23", ["matin", "apres_midi"]);
  assert.ok("creneaux" in second);
  assert.equal(ditLeResteAPoser(apres15, second.creneaux, "2026-12-09", ["matin", "apres_midi"]), "Dernier jour à poser.");
  const troisieme = poserLesMoities(apres15, second.creneaux, "2026-12-09", ["matin", "apres_midi"]);
  assert.ok("creneaux" in troisieme);
  assert.deepEqual(
    troisieme.creneaux.map((x) => x.jour),
    ["2026-12-09", "2026-12-09", "2026-12-15", "2026-12-15", "2026-12-23", "2026-12-23"],
    "les trois jours, rangés dans le temps"
  );
  assert.equal(demiJourneesAPoser({ jour: "2026-12-09", moment: "matin" as const, dureeDemiJournees: 6 }, troisieme.creneaux), 0);
});

essai("un jour déjà posé se refuse, et la moitié restante seule se coche", () => {
  const haie = { jour: "2026-12-15", moment: "matin" as const, dureeDemiJournees: 6 };
  const poses = [c("2026-12-15", "matin"), c("2026-12-15", "apres_midi")];
  assert.deepEqual(moitiesDOffice(haie, poses, "2026-12-15", []), [], "le jour posé ne se recoche pas");
  const r = poserLesMoities(haie, poses, "2026-12-15", ["matin", "apres_midi"]);
  assert.ok("refus" in r && /déjà posé/i.test(r.refus), "le même jour a été posé deux fois");
  const matinSeul = [c("2026-12-15", "matin")];
  assert.deepEqual(moitiesDOffice(haie, matinSeul, "2026-12-15", []), ["apres_midi"]);
});

essai("cocher plus que ce qui reste se refuse, en disant ce qui reste", () => {
  const faucher = { jour: "2026-12-09", moment: "matin" as const, dureeDemiJournees: 2 };
  const poses = [c("2026-12-09", "matin")];
  assert.deepEqual(moitiesDOffice(faucher, poses, "2026-12-10", []), ["matin"], "une moitié reste : une case");
  const r = poserLesMoities(faucher, poses, "2026-12-10", ["matin", "apres_midi"]);
  assert.ok("refus" in r);
  assert.equal(r.refus, "Il ne reste qu’une demi-journée à poser.");
  assert.equal(ditLeResteAPoser(faucher, poses, "2026-12-10", ["matin", "apres_midi"]), null, "un refus ne se double pas d'un reste");
});

essai("rien de coché : « Poser » dit ce qui manque", () => {
  const r = poserLesMoities({ ...SANS_DATE, dureeDemiJournees: 2 }, [], "2026-12-09", []);
  assert.ok("refus" in r);
  assert.equal(r.refus, MANQUE_LA_DUREE);
});

essai("ce qui reste se dit en jours, dans les mots de la durée", () => {
  assert.equal(ditCeQuiResteAPoser(1), "une demi-journée à poser");
  assert.equal(ditCeQuiResteAPoser(2), "une journée à poser");
  assert.equal(ditCeQuiResteAPoser(4), "2 jours à poser");
  assert.equal(ditLaDureeDeLaLigne({ ...SANS_DATE, dureeDemiJournees: 2 }, []), "Une journée");
  assert.equal(ditLeResteAPoser({ ...SANS_DATE, dureeDemiJournees: 6 }, [], "2026-12-15", ["matin"]), "2 jours et demi restent à poser.");
});

// ─── LES TROIS COLONNES D'ORIGINE, RECALCULÉES ─────────────────────────────

essai("le résumé rend le PREMIER créneau, dans l'ordre du temps", () => {
  const r = resumeDesCreneaux([
    c("2026-09-15", "matin"),
    c("2026-09-11", "apres_midi"),
    c("2026-09-11", "matin"),
  ]);
  assert.deepEqual(r, { jour: "2026-09-11", moment: "matin" as const, nombre: 3 });
});

essai("plus aucun créneau : le chantier n'est plus posé", () => {
  assert.deepEqual(resumeDesCreneaux([]), { jour: null, moment: null, nombre: 0 });
});

// ─── DÉPLACER CE QUE LE JOUR PORTE — « la A », 17 septembre 2026 ───────────
//
// *« On déplace que la demi-journée du jour sélectionné. »* Un chantier de huit
// jours corrigé sur un seul jour ne doit pas se replier ailleurs.

essai("seule la demi-journée du jour choisi part — les autres jours ne bougent pas", () => {
  const pose = { jour: "2026-09-28", moment: "matin" as const, dureeDemiJournees: 4 };
  const lignes = [
    c("2026-09-28", "matin"),
    c("2026-09-29", "matin"),
    c("2026-09-30", "apres_midi"),
    c("2026-10-01", "matin"),
  ];
  const r = deplacerCeQueLeJourPorte(pose, lignes, "2026-09-30", {
    jour: "2026-10-06",
    moment: "apres_midi" as const,
  });
  assert.ok("creneaux" in r, "refusé alors que le geste est légitime");
  assert.deepEqual(
    r.creneaux.map((x) => `${x.jour} ${x.moment}`),
    [
      "2026-09-28 matin",
      "2026-09-29 matin",
      "2026-10-01 matin",
      "2026-10-06 apres_midi",
    ]
  );
});

essai("une journée entière part d'un bloc, et arrive entière", () => {
  const pose = { jour: "2026-09-30", moment: "matin" as const, dureeDemiJournees: 2 };
  const r = deplacerCeQueLeJourPorte(pose, [], "2026-09-30", {
    jour: "2026-10-06",
    moment: "journee",
  });
  assert.ok("creneaux" in r);
  assert.deepEqual(
    r.creneaux.map((x) => `${x.jour} ${x.moment}`),
    ["2026-10-06 matin", "2026-10-06 apres_midi"]
  );
});

// **Le chantier ne GRANDIT pas** : une demi-journée posée sur une journée
// entière occuperait une place que le devis ne vend pas.
essai("une demi-journée ne devient pas une journée", () => {
  const pose = { jour: "2026-09-30", moment: "apres_midi" as const, dureeDemiJournees: 1 };
  const r = deplacerCeQueLeJourPorte(pose, [], "2026-09-30", {
    jour: "2026-10-06",
    moment: "journee",
  });
  assert.ok("refus" in r, "une demi-journée a été posée sur une journée entière");
});

// **SA CORRECTION DU 17 SEPTEMBRE 2026 :** *« un chantier d'une journée, si je
// veux je dois pouvoir déplacer soit le matin, soit l'aprem quand même ! »*
// La première version refusait, de peur de perdre une moitié — elle lui retirait
// un geste qu'il fait pour de bon. Le mot désigne la MOITIÉ, aux deux bouts :
// elle part, l'autre reste sur place.
essai("d'une journée entière, le matin seul peut partir — l'après-midi reste", () => {
  const pose = { jour: "2026-09-30", moment: "matin" as const, dureeDemiJournees: 2 };
  const r = deplacerCeQueLeJourPorte(pose, [], "2026-09-30", {
    jour: "2026-10-06",
    moment: "matin" as const,
  });
  assert.ok("creneaux" in r, "le matin seul a été refusé");
  assert.deepEqual(
    r.creneaux.map((x) => `${x.jour} ${x.moment}`),
    ["2026-09-30 apres_midi", "2026-10-06 matin"]
  );
});

essai("et l'après-midi seul aussi — le matin reste où il est", () => {
  const pose = { jour: "2026-09-30", moment: "matin" as const, dureeDemiJournees: 2 };
  const r = deplacerCeQueLeJourPorte(pose, [], "2026-09-30", {
    jour: "2026-10-06",
    moment: "apres_midi" as const,
  });
  assert.ok("creneaux" in r);
  assert.deepEqual(
    r.creneaux.map((x) => `${x.jour} ${x.moment}`),
    ["2026-09-30 matin", "2026-10-06 apres_midi"]
  );
});

// **Une moitié suit le mot, même seule** : posée l'après-midi, « Matin »
// l'emmène au matin du jour d'accueil — sinon elle ne pourrait jamais changer
// de moment.
essai("une demi-journée posée l'après-midi peut arriver le matin", () => {
  const pose = { jour: "2026-09-30", moment: "apres_midi" as const, dureeDemiJournees: 1 };
  const r = deplacerCeQueLeJourPorte(pose, [], "2026-09-30", {
    jour: "2026-10-06",
    moment: "matin" as const,
  });
  assert.ok("creneaux" in r);
  assert.deepEqual(r.creneaux.map((x) => `${x.jour} ${x.moment}`), ["2026-10-06 matin"]);
});

essai("un jour où le chantier n'est pas n'a rien à déplacer", () => {
  const pose = { jour: "2026-09-30", moment: "matin" as const, dureeDemiJournees: 2 };
  const r = deplacerCeQueLeJourPorte(pose, [], "2026-10-15", {
    jour: "2026-10-06",
    moment: "journee",
  });
  assert.ok("refus" in r);
});

// **Le cas qui rétrécit sans rien dire** : la place d'accueil est déjà la
// sienne, deux demi-journées partent et une seule arrive.
essai("arriver sur une demi-journée qu'il occupe déjà est refusé", () => {
  const pose = { jour: "2026-09-28", moment: "matin" as const, dureeDemiJournees: 3 };
  const lignes = [
    c("2026-09-28", "matin"),
    c("2026-09-30", "apres_midi"),
    c("2026-10-06", "apres_midi"),
  ];
  const r = deplacerCeQueLeJourPorte(pose, lignes, "2026-09-30", {
    jour: "2026-10-06",
    moment: "apres_midi" as const,
  });
  assert.ok("refus" in r, "la demi-journée s'est écrasée sur elle-même");
});

// **Le repli vaut ici comme ailleurs** : un chantier sans aucune ligne vaut
// encore le bloc que ses trois colonnes décrivent.
essai("un chantier sans ligne se déplace quand même, par son repli", () => {
  const pose = { jour: "2026-09-30", moment: "apres_midi" as const, dureeDemiJournees: 1 };
  assert.deepEqual(
    ceQueLeJourPorte(pose, [], "2026-09-30").map((x) => x.moment),
    ["apres_midi"]
  );
});

essai("on ne propose que ce qui peut aboutir", () => {
  // Une journée entière garde ses trois mots ; une demi-journée n'en invente pas
  // une seconde.
  assert.deepEqual(momentsOfferts(1), ["matin", "apres_midi"]);
  assert.deepEqual(momentsOfferts(2), ["matin", "apres_midi", "journee"]);
  assert.deepEqual(momentsOfferts(0), []);
});

// ─── DÉPLACER EN UN APPUI — 1er et 6 novembre 2026 ────────────────────────────
//
// *« Si c'est un chantier d'une journée, pas besoin de me demander si je veux
// déplacer le matin ou l'aprem »* ; une demi-journée, elle, garde le choix.
essai("une journée part en journée, sans question", () => {
  assert.equal(
    departSansQuestion([c("2026-11-09", "matin"), c("2026-11-09", "apres_midi")]),
    "journee"
  );
});

essai("une demi-journée garde sa question, matin ou après-midi", () => {
  assert.equal(departSansQuestion([c("2026-11-09", "apres_midi")]), null);
  assert.equal(departSansQuestion([c("2026-11-09", "matin")]), null);
  assert.deepEqual(momentsOfferts(1), ["matin", "apres_midi"]);
});

essai("un jour vide n'a rien à faire partir", () => {
  assert.equal(departSansQuestion([]), null);
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} Où un chantier est posé — ${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
