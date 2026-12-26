// Le rapport que l'espace publie peut-il laisser fuir une clé ?
//
// **Ce contrôle existe avant tout pour dire non.** Le 12 août 2026, le patron
// demande que l'agent voie son espace. La réponse retenue est une fiche GitHub
// que sa machine écrit toute seule — sens unique : il pousse, l'agent lit. Mais
// une machine qui publie son journal de démarrage publie tout ce qui s'y trouve,
// y compris ce qui n'aurait jamais dû sortir.
//
// La censure est volontairement GROSSIÈRE : une ligne innocente retirée ne coûte
// qu'une gêne de lecture, une clé publiée coûte une clé. Ces cas tiennent les
// deux bouts — ce qui doit disparaître, et ce qui doit rester lisible.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  expurger,
  corpsDuRapport,
  TITRE_FICHE,
  extraireDepot,
  empreinteEspace,
  ecrivainsRecents,
} from "./rapporter-espace.mjs";
import { choisirFiche } from "./_fiche-github.mjs";
// Importé statiquement — donc ce module ne DOIT rien exécuter à l'import,
// et c'est éprouvé par le simple fait que cette suite démarre.
import { numeroDepuisSortie } from "./eprouver-publication-fiche.mjs";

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

console.log("=== Le rapport de l'espace ne publie pas de secret ===");

cas("une clé d'IA dans le journal ne sort pas", () => {
  const journal = [
    "→ Démarrage",
    "ANTHROPIC_API_KEY=sk-ant-api03-XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
    "L'application répond",
  ].join("\n");
  const sorti = expurger(journal);
  assert.ok(!sorti.includes("sk-ant-api03"), "la clé est passée dans le rapport publié");
  assert.ok(sorti.includes("L'application répond"), "la censure a emporté une ligne utile");
});

cas("une adresse de base de données ne sort pas", () => {
  const sorti = expurger("DATABASE_URL=postgresql://atlas:motdepasse@10.0.0.4:5432/atlas");
  assert.ok(!sorti.includes("motdepasse"), "le mot de passe de la base est publié");
  assert.ok(!sorti.includes("10.0.0.4"), "l'adresse interne de la base est publiée");
});

cas("un jeton GitHub ne sort pas", () => {
  for (const jeton of ["ghp_abcdefghijklmnopqrstuvwxyz0123456789", "github_pat_11ABCDEF_xyz"]) {
    assert.ok(!expurger(`token: ${jeton}`).includes(jeton), `le jeton ${jeton.slice(0, 8)}… est publié`);
  }
});

cas("le compte de démonstration RESTE lisible : il est public", () => {
  // Le censurer ne protégerait rien — il est écrit dans le dépôt et affiché à
  // chaque démarrage — et rendrait le rapport inutilisable pour diagnostiquer.
  const sorti = expurger("     demo@atlas.local  /  demo1234");
  assert.ok(sorti.includes("demo@atlas.local"), "le compte de démonstration a été censuré pour rien");
});

cas("le journal de démarrage NE PART PAS : le dépôt est public", () => {
  // **Tranché par le patron le 12 août 2026**, une fois découvert que son dépôt
  // est public. La fiche y est lisible par n'importe qui et indexée ; une
  // censure faite au jugé laisse forcément passer l'imprévu, et le prix d'un
  // oubli n'est plus une gêne de lecture mais une clé publiée sur la place.
  //
  // Ce cas existe parce que la tentation reviendra : devant un serveur muet, on
  // voudra « juste les dernières lignes ». Ce qu'il faudra écrire alors est une
  // extraction STRUCTURÉE — le nom de l'erreur, pas les lignes autour.
  const corps = corpsDuRapport({
    diagnostic: "Serveur : répond",
    quand: "2026-08-12T06:00:00.000Z",
  });
  assert.ok(
    !/dernières lignes du démarrage/.test(corps),
    "le journal de démarrage est revenu dans la fiche — sur un dépôt PUBLIC"
  );
  assert.match(
    corps,
    /journal de démarrage n'est \*\*pas\*\* publié/,
    "rien n'explique dans la fiche pourquoi le journal en est absent : " +
      "quelqu'un le remettra en croyant réparer un oubli"
  );

  // Le témoin : si `corpsDuRapport` acceptait encore un journal et le recopiait
  // en silence, les deux affirmations ci-dessus resteraient vraies pour rien.
  const avecJournal = corpsDuRapport({
    diagnostic: "Serveur : répond",
    // @ts-expect-error — on passe volontairement ce que la fiche ne doit plus lire.
    journal: "SECRET_A_NE_PAS_PUBLIER=xyz",
    quand: "2026-08-12T06:00:00.000Z",
  });
  assert.ok(
    !avecJournal.includes("SECRET_A_NE_PAS_PUBLIER"),
    "un journal passé à la fonction ressort quand même dans la fiche"
  );
});

