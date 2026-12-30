import assert from "node:assert/strict";
import { jourDecale, joursEntre, lendemain, veille } from "../src/lib/jour";
import { JOUR_ZERO_D_EXCEL } from "../src/lib/xlsx";

// **Un jour écrit se décale par une seule règle** (`jourDecale`, `src/lib/jour.ts`) :
// vingt-sept copies du décalage ou de l'écart s'écrivaient à la main dans
// `src` jusqu'au 30 décembre 2026, chacune à sa façon (minuit, midi,
// `Date.UTC`, `86 400 000`). Ce qui suit fixe ce qu'une
// copie aurait pu manquer : la fin du mois, l'année bissextile, le changement
// d'heure, le sens négatif, et que `joursEntre` en soit l'inverse exact.

assert.equal(lendemain("2026-12-31"), "2027-01-01", "la fin de l'année");
assert.equal(veille("2027-01-01"), "2026-12-31", "le début de l'année, à reculons");
assert.equal(lendemain("2028-02-28"), "2028-02-29", "2028 est bissextile");
assert.equal(lendemain("2027-02-28"), "2027-03-01", "2027 ne l'est pas");
// Le passage à l'heure d'été (le 28 mars 2027) et à l'heure d'hiver (le
// 31 octobre 2027) : 23 et 25 heures à Paris, un jour quand même.
assert.equal(lendemain("2027-03-27"), "2027-03-28");
assert.equal(lendemain("2027-03-28"), "2027-03-29");
assert.equal(lendemain("2027-10-30"), "2027-10-31");
assert.equal(lendemain("2027-10-31"), "2027-11-01");
assert.equal(jourDecale("2026-12-30", 0), "2026-12-30", "zéro ne bouge rien");
assert.equal(jourDecale("2026-12-30", -365), "2025-12-30", "un an en arrière");
assert.equal(jourDecale("2026-01-31", 30), "2026-03-02", "par-dessus février");

// L'inverse : décaler de ce qui sépare deux jours retombe sur le second.
for (const [de, a] of [
  ["2026-12-30", "2027-03-28"],
  ["2027-10-31", "2026-01-01"],
  ["2028-02-29", "2028-03-01"],
] as const) {
  assert.equal(jourDecale(de, joursEntre(de, a)), a, `${de} vers ${a}`);
}

// Excel compte les jours depuis son jour zéro : le 1ᵉʳ janvier 1900 est son
// jour 2, et le 30 décembre 2026 son jour 46386 (compté à part par `Date.UTC`).
assert.equal(joursEntre(JOUR_ZERO_D_EXCEL, "1900-01-01"), 2);
assert.equal(joursEntre(JOUR_ZERO_D_EXCEL, "2026-12-30"), 46386);
assert.equal(jourDecale(JOUR_ZERO_D_EXCEL, 46386), "2026-12-30");

console.log("Le jour décalé : vert.");
