// La règle de nommage des salariés, et la charge qu'ils mettent sur une
// demi-journée — sans base de données.
//
// **Sa demande du 2026-08-10 :** *« soit équipe A équipe B, soit des noms et
// prénoms. Mais s'il n'a pas d'équipe et qu'il ne met rien, il ne faut pas
// qu'il y ait quand même écrit équipe A équipe B. »*
//
// **Sa demande du 2026-08-26** (planche 97, réponse **A**) : les noms
// remplacent « les équipes A ou B » sur les chantiers, *« néanmoins les équipes
// doivent toujours servir à définir le niveau de remplissage du planning :
// 2 équipes = 2 chantiers par jour, comme avant, ça ne bouge pas »*.
//
// Le principe qui tient tous les cas : **on n'invente jamais un nom, on ne
// laisse jamais deux lignes indiscernables, et on ne ferme jamais une journée
// qui reste ouverte.**

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { MOT_ETAT } from "../src/lib/planning-jour";
import {
  libelleSalarie,
  salariesAffiches,
  placesPrises,
  effectifDe,
  patronSeCoche,
  RANG_DU_PATRON,
  nomDeLaCoche,
  nomDuPatronSurUnPapier,
  lignesACocher,
  phraseDuCompteur,
  phraseDesSalaries,
  MAX_SALARIES,
  MAX_EQUIPES,
} from "../src/lib/equipes";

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

console.log("=== Nommer les salariés — et se taire quand il n'y a personne ===");

essai("seul, on n'écrit RIEN", () => {
  assert.equal(libelleSalarie({ rang: 1, nom: null }, 0), null);
  // Et même si un nom traîne en base : à zéro salarié il n'y a personne à
  // distinguer, et le planning n'a rien à écrire.
  assert.equal(libelleSalarie({ rang: 1, nom: "Théo" }, 0), null);
});

essai("sans nom écrit, le repli est le RANG — jamais « Équipe A »", () => {
  assert.equal(libelleSalarie({ rang: 1, nom: null }, 2), "Salarié 1");
  assert.equal(libelleSalarie({ rang: 2, nom: null }, 2), "Salarié 2");
  // Sa demande du 26 août : « plus les équipes A ou B ». Le mot doit avoir
  // disparu de ce que l'écran peut écrire, pas seulement du cas courant.
  for (let rang = 1; rang <= MAX_SALARIES; rang++) {
    const dit = libelleSalarie({ rang, nom: null }, MAX_SALARIES) ?? "";
    assert.ok(!/[ÉE]quipe/i.test(dit), `rang ${rang} écrit encore « ${dit} »`);
  }
});

essai("un nom écrit l'emporte sur le repli", () => {
  assert.equal(libelleSalarie({ rang: 1, nom: "Théo" }, 2), "Théo");
  assert.equal(libelleSalarie({ rang: 2, nom: null }, 2), "Salarié 2");
});

essai("un champ d'espaces n'est pas un nom", () => {
  assert.equal(libelleSalarie({ rang: 2, nom: "   " }, 2), "Salarié 2");
  assert.equal(libelleSalarie({ rang: 1, nom: "" }, 3), "Salarié 1");
});

essai("les espaces autour d'un nom sont retirés", () => {
  assert.equal(libelleSalarie({ rang: 1, nom: "  Jean Dupont  " }, 2), "Jean Dupont");
});

essai("hors des bornes de la base, on n'écrit rien", () => {
  // Le `rang` est contraint entre 1 et 20 en base (migration 0034). Un rang
  // au-delà ne peut pas exister : lui fabriquer un libellé donnerait à l'écran
  // une ligne que l'écriture refuserait ensuite, sans rien expliquer.
  assert.equal(MAX_SALARIES, 20);
  assert.equal(MAX_EQUIPES, 20);
  assert.equal(libelleSalarie({ rang: 21, nom: null }, 20), null);
  assert.equal(libelleSalarie({ rang: 0, nom: null }, 20), null);
});

