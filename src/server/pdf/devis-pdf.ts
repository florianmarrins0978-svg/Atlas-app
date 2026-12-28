import Decimal from "decimal.js";
import { numeroDuDevisSurLePapier } from "@/lib/numero-documents";
import { mentionFranchise, sousFranchise } from "@/lib/franchise-tva";
import { MENTION_AUTOLIQUIDATION } from "@/lib/autoliquidation";
import { estUnClientProfessionnel } from "@/lib/civilite";
import { DEBUT_DES_TRAVAUX, TITRE_FORMULAIRE, paragraphesFormulaire } from "@/lib/retractation";
import { nomAvecForme } from "@/lib/formes-juridiques";
import {
  composerDocument,
  PALETTE_DOCUMENT,
  PIED_DOCUMENT,
  type DonneesDocument,
  type LigneDocument,
  type TraceDocument,
  type AnnexeDocument,
  type AttestationDocument,
  type LogoDocument,
  type OptionsDocument,
  type PageEnCases,
  type ServicesALaPersonneDocument,
} from "./document-commun";
import { jourNumerique } from "../../lib/jour";
import { mentionDAccord, phraseDeLaSignatureEnLigne } from "@/lib/devis-signe-en-ligne";
import {
  lireConditions,
  lignesConditionsDevis,
  type ConditionsLues,
} from "@/lib/conditions-documents";
import type { Allure } from "@/lib/allure-documents";
import type { PlacesDuPapier } from "@/lib/places-du-papier";
import { LIBELLE_TOTAL_A_PAYER } from "@/lib/lignes-du-papier";
import { LIBELLE_MAIN_DOEUVRE } from "@/lib/main-doeuvre-devis";
import { situationDeLaPiece, tableauImprime, type FormeEnCases } from "@/lib/tableau-en-cases";
import {
  TITRE_CONDITIONS_GENERALES,
  conditionsGeneralesRemplies,
  paragraphesConditionsGenerales,
} from "@/lib/conditions-generales";
import {
  echeancierDevis,
  libelleLigneAcompte,
  phrasesAcomptesDuDevis,
  type AcompteDevis,
  type EcheancierDevis,
} from "@/lib/acomptes-devis";

// Le devis, à l'image du modèle d'Arborea (`appli/devis-modele.html`).
//
// Pourquoi ce fichier est si court : la mise en page vit dans
// `document-commun.ts`, partagée avec la facture. Le modèle du patron donne aux
// deux pièces exactement la même feuille — en-tête, titre centré, colonnes
// émetteur/client, tableau réglé, totaux, notes, modalités, pied. Les copier
// aurait produit deux implémentations qui divergent (`CLAUDE.md` §3), et
// l'écart se serait vu sur ce que le client garde.
//
// Ne reste ici que ce qui appartient au devis : ses références d'en-tête, sa
// durée de validité, sa mention légale, et son cadre de signature.

export type LigneDevisPdf = LigneDocument;

