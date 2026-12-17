// « Corrige-moi ça » : le rappel de la racine part-il, et se tait-il à propos ?
//
// **Ce contrôle garde un garde-fou.** Le 7 septembre 2026, le patron pose sa
// règle d'or — pas de pansement, on corrige à la racine — et demande qu'elle
// soit « incontournable, non franchissable ». Elle vit en prose
// (`CLAUDE.md` §4 quater), dans la batterie (`test-pas-de-pansement.ts`) et
// dans ce déclencheur, qui la remet sous les yeux au moment où elle sert.
//
// Deux façons de la perdre, et ce sont les deux bouts que ces cas tiennent :
//
//  - **Il se tait quand il faut parler.** Une tournure qu'il emploie vraiment
//    n'est plus reconnue, et la règle redevient une prose oubliée au bout de
//    trois heures — exactement l'état qui a coûté deux redites sur les flèches.
//  - **Il parle quand il faut se taire.** Un rappel qui se déclenche sur des
//    demandes ordinaires s'apprend à être ignoré, et le garde-fou est perdu
//    pour de bon — silencieusement, celui-là.
//
// Le câblage est vérifié aussi : un script juste que rien n'appelle ne protège
// personne, et son absence ne se voit nulle part.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { demandeUneCorrection, RAPPEL } from "./rappel-racine.mjs";

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

console.log("=== Le rappel « on corrige à la racine » ===");

cas("les phrases QU'IL A RÉELLEMENT ÉCRITES déclenchent le rappel", () => {
  // Relevées dans ses messages des 11 août, 12 août et 7 septembre 2026. Une
  // tournure inventée prouverait que le contrôle passe, pas qu'il sera entendu.
  const siennes = [
    "Ça marche pas j'arrive pas à me connecter corrige ça vite",
    "Ça ne marche pas, je vais me coucher, corrige tout seul et répare moi ça",
    "il y a un bug sur le planning",
    "répare moi ça stp",
  ];
  for (const p of siennes) {
    assert.ok(demandeUneCorrection(p), `raté : « ${p} »`);
  }
});

cas("ses demandes de réparation SANS le mot « corrige » le déclenchent aussi", () => {
  // **Sa demande du 16 décembre 2026 :** *« même si je n'écris pas de corriger
  // à la racine, que ça soit une règle stricte »*. Il signale un défaut bien
  // plus souvent qu'il n'écrit « corrige » : chacune de ces phrases est la
  // sienne, relevée telle quelle dans CHANGELOG.md, HANDOVER.md ou docs/.
  const siennes = [
    "Le Face ID ne fonctionne pas",
    "La position exacte fonctionne pas.",
    "j'ai essayé de scanner un ticket de gasoil, ça ne fonctionne plus",
    "L'appli ne fonctionne toujours pas !",
    "main d'œuvre répartie sur les travaux, ça marche pas",
    "Ça marche toujours pas.",
    "Quand je clique sur croquis et que j'ajoute une photo, rien ne se passe.",
    "je clique sur changer et il n'y a rien qui se passe",
    "rien ne s'ouvre quand je touche un jour",
    "Les pages ne s'ouvrent pas.",
    "Unité n'apparaît pas lorsque je crée une facture",
    "quand je l'ajoute, elle n'apparaît plus, donc je ne peux plus la modifier",
    "l'appli ne démarre pas, page blanche",
    "le chemin de création est cassé",
    "ça bug",
    "le devis ne comporte aucune ligne, gros bug",
    "avant ça fonctionnait, donc il y a quelque chose qui a buggé",
    "le serveur est en erreur",
    "Le liens erreur 404",
    "Je peux toujours pas crée de compte !",
    "Lorsque je télécharge la facture je ne peux toujours pas la lire.",
    "ça recommence et c'est ça à chaque fois !",
  ];
  for (const p of siennes) {
    assert.ok(demandeUneCorrection(p), `raté : « ${p} »`);
  }
});

cas("ses phrases qui ne demandent PAS de réparation le laissent muet", () => {
  // Les siennes aussi, relevées au même endroit : elles portent « erreur »,
  // « toujours pas », « bloquer » ou « marche pas mal » sans signaler de défaut.
  const siennes = [
    "il ne faut pas que ça nous induise en erreur",
    "il faut zéro erreur ! Faut pas se tromper sur une adresse",
    "ta planche me va, ne me fais pas d'erreur en la codant",
    "un check-up complet, sourcé, aucune erreur",
    "ça doit nous prévenir mais jamais nous bloquer",
    "l'idée, c'était de ne jamais être bloqué",
    "en cas de doute, bloquer",
    "ça va pas supprimer toutes mes données ?",
    "si le contrôle n'est toujours pas fait le jour de l'échéance, elle revient",
    "j'aime toujours pas, il faut que ça soit plus joli",
    "la nouvelle planche marche pas mal, garde-la",
  ];
  for (const p of siennes) {
    assert.ok(!demandeUneCorrection(p), `parle à tort : « ${p} »`);
  }
});

cas("une demande ordinaire ne le déclenche pas", () => {
  // Toutes tirées de vraies demandes : maquettes, questions, livraison. Si
  // l'une d'elles se met à parler, le rappel devient du bruit.
  const ordinaires = [
    "fais moi une maquette de la page de connexion",
    "je veux un lien cliquable",
    "ajoute le capital social sur le devis",
    "où en est la batterie ?",
    "tu peux me mettre ça sur main",
  ];
  for (const p of ordinaires) {
    assert.ok(!demandeUneCorrection(p), `parle à tort : « ${p} »`);
  }
});

