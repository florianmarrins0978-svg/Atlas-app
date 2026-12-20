// UN NOM DE FONCTION EXPORTÉE, UN SEUL FICHIER : refusé dans la batterie.
//
// **Sa demande du 16 décembre 2026 :** *« je veux que la règle pas de doublons
// et pas de rustines passe en priorité. Pour que chaque session, à chaque fois
// que je demande de corriger quelque chose, même si je n'écris pas de corriger
// à la racine, que ça soit une règle stricte. »*
//
// La règle vivait en prose (`CLAUDE.md` §3) et elle a été violée quatre fois
// en une journée sur la partie fournisseurs, le rappel de la racine sous les
// yeux. Ce contrôle la rend mécanique pour ce qu'une machine sait lire : un
// même nom de fonction exporté par deux fichiers de `src/`.
//
// Il tient aussi les COPIES LOCALES : une fonction non exportée qui porte le
// nom d'une fonction exportée ailleurs. C'est la forme du `montantDeLaLigne`
// recopié en nombres à virgule dans `devis-complet/actions.ts`.
//
// **Les deux dettes du 16 décembre (56 noms exportés en double, 55 noms copiés
// en local) sont dans `_doublons.mjs`**, partagées avec le garde d'écriture. Elle ne peut que baisser : un doublon neuf rougit,
// et un doublon fondu qui n'en sort pas rougit aussi, pour que le compte dise
// vrai lot après lot.
//
// Ce que ce contrôle ne voit pas (une même règle sous deux noms, une fonction
// locale recopiée) est relevé à la main dans `docs/doublons-et-rustines.md`.

import assert from "node:assert/strict";
import path from "node:path";
import {
  DETTE,
  DETTE_LOCALE,
  NOMS_DU_CADRE,
  CE_QU_ON_FAIT,
  fonctionsDe,
  lireSrc,
  doublonsDe,
  copiesLocalesDe,
  ecartsALaDette,
} from "./_doublons.mjs";

const RACINE = path.join(__dirname, "..");

console.log("=== Pas de doublon : un nom de fonction exportée, un seul fichier ===\n");

// ── 1. Le lecteur reconnaît chaque façon d'exporter une fonction ─────────
const ECHANTILLON = `
export function simple(a: string) { return a; }
export async function asynchrone() {}
export function* generateur() {}
export const flechee = (a: number) => a;
export const flecheeAsync = async (a: number) => a;
export const typee: (a: string) => number = (a) => a.length;
export const enExpression = function () {};
export const generique = <T,>(x: T) => x;
export const surDeuxLignes =
  (a: number) =>
    a * 2;
export default function parDefaut() {}
export const TAUX = 0.2;
export const TABLE = { a: 1 };
export const memorisee = memo(function Interne() {});
function locale() {}
const autreLocale = () => 1;
// export function dansUnCommentaire() {}
const gabarit = \`
export function dansUnGabarit() {}
\`;
export { locale as reexportee };
`;
const lu = fonctionsDe(ECHANTILLON, "src/exemple.tsx");
const lus = new Set(lu.exportees);
const ATTENDUS = [
  "simple",
  "asynchrone",
  "generateur",
  "flechee",
  "flecheeAsync",
  "typee",
  "enExpression",
  "generique",
  "surDeuxLignes",
];
for (const nom of ATTENDUS) assert.ok(lus.has(nom), `le lecteur ne voit pas « ${nom} »`);
const IGNORES = ["parDefaut", "TAUX", "TABLE", "memorisee", "locale", "autreLocale", "dansUnCommentaire", "dansUnGabarit", "reexportee"];
for (const nom of IGNORES) assert.ok(!lus.has(nom), `le lecteur prend « ${nom} » pour une fonction exportée`);
console.log(`  ok    ${ATTENDUS.length} formes d'export lues, ${IGNORES.length} formes écartées`);
assert.deepEqual(new Set(lu.locales), new Set(["locale", "autreLocale"]), "le lecteur ne range pas les fonctions locales");
console.log("  ok    les fonctions locales sont lues à part");

// La copie locale : son nom est exporté par un AUTRE fichier.
{
  const exportees = new Map([["montant", ["src/lib/montant.ts"]], ["GET", ["src/app/a/route.ts"]]]);
  const locales = new Map([
    ["montant", ["src/app/actions.ts"]],
    ["seule", ["src/app/b.ts"]],
    ["GET", ["src/app/b.ts"]],
  ]);
  const copies = copiesLocalesDe(exportees, locales);
  assert.deepEqual([...copies.keys()], ["montant"], "une copie locale d'une fonction exportée passe inaperçue");
  assert.deepEqual(copies.get("montant"), ["src/app/actions.ts"]);
}
console.log("  ok    une copie locale d'une fonction exportée ailleurs est vue");

