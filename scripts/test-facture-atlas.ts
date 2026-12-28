import assert from "node:assert/strict";
import { donneesFactureAtlas, numeroFactureAtlas, type VendeurAtlas } from "../src/lib/facture-atlas";
import { ceQueLaFactureCauseAttend } from "../src/lib/mentions-manquantes";
import { xmlFactureX } from "../src/lib/facture-x";
import { genererPdfFacture, mentionLegaleFacture } from "../src/server/pdf/facture-pdf";
import { texteDuPdf } from "./_lecteur-pdf-protege";

// ═══════════════════════════════════════════════════════════════════════════
// LA FACTURE D'ABONNEMENT D'ATLAS : la règle, et ce que la Factur-X en dit
// ═══════════════════════════════════════════════════════════════════════════
//
// Ses réponses du 5 novembre 2026 : TVA, et Factur-X. Ce contrôle passe la
// donnée par `xmlFactureX`, la règle du lot Factur-X, pour prouver que la
// pièce d'Atlas est une Factur-X que ce code accepte, et pas une facture à
// part qui lui ressemblerait.

let echecs = 0;
function cas(nom: string, f: () => void) {
  try {
    f();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const VENDEUR: VendeurAtlas = {
  nom: "Atlas SAS",
  adresse: "1 rue de la Paix 33000 Bordeaux",
  siret: "12345678900012",
  numeroTva: "FR32123456789",
  email: "factures@atlas.example",
};
const ACHETEUR = { nom: "Jardins Démo", adresse: "12 rue des Lilas 33700 Mérignac", siret: "98765432100015", siretAConfirmer: false, numeroTva: "FR83987654321" };
const ENCAISSEMENT = {
  htCentimes: 3900,
  tvaCentimes: 780,
  ttcCentimes: 4680,
  tauxPourcent: 20,
  formuleNom: "Artisan",
  periodeDebut: "2026-11-06",
  periodeFin: "2026-12-05",
  payeeLe: "2026-11-06",
};
const fabriquer = (surcharge: Partial<Parameters<typeof donneesFactureAtlas>[0]> = {}) =>
  donneesFactureAtlas({ vendeur: VENDEUR, acheteur: ACHETEUR, numero: "AT2026-000001", dateEmission: "2026-11-06", encaissement: ENCAISSEMENT, ...surcharge });

console.log("=== Le numéro ===\n");

cas("AT, l'année, le rang sur six chiffres", () => {
  assert.equal(numeroFactureAtlas(1, 2026), "AT2026-000001");
  assert.equal(numeroFactureAtlas(1234, 2027), "AT2027-001234");
});

console.log("\n=== La pièce ===\n");

cas("39 € HT, 7,80 € de TVA, 46,80 € TTC, Atlas vendeur, l'artisan acheteur", () => {
  const r = fabriquer();
  assert.ok(r.ok, r.ok ? "" : r.raison);
  if (!r.ok) return;
  assert.equal(r.donnees.totalHt, "39.00");
  assert.equal(r.donnees.totalTva, "7.80");
  assert.equal(r.donnees.totalTtc, "46.80");
  assert.equal(r.donnees.entrepriseNom, "Atlas SAS");
  assert.equal(r.donnees.clientNom, "Jardins Démo");
  assert.equal(r.donnees.clientCivilite, "entreprise", "sans cela, « Jardins Démo » partirait en facture de particulier");
  assert.match(r.donnees.lignes[0].libelle, /Abonnement Cause Artisan, du 06\/11\/2026 au 05\/12\/2026/);
});

cas("c'est une Factur-X que le code du lot Factur-X accepte", () => {
  const r = fabriquer();
  assert.ok(r.ok);
  if (!r.ok) return;
  const x = xmlFactureX(r.donnees, mentionLegaleFacture(r.donnees).notes);
  assert.ok(x.ok, x.ok ? "" : `refusée : ${x.raison}`);
  if (!x.ok) return;
  assert.match(x.xml, /<ram:GrandTotalAmount>46\.80<\/ram:GrandTotalAmount>/);
  assert.match(x.xml, /AT2026-000001/);
});

console.log("\n=== Ce qui se refuse, et se dit ===\n");

cas("identité d'Atlas incomplète : rien ne part, et la phrase dit quoi", () => {
  const r = fabriquer({ vendeur: { ...VENDEUR, siret: null, numeroTva: "  " } });
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.match(r.raison, /le SIRET/);
  assert.match(r.raison, /le numéro de TVA/);
});

cas("une TVA qui ne vient pas du taux : refusée", () => {
  const r = fabriquer({ encaissement: { ...ENCAISSEMENT, tvaCentimes: 0, ttcCentimes: 3900 } });
  assert.equal(r.ok, false);
});

cas("un total qui n'est pas HT plus TVA : refusé", () => {
  const r = fabriquer({ encaissement: { ...ENCAISSEMENT, ttcCentimes: 4681 } });
  assert.equal(r.ok, false);
});

cas("un prorata (changement de formule) qui se recoupe : accepté", () => {
  const r = fabriquer({ encaissement: { ...ENCAISSEMENT, htCentimes: 1333, tvaCentimes: 267, ttcCentimes: 1600 } });
  assert.ok(r.ok, r.ok ? "" : r.raison);
});

console.log("\n=== Elle attend le SIRET et l'adresse de l'artisan ===\n");

// Sa réponse du 28 décembre 2026 : « elle attend le siret et l'adresse ».
cas("sans SIRET ni adresse : elle attend les deux, et rien ne se compose", () => {
  assert.deepEqual(ceQueLaFactureCauseAttend({ siret: null, siretAConfirmer: false, adresse: "  " }), ["siret", "adresse"]);
  const r = fabriquer({ acheteur: { ...ACHETEUR, siret: " ", adresse: null } });
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.deepEqual(r.attend, ["siret", "adresse"]);
});

cas("son SIRET seul manque : elle n'attend que lui", () => {
  assert.deepEqual(ceQueLaFactureCauseAttend({ siret: "", siretAConfirmer: false, adresse: "12 rue des Lilas" }), ["siret"]);
  const r = fabriquer({ acheteur: { ...ACHETEUR, siret: null } });
  assert.equal(r.ok, false);
  if (!r.ok) assert.deepEqual(r.attend, ["siret"]);
});

cas("l'adresse de l'artisan et l'identité de Cause manquent : elle attend les deux", () => {
  const r = fabriquer({ vendeur: { ...VENDEUR, siret: null }, acheteur: { ...ACHETEUR, adresse: null } });
  assert.equal(r.ok, false);
  if (!r.ok) assert.deepEqual(r.attend, ["adresse", "identite-de-cause"]);
});

// Revue du septième temps, trouvaille 2 : refusée sans attente, son paiement
// était perdu pour la facture une fois l'identité complétée.
cas("l'identité de Cause incomplète, l'artisan complet : elle attend l'identité de Cause", () => {
  const r = fabriquer({ vendeur: { ...VENDEUR, siret: null } });
  assert.equal(r.ok, false);
  if (!r.ok) assert.deepEqual(r.attend, ["identite-de-cause"]);
});

// Trouvaille 3 : rangée sans contrôle de ses montants, elle aurait bloqué la
// file le jour où le SIRET arrive.
cas("des montants qui ne se recoupent pas, sans SIRET : refusée sans attente", () => {
  const r = fabriquer({ acheteur: { ...ACHETEUR, siret: null }, encaissement: { ...ENCAISSEMENT, tvaCentimes: 100, ttcCentimes: 4000 } });
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.attend, undefined, "une pièce qui ne partira jamais entrerait dans la file");
});

cas("partie le jour du paiement : « Payée par carte le 6 novembre 2026. »", () => {
  const r = fabriquer();
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.donnees.conditionsPaiement, "Payée par carte le 6 novembre 2026.");
});

