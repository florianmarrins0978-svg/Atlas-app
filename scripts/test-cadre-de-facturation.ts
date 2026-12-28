import assert from "node:assert/strict";
import {
  CATEGORIE_D_OFFICE,
  CE_QUE_L_ON_FACTURE,
  MOTS_DES_OPERATIONS,
  cadreDeFacturation,
  categorieDeLaFacture,
  estCeQueLOnFacture,
} from "../src/lib/cadre-de-facturation";
import { JOUR_DU_SIRET_DU_CLIENT, PORTE_DE_MON_ENTREPRISE, manquesDeLaFacture, phraseDeLaFactureCause, phraseDesManques, porteDuManque, type EmetteurAVerifier } from "../src/lib/mentions-manquantes";
import { accesOuvert, etatDeLAcces, phraseLectureSeule } from "../src/lib/abonnements";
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
const CLIENT: Parameters<typeof manquesDeLaFacture>[1] = { nom: "Bernard", adresse: "4 rue de la Garenne, 44400 Rezé", adresseChantier: null, civilite: null, aLEtranger: null, siret: null };
const SANS = { active: false, numeroTvaClient: null };
const JOUR = "2026-12-27";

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
  const m = manquesDeLaFacture(EN_REGLE, CLIENT, SANS, null, JOUR);
  assert.deepEqual(m, [{ cle: "ce-que-vous-facturez", libelle: "Ce que vous facturez", ou: "entreprise" }]);
  for (const v of CE_QUE_L_ON_FACTURE) assert.deepEqual(manquesDeLaFacture(EN_REGLE, CLIENT, SANS, v, JOUR), []);
});

cas("en franchise aussi : la mention ne dépend pas de la TVA", () => {
  const franchise = { ...EN_REGLE, regimeTva: "franchise" as const, numeroTva: null };
  assert.deepEqual(manquesDeLaFacture(franchise, CLIENT, SANS, null, JOUR).map((x) => x.cle), ["ce-que-vous-facturez"]);
});

const ACOMPTE_D_UNE_SARL = {
  client: { nom: "SARL Les Tilleuls", civilite: "entreprise" as const, adresse: "18 avenue de la Gare, 33000 Bordeaux", aLEtranger: null, siret: null },
  tva: { devis: "D2026-000118", client: null, parts: [{ taux: "20.00", ht: "100.00", tva: "20.00" }] },
  deja: null,
  travauxPartis: null,
  emetteur: EN_REGLE,
  jour: JOUR,
};

cas("la facture d'acompte attend la même réponse", () => {
  const base = ACOMPTE_D_UNE_SARL;
  assert.match(refusDeLaFactureDAcompte({ ...base, ceQueVousFacturez: null }) ?? "", /ce que vous facturez/);
  assert.equal(refusDeLaFactureDAcompte({ ...base, ceQueVousFacturez: "prestations" }), null);
  // L'adresse du client se dit d'abord : elle se règle sur sa fiche, l'autre dans Mon entreprise.
  assert.match(refusDeLaFactureDAcompte({ ...base, client: { ...base.client, adresse: null }, ceQueVousFacturez: null }) ?? "", /adresse du client/);
});

