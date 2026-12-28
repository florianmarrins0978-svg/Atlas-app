import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { texteDeLaPage } from "./_texte-page-legale";
import { VERSIONS_DOCUMENTS } from "../src/server/documents-legaux/versions";

/**
 * LES DEUX PAGES LÉGALES NE PEUVENT PAS DIVERGER.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **Elles existent en deux exemplaires, et c'est imposé par le chemin, pas
 * choisi** : `.github/workflows/pages.yml` ne publie QUE le dossier `appli/` —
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
 * **Elle sait échouer** : changer un mot dans l'une des quatre la fait rougir en
 * nommant le fichier et la ligne.
 *
 * **Et la page des conditions dit leur dernière version** (28 décembre 2026,
 * plus bas) : son texte, le numéro de son en-tête et de son pied, et des liens
 * qui mènent à une page servie.
 */

const RACINE = path.join(__dirname, "..");
const PAGES = ["conditions-utilisation.html", "confidentialite.html"];

let fautes = 0;
let caracteres = 0;

for (const page of PAGES) {
  const publiee = readFileSync(path.join(RACINE, "appli", page), "utf8");
  const servie = readFileSync(path.join(RACINE, "public", page), "utf8");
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

/*
 * ─── LA PAGE QU'ON LIT EST LE TEXTE QU'ON ACCEPTE ───────────────────────────
 *
 * `generer-version-cgu.ts` promettait que cette suite refuse tout écart entre
 * la page des conditions et leur dernière version de `versions.ts` ; elle ne
 * comparait que `appli/` et `public/` (trouvé le 28 décembre 2026). Et l'en-tête
 * de la page disait encore « Version 0.1, brouillon du 8 septembre 2026 » le
 * jour où la porte faisait accepter la version 7 : rien ne les liait.
 *
 * Le texte se compare par la même lecture que celle qui fabrique une version
 * (`texteDeLaPage`), et le numéro par celui que l'en-tête et le pied annoncent.
 * Changer un mot d'un article sans poser de version nouvelle fait rougir ; une
 * retouche de l'en-tête, du bandeau ou du pied, qui ne sont pas acceptés, non.
 */

/** Les numéros que la page annonce, en tête et au pied. */
function versionsAnnoncees(html: string): string[] {
  return [...html.matchAll(/Version ([\w.-]+), brouillon du /g)].map((m) => m[1]);
}

/**
 * Les liens d'une page vers un fichier voisin qui n'existe pas à côté d'elle.
 * Le pied renvoyait à `essais.html`, que seul `appli/` publie : servie par
 * l'appli, la page menait à une erreur.
 */
function liensMorts(html: string, existe: (nom: string) => boolean): string[] {
  return [...html.matchAll(/href="([^"]*)"/g)]
    .map((m) => m[1])
    .filter((lien) => !/^(?:[a-z]+:|#|\.\/$)/.test(lien))
    .map((lien) => lien.split("#")[0])
    .filter((nom) => !existe(nom));
}

// Le contrôle sait échouer : un en-tête périmé, un lien mort et un mot changé
// dans un article sont vus ; une retouche hors des articles ne l'est pas.
{
  assert.deepEqual(versionsAnnoncees(`<p class="date">Version 0.1, brouillon du 8 septembre 2026</p>`), ["0.1"]);
  assert.deepEqual(liensMorts(`<a href="essais.html">x</a> <a href="./">Retour</a> <a href="#art1">1</a>`, () => false), ["essais.html"]);
  const page =
    `<header><p class="date">Version 7, brouillon du 15 décembre 2026</p></header>` +
    `<h2 id="art1"><span class="num">ARTICLE 1</span>Langue</h2><p>La version française fait seule foi.</p>` +
    `<footer><p>Version 7, brouillon du 15 décembre 2026.</p></footer>`;
  const texte = texteDeLaPage(page);
  assert.notEqual(texteDeLaPage(page.replace("fait seule foi", "fait foi")), texte, "un mot changé dans un article n'est pas vu");
  assert.equal(texteDeLaPage(page.replace("<header>", "<header>Retouche ")), texte, "une retouche de l'en-tête est prise pour un changement du texte accepté");
  assert.equal(texteDeLaPage(page.replace("<footer>", "<footer>Retouche ")), texte, "une retouche du pied est prise pour un changement du texte accepté");
}

const derniere = VERSIONS_DOCUMENTS.filter((v) => v.type === "cgu").at(-1);
assert.ok(derniere, "aucune version de conditions générales dans versions.ts");
const conditions = readFileSync(path.join(RACINE, "public", "conditions-utilisation.html"), "utf8");

if (texteDeLaPage(conditions) !== derniere.contenu) {
  fautes++;
  const a = texteDeLaPage(conditions).split("\n");
  const b = derniere.contenu.split("\n");
  const ligne = a.findIndex((l, i) => l !== b[i]);
  console.error(`❌ conditions-utilisation.html ne dit plus le texte de la version ${derniere.version}, ligne ${ligne + 1} du texte :`);
  console.error(`   la page    : ${(a[ligne] ?? "(fin)").slice(0, 120)}`);
  console.error(`   la version : ${(b[ligne] ?? "(fin)").slice(0, 120)}`);
  console.error("   Une version publiée ne change pas : en poser une nouvelle (scripts/generer-version-cgu.ts).");
} else {
  console.log(`✅ conditions-utilisation.html dit mot pour mot la version ${derniere.version} qu'on fait accepter`);
}

const annoncees = versionsAnnoncees(conditions);
if (annoncees.length !== 2 || annoncees.some((v) => v !== derniere.version)) {
  fautes++;
  console.error(`❌ conditions-utilisation.html annonce « ${annoncees.join(", ") || "rien"} » en tête et au pied ; on fait accepter la version ${derniere.version}`);
} else {
  console.log(`✅ l'en-tête et le pied annoncent la version ${derniere.version}`);
}

for (const page of PAGES) {
  const morts = liensMorts(readFileSync(path.join(RACINE, "public", page), "utf8"), (nom) =>
    existsSync(path.join(RACINE, "public", nom))
  );
  if (morts.length > 0) {
    fautes++;
    console.error(`❌ ${page} renvoie à ${morts.join(", ")}, que l'appli ne sert pas`);
  } else {
    console.log(`✅ ${page} : chaque lien mène à une page servie`);
  }
}

// Un contrôle qui mesure zéro ne mesure rien (`CLAUDE.md` §5) : deux fichiers
// vides seraient « identiques », et l'on ferait accepter une page blanche.
assert.ok(caracteres > 20_000, `seulement ${caracteres} caractères lus : les pages légales sont vides ou introuvables`);

if (fautes > 0) {
  console.error(
    "\nOn fait accepter un texte qui n'est pas celui qu'on publie. Deux exemplaires qui diffèrent : " +
      "recopier celui qui fait foi vers l'autre. Un texte qui n'est plus celui de la version : en poser une " +
      "nouvelle. Un numéro ou un lien faux : corriger l'en-tête ou le pied, qu'on n'accepte pas."
  );
  process.exit(1);
}

console.log(`\n${PAGES.length} pages légales, ${caracteres} caractères, aucun écart.`);
