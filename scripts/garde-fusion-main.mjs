#!/usr/bin/env node
/**
 * ON NE POUSSE PAS SUR `main` UN LOT QUI N'A PAS ÉTÉ ÉPROUVÉ.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * **Sa demande du 13 septembre 2026, au soir :** *« je veux notamment qu'une
 * session ne puisse pas considérer/fusionner une modification importante comme
 * terminée si les contrôles obligatoires correspondant à son niveau de risque
 * ont échoué »*.
 *
 * C'est une règle qui ne doit pas dépendre de l'obéissance du modèle : une
 * consigne en prose se lit au début d'une conversation et s'oublie au bout de
 * trois heures — or c'est au bout de trois heures qu'on livre (`CLAUDE.md`
 * §1 bis).
 *
 * **Ce qu'il fait, et rien de plus.** Devant une poussée vers `main` :
 *
 *   1. il calcule le niveau EXIGÉ par le lot, sur les chemins qui diffèrent de
 *      `main` — MAX(plancher, rayon, gravité), `_niveau-de-risque.mjs` ;
 *   2. il lit le témoin laissé par la dernière vérification ;
 *   3. il refuse si ce témoin manque, s'il est d'un niveau trop bas, ou s'il
 *      décrit un arbre qui n'est plus celui-ci ;
 *   4. **un témoin ROUGE n'ouvre la porte que si AUCUN de ses rouges n'est une
 *      régression nouvelle** — sa règle du 17 septembre 2026. La question est
 *      une seule : *ce lot introduit-il une nouvelle régression ?* Chaque suite
 *      rouge est rejouée sur une copie propre du commit de `main` d'où le lot
 *      part — celle-là seule, jamais la batterie entière
 *      (`verifier-rouge-prealable.ts`, `_rouge-prealable.mjs`). Déjà rouge
 *      là-bas : elle ne vient pas de ce lot, elle ne le bloque pas. Verte
 *      là-bas : c'est la régression, et la porte reste fermée.
 *
 *      **Ce qui a été retiré avec, et qui bloquait tout le monde :** l'état
 *      global de `main`, mesuré par une batterie entière sur un arbre propre.
 *      Tant qu'il manquait, le moindre rouge d'une autre session fermait la
 *      porte, et le seul remède coûtait trente à cinquante minutes — à
 *      repayer à chaque `main` qui avance. Une session n'attend plus qu'une
 *      autre répare son lot pour fusionner un changement sans rapport.
 *   5. **un lot de niveau 2 ou 3 part avec son document de retour** — sa
 *      demande du 17 décembre 2026, « aucun oubli ». Le diff porte un
 *      `docs/lot-<nom>.md` dont les cinq sections ont leur forme
 *      (`_document-de-retour.mjs`) ; sinon le refus montre le gabarit. Seul
 *      le document du lot se lit, jamais les anciens.
 *
 * **Ce qu'il ne fait PAS**, et c'est délibéré : il ne dit rien des poussées sur
 * une branche de session — on y pousse pour mettre à l'abri, et gêner ce
 * geste-là ferait perdre du travail. Il ne dit rien non plus d'un lot qui ne
 * touche que des documents. Un garde-fou qui parle à tort s'apprend à être
 * ignoré, et l'on perd alors la protection sans s'en apercevoir.
 * ═══════════════════════════════════════════════════════════════════════════
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  FICHIER_VERDICT,
  cheminsDuLot,
  cheminsOuLeLotABouge,
  commandeDuNiveau,
  dossierDeLaCommande,
  evaluerLeLot,
  poussseVersMain,
  verdictSuffit,
} from "./_niveau-de-risque.mjs";
import { empreinteDesSources, fichiersRemues } from "./_empreinte-des-sources.mjs";
import { suitesDesRoutes } from "./_suites-ciblees.mjs";
import { baseDuLot, cheminDuTemoin } from "./_temoin-de-main.mjs";
import { messageDuRetour, retourDuLot } from "./_document-de-retour.mjs";
// `_tirets.mjs` ne s'importe pas ici : il charge TypeScript, et un garde-fou
// qui plante en se chargeant rend 1, que Claude Code lit « laisse passer »
// (17 décembre 2026). Il se charge au moment de juger une poussée, plus bas.

// **Le dossier se décide par la commande, pas par la session** (sa règle du
// 17 septembre 2026, `dossierDeLaCommande`) : `git -C <dossier> push …` fait
// mesurer CE dossier-là — son diff, son verdict, son niveau. Posé quand la
// commande est lue, plus bas.
let RACINE = process.env.CLAUDE_PROJECT_DIR || process.cwd();

function git(...args) {
  try {
    return execFileSync("git", ["-C", RACINE, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

/**
 * CE QUE LA COMPARAISON CIBLÉE A DIT — suite par suite, pour CETTE base.
 *
 * Elle est écrite par `verifier-rouge-prealable.ts`, dans le `.git` commun :
 * elle décrit une machine, pas le dépôt. Absente, elle ne tolère rien.
 */