cas("le rapport dit QUAND il a été écrit, et de ne pas y répondre", () => {
  // Une fiche sans date ne dit pas si l'on regarde l'état d'aujourd'hui ou
  // celui d'avant-hier — c'est précisément la question qu'elle doit trancher.
  const corps = corpsDuRapport({
    diagnostic: "Serveur : répond",
    quand: "2026-08-12T06:00:00.000Z",
  });
  assert.match(corps, /2026-08-12T06:00:00/, "le rapport ne porte pas sa date");
  assert.match(corps, /réécrite entièrement/, "rien ne prévient qu'une réponse serait effacée");
});

cas("la fiche dit à QUEL MOMENT elle a été écrite, et que sa date est un diagnostic", () => {
  // **Le 12 août 2026 au soir, la fiche s'est lue de travers.** Le patron
  // signale « l'appli ne s'ouvre plus » ; sa fiche, fraîche de trois minutes,
  // annonce « Serveur : NE RÉPOND PAS ». Alarmant — et pourtant normal :
  // c'était la publication de l'ALLUMAGE, écrite volontairement avant que le
  // serveur ait eu le temps de démarrer. Les mêmes mots vingt minutes plus tard
  // sont une panne. Il a fallu recouper des horodatages pour trancher.
  const allumage = corpsDuRapport({
    diagnostic: "Serveur : NE RÉPOND PAS",
    quand: "2026-08-12T20:07:44.000Z",
    moment: "allumage",
  });
  assert.match(
    allumage,
    /n'a pas encore eu le temps de démarrer/,
    "la fiche d'allumage ne prévient plus qu'un serveur muet y est NORMAL : " +
      "elle fera chercher une panne là où il n'y en a pas"
  );

  const veille = corpsDuRapport({
    diagnostic: "Serveur : NE RÉPOND PAS",
    quand: "2026-08-12T20:22:00.000Z",
    moment: "veille",
  });
  assert.match(veille, /veilleur/, "la fiche du veilleur ne se nomme plus");
  assert.ok(
    !/n'a pas encore eu le temps/.test(veille),
    "la fiche du veilleur s'excuse comme celle de l'allumage : un serveur muet " +
      "au quart d'heure est une vraie panne, et l'excuser la masque"
  );

  // **La date EST un diagnostic, et c'est le plus rapide de tous.** Une fiche
  // qui a vieilli ne dit pas « le serveur va mal » : elle dit « la machine est
  // arrêtée ». Sans cette phrase, on cherche la panne dans le produit alors
  // qu'il n'y a plus personne pour la produire — perdu une demi-heure ainsi.
  assert.match(
    allumage,
    /vingt\s+\n?>?\s*minutes|arrêté/,
    "rien ne dit plus qu'une fiche vieillie signifie un espace ARRÊTÉ"
  );
});

cas("le titre de la fiche est fixe : une seule fiche, pas une par allumage", () => {
  // C'est ce titre qui sert à la retrouver. S'il devenait variable, chaque
  // démarrage ouvrirait une fiche de plus, et le dépôt se remplirait de bruit.
  assert.ok(TITRE_FICHE.length > 10, "le titre de la fiche est vide ou trop court pour être cherché");
  assert.ok(!/\d{4}-\d{2}-\d{2}/.test(TITRE_FICHE), "le titre porte une date : il créera une fiche par jour");
});

