import assert from "node:assert/strict";
import {
  manquesDeLaFacture,
  manquesDuDevis,
  phraseDesManques,
  rappelsDeLaFacture,
  rappelsDuDevis,
  type EmetteurAVerifier,
} from "../src/lib/mentions-manquantes";
import { CROCHET_DECENNALE } from "../src/lib/conditions-generales";
import {
  MENTION_AUTOLIQUIDATION,
  numeroTvaFrancais,
  numeroTvaLu,
  numeroTvaVide,
  avisSurLeNumeroTva,
  numeroTvaAReecrire,
  tauxRendus,
  tauxSousAutoliquidation,
} from "../src/lib/autoliquidation";
import { dateDesTravauxProposee } from "../src/lib/creneaux-chantier";
import { totauxAvecReduction } from "../src/lib/reduction-devis";
import { avecCivilite, estUneEntreprise } from "../src/lib/civilite";
import { sirenDepuisSiret, siretLu } from "../src/lib/siren";
import { TEXTE_ORIGINE_CONDITIONS_GENERALES } from "../src/lib/conditions-generales";
import { lignesConditionsDevis, lireConditions } from "../src/lib/conditions-documents";
import { contenuDecennale } from "../src/lib/mentions-obligatoires";
import { refusDeLAttestation } from "../src/lib/attestation-decennale";

// ═══════════════════════════════════════════════════════════════════════════
// LE DEVIS ET LA FACTURE EN RÈGLE — ses choix du 3 octobre 2026
// ═══════════════════════════════════════════════════════════════════════════
//
// 1A : une mention obligatoire absente arrête la pièce. 5B : la sous-traitance
// sans TVA, le numéro du donneur d'ordre retenu et modifiable. 6A : la date des
// travaux proposée d'après le planning. Les règles vivent dans `src/lib/`, et
// se lisent ici sans base ni écran.

let ok = 0;
function cas(nom: string, fn: () => void) {
  fn();
  ok++;
  console.log(`  ✓ ${nom}`);
}