essai("les rangs manquants sont complétés, dans l'ordre", () => {
  const lignes = salariesAffiches([{ rang: 3, nom: "Nadia" }], 3);
  assert.deepEqual(
    lignes.map((e) => libelleSalarie(e, 3)),
    ["Salarié 1", "Salarié 2", "Nadia"]
  );
});

essai("redescendre puis remonter le compteur ne perd aucun nom", () => {
  const enBase = [
    { rang: 1, nom: "Marc" },
    { rang: 2, nom: "Léo" },
    { rang: 3, nom: "Sofia" },
  ];
  assert.deepEqual(
    salariesAffiches(enBase, 2).map((e) => libelleSalarie(e, 2)),
    ["Marc", "Léo"]
  );
  assert.deepEqual(
    salariesAffiches(enBase, 3).map((e) => libelleSalarie(e, 3)),
    ["Marc", "Léo", "Sofia"]
  );
});

essai("ZÉRO salarié ne montre AUCUNE ligne — le plancher n'est pas un", () => {
  // C'est ce qui distingue ce compteur de celui des équipes. Une ligne
  // « Salarié 1 » offerte à un artisan seul l'inviterait à se nommer lui-même,
  // et ferait apparaître une case à cocher sur chacune de ses demi-journées.
  assert.equal(salariesAffiches([], 0).length, 0);
  assert.equal(salariesAffiches([], -3).length, 0);
  assert.equal(salariesAffiches([], Number.NaN).length, 0);
  assert.equal(salariesAffiches([], 99).length, MAX_SALARIES);
});

essai("aucun salarié transmis : on n'écrit rien plutôt que d'inventer", () => {
  assert.equal(libelleSalarie(null, 3), null);
  assert.equal(libelleSalarie(undefined, 3), null);
  assert.equal(libelleSalarie({ rang: 1, nom: null }, Number.NaN), null);
});

console.log("\n=== Combien de places une demi-journée a prises ===");

// **Sa règle du 7 décembre 2026**, validée sur ses quatre cas : complet quand
// les chantiers atteignent la capacité ; ou quand tout le monde est pris, mais
// seulement s'il y a au moins autant de personnes que de chantiers par jour.
// Moins de personnes que de chantiers, c'est qu'une personne en fait plusieurs :
// *« si on a coché 2 chantiers, ça veut dire qu'il estime que même seul, il
// peut peut-être faire 2 chantiers dans la même journée »*.
const demi = (chantiers: number, gensSurLesChantiers: number, absents = 0) => ({
  chantiers,
  gensSurLesChantiers,
  absents,
});

essai("seul à 2 chantiers par jour, un chantier laisse le jour incomplet", () => {
  assert.equal(placesPrises(demi(1, 1), { capacite: 2, personnes: 0 }), 1);
  assert.equal(placesPrises(demi(1, 1), { capacite: 2, personnes: 1 }), 1);
});

essai("seul à 2 chantiers par jour, le second chantier le ferme", () => {
  assert.equal(placesPrises(demi(2, 2), { capacite: 2, personnes: 1 }), 2);
});

essai("Julien ET Antoine chez Mr Eric ferment la demi-journée (22 août 2026)", () => {
  assert.equal(placesPrises(demi(1, 2), { capacite: 2, personnes: 2 }), 2);
  assert.equal(placesPrises(demi(1, 1), { capacite: 2, personnes: 2 }), 1);
});

essai("son collègue : 3 personnes à 2 chantiers, 2 cochées sur un chantier, incomplet", () => {
  // Sa remontée du 7 décembre 2026 : « complet » alors qu'il restait quelqu'un.
  assert.equal(placesPrises(demi(1, 2), { capacite: 2, personnes: 3 }), 1);
  // Les trois sur le même chantier : plus personne à envoyer.
  assert.equal(placesPrises(demi(1, 3), { capacite: 2, personnes: 3 }), 2);
});

essai("ce qui reste, c'est le moins des deux : chantiers ou personnes libres", () => {
  // 6 personnes à 3 chantiers, 5 sur le même : il en reste une, donc un chantier.
  assert.equal(placesPrises(demi(1, 5), { capacite: 3, personnes: 6 }), 2);
  assert.equal(placesPrises(demi(1, 4), { capacite: 3, personnes: 6 }), 1);
});

