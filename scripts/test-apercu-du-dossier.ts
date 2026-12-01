import assert from "node:assert/strict";
import { adresseDeLApercu, adresseDuPdfDeLApercu, demandeDApercu } from "../src/lib/apercu-du-dossier";
import { fichierAccepteParLaVisionneuse } from "../src/lib/visionneuse-pdf";

// VOIR LE DOSSIER AVANT DE L'ARRÊTER (sa planche du 1er décembre 2026). Ce que
// la suite défend, sans base ni navigateur : l'écran et la route du PDF lisent
// la même demande, la visionneuse accepte le PDF de l'aperçu, et une date
// illisible ne compose rien.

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

const relire = (adresse: string) => demandeDApercu(Object.fromEntries(new URL(adresse, "http://x").searchParams));

test("l'adresse de l'aperçu se relit en la même demande, début compris au premier dossier", () => {
  assert.deepEqual(relire(adresseDeLApercu({ du: "2026-02-01", au: "2026-06-30" })), { du: "2026-02-01", au: "2026-06-30" });
  assert.deepEqual(relire(adresseDeLApercu({ du: null, au: "2026-06-30" })), { du: null, au: "2026-06-30" });
});

test("la route du PDF lit la même demande que l'écran", () => {
  const d = { du: "2026-02-01", au: "2026-06-30" };
  assert.deepEqual(relire(adresseDuPdfDeLApercu(d)), d);
});

test("la visionneuse accepte le PDF de l'aperçu", () => {
  const f = adresseDuPdfDeLApercu({ du: null, au: "2026-06-30" });
  assert.equal(fichierAccepteParLaVisionneuse(f), f);
});

test("une date illisible ne compose rien", () => {
  assert.equal(demandeDApercu({}), null);
  assert.equal(demandeDApercu({ au: "30/06/2026" }), null);
  assert.equal(demandeDApercu({ au: "2026-06-30", du: "hier" }), null);
  assert.equal(demandeDApercu({ au: ["2026-06-30"] }), null);
});

console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
if (failed > 0) process.exit(1);
