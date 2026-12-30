import assert from "node:assert/strict";
import {
  CANAUX,
  NOM_DU_CANAL,
  canalRetenu,
  coordonneeDuCanal,
  estUnCanal,
  parTelephone,
} from "../src/lib/canal-client";
import { canalDevine, canalPourJoindre } from "../src/lib/message-client";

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

// Le SIRET d'une mairie pose son standard et son e-mail (30 décembre 2026) :
// « un téléphone, donc SMS » envoyait son devis vers un fixe.
cas("sans canal convenu : un portable reçoit le SMS, un fixe laisse la place à l'e-mail", () => {
  assert.equal(canalDevine({ telephone: "06 12 34 56 78", email: "a@b.c" }), "sms");
  assert.equal(canalDevine({ telephone: "+33712345678", email: null }), "sms");
  assert.equal(canalDevine({ telephone: "02 48 54 02 61", email: "mairie@valcourt.fr" }), "email", "le SMS vers le standard d'une mairie");
  assert.equal(canalDevine({ telephone: "0948540261", email: "a@b.c" }), "email");
  // Le seul numéro qu'on a, même fixe : rien de mieux à proposer.
  assert.equal(canalDevine({ telephone: "02 48 54 02 61", email: "" }), "sms");
  // Un numéro étranger ne se classe pas : il garde le SMS, comme avant.
  assert.equal(canalDevine({ telephone: "+44 7700 900123", email: "a@b.c" }), "sms");
  assert.equal(canalDevine({ telephone: "", email: "a@b.c" }), "email");
  assert.equal(canalDevine({ telephone: "  ", email: null }), null);
  assert.equal(canalDevine({ telephone: null, email: undefined }), null);
});

// Une seule règle : `canalDevine` ne tranche que là où `canalPourJoindre`
// demande de choisir (un téléphone ET un e-mail), relevé par la revue du lot.
cas("deviner ne contredit jamais la règle de l'envoi : il ne tranche que là où elle laisse choisir", () => {
  const numeros = ["06 12 34 56 78", "02 48 54 02 61", "+44 7700 900123", "", null];
  const emails = ["a@b.c", "", null];
  for (const telephone of numeros) for (const email of emails) {
    const joint = canalPourJoindre({ telephone, email });
    const devine = canalDevine({ telephone, email });
    if (joint) assert.equal(devine, joint, `${telephone} ${email}`);
    else assert.equal(devine === null, !(telephone?.trim() && email?.trim()), `${telephone} ${email}`);
  }
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
