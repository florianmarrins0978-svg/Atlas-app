import assert from "node:assert/strict";
import { estLeCamion, sansLeCamion } from "../src/lib/camion-hors-du-devis";

// LE CAMION NE VA JAMAIS SUR LE DEVIS.
//
// Sa règle du 5 août 2026 (`docs/EXEMPLE-DICTEE.md` §4), redite le 6 décembre
// 2026 devant son devis dicté sur un compte neuf, où « Camion » portait sa
// ligne « à chiffrer » : *« on avait dit que le camion ne devait jamais
// apparaître sur le devis »*.
//
// Les libellés viennent de ce que la dictée produit vraiment : le modèle
// (« Camion ») et la lecture mot à mot (« on aura besoin d'un camion »,
// « un camion à broyeur », relevés de `analyserDemandeTexte` sur les dictées
// des suites navigateur).

let echecs = 0;
function cas(nom: string, f: () => void) {
  try {
    f();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

console.log("=== Le camion ne va jamais sur le devis ===\n");

cas("le camion dicté, quelle que soit sa tournure, ne va pas sur le devis", () => {
  for (const libelle of ["Camion", "camion", "Camions", "Camionnette", "Camion benne", "Camion d'évacuation", "on aura besoin d'un camion", "un camion"]) {
    assert.equal(estLeCamion(libelle), true, `« ${libelle} » partirait sur le devis`);
  }
});

cas("le broyeur, la mini pelle et la fendeuse gardent leur ligne (sa règle du 21 octobre 2026)", () => {
  for (const libelle of ["Broyeur", "Mini pelle", "une fendeuse", "Nacelle", "Remorque"]) {
    assert.equal(estLeCamion(libelle), false, `« ${libelle} » a été pris pour le camion`);
  }
});

// Le doute garde la ligne : cachée à tort, c'est un engin qu'il ne
// facturerait pas ; montrée à tort, il la voit et la retire.
cas("un camion qui nomme un autre engin garde sa ligne", () => {
  for (const libelle of ["un camion à broyeur", "Camion avec remorque", "Camion grue"]) {
    assert.equal(estLeCamion(libelle), false, `« ${libelle} » emporterait un engin facturable`);
  }
});

cas("un mot qui contient « camion » sans être lui ne compte pas", () => {
  assert.equal(estLeCamion("Décamionnage"), false);
  assert.equal(estLeCamion(""), false);
});

cas("son matériel du 6 décembre : le broyeur reste, le camion part", () => {
  assert.deepEqual(sansLeCamion([{ libelle: "Camion" }, { libelle: "Broyeur" }]), [{ libelle: "Broyeur" }]);
});

console.log(`\nLe camion hors du devis : ${echecs} échec(s).`);
process.exit(echecs > 0 ? 1 : 0);