export type DevisPdfData = DonneesDocument & {
  /**
   * Les sauts de page qu'il a posés dans l'aperçu (`devis.sauts_de_page`) :
   * `ligne:<id>`, `totaux`, `notes`, `modalites`. Ils partent avec le devis
   * envoyé, comme ses lignes.
   */
  sautsDePage?: readonly string[] | null;
  /** Les espaces qu'il a posés dans l'aperçu (`devis.espaces_de_page`), combien devant chaque élément. */
  espacesDePage?: Readonly<Record<string, number>> | null;
  numeroCommercial: string;
  numeroVersion: number;
  statut: "brouillon" | "envoye";
  dateEmission: string;
  /** Recopiée à la création. `null` : aucune durée ne s'imprime. */
  validiteJours?: number | null;
  /**
   * Les cinq autres conditions, recopiées elles aussi (migration 0064).
   *
   * **Elles n'arrivaient nulle part avant le 25 août 2026**, et c'est le patron
   * qui l'a vu : *« les autres qui sont en ON doivent-ils être visibles sur le
   * devis ? car je ne vois rien »*. `lignesConditionsDevis` composait déjà les
   * phrases ; seul l'aperçu des Réglages l'appelait.
   *
   * Absentes (`undefined`) sur les devis d'avant la migration : rien de plus ne
   * s'imprime, et ces documents-là sortent identiques à eux-mêmes.
   */
  conditionsReglees?: ConditionsLues | null;
  /**
   * Les acomptes posés sur le devis, en taux CUMULÉS (migration 0088).
   *
   * Le papier en tire deux choses par la règle commune : les lignes sous le
   * total — chaque acompte avec ce qui tombe ce jour-là, puis « Reste à régler
   * après acompte » et le montant, *« chez le client il faut marquer reste à
   * régler après acompte et le montant »* — et les phrases des notes.
   * Absents ou vides : la feuille sort comme avant, et la phrase du réglage
   * reste dans les notes.
   */
  acomptes?: readonly AcompteDevis[] | null;
  /**
   * « dont main d'œuvre HT » (migration 0090) — la lecture B du 12 septembre
   * 2026 : nommée sous le total HT, jamais comptée, les totaux ne bougent pas.
   * Absente ou nulle : pas de ligne.
   */
  mainDoeuvreHt?: string | null;
  /** Son titre, s'il en a donné un (migration 0092). Vide : rien ne s'imprime. */
  titre?: string | null;
  /**
   * Le régime de TVA figé sur le devis (migration 0118). En franchise, la
   * mention de l'article 293 B s'imprime au pied, comme sur la facture.
   */
  regimeTva?: "assujettie" | "franchise" | null;
  /**
   * La durée estimée des travaux, lue du chantier (« 2 jours »). Absente : rien
   * ne s'imprime, plutôt qu'une durée inventée (`CLAUDE.md` §4).
   */
  dureeEstimee?: string | null;
  /**
   * En sous-traitance, sans TVA (migration 0119, son choix B du 4 octobre
   * 2026) : ses lignes sont déjà à 0 %. Le papier ne porte ni ligne de TVA ni
   * « TTC », mais la mention d'autoliquidation ; et pas de formulaire de
   * rétractation, qui ne protège qu'un consommateur.
   */
  autoliquidation?: boolean;
};

/**
 * La durée de validité vient du DEVIS, plus d'une constante.
 *
 * Elle était écrite en dur — « 30 jours », la même pour tous les artisans, et
 * aucun écran ne la montrait. Un couvreur qui tient ses prix quinze jours
 * envoyait donc un devis qui l'engageait trente (`ARCHITECTURE.md` §102).
 *
 * **Elle est recopiée dans le devis à sa création**, comme l'identité : un
 * document garde ce qu'il portait. Les devis d'avant la migration 0040 valent
 * 30, ce que la constante écrivait — ils ne changent pas.
 */
function libelleValiditeDevis(jours: number | null | undefined): string | null {
  if (jours === null || jours === undefined) return null;
  return `${jours} jour${jours > 1 ? "s" : ""}`;
}

/**
 * Options d'impression du devis.
 *
 * **`sansChiffrage` — le devis rendu SANS un seul prix**, sa décision du
 * 21 août 2026 : *« le salarié ne doit pas avoir accès au prix. Est-ce que tu
 * peux me faire un PDF du devis sans les prix, ou est-ce que le plus simple
 * c'est de créer une fiche prestations sous le client ? [...] je pense que le
 * plus simple, ça serait de mettre le devis en PDF sans les prix. »*
 *
 * **C'est le bon choix, et pour une raison de fond :** une fiche
 * « prestations » saisie à côté serait une SECONDE liste de ce qui est à faire.
 * Le devis change — une ligne ajoutée au téléphone, une quantité corrigée — et
 * les deux divergent en silence ; l'équipe part alors avec la version d'avant.
 * Ici la feuille n'est pas un document de plus : c'est le devis lui-même, rendu
 * sans ses colonnes de prix. Rien à tenir à jour, rien qui puisse mentir.
 *
 * Le mécanisme existait déjà — la fiche de chantier du 20 août s'en sert
 * (`document-commun.ts`, `sansChiffrage`). Le rebâtir aurait fait deux mises en
 * page qui divergent sur les feuilles d'un même artisan.
 */
