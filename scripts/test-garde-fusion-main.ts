import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  FICHIER_VERDICT,
  cheminsDuDiff,
  cheminsDuStatut,
  commandeDuNiveau,
  dossierDeLaCommande,
  evaluerLeLot,
  memePartDuLot,
  poussseVersMain,
  rougesToleres,
  verdictSuffit,
} from "./_niveau-de-risque.mjs";
import { empreinteDesSources, fichiersRemues } from "./_empreinte-des-sources.mjs";
import { SUR_MAIN } from "./_rouge-prealable.mjs";
import { baseDuLot, cheminDuTemoin } from "./_temoin-de-main.mjs";
import { construireLeGraphe, routeDeLEcran } from "./_rayon-impact.mjs";
import { suitesDeLaRoute, suitesDesRoutes } from "./_suites-ciblees.mjs";

/**
 * **LE GARDE-FOU QUI NE DÉPEND PAS DE LA MÉMOIRE DE LA SESSION.**
 *
 * Sa demande du 13 septembre 2026 : une session ne doit pas pouvoir fusionner
 * un lot dont les contrôles de son niveau de risque ont échoué. Une consigne en
 * prose s'oublie au bout de trois heures — or c'est à ce moment-là qu'on livre.
 *
 * Cette suite montre au garde-fou **autant de gestes à laisser passer qu'à
 * refuser** : un garde-fou qui parle à tort s'apprend à être ignoré, et l'on
 * perd alors la protection sans s'en apercevoir (`CLAUDE.md` §1 bis).
 */

import { tiretsDuLot } from "./_tirets.mjs";
import { GABARIT, LIGNE_NON_VERIFIE, SECTIONS, documentsDuLot, manquesDuDocument, retourDuLot } from "./_document-de-retour.mjs";

const RACINE = path.join(__dirname, "..");
const HOOK = path.join(__dirname, "garde-fusion-main.mjs");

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

/**
 * Joue le hook avec une commande, et rend ce qu'il a décidé.
 *
 * `dossier` est celui où la session est ouverte : par défaut ce dépôt-ci.
 */
function jouer(commande: string, dossier = RACINE): { refuse: boolean; message: string } {
  try {
    // Ce qu'il DIT en laissant passer compte aussi : un rouge toléré s'annonce.
    const sortie = execFileSync("node", [HOOK], {
      input: JSON.stringify({ tool_name: "Bash", tool_input: { command: commande } }),
      encoding: "utf8",
      env: { ...process.env, CLAUDE_PROJECT_DIR: dossier },
      stdio: ["pipe", "pipe", "pipe"],
    });
    return { refuse: false, message: sortie };
  } catch (e) {
    const erreur = e as { status?: number; stderr?: string };
    return { refuse: erreur.status === 2, message: erreur.stderr ?? "" };
  }
}

/**
 * Un document de retour qui a tout ce que la poussée exige (17 décembre 2026,
 * `_document-de-retour.mjs`). Les cas qui ne parlent pas de lui en posent un
 * dans leur lot : sans lui, ils seraient refusés pour une raison qui n'est pas
 * la leur, et ne prouveraient plus ce qu'ils prouvaient.
 */
const DOCUMENT_COMPLET = [
  "# Un lot d'essai",
  "",
  "## La demande",
  "",
  "> Corrige le bouton qui ne répond pas sur l'écran du planning.",
  "",
  "## Les inventaires",
  "",
  "| Liste | Commande qui l'a tirée du code | Nombre |",
  "|---|---|---|",
  "| fichiers du lot | `git diff --name-only origin/main...HEAD` | 2 |",
  "",
  "## Ce que chaque modification peut casser ailleurs",
  "",
  "| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |",
  "|---|---|---|---|",
  "| le bouton | `grep -rn onClick src/app/planning` : 0 | `npm run niveau` : 1 écran | `npx tsx scripts/test-planning.ts`, vert |",
  "",
  "## La revue indépendante",
  "",
  "| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait |",
  "|---|---|---|",
  "| le même défaut dans les autres écrans : `grep -rn onClick src/app` | un second bouton muet | vrai, lu dans `src/app/devis/bouton.tsx:12` : corrigé |",
  "| ce que la demande voulait et que le diff ne fait pas : `git diff origin/main...HEAD` | rien | |",
  "| ce qu'elle n'a pas pu vérifier | la suite du planning, qu'elle n'a pas le droit de jouer | joué : `npx tsx scripts/test-planning.ts`, vert |",
  "",
  "## La mesure",
  "",
  "- trouvé par la revue : 1",
  "- trouvé par le patron après livraison : 0",
  "",
].join("\n");

/** Le même, réduit à sa demande : ce qu'une session pressée écrirait. */
const DOCUMENT_INCOMPLET = ["# Un lot d'essai", "", "## La demande", "", "> Corrige le bouton du planning.", ""].join("\n");

console.log("=== AUCUN TIRET NE PASSE VERS « main », MÊME EN NIVEAU 1 ===\n");

/**
 * **Sa question du 23 septembre 2026 :** *« mais si dans la maquette il met
 * des tirets n'importe où, quand il va pousser sur main il va pousser avec
 * les tirets ? »* Une maquette est INERTE, donc niveau 1, donc rien n'est
 * joué : la batterie ne voyait jamais ce lot-là.
 */
{
  const dossier = mkdtempSync(path.join(tmpdir(), "atlas-tirets-"));
  mkdirSync(path.join(dossier, "appli"), { recursive: true });
  const page = "appli/une-planche.html";

  cas("une maquette avec un tiret est refusée, même seule dans le lot", () => {
    writeFileSync(path.join(dossier, page), "<p>La fiche de sécurité — celle du décret</p>\n");
    const trouves = tiretsDuLot(dossier, [page]);
    assert.equal(trouves.length, 1, "le tiret de la maquette n'a pas été vu");
    assert.match(trouves[0]!, /une-planche\.html:1/);
  });

  cas("la même page, la phrase écrite en entier, passe", () => {
    writeFileSync(path.join(dossier, page), "<p>La fiche de sécurité, celle du décret</p>\n");
    assert.deepEqual(tiretsDuLot(dossier, [page]), []);
  });

  cas("un fichier du lot qui a été SUPPRIMÉ n'affiche plus rien", () => {
    assert.deepEqual(tiretsDuLot(dossier, ["appli/page-effacee.html"]), []);
  });

  cas("ce qui ne s'affiche pas n'est pas lu : un script, la mémoire", () => {
    mkdirSync(path.join(dossier, "scripts"), { recursive: true });
    writeFileSync(path.join(dossier, "scripts/x.ts"), 'const t = "un titre — une suite";\n');
    writeFileSync(path.join(dossier, "CHANGELOG.md"), "Sa phrase — citée telle quelle.\n");
    assert.deepEqual(tiretsDuLot(dossier, ["scripts/x.ts", "CHANGELOG.md"]), []);
  });

  rmSync(dossier, { recursive: true, force: true });
}

console.log("\n=== MAX(plancher, rayon, gravité) — sur un graphe FABRIQUÉ ===");

/**
 * Un graphe d'essai, pour que ces cas-là ne dépendent pas de l'arbre du jour.
 *
 * Une suite qui interroge le vrai dépôt rougirait le jour où un écran gagne un
 * import — sur du code juste, et pour une raison qui n'a rien à voir avec elle
 * (`CLAUDE.md` §5 bis). Ce qui se fixe ici, c'est la RÈGLE ; les cas réels sont
 * éprouvés plus bas, sur le vrai graphe.
 */
function grapheFabrique(rayons: Record<string, string[]>, charges: Record<string, string[]> = {}) {
  return {
    connait: (f: string) => f in rayons,
    connaît: (f: string) => f in rayons,
    estPointDentrée: (f: string) => (rayons[f] ?? []).includes(f),
    pointsAtteints: (f: string) => rayons[f] ?? [],
    rayon: (f: string) => (rayons[f] ?? []).length,
    chargeurs: (f: string) => charges[f] ?? [],
  };
}

/** Un écran local, couvert par une suite : le cas du lot client. */
const LOCAL = "src/app/clients/[id]/page.tsx";
/** Onze points d'entrée : un de plus que le seuil. */
const PARTAGE = "src/lib/quelque-chose-de-partage.ts";

const graphe = grapheFabrique({
  [LOCAL]: [LOCAL],
  [PARTAGE]: Array.from({ length: 11 }, (_, i) => `src/app/ecran-${i}/page.tsx`),
  "src/app/chantiers/[id]/facture/actions.ts": ["src/app/chantiers/[id]/facture/page.tsx"],
  "src/server/db/with-entreprise.ts": ["src/app/planning/page.tsx"],
  "src/auth.ts": ["src/app/planning/page.tsx"],
});
const evaluer = (chemins: string[]) => evaluerLeLot(chemins, { racine: RACINE, graphe });

cas("changement LOCAL client → niveau 2", () => {
  const lot = evaluer([LOCAL, "scripts/test-modifier-client-e2e.ts", "CHANGELOG.md"]);
  assert.equal(lot.niveau, 2, `attendu 2, obtenu ${lot.niveau} — ${lot.raison}`);
  assert.equal(lot.risque, "moyen");
  assert.equal(lot.rayonMaximal, 1);
  assert.deepEqual(lot.routes, ["/clients"], "l'écran atteint doit être nommé, pour savoir quoi jouer");
});

cas("fichier partagé à FORT RAYON → niveau 3", () => {
  const lot = evaluer([PARTAGE]);
  assert.equal(lot.niveau, 3, "un fichier qui atteint onze écrans est passé en niveau 2");
  assert.match(lot.raison, /rayon de 11/);
});

cas("le seuil est franchi À 10, pas à 11", () => {
  const dix = grapheFabrique({ [PARTAGE]: Array.from({ length: 10 }, (_, i) => `src/app/e${i}/page.tsx`) });
  const neuf = grapheFabrique({ [PARTAGE]: Array.from({ length: 9 }, (_, i) => `src/app/e${i}/page.tsx`) });
  assert.equal(evaluerLeLot([PARTAGE], { racine: RACINE, graphe: dix }).niveau, 3);
  // Neuf écrans : le rayon dit 2 — mais aucune suite ne les ouvre, donc 3.
  // C'est la règle « rien ne pourrait le regarder », éprouvée juste en dessous.
  assert.equal(evaluerLeLot([PARTAGE], { racine: RACINE, graphe: neuf }).rayonMaximal, 9);
});

cas("une MIGRATION → niveau 3, même seule", () => {
  const lot = evaluer(["drizzle/0092_une_colonne.sql"]);
  assert.equal(lot.niveau, 3);
  assert.match(lot.raison, /données/, "la raison doit dire pourquoi une migration échappe au graphe");
});

cas("AUTH, sessions, RLS, isolation → niveau 3", () => {
  for (const chemin of [
    "src/auth.ts",
    "src/auth.config.ts",
    "src/middleware.ts",
    "src/server/db/with-entreprise.ts",
    "src/server/session-ctx.ts",
    "src/server/repositories/context.ts",
    "src/lib/acces-roles.ts",
  ]) {
    assert.equal(evaluer([chemin]).niveau, 3, `${chemin} n'a pas été vu comme dangereux`);
  }
});

