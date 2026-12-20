import assert from "node:assert/strict";
import {
  creneauxDuChantier,
  compterOccupation,
  departPossible,
  jourRetenable,
  dureeDuChantier,
  dureeEnDemiJournees,
  dureeDite,
  joursDictes,
  libelleDuree,
  phraseJourComplet,
  cleCreneau,
  fenetreProposition,
  DUREE_PAR_DEFAUT_DEMI_JOURNEES,
} from "../src/lib/disponibilites";
import { DUREES } from "../src/lib/durees-chantier";

// Les demi-journées et les équipes.
//
// Le patron, le 3 août 2026 : « si mon 1er chantier du 6 août ne dure que le
// matin, je ne peux pas caler une autre demi-journée l'après-midi », et « si
// j'ai deux équipes, je peux avoir deux chantiers le 6 août ».
//
// Trois choses sont éprouvées ici, et une quatrième surveillée :
//   1. l'après-midi du 6 redevient proposable ;
//   2. deux équipes tiennent deux chantiers le même jour ;
//   3. un chantier de deux jours bloque bien deux jours — ce qu'il ne faisait
//      pas : la durée dictée n'entrait nulle part dans la planification, et le
//      client suivant se voyait proposer le lendemain d'un chantier en cours ;
//   4. un chantier planifié AVANT cette évolution n'a ni moment ni durée. Il
//      doit continuer d'occuper la journée entière. Le relâcher libérerait, du
//      jour au lendemain, des après-midis déjà pris.

// Jeudi 6 août 2026 et ses voisins (le 8 est un samedi, le 9 un dimanche).
const JEU_6 = "2026-08-06";
const VEN_7 = "2026-08-07";
const LUN_10 = "2026-08-10";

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

console.log("=== Le cas du patron : la demi-journée du 6 août ===");

cas("un chantier du matin laisse l'après-midi libre", () => {
  const occupation = compterOccupation([{ jour: JEU_6, moment: "matin", dureeDemiJournees: 1 }], { capacite: 1, personnes: 1 }, new Map());
  assert.equal(
    departPossible(JEU_6, 1, occupation, 1),
    "apres_midi",
    "L'après-midi du 6 reste refusée alors que le matin seul est pris."
  );
});

cas("une journée entière démarre alors l'après-midi et déborde sur le lendemain", () => {
  // Ce n'est pas un défaut : deux demi-journées de travail peuvent se répartir
  // sur le 6 après-midi et le 7 matin, et c'est ainsi qu'un élagueur travaille.
  // Le client, lui, ne verra que la date de début — le 6.
  const occupation = compterOccupation([{ jour: JEU_6, moment: "matin", dureeDemiJournees: 1 }], { capacite: 1, personnes: 1 }, new Map());
  assert.equal(departPossible(JEU_6, 2, occupation, 1), "apres_midi");
  assert.deepEqual(creneauxDuChantier({ jour: JEU_6, moment: "apres_midi" }, 2).map(cleCreneau), [
    `${JEU_6}:apres_midi`,
    `${VEN_7}:matin`,
  ]);
});

cas("mais un jour dont le lendemain est plein ne prend plus de journée entière", () => {
  const occupation = compterOccupation([
    { jour: JEU_6, moment: "matin", dureeDemiJournees: 1 },
    { jour: VEN_7, moment: "matin", dureeDemiJournees: 2 },
  ], { capacite: 1, personnes: 1 }, new Map());
  assert.equal(
    departPossible(JEU_6, 2, occupation, 1),
    null,
    "Une journée a été acceptée alors qu'elle déborderait sur un lendemain déjà plein."
  );
});

cas("une journée entière déjà posée ferme le jour", () => {
  const occupation = compterOccupation([{ jour: JEU_6, moment: "matin", dureeDemiJournees: 2 }], { capacite: 1, personnes: 1 }, new Map());
  assert.equal(departPossible(JEU_6, 1, occupation, 1), null);
});

