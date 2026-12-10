import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { exigerLesOutils } from "./_outil-requis";
import { refDuRegard, regarderLAmont } from "./_regard-amont.mjs";

// **Sans ces outils, cette suite ne mesure RIEN** — elle le dit et sort du
// compte, au lieu de rougir sur une machine qui n'y est pour rien
// (`_outil-requis.ts`, sa colère du 20 septembre 2026).
exigerLesOutils("bash", "cat");

// **Le défaut le plus coûteux de tous : le patron éprouvait du code d'hier.**
//
// Le 4 août 2026, il a signalé deux correctifs qui « ne marchaient toujours
// pas » — la bande déroulante des durées « disparue », le numéro du client
// « toujours pas rempli ». Les deux étaient corrigés, éprouvés et fusionnés la
// veille. Son espace de travail, lui, gardait le code du jour de sa création :
// un espace ne récupère jamais rien tout seul. Rien à l'écran ne le lui disait,
// et trois échanges ont été perdus à chercher un défaut déjà réparé.
//
// `.devcontainer/mettre-a-jour.sh` répare cela. Ce contrôle existe parce qu'un
// script de démarrage n'est jamais relu et jamais vu échouer : il le confronte
// donc, pour de bon, aux quatre états qu'il prétend distinguer — à jour, en
// retard, sale, divergent. Chacun est monté ici en vrais dépôts git.
//
// La prudence éprouvée compte autant que la mise à jour elle-même : **écraser
// le travail du patron pour lui livrer un correctif serait pire que le défaut**.

const SCRIPT = path.join(__dirname, "..", ".devcontainer", "mettre-a-jour.sh");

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

function git(dossier: string, ...args: string[]) {
  return execFileSync("git", args, {
    cwd: dossier,
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "Essai",
      GIT_AUTHOR_EMAIL: "essai@local",
      GIT_COMMITTER_NAME: "Essai",
      GIT_COMMITTER_EMAIL: "essai@local",
    },
  });
}

// **Où la mise à jour écrit son verdict, détourné pour TOUTE la suite.** Sans
// cela, chaque cas réécrirait `/tmp/atlas-mise-a-jour.txt` de la machine qui
// joue la suite : sur son espace, la fiche et l'écran Réglages diraient alors
// le verdict d'un dépôt d'essai au lieu du sien.
const DOSSIER_ISSUE = mkdtempSync(path.join(tmpdir(), "atlas-issue-"));
const ISSUE = path.join(DOSSIER_ISSUE, "issue.txt");

function lancer(dossier: string): string {
  return execFileSync("bash", [SCRIPT, dossier], {
    encoding: "utf8",
    env: { ...process.env, ATLAS_ISSUE_MISE_A_JOUR: ISSUE },
  }).trim();
}

const issueEcrite = () => (existsSync(ISSUE) ? readFileSync(ISSUE, "utf8").trim() : null);

/** Un « distant » et un espace de travail qui le suit, comme chez le patron. */
function monterEspace(): { distant: string; espace: string; racine: string } {
  const racine = mkdtempSync(path.join(tmpdir(), "atlas-espace-"));
  const source = path.join(racine, "source");
  const distant = path.join(racine, "distant.git");

  execFileSync("git", ["init", "--quiet", "-b", "principale", source]);
  writeFileSync(path.join(source, "fichier.txt"), "version 1\n");
  // **`package-lock.json` est SUIVI dans le vrai dépôt**, et cela change tout :
  // `git stash push -- <chemin>` ignore un fichier non suivi. Un montage qui
  // l'oublierait éprouverait un cas qui n'existe pas chez le patron.
  writeFileSync(path.join(source, "package-lock.json"), '{"lock":"version 1"}\n');
  git(source, "add", ".");
  git(source, "commit", "--quiet", "-m", "version 1");
  execFileSync("git", ["clone", "--quiet", "--bare", source, distant]);
  git(source, "remote", "add", "origin", distant);

  const espace = path.join(racine, "espace");
  // Son espace est sous Linux. Sur son PC, git pose `core.autocrlf=true` et
  // le code récupéré arrivait en CRLF : « version 2\r\n » contre « version
  // 2\n », un rouge sur une mise à jour juste (20 septembre 2026). Le réglage
  // se pose AVANT le premier checkout, sinon celui-ci écrit déjà du CRLF que
  // le réglage suivant tient pour une modification non enregistrée.
  execFileSync("git", ["-c", "core.autocrlf=false", "clone", "--quiet", distant, espace]);
  git(espace, "config", "core.autocrlf", "false");
  return { distant, espace, racine };
}