cas("le crochet du navigateur → niveau 3, alors que personne ne l'importe", () => {
  // `src/instrumentation-client.ts` s'exécute avant chaque écran (7 décembre
  // 2026, la page inerte au retour). Le graphe d'imports le voit comme un point
  // d'entrée isolé, donc de rayon 1 : sans le plancher, il valait 2.
  const lot = evaluer(["src/instrumentation-client.ts"]);
  assert.equal(lot.niveau, 3, "le crochet de chaque écran est passé en dessous de 3");
  assert.match(lot.raison, /chaque écran/);
});

cas("FACTURATION, TVA, règlements → niveau 3 même à rayon 1", () => {
  const lot = evaluer(["src/app/chantiers/[id]/facture/actions.ts"]);
  assert.equal(lot.rayonMaximal, 1, "ce fichier n'atteint qu'un écran…");
  assert.equal(lot.niveau, 3, "…et il doit quand même valoir la batterie entière");
  assert.match(lot.raison, /argent|factur/i);
  for (const chemin of [
    "src/lib/tva.ts",
    "src/server/repositories/reglements.ts",
    "src/lib/montant-du-devis.ts",
    "src/app/chantiers/[id]/prix/actions.ts",
  ]) {
    assert.equal(evaluer([chemin]).niveau, 3, `${chemin} touche à l'argent et est passé en dessous de 3`);
  }
});

