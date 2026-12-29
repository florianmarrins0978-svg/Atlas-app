/**
 * CE QUI MANQUE POUR QU'UN DEVIS OU UNE FACTURE SOIT EN RÈGLE — son choix 1A
 * du 3 octobre 2026 : *« elle doit bloquer s'il manque un prix ou une info
 * obligatoire qui n'a pas été remplie »*.
 *
 * Jusque-là, rien ne vérifiait une mention avant l'envoi : un SIRET oublié dans
 * Réglages, une adresse de client vide, un médiateur jamais saisi partaient
 * sur la pièce sans un mot (`docs/lot-mentions-facture-devis.md`). Le prix,
 * lui, bloquait déjà (`lignesEnAttenteDePrix`) ; il ne change pas.
 *
 * **Une seule règle pour l'écran et pour le serveur** (`CLAUDE.md` §3) : la
 * fenêtre qui dit ce qui manque et le refus qui l'empêche de partir lisent ces
 * deux fonctions.
 *
 * | Mention | Devis | Facture | Le texte |
 * |---|---|---|---|
 * | nom, adresse, SIRET de l'entreprise | oui | oui | CGI ann. II, 242 nonies A ; Code de la consommation, L111-1 |
 * | forme juridique (pour « EI » ou la forme de la société) | oui | oui | Code de commerce, R526-27 et R123-237 |
 * | capital et ville du RCS d'une société | oui | oui | R123-237 |
 * | médiateur de la consommation | oui | non | L616-1 |
 * | téléphone et courriel de l'entreprise | oui, sauf sous-traitance | non | Code de la consommation, R111-1, 1° |
 * | décennale, quand ses conditions la citent | oui | non | Code des assurances, L243-2 |
 * | adresse de l'assureur et attestation, quand un assureur est nommé | oui | oui | loi 96-603, art. 22-2 ; L243-2 |
 * | numéro de TVA d'un assujetti | non | oui | 242 nonies A, I-4° |
 * | nom du client | oui | oui | |
 * | adresse du client (à défaut celle du chantier) | non | oui | 242 nonies A, I-2° |
 * | numéro de TVA du donneur d'ordre, en autoliquidation | non | oui | 242 nonies A, I-4° |
 * | SIRET d'une entreprise en France ou d'un client public, au 1er septembre 2027 | non | oui | 242 nonies A, I-1° |
 *
 * **LA DÉCENNALE ET LE MÉDIATEUR RAPPELLENT, ILS NE BLOQUENT PAS** — sa règle
 * du 7 octobre 2026 : *« il ne faut pas que ces éléments bloquent les devis, il
 * faut que ça rappelle à l'utilisateur qu'il faut qu'il y souscrive ; s'il veut
 * être hors la loi, c'est son problème »*. Ils vivent donc dans `rappelsDuDevis`
 * et `rappelsDeLaFacture`, que l'écran montre et que le serveur n'oppose
 * jamais. Le blocage n'en vérifiait d'ailleurs rien : une photo quelconque
 * déposée comme attestation le levait (son essai du même jour). Le reste du
 * tableau ci-dessous bloque toujours.
 *
 * **La décennale ne se rappelle que si SES conditions générales la citent encore
 * entre crochets** une fois remplies, ou si un assureur est nommé (le texte d'origine ne la cite plus quand
 * rien n'est enregistré, 5 octobre 2026). Atlas ne sait pas si ses travaux y sont soumis (un
 * entretien de jardin ne l'est pas, une terrasse l'est) ; un crochet resté
 * vide, lui, partirait tel quel chez le client.
 */
import { formeADuCapital } from "./formes-juridiques";
import { enMinuscule } from "./capitale";
import { CROCHET_DECENNALE, conditionsGeneralesRemplies } from "./conditions-generales";
import { remarquesSurLAttestation, type AttestationLue } from "./attestation-lue";
import type { CeQueLOnFacture } from "./cadre-de-facturation";
import { attendUnSiret, type CiviliteChoisie } from "./civilite";
import { cheminAutorise, type Role } from "./acces-roles";
import { accesOuvert, type EtatAcces } from "./abonnements";

/**
 * Où il complète : l'écran de son entreprise, le client de son chantier (son
 * nom, son adresse), la fiche du client (son SIRET), ou la pièce elle-même (le
 * numéro de TVA du donneur d'ordre se saisit sur la facture).
 */
export type OuCompleter = "entreprise" | "client" | "fiche" | "piece";