cas("un chantier de l'après-midi laisse le matin libre", () => {
  const occupation = compterOccupation([{ jour: JEU_6, moment: "apres_midi", dureeDemiJournees: 1 }], { capacite: 1, personnes: 1 }, new Map());
  assert.equal(departPossible(JEU_6, 1, occupation, 1), "matin");
});

console.log("=== Les équipes ===");

cas("deux équipes tiennent deux chantiers le même jour", () => {
  const occupation = compterOccupation([{ jour: JEU_6, moment: "matin", dureeDemiJournees: 2 }], { capacite: 1, personnes: 1 }, new Map());
  assert.equal(departPossible(JEU_6, 2, occupation, 2), "matin", "La seconde équipe n'a pas pu être employée.");
});

cas("mais pas trois", () => {
  const occupation = compterOccupation([
    { jour: JEU_6, moment: "matin", dureeDemiJournees: 2 },
    { jour: JEU_6, moment: "matin", dureeDemiJournees: 2 },
  ], { capacite: 1, personnes: 1 }, new Map());
  assert.equal(departPossible(JEU_6, 2, occupation, 2), null, "Un troisième chantier est passé avec deux équipes.");
});

cas("une seule équipe reste le comportement d'avant", () => {
  const occupation = compterOccupation([{ jour: JEU_6, moment: "matin", dureeDemiJournees: 2 }], { capacite: 1, personnes: 1 }, new Map());
  assert.equal(departPossible(JEU_6, 2, occupation, 1), null);
});

console.log("=== La durée, qui n'était nulle part ===");

cas("un chantier de deux jours occupe bien deux jours", () => {
  // Le défaut latent : le 7 restait proposable au client suivant.
  const occupation = compterOccupation([{ jour: JEU_6, moment: "matin", dureeDemiJournees: 4 }], { capacite: 1, personnes: 1 }, new Map());
  assert.equal(departPossible(VEN_7, 1, occupation, 1), null, "Le lendemain d'un chantier de 2 jours reste libre.");
});

cas("un chantier de deux jours commencé vendredi finit lundi, pas samedi", () => {
  const creneaux = creneauxDuChantier({ jour: VEN_7, moment: "matin" }, 4).map(cleCreneau);
  assert.deepEqual(creneaux, [
    `${VEN_7}:matin`,
    `${VEN_7}:apres_midi`,
    `${LUN_10}:matin`,
    `${LUN_10}:apres_midi`,
  ]);
});

cas("un chantier commencé l'après-midi déborde sur le lendemain matin", () => {
  const creneaux = creneauxDuChantier({ jour: JEU_6, moment: "apres_midi" }, 2).map(cleCreneau);
  assert.deepEqual(creneaux, [`${JEU_6}:apres_midi`, `${VEN_7}:matin`]);
});

console.log("=== Les chantiers d'avant, qui n'ont ni moment ni durée ===");

cas("un chantier hérité occupe toujours la journée entière", () => {
  // S'il ne le faisait plus, la migration libérerait des après-midis déjà pris.
  const occupation = compterOccupation([{ jour: JEU_6, moment: null, dureeDemiJournees: null }], { capacite: 1, personnes: 1 }, new Map());
  assert.equal(departPossible(JEU_6, 1, occupation, 1), null, "Un chantier hérité a libéré une demi-journée.");
});

cas("la durée par défaut est bien une journée", () => {
  assert.equal(DUREE_PAR_DEFAUT_DEMI_JOURNEES, 2);
});

console.log("=== Lire la durée dictée ===");

const ATTENDUS: [string, number | null][] = [
  ["2 jours", 4],
  ["1 jour", 2],
  ["une journée", 2],
  ["deux jours", 4],
  ["une demi-journée", 1],
  ["demi journée", 1],
  ["1/2 journée", 1],
  // Le libellé que la molette affiche — donc celui qu'il redit et qu'il dicte.
  // Il rendait 2 jusqu'au 16 août 2026 : une demi-journée réservait la journée.
  ["½ journée", 1],
  ["2 à 3 jours", 6],
  ["2-3 jours", 6],
  ["3 jours", 6],
  ["1,5 jour", 3],
  ["", null],
  ["2 hommes", null],
  ["broyeur plus camion", null],
];

