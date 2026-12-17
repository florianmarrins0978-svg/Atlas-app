import assert from "node:assert/strict";
import { factureNeeSansDevis, ligneDuDevis } from "../src/lib/bloc-de-la-ligne";

// ═══════════════════════════════════════════════════════════════════════════
// DANS QUEL BLOC UNE LIGNE DE FACTURE TOMBE — la règle, sans base ni écran
// ═══════════════════════════════════════════════════════════════════════════
//
// Elle disait « quelles lignes se corrigent » jusqu'à sa demande du
// 17 décembre 2026 : toute ligne d'une facture en brouillon se corrige
// désormais (`test-travaux-supplementaires-db.ts`). Ce qui reste, et ce que
// cette suite tient, c'est la provenance : l'écran range « Le devis » et
// « En plus » en deux blocs, et le papier aussi.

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

const NEE_DU_DEVIS = { devisId: "d4c1f0e2-0000-4000-8000-000000000001" };
const DIRECTE = { devisId: null };

const DU_DEVIS = { supplement: false };
const SUPPLEMENT = { supplement: true };
const AVANT_LA_COLONNE = { supplement: null };

test("une facture sans devis se reconnaît à son devis NUL, et à rien d'autre", () => {
  assert.equal(factureNeeSansDevis(DIRECTE), true);
  assert.equal(factureNeeSansDevis(NEE_DU_DEVIS), false);
});

test("née d'un devis : ce qui n'a pas été ajouté après lui vient du devis", () => {
  assert.equal(ligneDuDevis(NEE_DU_DEVIS, DU_DEVIS), true);
  assert.equal(ligneDuDevis(NEE_DU_DEVIS, SUPPLEMENT), false, "un travail en plus est rangé dans le devis");
});

test("née d'un devis : une ligne d'AVANT la colonne vient du devis", () => {
  // `null` veut dire « on ne l'a jamais marquée », pas « c'est un supplément ».
  // Une facture d'avant la migration 0082 ne porte que des lignes de devis.
  assert.equal(ligneDuDevis(NEE_DU_DEVIS, AVANT_LA_COLONNE), true);
});

test("faite sans devis : aucune ligne ne vient d'un devis", () => {
  assert.equal(ligneDuDevis(DIRECTE, DU_DEVIS), false, "une facture directe montre un bloc « Le devis »");
  assert.equal(ligneDuDevis(DIRECTE, SUPPLEMENT), false);
  assert.equal(ligneDuDevis(DIRECTE, AVANT_LA_COLONNE), false);
});

console.log(`\n${failed === 0 ? "✅" : "❌"} Bloc de la ligne — ${passed} réussi(s), ${failed} échec(s).`);
process.exit(failed === 0 ? 0 : 1);
