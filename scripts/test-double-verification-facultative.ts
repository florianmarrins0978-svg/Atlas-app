// LA DOUBLE VÉRIFICATION EST FACULTATIVE : elle ne s'allume que depuis Réglages.
//
// **Sa demande du 6 décembre 2026 :** *« une fois dans l'appli, si on coche la
// double vérification, faut qu'elle apparaisse ; mais là tu crées ton compte,
// il la demande d'office, et impossible de rentrer dans l'appli sans ! »*
//
// Jusque-là, en production réelle, `getCurrentCtx` renvoyait le patron et la
// facturation à `/double-verification` tant qu'ils ne l'avaient pas activée
// (sa réponse « A » du 30 septembre). Un compte neuf ne pouvait donc rien voir
// de Cause avant d'avoir installé une appli d'authentification.
//
// Ce que la suite fixe, sur le code tel qu'il est servi (aucune de ces règles
// ne s'éprouvait dans la batterie, qui sert le profil banc où l'obligation
// dormait déjà) :
//   1. le contexte de session ne renvoie jamais vers une activation forcée ;
//   2. l'écran d'activation forcée n'existe plus ;
//   3. aucun rôle n'empêche de l'éteindre une fois allumée.
// Le code reste exigé à la connexion pour qui l'a allumée : c'est
// `test-double-verification-db.ts` qui le tient.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const RACINE = join(__dirname, "..");
const lire = (f: string) => readFileSync(join(RACINE, f), "utf8");
const sansCommentaires = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

let echecs = 0;
function essai(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

console.log("=== La double vérification est facultative ===\n");

essai("le contexte de session ne force aucune activation", () => {
  const source = sansCommentaires(lire("src/server/session-ctx.ts"));
  // Mémorisée par requête depuis le 7 décembre 2026 (`cache()` de React) :
  // la fonction se déclare alors dans l'appel, sous le même nom.
  assert.ok(
    /export const getCurrentCtx\s*=\s*cache\(async function getCurrentCtx\s*\(/.test(source),
    "getCurrentCtx introuvable : la suite ne mesure plus rien"
  );
  assert.equal(/double-verification/.test(source), false, "session-ctx.ts parle encore de double vérification : un compte neuf y serait renvoyé");
});

essai("l'écran d'activation forcée n'existe plus", () => {
  assert.equal(existsSync(join(RACINE, "src/app/double-verification")), false, "src/app/double-verification existe encore");
});

essai("aucun rôle n'empêche de l'éteindre", () => {
  const actions = sansCommentaires(lire("src/app/reglages/connexion/double-verification-actions.ts"));
  assert.ok(/export async function desactiverAction/.test(actions), "desactiverAction introuvable : la suite ne mesure plus rien");
  assert.equal(/obligatoire/i.test(actions), false, "l'action de désactivation refuse encore selon le rôle");
  const ecran = sansCommentaires(lire("src/app/reglages/connexion/SectionDoubleVerification.tsx"));
  assert.equal(/obligatoire/i.test(ecran), false, "l'interrupteur se verrouille encore selon le rôle");
});

essai("la règle d'obligation a disparu des règles pures", () => {
  assert.equal(/doubleVerificationObligatoire/.test(lire("src/lib/double-verification.ts")), false);
});

console.log(`\n${echecs === 0 ? "Tout est vert." : `${echecs} échec(s).`}`);
process.exit(echecs === 0 ? 0 : 1);
