import assert from "node:assert/strict";
import { attestationDue, CONDITIONS, contenuDeLAttestationDeCaisse, nomDuSignataire, VOLET_1_SIGNE_LE } from "../src/lib/attestation-caisse";

// L'attestation de caisse (sa planche `attestation-de-caisse.html`, validée le
// 30 novembre 2026), sans base : ce qu'elle dit, à qui, et qui la signe.

let echecs = 0;
function cas(nom: string, f: () => void) {
  try { f(); console.log(`  ✓ ${nom}`); }
  catch (e) { echecs++; console.error(`  ✗ ${nom}\n    ${(e as Error).message}`); }
}

cas("elle est due à l'entreprise à la TVA, pas à celle en franchise", () => {
  assert.equal(attestationDue("assujettie"), true);
  assert.equal(attestationDue(null), true, "sans régime dit, le cas qui oblige l'emporte");
  assert.equal(attestationDue("franchise"), false);
});

cas("le volet 1 nomme l'éditeur, son immatriculation, et l'article ; le volet 2 l'entreprise et depuis quand", () => {
  const c = contenuDeLAttestationDeCaisse({ entreprise: "Eden Nature", siret: "123 456 789 00012", adresse: "1 rue X", depuis: "17/11/2026", signataire: "Florian Martins", signeLe: "30/11/2026" });
  assert.match(c.volet1.phrase, /Florian Martins, entrepreneur individuel, nom commercial Cause, RCS Versailles 133 027 037/);
  assert.match(c.volet1.phrase, /3° bis du I de l'article 286 du code général des impôts/);
  assert.match(c.volet2.phrase, /^Eden Nature, SIRET 123 456 789 00012, 1 rue X utilise le logiciel Cause, version de décembre 2026 \(2026\.12\) .* depuis le 17\/11\/2026\.$/);
  assert.equal(c.volet2.signature, "Signé par Florian Martins le 30/11/2026.");
  assert.equal(c.volet2.resume, "Eden Nature utilise Cause pour ses clients particuliers depuis le 17/11/2026.");
  assert.deepEqual(c.volet1.conditions.map((k) => k.titre), ["Inaltérable", "Sécurisé", "Conservé", "Archivé"]);
});

cas("tant que l'éditeur n'a pas signé, le volet 1 ne le prétend pas", () => {
  const c = contenuDeLAttestationDeCaisse({ entreprise: "X", siret: null, adresse: null, depuis: "1/1/2026", signataire: null, signeLe: null });
  assert.equal(c.volet1.signature, VOLET_1_SIGNE_LE ? `Signé par Florian Martins le ${VOLET_1_SIGNE_LE}.` : null);
  assert.equal(c.volet2.signature, null);
  assert.doesNotMatch(c.volet2.phrase, /SIRET/, "un SIRET absent ne s'invente pas");
});

cas("le nom de qui signe se nettoie, et un nom vide ou d'une lettre ne signe rien", () => {
  assert.equal(nomDuSignataire("  Florian   Martins "), "Florian Martins");
  assert.equal(nomDuSignataire("F"), null);
  assert.equal(nomDuSignataire(null), null);
  assert.equal(nomDuSignataire("x".repeat(121)), null);
});

cas("chaque condition se dit en une phrase, sans tiret ni point médian", () => {
  for (const k of CONDITIONS) assert.doesNotMatch(k.phrase, /[—–·]/);
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} Attestation de caisse — ${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