/** Mon entreprise, où vivent les cases de l'artisan : la page que « Compléter » ouvre pour elles. */
export const PORTE_DE_MON_ENTREPRISE = "/reglages/identite";

/**
 * La page que « Compléter » ouvre : celle où la case vit.
 *
 * **Le SIRET du client vit sur sa fiche** (« Ses coordonnées »), avec
 * « À l'étranger » qui l'ôte : le formulaire du chantier ne l'enregistre pas
 * (`reprendreChantierAction`). Il y menait, et la case manquait (trouvée en
 * codant sa A du 27 décembre 2026). Un chantier sans client n'a pas de fiche :
 * le formulaire du chantier la fait naître.
 */
export function porteDuManque(
  ou: Exclude<OuCompleter, "piece">,
  ids: { chantierId: string; clientId: string | null }
): string {
  if (ou === "entreprise") return PORTE_DE_MON_ENTREPRISE;
  if (ou === "fiche" && ids.clientId !== null) return `/clients/${ids.clientId}/coordonnees`;
  return `/chantiers/${ids.chantierId}/coordonnees`;
}

export type Manque = { cle: string; libelle: string; ou: OuCompleter };

export type EmetteurAVerifier = {
  nom: string | null | undefined;
  adresse: string | null | undefined;
  siret: string | null | undefined;
  formeJuridique: string | null | undefined;
  capitalSocial: string | number | null | undefined;
  villeRcs: string | null | undefined;
  mediateurNom: string | null | undefined;
  assureurDecennale: string | null | undefined;
  regimeTva: "assujettie" | "franchise" | null | undefined;
  numeroTva: string | null | undefined;
  telephone: string | null | undefined;
  email: string | null | undefined;
  adresseAssureurDecennale: string | null | undefined;
  /** Une attestation déposée ; ce qui compte ici, c'est qu'elle existe. */
  attestationDecennale: boolean;
  /** Ce que l'IA y a lu au dépôt (`attestation-lue.ts`) ; absent : rien de lu. */
  attestationLue?: AttestationLue | null;
  /**
   * Le registre des entreprises n'a pas encore confirmé le SIRET tapé
   * (migration 0196) ; absent : rien à confirmer.
   */
  siretAConfirmer?: boolean;
};

export type ClientAVerifier = {
  nom: string | null | undefined;
  adresse: string | null | undefined;
  adresseChantier: string | null | undefined;
};

const vide = (v: string | number | null | undefined) => String(v ?? "").trim() === "";

/**
 * **LE SIRET DU CLIENT, MENTION DE LA FACTURE AU 1ER SEPTEMBRE 2027.** Le
 * SIREN du client entre à la liste (CGI ann. II, 242 nonies A, I-1°, rédaction
 * du décret 2024-1195) pour les factures émises à compter du 1er septembre 2026
 * chez une grande entreprise ou une ETI, du 1er septembre 2027 chez une PME ou
 * une micro-entreprise (loi 2023-1322, art. 91 ; Service-Public, « Mentions
 * obligatoires sur une facture », vérifiée le 11 août 2026). Cause tient ses
 * artisans pour des PME, comme son émission (`pieceDeLaFacture`) : d'où une
 * date, pas un réglage. Avant elle, la facture part sans, comme la loi le
 * permet.
 *
 * Son choix « Proposé » (`appli/soignee/ce-que-vous-facturez.html`) : elle
 * attend le SIRET, comme l'adresse. Le client qui en a un est celui dont les
 * pièces le portent (`attendUnSiret`) : une entreprise établie en France, ou un
 * client public, que Chorus Pro ne reçoit pas sans.
 */
export const JOUR_DU_SIRET_DU_CLIENT = "2027-09-01";

/** Le SIRET que sa facture réclame, ce `jour` (AAAA-MM-JJ, heure de Paris). */
export function siretDuClientManque(
  client: { nom: string | null | undefined; civilite: CiviliteChoisie; aLEtranger: boolean | null; siret: string | null },
  jour: string
): boolean {
  return jour >= JOUR_DU_SIRET_DU_CLIENT && attendUnSiret(client) && vide(client.siret);
}

