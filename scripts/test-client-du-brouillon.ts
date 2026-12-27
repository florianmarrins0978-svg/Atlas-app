import assert from "node:assert/strict";
import { clientChange, clientDuBrouillon, type ClientDeLaFacture, type FicheDuClient } from "../src/lib/client-du-brouillon";

/**
 * LE CLIENT QU'UN BROUILLON DE FACTURE EMPORTERA (`src/lib/client-du-brouillon.ts`).
 *
 * Né le 26 décembre 2026 : un SIRET tapé sur la fiche après la facture créée
 * n'atteignait pas la pièce ; puis la revue du lot a trouvé le brouillon parti
 * en « Mr. » qui aurait reçu le SIRET d'une société. Le 27 décembre 2026, la
 * case « À l'étranger » de la fiche (sa réponse A), que le brouillon suit ;
 * puis sa règle : *« Un client particulier n'a pas de siret seulement une
 * entreprise »*, et sans civilité, c'est le nom qui le dit.
 */

let reussis = 0;
function ok(nom: string, verifier: () => void) {
  verifier();
  console.log(`  ✓ ${nom}`);
  reussis++;
}

const vide: ClientDeLaFacture = { clientNom: "Ribault", clientAdresse: null, adresseChantier: null, clientCivilite: null, clientSiret: null, clientALEtranger: null };
const fiche: FicheDuClient = {
  nom: "Ribault",
  adresse: "3 rue du Port, 44000 Nantes",
  adresseChantier: "18 avenue de la Gare, 44000 Nantes",
  civilite: "entreprise",
  siret: "552 100 554 00025",
  aLEtranger: null,
};

console.log("=== Le client d'un brouillon de facture ===\n");

ok("un brouillon vide prend tout de la fiche", () => {
  assert.deepEqual(clientDuBrouillon(vide, fiche), {
    clientNom: "Ribault",
    clientAdresse: fiche.adresse,
    adresseChantier: fiche.adresseChantier,
    clientCivilite: "entreprise",
    clientSiret: "552 100 554 00025",
    clientALEtranger: null,
  });
});

ok("ce que le brouillon porte ne bouge pas : c'est ce que le devis portait", () => {
  const porte: ClientDeLaFacture = {
    clientNom: "Jardins Ribault",
    clientAdresse: "1 place du Marché, 44400 Rezé",
    adresseChantier: "2 allée des Pins, 44700 Orvault",
    clientCivilite: "entreprise",
    clientSiret: "812 345 678 00021",
    clientALEtranger: null,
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

// Sa règle du 27 décembre 2026 : une civilité retirée laissait partir le SIRET
// resté sur la fiche, sous le nom d'une personne.
ok("une fiche sans civilité : son nom dit si son SIRET vaut, et le brouillon garde sa civilité", () => {
  const personne = clientDuBrouillon({ ...vide, clientCivilite: "entreprise" }, { ...fiche, civilite: null });
  assert.equal(personne.clientCivilite, "entreprise");
  assert.equal(personne.clientSiret, null, "le SIRET d'une fiche « Ribault » sans civilité part sur la pièce");
  const societe = clientDuBrouillon({ ...vide, clientCivilite: "entreprise" }, { ...fiche, nom: "SARL Ribault", civilite: null });
  assert.equal(societe.clientCivilite, "entreprise");
  assert.equal(societe.clientSiret, "552 100 554 00025");
});

ok("un brouillon sans civilité ne garde son SIRET que sous un nom de société ou de collectivité", () => {
  const avecSiret = { ...vide, clientSiret: "812 345 678 00021" };
  assert.equal(clientDuBrouillon({ ...avecSiret, clientNom: "Jean Morel" }, null).clientSiret, null, "« Mr. Jean Morel » porte un SIRET");
  assert.equal(clientDuBrouillon({ ...avecSiret, clientNom: "SARL Les Tilleuls" }, null).clientSiret, "812 345 678 00021");
  assert.equal(clientDuBrouillon({ ...avecSiret, clientNom: "Mairie de Rezé" }, null).clientSiret, "812 345 678 00021");
});

ok("sans fiche (chantier sans client), rien ne change", () => {
  assert.deepEqual(clientDuBrouillon(vide, null), vide);
  assert.equal(clientChange(vide, clientDuBrouillon(vide, null)), false);
});

ok("« À l'étranger » suit la fiche, cochée puis décochée : la facture n'a pas de case à elle", () => {
  const coche = clientDuBrouillon(vide, { ...fiche, aLEtranger: true });
  assert.equal(coche.clientALEtranger, true);
  assert.equal(clientDuBrouillon(coche, { ...fiche, aLEtranger: false }).clientALEtranger, false);
  assert.equal(clientChange(coche, clientDuBrouillon(coche, { ...fiche, aLEtranger: false })), true);
  // Sans fiche, le brouillon garde ce qu'il portait.
  assert.equal(clientDuBrouillon(coche, null).clientALEtranger, true);
});

// La trouvaille 5 de la revue du second temps : le SIRET caché partait sur la pièce.
ok("« À l'étranger » cache le SIRET de la pièce, celui de la fiche comme celui du devis ; décochée, il revient de la fiche", () => {
  const ailleurs = { ...fiche, aLEtranger: true };
  assert.equal(clientDuBrouillon(vide, ailleurs).clientSiret, null, "le SIRET caché de la fiche part sur la pièce");
  const duDevis: ClientDeLaFacture = { ...vide, clientCivilite: "entreprise", clientSiret: "812 345 678 00021" };
  const coche = clientDuBrouillon(duDevis, ailleurs);
  assert.equal(coche.clientSiret, null, "le SIRET du devis reste sur la pièce d'une entreprise à l'étranger");
  assert.equal(clientDuBrouillon(coche, fiche).clientSiret, "552 100 554 00025");
  // Repassée sur Mr ou Mme, la fiche garde son SIRET, que la pièce ne porte pas.
  assert.equal(clientDuBrouillon(vide, { ...fiche, civilite: "mme" }).clientSiret, null);
});

ok("le moindre champ repris se voit, pour que le dépôt l'écrive", () => {
  assert.equal(clientChange(vide, { ...vide, clientSiret: "552 100 554 00025" }), true);
  assert.equal(clientChange(vide, { ...vide, clientCivilite: "mme" }), true);
  assert.equal(clientChange(vide, { ...vide, adresseChantier: "x" }), true);
  assert.equal(clientChange(vide, { ...vide, clientAdresse: "x" }), true);
  assert.equal(clientChange(vide, { ...vide, clientALEtranger: true }), true);
});

console.log(`\n${reussis} test(s) réussi(s).`);
