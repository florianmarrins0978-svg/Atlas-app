import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { texteDeLaPage } from "./_texte-page-legale";
import { VERSIONS_DOCUMENTS, type TypeDocumentLegal } from "../src/server/documents-legaux/versions";
import { jourDeLettre } from "../src/lib/jour";
import { EDITEUR } from "../src/lib/attestation-caisse";
import { COURRIEL_DE_CAUSE } from "../src/lib/contact-cause";

/**
 * LES PAGES LÉGALES NE PEUVENT PAS DIVERGER : NI ENTRE ELLES, NI DE CE QU'ELLES RECOPIENT.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **Elles existent en deux exemplaires, comme le script de leur « Retour »
 * (`retour.js`), et c'est imposé par le chemin, pas choisi** : `.github/workflows/pages.yml` ne publie QUE le dossier `appli/` —
 * c'est là qu'il les lit depuis son téléphone —, et Next.js ne sert QUE le
 * dossier `public/` — c'est là que la porte les fait accepter.
 *
 * **Le danger n'est pas la copie, c'est l'écart.** Le jour où l'une des deux est
 * corrigée seule, on fait accepter un texte qui n'est pas celui qu'on publie —
 * et personne ne le voit, parce que les deux pages s'ouvrent normalement.
 *
 * **Ce que cette suite ne fait PAS** : réunir les deux fichiers. Tant que les
 * deux chemins de publication sont ce qu'ils sont, la copie est la seule forme
 * possible ; elle est notée dans `TODO.md`. Ce qui se tient ici, c'est qu'elles
 * restent identiques **au caractère près**.
 *
 * **Et ce qu'une page HTML ne peut pas importer, elle le recopie : cela aussi se
 * tient ici** (sa question du 28 décembre 2026, *« Pas de doublon pas de
 * rustine ? »*). Trois copies vivaient sans lien :
 *   · **l'éditeur**, écrit à la main dans chaque page, quand `EDITEUR`
 *     (`src/lib/attestation-caisse.ts`) et `COURRIEL_DE_CAUSE` le portent : la
 *     tête des conditions générales disait encore qu'il n'existait pas ;
 *   · **le corps de chaque page**, que `versions.ts` fige : rien ne comparait
 *     la page à la dernière version. La tête des conditions générales disait
 *     « Version 0.1 » sur le texte de la version 7, et la politique de
 *     confidentialité en vigueur en base (canevas-2) disait encore « Atlas »
 *     quand la page était corrigée. Le numéro ET la date d'entrée en vigueur
 *     se lisent dans la tête et le pied, comme `versions.ts` les écrit ;
 *   · **les liens**, que rien ne suivait : le pied menait à `essais.html`, que
 *     l'appli ne sert pas, sans retour (sa règle du 24 décembre 2026).
 * La comparaison du corps passe par `texteDeLaPage`, la lecture même qui a
 * fabriqué la version : deux lectures auraient divergé.
 * Une retouche de la tête, du bandeau ou du pied, qui ne sont pas acceptés,
 * ne compte pas pour un changement du texte (le lot des conditions, même jour).
 *
 * **Elle sait échouer** : chaque écart est d'abord fabriqué, et doit être vu.
 */

const RACINE = path.join(__dirname, "..");
const PAGES = ["conditions-utilisation.html", "confidentialite.html"];
// Ce qui existe en deux exemplaires : les pages, et le script de leur « Retour »
// (`retour.js`), qu'elles chargent toutes deux.
const EXEMPLAIRES = [...PAGES, "retour.js"];
// Les pages qui nomment l'éditeur. Celle des mentions légales n'est publiée
// que par `appli/` (le site de vente).
const PAGES_DE_L_EDITEUR = ["conditions-utilisation.html", "confidentialite.html", "vente/mentions-legales-cause.html"];

/** Ce qui manque à une page pour nommer l'éditeur comme le code le nomme. */
function ecartsALEditeur(html: string): string[] {
  const texte = html.replace(/’/g, "'");
  const ecarts = [EDITEUR.nom, EDITEUR.immatriculation, EDITEUR.adresse, COURRIEL_DE_CAUSE]
    .filter((morceau) => !texte.includes(morceau))
    .map((morceau) => `ne dit pas « ${morceau} »`);
  if (/éditeur n'existe pas/i.test(texte)) ecarts.push("dit que l'éditeur n'existe pas");
  return ecarts;
}

/**
 * Les pages fixes dont « Retour » ramène à l'écran quitté, et le chemin de
 * `retour.js` vu d'elles. Un « Retour » sans la classe `retour` garderait sa
 * cible écrite ; une page sans le script, aussi. Les mentions du site de vente
 * n'y sont pas : leur « Retour au site » nomme sa destination, et y mène.
 */
const RETOURS: [string, string][] = [
  ["conditions-utilisation.html", "retour.js"],
  ["confidentialite.html", "retour.js"],
];

function manquesDuRetour(html: string, script: string): string[] {
  const manques: string[] = [];
  if (!html.includes(`<script src="${script}"></script>`)) manques.push(`ne charge pas ${script} : son « Retour » mène à sa cible écrite, pas à l'écran quitté`);
  for (const m of html.matchAll(/<a\b[^>]*>\s*Retour[^<]*<\/a>/g)) {
    if (!/\bclass="[^"]*\bretour\b/.test(m[0])) manques.push(`« ${m[0]} » n'a pas la classe retour : retour.js ne le voit pas`);
  }
  if (!/class="[^"]*\bretour\b/.test(html)) manques.push("aucun lien « Retour »");
  return manques;
}

