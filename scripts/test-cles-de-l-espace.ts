// LES OUTILS DE MESURE PRENNENT SES CLÉS PAR UN SEUL CHEMIN.
//
// Cinq outils (`verifier-ia.ts` et quatre `verifier-*.mts`) recopiaient le même
// chargement de `.env.local`, quatre sous un `catch` qui avalait toute panne.
// Réunis le 21 décembre 2026 dans `chargerLesClesDeLEspace`. Ce qui est tenu
// ici : ce qu'il pose, ce qu'il ne touche pas, et qu'un fichier absent ne lève
// rien. Le tri des lignes lui-même est éprouvé par `test-charger-cles.ts`.
//
// Et les deux défauts trouvés en les réunissant ne reviennent pas : aucun
// outil ne recopie le chargement, et celui qui le prend l'importe en PREMIER.
// Posé après les imports, il arrivait trop tard : `src/server/db/client.ts`
// lit les réglages dès son chargement, et `getEnv` les garde. Les cinq outils
// répondaient « aucune clé » à qui en avait dans `.env.local`.

import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { exigerLesOutils } from "./_outil-requis";
import { chargerLesClesDeLEspace } from "./_cles-de-l-espace";

exigerLesOutils("bash");

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : e}`);
  }
}

const dossier = mkdtempSync(path.join(tmpdir(), "cles-espace-"));
const fichier = path.join(dossier, ".env.local");
const NOMS = ["CLE_ESSAI_POSEE", "CLE_ESSAI_VIDE", "CLE_ESSAI_DEJA_LA"];

try {
  console.log("=== Ses clés, depuis son .env.local ===");

  cas("une clé du fichier arrive dans l'environnement", () => {
    for (const n of NOMS) delete process.env[n];
    writeFileSync(fichier, "CLE_ESSAI_POSEE=sk-essai\n");
    chargerLesClesDeLEspace(fichier);
    assert.equal(process.env.CLE_ESSAI_POSEE, "sk-essai");
  });

  cas("une ligne vide du modèle n'efface pas une clé déjà posée", () => {
    for (const n of NOMS) delete process.env[n];
    process.env.CLE_ESSAI_DEJA_LA = "venue-de-la-plateforme";
    writeFileSync(fichier, "CLE_ESSAI_VIDE=\nCLE_ESSAI_DEJA_LA=\n");
    chargerLesClesDeLEspace(fichier);
    assert.equal(process.env.CLE_ESSAI_DEJA_LA, "venue-de-la-plateforme");
    assert.equal(process.env.CLE_ESSAI_VIDE, undefined);
  });

  cas("hors de son espace, le fichier manque et rien ne lève", () => {
    for (const n of NOMS) delete process.env[n];
    chargerLesClesDeLEspace(path.join(dossier, "absent.env"));
    for (const n of NOMS) assert.equal(process.env[n], undefined, n);
  });
} finally {
  for (const n of NOMS) delete process.env[n];
  rmSync(dossier, { recursive: true, force: true });
}

console.log("\n=== Un seul chemin, pris en premier ===");

const SCRIPTS = path.join(__dirname);
const outils = readdirSync(SCRIPTS).filter((f) => /\.(ts|mts|mjs)$/.test(f));
// Ceux qui lisent `charger-cles.sh` pour l'éprouver, lui, et non pour charger.
const LECTEURS_DU_SCRIPT = ["_cles-de-l-espace.ts", "test-charger-cles.ts", "test-completer-env-local.ts", "test-cles-de-l-espace.ts"];

cas("aucun outil ne recopie le chargement des clés", () => {
  const copies = outils.filter(
    (f) => !LECTEURS_DU_SCRIPT.includes(f) && readFileSync(path.join(SCRIPTS, f), "utf8").includes("charger-cles.sh\"")
  );
  assert.deepEqual(copies, [], `à remplacer par import "./_cles-de-l-espace-posees" : ${copies.join(", ")}`);
});

cas("qui prend ses clés les prend avant tout autre import", () => {
  const IMPORT_DES_CLES = 'import "./_cles-de-l-espace-posees";';
  const preneurs = outils.filter((f) => readFileSync(path.join(SCRIPTS, f), "utf8").split("\n").includes(IMPORT_DES_CLES));
  assert.ok(preneurs.length > 0, "aucun outil ne prend ses clés : le contrôle ne mesure rien");
  const enRetard = preneurs.filter((f) => {
    const premier = readFileSync(path.join(SCRIPTS, f), "utf8").split("\n").find((l) => l.startsWith("import "));
    return premier !== IMPORT_DES_CLES;
  });
  assert.deepEqual(enRetard, [], `ses clés y arriveraient après la lecture des réglages : ${enRetard.join(", ")}`);
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} ${5 - echecs} réussi(s), ${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