essai("un absent est une personne prise", () => {
  // Son entreprise : Julien absent, Antoine chez un client, plus personne.
  assert.equal(placesPrises(demi(1, 1, 1), { capacite: 2, personnes: 2 }), 2);
  assert.equal(placesPrises(demi(0, 0, 1), { capacite: 2, personnes: 2 }), 1);
  // 3 personnes à 2 chantiers, un absent, un sur un chantier : il reste le
  // troisième, donc un second chantier.
  assert.equal(placesPrises(demi(1, 1, 1), { capacite: 2, personnes: 3 }), 1);
  // 4 personnes à 2 chantiers, un absent et rien de posé : encore deux chantiers.
  assert.equal(placesPrises(demi(0, 0, 1), { capacite: 2, personnes: 4 }), 0);
});

essai("moins de personnes que de chantiers : un absent prend une place, comme avant", () => {
  assert.equal(placesPrises(demi(0, 0, 1), { capacite: 2, personnes: 1 }), 1);
  assert.equal(placesPrises(demi(1, 1, 1), { capacite: 2, personnes: 1 }), 2);
});

essai("au-delà, ce sont les chantiers qui débordent, jamais les gens", () => {
  assert.equal(placesPrises(demi(3, 3), { capacite: 2, personnes: 2 }), 3);
  // Les mêmes gars cochés deux fois ne font pas passer au-delà.
  assert.equal(placesPrises(demi(2, 5), { capacite: 2, personnes: 2 }), 2);
  assert.equal(placesPrises(demi(1, 9, 4), { capacite: 2, personnes: 2 }), 2);
  assert.equal(placesPrises(demi(1, 0, 5), { capacite: 2, personnes: 1 }), 2);
});

essai("une capacité aberrante ne rend jamais zéro ni l'infini", () => {
  assert.equal(placesPrises(demi(1, 1), { capacite: 0, personnes: 0 }), 1);
  assert.equal(placesPrises(demi(1, 1), { capacite: Number.NaN, personnes: Number.NaN }), 1);
  assert.equal(placesPrises(demi(0, 0), { capacite: 2, personnes: 2 }), 0);
});

console.log("\n=== Les deux phrases, et ce qu'elles ne disent pas ===");

essai("la phrase du compteur d'équipes ne contient aucun mot de métier", () => {
  // « chantiers de front » a été soumis au patron et rejeté : « pour moi rien ».
  // **Sa dictée du 26 août 2026 :** *« en dessous en gris marque 2 chantiers par
  // jour, c'est ce qui remplit votre planning — le chiffre bouge en fonction du
  // nombre d'équipes »*. C'est le CHIFFRE qui doit suivre, pas seulement le mot.
  //
  // **Elle rend DEUX morceaux depuis le 31 août 2026** (planche 99, réponse A) :
  // entre les deux se glissent le carré du planning et son mot, qui ne sont pas
  // du texte. Sa demande : *« écrit deux chantiers par jour, planning complet,
  // et met le petit carré vert foncé avec écrit "complet" du planning »*.
  assert.deepEqual(phraseDuCompteur(1), { avant: "Un chantier par jour pour un planning", apres: "." });
  assert.deepEqual(phraseDuCompteur(2), { avant: "2 chantiers par jour pour un planning", apres: "." });
  assert.deepEqual(phraseDuCompteur(5), { avant: "5 chantiers par jour pour un planning", apres: "." });
  for (const n of [2, 7, 20]) {
    assert.ok(
      phraseDuCompteur(n).avant.startsWith(`${n} chantiers`),
      `phrase(${n}) ne porte pas le chiffre du compteur : « ${phraseDuCompteur(n).avant} »`
    );
  }
  for (const n of [1, 2, 7, 20]) {
    const entier = phraseDuCompteur(n).avant + phraseDuCompteur(n).apres;
    assert.ok(!/de front|effectif|ressource/i.test(entier), `phrase(${n}) emploie un mot de métier`);
    // **Le mot ne s'écrit PAS ici.** Il vient de `MOT_ETAT` : recopié dans la
    // phrase, il cesserait de suivre la légende du calendrier le jour où elle
    // change, et les deux écrans diraient deux mots pour la même couleur.
    assert.ok(!/complet/i.test(entier), `phrase(${n}) écrit « complet » au lieu de le prendre dans MOT_ETAT`);
  }
  // Une valeur aberrante ne doit pas écrire « 0 chantiers par jour » : le
  // compteur est borné à 1 partout ailleurs, et la phrase le suit.
  assert.deepEqual(phraseDuCompteur(0), { avant: "Un chantier par jour pour un planning", apres: "." });
});

