// LA DOUBLE VÉRIFICATION OBLIGATOIRE NE DOIT JAMAIS TOURNER EN ROND.
//
// **La panne du 5 décembre 2026, 23 h, au premier soir de app.cause.fr.**
// Safari : « trop de redirections ». L'obligation n'agit qu'en production
// réelle (`doubleVerificationObligatoire`), donc ni la batterie (profil banc)
// ni son espace ne l'avaient jamais jouée. Sur Scaleway, elle s'est allumée :
// `getCurrentCtx` renvoie à `/double-verification`, et CET écran rappelait
// `getCurrentCtx` deux fois avant le sien, par la garde de page et par le rôle
// que lit le gabarit pour la barre d'onglets. Il se renvoyait à lui-même.
//
// La double vérification vient APRÈS les deux étapes du compte (le code reçu,
// les conditions) : celles-ci aussi passent par la garde et le gabarit, et une
// garde qui l'exigerait les renverrait au 2FA, qui les renverrait à elles.
//
// Ce que la suite fixe : tout ce qui se joue AVANT l'écran (la garde, le rôle
// du gabarit) et les écrans des étapes lisent le contexte SANS l'exiger. Ce
// qui lit des données passe par `getCurrentCtx`, qui l'exige toujours : la
// protection reste entière, elle cesse seulement de se rendre inatteignable.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const RACINE = join(__dirname, "..");
const lire = (f: string) => readFileSync(join(RACINE, f), "utf8");

/** Les appels réels, commentaires retirés : `getCurrentCtx(` et pas `getCurrentCtxPourActiver(`. */
function appelleLExigence(source: string): boolean {
  const sansCommentaires = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  return /\bgetCurrentCtx\s*\(/.test(sansCommentaires);
}

/** Le corps d'une fonction exportée, de sa signature à la fonction suivante. */
function corpsDe(source: string, nom: string): string {
  const debut = source.indexOf(`export async function ${nom}`);
  assert.ok(debut >= 0, `${nom} introuvable : la suite ne mesure plus rien`);
  const suite = source.indexOf("\nexport ", debut + 1);
  return source.slice(debut, suite < 0 ? undefined : suite);
}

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

console.log("=== La double vérification obligatoire ne tourne pas en rond ===\n");

essai("la garde de page n'exige pas la double vérification", () => {
  const source = lire("src/server/garde-page.ts");
  assert.ok(/getCurrentCtxPourActiver\s*\(/.test(source), "la garde ne lit plus de contexte : la suite ne mesure plus rien");
  assert.equal(appelleLExigence(source), false, "garderLaPage appelle getCurrentCtx : /double-verification se renvoie à lui-même");
});

essai("le rôle lu par le gabarit n'exige pas la double vérification", () => {
  const corps = corpsDe(lire("src/server/autorisation.ts"), "roleDeLaSession");
  assert.ok(/getCurrentCtxPourActiver\s*\(/.test(corps), "roleDeLaSession ne lit plus de contexte : la suite ne mesure plus rien");
  assert.equal(appelleLExigence(corps), false, "roleDeLaSession appelle getCurrentCtx : le gabarit renvoie /double-verification à lui-même");
});

for (const ecran of [
  "src/app/double-verification/page.tsx",
  "src/app/documents-legaux/page.tsx",
  "src/app/verifier-email/page.tsx",
]) {
  essai(`${ecran} n'exige pas la double vérification`, () => {
    assert.equal(appelleLExigence(lire(ecran)), false, `${ecran} appelle getCurrentCtx : il renverrait au 2FA, qui le renverrait à lui`);
  });
}

console.log(`\n${echecs === 0 ? "Tout est vert." : `${echecs} échec(s).`}`);
process.exit(echecs === 0 ? 0 : 1);
