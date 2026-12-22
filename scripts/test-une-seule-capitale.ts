/**
 * UNE SEULE MAJUSCULE EN TÊTE : `enCapitale` (`src/lib/capitale.ts`).
 *
 * La revue du 20 décembre 2026 a trouvé, sur une ligne de Mon année que le lot
 * venait de toucher, `const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1)`
 * à côté d'`enCapitale`. La recherche du même défaut en a trouvé une
 * quarantaine, dans une trentaine de fichiers, `jour.ts` compris. Une initiale
 * seule (`nom.charAt(0).toUpperCase()`, le rond d'un compte) n'est pas une
 * copie : elle ne recolle pas la suite du mot.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { enCapitale } from "../src/lib/capitale";

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : String(e)}`);
  }
}

console.log("\n=== Une seule majuscule en tête ===\n");

cas("la première lettre seule passe en capitale, le reste ne bouge pas", () => {
  assert.equal(enCapitale("lundi 1ᵉʳ décembre"), "Lundi 1ᵉʳ décembre");
  assert.equal(enCapitale("élagage"), "Élagage");
  assert.equal(enCapitale(""), "");
  assert.equal(enCapitale("déjà Écrit"), "Déjà Écrit");
});

cas("aucune copie : la capitale recollée à la suite du mot ne s'écrit qu'une fois", () => {
  // La première lettre se prend de cinq façons ; `slice(0, 1)` échappait à la
  // garde (`periode-tva.ts`, trouvé par la revue du 21 décembre 2026).
  const motifs = [
    /(?:\.charAt\(0\)|\[0\]\??|\.at\(0\)\??|\.(?:slice|substring|substr)\(0,\s*1\))\.(?:toUpperCase|toLocaleUpperCase|toLowerCase|toLocaleLowerCase)\([^)]*\)\s*\}?\s*(?:\+|\$\{)/g,
  ];
  const fichiers = execFileSync("git", ["ls-files", "src/*.ts", "src/*.tsx"], { encoding: "utf8" })
    .trim()
    .split("\n")
    .filter((f) => f !== "src/lib/capitale.ts" && !f.startsWith("src/app/design/"));
  const trouves: string[] = [];
  for (const f of fichiers) {
    const s = readFileSync(f, "utf8");
    for (const motif of motifs) {
      for (const m of s.matchAll(motif)) trouves.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
    }
  }
  assert.deepEqual(trouves, [], "écrire la capitale par enCapitale, la minuscule par enMinuscule (src/lib/capitale.ts)");
});

console.log(echecs === 0 ? "\nUne seule capitale : vert." : `\n${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
