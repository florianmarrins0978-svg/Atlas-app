import assert from "node:assert/strict";
import { bornesDeLExercice, exerciceDuJour, finDExerciceEnMots, FINS_DE_MOIS, moisFinValide } from "../src/lib/exercice";

// L'EXERCICE COMPTABLE, sans base : la même règle que `exercice_du_jour`
// (migration 0205), dont `test-migration-0205-base-habitee.ts` éprouve les
// mêmes jours.

let passed = 0;
let failed = 0;
function test(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

test("un exercice se nomme par l'année où il finit (les jours de la suite base)", () => {
  assert.equal(exerciceDuJour("2026-06-30", 6), 2026);
  assert.equal(exerciceDuJour("2026-07-01", 6), 2027);
  assert.equal(exerciceDuJour("2026-12-31", 12), 2026);
  assert.equal(exerciceDuJour("2027-01-01", 12), 2027);
});

test("ses bornes : l'année civile, ou du lendemain de sa fin à sa fin", () => {
  assert.deepEqual(bornesDeLExercice(2026, 12), { du: "2026-01-01", au: "2026-12-31" });
  assert.deepEqual(bornesDeLExercice(2027, 6), { du: "2026-07-01", au: "2027-06-30" });
  assert.deepEqual(bornesDeLExercice(2028, 2), { du: "2027-03-01", au: "2028-02-29" });
});

test("un mois de fin s'écrit de 1 à 12, rien d'autre", () => {
  assert.equal(moisFinValide(6), 6);
  for (const v of [0, 13, 6.5, "6", null, undefined]) assert.equal(moisFinValide(v), null);
});

test("la ligne d'Identité dit la fin en mots, douze mois, décembre par défaut", () => {
  assert.equal(FINS_DE_MOIS.length, 12);
  assert.equal(finDExerciceEnMots(6), "30 juin");
  assert.equal(finDExerciceEnMots(12), "31 décembre");
});

console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
if (failed > 0) process.exit(1);
