// Écarter les types qu'une construction a laissés, quand ils décrivent un
// code qui n'existe plus.
//
// **La panne qu'il répare** (`scripts/test-types-perimes.ts` la raconte) :
// chaque construction écrit `<son dossier>/types/validator.ts`, qui importe
// chaque écran du code d'où elle a été bâtie, et `tsconfig.json` inclut les
// types de TOUS les dossiers de construction. Un écran supprimé suffit alors à
// faire échouer toute construction suivante sur « Cannot find module », à
// cause du validateur d'une AUTRE. Sur son espace, la version servie garde ses
// types : neuf jours de constructions ratées, du 6 au 15 décembre 2026.
//
// **Pourquoi effacer est sans risque.** Ces dossiers ne servent qu'au contrôle
// de types : `next start` ne les lit pas, et chaque construction réécrit les
// siens. Un validateur qui nomme un fichier absent ne peut plus rien prouver ;
// il ne peut que faire tomber la construction d'un voisin.
//
// **Pourquoi pas tous les types d'un coup.** Ceux d'une construction en cours,
// dans le même dossier, décrivent l'arbre d'aujourd'hui : les écarter
// retirerait le contrôle des écrans à cette construction-là. On n'écarte donc
// que ce qui nomme un fichier disparu, critère qui ne peut pas viser à tort.
//
// **Pourquoi pas `exclude` dans `tsconfig.json`.** Il retirerait aussi les
// types de la construction en cours, et Next ne vérifierait plus les écrans,
// sans un mot.
//
// Ce qui reste écarté ailleurs, plus largement, et pour une autre raison : le
// banc efface `.next/types` (où personne ne bâtit chez lui) et la batterie son
// propre dossier, avant de le rebâtir (`scripts/banc.mjs`,
// `scripts/verifier-avant-livraison.ts`).

import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

/** Où Next range ses types, dans un dossier de construction. */
const OU_SONT_LES_TYPES = ["types", join("dev", "types"), join("dev", "dev", "types")];

/** `from "./routes.js"`, `import("../../src/app/…/page.js")` : les chemins relatifs, seuls à pointer dans le dépôt. */
const CHEMIN_RELATIF = /(?:\bfrom\s*|\bimport\s*\(\s*)["'](\.{1,2}\/[^"']+)["']/g;

/** Next écrit `page.js` pour un `page.tsx`, `routes.js` pour un `routes.d.ts`. */
const SOURCES = [".ts", ".tsx", ".d.ts", ".mts", ".js", ".jsx", ".mjs"];

export interface TypesPerimes {
  /** Le dossier de types, relatif à la racine du dépôt. */
  dossier: string;
  /** Le premier fichier qu'il nomme et qui n'existe plus, relatif à la racine. */
  manquant: string;
}

function existe(cible: string): boolean {
  const base = cible.replace(/\.(?:js|jsx|mjs)$/, "");
  return existsSync(cible) || SOURCES.some((extension) => existsSync(base + extension));
}

function estAbsent(erreur: unknown): boolean {
  return (erreur as NodeJS.ErrnoException).code === "ENOENT";
}

/**
 * Lit ce qu'un fichier de types nomme. Une construction voisine peut écarter
 * ce même dossier au même instant (les processus de Next chargent chacun la
 * configuration) : un fichier disparu entre-temps ne nomme plus rien.
 */
function cheminsNommes(fichier: string): string[] {
  try {
    return [...readFileSync(fichier, "utf8").matchAll(CHEMIN_RELATIF)].map((m) => m[1]);
  } catch (erreur) {
    if (estAbsent(erreur)) return [];
    throw erreur;
  }
}

function fichiersDeTypes(dossier: string): string[] {
  try {
    return readdirSync(dossier, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts"));
  } catch (erreur) {
    if (estAbsent(erreur)) return [];
    throw erreur;
  }
}

function premierManquant(dossier: string): string | null {
  for (const fichier of fichiersDeTypes(dossier)) {
    const complet = join(dossier, fichier);
    for (const chemin of cheminsNommes(complet)) {
      const cible = resolve(dirname(complet), chemin);
      if (!existe(cible)) return cible;
    }
  }
  return null;
}

/** Les dossiers de types qui nomment un fichier disparu, sans rien toucher. */
export function typesPerimes(racine: string): TypesPerimes[] {
  const trouves: TypesPerimes[] = [];
  for (const nom of readdirSync(racine)) {
    if (!nom.startsWith(".next")) continue;
    for (const sous of OU_SONT_LES_TYPES) {
      const dossier = join(racine, nom, sous);
      if (!existsSync(dossier)) continue;
      const manquant = premierManquant(dossier);
      if (manquant) trouves.push({ dossier: relative(racine, dossier), manquant: relative(racine, manquant) });
    }
  }
  return trouves;
}

/** Les écarte, et rend ce qui a été écarté pour que l'appelant le dise. */
export function effacerLesTypesPerimes(racine: string): TypesPerimes[] {
  const trouves = typesPerimes(racine);
  for (const { dossier } of trouves) rmSync(join(racine, dossier), { recursive: true, force: true });
  return trouves;
}

/** La ligne qui le dit, dans le journal de la construction ou du contrôle. */
export function phraseDesTypesEcartes({ dossier, manquant }: TypesPerimes): string {
  return `Types périmés écartés : ${dossier} (ils nommaient ${manquant}, qui n'existe plus).`;
}
