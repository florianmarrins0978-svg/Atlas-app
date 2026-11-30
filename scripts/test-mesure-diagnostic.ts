/**
 * La règle qui classe chaque réponse de la mesure du diagnostic.
 *
 *   npx tsx scripts/test-mesure-diagnostic.ts
 *
 * Sans base ni modèle. Le cas qui compte le plus est le dernier : une mesure
 * qui n'a rien vu ne doit jamais se déclarer livrable.
 */
import assert from "node:assert/strict";
import { bilanDe, moisDeMesure, verdictDe } from "./_mesure-diagnostic";

let echecs = 0;
function cas(nom: string, verifier: () => void): void {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

console.log("\n=== Mesure du diagnostic : la règle ===\n");

cas("la bonne fiche rendue est juste", () => {
  assert.equal(verdictDe("bombyx-disparate", { type: "rendu", ficheCode: "bombyx-disparate" }), "juste");
});

cas("une autre fiche rendue est FAUSSE", () => {
  assert.equal(verdictDe("bombyx-disparate", { type: "rendu", ficheCode: "processionnaire-chene" }), "faux");
});

cas("une photo complémentaire demandée est prudente", () => {
  assert.equal(verdictDe("bombyx-disparate", { type: "complement" }), "prudent");
});

cas("« je ne sais pas » est prudent", () => {
  assert.equal(verdictDe("bombyx-disparate", { type: "inconclusif" }), "prudent");
});

cas("un fournisseur muet est une panne, pas une prudence", () => {
  assert.equal(verdictDe("bombyx-disparate", { type: "echoue" }), "panne");
});

cas("une seule réponse fausse rend la mesure non livrable", () => {
  const b = bilanDe([
    { verdict: "juste", dansLesPistes: true },
    { verdict: "prudent", dansLesPistes: true },
    { verdict: "faux", dansLesPistes: false },
  ]);
  assert.equal(b.faux, 1);
  assert.equal(b.livrable, false);
});

cas("une panne rend la mesure non livrable", () => {
  assert.equal(bilanDe([{ verdict: "juste", dansLesPistes: true }, { verdict: "panne", dansLesPistes: false }]).livrable, false);
});

cas("juste et prudent seulement : livrable", () => {
  const b = bilanDe([
    { verdict: "juste", dansLesPistes: true },
    { verdict: "prudent", dansLesPistes: false },
  ]);
  assert.equal(b.livrable, true);
  assert.equal(b.dansLesPistes, 1);
});

cas("RIEN de mesuré n'est jamais livrable", () => {
  assert.equal(bilanDe([]).livrable, false);
});

cas("le mois de mesure suit le début de la période, sinon juin", () => {
  assert.equal(moisDeMesure(9), 9);
  assert.equal(moisDeMesure(null), 6);
  assert.equal(moisDeMesure(0), 6);
});

console.log(echecs === 0 ? "\n✅ La règle de la mesure tient.\n" : `\n❌ ${echecs} cas en échec.\n`);
process.exit(echecs === 0 ? 0 : 1);