essai("le mot du planning est celui de la légende, et il n'existe qu'une fois", () => {
  // Sa demande du 31 août 2026 : le carré vert foncé et le mot « complet » « du
  // planning » — donc CELUI de la légende, pas un synonyme.
  assert.equal(MOT_ETAT.plein, "complet");
  assert.equal(MOT_ETAT.dispo, "incomplet");
  // « rien » et non « libre » : c'est le mot que porte la légende du calendrier.
  assert.equal(MOT_ETAT.libre, "rien");
  // La légende du calendrier ne les écrit plus en clair : elle les lit ici. Un
  // mot recopié dans l'écran rouvrirait la divergence que cette table ferme.
  const legende = readFileSync(path.join(__dirname, "..", "src/components/atlas/MoisCharge.tsx"), "utf8");
  for (const mot of ["\"incomplet\"", "\"complet\"", "\"au-delà\""]) {
    assert.ok(!legende.includes(mot), `MoisCharge.tsx écrit ${mot} en clair au lieu de lire MOT_ETAT`);
  }
});

console.log("\n=== Le patron sur les chantiers (migration 0216) ===");

// **Sa demande du 7 décembre 2026**, planche `case-patron.html` choisie : son
// collègue, qui part lui-même sur les chantiers, avait dû s'ajouter comme
// salarié. Allumé, « Vous » se coche et compte parmi les gens.
const entreprise = (nombreEquipes: number, nombreSalaries: number, patronSurLesChantiers: boolean) => ({
  nombreEquipes,
  nombreSalaries,
  patronSurLesChantiers,
});

essai("allumé, le patron compte parmi les gens", () => {
  assert.deepEqual(effectifDe(entreprise(2, 2, true)), { capacite: 2, personnes: 3 });
});

essai("éteint, rien ne change pour un compte existant", () => {
  assert.deepEqual(effectifDe(entreprise(2, 2, false)), { capacite: 2, personnes: 2 });
});

essai("sans salarié, il n'y a rien à cocher : le réglage ne compte pas", () => {
  // La planche : « À zéro, la ligne Vous part avec eux : seul, il n'y a rien à cocher. »
  assert.equal(patronSeCoche(entreprise(2, 0, true)), false);
  assert.deepEqual(effectifDe(entreprise(2, 0, true)), { capacite: 2, personnes: 0 });
  assert.equal(patronSeCoche(entreprise(2, 1, true)), true);
  assert.equal(patronSeCoche(entreprise(2, 1, false)), false);
});

essai("son collègue avec sa case : lui et un gars sur un chantier laissent la place du troisième", () => {
  const effectif = effectifDe(entreprise(2, 2, true));
  assert.equal(placesPrises(demi(1, 2), effectif), 1);
  assert.equal(placesPrises(demi(1, 3), effectif), 2);
});

essai("le patron a le rang 0, qu'aucun salarié ne porte", () => {
  assert.equal(RANG_DU_PATRON, 0);
  assert.equal(libelleSalarie({ rang: RANG_DU_PATRON, nom: null }, 3), null);
});

essai("sur une demi-journée, le patron s'écrit « Vous », les salariés gardent leur nom", () => {
  const salaries = [{ rang: 1, nom: "Karim" }, { rang: 2, nom: null }];
  assert.equal(nomDeLaCoche(RANG_DU_PATRON, salaries, 2, { nom: null, vuParLuiMeme: true }), "Vous");
  assert.equal(nomDeLaCoche(1, salaries, 2, { nom: null, vuParLuiMeme: true }), "Karim");
  assert.equal(nomDeLaCoche(2, salaries, 2, { nom: null, vuParLuiMeme: true }), "Salarié 2");
});

