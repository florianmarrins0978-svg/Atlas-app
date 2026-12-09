// La nature d'une absence : sans base de données.

import assert from "node:assert/strict";
import { compteTravaille, LIBELLE_NATURE, natureLue, NATURES_ABSENCE, NATURES_AU_CHOIX, phraseDuCompte } from "../src/lib/nature-absence";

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

console.log("=== La nature d'une absence ===");

essai("sept natures, chacune avec son mot ; six au choix, l'école se dit ailleurs", () => {
  assert.equal(NATURES_ABSENCE.length, 7);
  for (const n of NATURES_ABSENCE) assert.ok(LIBELLE_NATURE[n]);
  // « École » naît dans la fiche de l'apprenti (migration 0224) : la proposer
  // parmi les motifs d'une absence ordinaire ferait compter travaillé un
  // jour qui ne l'est pas.
  assert.deepEqual([...NATURES_AU_CHOIX], ["conge", "maladie", "sans_solde", "deplacement", "formation", "autre"]);
});

essai("un déplacement, une formation et l'école comptent travaillés, rien d'autre", () => {
  assert.equal(compteTravaille("deplacement"), true);
  assert.equal(compteTravaille("formation"), true);
  // Le temps au CFA est du temps de travail (L6222-24).
  assert.equal(compteTravaille("ecole"), true);
  for (const n of ["conge", "maladie", "sans_solde", "autre"] as const) assert.equal(compteTravaille(n), false);
  // Sans nature : absent. Un jour payé à tort ne se verrait jamais.
  assert.equal(compteTravaille(null), false);
});

essai("une valeur inconnue ne devient pas une nature", () => {
  assert.equal(natureLue("conge"), "conge");
  assert.equal(natureLue("vacances"), null);
  assert.equal(natureLue(""), null);
  assert.equal(natureLue(undefined), null);
  assert.equal(natureLue(3), null);
});

essai("la phrase sous les motifs, et rien sans motif", () => {
  assert.equal(phraseDuCompte("formation"), "Compté travaillé.");
  assert.equal(phraseDuCompte("maladie"), "Compté absent.");
  assert.equal(phraseDuCompte(null), null);
});

if (echecs) {
  console.log(`\n❌ ${echecs} échec(s).`);
  process.exit(1);
}
console.log("\n✅ La nature d'une absence se lit juste.");