cas("la facture d'acompte attend Mon entreprise comme la facture des travaux : son SIRET, que le registre confirme", () => {
  const base = { ...ACOMPTE_D_UNE_SARL, ceQueVousFacturez: "prestations" as const };
  const lesManques = (e: typeof EN_REGLE) => manquesDeLaFacture(e, CLIENT, SANS, "prestations", JOUR);
  for (const emetteur of [{ ...EN_REGLE, siret: null }, { ...EN_REGLE, siretAConfirmer: true }, { ...EN_REGLE, adresse: "" }]) {
    const refus = refusDeLaFactureDAcompte({ ...base, emetteur });
    assert.equal(refus, phraseDesManques(lesManques(emetteur)), "la facture d'acompte ne lit pas Mon entreprise comme la facture des travaux");
    assert.notEqual(refus, null);
  }
  assert.match(refusDeLaFactureDAcompte({ ...base, emetteur: { ...EN_REGLE, siretAConfirmer: true } }) ?? "", /registre des entreprises n'a pas encore confirmé/);
});

console.log("\nLe SIRET du client, au 1er septembre 2027 (242 nonies A, I-1°)");

const VEILLE = "2027-08-31";
const siretManque = (client: Partial<typeof CLIENT>, jour: string) =>
  manquesDeLaFacture(EN_REGLE, { ...CLIENT, ...client }, SANS, "prestations", jour).some((m) => m.cle === "client-siret");

cas("la date est celle d'une PME ou d'une micro-entreprise", () => {
  assert.equal(JOUR_DU_SIRET_DU_CLIENT, "2027-09-01");
});

cas("une entreprise en France sans SIRET : la facture part jusqu'à la veille, elle l'attend le jour même, « Compléter » mène à sa fiche", () => {
  const sarl = { nom: "SARL Les Tilleuls", civilite: "entreprise" as const };
  assert.equal(siretManque(sarl, JOUR), false);
  assert.equal(siretManque(sarl, VEILLE), false);
  const m = manquesDeLaFacture(EN_REGLE, { ...CLIENT, ...sarl }, SANS, "prestations", JOUR_DU_SIRET_DU_CLIENT);
  assert.deepEqual(m, [{ cle: "client-siret", libelle: "Le SIRET du client", ou: "fiche" }]);
  assert.equal(siretManque({ ...sarl, siret: "987 654 321 00014" }, JOUR_DU_SIRET_DU_CLIENT), false);
  assert.equal(siretManque({ ...sarl, siret: "  " }, JOUR_DU_SIRET_DU_CLIENT), true, "des espaces ne sont pas un SIRET");
});

cas("« Compléter » ouvre la page où la case vit", () => {
  // Le SIRET vit sur « Ses coordonnées », avec « À l'étranger » : le formulaire
  // du chantier ne l'enregistre pas. Son nom et son adresse, eux, s'y règlent,
  // et un chantier sans client y fait naître sa fiche.
  const ids = { chantierId: "ch-1", clientId: "cl-1" };
  assert.equal(porteDuManque("fiche", ids), "/clients/cl-1/coordonnees");
  assert.equal(porteDuManque("client", ids), "/chantiers/ch-1/coordonnees");
  assert.equal(porteDuManque("entreprise", ids), PORTE_DE_MON_ENTREPRISE);
  assert.equal(PORTE_DE_MON_ENTREPRISE, "/reglages/identite");
  assert.equal(porteDuManque("fiche", { chantierId: "ch-1", clientId: null }), "/chantiers/ch-1/coordonnees");
});

cas("un client public l'attend aussi, une société sans civilité aussi ; jamais un particulier ni une entreprise à l'étranger", () => {
  const jour = JOUR_DU_SIRET_DU_CLIENT;
  assert.equal(siretManque({ nom: "Mairie de Rezé", civilite: "public" as const }, jour), true);
  assert.equal(siretManque({ nom: "SARL Les Tilleuls", civilite: null }, jour), true);
  assert.equal(siretManque({ nom: "Bernard", civilite: "mr" as const }, jour), false);
  assert.equal(siretManque({ nom: "Jean Morel", civilite: null }, jour), false);
  assert.equal(siretManque({ nom: "Gartenbau Weber", civilite: "entreprise" as const, aLEtranger: true }, jour), false);
});

cas("la facture d'acompte attend le même SIRET, après l'adresse", () => {
  const sarl = { ...ACOMPTE_D_UNE_SARL, ceQueVousFacturez: "prestations" as const, jour: JOUR_DU_SIRET_DU_CLIENT };
  assert.match(refusDeLaFactureDAcompte(sarl) ?? "", /SIRET du client/);
  assert.equal(refusDeLaFactureDAcompte({ ...sarl, jour: VEILLE }), null);
  assert.equal(refusDeLaFactureDAcompte({ ...sarl, client: { ...sarl.client, siret: "987 654 321 00014" } }), null);
  assert.match(refusDeLaFactureDAcompte({ ...sarl, client: { ...sarl.client, adresse: null } }) ?? "", /adresse du client/);
});

// **La facture que Cause adresse à l'artisan** : sa B du 27 décembre 2026
// (`appli/soignee/siret-a-l-abonnement.html`), une ligne sous le ruban de
// l'essai tant que Mon entreprise n'a pas ce que cette facture lit : son SIRET,
// et son adresse (trouvaille 2 de la sixième revue). L'accès se calcule par la
// règle du ruban (`etatDeLAcces`), comme l'accueil.
cas("la facture Cause attend le SIRET et l'adresse de l'artisan tant qu'une facture peut venir, et que celui qui la voit peut les taper", () => {
  const maintenant = new Date("2026-12-27T10:00:00Z");
  const jours = (n: number) => new Date(maintenant.getTime() + n * 86_400_000);
  const essai = { statut: "essai" as const, periodeFin: jours(12) };
  const complete = { siret: "732 829 320 00074", siretAConfirmer: false, adresse: "12 rue des Lilas, 44000 Nantes" };
  const sansSiret = { ...complete, siret: null };
  const phrase = (
    abonnement: Parameters<typeof etatDeLAcces>[0],
    entreprise: { siret: string | null; siretAConfirmer: boolean; adresse: string | null } | null,
    role: "proprietaire" | "facturation" | "commercial" | "salarie" = "proprietaire"
  ) => phraseDeLaFactureCause({ abonnement, acces: etatDeLAcces(abonnement, maintenant), entreprise, role });
  // Pendant l'essai, le premier prélèvement fait naître sa facture.
  assert.equal(phrase(essai, sansSiret), "Votre facture Cause attend votre SIRET");
  assert.equal(phrase(essai, { ...complete, siret: "   " }), "Votre facture Cause attend votre SIRET");
  assert.equal(phrase(essai, { ...complete, adresse: null }), "Votre facture Cause attend votre adresse");
  assert.equal(phrase(essai, { siret: null, siretAConfirmer: false, adresse: "" }), "Votre facture Cause attend votre SIRET et votre adresse");
  // Le registre qui n'a pas encore confirmé : la facture attend (sa réponse du
  // 28 décembre 2026), mais il n'y a rien à taper. Une ligne qu'on ne peut pas
  // suivre s'apprend à être ignorée.
  assert.equal(phrase(essai, { ...complete, siretAConfirmer: true }), null);
  assert.equal(phrase(essai, { ...complete, siretAConfirmer: true, adresse: null }), "Votre facture Cause attend votre adresse");
  assert.equal(phrase(essai, complete), null);
  // Rien de lu, rien à dire : un membre lit toujours la ligne de son entreprise.
  assert.equal(phrase(essai, null), null);
  // Abonné, chaque mois porte une facture : la ligne reste, ruban ou non.
  assert.equal(phrase({ statut: "actif", periodeFin: jours(20) }, sansSiret), "Votre facture Cause attend votre SIRET");
  // Son Atlas à lui : aucune facture Cause.
  assert.equal(phrase(null, sansSiret), null);
  // Essai fini, abonnement résilié : Mon entreprise ne s'écrit plus.
  assert.equal(phrase({ statut: "essai", periodeFin: jours(-1) }, sansSiret), null);
  assert.equal(phrase({ statut: "resilie", periodeFin: jours(-1) }, sansSiret), null);
  // Un impayé garde Mon entreprise ouverte jusqu'à la coupure, quinze jours
  // après la mise en demeure (`coupePourImpaye`) : la ligne parle, puis se tait.
  assert.equal(phrase({ statut: "impaye", periodeFin: jours(-3), miseEnDemeureLe: jours(-10) }, sansSiret), "Votre facture Cause attend votre SIRET");
  assert.equal(phrase({ statut: "impaye", periodeFin: jours(-20), miseEnDemeureLe: jours(-16) }, sansSiret), null);
  // Le compte fermé passe avant tout (`etatDeLAcces`).
  assert.equal(
    phraseDeLaFactureCause({ abonnement: essai, acces: { statut: "ferme" }, entreprise: sansSiret, role: "proprietaire" }),
    null
  );
  // Qui n'ouvre pas Mon entreprise (le patron seul, `cheminAutorise`) ne voit
  // pas une ligne qu'il ne peut pas suivre.
  assert.equal(phrase(essai, sansSiret, "commercial"), null);
  assert.equal(phrase(essai, sansSiret, "facturation"), null);
  assert.equal(phrase(essai, sansSiret, "salarie"), null);
});

// La même lecture seule que l'écran (`phraseLectureSeule`) : une seule question.
cas("l'accès s'écrit encore exactement quand l'écran ne dit pas « lecture seule »", () => {
  const etats = [null, { statut: "en-cours" as const, joursRestants: 3, alerte: true, fin: new Date() }, { statut: "termine" as const, fin: new Date() }, { statut: "resilie" as const }, { statut: "ferme" as const }, { statut: "impaye" as const }];
  for (const e of etats) assert.equal(accesOuvert(e), phraseLectureSeule(e) === null, JSON.stringify(e));
});

console.log(`\n${ok} vérifications vertes.`);
