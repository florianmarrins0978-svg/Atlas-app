import assert from "node:assert/strict";
import { clientChange, clientDuBrouillon, type ClientDeLaFacture, type FicheDuClient } from "../src/lib/client-du-brouillon";

/**
 * LE CLIENT QU'UN BROUILLON DE FACTURE EMPORTERA (`src/lib/client-du-brouillon.ts`).
 *
 * Né le 26 décembre 2026 : un SIRET tapé sur la fiche après la facture créée
 * n'atteignait pas la pièce ; puis la revue du lot a trouvé le brouillon parti
 * en « Mr. » qui aurait reçu le SIRET d'une société.
 */

let reussis = 0;
function ok(nom: string, verifier: () => void) {
  verifier();
  console.log(`  ✓ ${nom}`);
  reussis++;
}

const vide: ClientDeLaFacture = { clientAdresse: null, adresseChantier: null, clientCivilite: null, clientSiret: null };
const fiche: FicheDuClient = {
  adresse: "3 rue du Port, 44000 Nantes",
  adresseChantier: "18 avenue de la Gare, 44000 Nantes",
  civilite: "entreprise",
  siret: "552 100 554 00025",
};

console.log("=== Le client d'un brouillon de facture ===\n");

ok("un brouillon vide prend tout de la fiche", () => {
  assert.deepEqual(clientDuBrouillon(vide, fiche), {
    clientAdresse: fiche.adresse,
    adresseChantier: fiche.adresseChantier,
    clientCivilite: "entreprise",
    clientSiret: "552 100 554 00025",
  });
});

ok("ce que le brouillon porte ne bouge pas : c'est ce que le devis portait", () => {
  const porte: ClientDeLaFacture = {
    clientAdresse: "1 place du Marché, 44400 Rezé",
    adresseChantier: "2 allée des Pins, 44700 Orvault",
    clientCivilite: "entreprise",
    clientSiret: "812 345 678 00021",
  };
  assert.deepEqual(clientDuBrouillon(porte, fiche), porte);
  assert.equal(clientChange(porte, clientDuBrouillon(porte, fiche)), false);
});

ok("une adresse faite d'espaces est vide", () => {
  const r = clientDuBrouillon({ ...vide, clientAdresse: "   " }, fiche);
  assert.equal(r.clientAdresse, fiche.adresse);
});

ok("parti en « Mr. », il prend « Entreprise » AVEC le SIRET de la fiche, jamais l'un sans l'autre", () => {
  const r = clientDuBrouillon({ ...vide, clientCivilite: "mr" }, fiche);
  assert.equal(r.clientSiret, "552 100 554 00025");
  assert.equal(r.clientCivilite, "entreprise");
});

ok("une fiche passée à « Mme » sans SIRET ne change pas « Mr. » : seul le vide se reprend", () => {
  const r = clientDuBrouillon({ ...vide, clientCivilite: "mr" }, { ...fiche, civilite: "mme", siret: null });
  assert.equal(r.clientCivilite, "mr");
  assert.equal(r.clientSiret, null);
});

ok("sans civilité, il prend celle de la fiche, même sans SIRET", () => {
  const r = clientDuBrouillon(vide, { ...fiche, civilite: "public", siret: null });
  assert.equal(r.clientCivilite, "public");
  assert.equal(r.clientSiret, null);
});

ok("un SIRET de la fiche sans civilité garde celle du brouillon", () => {
  const r = clientDuBrouillon({ ...vide, clientCivilite: "entreprise" }, { ...fiche, civilite: null });
  assert.equal(r.clientCivilite, "entreprise");
  assert.equal(r.clientSiret, "552 100 554 00025");
});

ok("sans fiche (chantier sans client), rien ne change", () => {
  assert.deepEqual(clientDuBrouillon(vide, null), vide);
  assert.equal(clientChange(vide, clientDuBrouillon(vide, null)), false);
});

ok("le moindre champ repris se voit, pour que le dépôt l'écrive", () => {
  assert.equal(clientChange(vide, { ...vide, clientSiret: "552 100 554 00025" }), true);
  assert.equal(clientChange(vide, { ...vide, clientCivilite: "mme" }), true);
  assert.equal(clientChange(vide, { ...vide, adresseChantier: "x" }), true);
  assert.equal(clientChange(vide, { ...vide, clientAdresse: "x" }), true);
});

console.log(`\n${reussis} test(s) réussi(s).`);