export type OptionsDevisPdf = {
  sansChiffrage?: boolean;
  /**
   * LE DEVIS EN CASES (migration 0260) : la forme qu'il a validée, ou `null`
   * pour la forme Cause. Comme l'allure, elle ne sert pas la feuille de
   * chantier, qui reste la feuille de travail qu'elle est.
   */
  forme?: FormeEnCases | null;
  /**
   * L'allure réglée par le patron (23 août 2026). Absente : le devis d'avant.
   *
   * **Elle ne sert PAS la feuille de chantier**, et c'est sa décision : le
   * réglage porte sur « le devis et la facture seulement ». Or la feuille sort
   * d'ici, par `sansChiffrage` — d'où le filtre plus bas, qui est la règle et
   * pas une précaution.
   */
  allure?: Allure | null;
  /** Son logo, lu par le dépôt. Suit exactement le sort de l'allure. */
  logo?: LogoDocument | null;
  /** La place du logo (migration 0222). Suit le logo. */
  places?: PlacesDuPapier | null;
  /** Ses logos en plus (migration 0222). Suivent le logo. */
  autresLogos?: OptionsDocument["autresLogos"];
  /** L'image propre du fond de page (migration 0227). Suit le logo. */
  imageDuFond?: LogoDocument | null;
  /**
   * La page sans son fond peint : l'écran « Placer mon logo » seul
   * (`OptionsDocument.sansPapier`). Aucun devis qui part ne s'en sert.
   */
  sansPapier?: boolean;
  /** L'attestation décennale figée sur ce devis, lue par le dépôt. */
  attestation?: AttestationDocument | null;
  /** Le logo et la mention des services à la personne, quand la case est retenue (migration 0178). */
  servicesALaPersonne?: ServicesALaPersonneDocument | null;
  /**
   * LE CLIENT A SIGNÉ SUR SON LIEN — sa planche du 17 novembre 2026. Son trait
   * se pose dans l'encadré « Bon pour accord », avec son nom et le jour (sans
   * l'heure : sa demande du 18 novembre), et la mention du pied ne lui réclame
   * plus une signature manuscrite qu'il a déjà donnée. Absente : le devis tel
   * qu'il part, encadré vide.
   */
  signature?: SignatureDuClient | null;
};

/** Le trait du client, son nom tel qu'il s'imprime, et le jour de son accord. */
export type SignatureDuClient = { png: Uint8Array; nom: string; jour: string };

/**
 * Le bloc « NOTES / CONDITIONS » : SON texte d'abord, les conditions réglées
 * dessous.
 *
 * **Pourquoi cet ordre, et pas l'inverse.** Ce qu'il a écrit à la main parle de
 * CE chantier — l'accès par le portail de gauche, la cour à dégager la veille.
 * C'est ce que le client doit lire en premier ; les conditions de paiement sont
 * les mêmes sur tous ses devis.
 *
 * **Et rien ne se perd.** Le champ libre n'est ni remplacé ni réécrit : les
 * lignes réglées s'ajoutent dessous. Quand il n'a rien écrit, le bloc ne porte
 * qu'elles — ce qui est exactement la proposition A de la planche 60, sans
 * qu'il ait eu à choisir entre les deux.
 *
 * **Le montant de l'acompte s'écrit ICI parce que le total y est connu.** Dans
 * l'aperçu des Réglages il ne l'est pas, et `lignesConditionsDevis` le tait
 * plutôt que d'inventer un chiffre — un montant supposé à cet endroit finirait
 * imprimé chez un client (`CLAUDE.md` §4).
 */
/**
 * Deux voix dans le même bloc : SON texte, en maigre, puis les conditions
 * réglées, **en gras** — sa demande du 12 septembre 2026 : *« le bloc Notes /
 * conditions en gras : mode de règlement, acompte, solde, moyens de paiement,
 * retard »*. Le gras porte sur ce qui engage et se calcule ; ce qu'il a tapé
 * à la main reste ce qu'il est, une note.
 */
function blocNotes(data: DevisPdfData, sansPrix: boolean): { sien: string | null; reglees: string[] } {
  const sien = data.conditionsPaiement?.trim() || null;
  // **Aucune condition sur la feuille de chantier.** Elle part chez un salarié,
  // sans un prix : « acompte de 30 % » y serait un montant, et le document
  // cesserait d'être ce qu'il annonce. C'est la règle que suit déjà l'IBAN.
  if (sansPrix) return { sien, reglees: [] };

  const reglees = lignesConditionsDevis(
    lireConditions(data.conditionsReglees),
    data.totalTtc,
    phrasesAcomptesDuDevis(data.statut, data.acomptes ?? [], data.totalTtc),
    estUnClientProfessionnel(data.clientNom, data.clientCivilite)
  );
  return { sien, reglees };
}

/**
 * Les conditions générales, après le bon pour accord — sa demande du
 * 12 septembre 2026. Sur une feuille de chantier, rien : elle ne s'accepte pas.
 * Vides (il a tout effacé), rien non plus, pas même le titre.
 */