/**
 * **CE QUE LA FACTURE QUE CAUSE ADRESSE À L'ARTISAN ATTEND DE MON ENTREPRISE** :
 * son SIRET et son adresse (`ceQueLaFactureCauseAttend`). Sans eux, le
 * paiement se range et sa facture part quand ils arrivent (sa réponse du
 * 28 décembre 2026 : *« elle attend le siret et l'adresse »*). Les deux questions de la création du compte se passent, et
 * rien ne les redemandait avant le prélèvement. Sa B du 27 décembre 2026
 * (`appli/soignee/siret-a-l-abonnement.html`) : une ligne sous le ruban de
 * l'essai, à l'accueil, tant qu'il manque, « Compléter » vers Mon entreprise.
 * L'adresse, mention de toute facture, la rejoint (sixième revue du lot « Ce
 * que vous facturez »).
 *
 * Elle parle tant qu'une facture peut venir (`accesOuvert`) : pendant l'essai
 * (le premier prélèvement) et abonné (chaque échéance), pas en lecture seule
 * ni le compte fermé, où Mon entreprise ne s'écrit plus. Son Atlas à lui n'a
 * pas d'abonnement, donc pas de facture Cause. Et seulement à qui ouvre Mon
 * entreprise : une ligne qu'on ne peut pas suivre s'apprend à être ignorée.
 * Pas de date : elle ne bloque que la facture de Cause, et ce qu'elle demande
 * sert aussi ses propres factures (« Votre SIRET », « L'adresse de votre
 * entreprise »).
 */
/** Ce que la facture Cause attend de l'artisan lui-même, ou du registre : les clés de ses manques. */
export type AttenteDeLArtisan = "siret" | "siret-registre" | "adresse";

/**
 * **La facture Cause attend le SIRET et l'adresse de l'artisan** (sa réponse
 * du 28 décembre 2026 : *« elle attend le siret et l'adresse »*). Le paiement
 * se range sans numéro, et sa facture part quand Mon entreprise les porte
 * (`emettreLesFacturesEnAttente`). L'accueil dit la même attente par la même
 * lecture (`phraseDeLaFactureCause`).
 *
 * **Et que le registre confirme ce SIRET** (sa réponse du même jour :
 * *« on attend »*), comme ses devis et ses factures l'attendent : la même
 * lecture (`manqueDuSiret`). Elle part à la confirmation
 * (`reconfirmerLeSiret`), que le réveil de chaque heure redemande
 * (`redemanderLeRegistrePourLaFile`).
 */
export function ceQueLaFactureCauseAttend(acheteur: {
  siret: string | null;
  siretAConfirmer: boolean;
  adresse: string | null;
}): AttenteDeLArtisan[] {
  const siret = manqueDuSiret(acheteur);
  return [...(siret ? [siret.cle] : []), ...(vide(acheteur.adresse) ? (["adresse"] as const) : [])];
}

export function phraseDeLaFactureCause(a: {
  abonnement: { statut: string } | null | undefined;
  acces: EtatAcces | null;
  entreprise: { siret: string | null; siretAConfirmer: boolean; adresse: string | null } | null;
  role: Role;
}): string | null {
  if (!a.abonnement || !a.entreprise || !accesOuvert(a.acces)) return null;
  if (!cheminAutorise(a.role, PORTE_DE_MON_ENTREPRISE)) return null;
  // Le registre qui n'a pas encore confirmé son SIRET ne se dit pas ici : la
  // facture l'attend aussi, mais il n'y a rien à taper dans Mon entreprise, et
  // le réveil de chaque heure le redemande (`redemanderLeRegistrePourLaFile`).
  const attendus = ceQueLaFactureCauseAttend(a.entreprise).flatMap((c) =>
    c === "siret" ? ["votre SIRET"] : c === "adresse" ? ["votre adresse"] : []
  );
  return attendus.length > 0 ? `Votre facture Cause attend ${attendus.join(" et ")}` : null;
}

/**
 * **Un assureur nommé dit que ses travaux y sont soumis**, et c'est le seul
 * signe qu'Atlas en ait. La loi veut alors, sur chaque devis et chaque facture,
 * les coordonnées de l'assureur (loi 96-603, art. 22-2) et l'attestation jointe
 * (C. ass. L243-2), sous-traitance comprise : ni l'une ni l'autre n'est du droit
 * de la consommation (`docs/check-up-legal-documents.md`, points 1 et 2).
 */
function manquesDeLAssurance(e: EmetteurAVerifier, jour: string): Manque[] {
  if (vide(e.assureurDecennale)) return [];
  const m: Manque[] = [];
  if (vide(e.adresseAssureurDecennale)) {
    m.push({ cle: "decennale-adresse", libelle: "L'adresse de votre assureur décennal", ou: "entreprise" });
  }
  if (!e.attestationDecennale) {
    m.push({ cle: "decennale-attestation", libelle: "Votre attestation d'assurance décennale", ou: "entreprise" });
  } else {
    // Ce que la lecture a trouvé sur le fichier déposé (7 octobre 2026) : une
    // photo quelconque, une attestation expirée, un autre assureur.
    for (const r of remarquesSurLAttestation(e.attestationLue, e.assureurDecennale, jour)) {
      m.push({ ...r, ou: "entreprise" });
    }
  }
  return m;
}

