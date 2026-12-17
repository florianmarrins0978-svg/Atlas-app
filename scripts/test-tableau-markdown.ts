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
import { casesDuTableau } from "./_tableau-markdown.mjs";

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
    const r = spawnSync(process.execPath, [path.join(RACINE, "scripts", "md-en-page.mjs"), source, sortie], {
      encoding: "utf8",
    });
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

cas("une barre ordinaire coupe toujours la ligne", () => {
  const html = page(["# Essai", "", "| a | b |", "|---|---|", "| un | deux |", ""].join("\n"));
  const corps = html.slice(html.indexOf("<tbody>"), html.indexOf("</tbody>"));
  attendre(compter(corps, /<td>/g) === 2, `2 cases attendues :\n${corps}`);
});

console.log("\n=== La façon de couper, à un seul endroit ===");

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

console.log(echecs === 0 ? "\n✅ Tableaux : aucun échec." : `\n❌ Tableaux : ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
