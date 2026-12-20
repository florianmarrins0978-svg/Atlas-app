// LE GARDE DES DOUBLONS PARLE QUAND IL FAUT, ET SE TAIT LE RESTE DU TEMPS.
//
// **Un garde qui parle à tort s'apprend à être ignoré** (`CLAUDE.md` §1 bis).
// Cette suite lui montre donc autant d'écritures à laisser passer qu'à
// signaler : un nom unique, un doublon déjà dans la dette, un fichier hors de
// `src/`, un outil qui n'écrit pas. Elle le joue aussi avec son vrai contrat
// (le JSON reçu sur l'entrée standard), et vérifie qu'il est BRANCHÉ.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { avertissement } from "./garde-doublons.mjs";
import { DETTE } from "./_doublons.mjs";

const DECLENCHEUR = path.join(__dirname, "garde-doublons.mjs");

let echecs = 0;
function cas(nom: string, verifier: () => void) {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n      ${e instanceof Error ? e.message : e}`);
  }
}

// Un `src/` de poche : le garde lit ce qu'on lui montre, pas le dépôt.
const racine = mkdtempSync(path.join(tmpdir(), "garde-doublons-"));
function poser(relatif: string, texte: string) {
  mkdirSync(path.dirname(path.join(racine, relatif)), { recursive: true });
  writeFileSync(path.join(racine, relatif), texte);
}
const NOM_DE_LA_DETTE = "enCentimes";
assert.equal((DETTE as Record<string, number>)[NOM_DE_LA_DETTE], 2, "l'exemple de la dette a changé : choisir un autre nom à deux fichiers");

poser("src/lib/prix.ts", "export function lirePrix(t: string) { return t; }\n");
poser("src/lib/argent.ts", `export const ${NOM_DE_LA_DETTE} = (x: number) => x * 100;\n`);
poser("src/lib/banque.ts", `export function ${NOM_DE_LA_DETTE}(x: number) { return x * 100; }\n`);

console.log("=== Le garde des doublons ===\n");

try {
  cas("une fonction exportée qui existe déjà ailleurs : il parle, et dit où", () => {
    poser("src/app/fournisseurs/actions.ts", "export function lirePrix(t: string) { return t.trim(); }\n");
    const message = avertissement("Write", { file_path: path.join(racine, "src/app/fournisseurs/actions.ts") }, racine);
    assert.ok(message, "le doublon neuf n'a pas été signalé");
    assert.match(message!, /lirePrix/);
    assert.match(message!, /src\/lib\/prix\.ts/, "il ne dit pas où vit l'autre copie");
    assert.match(message!, /CONCEPT/, "il ne rappelle pas de chercher le concept");
    rmSync(path.join(racine, "src/app/fournisseurs/actions.ts"));
  });

  cas("une troisième copie d'un doublon de la dette : il parle", () => {
    poser("src/lib/troisieme.ts", `export function ${NOM_DE_LA_DETTE}(x: number) { return x; }\n`);
    const message = avertissement("Edit", { file_path: "src/lib/troisieme.ts" }, racine);
    assert.ok(message, "une copie de plus d'un doublon connu est passée");
    rmSync(path.join(racine, "src/lib/troisieme.ts"));
  });

  cas("une copie LOCALE d'une fonction exportée ailleurs : il parle", () => {
    // La forme exacte du `montantDeLaLigne` recopié en nombres à virgule dans
    // `devis-complet/actions.ts` : non exporté, donc invisible pour qui ne lit
    // que les exports.
    poser(
      "src/app/devis/actions.ts",
      "function lirePrix(t: string) { return Number(t); }\nexport async function enregistrer() { return lirePrix('1'); }\n"
    );
    const message = avertissement("Edit", { file_path: "src/app/devis/actions.ts" }, racine);
    assert.ok(message, "la copie locale n'a pas été signalée");
    assert.match(message!, /lirePrix \(copie locale\)/);
    assert.match(message!, /src\/lib\/prix\.ts/, "il ne dit pas où vit la fonction exportée");
    rmSync(path.join(racine, "src/app/devis/actions.ts"));
  });

  cas("une retouche dans un doublon déjà dans la dette : il se tait", () => {
    assert.equal(avertissement("Edit", { file_path: "src/lib/argent.ts" }, racine), null);
  });

  cas("des noms que personne d'autre ne porte : il se tait", () => {
    poser("src/lib/unique.ts", "export function seulAuMonde() {}\nfunction aideInterne() {}\n");
    assert.equal(avertissement("Write", { file_path: "src/lib/unique.ts" }, racine), null);
  });

  cas("un fichier hors de src/ : il se tait", () => {
    poser("scripts/outil.ts", "export function lirePrix() {}\n");
    assert.equal(avertissement("Write", { file_path: "scripts/outil.ts" }, racine), null);
  });

  cas("un outil qui n'écrit pas : il se tait", () => {
    assert.equal(avertissement("Read", { file_path: "src/app/fournisseurs/actions.ts" }, racine), null);
  });

  cas("un fichier disparu : il se tait, sans tomber", () => {
    assert.equal(avertissement("Write", { file_path: "src/lib/absent.ts" }, racine), null);
  });

  cas("son vrai contrat : du JSON sur l'entrée standard, du JSON en sortie", () => {
    // Sur le dépôt lui-même : `montant-de-ligne.ts` exporte un nom de la dette,
    // donc le garde doit rendre un objet vide, sans rien écrire d'autre.
    const r = spawnSync(process.execPath, [DECLENCHEUR], {
      input: JSON.stringify({ tool_name: "Edit", tool_input: { file_path: path.join(__dirname, "..", "src/lib/montant-de-ligne.ts") } }),
      encoding: "utf8",
    });
    assert.equal(r.status, 0, `il sort en erreur : ${r.stderr}`);
    assert.deepEqual(JSON.parse(r.stdout), {});
    const illisible = spawnSync(process.execPath, [DECLENCHEUR], { input: "pas du json", encoding: "utf8" });
    assert.equal(illisible.status, 0, "une entrée illisible le fait tomber, et gênerait la session");
    assert.deepEqual(JSON.parse(illisible.stdout), {});
  });

  cas("il est BRANCHÉ après chaque écriture", () => {
    const reglages = JSON.parse(readFileSync(path.join(__dirname, "..", ".claude", "settings.json"), "utf8"));
    const apres = (reglages.hooks?.PostToolUse ?? []) as { matcher?: string; hooks?: { command?: string }[] }[];
    const branche = apres.find((h) => h.hooks?.some((x) => x.command?.includes("garde-doublons.mjs")));
    assert.ok(branche, "`.claude/settings.json` ne l'appelle pas en PostToolUse : le script serait juste, et muet");
    for (const outil of ["Write", "Edit"]) {
      assert.ok(new RegExp(`\\b${outil}\\b`).test(branche!.matcher ?? ""), `il n'écoute pas ${outil}`);
    }
  });
} finally {
  rmSync(racine, { recursive: true, force: true });
}

console.log(echecs === 0 ? "\n✅ Le garde des doublons parle à propos." : `\n❌ ${echecs} cas en échec.`);
process.exit(echecs === 0 ? 0 : 1);