for (const [texte, attendu] of ATTENDUS) {
  cas(`« ${texte || "(vide)"} » → ${attendu === null ? "inconnu" : attendu + " demi-journées"}`, () => {
    assert.equal(dureeEnDemiJournees(texte), attendu);
  });
}

cas("une durée illisible ne produit jamais un chiffre inventé", () => {
  // `CLAUDE.md` §4 : un champ sans source fiable reste vide. C'est l'appelant
  // qui applique la journée par défaut, en le sachant.
  assert.equal(dureeEnDemiJournees("à voir avec le client"), null);
  assert.equal(dureeEnDemiJournees(null), null);
  assert.equal(dureeEnDemiJournees(undefined), null);
});

cas("sur une fourchette, c'est le majorant qui compte", () => {
  // Sous-réserver ferait accepter une date où le patron n'a pas la place.
  assert.equal(dureeEnDemiJournees("2 à 4 jours"), 8);
});

// **Trouvé le 19 décembre 2026, en cherchant un cas de test** : la molette de
// la fiche écrit « une journée et demie » et « 2 jours et demi »
// (`libelleDuree`), et cette lecture les relisait « une journée » et
// « 2 jours ». Le chantier d'une journée et demie réservait une journée, et la
// molette revenait d'elle-même sur « 1 journée ».
cas("chaque durée que la molette écrit se relit telle quelle", () => {
  for (let n = 1; n <= 400; n++) assert.equal(dureeEnDemiJournees(libelleDuree(n)), n, libelleDuree(n));
  for (const d of DUREES) assert.equal(dureeEnDemiJournees(d.libelle), d.demiJournees, d.libelle);
});

cas("la demi-journée derrière un nombre de jours : « et demi », « ½ »", () => {
  assert.equal(dureeEnDemiJournees("une journée et demie"), 3);
  assert.equal(dureeEnDemiJournees("1 jour et demi"), 3);
  assert.equal(dureeEnDemiJournees("deux jours et demi"), 5);
  assert.equal(dureeEnDemiJournees("2 jours ½"), 5);
  assert.equal(dureeEnDemiJournees("2 à 3 jours et demi"), 7);
});

// « douze jours » réservait UNE journée, et le chiffrage n'en comptait aucune :
// la durée ne connaissait que les mots de un à dix (19 décembre 2026).
cas("un nombre de jours dit en lettres au-delà de dix", () => {
  assert.equal(dureeEnDemiJournees("douze jours"), 24);
  assert.equal(dureeEnDemiJournees("vingt et un jours"), 42);
  assert.equal(joursDictes("douze jours"), 12);
  assert.equal(dureeEnDemiJournees("deux-trois jours"), dureeEnDemiJournees("2-3 jours"));
  assert.equal(joursDictes("deux-trois jours"), joursDictes("2-3 jours"));
});

// **Sa décision du 20 décembre 2026** : « une semaine c'est 5 jours ». Le
// calendrier de l'appli travaille du lundi au vendredi (`jourOuvre`) : une
// semaine dite y occupe exactement une semaine. « 3 semaines » ne comptait
// rien, ni au planning ni au prix.
cas("une semaine dite vaut cinq jours de travail, au planning comme au prix", () => {
  assert.equal(joursDictes("une semaine"), 5);
  assert.equal(joursDictes("trois semaines"), 15);
  assert.equal(dureeEnDemiJournees("3 semaines"), 30);
  assert.equal(joursDictes("une semaine et demie"), 7.5);
  assert.equal(dureeEnDemiJournees("2 à 3 semaines"), 30);
  assert.equal(joursDictes("2 à 3 semaines"), 10);
  // « la semaine prochaine » ne dit aucune durée : rien ne s'invente.
  assert.equal(dureeEnDemiJournees("la semaine prochaine"), null);
});

