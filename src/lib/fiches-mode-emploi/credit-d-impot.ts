/**
 * Mode d'emploi : le crédit d'impôt des clients particuliers : attestations fiscales et avance immédiate.
 *
 * Chaque fiche se prouve contre le code (`scripts/test-mode-emploi.ts`) : la
 * règle, la recherche et le pourquoi vivent dans `src/lib/mode-emploi.ts`.
 *
 * **L'avance immédiate est branchée, jamais essayée avec l'Urssaf pour de
 * vrai** (`TODO.md`, « codes de l'Urssaf à attendre ») : ses fiches le disent
 * en réserve, plutôt que de l'enseigner comme un geste éprouvé.
 */
import type { FicheModeEmploi } from "../mode-emploi";

const SAP = "src/app/reglages/identite/ServicesALaPersonne.tsx";
const CASE = "src/components/atlas/CaseServicesALaPersonne.tsx";
const REGLE = "src/lib/services-a-la-personne.ts";
const ATTESTATION = "src/app/termines/attestations-fiscales/[client]/page.tsx";
const URSSAF_REGLAGE = "src/app/reglages/identite/AvanceImmediate.tsx";
const URSSAF_CLIENT = "src/app/clients/[id]/AvanceImmediateDuClient.tsx";
const URSSAF_FACTURE = "src/app/chantiers/[id]/facture/AvanceImmediateDeLaFacture.tsx";
const PAS_ENCORE_ESSAYEE = "Cette liaison est neuve : elle n'a pas encore servi avec un vrai compte Urssaf.";