/**
 * LE SIRET DE L'ÉMETTEUR, lu d'une seule façon : ses devis et ses factures
 * (`manquesDeLEmetteur`) et la facture Cause qu'il reçoit
 * (`ceQueLaFactureCauseAttend`) l'attendent pareil.
 *
 * **Sa règle du 23 novembre 2026** : *« il ne faut pas le bloquer ; il ne
 * faut pas non plus qu'il puisse créer des comptes gratuits à
 * tire-larigot »*. Le compte et l'essai vivent ; ce qui a de la valeur, le
 * devis et la facture, attend le registre. Une entreprise toute neuve
 * attend un jour ou deux ; un numéro inventé n'envoie jamais rien.
 */
function manqueDuSiret(e: {
  siret: string | null | undefined;
  siretAConfirmer?: boolean;
}): (Manque & { cle: "siret" | "siret-registre" }) | null {
  if (vide(e.siret)) return { cle: "siret", libelle: "Votre SIRET", ou: "entreprise" };
  if (e.siretAConfirmer) {
    return { cle: "siret-registre", libelle: "Votre SIRET, que le registre des entreprises n'a pas encore confirmé", ou: "entreprise" };
  }
  return null;
}

function manquesDeLEmetteur(e: EmetteurAVerifier): Manque[] {
  const m: Manque[] = [];
  if (vide(e.nom)) m.push({ cle: "nom", libelle: "Le nom de votre entreprise", ou: "entreprise" });
  if (vide(e.adresse)) m.push({ cle: "adresse", libelle: "L'adresse de votre entreprise", ou: "entreprise" });
  const siret = manqueDuSiret(e);
  if (siret) m.push(siret);
  if (vide(e.formeJuridique)) {
    m.push({ cle: "forme", libelle: "Votre forme juridique (EI, SARL, SAS…)", ou: "entreprise" });
  } else if (formeADuCapital(e.formeJuridique)) {
    if (vide(e.capitalSocial)) m.push({ cle: "capital", libelle: "Le capital de votre société", ou: "entreprise" });
    if (vide(e.villeRcs)) m.push({ cle: "rcs", libelle: "La ville de votre RCS", ou: "entreprise" });
  }
  return m;
}

function manquesDuClient(c: ClientAVerifier, avecAdresse: boolean): Manque[] {
  const m: Manque[] = [];
  if (vide(c.nom)) m.push({ cle: "client-nom", libelle: "Le nom du client", ou: "client" });
  // **L'adresse n'est exigée que sur la FACTURE**, où le texte l'impose
  // (242 nonies A, I-2°). Sur un devis, aucun texte sûr ne l'exige : la
  // bloquer arrêterait un devis légitime, dicté sur place sans adresse.
  // L'adresse du chantier tient lieu d'adresse du client quand il n'en a pas
  // d'autre : c'est ce que le papier imprime (`adressesDuDocument`).
  if (avecAdresse && vide(c.adresse) && vide(c.adresseChantier)) {
    m.push({ cle: "client-adresse", libelle: "L'adresse du client", ou: "client" });
  }
  return m;
}

/** Ce qui manque à un devis pour partir. Vide : il part. */
export function manquesDuDevis(
  e: EmetteurAVerifier,
  client: ClientAVerifier,
  conditionsGenerales: string | null | undefined,
  sousTraitance = false
): Manque[] {
  const m = manquesDeLEmetteur(e);
  // **Le particulier doit pouvoir le joindre avant de signer** (R111-1, 1° :
  // « son numéro de téléphone et son adresse électronique »). Le papier les
  // imprimait quand ils étaient remplis, mais rien ne les réclamait
  // (`docs/check-up-legal-documents.md`, point 7). Même borne que le
  // médiateur : le droit de la consommation ne suit pas la sous-traitance.
  if (!sousTraitance && vide(e.telephone)) {
    m.push({ cle: "telephone", libelle: "Votre numéro de téléphone", ou: "entreprise" });
  }
  if (!sousTraitance && vide(e.email)) {
    m.push({ cle: "email", libelle: "Votre adresse e-mail", ou: "entreprise" });
  }
  return [...m, ...manquesDuClient(client, false)];
}