const EN_REGLE: EmetteurAVerifier = {
  nom: "Atelier Démo",
  adresse: "10 rue des Artisans, Nantes",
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
// Un particulier : son SIRET n'est jamais réclamé (`test-cadre-de-facturation.ts`).
const CLIENT = { nom: "Bernard", adresse: "4 rue de la Garenne, Rezé", adresseChantier: null, civilite: null, aLEtranger: null, siret: null };
const SANS = { active: false, numeroTvaClient: null };
const JOUR = "2026-10-07";

console.log("— Ce qui manque au devis —");

cas("une entreprise en règle et un client nommé : rien ne manque", () => {
  assert.deepEqual(manquesDuDevis(EN_REGLE, CLIENT, ""), []);
});

cas("le SIRET et la forme oubliés se nomment, avec leur porte", () => {
  const m = manquesDuDevis({ ...EN_REGLE, siret: " ", formeJuridique: null }, CLIENT, "");
  assert.deepEqual(m.map((x) => [x.cle, x.ou]), [["siret", "entreprise"], ["forme", "entreprise"]]);
});

cas("une société sans capital ni ville du RCS ne part pas", () => {
  const m = manquesDuDevis({ ...EN_REGLE, formeJuridique: "SARL" }, CLIENT, "");
  assert.deepEqual(m.map((x) => x.cle), ["capital", "rcs"]);
});

cas("le médiateur se rappelle au devis sans le bloquer, jamais à la facture (7 octobre 2026)", () => {
  const sansMediateur = { ...EN_REGLE, mediateurNom: "" };
  assert.deepEqual(manquesDuDevis(sansMediateur, CLIENT, ""), [], "le médiateur ne bloque plus le devis");
  assert.deepEqual(rappelsDuDevis(sansMediateur, "", JOUR).map((x) => x.cle), ["mediateur"]);
  assert.deepEqual(rappelsDuDevis(sansMediateur, "", JOUR, true), [], "la sous-traitance n'en a pas besoin");
  assert.deepEqual(manquesDeLaFacture(sansMediateur, CLIENT, SANS, "prestations", JOUR), []);
  assert.deepEqual(rappelsDeLaFacture(sansMediateur, JOUR), []);
});

cas("la décennale ne se rappelle que si ses conditions la citent encore entre crochets, sans bloquer", () => {
  assert.deepEqual(rappelsDuDevis(EN_REGLE, "9. Assurances.", JOUR).map((x) => x.cle), []);
  assert.deepEqual(rappelsDuDevis(EN_REGLE, `9. ${CROCHET_DECENNALE}.`, JOUR).map((x) => x.cle), ["decennale"]);
  assert.deepEqual(manquesDuDevis(EN_REGLE, CLIENT, `9. ${CROCHET_DECENNALE}.`), [], "la décennale ne bloque plus le devis");
  // Sa règle du 5 octobre 2026 : non enregistrée, la décennale n'est pas « incomplète ».
  assert.deepEqual(rappelsDuDevis(EN_REGLE, TEXTE_ORIGINE_CONDITIONS_GENERALES, JOUR).map((x) => x.cle), []);
});

cas("un devis dicté sans adresse de client part quand même", () => {
  assert.deepEqual(manquesDuDevis(EN_REGLE, { nom: "Bernard", adresse: null, adresseChantier: null }, ""), []);
});

console.log("— Ce qui manque à la facture —");

cas("sans adresse de client NI de chantier, la facture ne part pas", () => {
  const m = manquesDeLaFacture(EN_REGLE, { ...CLIENT, adresse: "" }, SANS, "prestations", JOUR);
  assert.deepEqual(m.map((x) => [x.cle, x.ou]), [["client-adresse", "client"]]);
});

cas("l'adresse du chantier tient lieu de celle du client", () => {
  assert.deepEqual(manquesDeLaFacture(EN_REGLE, { ...CLIENT, adresse: null, adresseChantier: "Rezé" }, SANS, "prestations", JOUR), []);
});

cas("un assujetti sans numéro de TVA ne facture pas ; en franchise, il n'en a pas besoin", () => {
  assert.deepEqual(manquesDeLaFacture({ ...EN_REGLE, numeroTva: null }, CLIENT, SANS, "prestations", JOUR).map((x) => x.cle), ["tva"]);
  assert.deepEqual(manquesDeLaFacture({ ...EN_REGLE, numeroTva: null, regimeTva: "franchise" }, CLIENT, SANS, "prestations", JOUR), []);
});

cas("en sous-traitance, le numéro du donneur d'ordre se saisit sur la pièce", () => {
  const m = manquesDeLaFacture(EN_REGLE, CLIENT, { active: true, numeroTvaClient: "" }, "prestations", JOUR);
  assert.deepEqual(m.map((x) => [x.cle, x.ou]), [["tva-client", "piece"]]);
  assert.match(m[0]!.libelle, /Bernard/);
  assert.deepEqual(manquesDeLaFacture(EN_REGLE, CLIENT, { active: true, numeroTvaClient: "FR00123456789" }, "prestations", JOUR), []);
});

cas("la phrase du refus garde « SIRET » en capitales", () => {
  const m = manquesDuDevis({ ...EN_REGLE, siret: null }, CLIENT, "");
  assert.equal(phraseDesManques(m), "Il manque une mention obligatoire : votre SIRET.");
});

console.log("— La sous-traitance, sans TVA —");

const PIECE = {
  tauxTva: "20.00",
  lignes: [
    { id: "a", tauxTva: null },
    { id: "b", tauxTva: "10.00" },
  ],
};

cas("l'activer met tous les taux à zéro, et la facture n'a plus de TVA", () => {
  const sans = tauxSousAutoliquidation(PIECE);
  assert.equal(sans.tauxTva, "0.00");
  assert.deepEqual(sans.lignes.map((l) => l.tauxTva), ["0.00", "0.00"]);
  const t = totauxAvecReduction(
    [
      { montant: "1000.00", tauxTva: sans.lignes[0]!.tauxTva },
      { montant: "200.00", tauxTva: sans.lignes[1]!.tauxTva },
    ],
    sans.tauxTva,
    null
  );
  assert.equal(t.totalTva, "0.00");
  assert.equal(t.totalTtc, "1200.00");
});

cas("l'enlever rend chaque taux d'avant : la ligne à 10 % redevient à 10 %", () => {
  const sans = tauxSousAutoliquidation(PIECE);
  const pendant = { tauxTva: sans.tauxTva, lignes: [...sans.lignes, { id: "c", tauxTva: "0.00" }] };
  const rendus = tauxRendus(pendant, sans.avant, "20.00");
  assert.equal(rendus.tauxTva, "20.00");
  // « c », ajoutée pendant, retombe sur le taux de la facture.
  assert.deepEqual(rendus.lignes.map((l) => l.tauxTva), [null, "10.00", null]);
});

cas("sans taux gardés, rien ne se devine : le taux réglé revient", () => {
  assert.equal(tauxRendus(PIECE, null, "10.00").tauxTva, "10.00");
});

cas("la mention est celle de la maquette, mot pour mot", () => {
  assert.equal(MENTION_AUTOLIQUIDATION, "Autoliquidation : TVA due par le preneur, article 283-2 nonies du CGI.");
});

cas("un numéro de TVA se lit sans espaces ni points, et se refuse s'il n'en est pas un", () => {
  assert.equal(numeroTvaLu(" fr 12 345.678.901 "), "FR12345678901");
  assert.equal(numeroTvaLu("12345678901"), null);
  assert.equal(numeroTvaLu(""), null);
});

cas("la case porte « FR » d'office : laissée telle quelle, elle est vide, pas fausse", () => {
  assert.equal(numeroTvaVide("FR"), true);
  assert.equal(numeroTvaVide(" fr "), true);
  assert.equal(numeroTvaVide(""), true);
  assert.equal(numeroTvaVide("FR12345678901"), false);
  assert.equal(numeroTvaVide("F"), false);
});

cas("un n° TVA français se recalcule depuis son SIREN : la clé de vrais numéros tombe juste", () => {
  // Orange et TotalEnergies : des numéros publiés, pas calculés ici.
  assert.equal(avisSurLeNumeroTva("38012986600000", "FR89380129866"), null);
  assert.equal(avisSurLeNumeroTva("", "FR59 542 051 180"), null);
});

cas("deux chiffres inversés : la faute se dit, et le bon numéro se propose depuis le SIRET", () => {
  assert.deepEqual(avisSurLeNumeroTva("93848383883833", "FR54938483838"), {
    message: "Ce n° TVA contient une faute de frappe.",
    juste: "FR45938483838",
  });
});

cas("le numéro d'un autre client : il ne colle pas au SIRET de la fiche", () => {
  assert.deepEqual(avisSurLeNumeroTva("93848383883833", "FR89380129866"), {
    message: "Ce n° TVA n’est pas celui de ce SIRET.",
    juste: "FR45938483838",
  });
});

cas("sans SIRET, la faute se dit mais aucun numéro ne se propose : on ne sait pas lequel est juste", () => {
  assert.deepEqual(avisSurLeNumeroTva("", "FR54938483838"), {
    message: "Ce n° TVA contient une faute de frappe.",
    juste: null,
  });
});

cas("ce que la formule ne couvre pas ne se vérifie pas : vide, FR seul, clé en lettres, étranger, forme fausse", () => {
  for (const tva of ["", "FR", "FRK7938483838", "BE0403170701", "FR123"]) {
    assert.equal(avisSurLeNumeroTva("93848383883833", tva), null, tva);
  }
});

// **« Fr33 » passait** — sa capture du 7 octobre 2026 : un devis commençait avec
// un numéro de quatre signes. Un numéro français, c'est FR, deux signes de clé,
// puis les neuf chiffres du SIREN ; ce que l'écran annonce déjà en toutes lettres.
cas("un numéro français incomplet se refuse : « Fr33 » n'est pas un numéro de TVA", () => {
  assert.equal(numeroTvaLu("Fr33"), null);
  assert.equal(numeroTvaLu("FR123"), null);
  assert.equal(numeroTvaLu("FR1234567890"), null);
  assert.equal(numeroTvaLu("FR123456789012"), null);
  assert.equal(numeroTvaLu("FR12ABCDEFGHI"), null);
  assert.equal(numeroTvaLu("FR00812345678"), "FR00812345678");
});

cas("un numéro d'un autre pays garde la forme européenne", () => {
  assert.equal(numeroTvaLu("BE0123456789"), "BE0123456789");
  assert.equal(numeroTvaLu("DE123456789"), "DE123456789");
});

console.log("— La date des travaux, d'après le planning —");

cas("le dernier jour posé, quand il est passé", () => {
  const chantier = { jour: "2026-09-24", moment: "matin" as const, dureeDemiJournees: 4 };
  // Deux journées, sautant le week-end s'il le faut : jeudi et vendredi.
  assert.equal(dateDesTravauxProposee(chantier, [], "2026-10-03", false), "2026-09-25");
});

cas("les créneaux morcelés l'emportent sur le bloc", () => {
  const chantier = { jour: "2026-09-24", moment: "matin" as const, dureeDemiJournees: 2 };
  const poses = [
    { jour: "2026-09-24", moment: "matin" as const },
    { jour: "2026-09-29", moment: "apres_midi" as const },
  ];
  assert.equal(dateDesTravauxProposee(chantier, poses, "2026-10-03", false), "2026-09-29");
});

cas("jamais posé : le jour où il facture", () => {
  assert.equal(dateDesTravauxProposee({ jour: null, moment: null, dureeDemiJournees: null }, [], "2026-10-03", false), "2026-10-03");
});

cas("posé plus tard qu'aujourd'hui : son dernier jour, que l'envoi ramène s'il finit plus tôt (sa 2 du 28 décembre 2026)", () => {
  assert.equal(dateDesTravauxProposee({ jour: "2026-12-28", moment: "matin" as const, dureeDemiJournees: 8 }, [], "2026-12-28", false), "2026-12-31");
});

cas("posé plus tard, mais dit réalisé : aujourd'hui, il a fini (« Le chantier est réalisé ? »)", () => {
  assert.equal(dateDesTravauxProposee({ jour: "2026-12-28", moment: "matin" as const, dureeDemiJournees: 8 }, [], "2026-12-28", true), "2026-12-28");
  // Passé, dit réalisé ou non, son dernier jour reste.
  assert.equal(dateDesTravauxProposee({ jour: "2026-09-24", moment: "matin" as const, dureeDemiJournees: 4 }, [], "2026-10-03", true), "2026-09-25");
});

console.log("— Mr, Mme ou Entreprise (4 octobre 2026) —");

cas("Entreprise écrit le nom seul ; Mr et Mme restent ce qu'ils étaient", () => {
  assert.equal(avecCivilite("Jardins Ribault", "entreprise"), "Jardins Ribault");
  assert.equal(avecCivilite("Jardins Ribault", null), "Mr. Jardins Ribault");
  assert.equal(avecCivilite("Roux", "mme"), "Mme Roux");
});

cas("une entreprise : son choix d'abord, sinon un mot de société dans le nom", () => {
  assert.equal(estUneEntreprise("Jardins Ribault", "entreprise"), true);
  assert.equal(estUneEntreprise("Vert Bocage SARL", null), true);
  // Une mairie a sa porte à elle depuis le 22 octobre 2026 (« Public ») : elle
  // n'est plus rangée avec les entreprises (`scripts/test-client-public.ts`).
  assert.equal(estUneEntreprise("Mairie de Rezé", undefined), false);
  assert.equal(estUneEntreprise("SARL Untel", "mr"), false, "son choix « Mr » doit primer");
  assert.equal(estUneEntreprise("Bernard", null), false);
  assert.equal(estUneEntreprise("Mme Roux", null), false, "une civilité n'est pas une société");
});

cas("un SIRET se lit en quatorze chiffres, ou se refuse", () => {
  assert.equal(siretLu("81234567800021"), "812 345 678 00021");
  assert.equal(siretLu(" 812 345 678 00021 "), "812 345 678 00021");
  assert.equal(siretLu(""), "");
  assert.equal(siretLu("812 345 678"), null, "un SIREN seul n'est pas un SIRET");
});

console.log("— Le check-up légal du 4 octobre 2026 —");

cas("le devis d'un particulier exige le téléphone et le courriel ; en sous-traitance, non", () => {
  const sans = { ...EN_REGLE, telephone: " ", email: null };
  assert.deepEqual(manquesDuDevis(sans, CLIENT, "").map((x) => x.cle), ["telephone", "email"]);
  assert.deepEqual(manquesDuDevis(sans, CLIENT, "", true), []);
  assert.deepEqual(manquesDeLaFacture(sans, CLIENT, SANS, "prestations", JOUR), [], "R111-1 vise l'information avant le contrat, pas la facture");
});

cas("les 40 € ne se réclament qu'à un client professionnel", () => {
  const c = lireConditions({ rappelerPenalites: true });
  assert.ok(!lignesConditionsDevis(c).some((l) => l.includes("40 €")), "réclamés à un particulier");
  assert.ok(lignesConditionsDevis(c, undefined, undefined, "entreprise").some((l) => l.includes("40 €")));
});

cas("le devis d'une mairie annonce le taux de la commande publique, comme sa facture", () => {
  // Revue du 26 décembre 2026 : il lui annonçait « trois fois le taux d'intérêt
  // légal », le taux des entreprises.
  const c = lireConditions({ rappelerPenalites: true });
  const rappel = lignesConditionsDevis(c, undefined, undefined, "public").find((l) => l.startsWith("En cas de retard"));
  assert.ok(rappel);
  assert.match(rappel, /BCE majoré de 8 points/);
  assert.match(rappel, /40 €/);
  assert.doesNotMatch(rappel, /trois fois le taux/);
});

cas("les conditions d'origine ne portent plus les quatre clauses contraires au droit", () => {
  const t = TEXTE_ORIGINE_CONDITIONS_GENERALES;
  assert.ok(!t.includes("aucune réclamation"), "clause noire R212-1 6°");
  assert.ok(!t.includes("à titre indicatif"), "délai indicatif");
  assert.ok(!t.includes("annulation de la commande"), "report sans annulation");
  assert.match(t, /aucun paiement n’est reçu avant sept jours \(art\. L221-10/);
  assert.match(t, /pour un client professionnel, une indemnité forfaitaire de 40 €/);
  assert.match(t, /garantie légale de conformité/);
});

console.log("— L'assurance décennale : son choix A du 5 octobre 2026 —");

cas("l'adresse de l'assureur s'imprime après son nom (loi 96-603, art. 22-2)", () => {
  assert.equal(
    contenuDecennale({
      assureurDecennale: "Assureur d'essai",
      adresseAssureurDecennale: "1 rue de l'Exemple, 44000 Nantes",
      contratDecennale: "0000000",
      couvertureDecennale: "France métropolitaine",
    }),
    "Assureur d'essai, 1 rue de l'Exemple, 44000 Nantes, contrat n° 0000000, France métropolitaine"
  );
});

cas("un assureur nommé rappelle son adresse et l'attestation, sans bloquer le devis ni la facture", () => {
  const assure = { ...EN_REGLE, assureurDecennale: "Assureur d'essai" };
  const attendu = [["decennale-adresse", "entreprise"], ["decennale-attestation", "entreprise"]];
  assert.deepEqual(rappelsDuDevis(assure, "", JOUR).map((x) => [x.cle, x.ou]), attendu);
  assert.deepEqual(rappelsDeLaFacture(assure, JOUR).map((x) => [x.cle, x.ou]), attendu);
  assert.deepEqual(rappelsDuDevis(assure, "", JOUR, true).map((x) => x.cle), attendu.map((x) => x[0]), "la sous-traitance aussi : 22-2 vise tout devis");
  // Sa règle du 7 octobre 2026 : un rappel, jamais un refus.
  assert.deepEqual(manquesDuDevis(assure, CLIENT, ""), []);
  assert.deepEqual(manquesDeLaFacture(assure, CLIENT, SANS, "prestations", JOUR), []);
  const complet = { ...assure, adresseAssureurDecennale: "1 rue de l'Exemple", attestationDecennale: true };
  assert.deepEqual(rappelsDuDevis(complet, "", JOUR), []);
  assert.deepEqual(rappelsDeLaFacture(complet, JOUR), []);
});

cas("sans assureur nommé, rien n'est exigé : Atlas ne sait pas si ses travaux y sont soumis", () => {
  assert.deepEqual(manquesDuDevis(EN_REGLE, CLIENT, ""), []);
  assert.deepEqual(rappelsDuDevis(EN_REGLE, "", JOUR), []);
});

cas("l'attestation : un PDF, une photo JPEG ou PNG, de moins de 5 Mo", () => {
  assert.equal(refusDeLAttestation("application/pdf", 200_000), null);
  assert.equal(refusDeLAttestation("image/jpeg", 200_000), null);
  assert.equal(refusDeLAttestation("image/png", 200_000), null);
  assert.ok(refusDeLAttestation("image/gif", 200_000));
  assert.ok(refusDeLAttestation("application/pdf", 6 * 1024 * 1024));
  assert.ok(refusDeLAttestation("application/pdf", 0));
});

// Réglages tirait le n° TVA du SIREN tel qu'il le montre, espacé : « FRNaN384
// 560 942 » s'écrivait dans sa case à chaque « Reprendre » (30 décembre 2026).
cas("le n° TVA se tire du SIREN montré espacé comme du SIREN en chiffres", () => {
  assert.equal(numeroTvaFrancais("384560942"), "FR49384560942");
  assert.equal(numeroTvaFrancais(sirenDepuisSiret("384 560 942 00045") ?? ""), "FR49384560942");
  assert.equal(numeroTvaFrancais("542 051 180"), "FR59542051180");
});

// Réglages gardait le n° TVA tiré d'un premier SIRET, une fois enregistré :
// la mémoire de ce que Cause avait écrit ne survivait pas à l'écran fermé
// (revue du 30 décembre 2026). La règle se lit donc sur le numéro lui-même.
cas("sa fiche : le n° TVA vide ou juste d'un autre SIREN se récrit ; le sien, une faute, un étranger restent", () => {
  const siretB = "21180233500011";
  assert.equal(numeroTvaAReecrire(siretB, ""), true);
  assert.equal(numeroTvaAReecrire(siretB, "  "), true);
  assert.equal(numeroTvaAReecrire(siretB, "FR49384560942"), true, "celui du premier SIREN est resté");
  assert.equal(numeroTvaAReecrire(siretB, "FR49 384 560 942"), true);
  assert.equal(numeroTvaAReecrire(siretB, numeroTvaFrancais("211802335")), false);
  assert.equal(numeroTvaAReecrire(siretB, "FR94384560942"), false, "une faute de frappe a été écrasée");
  for (const sien of ["FR", "FRK7938483838", "BE0403170701"]) assert.equal(numeroTvaAReecrire(siretB, sien), false, sien);
  assert.equal(numeroTvaAReecrire("", "FR49384560942"), false, "sans SIRET, on ne sait pas lequel est juste");
});

console.log(`\n${ok} vérifications vertes.`);