function annexeConditionsGenerales(data: DevisPdfData, sansPrix: boolean) {
  // Un devis d'avant la 0064 n'a pas de conditions figées du tout : il sort
  // sans cette annexe — la règle de `conditionsReglees`.
  if (sansPrix || !data.conditionsReglees) return null;
  // **Les articles 9 et 11 se remplissent ici** (migration 0094) : l'assureur et
  // le médiateur sont saisis une fois dans Mon entreprise, et ce sont ceux
  // FIGÉS sur ce devis — pas ceux d'aujourd'hui. Un crochet dont la valeur
  // manque reste un crochet : il vaut mieux qu'il se voie sur le papier plutôt
  // qu'une phrase s'achève sur un deux-points vide.
  const paragraphes = paragraphesConditionsGenerales(
    conditionsGeneralesRemplies(lireConditions(data.conditionsReglees).conditionsGenerales, {
      assureurDecennale: data.entrepriseAssureurDecennale,
      adresseAssureurDecennale: data.entrepriseAdresseAssureurDecennale,
      contratDecennale: data.entrepriseContratDecennale,
      couvertureDecennale: data.entrepriseCouvertureDecennale,
      mediateurNom: data.entrepriseMediateurNom,
      mediateurCoordonnees: data.entrepriseMediateurCoordonnees,
    })
  );
  return paragraphes.length ? { genre: "conditions" as const, titre: TITRE_CONDITIONS_GENERALES, paragraphes } : null;
}

/**
 * Le formulaire de rétractation, en dernière page — obligatoire pour un devis
 * accepté à distance ou chez le client (L221-5, L221-9 ; choix du 3 octobre
 * 2026). Jamais sur la feuille de chantier : elle ne s'accepte pas.
 */
function annexeFormulaire(data: DevisPdfData, sansPrix: boolean) {
  if (sansPrix || data.autoliquidation) return null;
  return {
    genre: "retractation" as const,
    titre: TITRE_FORMULAIRE,
    paragraphes: paragraphesFormulaire({
      nom: nomAvecForme(data.entrepriseNom, data.entrepriseFormeJuridique),
      adresse: data.entrepriseAdresse,
      email: data.entrepriseEmail,
      numeroDevis: data.numeroCommercial,
      dateDevis: jourNumerique(data.dateEmission),
    }),
  };
}

/**
 * La phrase du pied d'un devis. La validité n'y est nommée que si elle
 * s'imprime : « valable selon la durée indiquée ci-dessus » restait écrit sur
 * un devis dont il avait retiré la durée, et renvoyait à une ligne absente.
 */
function mentionDuDevis(d: DevisPdfData, signature: SignatureDuClient | null): string {
  const validite = libelleValiditeDevis(d.validiteJours);
  const base =
    `Devis établi par ${d.entrepriseNom}` +
    (validite ? `, valable ${validite}. ` : ". ") +
    mentionDAccord(signature?.jour ?? null);
  // L'autoliquidation passe avant le taux : à 0 % sur un devis d'avant 0118,
  // `sousFranchise` répondrait « franchise » (la même garde que la facture).
  if (d.autoliquidation) return `${base} ${MENTION_AUTOLIQUIDATION}`;
  return enFranchise(d) ? `${base} ${mentionFranchise(d.dateEmission)}` : base;
}

/**
 * Le devis est-il en franchise ? L'autoliquidation d'abord, pour la raison
 * écrite juste au-dessus : la mention, les colonnes et le mot du total se
 * lisent sur cette seule réponse.
 */
function enFranchise(d: DevisPdfData): boolean {
  return !d.autoliquidation && sousFranchise(d.regimeTva, d.tauxTva);
}

/**
 * Les lignes SOUS le total TTC : chaque acompte avec ce qui tombe ce jour-là,
 * puis le reste à régler. Rien quand le devis n'en porte aucun — la feuille
 * d'avant sort à l'identique.
 */
/**
 * Sous le Total TTC : chaque acompte en gris, puis « Reste à régler » dans la
 * fonte du total — sa planche du 14 septembre 2026.
 */
function lignesApresTotal(echeancier: EcheancierDevis): { libelle: string; montant: string; style?: "doux" | "grand" }[] {
  if (!echeancier.lignes.length) return [];
  return [
    ...echeancier.lignes.map((l) => ({ libelle: libelleLigneAcompte(l), montant: l.montant, style: "doux" as const })),
    { libelle: "Reste à régler", montant: echeancier.reste, style: "grand" as const },
  ];
}