export const FICHES_CREDIT_IMPOT: FicheModeEmploi[] = [
  // --- Le crédit d'impôt : la déclaration, la case, les heures ---------------
  {
    id: "credit-impot-declarer",
    ecran: "Mon entreprise",
    ou: "« Réglages » dans la barre du bas, puis « Mon entreprise », rubrique « Services à la personne »",
    intitule: "Faire profiter ses clients du crédit d'impôt des services à la personne",
    motsCles: ["credit", "impot", "impots", "services", "personne", "sap", "nova", "declaree", "declaration", "moitie"],
    geste:
      "Sous « Services à la personne », allumez « Mon entreprise est déclarée sur NOVA », remplissez le « N° de déclaration » " +
      "et « Déclarée le », puis déposez le « Logo des services à la personne ».",
    reserve:
      "Le logo est obligatoire : il se télécharge sur NOVA. Si vous faites aussi autre chose, allumez « Une activité à côté » : " +
      "la case de vos devis ne sera plus cochée d'office.",
    source: SAP,
    preuves: [
      'titre="Services à la personne"',
      'titre="Mon entreprise est déclarée sur NOVA"',
      'libelle="N° de déclaration"',
      'libelle="Déclarée le"',
      'libelle="Logo des services à la personne"',
      'titre="Une activité à côté"',
      "Obligatoire. Il se télécharge sur NOVA.",
    ],
  },
  {
    id: "credit-impot-case",
    ecran: "Devis",
    ou: "un chantier, son devis ou sa facture, sous les lignes",
    intitule: "Mettre le crédit d'impôt sur un devis ou une facture",
    motsCles: ["credit", "impot", "impots", "case", "cocher", "services", "personne", "recupere", "deduction", "mention"],
    geste:
      "Sur le devis, l'interrupteur « Services à la personne » dit ce que votre client récupère sur ses impôts. " +
      "Éteignez-le pour un devis normal. La facture reprend ce choix, et se change encore avant l'envoi.",
    reserve:
      "Il n'apparaît que pour une entreprise déclarée et un client particulier. Allumé, le PDF porte votre logo des " +
      "services à la personne et la mention du crédit d'impôt.",
    source: CASE,
    preuves: ['libelle="Services à la personne"'],
    ailleurs: [
      { source: REGLE, preuves: ["sur ses impôts", '"Devis normal"', '"Facture normale"', 'categorieDuClient(s.clientNom, s.clientCivilite) === "particulier"'] },
      { source: "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx", preuves: ["<CaseServicesALaPersonne"] },
      { source: "src/app/chantiers/[id]/facture/FactureClient.tsx", preuves: ["<CaseServicesALaPersonne"] },
    ],
  },
  {
    id: "credit-impot-heures",
    ecran: "Planning",
    ou: "la fiche d'intervention, dans « Planning », sous les travaux faits",
    intitule: "Noter les heures de chacun pour l'attestation fiscale du client",
    motsCles: ["heures", "heure", "temps", "minutes", "attestation", "fiscale", "intervenant", "duree", "passe"],
    geste:
      "Dans « Travaux à faire », sous les travaux, à « Combien d'heures ? », choisissez les heures et les minutes de " +
      "chaque personne, puis « Envoyer le retour du jour ».",
    reserve:
      "La question ne vient que pour une entreprise déclarée, sur un chantier dont la case « Services à la personne » est allumée. " +
      "Sans heures, l'attestation du client reste « À compléter ».",
    source: "src/app/planning/TravauxAFaire.tsx",
    preuves: ["Combien d&apos;heures ?", 'data-atlas="heures-d-un-intervenant"', "Heures de ${i.libelle}", "Envoyer le retour du jour"],
    ailleurs: [
      { source: "src/lib/heures-d-intervention.ts", preuves: ["Pour l'attestation de ${qui}."] },
      { source: "src/lib/attestation-fiscale.ts", preuves: ['a_completer: "À compléter"'] },
    ],
  },
  // --- L'attestation fiscale de janvier ---------------------------------------
  {
    id: "credit-impot-attestations",
    ecran: "Terminés",
    ou: "« Terminés » dans la barre du bas, du 1er janvier au 31 mars",
    intitule: "Envoyer à ses clients leur attestation fiscale de l'année",
    motsCles: ["attestation", "attestations", "fiscale", "fiscales", "impots", "janvier", "annuelle", "credit", "mars", "envoyer"],
    geste:
      "De janvier à fin mars, Terminés porte la ligne « Attestations fiscales » de l'année : touchez-la, puis le client. " +
      "Relisez son attestation, « Ouvrir le PDF » si besoin, puis « Envoyer à … ».",
    reserve:
      "Elle compte ce qui a été payé dans l'année. Une attestation à laquelle il manque quelque chose (des heures, une adresse) " +
      "le dit et ne part pas. Changée après l'envoi, elle propose « Renvoyer à … ».",
    source: "src/app/termines/LigneDesAttestations.tsx",
    preuves: ['href="/termines/attestations-fiscales"', "Attestations fiscales {annee}"],
    ailleurs: [
      { source: "src/lib/attestation-fiscale.ts", preuves: ["à envoyer, avant le 31 mars", '"Toutes envoyées"'] },
      { source: ATTESTATION, preuves: ["Ouvrir le PDF", 'data-atlas="ce-qui-manque-a-l-attestation"', "Envoyée le {jourEtMois(jourIso(a.envoyeeLe))}"] },
      { source: "src/app/termines/attestations-fiscales/[client]/EnvoyerLAttestation.tsx", preuves: ['${renvoi ? "Renvoyer" : "Envoyer"} à ${qui}'] },
    ],
  },
  // --- L'avance immédiate -----------------------------------------------------
  {
    id: "avance-immediate-relier",
    ecran: "Mon entreprise",
    ou: "« Réglages » dans la barre du bas, puis « Mon entreprise », sous « Services à la personne »",
    intitule: "Relier l'Urssaf pour l'avance immédiate du crédit d'impôt",
    motsCles: ["avance", "immediate", "urssaf", "relier", "codes", "cle", "identifiant", "nature", "delier"],
    geste:
      "Sous « Avance immédiate », touchez « Relier l'Urssaf » et remplissez « Identifiant », « Clé secrète », " +
      "« Identifiant Urssaf de l'entreprise » et « Code de la nature », que l'Urssaf vous donne. Puis « Relier ».",
    reserve:
      "Seulement pour une entreprise déclarée. Cause vérifie ces codes chez l'Urssaf avant de les garder ; « Délier » les retire. " +
      PAS_ENCORE_ESSAYEE,
    source: URSSAF_REGLAGE,
    preuves: [
      "Relier l&apos;Urssaf",
      'libelle="Identifiant"',
      'libelle="Clé secrète"',
      `libelle="Identifiant Urssaf de l'entreprise"`,
      'libelle="Code de la nature"',
      '"Relier"',
      "Délier",
    ],
    ailleurs: [{ source: "src/app/reglages/identite/IdentiteClient.tsx", preuves: ["{sap.declaree && <AvanceImmediate initiale={liaisonUrssaf} />}"] }],
  },
  {
    id: "avance-immediate-inscrire",
    ecran: "Client",
    ou: "« Chantiers », « Vos clients », puis son nom",
    intitule: "Inscrire un client à l'avance immédiate, pour qu'il ne paie que la moitié",
    motsCles: ["avance", "immediate", "urssaf", "inscrire", "inscription", "moitie", "iban", "prelevement", "particulier"],
    geste:
      "Sur sa fiche, touchez « L'inscrire à l'Urssaf », complétez ce qui manque (sa naissance, son IBAN), puis « Inscrire ». " +
      "L'Urssaf lui écrit : il a sept jours pour accepter.",
    reserve:
      "La rubrique n'apparaît qu'une fois l'Urssaf reliée, pour un client particulier. Son IBAN part à l'Urssaf, sans être gardé par Cause. " +
      "Inscrit, ses factures partent à l'Urssaf et ses devis n'ont plus d'acompte. " +
      PAS_ENCORE_ESSAYEE,
    source: URSSAF_CLIENT,
    preuves: ["L'inscrire à l'Urssaf", '"Inscrire"', "Son IBAN", "Ses factures partent à l'Urssaf.", "L'inscrire à nouveau"],
    ailleurs: [{ source: "src/lib/urssaf/branchement.ts", preuves: ["JOURS_POUR_ACCEPTER = 7"] }],
  },
  {
    id: "avance-immediate-facture",
    ecran: "Facture",
    ou: "un chantier, sa facture, sous la case « Services à la personne »",
    intitule: "Envoyer à l'Urssaf la facture d'un client inscrit à l'avance immédiate",
    motsCles: ["avance", "immediate", "urssaf", "transmettre", "verse", "versement", "suivi", "valide", "refusee"],
    geste:
      "Sur la facture, l'addition dit ce qu'il paie, son crédit d'impôt et ce que l'Urssaf vous verse. " +
      "Touchez « Envoyer à l'Urssaf », puis « Envoyer ». Le suivi dit ensuite s'il l'a validée, puis quand elle est versée.",
    reserve:
      "« Il paie autrement cette fois » l'envoie comme une facture ordinaire. Refusée par l'Urssaf, elle reste un brouillon. " +
      PAS_ENCORE_ESSAYEE,
    source: URSSAF_FACTURE,
    preuves: ["Son crédit d&apos;impôt", "Envoyer à l&apos;Urssaf", '"Envoyer"', "Il paie autrement cette fois", 'data-atlas="suivi-urssaf"'],
    ailleurs: [{ source: "src/lib/urssaf/branchement.ts", preuves: ["L'Urssaf vous verse ${enEuros(p.totalTtc)}", "Versée, ${enEuros(montant)}"] }],
  },
];
