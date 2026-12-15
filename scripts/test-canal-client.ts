import assert from "node:assert/strict";
import {
  CANAUX,
  NOM_DU_CANAL,
  canalRetenu,
  coordonneeDuCanal,
  estUnCanal,
  parTelephone,
} from "../src/lib/canal-client";

// **WhatsApp, comme le SMS et l'e-mail** — sa demande du 15 décembre 2026 :
// *« Je veux que tout fonctionne du premier coup. Comme avec le SMS ou le mail
// envoyé. »* La liste des canaux et ce qui en découle vivent dans
// `src/lib/canal-client.ts` ; cette suite tient ce que chaque écran et chaque
// refus du serveur en lisent.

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

console.log("=== Les canaux, et WhatsApp parmi eux ===\n");

cas("trois canaux, chacun avec son nom", () => {
  assert.deepEqual(CANAUX, ["sms", "email", "whatsapp"]);
  assert.deepEqual(NOM_DU_CANAL, { sms: "SMS", email: "E-mail", whatsapp: "WhatsApp" });
});

cas("WhatsApp écrit à un numéro, comme le SMS", () => {
  assert.equal(parTelephone("sms"), true);
  assert.equal(parTelephone("whatsapp"), true);
  assert.equal(parTelephone("email"), false);
});

cas("chaque canal prend SA coordonnée, jamais celle de l'autre", () => {
  const client = { telephone: " 0612345678 ", email: "a@b.c" };
  assert.equal(coordonneeDuCanal("whatsapp", client), "0612345678");
  assert.equal(coordonneeDuCanal("sms", client), "0612345678");
  assert.equal(coordonneeDuCanal("email", client), "a@b.c");
  assert.equal(coordonneeDuCanal("whatsapp", { telephone: null, email: "a@b.c" }), "");
});

cas("un canal relu d'ailleurs n'est retenu que s'il existe", () => {
  for (const c of CANAUX) assert.equal(estUnCanal(c), true, c);
  for (const v of ["telegram", "", null, undefined, 3, "WhatsApp"]) assert.equal(estUnCanal(v), false, String(v));
});

cas("un canal choisi sans sa coordonnée ne s'enregistre pas", () => {
  const lesDeux = { telephone: "0612345678", email: "a@b.c" };
  assert.equal(canalRetenu("whatsapp", lesDeux), "whatsapp");
  assert.equal(canalRetenu("sms", lesDeux), "sms");
  assert.equal(canalRetenu("email", lesDeux), "email");
  assert.equal(canalRetenu("whatsapp", { telephone: "", email: "a@b.c" }), undefined);
  assert.equal(canalRetenu("email", { telephone: "0612345678", email: null }), undefined);
  assert.equal(canalRetenu("telegram", lesDeux), undefined);
  assert.equal(canalRetenu(undefined, lesDeux), undefined);
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