/**
 * Les références du devis, chacune sous sa donnée : la forme Cause les écrit
 * en haut à droite, le devis en cases dans ses cases. Une seule liste, pour
 * que les deux formes disent la même chose.
 */
function referencesDuDevis(data: DevisPdfData, sansPrix: boolean): { donnee: string; libelle: string; valeur: string }[] {
  const validite = libelleValiditeDevis(data.validiteJours);
  return [
    // Jour/mois/année : personne, en France, ne lit « 2026-08-04 » sur un
    // devis. Le format ISO reste celui de la base, jamais celui du papier.
    { donnee: "date", libelle: "Date", valeur: jourNumerique(data.dateEmission) },
    // Absente quand l'artisan l'a retirée : une ligne « Validité : — » ferait
    // croire à une donnée perdue.
    ...(validite ? [{ donnee: "validite", libelle: "Validité", valeur: validite }] : []),
    // Le début des travaux, obligatoire pour un particulier (L111-1, 2A) ; la
    // durée, quand le chantier la connaît. Rien sur la feuille de travail.
    ...(sansPrix ? [] : [{ donnee: "debut", libelle: "Début des travaux", valeur: DEBUT_DES_TRAVAUX }]),
    ...(!sansPrix && data.dureeEstimee ? [{ donnee: "duree", libelle: "Durée estimée", valeur: data.dureeEstimee }] : []),
  ];
}

/**
 * La page du devis en cases : la forme qu'il a validée, imprimée selon sa
 * situation par la règle (`tableauImprime`), et ce que ses cases montrent.
 * L'acompte est la somme de ceux que l'échéancier demande.
 */
function pageEnCases(
  data: DevisPdfData,
  forme: FormeEnCases,
  references: ReturnType<typeof referencesDuDevis>,
  echeancier: EcheancierDevis,
  mainDoeuvre: string | null,
  tva: { franchise: boolean; sansTva: boolean }
): PageEnCases {
  const acompte = echeancier.lignes.reduce((somme, l) => somme.plus(l.montant), new Decimal(0));
  return {
    tableau: tableauImprime(
      forme,
      situationDeLaPiece("devis", { ...tva, reductionPourcent: data.reductionPourcent ?? null, mainDoeuvre: mainDoeuvre !== null })
    ),
    cases: {
      numero: numeroDuDevisSurLePapier(data.numeroCommercial, data.numeroVersion),
      ...(data.titre?.trim() ? { titre: data.titre.trim() } : {}),
      ...Object.fromEntries(references.map((r) => [r.donnee, r.valeur])),
    },
    totaux: {
      ...(mainDoeuvre ? { mo: mainDoeuvre } : {}),
      ...(echeancier.lignes.length ? { acompte: acompte.toFixed(2) } : {}),
    },
  };
}