essai("un salarié qui lit le planning ne se voit pas appeler « Vous » à la place du patron", () => {
  assert.equal(nomDeLaCoche(RANG_DU_PATRON, [], 2, { nom: null, vuParLuiMeme: false }), "Le patron");
  assert.equal(nomDeLaCoche(1, [{ rang: 1, nom: "Karim" }], 2, { nom: null, vuParLuiMeme: false }), "Karim");
});

// **Sa demande du 7 décembre 2026** : *« si l'utilisateur a envie de mettre son
// prénom plutôt que vous, c'est possible ? Il faut que ça le soit. »* Le nom
// tapé sur la ligne « Vous » remplace « Vous » pour lui ET « Le patron » pour
// ses salariés : c'est le même homme, qu'on le lise d'un côté ou de l'autre.
essai("le prénom qu'il a tapé remplace « Vous », et « Le patron » chez ses salariés", () => {
  assert.equal(nomDeLaCoche(RANG_DU_PATRON, [], 2, { nom: "Florian", vuParLuiMeme: true }), "Florian");
  assert.equal(nomDeLaCoche(RANG_DU_PATRON, [], 2, { nom: "Florian", vuParLuiMeme: false }), "Florian");
});

essai("un nom fait d'espaces vaut un nom effacé : « Vous » revient", () => {
  assert.equal(nomDeLaCoche(RANG_DU_PATRON, [], 2, { nom: "   ", vuParLuiMeme: true }), "Vous");
  assert.equal(nomDeLaCoche(RANG_DU_PATRON, [], 2, { nom: "  Flo ", vuParLuiMeme: true }), "Flo");
});

// **Sur un papier, jamais « Vous »** (sa réponse du 7 décembre 2026 : *« oui
// je veux y figurer »*, sur la fiche de sécurité et la fiche du chantier). Un
// papier n'a pas de lecteur : le nom qu'il s'est donné, sinon celui de son
// compte, et « Le patron » seulement quand il n'y a ni l'un ni l'autre.
essai("sur un papier : le nom qu'il s'est donné, sinon celui de son compte", () => {
  assert.equal(nomDuPatronSurUnPapier("Florian", "Florian Martins"), "Florian");
  assert.equal(nomDuPatronSurUnPapier(null, "Florian Martins"), "Florian Martins");
  assert.equal(nomDuPatronSurUnPapier("  ", " Florian Martins "), "Florian Martins");
  assert.equal(nomDuPatronSurUnPapier(null, null), "Le patron");
  assert.equal(nomDuPatronSurUnPapier(null, "  "), "Le patron");
});

essai("son nom ne déborde jamais sur un salarié", () => {
  const salaries = [{ rang: 1, nom: null }];
  assert.equal(nomDeLaCoche(1, salaries, 2, { nom: "Florian", vuParLuiMeme: true }), "Salarié 1");
});

essai("« Vous » se coche en premier, et seulement quand il part sur les chantiers", () => {
  const salaries = [{ rang: 1, nom: "Karim" }, { rang: 2, nom: "Lucas" }];
  assert.deepEqual(
    lignesACocher(salaries, true).map((l) => l.rang),
    [RANG_DU_PATRON, 1, 2]
  );
  assert.deepEqual(lignesACocher(salaries, false).map((l) => l.rang), [1, 2]);
});

essai("la phrase des salariés ne parle jamais d'équipes", () => {
  // Les deux compteurs sont côte à côte : les mélanger dans une phrase
  // remettrait dans sa tête la confusion qu'on vient de retirer du code.
  for (const n of [0, 1, 3, 20]) {
    assert.ok(!/[ÉE]quipe/i.test(phraseDesSalaries(n)), `phrase(${n}) parle d'équipes`);
  }
  assert.equal(phraseDesSalaries(0), "Seul : rien à cocher sur un chantier.");
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} Salariés, noms et charge — ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
