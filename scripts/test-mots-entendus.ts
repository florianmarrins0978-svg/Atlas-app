// Le juge de `verifier-vocabulaire-dictee.mts` doit savoir dire « mal entendu ».
// Un contrôle qui ne voit jamais rouge ne prouve rien (`CLAUDE.md` §5).
import assert from "node:assert/strict";
import { motEntendu, PHRASES_DU_METIER } from "./_phrases-du-metier";

let echecs = 0;
function essai(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : e}`);
  }
}

essai("« Fautigna » n'est pas photinia, « boulot » n'est pas bouleau", () => {
  assert.equal(motEntendu("Taille de haie de Fautigna, 40 mètres linéaires", "photinia"), "non");
  assert.equal(motEntendu("Abattage au pied d'un boulot de 35 cm", "bouleau"), "non");
});
essai("le mot juste, au pluriel ou en capitale, est entendu", () => {
  assert.equal(motEntendu("Taille de haie de Photinia", "photinia"), "oui");
  assert.equal(motEntendu("Abattage de trois peupliers", "peuplier"), "oui");
  assert.equal(motEntendu("Plantation de cotonéasters", "cotonéaster"), "oui");
});
essai("un mot coupé dans un autre ne compte pas : « if » n'est pas dans « massif »", () => {
  assert.equal(motEntendu("Plantation d'un massif", "if"), "non");
  assert.equal(motEntendu("Taille d'un if", "if"), "oui");
});
essai("un accent manquant se dit à part : il s'afficherait faux", () => {
  assert.equal(motEntendu("Elagage d'un erable", "érable"), "accent");
});
essai("trait d'union, espace et variantes se valent", () => {
  assert.equal(motEntendu("Taille d'une haie de laurier-palme", "laurier palme"), "oui");
  assert.equal(motEntendu("Évacuation en déchèterie", "déchetterie|déchèterie"), "oui");
});
essai("les nombres : « 4 250 », « 4250 » et « 4.250 » se valent, « 425 » non", () => {
  assert.equal(motEntendu("Total 4 250 euros", "4250"), "oui");
  assert.equal(motEntendu("Total 4250 €", "4250"), "oui");
  assert.equal(motEntendu("Total 425 €", "4250"), "non");
  assert.equal(motEntendu("à 9,90 € le mètre", "9,90|9.90|9,9"), "oui");
});
essai("chaque phrase porte ses mots, et chaque mot se trouve dans la phrase telle qu'elle est dite", () => {
  for (const p of PHRASES_DU_METIER) {
    assert.ok(p.mots.length > 0, p.dit);
    for (const m of p.mots) {
      if (/^\d/.test(m.split("|")[0])) continue; // un nombre est dit en lettres
      assert.equal(motEntendu(p.dit, m), "oui", `« ${m} » absent de « ${p.dit} »`);
    }
  }
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} ${7 - echecs} réussi(s), ${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