/**
 * Ce qu'on lui RAPPELLE avant d'envoyer un devis, sans l'empêcher de partir
 * (sa règle du 7 octobre 2026, en tête de ce fichier).
 */
export function rappelsDuDevis(
  e: EmetteurAVerifier,
  conditionsGenerales: string | null | undefined,
  jour: string,
  sousTraitance = false
): Manque[] {
  const m = manquesDeLAssurance(e, jour);
  // **Le médiateur ne protège qu'un consommateur** (L616-1) : un devis en
  // sous-traitance va à une entreprise, il n'en a pas besoin.
  if (!sousTraitance && vide(e.mediateurNom)) {
    m.push({ cle: "mediateur", libelle: "Votre médiateur de la consommation", ou: "entreprise" });
  }
  // **Ce qui compte, c'est ce qui s'IMPRIMERAIT** : sans décennale
  // enregistrée, le texte d'origine perd sa moitié décennale, et rien ne manque
  // (sa règle du 5 octobre 2026). Seul un crochet resté dans SES phrases
  // partirait tel quel chez le client.
  const imprimees = conditionsGeneralesRemplies(conditionsGenerales, { assureurDecennale: e.assureurDecennale });
  if (vide(e.assureurDecennale) && imprimees.includes(CROCHET_DECENNALE)) {
    m.push({ cle: "decennale", libelle: "Votre assurance décennale", ou: "entreprise" });
  }
  return m;
}

/** Ce qu'on lui rappelle avant d'émettre une facture, sans l'en empêcher. */
export function rappelsDeLaFacture(e: EmetteurAVerifier, jour: string): Manque[] {
  return manquesDeLAssurance(e, jour);
}

/** Ce qui manque à une facture pour partir. Vide : elle part. */
/**
 * CE QUE MON ENTREPRISE DOIT PORTER POUR QU'UNE FACTURE PARTE : l'émetteur
 * (`manquesDeLEmetteur`, le registre compris), son numéro de TVA hors
 * franchise, ce qu'il facture. La facture des travaux (`manquesDeLaFacture`)
 * et la facture d'acompte (`refusDeLaFactureDAcompte`) le lisent toutes deux :
 * une facture d'acompte est une facture (CGI ann. II, art. 242 nonies A).
 */
export function manquesDeMonEntreprisePourUneFacture(e: EmetteurAVerifier, ceQueVousFacturez: CeQueLOnFacture | null): Manque[] {
  const m = manquesDeLEmetteur(e);
  if (e.regimeTva !== "franchise" && vide(e.numeroTva)) {
    m.push({ cle: "tva", libelle: "Votre numéro de TVA intracommunautaire", ou: "entreprise" });
  }
  // Après le numéro de TVA, dans l'ordre de Mon entreprise.
  if (ceQueVousFacturez === null) m.push({ cle: "ce-que-vous-facturez", libelle: "Ce que vous facturez", ou: "entreprise" });
  return m;
}

export function manquesDeLaFacture(
  e: EmetteurAVerifier,
  client: ClientAVerifier & { civilite: CiviliteChoisie; aLEtranger: boolean | null; siret: string | null },
  autoliquidation: { active: boolean; numeroTvaClient: string | null | undefined },
  /**
   * Son réglage « Vous facturez » (`cadre-de-facturation.ts`). Sans réponse, la
   * facture attend, comme une adresse manquante : son choix B du 27 décembre
   * 2026, rien de coché d'office.
   */
  ceQueVousFacturez: CeQueLOnFacture | null,
  /** Le jour de l'émission (AAAA-MM-JJ, heure de Paris) : le SIRET du client en dépend. */
  jour: string
): Manque[] {
  const m = manquesDeMonEntreprisePourUneFacture(e, ceQueVousFacturez);
  const duClient = manquesDuClient(client, true);
  if (siretDuClientManque(client, jour)) duClient.push({ cle: "client-siret", libelle: "Le SIRET du client", ou: "fiche" });
  if (autoliquidation.active && vide(autoliquidation.numeroTvaClient)) {
    duClient.push({
      cle: "tva-client",
      libelle: `Le numéro de TVA de ${String(client.nom ?? "").trim() || "votre client"}`,
      ou: "piece",
    });
  }
  return [...m, ...duClient];
}

/** La phrase du refus côté serveur, quand l'écran a été contourné. */
export function phraseDesManques(manques: readonly Manque[]): string {
  // Seule la première lettre s'abaisse : « votre SIRET », pas « votre siret ».
  const liste = manques.map((x) => enMinuscule(x.libelle)).join(", ");
  return `Il manque une mention obligatoire : ${liste}.`;
}