function lireLesReponses() {
  const temoin = cheminDuTemoin(RACINE);
  if (!temoin) return null;
  const chemin = path.join(path.dirname(temoin), "atlas-rouges-prealables.json");
  if (!existsSync(chemin)) return null;
  try {
    const brut = JSON.parse(readFileSync(chemin, "utf8"));
    if (typeof brut.base !== "string" || typeof brut.suites !== "object") return null;
    return { base: brut.base, suites: brut.suites };
  } catch {
    return null;
  }
}

function lireVerdict() {
  const chemin = path.join(RACINE, FICHIER_VERDICT);
  if (!existsSync(chemin)) return null;
  try {
    return JSON.parse(readFileSync(chemin, "utf8"));
  } catch {
    // Un témoin illisible vaut un témoin absent : on ne parie pas dessus.
    return null;
  }
}

/**
 * CE QUI A BOUGÉ DANS L'ARBRE DEPUIS LE VERDICT — par le CONTENU, jamais par la date.
 *
 * **C'est la correction du 17 septembre 2026** (`_niveau-de-risque.mjs`,
 * `verdictSuffit`). Ce qui vivait ici relevait la date d'écriture la plus
 * récente : une fusion réécrit ce qu'elle apporte, donc toute avancée de `main`
 * périmait le verdict d'un lot vert et réclamait cinquante minutes de batterie.
 *
 * Le relevé est celui de la batterie, et il n'y en a qu'un — 1 406 fichiers en
 * 65 ms, mesuré : un hook peut se le permettre, et deux façons de dire « ce
 * fichier a changé » finiraient par se contredire (`CLAUDE.md` §3).
 *
 * **Un verdict sans empreinte ne se compare pas** : on rend `null`, et
 * `verdictSuffit` remesure. Ne pas savoir n'est jamais « rien n'a bougé ».
 */
function cequiABouge(verdict) {
  if (!Array.isArray(verdict?.empreinte)) return null;
  try {
    return fichiersRemues(new Map(verdict.empreinte), empreinteDesSources(RACINE));
  } catch {
    return null;
  }
}

// Il n'exporte rien et personne ne l'importe : la décision des tirets, qui
// obligeait à une porte « appelé directement », vit dans `_tirets.mjs` depuis
// le 17 décembre 2026.
let entree = "";
process.stdin.on("data", (bloc) => (entree += bloc));
process.stdin.on("end", async () => {
  let commande = "";
  try {
    commande = JSON.parse(entree)?.tool_input?.command ?? "";
  } catch {
    process.exit(0); // Rien de lisible : on ne gêne personne.
  }

  const dossierDeLaSessionAvant = RACINE;
  RACINE = dossierDeLaCommande(commande, RACINE);
  const branche = git("rev-parse", "--abbrev-ref", "HEAD");
  if (!poussseVersMain(commande, branche)) process.exit(0);

  // **UN GARDE-FOU QUI NE PEUT PAS JUGER FERME LA PORTE — 17 décembre 2026.**
  // Claude Code laisse passer le geste sur tout code autre que 2 : une
  // exception levée ici, une dépendance absente, et la poussée partait sans
  // contrôle. C'est arrivé dans un conteneur du nuage qui n'avait pas encore
  // fait `npm ci`. Le délégué qui plante ferme déjà la porte (plus bas) ;
  // le garde-fou lui-même, désormais aussi.
  try {
    await juger(commande, dossierDeLaSessionAvant);
  } catch (e) {
    console.error(
      [
        "❌ Poussée sur « main » refusée : le garde-fou n'a pas pu rendre de verdict.",
        "",
        `   ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`,
        "",
        "   La cause la plus fréquente : ce dossier n'a pas ses dépendances.",
        "   Depuis ce dossier :  npm ci",
        "",
        "   Ne pas savoir ce qu'on pousse n'est jamais une raison d'ouvrir.",
      ].join("\n")
    );
    process.exit(2);
  }
});

