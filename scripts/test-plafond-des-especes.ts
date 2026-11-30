import assert from "node:assert/strict";
import { especesAuDelaDuPlafond } from "../src/lib/acomptes-facture";

// PLUS DE 1 000 € EN ESPÈCES — sa planche du 29 novembre 2026
// (`appli/soignee/especes-plafond.html`), validée le soir même.
//
// La loi plafonne à 1 000 € un paiement en espèces d'un client domicilié en
// France, particulier ou entreprise (code monétaire et financier, art. L112-6
// et D112-3 ; service-public, fiche F10999). Deux moyens se combinent « en
// respectant le plafond des espèces » (INC) : ce qui compte, ce sont les
// espèces d'UNE facture, celles déjà reçues comprises. L'avertissement
// n'empêche rien : l'argent est reçu, il se note tel quel.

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

test("1 000 € pile en espèces : rien à dire ; un centime de plus : l'avertissement", () => {
  assert.equal(especesAuDelaDuPlafond("especes", 1000, []), false);
  assert.equal(especesAuDelaDuPlafond("especes", 1000.01, []), true);
  assert.equal(especesAuDelaDuPlafond("especes", 1440, []), true);
});

test("un autre moyen ne dit jamais rien, quel que soit le montant", () => {
  for (const m of ["cheque", "virement", "carte"] as const) assert.equal(especesAuDelaDuPlafond(m, 5000, []), false, m);
});

test("les espèces déjà reçues sur la facture comptent ; les autres moyens non", () => {
  const deja = [
    { moyen: "especes" as const, montant: "600.00" },
    { moyen: "cheque" as const, montant: "800.00" },
  ];
  assert.equal(especesAuDelaDuPlafond("especes", 400, deja), false, "600 + 400 = 1 000 : pile au plafond");
  assert.equal(especesAuDelaDuPlafond("especes", 400.5, deja), true);
  // Un chèque après 600 € d'espèces ne dépasse rien.
  assert.equal(especesAuDelaDuPlafond("cheque", 2000, deja), false);
});

test("un montant pas encore tapé ne dit rien", () => {
  assert.equal(especesAuDelaDuPlafond("especes", null, []), false);
  assert.equal(especesAuDelaDuPlafond("especes", null, [{ moyen: "especes", montant: "1200.00" }]), false);
});

test("les centimes s'additionnent juste : 0,10 + 999,90 ne dépasse pas", () => {
  assert.equal(especesAuDelaDuPlafond("especes", 999.9, [{ moyen: "especes", montant: "0.10" }]), false);
});

console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
if (failed > 0) process.exit(1);
