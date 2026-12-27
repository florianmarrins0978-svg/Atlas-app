import assert from "node:assert/strict";
import {
  CATEGORIE_D_OFFICE,
  CE_QUE_L_ON_FACTURE,
  MOTS_DES_OPERATIONS,
  cadreDeFacturation,
  categorieDeLaFacture,
  estCeQueLOnFacture,
} from "../src/lib/cadre-de-facturation";
import { manquesDeLaFacture, type EmetteurAVerifier } from "../src/lib/mentions-manquantes";
import { refusDeLaFactureDAcompte } from "../src/lib/facture-d-acompte";

// ═══════════════════════════════════════════════════════════════════════════
// CE QUE L'ARTISAN FACTURE — ses choix du 27 décembre 2026
// ═══════════════════════════════════════════════════════════════════════════
//
// B : le réglage part sans réponse, et la première facture la demande. A :
// chez qui fait les deux, chaque facture dit la sienne, « Prestations »
// d'office. Les règles vivent dans `src/lib/` et se lisent ici sans base ni
// écran ; le XML est jugé par les règles officielles dans `test-facture-x.ts`.

let ok = 0;
function cas(nom: string, fn: () => void) {
  fn();
  ok++;
  console.log(`  ✓ ${nom}`);
}

const EN_REGLE: EmetteurAVerifier = {
  nom: "Atelier Démo",
  adresse: "10 rue des Artisans, 44000 Nantes",
  siret: "123 456 789 00012",
  formeJuridique: "EI",
  capitalSocial: null,
  villeRcs: null,
  mediateurNom: "Médiateur",
  assureurDecennale: null,
  regimeTva: "assujettie",
  numeroTva: "FR12123456789",
  telephone: "02 40 00 00 00",
  email: "contact@atelier-demo.fr",
  adresseAssureurDecennale: null,
  attestationDecennale: false,
};
const CLIENT = { nom: "Bernard", adresse: "4 rue de la Garenne, 44400 Rezé", adresseChantier: null };
const SANS = { active: false, numeroTvaClient: null };

console.log("Ce que l'artisan facture");

cas("trois réponses, et pas une de plus", () => {
  assert.deepEqual([...CE_QUE_L_ON_FACTURE], ["prestations", "biens", "les_deux"]);
  for (const v of CE_QUE_L_ON_FACTURE) assert.ok(estCeQueLOnFacture(v));
  for (const v of ["", "services", "PRESTATIONS", null, undefined, 3]) assert.ok(!estCeQueLOnFacture(v), String(v));
});

cas("sans réglage, la facture ne porte rien ; avec, elle porte le réglage", () => {
  assert.equal(categorieDeLaFacture(null, null), null);
  // Un choix resté sur la facture ne vaut rien sans réglage : rien ne s'invente.
  assert.equal(categorieDeLaFacture(null, "biens"), null);
  assert.equal(categorieDeLaFacture("prestations", null), "prestations");
  assert.equal(categorieDeLaFacture("biens", null), "biens");
  // Un choix fait quand il facturait les deux ne survit pas au réglage changé.
  assert.equal(categorieDeLaFacture("prestations", "biens"), "prestations");
});

cas("chez qui fait les deux, la facture dit la sienne, « Prestations » d'office", () => {
  assert.equal(CATEGORIE_D_OFFICE, "prestations");
  assert.equal(categorieDeLaFacture("les_deux", null), "prestations");
  assert.equal(categorieDeLaFacture("les_deux", "biens"), "biens");
  assert.equal(categorieDeLaFacture("les_deux", "les_deux"), "les_deux");
});

cas("le papier l'écrit en toutes lettres", () => {
  assert.equal(MOTS_DES_OPERATIONS.prestations, "Prestations de services");
  assert.equal(MOTS_DES_OPERATIONS.biens, "Livraisons de biens");
  assert.equal(MOTS_DES_OPERATIONS.les_deux, "Livraisons de biens et prestations de services");
});

cas("le cadre de facturation (BT-23) : S, B ou M, au chiffre 1", () => {
  assert.equal(cadreDeFacturation("prestations"), "S1");
  assert.equal(cadreDeFacturation("biens"), "B1");
  assert.equal(cadreDeFacturation("les_deux"), "M1");
});

console.log("\nLa facture attend la réponse (son choix B)");

cas("sans réponse, la facture attend, et « Compléter » mène à Mon entreprise", () => {
  const m = manquesDeLaFacture(EN_REGLE, CLIENT, SANS, null);
  assert.deepEqual(m, [{ cle: "ce-que-vous-facturez", libelle: "Ce que vous facturez", ou: "entreprise" }]);
  for (const v of CE_QUE_L_ON_FACTURE) assert.deepEqual(manquesDeLaFacture(EN_REGLE, CLIENT, SANS, v), []);
});

cas("en franchise aussi : la mention ne dépend pas de la TVA", () => {
  const franchise = { ...EN_REGLE, regimeTva: "franchise" as const, numeroTva: null };
  assert.deepEqual(manquesDeLaFacture(franchise, CLIENT, SANS, null).map((x) => x.cle), ["ce-que-vous-facturez"]);
});

cas("la facture d'acompte attend la même réponse", () => {
  const base = {
    client: { nom: "SARL Les Tilleuls", civilite: "entreprise" as const, adresse: "18 avenue de la Gare, 33000 Bordeaux" },
    tva: { devis: "D2026-000118", client: null, parts: [{ taux: "20.00", ht: "100.00", tva: "20.00" }] },
    deja: null,
    travauxPartis: null,
  };
  assert.match(refusDeLaFactureDAcompte({ ...base, ceQueVousFacturez: null }) ?? "", /Mon entreprise/);
  assert.equal(refusDeLaFactureDAcompte({ ...base, ceQueVousFacturez: "prestations" }), null);
  // L'adresse du client se dit d'abord : elle se règle sur sa fiche, l'autre dans Mon entreprise.
  assert.match(refusDeLaFactureDAcompte({ ...base, client: { ...base.client, adresse: null }, ceQueVousFacturez: null }) ?? "", /adresse du client/);
});

console.log(`\n${ok} vérifications vertes.`);