/** Le jugement d'une poussée vers « main », une fois la commande reconnue. */
async function juger(commande, dossierDeLaSession) {

  // ─── LE GARDE-FOU DU DOSSIER VISÉ, PAS CELUI DE LA SESSION — 21 sept. 2026 ──
  //
  // `.claude/settings.json` lance CE fichier depuis le dossier où la session a
  // été ouverte. Or la commande vise un autre dossier — celui du lot —, et
  // c'est lui que le garde-fou mesure. Quand la session vit dans un dossier en
  // retard, c'est un garde-fou d'hier qui juge un verdict d'aujourd'hui : il a
  // refusé un lot vert, sans régression nouvelle, parce qu'il ne savait pas
  // encore lire l'empreinte que le lot écrit. Le garde-fou qui mesure un
  // dossier doit donc être le sien. On délègue, une fois, et l'on rend son
  // verdict tel quel ; là-bas, session et dossier coïncident, donc pas de
  // seconde délégation.
  const gardeDuDossierVise = path.join(RACINE, "scripts", "garde-fusion-main.mjs");
  const ceFichier = fileURLToPath(import.meta.url);
  if (
    path.resolve(RACINE) !== path.resolve(dossierDeLaSession) &&
    existsSync(gardeDuDossierVise) &&
    path.resolve(gardeDuDossierVise) !== path.resolve(ceFichier)
  ) {
    const delegue = spawnSync(process.execPath, [gardeDuDossierVise], {
      input: entree,
      encoding: "utf8",
      env: { ...process.env, CLAUDE_PROJECT_DIR: RACINE },
    });
    if (delegue.stdout) process.stdout.write(delegue.stdout);
    if (delegue.stderr) process.stderr.write(delegue.stderr);
    /* **UN DÉLÉGUÉ QUI PLANTE FERME LA PORTE — 23 septembre 2026.**
       `?? 2` ne couvrait que le cas où le processus n'a pas de code du tout.
       Or un garde-fou qui tombe rend **1**, et 1 se lit « rien à signaler » :
       la poussée passait. C'est arrivé le jour même, et pour une raison
       ordinaire — le dossier de session n'avait pas ses `node_modules`, donc
       l'import de `typescript` par la lecture des tirets échouait. Un dossier
       fraîchement préparé ouvrait ainsi `main` en grand.
       Seuls deux codes veulent dire quelque chose : 0 (rien à signaler) et
       2 (refus). Tout le reste, c'est « on ne sait pas » — et ne pas savoir
       n'est jamais vert (`CLAUDE.md` §5). */
    const rendu = delegue.status;
    if (rendu !== 0 && rendu !== 2) {
      console.error(
        [
          "❌ Poussée sur « main » refusée : le garde-fou du dossier visé n'a pas pu rendre de verdict.",
          "",
          `   ${gardeDuDossierVise}`,
          `   (code ${rendu === null || rendu === undefined ? "aucun" : rendu})`,
          "",
          "   La cause la plus fréquente : ce dossier n'a pas ses dépendances.",
          "   Depuis ce dossier :  npm ci",
          "",
          "   Ne pas savoir ce qu'on pousse n'est jamais une raison d'ouvrir.",
        ].join("\n")
      );
      process.exit(2);
    }
    process.exit(rendu);
  }

  // **UN DOSSIER QU'ON NE SAIT PAS LIRE FERME LA PORTE — 18 septembre 2026.**
  // Un lot de niveau 3 est passé parce que le dossier visé n'existait pas
  // (`/c/Users/…` lu comme `C:\c\Users\…`) : sans dépôt, rien à mesurer, et
  // « rien » se lisait « niveau 1 ». Ne pas savoir ce qu'on pousse n'est
  // jamais une raison d'ouvrir (`CLAUDE.md` §5 : un contrôle qui mesure zéro
  // ne mesure rien).
  if (git("rev-parse", "--show-toplevel") === null) {
    console.error(
      [
        `❌ Poussée vers « main » refusée : le dossier visé n'est pas un dépôt lisible.`,
        `   ${RACINE}`,
        "",
        "Le garde-fou mesure le dossier que la commande désigne (`git -C <dossier>`),",
        "et il ne peut rien mesurer là. Sous Windows, écrire le chemin en natif :",
        '    git -C "C:/Users/…/le-dossier" push origin HEAD:main',
      ].join("\n")
    );
    process.exit(2);
  }

  const fichiersDuLot = cheminsDuLot(RACINE);

  // Aucun tiret ne passe vers « main », quel que soit le niveau du lot.
  const { tiretsDuLot, CE_QUI_REMPLACE } = await import("./_tirets.mjs");
  const tirets = tiretsDuLot(RACINE, fichiersDuLot);
  if (tirets.length > 0) {
    console.error(
      [
        `❌ Poussée sur « main » refusée : ${tirets.length} tiret(s) au milieu d'une phrase.`,
        "",
        ...tirets.slice(0, 12).map((t) => `   ${t}`),
        tirets.length > 12 ? `   … et ${tirets.length - 12} autre(s)` : "",
        "",
        "Sa règle du 22 septembre 2026 : des phrases normales, pas de tiret en",
        "plein milieu. Ce qui se met à la place, selon ce que la phrase fait :",
        CE_QUI_REMPLACE,
        "",
        "Pour les voir tous : npx tsx scripts/test-aucun-tiret.ts",
      ]
        .filter(Boolean)
        .join("\n")
    );
    process.exit(2);
  }

  const lot = evaluerLeLot(fichiersDuLot, { racine: RACINE });
  if (lot.niveau === 1) process.exit(0); // documents seuls : rien d'autre à éprouver.

  // **LE DOCUMENT DE RETOUR DU LOT — 17 décembre 2026.** Sa demande : *« être
  // sûr que lorsque je demande une correction puis une vérification, il n'y
  // ait aucun oubli »*. La poussée sur « main » est le moment de la livraison :
  // c'est là, et pas à la fin d'un tour, qu'un lot de code doit porter son
  // document, ses listes tirées du code et sa revue indépendante
  // (`_document-de-retour.mjs`). Il se lit dans l'arbre, comme le reste du
  // lot. Ses manques se disent avec les autres refus : savoir tout ce qui
  // manque vaut mieux que l'apprendre poussée après poussée.
  const retour = retourDuLot(fichiersDuLot, (chemin) => {
    const entier = path.join(RACINE, chemin);
    return existsSync(entier) ? readFileSync(entier, "utf8") : null;
  });
  const sansRetour = retour.complet ? [] : ["", ...messageDuRetour(retour)];

  const base = baseDuLot(RACINE);
  const verdict = lireVerdict();
  // **`main` a-t-il vraiment avancé depuis la mesure ?** Sans cette question,
  // un fichier remué qui n'appartient pas au lot — un fichier ignoré de git,
  // par exemple — serait mis sur le dos de la fusion, et l'on renverrait vers
  // un complément qui refuserait à son tour. Un refus qui renvoie à un refus
  // est la boucle qu'on vient de retirer.
  const mainABouge = Boolean(
    verdict?.commit && base && git("merge-base", "origin/main", verdict.commit) !== base
  );
  const remues = cequiABouge(verdict);
  const { suffit, raison, toleres, remede } = verdictSuffit(verdict, {
    niveau: lot.niveau,
    // `null` — un verdict d'avant l'empreinte — vaut « on ne sait pas » : le
    // lot passe alors pour inconnu, et l'on remesure. Jamais l'inverse.
    remues: remues ?? ["l'empreinte de la vérification manque"],
    // Un fichier que le lot a touché ET que `main` a changé n'a bougé par le
    // lot que si SA part a bougé (16 décembre 2026, `cheminsOuLeLotABouge`).
    fichiersDuLot: remues ? cheminsOuLeLotABouge(RACINE, verdict?.commit, fichiersDuLot) : null,
    mainABouge,
    reponses: lireLesReponses(),
    base,
  });
  if (suffit && !retour.complet) {
    console.error(["Poussée sur « main » refusée : le document de retour du lot manque ou n'est pas complet.", ...sansRetour].join("\n"));
    process.exit(2);
  }
  if (suffit) {
    // Ce qu'on tolère se DIT : un rouge qui passe en silence redeviendrait
    // invisible, et c'est exactement la faute qu'on reproche à une liste.
    // Et il se dit À LA SESSION : un texte brut rendu avec le code 0 avant un
    // outil ne va qu'au journal de débogage (code.claude.com/docs/en/hooks).
    // Ce `console.log` était muet depuis qu'il existe, comme l'était le rappel
    // du dossier ChatGPT ; la revue des oublis du 17 décembre 2026 l'a vu.
    // Aucune `permissionDecision` : informer ne contourne pas les permissions.
    if (toleres.length > 0) {
      process.stdout.write(
        JSON.stringify({
          hookSpecificOutput: {
            hookEventName: "PreToolUse",
            additionalContext:
              `Fusion ouverte avec ${toleres.length} rouge(s) déjà rouge(s) sur la base main ` +
              `${String(base).slice(0, 8)}, aucune régression nouvelle : ${toleres.join(", ")}`,
          },
        })
      );
    }
    process.exit(0);
  }

  // **LA LIGNE QU'IL DEMANDE AVANT CHAQUE FUSION — 14 septembre 2026.** Elle
  // est ÉCRITE ICI, à partir du diff, et non recopiée par la session : une
  // annonce rédigée à la main redeviendrait un niveau déclaré.
  const annonce = [
    `Risque : ${lot.risque}`,
    `Niveau requis : ${lot.niveau}`,
    `Raison : ${lot.raison}`,
  ];
  // ─── `main` A AVANCÉ SOUS UN LOT DÉJÀ VERT : CE N'EST PAS UNE BATTERIE ────
  //
  // **Sa colère du 17 septembre 2026 :** *« les sessions rejouent des batteries
  // en boucle juste parce qu'une a touché un fichier »*. Le lot n'a pas bougé
  // d'une ligne ; ce qui a bougé est arrivé de `main`, et chacun de ces commits
  // est passé par son propre garde-fou. Ce qui n'a jamais été mesuré, c'est la
  // RENCONTRE des deux — elle se joue en une minute, et le plus souvent elle
  // est vide. Annoncer la batterie ici, c'était cinquante minutes pour rien, à
  // repayer à chaque fois qu'une session voisine fusionne.
  if (remede === "complement") {
    console.error(
      [
        `Poussée sur « main » refusée : ${raison}.`,
        "",
        ...annonce,
        "",
        "Le lot garde son verdict : il n'y a PAS de batterie à rejouer.",
        "Ce qui n'a jamais été mesuré, c'est la rencontre entre ce lot et ce que",
        "« main » a apporté. Elle se joue en une minute, et se repose toute seule :",
        "",
        "    npx tsx scripts/verifier-ce-qui-a-bouge.ts",
        "",
        "Sans rencontre, il repose le verdict tel quel et la fusion s'ouvre.",
        "Avec rencontre, il rejoue CES fichiers-là, et rien d'autre.",
        ...sansRetour,
      ].join("\n")
    );
    process.exit(2);
  }
  if (lot.niveau === 2) {
    const suites = suitesDesRoutes(RACINE, lot.routes);
    annonce.push(
      `Contrôles exigés : ${commandeDuNiveau(2)}` +
        (suites.length ? `, dont les suites ${suites.join(", ")}` : "") +
        (lot.routes.length ? ` et les écrans ${lot.routes.join(", ")}` : "")
    );
  } else {
    annonce.push(`Contrôles exigés : ${commandeDuNiveau(lot.niveau)} (la batterie entière)`);
  }

  const décisifs = lot.motifs.filter((m) => m.niveau === lot.niveau).slice(0, 3);
  console.error(
    [
      `Poussée sur « main » refusée : ${raison}.`,
      "",
      ...annonce,
      "",
      "Ce qui a décidé du niveau :",
      ...décisifs.map((m) => `    • ${m.chemin} — ${m.pourquoi}`),
      "",
      `Ce qu'il faut jouer, et qui doit être VERT :`,
      "",
      `    ${commandeDuNiveau(lot.niveau)}`,
      "",
      // **Un rouge qui vient d'ailleurs ne se corrige pas en rejouant tout.**
      // Sa règle du 17 septembre : on rejoue les SEULS rouges sur la base de
      // `main`, et un rouge déjà là n'est pas de ce lot.
      // **UN ROUGE NE COÛTE PLUS LA MESURE ENTIÈRE — 17 septembre 2026, 23 h.**
      // Sa colère : *« ça recommence et c'est ça à chaque fois ! »*, devant une
      // session qui repartait pour cinquante minutes après avoir corrigé une
      // ligne de documentation. Une étape hors suites — Types, Lint, Mémoire du
      // dépôt — n'avait aucun moyen de redevenir verte autrement.
      ...(/ROUGE/.test(raison)
        ? [
            "Un rouge se rejoue SEUL, avec ce que la correction peut casser :",
            "",
            "    npx tsx scripts/verifier-ce-qui-a-bouge.ts",
            "",
            "Et si ce rouge vient d'ailleurs — d'une autre session, d'un autre lot —,",
            "il se compare sans rejouer la batterie de main :",
            "",
            "    npx tsx scripts/verifier-rouge-prealable.ts",
            "",
          ]
        : []),
      "Le niveau se CALCULE sur le diff — plancher, rayon d'impact, gravité —,",
      "jamais sur ce qu'on en pense (.claude/rules/testing.md). Pousser sur la",
      "branche de session reste libre : c'est la fusion vers « main » qui attend.",
      ...sansRetour,
    ].join("\n")
  );
  process.exit(2);
}