/** Publie un nouveau commit sur le distant — la livraison de la veille. */
function livrer(racine: string, contenu: string) {
  const source = path.join(racine, "source");
  writeFileSync(path.join(source, "fichier.txt"), contenu);
  git(source, "commit", "--quiet", "-am", "livraison");
  git(source, "push", "--quiet", "origin", "principale");
}

const aNettoyer: string[] = [];

console.log("=== L'espace de travail se met à jour tout seul ===");

cas("un espace déjà à jour le dit, et ne touche à rien", () => {
  const { espace, racine } = monterEspace();
  aNettoyer.push(racine);
  const avant = git(espace, "rev-parse", "HEAD").trim();
  assert.equal(lancer(espace), "à jour");
  assert.equal(git(espace, "rev-parse", "HEAD").trim(), avant);
});

cas("UN ESPACE EN RETARD RATTRAPE — le défaut du 4 août", () => {
  const { espace, racine } = monterEspace();
  aNettoyer.push(racine);
  const avant = git(espace, "rev-parse", "HEAD").trim();

  livrer(racine, "version 2\n");

  assert.equal(lancer(espace), "faite", "L'espace n'a pas récupéré le code livré : le patron réessaie la veille.");
  assert.notEqual(
    git(espace, "rev-parse", "HEAD").trim(),
    avant,
    "Le script a dit « faite » sans que rien ne bouge — pire qu'un aveu d'échec."
  );
});

console.log("=== Son verdict se lit après coup, quel que soit celui qui l'a lancée ===");

// **Sa soirée du 18 novembre 2026.** Il a rallumé son espace à 22 h 15 : la
// mise à jour de l'allumage n'a rien rapporté, et son devis est sorti du code
// du 9 novembre au matin, une ligne « Main d'œuvre : abattage…, taille… » que
// `main` ne fabrique plus depuis le soir même. Sa fiche disait « 86 versions de
// retard », arbre propre, et RIEN de la raison : `demarrer.sh` gardait le
// verdict pour lui, seul le bouton de Réglages l'écrivait. Le verdict s'écrit
// donc là où il naît, dans ce script, pour ses deux appelants.
cas("UN REFUS À L'ALLUMAGE SE DIT : sa raison est écrite là où la fiche et Réglages la lisent", () => {
  const { espace, racine } = monterEspace();
  aNettoyer.push(racine);
  livrer(racine, "version 2\n");
  writeFileSync(path.join(espace, "fichier.txt"), "ce que le patron était en train d'écrire\n");
  rmSync(ISSUE, { force: true });

  const issue = lancer(espace);
  assert.ok(issue.startsWith("impossible"), `Attendu un refus, reçu « ${issue} ».`);
  const ecrite = issueEcrite();
  assert.ok(ecrite !== null, "Le refus n'a laissé aucune trace : la fiche ne dira jamais pourquoi l'espace reste en retard.");
  assert.match(ecrite!, /^\d\d:\d\d, /, `L'issue doit porter son heure, comme celle du bouton (reçu « ${ecrite} »).`);
  assert.equal(ecrite!.replace(/^\d\d:\d\d, /, ""), issue, "L'issue écrite n'est pas celle que le script a rendue.");
});

cas("une mise à jour réussie remplace le refus d'avant : l'issue est celle du DERNIER essai", () => {
  const { espace, racine } = monterEspace();
  aNettoyer.push(racine);
  livrer(racine, "version 2\n");
  writeFileSync(ISSUE, "08:00, impossible : un refus d'hier\n");

  assert.equal(lancer(espace), "faite");
  assert.match(issueEcrite() ?? "", /^\d\d:\d\d, faite$/, `Reçu « ${issueEcrite()} ».`);
  assert.equal(
    git(espace, "status", "--porcelain").trim(),
    "",
    "Le verdict a été écrit DANS le dépôt : l'arbre sali, toutes les mises à jour suivantes refuseraient."
  );
});