// ── 2. La comparaison à la dette sait rougir dans les trois sens ─────────
{
  const dette = { connu: 2, fondu: 2, baisse: 3 };
  const doublons = new Map([
    ["neuf", ["src/a.ts", "src/b.ts"]],
    ["connu", ["src/a.ts", "src/b.ts", "src/c.ts"]],
    ["baisse", ["src/a.ts", "src/b.ts"]],
  ]);
  const { nouveaux, enTrop, aBaisser } = ecartsALaDette(doublons, dette);
  assert.deepEqual(nouveaux.map((n) => n.nom), ["neuf"], "un doublon neuf passe inaperçu");
  assert.deepEqual(enTrop.map((n) => n.nom), ["connu"], "une copie de plus d'un doublon connu passe inaperçue");
  assert.deepEqual(
    aBaisser.map((n) => n.nom).sort(),
    ["baisse", "fondu"],
    "un doublon fondu reste compté dans la dette : le compte mentirait"
  );
  const stable = ecartsALaDette(new Map([["connu", ["src/a.ts", "src/b.ts"]]]), { connu: 2 });
  assert.equal(stable.nouveaux.length + stable.enTrop.length + stable.aBaisser.length, 0, "la dette telle quelle est accusée");
}
console.log("  ok    un doublon neuf, une copie de plus, une dette à baisser : chacun rougit");

assert.ok(NOMS_DU_CADRE.has("GET") && NOMS_DU_CADRE.has("generateMetadata"), "les noms imposés par Next.js seraient comptés");
assert.equal(
  doublonsDe(new Map([["GET", ["src/app/a/route.ts", "src/app/b/route.ts"]]])).size,
  0,
  "deux routes qui exportent GET sont la convention du cadre, pas un doublon"
);
assert.ok(CE_QU_ON_FAIT.includes("CONCEPT"), "le refus ne dit plus de chercher le concept, pas seulement le nom");
console.log("  ok    les noms imposés par Next.js ne sont pas des doublons");

// ── 3. Le dépôt ──────────────────────────────────────────────────────────
const { exportees, locales } = lireSrc(RACINE);
// Un contrôle qui mesure zéro ne mesure rien (`CLAUDE.md` §5) : si le lecteur
// cassait et ne voyait plus aucune fonction, « aucun doublon » serait un vert
// menteur.
assert.ok(exportees.size > 1000, `seulement ${exportees.size} fonctions exportées lues sous src/ : le lecteur est cassé`);
assert.ok(locales.size > 500, `seulement ${locales.size} fonctions locales lues sous src/ : le lecteur est cassé`);
const doublons = doublonsDe(exportees);
const copies = copiesLocalesDe(exportees, locales);
console.log(
  `\n  ${exportees.size} noms exportés et ${locales.size} noms locaux lus sous src/ : ` +
    `${doublons.size} exportés en double, ${copies.size} copiés en local.`
);

let rouge = false;
function juger(
  sorte: string,
  pluriel: string,
  dette: Record<string, number>,
  constat: Map<string, string[]>,
  fichierDeLaDette: string
) {
  const { nouveaux, enTrop, aBaisser } = ecartsALaDette(constat, dette);
  if (nouveaux.length > 0 || enTrop.length > 0) {
    rouge = true;
    console.error(`\n❌ ${sorte} NEUVE(S) :\n`);
    for (const { nom, fichiers } of nouveaux) {
      console.error(`   ${nom}, dans ${fichiers.length} fichier(s) :`);
      for (const f of fichiers) console.error(`     ${f}`);
      if (sorte.startsWith("Copie")) console.error(`     (exportée par ${(exportees.get(nom) ?? []).join(", ")})`);
    }
    for (const { nom, fichiers, connu } of enTrop) {
      console.error(`   ${nom}, dans ${fichiers.length} fichiers (la dette en connaissait ${connu}) :`);
      for (const f of fichiers) console.error(`     ${f}`);
    }
    console.error(`\n${CE_QU_ON_FAIT}\n`);
  }
  if (aBaisser.length > 0) {
    rouge = true;
    console.error(`\n❌ La dette des ${pluriel} ne dit plus vrai : baisser ces comptes dans scripts/_doublons.mjs (${fichierDeLaDette})\n`);
    for (const { nom, avant, maintenant } of aBaisser) {
      console.error(
        maintenant === 0
          ? `   ${nom} : n'y est plus, le retirer`
          : `   ${nom} : ${avant} fichiers, ${maintenant} maintenant`
      );
    }
  }
}
juger("Doublon exporté", "doublons exportés", DETTE, doublons, "DETTE");
juger("Copie locale", "copies locales", DETTE_LOCALE, copies, "DETTE_LOCALE");
if (rouge) process.exit(1);

const somme = (d: Record<string, number>) => Object.values(d).reduce((s, n) => s + n, 0);
console.log(
  `\n✅ Aucun doublon neuf. Dette : ${Object.keys(DETTE).length} noms exportés en double (${somme(DETTE)} fichiers), ` +
    `${Object.keys(DETTE_LOCALE).length} noms copiés en local (${somme(DETTE_LOCALE)} copies). ` +
    "Le 16 décembre 2026 : 56 et 55."
);