/** Les liens et les scripts d'une page qui ne mènent nulle part. `existe` dit si un fichier voisin est servi. */
function liensMorts(html: string, existe: (fichier: string) => boolean): string[] {
  return [...html.matchAll(/(?:href|src)="([^"]*)"/g)]
    .map((m) => m[1])
    .filter((cible) => {
      if (cible === "./" || /^(https?:|mailto:)/.test(cible)) return false;
      if (cible.startsWith("#")) return !html.includes(`id="${cible.slice(1)}"`);
      return !existe(cible);
    });
}

/** Ce qui sépare une page légale de la dernière version de son document dans `versions.ts`. */
function ecartsALaVersion(html: string, type: TypeDocumentLegal): string[] {
  const versions = VERSIONS_DOCUMENTS.filter((v) => v.type === type);
  const derniere = versions[versions.length - 1];
  const ecarts: string[] = [];
  const lue = texteDeLaPage(html).trim().split("\n");
  const figee = derniere.contenu.trim().split("\n");
  const ligne = lue.findIndex((l, i) => l !== figee[i]);
  if (ligne >= 0 || lue.length !== figee.length) {
    const i = ligne >= 0 ? ligne : Math.min(lue.length, figee.length);
    ecarts.push(
      `le corps n'est pas la version ${derniere.version} de versions.ts, ligne ${i + 1} :\n` +
        `     la page      : ${(lue[i] ?? "(fin)").slice(0, 110)}\n` +
        `     la version   : ${(figee[i] ?? "(fin)").slice(0, 110)}`
    );
  }
  const attendue = `Version ${derniere.version}, en vigueur le ${derniere.enVigueurLe ? jourDeLettre(derniere.enVigueurLe) : "?"}`;
  const dites = [...html.matchAll(/\bVersion [0-9][\w.-]*,[^.<]*/g)].map((m) => m[0].trim());
  if (dites.length < 2) ecarts.push(`sa tête et son pied ne disent pas « ${attendue} »`);
  for (const d of dites.filter((d) => d !== attendue)) ecarts.push(`dit « ${d} » pour « ${attendue} »`);
  return ecarts;
}

const lire = (dossier: string, page: string) => readFileSync(path.join(RACINE, dossier, page), "utf8");
const servi = (fichier: string) => existsSync(path.join(RACINE, "appli", fichier)) && existsSync(path.join(RACINE, "public", fichier));

/* ── Le contrôle sait échouer (`CLAUDE.md` §5) ─────────────────────────────── */
const cguReelle = lire("appli", "conditions-utilisation.html");
// Chaque page et le document que `versions.ts` fige pour elle.
const FIGEES: [string, TypeDocumentLegal][] = [
  ["conditions-utilisation.html", "cgu"],
  ["confidentialite.html", "confidentialite"],
];
assert.ok(ecartsALEditeur("<p>Florian Martins</p>").length >= 3, "une page qui tait l'adresse, le RCS et le contact passe");
assert.ok(
  ecartsALEditeur(cguReelle + "<li>l’éditeur n’existe pas encore</li>").includes("dit que l'éditeur n'existe pas"),
  "une page qui dit l'éditeur inexistant passe"
);
assert.deepEqual(liensMorts(`<a href="essais.html">`, () => false), ["essais.html"], "un lien vers une page absente passe");
assert.deepEqual(liensMorts(`<script src="retour.js"></script>`, () => false), ["retour.js"], "un script absent passe");
assert.deepEqual(manquesDuRetour(`<a class="retour" href="./">Retour</a><script src="retour.js"></script>`, "retour.js"), [], "une page tenue est refusée");
assert.equal(manquesDuRetour(`<a class="retour" href="./">Retour</a>`, "retour.js").length, 1, "une page sans retour.js passe");
assert.equal(manquesDuRetour(`<a class="retour" href="./">Retour</a> <a href="./">Retour</a><script src="retour.js"></script>`, "retour.js").length, 1, "un « Retour » sans sa classe passe");
assert.equal(manquesDuRetour(`<script src="retour.js"></script>`, "retour.js").length, 1, "une page sans « Retour » passe");
assert.deepEqual(liensMorts(`<a href="#a9">`, () => true), ["#a9"], "une ancre sans sa cible passe");
assert.deepEqual(liensMorts(`<a href="#a9"><h2 id="a9"><a href="./"><a href="https://www.cnil.fr">`, () => false), [], "un lien juste est pris en faute");
assert.ok(
  ecartsALaVersion(cguReelle.replace("Qui édite Cause</h2>", "Qui publie Cause</h2>"), "cgu").some((e) => e.includes("Qui publie Cause")),
  "un mot changé dans le corps accepté passe"
);
assert.ok(
  ecartsALaVersion(cguReelle.replace(/\bVersion [0-9][\w.-]*,/, "Version 0.0.1,"), "cgu").some((e) => e.includes("Version 0.0.1")),
  "une tête qui dit une autre version passe"
);
assert.ok(
  ecartsALaVersion(cguReelle.replace(/(\bVersion [0-9][\w.-]*, en vigueur le )[^.<]*/, "$11er janvier 2020"), "cgu").some((e) => e.includes("1er janvier 2020")),
  "une tête qui dit une autre date passe"
);
// La lecture du corps : un mot changé dans un article est vu, une retouche de
// la tête ou du pied, qu'on n'accepte pas, ne l'est pas.
{
  const page =
    `<header><p class="date">Version 7, en vigueur le 15 janvier 2027</p></header>` +
    `<h2 id="art1"><span class="num">ARTICLE 1</span>Langue</h2><p>La version française fait seule foi.</p>` +
    `<footer><p>Version 7, en vigueur le 15 janvier 2027.</p></footer>`;
  const texte = texteDeLaPage(page);
  assert.notEqual(texteDeLaPage(page.replace("fait seule foi", "fait foi")), texte, "un mot changé dans un article n'est pas vu");
  assert.equal(texteDeLaPage(page.replace("<header>", "<header>Retouche ")), texte, "une retouche de l'en-tête est prise pour un changement du texte accepté");
  assert.equal(texteDeLaPage(page.replace("<footer>", "<footer>Retouche ")), texte, "une retouche du pied est prise pour un changement du texte accepté");
}
console.log("✅ Le contrôle sait échouer : un éditeur tu ou dit inexistant, un lien mort, une ancre sans cible, un mot changé dans le corps accepté, une tête à une autre version ou une autre date sont vus, et une retouche de la tête ou du pied n'est pas prise pour le texte");

