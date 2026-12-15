// Les types laissés par une AUTRE construction, quand ils nomment un écran
// disparu, s'écartent avant tout contrôle de types.
//
// **Ce contrôle existe à cause d'une panne qui a duré neuf jours chez le
// patron.** Le 6 décembre 2026, un écran est supprimé
// (`src/app/double-verification/page.tsx`). Le 10, la fiche de son espace dit
// « Code SERVI : ccfbdd5 (4 décembre) » et « LA CONSTRUCTION A ÉCHOUÉ » : son
// banc servait la version lente, et chaque allumage rebâtissait pour rien.
//
// La racine : chaque construction écrit `<son dossier>/types/validator.ts`,
// qui fait `import("../../src/app/…/page.js")` pour CHAQUE écran du code d'où
// elle a été bâtie. `tsconfig.json` inclut les types de tous les dossiers de
// construction (Next les y remet seul). Le banc bâtit dans
// `.next-batie-neuve` pendant que `.next-batie`, la version servie, garde les
// types d'avant : dès qu'un écran disparaît, le contrôle de types de TOUTE
// construction suivante lit ce validateur et rend « Cannot find module ». La
// construction échoue, `.next-batie` reste l'ancienne, et l'échec se répète à
// chaque allumage, pour toujours.
//
// Reproduit ici le 15 décembre 2026, dans les deux sens : `tsc --noEmit` et
// `next build` rouges sur un arbre intact, avec un `.next/types` bâti sur une
// autre branche ; verts une fois ce dossier écarté.
//
// Le correctif vit dans `scripts/_types-perimes.ts`, appelé par
// `next.config.ts` (toute commande `next`) et par `npm run typecheck`.

import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { effacerLesTypesPerimes, typesPerimes } from "./_types-perimes";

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

function poser(racine: string, chemin: string, texte = "") {
  const complet = join(racine, chemin);
  mkdirSync(dirname(complet), { recursive: true });
  writeFileSync(complet, texte);
}

/** Un validateur tel que Next l'écrit : un `import()` par écran, plus ses routes. */
function validateur(remonte: string, ecrans: string[]): string {
  return [
    'import type { AppRoutes } from "./routes.js"',
    'import type { NextRequest } from "next/server.js"',
    ...ecrans.map((e) => `  const handler = {} as typeof import("${remonte}src/app/${e}.js")`),
  ].join("\n");
}

/** Un dépôt miniature : deux écrans vivants, un dossier par cas. */
function depot(): string {
  const racine = mkdtempSync(join(tmpdir(), "types-perimes-"));
  poser(racine, "src/app/garde/page.tsx");
  poser(racine, "src/app/api/route.ts");
  // Bâti sur un arbre où « partie » existait encore : périmé.
  poser(racine, ".next-batie/types/validator.ts", validateur("../../", ["garde/page", "partie/page"]));
  poser(racine, ".next-batie/types/routes.d.ts");
  // Bâti sur l'arbre d'aujourd'hui : il reste.
  poser(racine, ".next-batie-neuve/types/validator.ts", validateur("../../", ["garde/page", "api/route"]));
  poser(racine, ".next-batie-neuve/types/routes.d.ts");
  // Les types du serveur de développement remontent d'un étage de plus.
  poser(racine, ".next/dev/types/validator.ts", validateur("../../../", ["partie/page"]));
  poser(racine, ".next/dev/types/routes.d.ts");
  // Un dossier qui n'est pas une construction : on n'y touche jamais.
  poser(racine, "autre/types/validator.ts", validateur("../../", ["partie/page"]));
  return racine;
}

console.log("=== Les types d'une autre construction ne font plus tomber la nôtre ===");

cas("un validateur qui nomme un écran disparu est périmé, avec l'écran qui manque", () => {
  const racine = depot();
  try {
    const trouves = typesPerimes(racine);
    assert.deepEqual(
      trouves.map((t) => t.dossier).sort(),
      [join(".next-batie", "types"), join(".next", "dev", "types")],
      "seuls les deux validateurs qui nomment « partie » sont périmés"
    );
    const batie = trouves.find((t) => t.dossier === join(".next-batie", "types"));
    assert.equal(batie?.manquant, join("src", "app", "partie", "page.js"), "le message nomme l'écran disparu");
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

cas("les écarter laisse les types à jour et ce qui n'est pas une construction", () => {
  const racine = depot();
  try {
    const ecartes = effacerLesTypesPerimes(racine);
    assert.equal(ecartes.length, 2);
    assert.ok(!existsSync(join(racine, ".next-batie/types")), ".next-batie/types est écarté");
    assert.ok(!existsSync(join(racine, ".next/dev/types")), ".next/dev/types est écarté");
    assert.ok(existsSync(join(racine, ".next-batie-neuve/types/validator.ts")), "les types à jour restent");
    assert.ok(existsSync(join(racine, "autre/types/validator.ts")), "un dossier hors construction reste");
    assert.deepEqual(typesPerimes(racine), [], "plus rien de périmé");
    assert.deepEqual(effacerLesTypesPerimes(racine), [], "une seconde fois ne fait rien");
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

cas("un validateur dont les routes manquent est périmé aussi", () => {
  const racine = mkdtempSync(join(tmpdir(), "types-perimes-"));
  try {
    poser(racine, "src/app/garde/page.tsx");
    poser(racine, ".next-verification/types/validator.ts", validateur("../../", ["garde/page"]));
    assert.deepEqual(
      typesPerimes(racine).map((t) => t.manquant),
      [join(".next-verification", "types", "routes.js")]
    );
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

cas("un dépôt sans construction ne rend rien", () => {
  const racine = mkdtempSync(join(tmpdir(), "types-perimes-"));
  try {
    poser(racine, "src/app/garde/page.tsx");
    assert.deepEqual(typesPerimes(racine), []);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});

// Les deux portes par où passe un contrôle de types. Les retirer rouvrirait la
// panne en silence : elle ne se reverrait que chez lui, au prochain écran
// supprimé.
cas("toute commande next écarte les types périmés (next.config.ts)", () => {
  const config = readFileSync("next.config.ts", "utf8");
  assert.match(config, /from "\.\/scripts\/_types-perimes"/, "next.config.ts n'importe plus l'outil");
  assert.match(config, /effacerLesTypesPerimes\(/, "next.config.ts ne l'appelle plus");
});

cas("npm run typecheck les écarte avant tsc", () => {
  const paquet = JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string> };
  assert.match(
    paquet.scripts.typecheck,
    /scripts\/effacer-types-perimes\.ts && tsc --noEmit$/,
    "« typecheck » doit écarter les types périmés AVANT tsc, sans quoi un écran supprimé le rend rouge pour toujours"
  );
});

if (echecs) {
  console.log(`\n${echecs} cas en échec.`);
  process.exit(1);
}
console.log("\nTout est vert.");