cas("les consignes de reprise DISENT de lire la fiche avant de parler au patron", () => {
  // **Le canal ne sert à rien si les sessions ne savent pas qu'il existe.** Le
  // patron en fait tourner trois ou quatre en parallèle ; aucune n'a lu cette
  // conversation. Ce qui les atteint toutes, c'est `CLAUDE.md`, lu au début de
  // chacune — d'où ce contrôle, qui refuse que la règle en disparaisse.
  const regles = readFileSync("CLAUDE.md", "utf8");
  assert.match(
    regles,
    /rapporter-espace\.mjs/,
    "CLAUDE.md ne dit plus où se trouve la fiche d'état : les autres sessions " +
      "recommenceront à formuler des hypothèses sur une machine qu'elles ne voient pas"
  );
  assert.match(
    regles,
    /claude/,
    "CLAUDE.md ne dit plus de lui faire lancer `claude` quand un geste est nécessaire " +
      "chez lui : on retombera à lui dicter des commandes depuis un téléphone"
  );
});

cas("le veilleur rafraîchit la fiche, il ne la laisse pas vieillir", () => {
  // Écrite au seul allumage, elle décrirait l'état d'il y a six heures — et une
  // session qui s'y fie conclut de travers. C'est le reproche exact que ce
  // dépôt fait à une documentation périmée : on s'y fie encore.
  const veilleur = readFileSync(".devcontainer/veiller.sh", "utf8");
  assert.match(
    veilleur,
    /rapporter-espace\.mjs/,
    "le veilleur ne republie plus l'état : la fiche vieillira sans que rien ne le dise"
  );
});

cas("la publication ne dépend plus de `gh`", () => {
  // **Deux redémarrages pour rien, le 12 août 2026.** Le patron rallume son
  // espace deux fois et la fiche reste introuvable : `gh` n'y est pas. Il
  // arrive par une fonctionnalité déclarée dans `devcontainer.json`, et **une
  // déclaration ne répare pas un espace déjà né**. Le sien est plus ancien que
  // la ligne — redémarrer récupère le code, jamais les outils.
  //
  // Le chemin par jeton ne dépend de rien : Codespaces le pose dans chaque
  // terminal. Ce cas garde l'ORDRE, qui est tout : `gh` d'abord reviendrait à
  // ne rien publier chez la seule personne pour qui la fiche existe.
  const source = readFileSync("scripts/rapporter-espace.mjs", "utf8");
  const parJeton = source.indexOf("publierParHttp(fabriquer, jeton)");
  const parGh = source.indexOf("publierParGh(fabriquer)");
  assert.ok(parJeton > 0, "le chemin par jeton a disparu : l'espace du patron redeviendra muet");
  assert.ok(parGh > 0, "le second recours par `gh` a disparu");
  assert.ok(
    parJeton < parGh,
    "`gh` est tenté avant le jeton : dans l'espace du patron, `gh` n'existe pas — " +
      "la fiche ne sera plus jamais publiée chez lui"
  );
  assert.match(
    source,
    /GITHUB_TOKEN/,
    "le jeton que Codespaces pose dans chaque terminal n'est plus lu"
  );
});

cas("l'adresse du dépôt se lit sous ses DEUX formes", () => {
  // Les deux vivent côte à côte sur la même machine : `git clone` par HTTPS
  // écrit l'une, un accès par clé écrit l'autre. N'en reconnaître qu'une, c'est
  // marcher chez soi et se taire chez le patron.
  const attendu = { proprietaire: "florianmarrins0978-svg", depot: "Atlas-app" };
  for (const adresse of [
    "https://github.com/florianmarrins0978-svg/Atlas-app.git",
    "https://github.com/florianmarrins0978-svg/Atlas-app",
    "git@github.com:florianmarrins0978-svg/Atlas-app.git",
    "https://github.com/florianmarrins0978-svg/Atlas-app/\n",
  ]) {
    assert.deepEqual(extraireDepot(adresse), attendu, `adresse non reconnue : ${adresse.trim()}`);
  }
  assert.equal(extraireDepot("https://exemple.local/depot.git"), null, "un hôte étranger est accepté");
  assert.equal(extraireDepot(undefined), null, "une adresse absente n'est pas refusée");
});