/* ── Les deux exemplaires ─────────────────────────────────────────────────── */
let fautes = 0;
let caracteres = 0;

for (const page of EXEMPLAIRES) {
  const publiee = lire("appli", page);
  const servie = lire("public", page);
  caracteres += publiee.length;

  if (publiee === servie) {
    console.log(`✅ ${page} — identique des deux côtés (${publiee.length} caractères)`);
    continue;
  }

  fautes++;
  const a = publiee.split("\n");
  const b = servie.split("\n");
  const ligne = a.findIndex((l, i) => l !== b[i]);
  console.error(`❌ ${page} — les deux exemplaires diffèrent, ligne ${ligne + 1} :`);
  console.error(`   appli/  : ${(a[ligne] ?? "(fin du fichier)").trim().slice(0, 120)}`);
  console.error(`   public/ : ${(b[ligne] ?? "(fin du fichier)").trim().slice(0, 120)}`);
}


// Un contrôle qui mesure zéro ne mesure rien (`CLAUDE.md` §5) : deux fichiers
// vides seraient « identiques », et l'on ferait accepter une page blanche.
assert.ok(caracteres > 20_000, `seulement ${caracteres} caractères lus : les pages légales sont vides ou introuvables`);

/* ── Ce qu'elles recopient ─────────────────────────────────────────────────── */
const ecarts: string[] = [];
for (const page of PAGES_DE_L_EDITEUR) for (const e of ecartsALEditeur(lire("appli", page))) ecarts.push(`${page} : ${e}`);
for (const page of PAGES) for (const l of liensMorts(lire("appli", page), servi)) ecarts.push(`${page} : le lien « ${l} » ne mène nulle part`);
for (const [page, script] of RETOURS) for (const e of manquesDuRetour(lire("appli", page), script)) ecarts.push(`${page} : ${e}`);
for (const [page, type] of FIGEES) for (const e of ecartsALaVersion(lire("appli", page), type)) ecarts.push(`${page} : ${e}`);

for (const e of ecarts) console.error(`❌ ${e}`);
if (ecarts.length === 0) {
  console.log(`✅ ${PAGES_DE_L_EDITEUR.length} pages nomment l'éditeur comme EDITEUR, leurs liens mènent quelque part, et ${FIGEES.length} sont la dernière version de leur document, numéro et date compris`);
}

if (fautes > 0 || ecarts.length > 0) {
  console.error(
    "\nUne page légale dit autre chose que ce qu'elle recopie, ou que son double. " +
      "Corriger la source qui fait foi, puis la page : jamais laisser deux textes vivre. " +
      "Un corps qui n'est plus celui de la version : en poser une nouvelle (scripts/generer-version-legale.ts). " +
      "Un numéro, une date ou un lien faux : corriger la tête ou le pied, qu'on n'accepte pas."
  );
  process.exit(1);
}

console.log(`\n${PAGES.length} pages légales et leur script de retour, ${caracteres} caractères, aucun écart.`);