cas("le rappel dit ce qu'il faut faire, pas seulement ce qui est interdit", () => {
  // Un rappel qui n'énoncerait qu'une interdiction laisse le lecteur sans
  // geste : c'est ainsi qu'on obtient un contournement plus discret.
  for (const attendu of ["racine", "Retirer la couche", "TODO.md", "§4 quater"]) {
    assert.ok(RAPPEL.includes(attendu), `le rappel ne porte pas « ${attendu} »`);
  }
});

cas("le rappel porte la règle des doublons (16 décembre 2026)", () => {
  // Quatre des six causes de la journée fournisseurs étaient une règle écrite
  // deux fois, rappel sous les yeux : il ne parlait que de pansements.
  for (const attendu of [
    "existe déjà",
    "CONCEPT",
    "seconde version",
    "ne supprime rien",
    "la première règle",
    "test-pas-de-doublon.ts",
  ]) {
    assert.ok(RAPPEL.includes(attendu), `le rappel ne porte pas « ${attendu} »`);
  }
});

cas("le rappel porte la vérification d'ailleurs et la revue (17 décembre 2026)", () => {
  // Sa demande : *« être sûr que lorsque je demande une correction puis une
  // vérification, il n'y ait aucun oubli »*. Le rappel parle au moment de la
  // correction : c'est là que la méthode doit être sous les yeux.
  for (const attendu of ["npm run niveau", "revue-des-oublis", "docs/lot-"]) {
    assert.ok(RAPPEL.includes(attendu), `le rappel ne porte pas « ${attendu} »`);
  }
});

cas("le document s'écrit AVANT la revue, et l'oubli qu'il signale se compte (17 décembre 2026)", () => {
  // Trouvé par la revue des oublis du lot « aucun oubli » : le rappel disait la
  // revue PUIS le document, alors que la revue ne lit que la demande, les
  // inventaires et « ce que chaque modification peut casser ailleurs ».
  const document = RAPPEL.indexOf("docs/lot-");
  const revue = RAPPEL.indexOf("revue-des-oublis");
  assert.ok(document !== -1 && revue !== -1 && document < revue, "le rappel doit nommer le document avant la revue");
  // Et ce rappel part quand il signale un défaut : c'est à ce moment-là
  // qu'un oubli sur un lot déjà livré doit se compter, dans le document de CE
  // lot, sans quoi la mesure dépend de la mémoire d'une session.
  assert.ok(RAPPEL.includes("trouvé par le patron après livraison"), "le rappel ne dit pas de compter l'oubli signalé");
});

cas("le rappel dit de jouer de vrais tests, contre une base montée (17 décembre 2026)", () => {
  // Sa règle : *« que tu fasses de vrais tests, que tu montes une base et que
  // tu me fasses de vrais tests, et que cette règle soit inscrite »*. Elle vit
  // dans la première règle (point 3) ; le rappel part à chaque correction, au
  // moment où l'on choisit quoi jouer.
  for (const attendu of ["monter-base-locale.sh", "test:e2e"]) {
    assert.ok(RAPPEL.includes(attendu), `le rappel ne porte pas « ${attendu} »`);
  }
});

cas("le rappel dit de vérifier en LISANT le code, et d'avouer ce qui ne l'a pas été (17 décembre 2026)", () => {
  // Sa règle : *« je veux qu'à chaque fois, il vérifie en lisant le code et pas
  // en inventant ou en déduisant »*. « À chaque fois » : la prose de la
  // première règle se lit au début d'une session et s'oublie ; ce rappel part
  // à chaque correction. Trouvé par la revue de cette règle.
  // (La casse ne compte pas : le rappel peut appuyer un mot en capitales.)
  for (const attendu of ["lisant le code", "fichier:ligne", "pas vérifié"]) {
    assert.ok(RAPPEL.toLowerCase().includes(attendu), `le rappel ne porte pas « ${attendu} »`);
  }
});

cas("il est BRANCHÉ sur chaque message", () => {
  const reglages = readFileSync(path.join(__dirname, "..", ".claude", "settings.json"), "utf8");
  assert.ok(
    reglages.includes("rappel-racine.mjs"),
    "`.claude/settings.json` ne l'appelle pas : le script serait juste, et muet"
  );
  const config = JSON.parse(reglages);
  const surMessage = JSON.stringify(config.hooks?.UserPromptSubmit ?? []);
  assert.ok(
    surMessage.includes("rappel-racine.mjs"),
    "branché ailleurs que sur UserPromptSubmit : il ne verrait jamais ses demandes"
  );
});

cas("la règle qu'il rappelle existe bien dans CLAUDE.md", () => {
  // Un rappel qui renvoie à un paragraphe disparu envoie chercher dans le vide.
  const regles = readFileSync(path.join(__dirname, "..", "CLAUDE.md"), "utf8");
  assert.ok(regles.includes("## 4 quater."), "CLAUDE.md n'a plus de §4 quater");
  // Le rappel renvoie à la première règle, en tête de CLAUDE.md (17 décembre
  // 2026) ; l'invariant 11, qui n'en était plus qu'un renvoi, est parti.
  assert.ok(
    regles.includes("## LA PREMIÈRE RÈGLE : pas de doublon, pas de rustine, la racine"),
    "CLAUDE.md n'a plus sa première règle : le rappel y renvoie dans le vide"
  );
  assert.ok(
    regles.toLowerCase().includes("pansement"),
    "CLAUDE.md ne parle plus de pansement : la règle a été retirée sous le rappel"
  );
});

console.log(echecs === 0 ? "\n✅ Le rappel de la racine tient." : `\n❌ ${echecs} cas en échec.`);
process.exit(echecs === 0 ? 0 : 1);