cas("partie après avoir attendu : datée du jour où elle part, payée le jour du paiement", () => {
  const r = fabriquer({ dateEmission: "2026-12-02" });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.donnees.dateEmission, "2026-12-02");
  assert.equal(r.donnees.conditionsPaiement, "Payée par carte le 6 novembre 2026.");
});

// **« On attend »** : sa réponse du 28 décembre 2026, comme ses propres pièces
// attendent le registre (sa règle du 23 novembre 2026).
cas("le registre n'a pas encore confirmé son SIRET : elle attend, et la raison le dit", () => {
  const r = fabriquer({ acheteur: { ...ACHETEUR, siretAConfirmer: true } });
  assert.equal(r.ok, false, "une facture Cause partirait sur un SIRET que le registre ne connaît pas");
  if (r.ok) return;
  assert.deepEqual(r.attend, ["siret-registre"]);
  assert.match(r.raison, /registre/);
  assert.deepEqual(ceQueLaFactureCauseAttend({ ...ACHETEUR, siretAConfirmer: true }), ["siret-registre"]);
});

cas("sans SIRET, rien à confirmer : elle attend le SIRET", () => {
  assert.deepEqual(ceQueLaFactureCauseAttend({ ...ACHETEUR, siret: null, siretAConfirmer: true }), ["siret"]);
});

console.log("\n=== Elle naît payée, et sans travaux ===\n");

// Débitée par carte avant d'être écrite : la Factur-X qui disait 46,80 € dus
// mentait au logiciel de comptabilité qui la lit (28 décembre 2026).
cas("payée avant d'être écrite : la Factur-X ne dit rien dû", () => {
  const r = fabriquer();
  assert.ok(r.ok);
  if (!r.ok) return;
  const x = xmlFactureX(r.donnees, mentionLegaleFacture(r.donnees).notes);
  assert.ok(x.ok, x.ok ? "" : `refusée : ${x.raison}`);
  if (!x.ok) return;
  assert.match(x.xml, /<ram:TotalPrepaidAmount>46\.80<\/ram:TotalPrepaidAmount>/);
  assert.match(x.xml, /<ram:DuePayableAmount>0\.00<\/ram:DuePayableAmount>/);
});

// Sa réponse du 28 décembre 2026 : *« ok retire »*. Le texte se lit à plat :
// les intitulés espacés sortent lettre à lettre.
async function papier() {
  const r = fabriquer();
  if (!r.ok) throw new Error(r.raison);
  return texteDuPdf(await genererPdfFacture(r.donnees)).replace(/\s+/g, "");
}
const surLePapier = papier();
async function casDuPapier(nom: string, f: (texte: string) => void) {
  try {
    f(await surLePapier);
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

(async () => {
  await casDuPapier("le papier ne porte plus « Lieu des travaux » : un abonnement n'a pas de chantier", (t) => {
    assert.ok(!t.includes("LIEUDESTRAVAUX"), "« Lieu des travaux » imprime encore l'adresse de l'artisan");
    assert.ok(t.includes("CLIENT") && t.includes("JardinsDémo"), "le client a disparu avec la colonne");
  });
  await casDuPapier("le papier ne porte plus « Net à payer » sous une facture déjà payée, et dit qu'elle l'est", (t) => {
    assert.ok(!t.includes("Netàpayer"), "« Net à payer 46,80 » sous une facture débitée");
    assert.ok(t.includes("Payéeparcartele6novembre2026."), "la facture ne dit plus qu'elle est payée");
  });
  console.log(`\n${echecs === 0 ? "✅ 0 échec" : `❌ ${echecs} échec(s)`}`);
  process.exit(echecs === 0 ? 0 : 1);
})();
