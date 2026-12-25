// Ce que l'IA a lu sur le calendrier du CFA : sans base, sans clé d'IA
// (`src/lib/calendrier-ecole-lu.ts`). Sa planche du 9 décembre 2026
// (`appli/soignee/apprentie-ecole.html`).
//
// L'appel au fournisseur, lui, ne s'éprouve pas ici : aucune clé sur ce poste.
// Ce qui se tient, c'est que rien de faux ni d'inventé ne sorte de sa réponse.

import assert from "node:assert/strict";
import { AUCUNE_PERIODE_LUE, lireReponseCalendrierEcole } from "../src/lib/calendrier-ecole-lu";
import { lendemain } from "../src/lib/jours-d-ecole";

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

console.log("=== Ce que Cause lit sur le calendrier de l'école ===");

essai("une réponse juste donne ses périodes, triées, même entourée de phrases", () => {
  const r = lireReponseCalendrierEcole(
    'Voici : {"periodes":[{"du":"2027-01-11","au":"2027-01-15"},{"du":"2026-12-14","au":"2026-12-18"}]} Bonne journée.'
  );
  assert.deepEqual(r, {
    ok: true,
    periodes: [
      { premierJour: "2026-12-14", dernierJour: "2026-12-18" },
      { premierJour: "2027-01-11", dernierJour: "2027-01-15" },
    ],
  });
});

essai("une date impossible est écartée, jamais corrigée", () => {
  const r = lireReponseCalendrierEcole(
    '{"periodes":[{"du":"2027-02-30","au":"2027-03-02"},{"du":"2027-03-08","au":"2027-03-12"},{"du":"12/04/2027","au":"16/04/2027"}]}'
  );
  assert.deepEqual(r, { ok: true, periodes: [{ premierJour: "2027-03-08", dernierJour: "2027-03-12" }] });
});

essai("une période à l'envers est écartée", () => {
  const r = lireReponseCalendrierEcole(
    '{"periodes":[{"du":"2027-05-14","au":"2027-05-10"},{"du":"2027-05-31","au":"2027-06-04"}]}'
  );
  assert.deepEqual(r, { ok: true, periodes: [{ premierJour: "2027-05-31", dernierJour: "2027-06-04" }] });
});

essai("deux périodes qui se touchent n'en font qu'une, un jour isolé reste", () => {
  const r = lireReponseCalendrierEcole(
    '{"periodes":[{"du":"2027-06-21","au":"2027-06-23"},{"du":"2027-06-24","au":"2027-06-25"},{"du":"2027-07-01","au":"2027-07-01"}]}'
  );
  assert.deepEqual(r, {
    ok: true,
    periodes: [
      { premierJour: "2027-06-21", dernierJour: "2027-06-25" },
      { premierJour: "2027-07-01", dernierJour: "2027-07-01" },
    ],
  });
});

essai("une réponse vide, ou sans rien de lisible, ne rend aucune période", () => {
  assert.deepEqual(lireReponseCalendrierEcole('{"periodes":[]}'), { ok: false, raison: AUCUNE_PERIODE_LUE });
  assert.deepEqual(lireReponseCalendrierEcole('{"periodes":[{"du":null,"au":"2027-01-15"}]}'), {
    ok: false,
    raison: AUCUNE_PERIODE_LUE,
  });
  assert.deepEqual(lireReponseCalendrierEcole(""), { ok: false, raison: AUCUNE_PERIODE_LUE });
  assert.deepEqual(lireReponseCalendrierEcole('{"jours":["2027-01-11"]}'), { ok: false, raison: AUCUNE_PERIODE_LUE });
});

essai("un JSON cassé ne rend rien, sans lever", () => {
  assert.deepEqual(lireReponseCalendrierEcole("je ne sais pas"), { ok: false, raison: AUCUNE_PERIODE_LUE });
  assert.deepEqual(lireReponseCalendrierEcole('{"periodes":[{"du":"2027-01-11",}]'), { ok: false, raison: AUCUNE_PERIODE_LUE });
});

essai("sans limite de période (sa demande du 25 décembre 2026) : soixante-dix lues, soixante-dix rendues, aucune troncature", () => {
  const jours: string[] = [];
  for (let j = "2026-09-01"; jours.length < 70; j = lendemain(lendemain(lendemain(j)))) jours.push(j);
  const r = lireReponseCalendrierEcole(JSON.stringify({ periodes: jours.map((d) => ({ du: d, au: d })) }));
  assert.ok(r.ok);
  assert.equal(r.ok && r.periodes.length, 70);
});

if (echecs) {
  console.log(`\n❌ ${echecs} échec(s).`);
  process.exit(1);
}
console.log("\n✅ Le calendrier de l'école se relit sans rien inventer.");
