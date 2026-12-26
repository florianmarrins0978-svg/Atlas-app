/**
 * UNE LIGNE DE TABLEAU SE COUPE D'UNE SEULE FAÇON — 17 décembre 2026.
 *
 * Trouvé par la revue des oublis du lot « aucun oubli » : le contrôle du
 * document de retour coupait une ligne de tableau sur les barres non échappées
 * (une barre dans une commande s'écrit `\|`), et `md-en-page.mjs`, qui fait la
 * page que le patron lit sur son téléphone, coupait sur TOUTES les barres. La
 * règle écrite dans `CLAUDE.md` cassait donc la page : des cases en trop, une
 * barre oblique qui traîne, des accents graves bruts. Trois pages déjà
 * publiées l'étaient (`lot-whatsapp`, `doublons-et-rustines`,
 * `page-blanche-au-demarrage`).
 *
 * Ce qui le tient : la page rend une barre échappée comme une barre, dans sa
 * case ; et la façon de couper ne vit qu'à un endroit.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { casesDuTableau, estUneSeparation } from "./_tableau-markdown.mjs";
import { manquesDuDocument, SECTIONS } from "./_document-de-retour.mjs";

const RACINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✅ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ❌ ${nom}\n     ${e instanceof Error ? e.message : String(e)}`);
  }
}
function attendre(vrai: boolean, message: string) {
  if (!vrai) throw new Error(message);
}

/** La page que `md-en-page.mjs` fait d'un document. */
function page(markdown: string): string {
  const dossier = mkdtempSync(path.join(os.tmpdir(), "atlas-tableau-"));
  try {
    const source = path.join(dossier, "essai.md");
    const sortie = path.join(dossier, "essai.html");
    writeFileSync(source, markdown);
    // Une page qui ne rend plus la main est un échec, pas une suite figée :
    // c'est la forme qu'a prise le défaut du 17 décembre 2026.
    const r = spawnSync(process.execPath, [path.join(RACINE, "scripts", "md-en-page.mjs"), source, sortie], {
      encoding: "utf8",
      timeout: 15_000,
    });
    attendre(r.signal === null, `md-en-page ne rend plus la main (arrêté par ${r.signal} au bout de 15 s)`);
    attendre(r.status === 0, `md-en-page a rendu ${r.status} : ${r.stderr}`);
    return readFileSync(sortie, "utf8");
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
}

const compter = (html: string, motif: RegExp) => (html.match(motif) ?? []).length;

console.log("\n=== La page d'un tableau qui porte une barre échappée ===");

cas("une commande avec `\\|` reste dans sa case, et s'affiche comme une barre", () => {
  const html = page(
    [
      "# Essai",
      "",
      "| Liste | Commande | Nombre |",
      "|---|---|---|",
      "| fichiers | `git ls-files \\| wc -l` | 3 |",
      "",
    ].join("\n")
  );
  const corps = html.slice(html.indexOf("<tbody>"), html.indexOf("</tbody>"));
  attendre(compter(corps, /<td>/g) === 3, `3 cases attendues, ${compter(corps, /<td>/g)} rendues :\n${corps}`);
  attendre(corps.includes("<code>git ls-files | wc -l</code>"), `la commande n'est pas rendue entière :\n${corps}`);
  attendre(!corps.includes("\\"), `une barre oblique traîne :\n${corps}`);
});

console.log("\n=== Ce qui est entre accents graves s'affiche tel quel ===");

cas("un astérisque dans du code reste un astérisque, pas un italique", () => {
  // Trouvé par la revue du 26 décembre 2026 : l'horaire `20 * * * *` d'un
  // geste à faire dans la console s'affichait « 20 » suivi de blancs, et
  // quarante pages déjà publiées portaient le même défaut.
  const html = page(["# Essai", "", "Horaire `20 * * * *`, et les fichiers `.env*` et `*.pem`.", ""].join("\n"));
  attendre(html.includes("<code>20 * * * *</code>"), `l'horaire est défiguré :\n${html}`);
  attendre(html.includes("<code>.env*</code>") && html.includes("<code>*.pem</code>"), `les motifs sont défigurés :\n${html}`);
});

cas("hors du code, l'italique, le gras et les liens restent, même autour du code", () => {
  const html = page(["# Essai", "", "*sa parole*, **gras**, [`docs/a.md`](#a) et [lien](#b).", ""].join("\n"));
  attendre(html.includes("<em>sa parole</em>"), `l'italique est perdu :\n${html}`);
  attendre(html.includes("<strong>gras</strong>"), `le gras est perdu :\n${html}`);
  attendre(html.includes('<a href="#a"><code>docs/a.md</code></a>'), `le lien au libellé de code est cassé :\n${html}`);
  attendre(html.includes('<a href="#b">lien</a>'), `le lien est perdu :\n${html}`);
});

cas("une barre ordinaire coupe toujours la ligne", () => {
  const html = page(["# Essai", "", "| a | b |", "|---|---|", "| un | deux |", ""].join("\n"));
  const corps = html.slice(html.indexOf("<tbody>"), html.indexOf("</tbody>"));
  attendre(compter(corps, /<td>/g) === 2, `2 cases attendues :\n${corps}`);
});

cas("une ligne en barres sans ligne de séparation reste du texte, et la page se rend", () => {
  // Trouvé le 17 décembre 2026 : une ligne vide glissée au milieu d'un tableau
  // laissait des lignes en barres qui n'étaient ni un tableau, ni un
  // paragraphe, et la page tournait sans fin. GitHub les rend comme du texte.
  const html = page(["# Essai", "", "Un texte.", "", "| a | b |", ""].join("\n"));
  attendre(html.includes("| a | b |"), `la ligne a disparu de la page`);
  attendre(!html.includes("<table>"), `une ligne sans séparation est devenue un tableau`);
});

cas("un tableau coupé par une ligne vide garde sa première moitié, et rend la suite en texte", () => {
  const html = page(
    ["# Essai", "", "| a | b |", "|---|---|", "| un | deux |", "", "| trois | quatre |", "", "Fin."].join("\n")
  );
  const corps = html.slice(html.indexOf("<tbody>"), html.indexOf("</tbody>"));
  attendre(compter(corps, /<td>/g) === 2, `2 cases attendues dans le tableau :\n${corps}`);
  attendre(html.includes("| trois | quatre |") && html.includes("Fin."), `la suite du document est perdue`);
});

cas("une séparation avec une espace en fin, ou sans barres aux bouts, ouvre le tableau comme sur GitHub", () => {
  // Trouvé par la revue du 17 décembre 2026 : ces deux formes rendaient une
  // bouillie de barres, et sept documents du dépôt en portaient une.
  for (const separation of ["|---|---| ", "---|---", "| :-- | --: |"]) {
    const html = page(["# Essai", "", "| a | b |", separation, "| un | deux |", ""].join("\n"));
    attendre(html.includes("<table>") && compter(html, /<td>/g) === 2, `« ${separation} » n'ouvre pas le tableau`);
  }
});

cas("un trait seul ou une ligne de barres vides n'est pas une séparation", () => {
  for (const ligne of ["---", "| |", "|", "||", ""]) attendre(!estUneSeparation(ligne), `« ${ligne} » pris pour une séparation`);
  for (const ligne of ["|---|", "|:-:|", "---|---", "| --- | --- | "]) attendre(estUneSeparation(ligne), `« ${ligne} » refusé`);
});

console.log("\n=== Où commence un tableau, et la façon de couper, à un seul endroit ===");

cas("le contrôle du document ne compte pas des rangées que la page ne montre pas en tableau", () => {
  // La page et le contrôle lisaient chacun à sa façon où commence un tableau :
  // un inventaire sans ligne de séparation passait le contrôle, rangées
  // comptées, et la page le rendait en texte.
  const sansSeparation = [
    SECTIONS.inventaires,
    "",
    "| Liste | Commande qui l'a tirée du code | Nombre |",
    "| fichiers du lot | `npm run niveau` | 3 |",
  ].join("\n");
  const manques = manquesDuDocument(sansSeparation);
  attendre(
    manques.some((m) => m.includes("n'a aucune liste")),
    `un inventaire sans séparation passe le contrôle : ${JSON.stringify(manques)}`,
  );
});

cas("la page et le contrôle prennent le début d'un tableau au même endroit", () => {
  for (const f of ["md-en-page.mjs", "_document-de-retour.mjs"]) {
    const texte = readFileSync(path.join(RACINE, "scripts", f), "utf8");
    attendre(texte.includes("debutDeTableau(") && texte.includes("estUneRangee("), `${f} n'emploie pas debutDeTableau et estUneRangee`);
  }
});

cas("casesDuTableau coupe sur les barres non échappées, et rend la barre échappée", () => {
  const c = casesDuTableau("| fichiers | `git ls-files \\| wc -l` | 3 |");
  attendre(JSON.stringify(c) === JSON.stringify(["fichiers", "`git ls-files | wc -l`", "3"]), JSON.stringify(c));
});

cas("ni md-en-page ni le contrôle du document ne coupent une ligne à leur façon", () => {
  for (const f of ["md-en-page.mjs", "_document-de-retour.mjs"]) {
    const texte = readFileSync(path.join(RACINE, "scripts", f), "utf8");
    attendre(texte.includes("casesDuTableau"), `${f} n'emploie pas casesDuTableau`);
    attendre(!/\.split\(\s*(?:"\|"|\/\(\?<!\\\\\\\\\)\\\|\/)/.test(texte), `${f} coupe encore une ligne lui-même`);
  }
});

// Trouvé le 21 décembre 2026 en vérifiant les ancres d'une page : 291 pages de
// `docs/` portaient sous chaque titre un « ↑ Sommaire » qui ne menait nulle part.
console.log("\n=== Le retour au sommaire ===");

cas("une page sans sommaire n'offre pas d'y revenir", () => {
  const html = page(["# Essai", "", "## Le verdict", "", "Vert.", "", "## La mesure", "", "Rien.", ""].join("\n"));
  attendre(!html.includes('href="#sommaire"'), "un « ↑ Sommaire » vise une ancre que la page n'a pas");
});

cas("une page avec sommaire y ramène de chaque section, et chaque lien a sa cible", () => {
  const html = page(
    ["# Essai", "", "## Sommaire", "", "1. [Le verdict](#le-verdict)", "", "## Le verdict", "", "Vert.", "", "## La mesure", "", "Rien.", ""].join("\n")
  );
  attendre(compter(html, /href="#sommaire"/g) === 2, `2 retours attendus, ${compter(html, /href="#sommaire"/g)} rendus`);
  const cibles = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const morts = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]).filter((c) => !cibles.has(c));
  attendre(morts.length === 0, `liens sans cible : ${morts.join(", ")}`);
});

console.log(echecs === 0 ? "\n✅ Tableaux : aucun échec." : `\n❌ Tableaux : ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