export async function composerDevisPdf(
  data: DevisPdfData,
  options: OptionsDevisPdf = {}
): Promise<{ pdf: Uint8Array; trace: TraceDocument }> {
  const sansPrix = Boolean(options.sansChiffrage);
  // La feuille de travail ne se signe pas : elle n'a ni cadre ni accord.
  const signature = sansPrix ? null : (options.signature ?? null);
  const notes = blocNotes(data, sansPrix);
  const references = referencesDuDevis(data, sansPrix);
  const echeancier = echeancierDevis(data.acomptes ?? [], data.totalTtc);
  // Nommée sous le total HT de la forme Cause, dans sa case sur le devis en cases.
  const mainDoeuvre = data.mainDoeuvreHt || null;
  // Une seule réponse pour la page en cases comme pour la forme Cause.
  const franchise = enFranchise(data);
  const sansTvaDue = !!data.autoliquidation || franchise;
  return composerDocument({ ...data, conditionsPaiement: notes.sien }, {
    enCases: sansPrix || !options.forme ? null : pageEnCases(data, options.forme, references, echeancier, mainDoeuvre, { franchise, sansTva: sansTvaDue }),
    // La feuille de chantier ne reprend pas ses sauts : ils mettent en page le
    // devis qu'il envoie, pas la feuille de travail qu'on en tire.
    sauts: sansPrix ? [] : (data.sautsDePage ?? []),
    espaces: sansPrix ? {} : (data.espacesDePage ?? {}),
    sansChiffrage: options.sansChiffrage,
    // Les conditions réglées, en gras, sous ses notes.
    notesEnGras: notes.reglees,
    // « dont main d'œuvre HT », sous le total HT, sans rien changer aux totaux.
    sousLeTotalHt: mainDoeuvre ? [{ libelle: LIBELLE_MAIN_DOEUVRE, montant: mainDoeuvre }] : [],
    // L'échéancier sous le total ; `sansChiffrage` le saute avec les totaux.
    apresTotal: lignesApresTotal(echeancier),
    // En franchise comme en sous-traitance, aucune TVA ; en franchise, ni
    // « TVA % » ni « TOTAL TTC » dans les colonnes (sa A du 6 décembre 2026).
    sansTva: sansTvaDue,
    sansColonnesDeTva: franchise,
    libelleTotalTtc: sansTvaDue ? LIBELLE_TOTAL_A_PAYER : undefined,
    // Ses conditions générales, après le bon pour accord.
    // Ses conditions générales, puis le formulaire de rétractation.
    annexes: [annexeConditionsGenerales(data, sansPrix), annexeFormulaire(data, sansPrix)].filter(
      (a): a is AnnexeDocument => a !== null
    ),
    // **Sa décision du 23 août : le devis et la facture SEULEMENT.** La feuille
    // de chantier sort de la même fabrique, avec `sansChiffrage` — sans ce
    // filtre, elle aurait pris l'allure réglée pour les documents du client
    // alors qu'elle est interne, et il ne l'aurait pas demandé.
    allure: sansPrix ? null : options.allure,
    // **Le logo suit la même règle que l'allure, et pour la même raison.** La
    // feuille de chantier est interne : elle n'a pas à porter la marque qu'on
    // met sur ce que le client garde, et il ne l'a pas demandé.
    logo: sansPrix ? null : options.logo,
    places: sansPrix ? null : options.places,
    autresLogos: sansPrix ? [] : options.autresLogos,
    imageDuFond: sansPrix ? null : options.imageDuFond,
    sansPapier: options.sansPapier,
    // La feuille de chantier ne s'envoie pas au client : rien à y prouver.
    attestation: sansPrix ? null : options.attestation,
    // Ni crédit d'impôt : elle n'est ni un devis ni une facture.
    servicesALaPersonne: sansPrix ? null : options.servicesALaPersonne,
    // **Sans les prix, ce n'est plus un devis : c'est la feuille de travail.**
    // Garder le titre « DEVIS » sur un document qu'un salarié emporte ferait
    // croire à un devis amputé — et le client à qui on le montrerait par erreur
    // y verrait un engagement sans montant.
    //
    //
    // **Le brouillon porte le même titre que l'envoyé** : sa décision du
    // 15 décembre 2026, « l'utilisateur sait que c'est un brouillon, il ne l'a
    // pas envoyé encore ». Le risque qu'un brouillon téléchargé parte sans
    // le dire lui a été montré, et il l'a pris (`ARCHITECTURE.md` §695).
    titre: sansPrix ? "FEUILLE DE CHANTIER" : "DEVIS",
    // Le numéro à droite du titre, plus dans les références (sa planche).
    numero: numeroDuDevisSurLePapier(data.numeroCommercial, data.numeroVersion),
    titreLibre: sansPrix ? null : data.titre,
    references: references.map((r): [string, string] => [r.libelle, r.valeur]),
    titreNotes: "NOTES / CONDITIONS",
    // **Ni « bon pour accord » ni cadre à signer sur la feuille de travail.**
    // Elle ne s'accepte pas : elle se lit sur le chantier. Lui laisser la
    // mention du devis en ferait un document qu'un client pourrait signer, sans
    // qu'aucun montant n'y figure.
    mentionLegale: (d) =>
      sansPrix
        ? `Feuille de travail établie par ${d.entrepriseNom} d'après le devis ` +
          "correspondant. Elle ne vaut ni devis ni facture, et n'appelle aucun paiement."
        : mentionDuDevis({ ...data, entrepriseNom: d.entrepriseNom }, signature),
    cadreSignature: !sansPrix,
    signature: signature
      ? { png: signature.png, phrase: phraseDeLaSignatureEnLigne(signature.nom, signature.jour) }
      : null,
  });
}

export async function genererPdfDevis(
  data: DevisPdfData,
  options: OptionsDevisPdf = {}
): Promise<Uint8Array> {
  return (await composerDevisPdf(data, options)).pdf;
}

// Réexportés pour ne pas casser les contrôles et les appelants existants.
export type { TraceDocument as TraceDevis, TexteTrace, TraitTrace, CadreTrace } from "./document-commun";
export const PIED_DEVIS = PIED_DOCUMENT;
export const PALETTE_DEVIS = PALETTE_DOCUMENT;