// **Sa décision du 20 décembre 2026 sur une fourchette** : « compte deux
// jours ». Le prix suit le bas, le planning réserve le haut.
cas("« 2 à 3 jours » : le prix compte 2 jours, le planning en réserve 3", () => {
  assert.equal(joursDictes("2 à 3 jours"), 2);
  assert.equal(dureeEnDemiJournees("2 à 3 jours"), 6);
});

// **Une fourchette se dit de plusieurs façons, et sa décision les vaut
// toutes.** « deux ou trois jours » se lisait « 3 jours » : le prix en
// comptait trois ; « entre 10 et 15 jours », quinze.
cas("« deux ou trois jours », « entre 10 et 15 jours » : des fourchettes, le bas au prix", () => {
  assert.equal(joursDictes("deux ou trois jours"), 2);
  assert.equal(dureeEnDemiJournees("deux ou trois jours"), 6);
  assert.equal(joursDictes("entre 10 et 15 jours"), 10);
  assert.equal(dureeEnDemiJournees("entre 10 et 15 jours"), 30);
  assert.equal(joursDictes("une ou deux semaines"), 5);
});

// **« Une quinzaine », comme « quinze jours », vaut deux semaines** (sa décision
// du 20 décembre 2026). Elle ne se lisait pas du tout : ni prix, ni planning.
// Rien ne l'écrit à la molette : elle se lit donc à la relecture.
cas("« une quinzaine de jours » vaut dix jours de travail", () => {
  assert.equal(joursDictes("une quinzaine de jours"), 10);
  assert.equal(dureeEnDemiJournees("une quinzaine"), 20);
  assert.equal(joursDictes("deux quinzaines"), 20);
});

// « Quinze jours » se résout à l'entrée, sauf quand il borne une fourchette.
cas("dans une fourchette, « 15 jours » borne des jours, quel que soit le lien", () => {
  assert.equal(dureeDite("10 à 15 jours"), "10 à 15 jours");
  assert.equal(dureeDite("10 ou 15 jours"), "10 ou 15 jours");
  assert.equal(dureeDite("entre dix et quinze jours"), "entre dix et quinze jours");
  assert.equal(dureeDite("quinze jours"), "2 semaines");
  assert.equal(dureeDite(null), null);
});

// **Des jours dits sont des jours de travail** (sa décision du 20 décembre
// 2026 : « Quand il parle de jour c'est des jours travaillés donc 8 jours ») :
// « huit jours », qui se dit parfois pour une semaine, reste huit.
cas("« huit jours » vaut huit jours de travail, pas une semaine", () => {
  assert.equal(dureeDite("huit jours"), "huit jours");
  assert.equal(dureeDite("8 jours"), "8 jours");
  assert.equal(joursDictes(dureeDite("huit jours")), 8);
  assert.equal(dureeEnDemiJournees(dureeDite("8 jours")), 16);
});

// ─── LA DURÉE D'UN CHANTIER SE LIT D'UN SEUL ENDROIT ───────────────────────
//
// **Sa panne du 9 septembre 2026 :** *« lorsque je clique sur le matin pour
// Mr. Julien, ça me met d'office toute la journée »*. Son chantier n'était pas
// encore posé : `duree_demi_journees` valait NULL, et seule la dictée disait
// « 2 jours ». Le dépôt lisait bien la dictée avant d'écrire ; l'écran, lui,
// lisait `dureeDemiJournees ?? 2` et croyait donc à une journée — au moment
// précis où le patron choisit où poser le chantier.
cas("un chantier pas encore posé vaut la durée qu'il a été dicté", () => {
  assert.equal(dureeDuChantier({ dureeDemiJournees: null, dureePrevue: "2 jours" }), 4);
  assert.equal(dureeDuChantier({ dureeDemiJournees: null, dureePrevue: "une demi-journée" }), 1);
});

cas("la durée réservée prime sur la dictée", () => {
  // Elle a été écrite par un geste du patron ; la dictée n'est qu'une estimation.
  assert.equal(dureeDuChantier({ dureeDemiJournees: 1, dureePrevue: "3 jours" }), 1);
});

