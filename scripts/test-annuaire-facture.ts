import assert from "node:assert/strict";
import { adresseDuClientDansLAnnuaire, type LigneDeLAnnuaire } from "../src/lib/annuaire-facture";

/**
 * L'ADRESSE DU CLIENT CHOISIE DANS L'ANNUAIRE (`src/lib/annuaire-facture.ts`).
 *
 * Sa décision A du 26 décembre 2026 : l'adresse électronique de l'acheteur
 * (BT-49) se lit dans l'annuaire, d'après son SIRET. Chaque cas est une ligne
 * que l'annuaire de la norme peut rendre (SIREN, SIRET, suffixe, code de
 * routage ; active, à venir ou désactivée).
 */

let reussis = 0;
function ok(nom: string, verifier: () => void) {
  verifier();
  console.log(`  ✓ ${nom}`);
  reussis++;
}

const ligne = (l: Partial<LigneDeLAnnuaire> & { adresse: string }): LigneDeLAnnuaire => ({
  siren: "552100554",
  siret: null,
  suffixe: null,
  codeDeRoutage: null,
  statut: "Enabled",
  ...l,
});
const entreprise = ligne({ adresse: "552100554" });
const etablissement = ligne({ adresse: "552100554_55210055400025", siret: "55210055400025" });
const autreEtablissement = ligne({ adresse: "552100554_55210055400033", siret: "55210055400033" });
const suffixe = ligne({ adresse: "552100554_FACTURES", suffixe: "FACTURES" });
const routage = ligne({ adresse: "552100554_55210055400025_ATELIER", siret: "55210055400025", codeDeRoutage: "ATELIER" });

console.log("=== L'adresse du client dans l'annuaire ===\n");

ok("la ligne de l'établissement facturé passe avant celle de l'entreprise", () => {
  assert.equal(adresseDuClientDansLAnnuaire([entreprise, etablissement, autreEtablissement], "552 100 554 00025"), "552100554_55210055400025");
});

ok("sans ligne pour son établissement, la ligne de l'entreprise", () => {
  assert.equal(adresseDuClientDansLAnnuaire([autreEtablissement, entreprise], "55210055400025"), "552100554");
});

ok("un suffixe ou un code de routage ne se devine pas : ces lignes-là ne sont jamais choisies", () => {
  assert.equal(adresseDuClientDansLAnnuaire([suffixe, routage, entreprise], "55210055400025"), "552100554");
  assert.equal(adresseDuClientDansLAnnuaire([suffixe, routage], "55210055400025"), null);
});

ok("seule une ligne active reçoit : à venir ou désactivée, elle ne compte pas", () => {
  const avenir = { ...etablissement, statut: "Upcoming" };
  const eteinte = { ...entreprise, statut: "Disabled" };
  assert.equal(adresseDuClientDansLAnnuaire([avenir, eteinte], "55210055400025"), null);
  assert.equal(adresseDuClientDansLAnnuaire([avenir, entreprise], "55210055400025"), "552100554");
});

ok("une ligne d'un autre SIREN n'est jamais prise, même rendue par la recherche", () => {
  assert.equal(adresseDuClientDansLAnnuaire([ligne({ adresse: "999888777", siren: "999888777" })], "55210055400025"), null);
});

ok("sans SIRET, ou un SIRET trop court, aucune adresse : rien ne s'invente", () => {
  assert.equal(adresseDuClientDansLAnnuaire([entreprise, etablissement], null), null);
  assert.equal(adresseDuClientDansLAnnuaire([entreprise, etablissement], "5521"), null);
});

ok("un SIREN seul (neuf chiffres) mène à la ligne de l'entreprise", () => {
  assert.equal(adresseDuClientDansLAnnuaire([etablissement, entreprise], "552100554"), "552100554");
});

ok("une ligne sans adresse n'en est pas une", () => {
  assert.equal(adresseDuClientDansLAnnuaire([{ ...etablissement, adresse: " " }, entreprise], "55210055400025"), "552100554");
});

console.log(`\n${reussis} cas vérifié(s)`);