cas("sans détour, le verdict va au fichier que la fiche et l'écran Réglages lisent", () => {
  const lire = (fichier: string) => readFileSync(path.join(__dirname, "..", fichier), "utf8");
  const attendu = "/tmp/atlas-mise-a-jour.txt";
  assert.ok(lire(".devcontainer/mettre-a-jour.sh").includes(`ATLAS_ISSUE_MISE_A_JOUR:-${attendu}`), "le script n'écrit plus là où on le lit");
  assert.ok(lire("scripts/diagnostiquer-espace.mjs").includes(`FICHIER_ISSUE = "${attendu}"`), "la fiche ne lit plus là où le script écrit");
  assert.ok(lire("src/app/reglages/actions.ts").includes(`FICHIER_ISSUE = "${attendu}"`), "l'écran Réglages ne lit plus là où le script écrit");
});

console.log("=== Ce à quoi il ne touche jamais ===");

cas("du travail non enregistré arrête tout, et le dit", () => {
  const { espace, racine } = monterEspace();
  aNettoyer.push(racine);
  livrer(racine, "version 2\n");

  // Le patron a modifié quelque chose sans l'enregistrer.
  writeFileSync(path.join(espace, "fichier.txt"), "ce que le patron était en train d'écrire\n");

  const issue = lancer(espace);
  assert.ok(issue.startsWith("impossible"), `Attendu un refus, reçu « ${issue} ».`);
  assert.equal(
    execFileSync("cat", [path.join(espace, "fichier.txt")], { encoding: "utf8" }),
    "ce que le patron était en train d'écrire\n",
    "Le travail non enregistré du patron a été écrasé par la mise à jour."
  );
});

cas("UN « package-lock.json » SALI NE FIGE PLUS L'ESPACE — sa panne du 12 septembre", () => {
  const { espace, racine } = monterEspace();
  aNettoyer.push(racine);
  livrer(racine, "version 2\n");

  // Ce que fait `npm install`, le repli de `demarrer.sh` quand `npm ci` refuse.
  // Personne ne l'a écrit à la main, et personne ne le relira jamais.
  writeFileSync(path.join(espace, "package-lock.json"), '{"lock":"réécrit par npm install"}\n');

  const issue = lancer(espace);
  assert.equal(
    issue,
    "faite",
    `L'espace est resté en arrière à cause d'un fichier que personne n'a écrit : ` +
      `il servira le code d'hier indéfiniment (reçu « ${issue} »).`
  );
  assert.equal(
    execFileSync("cat", [path.join(espace, "fichier.txt")], { encoding: "utf8" }),
    "version 2\n",
    "Le script a dit « faite » sans que le code neuf arrive."
  );
  // **Mis de côté, jamais jeté.** C'est ce qui distingue cette exception d'un
  // « git checkout -- » : le fichier se rend par « git stash pop ».
  assert.match(
    git(espace, "stash", "list"),
    /package-lock\.json/,
    "Le fichier a disparu sans laisser de quoi le récupérer."
  );
});

cas("le VRAI travail reste refusé, même quand le lock est sali en même temps", () => {
  const { espace, racine } = monterEspace();
  aNettoyer.push(racine);
  livrer(racine, "version 2\n");

  writeFileSync(path.join(espace, "package-lock.json"), '{"lock":"réécrit"}\n');
  writeFileSync(path.join(espace, "fichier.txt"), "ce que le patron était en train d'écrire\n");

  const issue = lancer(espace);
  assert.ok(issue.startsWith("impossible"), `Attendu un refus, reçu « ${issue} ».`);
  assert.equal(
    execFileSync("cat", [path.join(espace, "fichier.txt")], { encoding: "utf8" }),
    "ce que le patron était en train d'écrire\n",
    "L'exception du lock a emporté le travail du patron avec elle."
  );
});

cas("un historique divergent est refusé, jamais forcé", () => {
  const { espace, racine } = monterEspace();
  aNettoyer.push(racine);
  livrer(racine, "version 2\n");

  // Un commit local qui n'est pas sur le distant : avancer « en ligne droite »
  // est impossible, et forcer effacerait ce commit.
  writeFileSync(path.join(espace, "local.txt"), "travail fait sur place\n");
  git(espace, "add", ".");
  git(espace, "commit", "--quiet", "-m", "travail local");
  const local = git(espace, "rev-parse", "HEAD").trim();

  const issue = lancer(espace);
  assert.ok(issue.startsWith("impossible"), `Attendu un refus, reçu « ${issue} ».`);
  assert.equal(git(espace, "rev-parse", "HEAD").trim(), local, "Un commit local a été effacé par la mise à jour.");
});