cas("sans durée d'aucune sorte, c'est la journée entière", () => {
  // `CLAUDE.md` §4 ter : devant l'inconnu, on retient l'hypothèse qui réserve le
  // plus — annoncer de la place qu'on n'a pas fait rappeler le client.
  assert.equal(dureeDuChantier({ dureeDemiJournees: null, dureePrevue: null }), DUREE_PAR_DEFAUT_DEMI_JOURNEES);
  assert.equal(dureeDuChantier({ dureeDemiJournees: null }), DUREE_PAR_DEFAUT_DEMI_JOURNEES);
  assert.equal(dureeDuChantier({ dureeDemiJournees: null, dureePrevue: "à voir" }), DUREE_PAR_DEFAUT_DEMI_JOURNEES);
});

console.log("=== Ce que la fenêtre et le week-end refusent encore ===");

cas("un samedi reste retenable — il n'est que non suggéré", () => {
  // Choix délibéré, antérieur aux créneaux : on ne PROPOSE jamais le week-end
  // (`premiersJoursLibres`), mais un client qui demande expressément un samedi
  // doit pouvoir l'obtenir. L'avoir refusé ici a cassé deux suites d'un coup.
  const maintenant = new Date("2026-08-01T09:00:00Z");
  const fenetre = fenetreProposition(maintenant);
  assert.equal(jourRetenable("2026-08-08", 1, new Map(), 1, fenetre), true);
});

cas("hors fenêtre, un jour libre reste refusé", () => {
  const maintenant = new Date("2026-08-01T09:00:00Z");
  const fenetre = fenetreProposition(maintenant);
  assert.equal(jourRetenable("2026-08-02", 1, new Map(), 1, fenetre), false, "Le délai minimal n'est plus tenu.");
  assert.equal(jourRetenable("2027-08-02", 1, new Map(), 1, fenetre), false, "La borne haute n'est plus tenue.");
});

cas("dans la fenêtre et libre, le jour passe", () => {
  const maintenant = new Date("2026-08-01T09:00:00Z");
  const fenetre = fenetreProposition(maintenant);
  assert.equal(jourRetenable(JEU_6, 2, new Map(), 1, fenetre), true);
});

console.log("=== Les libellés que le patron lit ===");

cas("les durées se disent en français", () => {
  assert.equal(libelleDuree(1), "une demi-journée");
  assert.equal(libelleDuree(2), "une journée");
  assert.equal(libelleDuree(4), "2 jours");
  // « une journée et demie » : le pluriel générique produisait « 1 jours et
  // demi », deux fautes dans trois mots.
  assert.equal(libelleDuree(3), "une journée et demie");
  assert.equal(libelleDuree(5), "2 jours et demi");
});

cas("un jour complet se dit avec le verbe accordé à la durée", () => {
  // **Vu à l'écran d'envoi le 7 décembre 2026** : « Ce jour est complet, 2 jours
  // n'y tient pas. » Il a demandé qu'on corrige la faute.
  const suite = "Vous pouvez le proposer quand même.";
  assert.equal(phraseJourComplet(4), `Ce jour est complet, 2 jours n'y tiennent pas. ${suite}`);
  assert.equal(phraseJourComplet(5), `Ce jour est complet, 2 jours et demi n'y tiennent pas. ${suite}`);
  assert.equal(phraseJourComplet(2), `Ce jour est complet, une journée n'y tient pas. ${suite}`);
  assert.equal(phraseJourComplet(3), `Ce jour est complet, une journée et demie n'y tient pas. ${suite}`);
  assert.equal(phraseJourComplet(1), `Ce jour est complet, une demi-journée n'y tient pas. ${suite}`);
});

console.log("\n=== Ce qu'on coche est un SALARIÉ, et la capacité reste celle des équipes ===");