cas("la fiche se retrouve par son titre EXACT, jamais par ressemblance", () => {
  // Une correspondance approchante ouvrirait une SECONDE fiche à chaque
  // allumage, et le dépôt se remplirait de bruit — c'est ce que le titre fixe
  // sert précisément à éviter.
  const fiches = [
    { number: 7, title: "Autre chose" },
    { number: 12, title: TITRE_FICHE },
    { number: 19, title: `${TITRE_FICHE} (ancien)` },
  ];
  assert.equal(choisirFiche(fiches, TITRE_FICHE), 12, "la bonne fiche n'est pas retrouvée");
  assert.equal(choisirFiche([], TITRE_FICHE), undefined, "une liste vide ne rend pas « aucune »");
  assert.equal(choisirFiche(null, TITRE_FICHE), undefined, "une liste absente fait tomber le script");
  // L'API `/issues` rend les pull requests dans la même liste.
  const avecDemande = [{ number: 30, title: TITRE_FICHE, pull_request: { url: "x" } }, ...fiches];
  assert.equal(choisirFiche(avecDemande, TITRE_FICHE), 12, "une pull request du même titre est prise pour la fiche");
});

cas("le numéro de la fiche se lit dans ce que le script vient d'écrire", () => {
  // **Leçon payée en CI le 12 août 2026.** La fiche avait bien été créée — le
  // script le disait — mais la liste demandée une seconde plus tard ne la
  // contenait pas encore : GitHub la sert depuis une réplique qui retarde.
  // L'épreuve a conclu à un échec ET laissé une fiche ouverte dans un dépôt
  // PUBLIC, faute de savoir laquelle refermer. La sortie du script, elle, ne
  // retarde pas — c'est elle qui fait foi pour le ménage.
  assert.equal(
    numeroDepuisSortie("✅ État publié — fiche créée : https://github.com/o/r/issues/41."),
    41,
    "le numéro d'une fiche CRÉÉE n'est pas lu : elle resterait ouverte après une épreuve ratée"
  );
  assert.equal(
    numeroDepuisSortie("✅ État publié — fiche mise à jour #41."),
    41,
    "le numéro d'une fiche MISE À JOUR n'est pas lu"
  );
  assert.equal(
    numeroDepuisSortie("⚠ Rapport non publié : spawnSync gh ENOENT"),
    undefined,
    "un numéro est inventé là où rien n'a été publié"
  );
  assert.equal(numeroDepuisSortie(""), undefined, "une sortie vide rend un numéro");
});

cas("la fiche part AVANT que le serveur ait répondu, pas seulement après", () => {
  // **Le défaut le plus bête, et le plus coûteux.** La première version
  // attendait que le serveur réponde — jusqu'à dix minutes — avant d'écrire
  // quoi que ce soit. Or le cas pour lequel cette fiche existe est celui où le
  // serveur NE répond pas. Elle se taisait exactement quand elle servait.
  const demarrage = readFileSync(".devcontainer/demarrer.sh", "utf8");
  const publications = [...demarrage.matchAll(/node scripts\/rapporter-espace\.mjs/g)].map((m) => m.index ?? -1);
  assert.equal(
    publications.length,
    3,
    "trois publications attendues (avant les étapes qui bloquent, après le lancement, " +
      "une fois le serveur debout) : l'une a disparu, la fiche se tairait à ce moment-là"
  );
  const [debut, apresLancement] = publications;
  const attente = demarrage.indexOf("health/live", apresLancement);
  assert.ok(attente > apresLancement, "le bloc de publication a changé de forme : cas à revoir");
  assert.ok(
    apresLancement < attente,
    "la fiche n'est plus publiée avant l'attente du serveur : en cas de panne au " +
      "démarrage — le seul cas qui compte — elle arrivera dix minutes trop tard"
  );
  // 27 octobre 2026 : l'espace était « Active », la fiche muette. Celle d'après le
  // lancement vit après la mise à jour, `npm ci` et les migrations ; une de ces
  // étapes qui ne rend pas la main la rendait muette.
  for (const etape of ["mettre-a-jour.sh", "appliquer-migrations.sh"]) {
    const appel = demarrage.indexOf(`bash "$(dirname "$0")/${etape}"`);
    assert.ok(appel > 0, `l'appel de ${etape} a changé de forme : cas à revoir`);
    assert.ok(
      debut < appel,
      `la première fiche part après ${etape} : une étape qui ne rend pas la main la rendrait muette`
    );
  }
});