cas("un distant injoignable ne fait pas planter le démarrage", () => {
  const { espace, racine } = monterEspace();
  aNettoyer.push(racine);
  git(espace, "remote", "set-url", "origin", path.join(racine, "nulle-part.git"));

  // L'issue importe moins que le fait de sortir proprement : ce script est joué
  // à chaque allumage, et une erreur non rattrapée priverait le patron de son
  // application pour une panne de réseau.
  const issue = lancer(espace);
  assert.ok(issue.startsWith("impossible"), `Attendu un refus explicite, reçu « ${issue} ».`);
});

cas("un dossier qui n'est pas un dépôt ne fait pas planter non plus", () => {
  const racine = mkdtempSync(path.join(tmpdir(), "atlas-espace-"));
  aNettoyer.push(racine);
  const issue = lancer(racine);
  assert.ok(issue.startsWith("impossible"), `Attendu un refus explicite, reçu « ${issue} ».`);
});

console.log("=== La fiche de l'allumage ne prend plus la mise à jour de vitesse ===");

// **Sa panne du 4 au 9 décembre 2026** : son espace a servi le code du
// 4 décembre au soir pendant cinq jours, 332 versions derrière `main`. La fiche
// disait « impossible : le dépôt distant n'a pas pu être joint », et dans la
// même fiche qu'elle l'avait joint elle-même. À l'allumage, `demarrer.sh` lance
// la fiche puis la mise à jour dans la même seconde : deux `git fetch` qui
// écrivaient tous deux `origin/main`. Git verrouille la référence le temps de
// l'écrire, et le second refuse (« cannot lock ref »).
//
// La course est rendue certaine, sans dépendre de l'horloge : un crochet
// `reference-transaction`, posé sur le seul concurrent, garde ses verrous
// jusqu'à ce que la mise à jour ait fini. Contre l'ancien regard de la fiche
// (`git fetch origin <branche>`), le second cas rougissait à chaque fois, sur
// la phrase même de sa fiche (vu le 9 décembre 2026).

/** La mise à jour, jouée pendant qu'un autre `git` (args) tient ses verrous. */
function pendantUnAutreFetch(racine: string, espace: string, args: string[]): string {
  const crochets = path.join(racine, "crochets");
  mkdirSync(crochets, { recursive: true });
  const pris = path.join(racine, "pris");
  const relache = path.join(racine, "relache");
  writeFileSync(
    path.join(crochets, "reference-transaction"),
    [
      "#!/bin/sh",
      '[ "$1" = prepared ] || exit 0',
      `touch '${pris}'`,
      `i=0; while [ ! -f '${relache}' ] && [ $i -lt 200 ]; do sleep 0.05; i=$((i+1)); done`,
      "",
    ].join("\n"),
    { mode: 0o755 }
  );
  const course = [
    `GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath GIT_CONFIG_VALUE_0='${crochets}' git -C '${espace}' "$@" > /dev/null 2>&1 &`,
    "AUTRE=$!",
    `i=0; while [ ! -f '${pris}' ] && [ $i -lt 200 ]; do sleep 0.05; i=$((i+1)); done`,
    `[ -f '${pris}' ] || { echo "l'autre fetch n'a jamais pris ses verrous"; kill $AUTRE; exit 0; }`,
    `ISSUE="$(bash '${SCRIPT}' '${espace}' 2> /dev/null)"`,
    `touch '${relache}'`,
    "wait $AUTRE",
    'echo "$ISSUE"',
  ].join("\n");
  return execFileSync("bash", ["-c", course, "--", ...args], {
    encoding: "utf8",
    env: { ...process.env, ATLAS_ISSUE_MISE_A_JOUR: ISSUE },
  }).trim();
}

cas("un autre programme qui écrit « origin » au même moment est NOMMÉ, jamais pris pour un distant injoignable", () => {
  const { espace, racine } = monterEspace();
  aNettoyer.push(racine);
  livrer(racine, "version 2\n");
  const issue = pendantUnAutreFetch(racine, espace, ["fetch", "--quiet", "origin", "principale"]);
  assert.equal(issue, "impossible : un autre programme récupérait le code au même moment");
});