// **Sa consigne du 26 août 2026, celle qui borde tout ce lot :** *« les équipes
// doivent toujours servir à définir le niveau de remplissage du planning :
// 2 équipes = 2 chantiers par jour, comme avant, ça ne bouge pas. »*
//
// Depuis ce jour-là, ce qu'il coche sur une demi-journée est une PERSONNE. Les
// deux nombres se sont donc décollés — trois gars dans une entreprise qui mène
// deux chantiers à la fois, c'est possible — et c'est ici que se joue le
// non-changement qu'il a exigé.
const CHEZ_UN_SEUL_CLIENT = (gars: number) => [
  {
    jour: JEU_6,
    moment: "matin" as const,
    dureeDemiJournees: 1,
    equipesParDemi: { matin: gars, apres_midi: 0 },
  },
];

cas("tout le monde chez le même client ferme bien la demi-journée", () => {
  // Sa question du 22 août 2026 : ses deux gars étaient chez Mr. Eric et le
  // planning annonçait « incomplet ». C'est ce comportement-là qui ne doit pas
  // se perdre dans la coupure.
  const occupation = compterOccupation(CHEZ_UN_SEUL_CLIENT(2), { capacite: 2, personnes: 2 }, new Map());
  assert.equal(occupation.get(cleCreneau({ jour: JEU_6, moment: "matin" })), 2);
  assert.equal(departPossible(JEU_6, 1, occupation, 2), "apres_midi");
});

cas("des gars cochés deux fois ne font jamais passer « au-delà »", () => {
  // Trois gars sur un seul chantier, dans une entreprise de deux : le matin est
  // complet (plus personne), jamais au-delà. Seuls les chantiers débordent.
  const occupation = compterOccupation(CHEZ_UN_SEUL_CLIENT(3), { capacite: 2, personnes: 2 }, new Map());
  assert.equal(occupation.get(cleCreneau({ jour: JEU_6, moment: "matin" })), 2);
});

cas("son collègue : 3 personnes à 2 chantiers, 2 sur un chantier, le jour reste ouvert", () => {
  // Sa remontée du 7 décembre 2026 : « complet » alors qu'il restait quelqu'un,
  // et l'écran d'envoi refusait au client un jour où l'on pouvait encore aller.
  const deux = compterOccupation(CHEZ_UN_SEUL_CLIENT(2), { capacite: 2, personnes: 3 }, new Map());
  assert.equal(deux.get(cleCreneau({ jour: JEU_6, moment: "matin" })), 1);
  assert.equal(departPossible(JEU_6, 1, deux, 2), "matin");
  // Les trois sur le même chantier : plus personne à envoyer.
  const trois = compterOccupation(CHEZ_UN_SEUL_CLIENT(3), { capacite: 2, personnes: 3 }, new Map());
  assert.equal(departPossible(JEU_6, 1, trois, 2), "apres_midi");
});

cas("seul à 2 chantiers par jour, un chantier laisse la place au second", () => {
  // « même seul, il peut peut-être faire 2 chantiers dans la même journée »
  const occupation = compterOccupation(CHEZ_UN_SEUL_CLIENT(1), { capacite: 2, personnes: 1 }, new Map());
  assert.equal(departPossible(JEU_6, 1, occupation, 2), "matin");
});

cas("un seul gars laisse la place au second chantier du jour", () => {
  const occupation = compterOccupation(CHEZ_UN_SEUL_CLIENT(1), { capacite: 2, personnes: 2 }, new Map());
  assert.equal(occupation.get(cleCreneau({ jour: JEU_6, moment: "matin" })), 1);
  assert.equal(departPossible(JEU_6, 1, occupation, 2), "matin");
});

cas("un chantier sans personne cochée occupe quand même sa place", () => {
  // Le compter zéro afficherait libre une demi-journée déjà prise — et il pose
  // ses chantiers bien avant de savoir qui y va.
  const occupation = compterOccupation(CHEZ_UN_SEUL_CLIENT(0), { capacite: 2, personnes: 2 }, new Map());
  assert.equal(occupation.get(cleCreneau({ jour: JEU_6, moment: "matin" })), 1);
});

if (echecs > 0) {
  console.error(`\n${echecs} contrôle(s) en échec.`);
  process.exit(1);
}
console.log("Tous les contrôles des créneaux sont passés.");