// **QUEL ESPACE A ÉCRIT LA FICHE ?** — 8 novembre 2026. Son PC et son téléphone
// ouvraient deux espaces, chacun avec sa base, et les deux réécrivaient la
// même fiche tour à tour : une session a lu celle du PC en croyant lire celle
// du téléphone. La fiche dit désormais qui l'a écrite, et prévient quand deux
// espaces l'écrivent dans la même heure.
const NOM_DU_PC = "florian-atlas-app-g4wpq6h95q2fxyz";
const NOM_DU_TELEPHONE = "florian-atlas-app-r7tk2m9pw3hbcde";

cas("le NOM de l'espace ne sort jamais : son port 3000 est public, et le dépôt aussi", () => {
  // `devcontainer.json` ouvre le port 3000 à tous ; son adresse est
  // « <nom de l'espace>-3000.app.github.dev ». Publier le nom sur une fiche
  // d'un dépôt public, ce serait afficher l'adresse de son appli sur la place.
  const empreinte = empreinteEspace(NOM_DU_PC);
  assert.match(String(empreinte), /^[0-9a-f]{6}$/, `l'empreinte n'est pas courte et lisible : ${empreinte}`);
  assert.equal(empreinteEspace(NOM_DU_PC), empreinte, "le même espace ne garde pas la même empreinte");
  assert.notEqual(empreinteEspace(NOM_DU_TELEPHONE), empreinte, "deux espaces se confondent");
  const corps = corpsDuRapport({ diagnostic: "Serveur : répond", quand: "2026-11-08T14:00:00.000Z", espace: empreinte });
  assert.ok(!corps.includes(NOM_DU_PC) && !corps.includes("g4wpq6h95q"), "le nom de l'espace est publié");
  assert.match(corps, new RegExp(`Écrite par l'espace :\\*\\* ${empreinte}`), "la fiche ne dit pas quel espace l'a écrite");
});

cas("deux espaces dans la même heure : la fiche le dit en tête, et nomme le dernier", () => {
  const pc = empreinteEspace(NOM_DU_PC)!;
  const tel = empreinteEspace(NOM_DU_TELEPHONE)!;
  const premiere = corpsDuRapport({
    diagnostic: "Serveur : répond",
    quand: "2026-11-08T13:30:00.000Z",
    espace: pc,
    ecrivains: ecrivainsRecents("", { espace: pc, quand: "2026-11-08T13:30:00.000Z" }),
  });
  assert.ok(!/Deux espaces/.test(premiere), "un espace seul fait croire à deux");
  const ecrivains = ecrivainsRecents(premiere, { espace: tel, quand: "2026-11-08T14:00:00.000Z" });
  assert.deepEqual(ecrivains.map((e) => e.espace), [tel, pc], "les deux espaces de l'heure ne sont pas retenus, le dernier d'abord");
  const seconde = corpsDuRapport({ diagnostic: "Serveur : répond", quand: "2026-11-08T14:00:00.000Z", espace: tel, ecrivains });
  const tete = seconde.slice(0, seconde.indexOf("## Ce que l'espace dit"));
  assert.match(tete, /Deux espaces/, "rien ne prévient que deux espaces écrivent la même fiche");
  assert.match(tete, new RegExp(`dernier :\\*\\* ${tel}`), "la fiche ne dit pas lequel elle décrit");
});

cas("un autre espace d'il y a plus d'une heure ne compte plus, et un commentaire abîmé ne fait rien croire", () => {
  const pc = empreinteEspace(NOM_DU_PC)!;
  const tel = empreinteEspace(NOM_DU_TELEPHONE)!;
  const vieille = corpsDuRapport({
    diagnostic: "",
    quand: "2026-11-08T12:00:00.000Z",
    espace: pc,
    ecrivains: ecrivainsRecents("", { espace: pc, quand: "2026-11-08T12:00:00.000Z" }),
  });
  assert.deepEqual(ecrivainsRecents(vieille, { espace: tel, quand: "2026-11-08T13:30:00.000Z" }).map((e) => e.espace), [tel]);
  const abime = "<!-- ecrivains: [{\"espace\":\"<script>\",\"quand\":\"hier\"}, 42] -->";
  assert.deepEqual(ecrivainsRecents(abime, { espace: tel, quand: "2026-11-08T13:30:00.000Z" }).map((e) => e.espace), [tel]);
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} Rapport de l'espace — ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