cas("LA FICHE QUI REGARDE LE DISTANT EN MÊME TEMPS N'EMPÊCHE PLUS LA MISE À JOUR, sa panne du 9 décembre", () => {
  const { espace, racine } = monterEspace();
  aNettoyer.push(racine);
  livrer(racine, "version 2\n");
  const issue = pendantUnAutreFetch(racine, espace, regarderLAmont("principale"));
  assert.equal(issue, "faite", `La mise à jour a perdu la course contre la fiche : « ${issue} ».`);
  assert.equal(readFileSync(path.join(espace, "fichier.txt"), "utf8"), "version 2\n", "Le code livré n'est pas arrivé.");
  assert.equal(
    git(espace, "rev-parse", refDuRegard("principale")).trim(),
    git(espace, "rev-parse", "HEAD").trim(),
    "La fiche n'a pas rangé ce qu'elle a vu du distant là où elle le relit."
  );
});

console.log("=== Un espace resté sur une branche de session finie rejoint main ===");

// **Sa panne du 8 novembre 2026** : *« il lui manque énormément de versions »*.
// Son espace PC avait été ouvert le 3 octobre sur `claude/app-sur-ordinateur`,
// pour essayer ce lot-là. Le lot a été fusionné le soir même, et l'espace a
// continué d'avancer « sa propre branche » en ligne droite : une branche que
// plus personne ne pousse. Il servait le code du 3 octobre, 1 486 commits
// derrière `main`, et la mise à jour répondait « à jour » à chaque allumage.

/** Un distant dont la branche livrée s'appelle `main`, comme le vrai. */
function monterDepotMain(): { racine: string; source: string; distant: string } {
  const racine = mkdtempSync(path.join(tmpdir(), "atlas-espace-"));
  const source = path.join(racine, "source");
  const distant = path.join(racine, "distant.git");
  execFileSync("git", ["init", "--quiet", "-b", "main", source]);
  git(source, "config", "core.autocrlf", "false");
  writeFileSync(path.join(source, "fichier.txt"), "version 1\n");
  git(source, "add", ".");
  git(source, "commit", "--quiet", "-m", "version 1");
  execFileSync("git", ["clone", "--quiet", "--bare", source, distant]);
  git(source, "remote", "add", "origin", distant);
  return { racine, source, distant };
}

/** Un commit sur `branche` dans la source, poussé sur le distant. */
function commit(source: string, branche: string, contenu: string) {
  git(source, "checkout", "--quiet", branche);
  writeFileSync(path.join(source, "fichier.txt"), contenu);
  git(source, "commit", "--quiet", "-am", contenu.trim());
  git(source, "push", "--quiet", "origin", branche);
}

/** L'espace ouvert sur `branche`, comme GitHub l'ouvre depuis une branche. */
function ouvrirEspaceSur(racine: string, distant: string, branche: string): string {
  const espace = path.join(racine, "espace");
  execFileSync("git", ["-c", "core.autocrlf=false", "clone", "--quiet", "-b", branche, distant, espace]);
  git(espace, "config", "core.autocrlf", "false");
  return espace;
}

const brancheCourante = (d: string) => git(d, "rev-parse", "--abbrev-ref", "HEAD").trim();
const tete = (d: string, ref = "HEAD") => git(d, "rev-parse", ref).trim();

cas("UNE BRANCHE DE SESSION FUSIONNÉE NE FIGE PLUS L'ESPACE, sa panne du 8 novembre", () => {
  const { racine, source, distant } = monterDepotMain();
  aNettoyer.push(racine);
  git(source, "checkout", "--quiet", "-b", "claude/app-sur-ordinateur");
  commit(source, "claude/app-sur-ordinateur", "le lot essayé\n");
  const espace = ouvrirEspaceSur(racine, distant, "claude/app-sur-ordinateur");

  // Le lot part sur main, puis main continue sans lui.
  git(source, "checkout", "--quiet", "main");
  git(source, "merge", "--quiet", "--ff-only", "claude/app-sur-ordinateur");
  git(source, "push", "--quiet", "origin", "main");
  commit(source, "main", "ce que main a livré ensuite\n");

  const issue = lancer(espace);
  assert.equal(issue, "faite", `L'espace est resté sur une branche que plus personne ne pousse (reçu « ${issue} »).`);
  assert.equal(brancheCourante(espace), "main", "L'espace n'a pas rejoint main.");
  assert.equal(tete(espace), tete(source, "main"), "L'espace a rejoint main sans en prendre le dernier commit.");
});