cas("impact INDÉTERMINABLE → niveau 3", () => {
  // Une route d'API : ses appelants passent par « fetch », qu'aucun import ne relie.
  assert.equal(evaluer(["src/app/api/adresses/route.ts"]).niveau, 3);
  // Un fichier que le graphe ne sait pas lire.
  assert.equal(evaluer(["src/app/un-style.css"]).niveau, 3);
  // Un fichier que l'arbre ne porte plus : effacé ou renommé.
  const lot = evaluer(["src/lib/disparu.ts"]);
  assert.equal(lot.niveau, 3);
  assert.match(lot.raison, /absent de l'arbre/);
});

cas("un écran qu'AUCUNE suite n'ouvre → niveau 3", () => {
  // Le niveau 2 ne tient que parce qu'une suite navigateur regarde l'écran
  // atteint. Sans elle, il n'y a rien à jouer qui le regarde.
  const orphelin = "src/app/design/a/page.tsx";
  const lot = evaluerLeLot([orphelin], {
    racine: RACINE,
    graphe: grapheFabrique({ [orphelin]: [orphelin] }),
  });
  assert.equal(lot.niveau, 3);
  assert.match(lot.raison, /aucune suite navigateur/);
});

cas("l'outillage → niveau 2", () => {
  assert.equal(evaluer(["scripts/test-x.ts"]).niveau, 2);
  assert.equal(evaluer([".claude/rules/testing.md"]).niveau, 2);
  assert.equal(evaluer([".devcontainer/demarrer.sh"]).niveau, 2);
});

cas("ce qui ne s'exécute pas → niveau 1", () => {
  const lot = evaluer(["docs/rapport.md", "appli/essais.html", "CHANGELOG.md"]);
  assert.equal(lot.niveau, 1);
  assert.equal(lot.risque, "faible");
});

cas("une MAQUETTE au nom d'argent reste niveau 1 — 21 septembre 2026", () => {
  // **Le faux positif, et il a bloqué une planche.** Le nom portait « facture »
  // et « devis » ; la gravité les a lus sur un fichier que le produit n'importe
  // pas, ne sert pas et n'exécute jamais. Cinquante minutes de batterie dont
  // pas une étape ne regarde ce fichier-là.
  for (const planche of [
    "appli/facture-remplir-acquittee.html",
    "appli/devis-remise-main-d-oeuvre-conditions.html",
    "docs/lot-3-tva-et-reglements.md",
  ]) {
    const lot = evaluer([planche]);
    assert.equal(lot.niveau, 1, `${planche} : une maquette ne facture personne (obtenu ${lot.niveau} — ${lot.raison})`);
  }

  // **ET LA LIMITE NE BOUGE PAS** : ce qui s'exécute garde sa gravité, et un
  // `.md` de règles décide de ce que les autres jouent — donc l'outillage.
  assert.equal(evaluer(["src/app/chantiers/[id]/facture/actions.ts"]).niveau, 3);
  assert.equal(evaluer(["src/lib/tva.ts"]).niveau, 3);
  assert.equal(evaluer([".claude/rules/testing.md"]).niveau, 2);
});

cas("un fichier d'appli/ que le PRODUIT charge prend le rayon de qui le charge — 16 décembre 2026", () => {
  // **Le trou trouvé en relisant INERTE.** L'écran de l'arrosage charge sa vue
  // 3D depuis `appli/nourrice-3d/` ; le chemin disait « maquette », donc
  // niveau 1 : relire le rendu, et l'écran tombait sans qu'aucune suite le
  // regarde.
  const vue = "appli/nourrice-3d/vue.js";
  const charge = grapheFabrique({ [LOCAL]: [LOCAL] }, { [vue]: [LOCAL] });
  const lot = evaluerLeLot([vue], { racine: RACINE, graphe: charge });
  assert.equal(lot.niveau, 2, `attendu 2, obtenu ${lot.niveau} : ${lot.raison}`);
  assert.deepEqual(lot.routes, ["/clients"], "l'écran qui la charge doit être nommé, pour savoir quoi jouer");
  assert.match(lot.raison, /charg/, "la raison doit dire que le produit charge ce fichier");

  // Chargée par un fichier partagé, elle en prend le rayon.
  const large = grapheFabrique({ [PARTAGE]: Array.from({ length: 11 }, (_, i) => `src/app/ecran-${i}/page.tsx`) }, { [vue]: [PARTAGE] });
  assert.equal(evaluerLeLot([vue], { racine: RACINE, graphe: large }).niveau, 3);

  // Et chargée, elle garde sa gravité : ce n'est plus une maquette.
  const argent = "appli/devis-3d/vue.js";
  const grave = grapheFabrique({ [LOCAL]: [LOCAL] }, { [argent]: [LOCAL] });
  assert.equal(evaluerLeLot([argent], { racine: RACINE, graphe: grave }).niveau, 3);
});

cas("un script de planche que tsc compile est de l'outillage, pas une maquette — 16 décembre 2026", () => {
  // `appli/scripts/fond-sur-quelles-pages/rendre.mts` a fait rougir les Types
  // de `main` : `tsconfig.json` compile tout `.ts`, `.tsx` et `.mts`, `appli/`
  // compris. Niveau 1, rien ne l'avait compilé avant la poussée.
  for (const script of ["appli/scripts/une-planche/rendre.mts", "appli/scripts/une-planche/jetons.ts", "appli/une-source/entree.tsx"]) {
    const lot = evaluer([script]);
    assert.equal(lot.niveau, 2, `${script} : attendu 2, obtenu ${lot.niveau} (${lot.raison})`);
  }
  // Le reste d'appli/ que rien ne charge reste une maquette.
  assert.equal(evaluer(["appli/scripts/une-planche/figer.mjs", "appli/une-planche.html"]).niveau, 1);
  // Trouvé par la revue du 20 décembre 2026 : le même trou hors d'appli/.
  // `instrumentation.ts` et `sentry.server.config.ts`, à la racine, sont
  // compilés aussi, et passaient au niveau 1.
  for (const racine of ["instrumentation.ts", "sentry.server.config.ts", "un-dossier-neuf/outil.mts"]) {
    const lot = evaluer([racine]);
    assert.equal(lot.niveau, 2, `${racine} : attendu 2, obtenu ${lot.niveau} (${lot.raison})`);
  }
  assert.equal(evaluer(["Dockerfile.notes.md", "public/une-image-que-rien-ne-nomme.png"]).niveau, 1);
});

cas("et chaque niveau nomme SA commande", () => {
  assert.equal(commandeDuNiveau(3), "npm run verifier:avant-livraison");
  assert.equal(commandeDuNiveau(2), "npm run verifier:avant-fusion");
  assert.equal(commandeDuNiveau(1), null);
});

console.log("\n=== Le rayon se mesure sur le VRAI dépôt ===");

const vrai = construireLeGraphe(RACINE);

cas("une pièce partagée que personne ne liste est vue quand même", () => {
  // `civilite.ts` ne figure sur AUCUNE liste de « fichiers centraux » — c'est
  // précisément pourquoi une liste écrite à la main a été refusée.
  const r = vrai.rayon("src/lib/civilite.ts");
  assert.ok(r >= 10, `civilite.ts n'atteint que ${r} point(s) d'entrée : le calcul ne voit plus rien`);
  assert.equal(evaluerLeLot(["src/lib/civilite.ts"], { racine: RACINE, graphe: vrai }).niveau, 3);
});

cas("ce que l'écran de l'arrosage charge depuis appli/ est vu, de proche en proche", () => {
  const nourrice = "src/app/paysage/arrosage/Nourrice3D.tsx";
  const robinet = "src/app/paysage/arrosage/Robinet3D.tsx";
  assert.ok(vrai.chargeurs("appli/nourrice-3d/vue.js").includes(nourrice), "la vue de la nourrice n'est chargée par personne");
  // Importée par la vue du robinet, pas par l'écran : il faut suivre les imports d'appli/.
  const scene = vrai.chargeurs("appli/nourrice-3d/scene.js");
  assert.ok(scene.includes(nourrice) && scene.includes(robinet), `la scène n'est chargée que par ${scene.join(", ") || "personne"}`);
  assert.ok(vrai.chargeurs("appli/vendor/hdri/studio.exr").includes(robinet), "l'image d'ambiance, chargée par « new URL », n'est pas vue");
  assert.deepEqual(vrai.chargeurs("appli/essais.html"), [], "une planche passe pour chargée par le produit");
  assert.ok(evaluerLeLot(["appli/nourrice-3d/scene.js"], { racine: RACINE, graphe: vrai }).niveau >= 2);
});

cas("un fichier hors de src/ que le produit lit par son nom écrit en toutes lettres est vu — 20 décembre 2026", () => {
  // La revue du 20 décembre : `src/app/visite-guidee/route.ts` sert
  // `appli/visite-guidee.html` par `path.join(process.cwd(), "appli", …)`,
  // et le service worker se nomme « /sw.js » dans l'écran des notifications.
  // Ni `import` ni `new URL` : le graphe ne les voyait pas, et les deux
  // passaient au niveau 1.
  assert.ok(vrai.chargeurs("appli/visite-guidee.html").includes("src/app/visite-guidee/route.ts"), "la visite guidée n'est chargée par personne");
  assert.ok(vrai.chargeurs("public/sw.js").includes("src/app/reglages/notifications/SurCeTelephone.tsx"), "le service worker n'est chargé par personne");
  assert.ok(vrai.chargeurs("public/manifest.json").includes("src/app/layout.tsx"), "le manifeste n'est chargé par personne");
  for (const f of ["appli/visite-guidee.html", "public/sw.js"]) {
    assert.ok(evaluerLeLot([f], { racine: RACINE, graphe: vrai }).niveau >= 2, `${f} passe encore pour une maquette`);
  }
  // Un nom qui ne désigne aucun fichier, ou un dossier de src/, ne charge rien.
  assert.deepEqual(vrai.chargeurs("public/une-image-que-rien-ne-nomme.png"), []);
  assert.deepEqual(vrai.chargeurs("src/server/pdf/polices"), []);
});

cas("un écran de bout de chaîne reste local", () => {
  assert.equal(vrai.rayon("src/app/clients/[id]/page.tsx"), 1);
});

cas("l'adresse d'un écran se déduit de son chemin, coupée au premier paramètre", () => {
  assert.equal(routeDeLEcran("src/app/clients/[id]/page.tsx"), "/clients");
  assert.equal(routeDeLEcran("src/app/page.tsx"), "/");
  assert.equal(routeDeLEcran("src/app/reglages/notifications/page.tsx"), "/reglages/notifications");
  assert.equal(routeDeLEcran("src/server/repositories/clients.ts"), null);
});

cas("les suites d'un écran se DÉRIVENT de ce qu'elles ouvrent", () => {
  const suites = suitesDesRoutes(RACINE, ["/clients"]);
  assert.ok(suites.includes("fiche-client"), `« /clients » ne rend pas fiche-client : ${suites.join(", ")}`);
  assert.equal(suitesDesRoutes(RACINE, ["/une-adresse-qui-n-existe-pas"]).length, 0);
});

cas("une adresse écrite dans un gabarit se reconnaît aussi — 16 décembre 2026", () => {
  // **Le calcul ne lisait que les guillemets.** `test-dossiers-arrosage-e2e`
  // ouvre son écran par `${BASE}/paysage/dossiers-arrosage` : « aucune suite
  // n'ouvre » cet écran, donc niveau 3 pour tout lot qui le touche. Vingt et
  // un écrans dans ce cas, et trois suites avaient recopié leur adresse entre
  // guillemets pour être vues.
  const suite = (texte: string) => [{ motif: "s", texte }];
  assert.deepEqual(suitesDeLaRoute(RACINE, "/paysage/dossiers-arrosage", suite("await page.goto(`${BASE}/paysage/dossiers-arrosage`);")), ["s"]);
  assert.deepEqual(suitesDeLaRoute(RACINE, "/clients", suite("await page.goto(`/clients/${id}`);")), ["s"]);
  assert.deepEqual(suitesDeLaRoute(RACINE, "/clients", suite('await page.goto(ADRESSE + "/clients");')), ["s"]);
  assert.deepEqual(suitesDesRoutes(RACINE, ["/paysage/dossiers-arrosage"]), ["dossiers-arrosage"]);

  // **Et une adresse voisine ne compte pas** : `/paysage/arrosage-bis` n'ouvre
  // pas `/paysage/arrosage`, et « / » n'est pas l'accueil de chaque adresse.
  assert.deepEqual(suitesDeLaRoute(RACINE, "/paysage/arrosage", suite('goto("/paysage/arrosage-bis")')), []);
  assert.deepEqual(suitesDeLaRoute(RACINE, "/", suite('goto("/clients")')), []);
  assert.deepEqual(suitesDeLaRoute(RACINE, "/", suite('const ACCUEIL = "/";')), ["s"]);
});

console.log("\n=== Le diff se LIT sans perdre une lettre ===");

cas("un fichier modifié NON INDEXÉ garde son chemin entier", () => {
  // **Le défaut du 16 septembre 2026.** `git status --porcelain` rend
  // « ␣M src/… » : deux caractères d'état, une espace, le chemin. La sortie
  // entière était « trimée », ce qui mangeait l'espace de la PREMIÈRE ligne —
  // et le `slice(3)` emportait alors la première lettre : « rc/app/… ».
  // Le fichier n'était plus reconnu, et un lot de niveau 2 s'annonçait
  // niveau 1. Un garde-fou qui se trompe vers le BAS ne retient plus rien.
  assert.deepEqual(cheminsDuStatut(" M src/app/reglages/identite/IdentiteClient.tsx\n"), [
    "src/app/reglages/identite/IdentiteClient.tsx",
  ]);
});

cas("les quatre états du statut rendent le même chemin", () => {
  assert.deepEqual(
    cheminsDuStatut([" M src/a.ts", "M  src/b.ts", "?? src/c.ts", "A  src/d.ts", ""].join("\n")),
    ["src/a.ts", "src/b.ts", "src/c.ts", "src/d.ts"]
  );
});

cas("un RENOMMAGE rend le nouveau chemin, pas l'ancien", () => {
  // L'ancien n'existe plus dans l'arbre qu'on mesure : le graphe ne le
  // connaîtrait pas, et le lot passerait « indéterminable » sans raison.
  assert.deepEqual(cheminsDuStatut("R  drizzle/0093_x.sql -> drizzle/0094_x.sql\n"), [
    "drizzle/0094_x.sql",
  ]);
});

cas("le diff commité se lit ligne à ligne", () => {
  assert.deepEqual(cheminsDuDiff("src/a.ts\nsrc/b.ts\n"), ["src/a.ts", "src/b.ts"]);
  assert.deepEqual(cheminsDuDiff(""), []);
});

cas("un lot NON INDEXÉ sur un écran vaut bien 2, jamais 1", () => {
  // Le bout par lequel le défaut se voyait : c'est ce niveau-là qui décidait.
  const lot = evaluerLeLot(cheminsDuStatut(" M src/app/clients/[id]/page.tsx\n"), { racine: RACINE });
  assert.equal(lot.niveau, 2, `attendu 2, obtenu ${lot.niveau} — ${lot.raison}`);
});

console.log("\n=== Ce qui est visé, et ce qui ne l'est pas ===");

cas("les trois façons de pousser sur main sont vues", () => {
  assert.ok(poussseVersMain("git push origin ma-branche:main", "ma-branche"));
  assert.ok(poussseVersMain("git push origin main", "autre"));
  assert.ok(poussseVersMain("git push", "main"));
});

cas("une poussée sur SA branche passe — on y met son travail à l'abri", () => {
  assert.ok(!poussseVersMain("git push -u origin claude/mon-lot", "claude/mon-lot"));
  assert.ok(!poussseVersMain("git push", "claude/mon-lot"));
});

cas("et tout le reste passe : lire, commiter, fusionner en local", () => {
  for (const commande of [
    "git status",
    "git commit -m 'un message qui parle de git push origin main'",
    "git merge origin/main",
    "npm test",
    "git fetch origin main",
  ]) {
    assert.ok(!poussseVersMain(commande, "claude/mon-lot"), `refusé à tort : ${commande}`);
  }
});

console.log("\n=== Le garde-fou mesure le dossier que la commande VISE ===");
// Sa règle du 17 septembre 2026 : « le garde-fou lui-même doit fonctionner
// sur le LOT À FUSIONNER, pas sur l'historique cumulé d'une branche de travail ».

cas("une poussée vers main faite avec -C est VUE comme telle", () => {
  // Sans cela, `git -C <session> push origin HEAD:main` passait sous le
  // garde-fou : « git push » n'était pas trouvé, à cause du dossier entre les deux.
  assert.equal(poussseVersMain('git -C "C:/x/y" push origin HEAD:main', "HEAD"), true);
  assert.equal(poussseVersMain("git -C ../s2 push origin main", "HEAD"), true);
  assert.equal(poussseVersMain("git -C ../s2 push -u origin claude/mon-lot", "HEAD"), false);
});

cas("sans -C, le dossier reste celui de la session", () => {
  assert.equal(dossierDeLaCommande("git push origin main", RACINE), RACINE);
});

cas("un chemin à la façon de Git Bash désigne le dossier NATIF, jamais un dossier fantôme", () => {
  // Payé le 18 septembre 2026 : `/c/Users/…` résolu en `C:\c\Users\…`, un
  // dossier vide de tout dépôt — donc « rien à mesurer », donc porte ouverte
  // sur un lot de niveau 3. Sous Linux le chemin est déjà natif.
  const attendu = process.platform === "win32" ? "C:\\Users\\x\\Temp\\atlas-batterie" : path.resolve("/c/Users/x/Temp/atlas-batterie");
  assert.equal(dossierDeLaCommande("git -C /c/Users/x/Temp/atlas-batterie push origin HEAD:main", RACINE), attendu);
  if (process.platform === "win32") {
    assert.equal(dossierDeLaCommande("git -C /cygdrive/d/lot push origin HEAD:main", RACINE), "D:\\lot");
  }
});

cas("git -C <dossier> désigne CE dossier — relatif, absolu, ou entre guillemets", () => {
  assert.equal(dossierDeLaCommande("git -C ../atlas-app-s2 push origin HEAD:main", RACINE), path.resolve(RACINE, "../atlas-app-s2"));
  assert.equal(dossierDeLaCommande('git -C "C:/Users/x/Temp/atlas batterie" push origin main', RACINE), path.resolve("C:/Users/x/Temp/atlas batterie"));
  assert.equal(dossierDeLaCommande("cd /tmp && git -C '/tmp/lot a' push origin main", RACINE), path.resolve("/tmp/lot a"));
});

console.log("\n=== Le verdict doit être VERT, au bon niveau, sur CET arbre ===");

const VERT_3 = { quand: 2_000, vert: true, niveau: 3 };

// La part du lot ne s'absout que prouvée : un diff vide ou illisible d'un
// côté (un fichier non suivi, git qui ne répond pas) ne vaut jamais « la
// même ». Seuls les numéros de ligne et les empreintes de blob s'ignorent.
cas("une part du lot vide ou illisible ne vaut jamais « la même »", () => {
  const diff = "diff --git a/x.ts b/x.ts\nindex 1111..2222 100644\n--- a/x.ts\n+++ b/x.ts\n@@ -1,3 +1,3 @@\n a\n-b\n+c\n d\n";
  const deplace = diff.replace("index 1111..2222", "index 3333..4444").replace("@@ -1,3 +1,3 @@", "@@ -40,3 +40,3 @@");
  assert.equal(memePartDuLot(diff, deplace), true, "la même part, déplacée par main, n'est pas reconnue");
  assert.equal(memePartDuLot(diff, diff.replace("+c", "+c ")), false, "une espace ajoutée par le lot est passée pour rien");
  assert.equal(memePartDuLot("", ""), false);
  assert.equal(memePartDuLot(null, diff), false);
});

cas("aucune vérification jouée : refus", () => {
  const { suffit, raison } = verdictSuffit(null, { niveau: 3 });
  assert.equal(suffit, false);
  assert.match(raison, /aucune vérification/);
});

cas("une vérification ROUGE ne vaut pas une vérification", () => {
  // Un rouge qu'on laisse derrière soi ne doit pas ouvrir la fusion : c'est
  // exactement ce que le patron a demandé le 13 septembre.
  const { suffit, raison } = verdictSuffit({ ...VERT_3, vert: false }, { niveau: 3 });
  assert.equal(suffit, false);
  assert.match(raison, /ROUGE/);
});

cas("un fichier DU LOT réécrit après le verdict : refus, et l'on remesure", () => {
  const { suffit, raison, remede } = verdictSuffit(VERT_3, {
    niveau: 3,
    remues: ["src/lib/mien.ts"],
    fichiersDuLot: ["src/lib/mien.ts"],
  });
  assert.equal(suffit, false);
  assert.match(raison, /le lot a changé/);
  assert.equal(remede, "niveau");
});

// ─── SA COLÈRE DU 17 SEPTEMBRE 2026 ────────────────────────────────────────
//
// *« Les sessions rejouent des batteries en boucle juste parce qu'une a touché
// un fichier. »* Le garde-fou comparait des DATES : une fusion réécrit ce
// qu'elle apporte, donc toute avancée de `main` périmait le verdict d'un lot
// vert et réclamait cinquante minutes. Ces trois cas-là tiennent la règle.

cas("un fichier réécrit À L'IDENTIQUE ne périme rien — c'est le contenu qui décide", () => {
  // `fichiersRemues` compare des contenus : une fusion, un changement de
  // branche ou un `git checkout` qui réécrit sans rien changer ne remue rien.
  const avant = new Map([["src/lib/mien.ts", { date: 1_000, empreinte: "aaa" }]]);
  const apres = new Map([["src/lib/mien.ts", { date: 9_999, empreinte: "aaa" }]]);
  assert.deepEqual(fichiersRemues(avant, apres), []);
  assert.equal(verdictSuffit(VERT_3, { niveau: 3, remues: [], fichiersDuLot: ["src/lib/mien.ts"] }).suffit, true);
});

cas("ce que « main » a apporté renvoie au COMPLÉMENT, jamais à la batterie", () => {
  const { suffit, raison, remede } = verdictSuffit(VERT_3, {
    niveau: 3,
    remues: ["src/lib/venu-de-main.ts"],
    fichiersDuLot: ["src/lib/mien.ts"],
  });
  assert.equal(suffit, false, "ce qui vient de main n'a jamais été mesuré AVEC le lot");
  assert.match(raison, /main/);
  assert.equal(remede, "complement", "une avancée de main a réclamé la batterie entière");
});

cas("un fichier remué hors du lot alors que main n'a pas bougé : on remesure, sans renvoyer au complément", () => {
  // Le complément ne sait compléter qu'un lot que `main` a dépassé. Sans cette
  // question, le refus renverrait vers un refus — la boucle qu'on retire.
  const { suffit, remede } = verdictSuffit(VERT_3, {
    niveau: 3,
    remues: ["src/lib/engendre.js"],
    fichiersDuLot: ["src/lib/mien.ts"],
    mainABouge: false,
  });
  assert.equal(suffit, false);
  assert.equal(remede, "niveau");
});

cas("un verdict sans empreinte ne s'absout pas : on remesure", () => {
  // Ne pas savoir n'est jamais « rien n'a bougé » — le garde-fou passe alors
  // `fichiersDuLot: null`, et le remède redevient le niveau du lot.
  const { suffit, remede } = verdictSuffit(VERT_3, { niveau: 3, remues: ["inconnu"], fichiersDuLot: null });
  assert.equal(suffit, false);
  assert.equal(remede, "niveau");
});

cas("un niveau 2 ne suffit pas pour un lot de niveau 3", () => {
  const { suffit, raison } = verdictSuffit({ ...VERT_3, niveau: 2 }, { niveau: 3 });
  assert.equal(suffit, false);
  assert.match(raison, /niveau 2/);
});

cas("une trace d'AVANT le champ « niveau » ne suffit pas non plus", () => {
  const { suffit } = verdictSuffit({ quand: 2_000, vert: true }, { niveau: 2 });
  assert.equal(suffit, false, "un verdict sans niveau a été pris pour suffisant");
});

cas("le bon niveau sur un arbre inchangé passe", () => {
  assert.equal(verdictSuffit(VERT_3, { niveau: 3 }).suffit, true);
  assert.equal(verdictSuffit(VERT_3, { niveau: 2 }).suffit, true);
});

console.log("\n=== Un ROUGE n'ouvre la porte que s'il n'a AUCUN rouge nouveau par rapport à main ===");
// Sa règle du 16 septembre 2026 : « état de référence connu + nouveau lot →
// aucun nouveau rouge autorisé. Un test qui était vert avant et devient rouge
// doit bloquer. Un nouveau test rouge doit bloquer. Un rouge préexistant
// identique ne doit pas empêcher éternellement toutes les futures fusions. »

const BASE = "abcdef0123456789";
// Ce que la comparaison ciblée a rendu : ces deux-là sont rouges sur la base
// de `main` elle-même — elles n'ont pas été cassées par le lot.
const SUR_LA_BASE = {
  base: BASE,
  suites: { "test-outil-a.ts": SUR_MAIN.PAREIL, "test-outil-b.ts": SUR_MAIN.PAREIL },
};
const ROUGE_CONNU = { quand: 2_000, vert: false, niveau: 3, rouges: ["test-outil-a.ts", "test-outil-b.ts"], rougesHorsSuites: [] };

cas("les MÊMES rouges que main, et rien d'autre : la fusion s'ouvre, et dit ce qu'elle tolère", () => {
  const r = verdictSuffit(ROUGE_CONNU, { niveau: 3, reponses: SUR_LA_BASE, base: BASE });
  assert.equal(r.suffit, true, r.raison);
  assert.deepEqual(r.toleres, ["test-outil-a.ts", "test-outil-b.ts"]);
});

cas("un sous-ensemble des rouges de main passe aussi — un rouge réparé n'est pas un rouge nouveau", () => {
  const r = rougesToleres({ ...ROUGE_CONNU, rouges: ["test-outil-b.ts"] }, SUR_LA_BASE, BASE);
  assert.equal(r.ok, true);
});

cas("une suite VERTE SUR MAIN devenue rouge : refus, et elle est NOMMÉE", () => {
  const r = rougesToleres(
    { ...ROUGE_CONNU, rouges: ["test-outil-a.ts", "test-facture-e2e.ts"] },
    { base: BASE, suites: { ...SUR_LA_BASE.suites, "test-facture-e2e.ts": SUR_MAIN.CASSE_PAR_LE_LOT } },
    BASE
  );
  assert.equal(r.ok, false);
  assert.match(r.raison, /1 régression\(s\) NOUVELLE\(s\)/);
  assert.match(r.raison, /test-facture-e2e\.ts/);
  assert.doesNotMatch(r.raison, /test-outil-a/, "un rouge connu a été présenté comme nouveau");
});

cas("une suite NOUVELLE et rouge : refus — elle n'existait pas sur main, donc elle n'y était pas rouge", () => {
  const r = rougesToleres(
    { ...ROUGE_CONNU, rouges: ["test-outil-a.ts", "test-toute-neuve.ts"] },
    { base: BASE, suites: { ...SUR_LA_BASE.suites, "test-toute-neuve.ts": SUR_MAIN.CASSE_PAR_LE_LOT } },
    BASE
  );
  assert.equal(r.ok, false);
  assert.match(r.raison, /test-toute-neuve\.ts/);
});

cas("une étape HORS SUITES tombée (types, construction, connexion) : refus, quoi que dise la référence", () => {
  const r = rougesToleres({ ...ROUGE_CONNU, rougesHorsSuites: ["Construction"] }, SUR_LA_BASE, BASE);
  assert.equal(r.ok, false);
  assert.match(r.raison, /hors des suites : Construction/);
});

cas("un bilan INCOMPLET (le serveur est mort au milieu) : refus — un rouge sans nom est un rouge nouveau", () => {
  const r = rougesToleres({ ...ROUGE_CONNU, rougesHorsSuites: ["Suites navigateur (bilan incomplet)"] }, SUR_LA_BASE, BASE);
  assert.equal(r.ok, false);
});

cas("un verdict d'AVANT le champ « rouges » : refus, on rejoue", () => {
  const r = rougesToleres({ quand: 2_000, vert: false, niveau: 3 }, SUR_LA_BASE, BASE);
  assert.equal(r.ok, false);
  assert.match(r.raison, /sans la liste/);
});

cas("SANS comparaison jouée : on ne sait pas, donc on bloque — jamais « c'était déjà rouge »", () => {
  const r = rougesToleres(ROUGE_CONNU, null, BASE);
  assert.equal(r.ok, false);
  assert.match(r.raison, /dont on ne sait pas/);
});

// **Une réponse mesurée sur une AUTRE base ne dit rien de celle-ci** : entre
// deux commits de `main`, quelqu'un a pu casser ou réparer la suite.
cas("une comparaison faite sur une autre base de main ne vaut pas pour ce lot", () => {
  const r = rougesToleres(ROUGE_CONNU, { ...SUR_LA_BASE, base: "0000000000000000" }, BASE);
  assert.equal(r.ok, false);
  assert.match(r.raison, /dont on ne sait pas/);
});

cas("une suite dont la comparaison n'a rien pu conclure bloque, elle seule", () => {
  const r = rougesToleres(
    { ...ROUGE_CONNU, rouges: ["test-outil-a.ts", "test-brumeuse.ts"] },
    { base: BASE, suites: { ...SUR_LA_BASE.suites, "test-brumeuse.ts": SUR_MAIN.INDETERMINE } },
    BASE
  );
  assert.equal(r.ok, false);
  assert.match(r.raison, /test-brumeuse\.ts/);
  assert.doesNotMatch(r.raison, /test-outil-a/, "un rouge tranché a été présenté comme douteux");
});

// ─── SES CAS À PROUVER — 17 septembre 2026 ─────────────────────────────────

cas("A · main rouge, lot sans rapport toujours rouge : fusion autorisée, sans batterie sur main", () => {
  const r = rougesToleres(
    { rouges: ["test-accueil-vide-porte-e2e.ts"], rougesHorsSuites: [] },
    { base: BASE, suites: { "test-accueil-vide-porte-e2e.ts": SUR_MAIN.PAREIL } },
    BASE
  );
  assert.equal(r.ok, true, r.raison);
  assert.deepEqual(r.toleres, ["test-accueil-vide-porte-e2e.ts"]);
});

cas("B · main vert, lot rouge à conditions égales : fusion refusée", () => {
  const r = rougesToleres(
    { rouges: ["test-planning-e2e.ts"], rougesHorsSuites: [] },
    { base: BASE, suites: { "test-planning-e2e.ts": SUR_MAIN.CASSE_PAR_LE_LOT } },
    BASE
  );
  assert.equal(r.ok, false);
  assert.match(r.raison, /régression\(s\) NOUVELLE\(s\)/);
});

cas("C · un lot de niveau 2 avec un rouge préexistant ailleurs RESTE de niveau 2", () => {
  // Le niveau se calcule sur le diff du lot, jamais sur l'état de `main` : un
  // rouge d'une autre zone du produit n'entre dans aucune des trois
  // composantes — plancher, rayon, gravité.
  const lot = evaluerLeLot(["src/components/atlas/MoisCharge.tsx"], { racine: RACINE });
  assert.equal(lot.niveau, 2, `niveau ${lot.niveau} : ${lot.raison}`);
  const r = verdictSuffit(
    { quand: 2_000, vert: false, niveau: 2, rouges: ["test-outil-a.ts"], rougesHorsSuites: [] },
    {
      niveau: lot.niveau,
            reponses: { base: BASE, suites: { "test-outil-a.ts": SUR_MAIN.PAREIL } },
      base: BASE,
    }
  );
  assert.equal(r.suffit, true, r.raison);
});

cas("D · un lot de niveau 3 exige toujours la batterie entière, pour SON propre risque", () => {
  const lot = evaluerLeLot(["drizzle/0099_une_migration.sql"], { racine: RACINE });
  assert.equal(lot.niveau, 3, lot.raison);
  const r = verdictSuffit(
    { quand: 2_000, vert: true, niveau: 2 },
    { niveau: lot.niveau, reponses: null, base: BASE }
  );
  assert.equal(r.suffit, false, "un verdict de niveau 2 a ouvert un lot de niveau 3");
});

cas("E · le rouge d'une session n'en bloque pas une autre s'il ne vient pas de son diff", () => {
  // Deux lots sans rapport, la même suite rouge venue d'ailleurs : les deux
  // passent, chacun de son côté, sans rien attendre de l'autre.
  const venuDAilleurs = { base: BASE, suites: { "test-accueil-vide-porte-e2e.ts": SUR_MAIN.PAREIL } };
  for (const lot of [["src/app/planning/PlanningClient.tsx"], ["src/components/atlas/MoisCharge.tsx"]]) {
    const niveau = evaluerLeLot(lot, { racine: RACINE }).niveau;
    const r = verdictSuffit(
      { quand: 2_000, vert: false, niveau, rouges: ["test-accueil-vide-porte-e2e.ts"], rougesHorsSuites: [] },
      { niveau, reponses: venuDAilleurs, base: BASE }
    );
    assert.equal(r.suffit, true, `${lot[0]} : ${r.raison}`);
  }
});

cas("tolérer un rouge connu ne dispense ni du niveau ni de l'arbre inchangé", () => {
  assert.equal(
    verdictSuffit({ ...ROUGE_CONNU, niveau: 2 }, { niveau: 3, reponses: SUR_LA_BASE, base: BASE }).suffit,
    false
  );
  assert.equal(
    verdictSuffit(ROUGE_CONNU, {
      niveau: 3,
      remues: ["src/lib/mien.ts"],
      fichiersDuLot: ["src/lib/mien.ts"],
      reponses: SUR_LA_BASE,
      base: BASE,
    }).suffit,
    false
  );
});

console.log("\n=== Le hook, joué pour de vrai ===");

const TEMOIN = path.join(RACINE, FICHIER_VERDICT);
const SAUVEGARDE = `${TEMOIN}.epreuve`;
const avaitUnVerdict = existsSync(TEMOIN);
if (avaitUnVerdict) renameSync(TEMOIN, SAUVEGARDE);
// La référence de la machine est mise de côté de la même façon : ces cas en
// écrivent une à eux, et celle qui existait doit revenir intacte.
// La comparaison ciblée vit dans le `.git` commun : on met de côté celle de la
// machine le temps de l'épreuve, et on la rend à la fin.
const REPONSES_MACHINE = path.join(path.dirname(cheminDuTemoin(RACINE)!), "atlas-rouges-prealables.json");
const REPONSES_SAUVEES = `${REPONSES_MACHINE}.epreuve`;
const avaitDesReponses = existsSync(REPONSES_MACHINE);
if (avaitDesReponses) renameSync(REPONSES_MACHINE, REPONSES_SAUVEES);
// **Un lot à éprouver, quel que soit l'arbre du jour — 16 septembre 2026.** Ces
// cas jouent le hook sur le VRAI diff avec origin/main. Sur un main propre —
// exactement l'état où l'on mesure la référence — ce diff est vide, le lot vaut
// niveau 1, et le hook laisse tout passer : la suite rougissait donc sur main,
// et un rouge sur main devient un rouge « connu ». Un fichier d'outillage en
// attente suffit à faire un lot de niveau 2, et il part avec la suite.
const LOT_D_EPREUVE = path.join(__dirname, "_epreuve-garde-fusion-en-cours.mjs");
writeFileSync(LOT_D_EPREUVE, "// écrit par test-garde-fusion-main.ts, effacé par elle\n");
// Et son document de retour : ces cas parlent du verdict, pas de lui.
const DOCUMENT_D_EPREUVE = path.join(RACINE, "docs", "lot-_epreuve-garde-fusion-en-cours.md");
writeFileSync(DOCUMENT_D_EPREUVE, DOCUMENT_COMPLET);

try {
  cas("sans verdict, une poussée sur main est REFUSÉE, et le refus dit quoi faire", () => {
    rmSync(TEMOIN, { force: true });
    const { refuse, message } = jouer("git push origin claude/mon-lot:main");
    assert.ok(refuse, "le hook a laissé passer une fusion non éprouvée");
    assert.match(message, /verifier:avant-(fusion|livraison)/, "le refus ne dit pas la commande à jouer");
    assert.match(message, /Niveau requis : [23]/, "le refus ne dit pas le niveau exigé");
    assert.match(message, /Risque : (faible|moyen|élevé)/, "le refus n'annonce pas le risque");
    assert.match(message, /Raison : /, "le refus ne dit pas CE QUI a décidé du niveau");
    assert.match(message, /Contrôles exigés : /, "le refus ne dit pas les contrôles à jouer");
  });

  cas("une poussée sur la branche de session passe, même sans verdict", () => {
    rmSync(TEMOIN, { force: true });
    assert.equal(jouer("git push -u origin claude/mon-lot").refuse, false);
  });

  cas("avec le verdict de CET arbre au bon niveau, la fusion passe", () => {
    // Un verdict vert de niveau 3, postérieur à tout ce que l'arbre porte.
    writeFileSync(TEMOIN, JSON.stringify({ quand: Date.now(), vert: true, niveau: 3, empreinte: [...empreinteDesSources(RACINE)] }));
    assert.equal(jouer("git push origin claude/mon-lot:main").refuse, false);
  });

  cas("un verdict ROUGE dont chaque rouge est déjà rouge sur main OUVRE la fusion, en le disant", () => {

    // Ce que la comparaison ciblée a rendu sur la base de CE lot : la suite y
    // est déjà rouge, elle ne vient donc pas d'ici.
    writeFileSync(
      REPONSES_MACHINE,
      JSON.stringify({ base: baseDuLot(RACINE), suites: { "test-outil-windows.ts": SUR_MAIN.PAREIL } })
    );
    writeFileSync(
      TEMOIN,
      JSON.stringify({ quand: Date.now(), vert: false, niveau: 3, empreinte: [...empreinteDesSources(RACINE)], rouges: ["test-outil-windows.ts"], rougesHorsSuites: [] })
    );
    const { refuse, message } = jouer("git push origin claude/mon-lot:main");
    assert.equal(refuse, false, `refusé : ${message}`);
    // DIT à la SESSION, pas au journal : un texte brut rendu avec le code 0
    // avant un outil n'arrive jamais au modèle (code.claude.com/docs/en/hooks,
    // trouvé par la revue des oublis du 17 décembre 2026). Le champ qui
    // l'informe est `additionalContext`, sans décision : la poussée suit le
    // circuit des permissions habituel.
    let rendu: { hookSpecificOutput?: { hookEventName?: string; additionalContext?: string; permissionDecision?: string } };
    try {
      rendu = JSON.parse(message);
    } catch {
      throw new Error(`l'annonce n'est pas du JSON, la session ne la lira pas : ${message}`);
    }
    assert.equal(rendu.hookSpecificOutput?.hookEventName, "PreToolUse");
    assert.equal(rendu.hookSpecificOutput?.permissionDecision, undefined, "informer ne décide rien à la place des permissions");
    assert.match(rendu.hookSpecificOutput?.additionalContext ?? "", /Fusion ouverte avec 1 rouge\(s\)/, "ce qui est toléré doit être DIT");
    assert.match(rendu.hookSpecificOutput?.additionalContext ?? "", /test-outil-windows\.ts/);
  });

  cas("le même verdict avec UN rouge de plus est refusé, et le refus nomme le nouveau", () => {
    writeFileSync(
      TEMOIN,
      JSON.stringify({
        quand: Date.now(),
        vert: false,
        niveau: 3,
        empreinte: [...empreinteDesSources(RACINE)],
        rouges: ["test-outil-windows.ts", "test-facture-e2e.ts"],
        rougesHorsSuites: [],
      })
    );
    const { refuse, message } = jouer("git push origin claude/mon-lot:main");
    assert.ok(refuse, "un rouge nouveau a ouvert la fusion");
    assert.match(message, /test-facture-e2e\.ts/);
  });

  cas("joué avec -C sur un dossier de session, le hook lit LE VERDICT DE CE DOSSIER, pas celui d'ici", () => {
    // Deux dossiers : ici (sans verdict) et un dossier de session avec un
    // verdict vert. La même poussée passe depuis là-bas et, sans son verdict,
    // y est refusée — sans que le dossier d'ici n'y soit pour rien.
    const session = mkdtempSync(path.join(tmpdir(), "atlas-session-"));
    try {
      execFileSync("git", ["-C", RACINE, "worktree", "add", "-q", "--detach", session]);
      // **Un vrai dossier de session a ses dépendances** — `preparer-sessions`
      // les installe. Sans elles, le garde-fou de là-bas ne se charge même pas
      // (il lit les tirets, donc importe TypeScript), et ce contrôle mesurait
      // un dossier que personne n'a jamais. Le trou qu'il cachait est réel :
      // un délégué qui plante rendait 1, et 1 se lit « rien à signaler » —
      // corrigé le 23 septembre 2026, dans `garde-fusion-main.mjs`.
      symlinkSync(path.join(RACINE, "node_modules"), path.join(session, "node_modules"), "dir");
      rmSync(TEMOIN, { force: true });
      // Un lot de niveau 2 là-bas — un fichier d'outillage en attente —, pour
      // que le hook ait quelque chose à juger.
      writeFileSync(path.join(session, "scripts", "_epreuve-garde-fusion-session.mjs"), "// éphémère\n");
      writeFileSync(path.join(session, "docs", "lot-_epreuve-garde-fusion-session.md"), DOCUMENT_COMPLET);
      writeFileSync(path.join(session, FICHIER_VERDICT), JSON.stringify({ quand: Date.now(), vert: true, niveau: 3, empreinte: [...empreinteDesSources(session)] }));
      assert.equal(jouer(`git -C "${session}" push origin HEAD:main`).refuse, false, "le verdict vert du dossier visé n'a pas été lu");
      rmSync(path.join(session, FICHIER_VERDICT), { force: true });
      assert.equal(jouer(`git -C "${session}" push origin HEAD:main`).refuse, true, "sans verdict là-bas, la poussée devait être refusée");
    } finally {
      execFileSync("git", ["-C", RACINE, "worktree", "remove", "--force", session]);
    }
  });

  cas("un dossier visé qui n'existe pas FERME la porte, il ne l'ouvre pas en silence", () => {
    // C'est exactement ce qui est arrivé le 18 septembre 2026 : sans dépôt à
    // lire, le lot valait « niveau 1 » et la poussée passait. Ne pas savoir
    // n'est jamais vert.
    const fantome = path.join(tmpdir(), `atlas-fantome-${Date.now()}`);
    const { refuse, message } = jouer(`git -C "${fantome}" push origin HEAD:main`);
    assert.equal(refuse, true, "un dossier inexistant a ouvert la fusion");
    assert.match(message, /dépôt lisible/);
  });

  cas("un verdict qui ne connaît pas un fichier DU LOT ne suffit pas", () => {
    // L'empreinte de la vérification, moins le fichier que le lot ajoute : ce
    // fichier-là n'a donc jamais été mesuré, et c'est bien le lot qui a bougé.
    const empreinte = empreinteDesSources(RACINE);
    // La clé s'écrit comme git l'écrit, même sous Windows : `path.relative` y
    // rendrait `scripts\…`, n'effacerait rien, et ce contrôle ne mesurerait
    // plus rien — c'est ainsi qu'il passait au vert sur un verdict périmé.
    const cle = path.relative(RACINE, LOT_D_EPREUVE).split(path.sep).join("/");
    assert.ok(empreinte.delete(cle), `${cle} n'est pas dans l'empreinte : rien à retirer, ce contrôle ne mesure rien`);
    writeFileSync(TEMOIN, JSON.stringify({ quand: Date.now(), vert: true, niveau: 3, empreinte: [...empreinte] }));
    const { refuse, message } = jouer("git push origin claude/mon-lot:main");
    assert.ok(refuse, "un verdict périmé a été accepté");
    assert.match(message, /le lot a changé/);
    assert.match(message, /verifier:avant-(fusion|livraison)/, "le refus ne dit pas quoi rejouer");
  });

  // ─── LE GARDE-FOU DU DOSSIER VISÉ JUGE, PAS CELUI DE LA SESSION — 21 sept. ──
  //
  // Une session ouverte dans un dossier en retard poussait un lot depuis un
  // autre dossier : c'est le garde-fou d'hier qui lisait le verdict
  // d'aujourd'hui, et il refusait un lot vert. Le dossier visé porte son
  // propre garde-fou : c'est lui qui rend le verdict.
  cas("une poussée depuis un AUTRE dossier est jugée par le garde-fou de ce dossier-là", () => {
    const d = mkdtempSync(path.join(tmpdir(), "atlas-delegue-"));
    const g = (...a: string[]) => execFileSync("git", ["-C", d, ...a], { stdio: "ignore" });
    try {
      g("init", "-q", "-b", "lot");
      mkdirSync(path.join(d, "scripts"), { recursive: true });
      // Le garde-fou du dossier visé : il se reconnaît, et il tranche.
      writeFileSync(
        path.join(d, "scripts", "garde-fusion-main.mjs"),
        'process.stdin.resume();process.stdin.on("end",()=>{console.error("jugé par le dossier visé");process.exit(2);});\n'
      );
      const r = jouer(`git -C "${d}" push origin HEAD:main`);
      assert.ok(r.refuse, "le verdict du garde-fou du dossier visé n'a pas été rendu tel quel");
      assert.match(r.message, /jugé par le dossier visé/, "c'est le garde-fou de la session qui a jugé, pas celui du dossier visé");
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  // ─── LA SOIRÉE DU 17 SEPTEMBRE 2026, REJOUÉE EN ENTIER ───────────────────
  //
  // *« Les sessions rejouent des batteries en boucle juste parce qu'une a
  // touché un fichier. »* Le scénario exact, dans un dépôt à part : un lot
  // vert, `main` qui avance dessous, la fusion — et ce que le garde-fou
  // annonce alors. Un dépôt d'essai, et non celui-ci, parce qu'il faut faire
  // bouger `main` pour de bon, ce qu'on ne fait pas dans l'arbre d'une session
  // voisine (`CLAUDE.md` §1).
  cas("main qui avance sous un lot vert ne redemande JAMAIS la batterie", () => {
    const d = mkdtempSync(path.join(tmpdir(), "atlas-fusion-"));
    const g = (...a: string[]) => execFileSync("git", ["-C", d, ...a], { stdio: "ignore" });
    // **Le verdict porte le commit mesuré**, comme celui que déposent les deux
    // commandes de vérification : c'est lui qui dit si `main` a avancé depuis.
    const verdictDe = (racine: string) =>
      writeFileSync(
        path.join(racine, FICHIER_VERDICT),
        JSON.stringify({
          quand: Date.now(),
          vert: true,
          niveau: 3,
          empreinte: [...empreinteDesSources(racine)],
          commit: execFileSync("git", ["-C", racine, "rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
        })
      );
    try {
      g("init", "-q", "-b", "main");
      g("config", "user.email", "essai@atlas.test");
      g("config", "user.name", "Épreuve");
      // Ce dépôt d'essai est celui de son espace, sous Linux. Sur son PC, git
      // pose `core.autocrlf=true` : chaque changement de branche y réécrirait
      // `mien.ts` avec des fins de ligne CRLF, l'empreinte verrait un contenu
      // neuf, et le garde-fou accuserait le lot d'avoir bougé — un rouge sur un
      // scénario juste (20 septembre 2026).
      g("config", "core.autocrlf", "false");
      mkdirSync(path.join(d, "src", "lib"), { recursive: true });
      mkdirSync(path.join(d, "scripts"), { recursive: true });
      writeFileSync(path.join(d, "src/lib/commun.ts"), "export const commun = 1;\n");
      writeFileSync(path.join(d, "src/lib/mien.ts"), "export const mien = 1;\n");
      g("add", "-A");
      g("commit", "-qm", "socle");
      g("update-ref", "refs/remotes/origin/main", "HEAD");

      // Le lot : un fichier à soi, éprouvé au vert.
      g("checkout", "-q", "-b", "lot");
      writeFileSync(path.join(d, "src/lib/mien.ts"), "export const mien = 2;\n");
      mkdirSync(path.join(d, "docs"), { recursive: true });
      writeFileSync(path.join(d, "docs/lot-essai.md"), DOCUMENT_COMPLET);
      g("add", "-A");
      g("commit", "-qm", "le lot");
      verdictDe(d);
      assert.equal(jouer(`git -C "${d}" push origin HEAD:main`).refuse, false, "un lot vert et intact a été refusé");

      // Une session voisine fusionne ; on refusionne, comme le dépôt l'exige.
      g("checkout", "-q", "main");
      writeFileSync(path.join(d, "src/lib/commun.ts"), "export const commun = 2;\n");
      g("add", "-A");
      g("commit", "-qm", "le lot d'a côté");
      g("update-ref", "refs/remotes/origin/main", "HEAD");
      g("checkout", "-q", "lot");
      g("merge", "-q", "--no-edit", "main");

      const apresFusion = jouer(`git -C "${d}" push origin HEAD:main`);
      assert.ok(apresFusion.refuse, "la rencontre avec main n'avait jamais été mesurée");
      assert.match(apresFusion.message, /verifier-ce-qui-a-bouge/, "le remède annoncé n'est pas le rattrapage");
      assert.doesNotMatch(
        apresFusion.message,
        /verifier:avant-livraison/,
        "CINQUANTE MINUTES réclamées parce qu'une autre session a fusionné : c'est la boucle du 17 septembre"
      );

      // Et un fichier réécrit à l'identique ne change rien de plus.
      writeFileSync(path.join(d, "src/lib/mien.ts"), "export const mien = 2;\n");
      const reecrit = jouer(`git -C "${d}" push origin HEAD:main`);
      assert.doesNotMatch(reecrit.message, /le lot a changé/, "une réécriture à l'identique a été prise pour un changement");

      // Le lot, lui, ne s'absout pas : s'il bouge, on remesure.
      writeFileSync(path.join(d, "src/lib/mien.ts"), "export const mien = 3;\n");
      const change = jouer(`git -C "${d}" push origin HEAD:main`);
      assert.ok(change.refuse);
      assert.match(change.message, /le lot a changé/, "un lot modifié après son verdict est passé");
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  // **Le 16 décembre 2026**, sa réponse : *« tu vas pas rejouer une batterie
  // juste pour un truc qui a été modifié »*. Une session voisine avait changé
  // l'écran du devis complet, que ce lot touchait aussi, loin de sa part à
  // lui. Le garde comptait le fichier comme « changé par le lot » parce que le
  // lot l'avait touché un jour, et réclamait la batterie entière. Ce qui dit
  // si le LOT a bougé, c'est SA part du fichier, pas le nom du fichier.
  cas("main qui touche un fichier du lot, loin de sa part, ne redemande pas la batterie", () => {
    const d = mkdtempSync(path.join(tmpdir(), "atlas-partage-"));
    const g = (...a: string[]) => execFileSync("git", ["-C", d, ...a], { stdio: "ignore" });
    const lignes = (n: number, change: Record<number, string>) =>
      Array.from({ length: n }, (_, i) => change[i] ?? `export const l${i} = ${i};`).join("\n") + "\n";
    const verdictDe = (racine: string) =>
      writeFileSync(
        path.join(racine, FICHIER_VERDICT),
        JSON.stringify({
          quand: Date.now(),
          vert: true,
          niveau: 3,
          empreinte: [...empreinteDesSources(racine)],
          commit: execFileSync("git", ["-C", racine, "rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
        })
      );
    try {
      g("init", "-q", "-b", "main");
      g("config", "user.email", "essai@atlas.test");
      g("config", "user.name", "Épreuve");
      g("config", "core.autocrlf", "false");
      mkdirSync(path.join(d, "src", "lib"), { recursive: true });
      writeFileSync(path.join(d, "src/lib/partage.ts"), lignes(30, {}));
      g("add", "-A");
      g("commit", "-qm", "socle");
      g("update-ref", "refs/remotes/origin/main", "HEAD");

      // Le lot change la ligne 2, et il est éprouvé au vert.
      g("checkout", "-q", "-b", "lot");
      writeFileSync(path.join(d, "src/lib/partage.ts"), lignes(30, { 2: "export const l2 = 200;" }));
      mkdirSync(path.join(d, "docs"), { recursive: true });
      writeFileSync(path.join(d, "docs/lot-essai.md"), DOCUMENT_COMPLET);
      g("add", "-A");
      g("commit", "-qm", "le lot");
      verdictDe(d);

      // La session voisine change la ligne 25 du MÊME fichier ; on refusionne.
      g("checkout", "-q", "main");
      writeFileSync(path.join(d, "src/lib/partage.ts"), lignes(30, { 25: "export const l25 = 2500;" }));
      g("add", "-A");
      g("commit", "-qm", "le lot d'a côté");
      g("update-ref", "refs/remotes/origin/main", "HEAD");
      g("checkout", "-q", "lot");
      g("merge", "-q", "--no-edit", "main");

      const apresFusion = jouer(`git -C "${d}" push origin HEAD:main`);
      assert.ok(apresFusion.refuse, "la rencontre avec main n'avait jamais été mesurée");
      assert.doesNotMatch(apresFusion.message, /le lot a changé/, "la part de main dans un fichier du lot a été mise sur le dos du lot");
      assert.match(apresFusion.message, /verifier-ce-qui-a-bouge/, "le remède annoncé n'est pas le rattrapage");

      // Sa part à lui, elle, ne s'absout pas : si elle bouge, on remesure.
      writeFileSync(
        path.join(d, "src/lib/partage.ts"),
        lignes(30, { 2: "export const l2 = 201;", 25: "export const l25 = 2500;" })
      );
      const change = jouer(`git -C "${d}" push origin HEAD:main`);
      assert.match(change.message, /le lot a changé/, "la part du lot a changé après son verdict, et elle est passée");
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  cas("un verdict de NIVEAU 2 ne retient pas la batterie complète", () => {
    // Trouvé le 16 septembre 2026 : `_portee-batterie` ne regardait que « des
    // fichiers ont-ils bougé ». Après un niveau 2, plus rien n'avait bougé —
    // et la batterie refusait donc de jouer la construction, les suites
    // navigateur et la connexion derrière un proxy, c'est-à-dire tout ce qui
    // lui manquait encore. Le raccourci n'a de sens qu'entre deux batteries
    // COMPLÈTES.
    const source = readFileSync(path.join(__dirname, "verifier-avant-livraison.ts"), "utf8");
    assert.match(
      source,
      /niveau === 3/,
      "la batterie retient son raccourci sur un verdict de niveau 2 : elle refusera de jouer ce qui manque"
    );
  });

  cas("les deux commandes de vérification déposent bien ce témoin", () => {
    // Ce qui n'est pas MONTÉ ne sert à rien (la leçon du 28 août).
    for (const fichier of ["verifier-avant-livraison.ts", "verifier-avant-fusion.ts"]) {
      const source = readFileSync(path.join(__dirname, fichier), "utf8");
      assert.match(
        source,
        /ecrireDernierVerdict\(/,
        `${fichier} ne dépose aucun témoin : le garde-fou refusera toujours`
      );
      assert.match(source, /niveau: [23]/, `${fichier} ne dit pas à quel niveau il a mesuré`);
    }
  });

  cas("le contrôle de niveau 2 monte la base de son atelier avant ses suites", () => {
    // Le 11 décembre 2026, sur un poste redémarré : 246 suites base tombées sur
    // « database does not exist », parce que seule la batterie entière montait
    // la base de l'atelier. L'étape est prise à la batterie, et passe AVANT.
    const source = readFileSync(path.join(__dirname, "verifier-avant-fusion.ts"), "utf8");
    assert.match(source, /etapesDeLaBatterie\(/, "l'étape « Atelier » n'est plus prise à la batterie");
    assert.match(source, /e\.nom === "Atelier"/, "le contrôle de niveau 2 ne monte plus la base de son atelier");
    const atelier = source.indexOf("titre: atelier.nom");
    const suites = source.indexOf('titre: "Suites du dépôt"');
    assert.ok(atelier > 0 && suites > atelier, "la base de l'atelier se monte après les suites qui en ont besoin");
  });
} finally {
  rmSync(LOT_D_EPREUVE, { force: true });
  rmSync(DOCUMENT_D_EPREUVE, { force: true });
  rmSync(TEMOIN, { force: true });
  if (avaitUnVerdict) renameSync(SAUVEGARDE, TEMOIN);
  rmSync(REPONSES_MACHINE, { force: true });
  if (avaitDesReponses) renameSync(REPONSES_SAUVEES, REPONSES_MACHINE);
}

console.log("\n=== Le document de retour, lu à la poussée sur « main » ===");

/**
 * **Sa demande du 17 décembre 2026 :** *« Comment on peut faire pour être sûr
 * que lorsque je demande une correction puis une vérification, qu'il n'y ait
 * aucun oubli ? »* Le document de retour porte la méthode (les listes tirées
 * du code, ce que chaque modification peut casser, la revue indépendante, la
 * mesure) ; la poussée sur `main` en contrôle la FORME, et rien d'autre.
 *
 * Un dossier détaché sur `origin/main`, et non ce dépôt-ci : le lot d'épreuve
 * doit ne contenir que ce que chaque cas y pose, quel que soit l'arbre de la
 * session qui joue la suite.
 */
cas("la règle : le document complet passe, le gabarit recopié sans y toucher ne passe pas", () => {
  assert.deepEqual(manquesDuDocument(DOCUMENT_COMPLET), []);
  assert.ok(manquesDuDocument(GABARIT).length >= 5, "le gabarit du refus passe tel quel : le contrôle serait une formalité");
});

cas("la règle : « rien » sans ce qui a été cherché est refusé", () => {
  const sansMethode = DOCUMENT_COMPLET.replace(
    "| ce que la demande voulait et que le diff ne fait pas : `git diff origin/main...HEAD` | rien | |",
    "| | rien | |"
  );
  assert.ok(manquesDuDocument(sansMethode).some((m) => /ce qu'elle a cherché/.test(m)));
});

cas("la règle : une trouvaille ni corrigée ni écartée est refusée", () => {
  const enPlan = DOCUMENT_COMPLET.replace("| un second bouton muet | vrai, lu dans `src/app/devis/bouton.tsx:12` : corrigé |", "| un second bouton muet | |");
  assert.ok(manquesDuDocument(enPlan).some((m) => /ni corrigée ni écartée/.test(m)));
});

cas("la règle : une trouvaille tranchée sans dire ce qui a été LU est refusée (17 décembre 2026)", () => {
  // Sa règle : *« je veux qu'à chaque fois, il vérifie en lisant le code et pas
  // en inventant ou en déduisant »*. « Corrigé » seul ne dit pas où la
  // trouvaille a été vérifiée ; la ligne lue, ou la commande jouée, si.
  const deduite = DOCUMENT_COMPLET.replace(
    "| un second bouton muet | vrai, lu dans `src/app/devis/bouton.tsx:12` : corrigé |",
    "| un second bouton muet | corrigé |"
  );
  assert.ok(
    manquesDuDocument(deduite).some((m) => /lu/.test(m) && /second bouton muet|onClick/.test(m)),
    `une décision sans rien de lu est passée : ${JSON.stringify(manquesDuDocument(deduite))}`
  );
  // Écartée, elle le dit aussi : une raison sans rien de lu est une déduction.
  const ecarteeSansLecture = DOCUMENT_COMPLET.replace(
    "| un second bouton muet | vrai, lu dans `src/app/devis/bouton.tsx:12` : corrigé |",
    "| un second bouton muet | écarté : ce bouton ne sert sans doute plus |"
  );
  assert.ok(manquesDuDocument(ecarteeSansLecture).some((m) => /lu/.test(m)));
});

cas("la règle : « ce qui y a été joué » nomme la suite ou la commande, ou dit « pas vérifié » (17 décembre 2026)", () => {
  // Le même défaut que la décision sans rien de lu, une section plus haut :
  // « tout est vert » ne dit pas ce qui a tourné.
  const sansSuite = DOCUMENT_COMPLET.replace("| `npx tsx scripts/test-planning.ts`, vert |", "| tout est vert |");
  assert.ok(manquesDuDocument(sansSuite).some((m) => /joué/.test(m) && /bouton/.test(m)), JSON.stringify(manquesDuDocument(sansSuite)));
  const avoue = DOCUMENT_COMPLET.replace("| `npx tsx scripts/test-planning.ts`, vert |", "| pas vérifié : l'écran demande une photo |");
  assert.deepEqual(manquesDuDocument(avoue), []);
  // Trouvé par la revue de cette règle : l'invariant 10 et `regarder-l-ecran.md`
  // prescrivent « pas vérifiable ICI » pour un écran qui ne s'ouvre pas ici ;
  // le contrôle refusait la formule que le dépôt dicte.
  const iciImpossible = DOCUMENT_COMPLET.replace("| `npx tsx scripts/test-planning.ts`, vert |", "| pas vérifiable ICI : l'écran demande une photo |");
  assert.deepEqual(manquesDuDocument(iciImpossible), []);
});

cas("la règle : « rien ne … » est une trouvaille, seul « rien » dit qu'il n'y a rien (17 décembre 2026)", () => {
  // Trouvé par la revue : « rien ne rappelait de compter un oubli » passait pour
  // « rien trouvé », et sa décision échappait aux deux contrôles. Huit
  // décisions sans rien de lu dans `docs/lot-aucun-oubli.md`, le contrôle en
  // voyait sept.
  const phrase = DOCUMENT_COMPLET.replace(
    "| un second bouton muet | vrai, lu dans `src/app/devis/bouton.tsx:12` : corrigé |",
    "| rien ne prévient l'artisan | vrai : corrigé |"
  );
  assert.ok(manquesDuDocument(phrase).some((m) => /lu/.test(m) && /onClick/.test(m)), JSON.stringify(manquesDuDocument(phrase)));
  const enPlan = DOCUMENT_COMPLET.replace(
    "| un second bouton muet | vrai, lu dans `src/app/devis/bouton.tsx:12` : corrigé |",
    "| rien n'avertit l'artisan | |"
  );
  assert.ok(manquesDuDocument(enPlan).some((m) => /ni corrigée ni écartée/.test(m)), JSON.stringify(manquesDuDocument(enPlan)));
  for (const rien of ["rien", "rien.", "rien : 0 écran atteint", "rien trouvé"]) {
    const vide = DOCUMENT_COMPLET.replace("| un second bouton muet | vrai, lu dans `src/app/devis/bouton.tsx:12` : corrigé |", `| ${rien} | |`);
    assert.deepEqual(manquesDuDocument(vide), [], `« ${rien} » devrait dire qu'il n'y a rien`);
  }
});

cas("la règle : ce que la revue a cherché dit COMMENT (la commande, ou le fichier lu) (17 décembre 2026)", () => {
  // La consigne de la revue l'exige pour chaque question ; le document ne le
  // demandait pas, et « le même défaut ailleurs » sans sa commande passait.
  const sansComment = DOCUMENT_COMPLET.replace(
    "| le même défaut dans les autres écrans : `grep -rn onClick src/app` |",
    "| le même défaut dans les autres écrans |"
  );
  assert.ok(manquesDuDocument(sansComment).some((m) => /cherché/.test(m)), JSON.stringify(manquesDuDocument(sansComment)));
});

cas("la règle : ce que la revue n'a pas pu vérifier a sa ligne, et la session le tranche en lisant (17 décembre 2026)", () => {
  // Trouvé par la revue : la consigne met à part ce qu'elle n'a pas pu lire,
  // et rien ne disait où cela allait. Un soupçon sortait des trouvailles et
  // disparaissait sans bruit.
  const ligne = "| ce qu'elle n'a pas pu vérifier | la suite du planning, qu'elle n'a pas le droit de jouer | joué : `npx tsx scripts/test-planning.ts`, vert |";
  const sansLigne = DOCUMENT_COMPLET.replace(ligne + "\n", "");
  assert.notEqual(sansLigne, DOCUMENT_COMPLET);
  assert.ok(manquesDuDocument(sansLigne).some((m) => m.includes(LIGNE_NON_VERIFIE)), JSON.stringify(manquesDuDocument(sansLigne)));
  const laissee = DOCUMENT_COMPLET.replace(ligne, "| ce qu'elle n'a pas pu vérifier | la suite du planning, qu'elle n'a pas le droit de jouer | |");
  assert.ok(manquesDuDocument(laissee).some((m) => /ni corrigée ni écartée/.test(m)), JSON.stringify(manquesDuDocument(laissee)));
  const rien = DOCUMENT_COMPLET.replace(ligne, "| ce qu'elle n'a pas pu vérifier | rien | |");
  assert.deepEqual(manquesDuDocument(rien), []);
});

cas("la règle : une liste sans sa commande, ou sans son nombre, est refusée", () => {
  const sansCommande = DOCUMENT_COMPLET.replace("| `git diff --name-only origin/main...HEAD` | 2 |", "| de mémoire | 2 |");
  assert.ok(manquesDuDocument(sansCommande).some((m) => /commande/.test(m)));
  const sansNombre = DOCUMENT_COMPLET.replace("origin/main...HEAD` | 2 |", "origin/main...HEAD` | plusieurs |");
  assert.ok(manquesDuDocument(sansNombre).some((m) => /nombre/.test(m)));
});

cas("la règle : une barre échappée dans une commande ne décale pas les cases", () => {
  const avecBarre = DOCUMENT_COMPLET.replace(
    "`git diff --name-only origin/main...HEAD` | 2 |",
    "`git diff --name-only origin/main...HEAD \\| wc -l` | 2 |"
  );
  assert.deepEqual(manquesDuDocument(avecBarre), []);
});

cas("la règle : la mesure se lit aussi sans accents, et chaque section est exigée", () => {
  const sansAccents = DOCUMENT_COMPLET.replace("trouvé par le patron après livraison", "trouve par le patron apres livraison");
  assert.deepEqual(manquesDuDocument(sansAccents), []);
  for (const titre of Object.values(SECTIONS)) {
    const sans = DOCUMENT_COMPLET.replace(titre, "## Autre chose");
    assert.ok(manquesDuDocument(sans).some((m) => m.includes(titre)), `« ${titre} » retiré n'est pas vu`);
  }
});

cas("la règle : seuls les docs/lot-*.md du lot sont lus, et un seul complet suffit", () => {
  assert.deepEqual(
    documentsDuLot(["docs/lot-a.md", "docs/prompt-b.md", "docs/sous/lot-c.md", "scripts/lot-d.md", "docs\\lot-e.md"]),
    ["docs/lot-a.md", "docs/lot-e.md"]
  );
  const textes: Record<string, string | null> = {
    "docs/lot-ancien.md": "# Un ancien document\n",
    "docs/lot-sien.md": DOCUMENT_COMPLET,
    "docs/lot-efface.md": null,
  };
  assert.equal(retourDuLot(Object.keys(textes), (c) => textes[c] ?? null).complet, true);
  assert.equal(retourDuLot(["docs/lot-ancien.md", "docs/lot-efface.md"], (c) => textes[c] ?? null).complet, false);
});

cas("la consigne de la revue vit à UN endroit, isolée, et lit les sections que la règle exige", () => {
  // Le refus renvoie à ce skill : s'il disparaissait, le refus enverrait dans le vide.
  const consigne = readFileSync(path.join(RACINE, ".claude", "skills", "revue-des-oublis", "SKILL.md"), "utf8");
  // `context: fork` : un agent qui ne voit pas la conversation, donc pas les conclusions.
  assert.match(consigne, /^context: fork$/m, "la revue tourne dans la conversation de la session : elle relirait ses conclusions");
  for (const titre of [SECTIONS.demande, SECTIONS.inventaires, SECTIONS.ailleurs]) {
    assert.ok(consigne.includes(titre), `la revue ne lit pas « ${titre} » : la règle et sa consigne ont divergé`);
  }
  // Sa règle du 17 décembre 2026 : *« il vérifie en lisant le code et pas en
  // inventant ou en déduisant »*. Chaque trouvaille cite la ligne lue ; ce qui
  // n'a pas été lu jusqu'au bout part dans une liste à part, jamais parmi les
  // trouvailles (la consigne d'avant y admettait une trouvaille « avec son
  // doute »).
  assert.match(consigne, /\| Ce que dit le code \(la ligne lue, citée\) \|/, "les trouvailles ne citent pas la ligne lue");
  assert.match(consigne, /\*\*Ce que tu n'as pas pu vérifier\*\*/, "ce qui n'est pas vérifié n'a pas sa liste à part");
  assert.ok(consigne.includes(LIGNE_NON_VERIFIE), `la consigne ne dit pas que ce qu'elle n'a pas pu vérifier va dans la ligne « ${LIGNE_NON_VERIFIE} » du document`);
  assert.doesNotMatch(consigne, /avec son\s+doute/, "une trouvaille peut encore se rendre avec son doute");
  // Une seule consigne : aucune autre copie dans le dépôt.
  // (La phrase se compose ici, sans quoi ce fichier serait lui-même la copie trouvée.)
  const phrase = ["Ta seule mission", "trouver ce qui a été oublié"].join(" : ");
  const copies = execFileSync("git", ["-C", RACINE, "grep", "-lF", phrase], { encoding: "utf8" })
    .split("\n")
    .filter(Boolean);
  assert.deepEqual(copies, [".claude/skills/revue-des-oublis/SKILL.md"], `la consigne de la revue est recopiée : ${copies.join(", ")}`);
});

{
  const d = mkdtempSync(path.join(tmpdir(), "atlas-retour-"));
  const ici = (f: string) => path.join(d, f);
  const pousser = () => jouer("git push origin HEAD:main", d);
  const CODE = "scripts/_epreuve-document-de-retour.mjs";
  const SIEN = "docs/lot-epreuve-document-de-retour.md";
  const ANCIEN = "docs/lot-page-du-logo.md";
  // Le dossier se pose DANS un cas (trouvé par la revue des oublis, 17 décembre
  // 2026) : sans `origin/main`, la suite entière plantait sans dire pourquoi,
  // et un échec après l'ajout laissait le dossier enregistré dans `.git`.
  let pose = false;
  let ancienAvant = "";
  cas("un dossier détaché sur origin/main, où le lot ne porte que ce que les cas y écrivent", () => {
    const r = spawnSync("git", ["-C", RACINE, "worktree", "add", "-q", "--detach", d, "origin/main"], { encoding: "utf8" });
    assert.equal(r.status, 0, `le dossier ne se pose pas (origin/main absent ? git fetch origin main) : ${r.stderr}`);
    pose = true;
    ancienAvant = readFileSync(ici(ANCIEN), "utf8");
  });
  // Un verdict vert sur CET arbre : la seule raison de refuser qui reste est le document.
  const verdictVert = () =>
    writeFileSync(
      ici(FICHIER_VERDICT),
      JSON.stringify({ quand: Date.now(), vert: true, niveau: 3, empreinte: [...empreinteDesSources(d)] })
    );
  if (pose) try {
    cas("un lot de CODE sans document de retour est refusé, et le refus dit quoi écrire", () => {
      writeFileSync(ici(CODE), "// éphémère\n");
      verdictVert();
      // Les anciens documents sont là, dans l'arbre : s'ils comptaient, ce cas ne mesurerait rien.
      const anciens = readdirSync(ici("docs")).filter((f) => /^lot-.+\.md$/.test(f));
      assert.ok(anciens.length > 50, `seulement ${anciens.length} ancien(s) document(s) : ce cas ne prouve rien`);
      const r = pousser();
      assert.ok(r.refuse, "un lot de code est parti sur main sans document de retour");
      assert.match(r.message, /docs\/lot-<nom>\.md/, "le refus ne dit pas où écrire le document");
      for (const s of ["## La demande", "## Les inventaires", "## Ce que chaque modification peut casser ailleurs", "## La revue indépendante", "## La mesure"]) {
        assert.ok(r.message.includes(s), `le refus ne dit pas d'écrire « ${s} »`);
      }
      assert.doesNotMatch(r.message, /verifier:avant-(fusion|livraison)/, "le verdict était vert : le refus accuse la vérification");
    });

    cas("un document INCOMPLET est refusé, et le refus dit ce qui lui manque", () => {
      writeFileSync(ici(SIEN), DOCUMENT_INCOMPLET);
      const r = pousser();
      assert.ok(r.refuse, "un document réduit à sa demande a suffi");
      assert.match(r.message, /lot-epreuve-document-de-retour\.md/, "le refus ne nomme pas le document lu");
      assert.match(r.message, /La revue indépendante/);
      assert.doesNotMatch(r.message, /il manque « ## La demande »/, "la demande, présente, est déclarée manquante");
    });

    cas("le même lot, son document complet, PASSE", () => {
      writeFileSync(ici(SIEN), DOCUMENT_COMPLET);
      const r = pousser();
      assert.equal(r.refuse, false, `refusé : ${r.message}`);
    });

    cas("un ANCIEN document touché par le lot ne tient pas lieu du sien", () => {
      rmSync(ici(SIEN));
      appendFileSync(ici(ANCIEN), "\nUne ligne ajoutée par le lot.\n");
      assert.ok(pousser().refuse, "une ligne ajoutée à un ancien document a tenu lieu de document de retour");
    });

    cas("… et un ancien document du lot n'est jamais exigé complet : le sien suffit", () => {
      writeFileSync(ici(SIEN), DOCUMENT_COMPLET);
      const r = pousser();
      assert.equal(r.refuse, false, `un ancien document, touché en passant, a bloqué le lot : ${r.message}`);
    });

    cas("un lot de DOCUMENTS seuls passe, sans verdict, même avec un document incomplet", () => {
      rmSync(ici(CODE));
      rmSync(ici(FICHIER_VERDICT));
      writeFileSync(ici(ANCIEN), ancienAvant);
      writeFileSync(ici(SIEN), DOCUMENT_INCOMPLET);
      const r = pousser();
      assert.equal(r.refuse, false, `un lot de documents seuls a été retenu : ${r.message}`);
    });
  } finally {
    execFileSync("git", ["-C", RACINE, "worktree", "remove", "--force", d]);
  }
  else rmSync(d, { recursive: true, force: true });
}

/**
 * **Trouvé le 17 décembre 2026 en éprouvant ce lot**, dans un conteneur du
 * nuage qui n'avait pas encore ses dépendances : le garde-fou importait
 * TypeScript en se chargeant, plantait, et rendait 1. Or Claude Code laisse
 * passer le geste sur tout code autre que 2 : la poussée sur `main` partait
 * sans aucun contrôle. Le garde-fou qui juge le dossier VISÉ fermait déjà la
 * porte dans ce cas (23 septembre 2026) ; celui de la session, non.
 */
cas("sans ses dépendances, le garde-fou FERME la porte vers main au lieu de planter", () => {
  const d = mkdtempSync(path.join(tmpdir(), "atlas-sans-dependances-"));
  try {
    mkdirSync(path.join(d, "scripts"));
    for (const f of readdirSync(__dirname).filter((n) => /^(_.+|garde-fusion-main)\.mjs$/.test(n))) {
      copyFileSync(path.join(__dirname, f), path.join(d, "scripts", f));
    }
    // Si TypeScript se trouve depuis là, ce cas ne mesure rien. La question se
    // pose comme le garde-fou la pose : par un `import`, qui ne lit ni
    // `NODE_PATH` ni les dossiers globaux, contrairement à `require`.
    const trouve = spawnSync(
      "node",
      ["--input-type=module", "-e", "import('typescript').then(() => process.exit(0), () => process.exit(3))"],
      { cwd: path.join(d, "scripts") }
    );
    assert.equal(trouve.status, 3, "TypeScript se trouve depuis le dossier d'essai : il n'est pas sans dépendances");
    const g = (...a: string[]) => execFileSync("git", ["-C", d, ...a], { stdio: "ignore" });
    g("init", "-q", "-b", "lot");
    // Un écran : il s'affiche, donc le garde lit ses tirets, donc il a besoin de TypeScript.
    mkdirSync(path.join(d, "src", "app", "essai"), { recursive: true });
    writeFileSync(path.join(d, "src/app/essai/page.tsx"), 'export default function P() { return <p>Essai</p>; }\n');
    g("add", "-A");
    // Sans `NODE_PATH` : un `import` ne le lit pas, mais rien ne doit dépendre
    // d'un dossier global de ce poste.
    const env: NodeJS.ProcessEnv = { ...process.env, CLAUDE_PROJECT_DIR: d };
    delete env.NODE_PATH;
    let statut = 0;
    let erreur = "";
    try {
      execFileSync("node", [path.join(d, "scripts", "garde-fusion-main.mjs")], {
        input: JSON.stringify({ tool_name: "Bash", tool_input: { command: "git push origin HEAD:main" } }),
        encoding: "utf8",
        env,
        stdio: ["pipe", "pipe", "pipe"],
      });
    } catch (e) {
      statut = (e as { status?: number }).status ?? -1;
      erreur = (e as { stderr?: string }).stderr ?? "";
    }
    assert.equal(statut, 2, `le garde-fou a rendu ${statut} : Claude Code laisse passer la poussée (${erreur.slice(0, 200)})`);
    assert.match(erreur, /npm ci/, "le refus ne dit pas quoi faire");
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} Le garde-fou de la fusion — ${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