cas("une branche de session EFFACÉE du distant rejoint main aussi", () => {
  const { racine, source, distant } = monterDepotMain();
  aNettoyer.push(racine);
  git(source, "checkout", "--quiet", "-b", "claude/lot-fini");
  commit(source, "claude/lot-fini", "le lot essayé\n");
  const espace = ouvrirEspaceSur(racine, distant, "claude/lot-fini");

  git(source, "checkout", "--quiet", "main");
  git(source, "merge", "--quiet", "--ff-only", "claude/lot-fini");
  git(source, "push", "--quiet", "origin", "main");
  git(source, "push", "--quiet", "origin", "--delete", "claude/lot-fini");
  commit(source, "main", "ce que main a livré ensuite\n");

  const issue = lancer(espace);
  assert.equal(issue, "faite", `Une branche disparue a figé l'espace (reçu « ${issue} »).`);
  assert.equal(brancheCourante(espace), "main");
  assert.equal(tete(espace), tete(source, "main"));
});

cas("un lot PAS ENCORE fusionné reste suivi sur sa branche", () => {
  const { racine, source, distant } = monterDepotMain();
  aNettoyer.push(racine);
  git(source, "checkout", "--quiet", "-b", "claude/lot-en-essai");
  commit(source, "claude/lot-en-essai", "première version du lot\n");
  const espace = ouvrirEspaceSur(racine, distant, "claude/lot-en-essai");
  commit(source, "claude/lot-en-essai", "seconde version du lot\n");

  assert.equal(lancer(espace), "faite");
  assert.equal(brancheCourante(espace), "claude/lot-en-essai", "L'espace a quitté un lot qu'il était en train d'essayer.");
  assert.equal(tete(espace), tete(source, "claude/lot-en-essai"));
});

cas("une branche ouverte depuis main, que la session pousse ENSUITE, reste suivie", () => {
  // Le piège du raisonnement trop court : la tête LOCALE est dans main (la
  // branche vient d'être créée), mais le distant a déjà reçu le lot. Regarder
  // la seule tête locale ferait quitter le lot au moment où il arrive.
  const { racine, source, distant } = monterDepotMain();
  aNettoyer.push(racine);
  git(source, "checkout", "--quiet", "-b", "claude/lot-qui-arrive");
  git(source, "push", "--quiet", "origin", "claude/lot-qui-arrive");
  const espace = ouvrirEspaceSur(racine, distant, "claude/lot-qui-arrive");
  commit(source, "claude/lot-qui-arrive", "le lot arrive\n");

  assert.equal(lancer(espace), "faite");
  assert.equal(brancheCourante(espace), "claude/lot-qui-arrive");
  assert.equal(tete(espace), tete(source, "claude/lot-qui-arrive"));
});

cas("une main LOCALE qui porte un commit à elle n'est jamais forcée", () => {
  const { racine, source, distant } = monterDepotMain();
  aNettoyer.push(racine);
  git(source, "checkout", "--quiet", "-b", "claude/lot-fini");
  commit(source, "claude/lot-fini", "le lot essayé\n");
  const espace = ouvrirEspaceSur(racine, distant, "claude/lot-fini");
  git(espace, "branch", "--quiet", "main", "origin/main");
  git(espace, "checkout", "--quiet", "main");
  writeFileSync(path.join(espace, "local.txt"), "travail fait sur place\n");
  git(espace, "add", ".");
  git(espace, "commit", "--quiet", "-m", "travail local");
  const local = tete(espace);
  git(espace, "checkout", "--quiet", "claude/lot-fini");

  git(source, "checkout", "--quiet", "main");
  git(source, "merge", "--quiet", "--ff-only", "claude/lot-fini");
  git(source, "push", "--quiet", "origin", "main");
  commit(source, "main", "ce que main a livré ensuite\n");

  const issue = lancer(espace);
  assert.ok(issue.startsWith("impossible"), `Attendu un refus, reçu « ${issue} ».`);
  assert.equal(tete(espace, "main"), local, "Un commit local de main a été effacé.");
  assert.equal(brancheCourante(espace), "claude/lot-fini", "Le refus a laissé l'espace ailleurs que là où il était.");
});

for (const d of [...aNettoyer, DOSSIER_ISSUE]) rmSync(d, { recursive: true, force: true });

if (echecs > 0) {
  console.error(`\n${echecs} contrôle(s) en échec.`);
  process.exit(1);
}
console.log("Tous les contrôles de la mise à jour de l'espace sont passés.");
