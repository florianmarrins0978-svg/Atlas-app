import { sousFranchise } from "@/lib/franchise-tva";
import { mentionDeLaFacture, type MentionDeLaFacture } from "@/lib/mention-de-la-facture";
import { categorieDuClient } from "@/lib/civilite";
import { MOTS_DES_OPERATIONS, type CeQueLOnFacture } from "@/lib/cadre-de-facturation";
import {
  composerDocument,
  type DonneesDocument,
  type LigneDocument,
  type PageEnCases,
  type TraceDocument,
  type AttestationDocument,
  type LogoDocument,
  type OptionsDocument,
  type ServicesALaPersonneDocument,
} from "./document-commun";
import { situationDeLaPiece, tableauImprime, type FormeEnCases } from "@/lib/tableau-en-cases";
import { jourNumerique } from "../../lib/jour";
import type { Allure } from "@/lib/allure-documents";
import type { PlacesDuPapier } from "@/lib/places-du-papier";
import { LIBELLE_MAIN_DOEUVRE } from "@/lib/main-doeuvre-devis";
import { LIBELLE_TOTAL_A_PAYER } from "@/lib/lignes-du-papier";
import { echeancierDevis, modeDeReglement, type AcompteDevis } from "@/lib/acomptes-devis";
import {
  netAPayer,
  nomSurLaFacture,
  phraseMontantsVerses,
  tamponAcquittee,
  totalRecu,
  type ReglementRecu,
} from "@/lib/acomptes-facture";
import { lireConditions, lignesConditionsFacture, type ConditionsLues } from "@/lib/conditions-documents";
import { enEuros } from "@/lib/euros";
import { totauxAvecReduction } from "@/lib/reduction-devis";

// LA FACTURE — le même papier que le devis, sa planche du 14 septembre 2026
// (`appli/le-papier-devis-et-facture.html`) : *« il faut uniformiser les deux
// car c'est la même chose, c'est le titre qui change »*.
//
// Tout ce que le devis imprime, la facture l'imprime aussi — c'est
// `document-commun.ts` qui dessine : les colonnes des pros, la main d'œuvre
// nommée sous le total, les conditions réglées en gras. Ne vit ici que ce qui
// n'a de sens qu'une fois le chantier fait :
//
// - **les acomptes reçus sous le Total TTC**, chacun sa ligne, puis « Net à
//   payer » — la somme des acomptes ne s'écrit pas, elle se déduit ;
// - **« Montants versés »** dans les notes : le moyen, le numéro du chèque, la
//   date, le montant ;
// - **le tampon « Acquittée le … »** quand plus rien n'est dû ;
// - **la main d'œuvre TTC, pour information** — ce qu'un client demande pour
//   son crédit d'impôt.
// - **Aucun cadre de signature.** Une facture ne se signe pas, elle se règle.
// - **En cases** (sa A et B du 28 décembre 2026) : son tableau, ses cases du
//   haut et ses totaux, le net à payer dans sa case.
//
// **La mention légale du pied reste scellée** : pénalités de retard, indemnité
// de 40 €, absence d'escompte — la loi, pas un réglage. Elle ne se répète donc
// pas dans les conditions en gras. Et la franchise de TVA n'est imprimée que si
// le régime est nul, jamais « au cas où ».

export type LigneFacturePdf = LigneDocument;

export type FacturePdfData = DonneesDocument & {
  numeroCommercial: string;
  dateEmission: string;
  dateEcheance?: string | null;
  /** Le numéro du devis dont la facture est issue, quand il est connu. */
  numeroDevis?: string | null;
  regimeTva?: "assujettie" | "franchise" | null;
  /** « dont main d'œuvre HT », recopiée du devis (migration 0092). */
  mainDoeuvreHt?: string | null;
  /** Son titre, s'il en a donné un (migration 0092). Vide : rien ne s'imprime. */
  titre?: string | null;
  /** Les acomptes du devis, pour nommer le rang de chaque règlement reçu. */
  acomptesDuDevis?: readonly AcompteDevis[] | null;
  /** Ce qui a été reçu, dans l'ordre où c'est tombé. */
  reglements?: readonly ReglementRecu[] | null;
  /**
   * **Elle naît payée** : la facture d'abonnement de Cause, débitée par carte
   * avant d'être écrite. Rien ne se déduit sous le total ni ne reste à payer ;
   * ses conditions le disent (« Payée par carte le … »). La facture d'acompte,
   * qui naît payée elle aussi, a son propre papier (`composerFactureDAcomptePdf`).
   */
  naitPayee?: boolean;
  /** Les conditions figées sur le devis d'origine — ou celles des Réglages, sans devis. */
  conditionsReglees?: ConditionsLues | null;
  /** La date des travaux (migration 0118). Nulle sur les factures d'avant : rien ne s'imprime. */
  dateTravaux?: string | null;
  /** Sous-traitance du bâtiment, sans TVA (`src/lib/autoliquidation.ts`). */
  autoliquidation?: boolean;
  /**
   * Ce que la facture porte (`categorieDeLaFacture`), imprimé dans ses
   * références (sa planche du 27 décembre 2026). Nul sur une facture d'avant
   * la migration 0262 : rien ne s'imprime.
   */
  categorieOperations?: CeQueLOnFacture | null;
  /** L'option pour les débits, figée à l'émission (migration 0262). */
  tvaSurLesDebits?: boolean;
  /**
   * L'entreprise cliente établie hors de France (migration 0263), figée à
   * l'émission : sa pièce part en PDF (`recoitLaFactureElectronique`). Rien ne
   * s'imprime de plus.
   */
  clientALEtranger?: boolean | null;
};

export function mentionLegaleFacture(data: FacturePdfData): MentionDeLaFacture {
  return mentionDeLaFacture({
    acheteur: categorieDuClient(data.clientNom, data.clientCivilite),
    autoliquidation: Boolean(data.autoliquidation),
    franchise: enFranchise(data),
    dateEmission: data.dateEmission,
    tvaSurLesDebits: data.tvaSurLesDebits === true,
    categorie: data.categorieOperations ?? null,
  });
}

/** « Opérations », la dernière des références de la facture : la catégorie, en toutes lettres. */
function referenceDesOperations(data: FacturePdfData): { donnee: string; libelle: string; valeur: string }[] {
  return data.categorieOperations ? [{ donnee: "operations", libelle: "Opérations", valeur: MOTS_DES_OPERATIONS[data.categorieOperations] }] : [];
}

/**
 * La facture est-elle en franchise ? L'autoliquidation passe avant le taux, pour
 * la raison écrite dans `mentionDeLaFacture` : la mention, les colonnes et le
 * mot du total se lisent sur cette seule réponse.
 */
function enFranchise(data: FacturePdfData): boolean {
  return !data.autoliquidation && sousFranchise(data.regimeTva, data.tauxTva);
}

export type OptionsFacturePdf = {
  allure?: Allure | null;
  logo?: LogoDocument | null;
  /** La place du logo (migration 0222) : figée sur la facture émise, comme l'allure. */
  places?: PlacesDuPapier | null;
  /** Ses logos en plus (migration 0222) : ceux que la place figée allume. */
  autresLogos?: OptionsDocument["autresLogos"];
  /** L'image propre du fond de page (migration 0227), quand la place figée la porte. */
  imageDuFond?: LogoDocument | null;
  /** La page sans son fond peint : l'écran « Placer mon logo » seul (`OptionsDocument.sansPapier`). */
  sansPapier?: boolean;
  /** L'attestation décennale figée sur cette facture, lue par le dépôt. */
  attestation?: AttestationDocument | null;
  /** Le logo et la mention des services à la personne, quand la case est retenue (migration 0178). */
  servicesALaPersonne?: ServicesALaPersonneDocument | null;
  /** La facture d'exemple des Réglages : EXEMPLE en travers de la page. */
  exemple?: boolean;
  /** Pour une Factur-X (`facture-x-pdf.ts`) : polices embarquées, sans verrou. */
  archivable?: boolean;
  /**
   * LA FACTURE EN CASES (migration 0278) : la forme qu'elle imprime, figée à
   * l'émission, ou `null` pour la forme Cause.
   */
  forme?: FormeEnCases | null;
};

/**
 * Sous le Total TTC : chaque acompte reçu en gris — « Acompte 30 % », « Acompte
 * 50 % », « Acompte » —, puis « Net à payer » dans la fonte du total. En cases,
 * le net à payer a sa case aux totaux (`obligatoires`) : il ne s'écrit pas une
 * seconde fois dessous.
 *
 * **Le trait d'union, jamais le « moins » typographique** : WinAnsi ne le
 * connaît pas, et l'acompte sortirait « ? » (avant la reprise de pdf-lib,
 * `ARCHITECTURE.md` §725, c'était toute la facture qui ne se générait plus).
 */
function lignesApresTotal(data: FacturePdfData, enCases: boolean): { libelle: string; montant: string; style?: "doux" | "grand" }[] {
  // Elle naît payée (`naitPayee`) : rien ne se déduit ni ne reste à payer.
  if (data.naitPayee) return [];
  const reglements = data.reglements ?? [];
  const acomptes = data.acomptesDuDevis ?? [];
  return [
    ...reglements.map((g) => ({
      libelle: nomSurLaFacture(g, acomptes),
      montant: `-${g.montant}`,
      style: "doux" as const,
    })),
    ...(enCases ? [] : [{ libelle: "Net à payer", montant: netAPayer(data.totalTtc, reglements), style: "grand" as const }]),
  ];
}

/**
 * Les références de la facture, chacune sous sa donnée : la forme Cause les
 * écrit en haut à droite, la facture en cases dans ses cases. Une seule liste,
 * pour que les deux formes disent la même chose.
 */
function referencesDeLaFacture(data: FacturePdfData): { donnee: string; libelle: string; valeur: string }[] {
  return [
    { donnee: "date", libelle: "Date", valeur: jourNumerique(data.dateEmission) },
    ...(data.dateEcheance ? [{ donnee: "echeance", libelle: "Échéance", valeur: jourNumerique(data.dateEcheance) }] : []),
    ...(data.dateTravaux ? [{ donnee: "travaux", libelle: "Travaux réalisés", valeur: jourNumerique(data.dateTravaux) }] : []),
    ...(data.numeroDevis ? [{ donnee: "devis", libelle: "Devis", valeur: data.numeroDevis }] : []),
    ...referenceDesOperations(data),
  ];
}

/**
 * La page de la facture en cases : sa forme, imprimée selon sa situation
 * (`tableauImprime`), ses cases et ses totaux. Les acomptes reçus se lisent
 * dans leur case, chacun nommé dessous ; le net à payer dans la sienne.
 */
function pageEnCases(
  data: FacturePdfData,
  forme: FormeEnCases,
  references: ReturnType<typeof referencesDeLaFacture>,
  tva: { franchise: boolean; sansTva: boolean }
): PageEnCases {
  const reglements = data.reglements ?? [];
  return {
    tableau: tableauImprime(
      forme,
      situationDeLaPiece("facture", {
        ...tva,
        reductionPourcent: data.reductionPourcent ?? null,
        mainDoeuvre: !!data.mainDoeuvreHt,
        operations: referenceDesOperations(data).length > 0,
      })
    ),
    cases: {
      numero: data.numeroCommercial,
      ...(data.titre?.trim() ? { titre: data.titre.trim() } : {}),
      ...Object.fromEntries(references.map((r) => [r.donnee, r.valeur])),
    },
    totaux: {
      ...(data.mainDoeuvreHt ? { mo: data.mainDoeuvreHt } : {}),
      ...(reglements.length ? { acompte: totalRecu(reglements) } : {}),
      net: netAPayer(data.totalTtc, reglements),
    },
  };
}

function notesEnGras(data: FacturePdfData): string[] {
  const conditions = lireConditions(data.conditionsReglees);
  const mode = data.acomptesDuDevis?.length
    ? modeDeReglement(echeancierDevis(data.acomptesDuDevis, data.totalTtc))
    : null;
  return lignesConditionsFacture(conditions, mode, phraseMontantsVerses(data.reglements ?? []));
}

/**
 * « Pour information, montant de la main d'œuvre TTC : 513,00 €. » — la main
 * d'œuvre nette de remise, au taux de SES lignes. Une information, pas un total.
 *
 * **Le taux se lit sur la facture, et seulement quand il n'y en a qu'un**
 * (check-up du 7 octobre 2026). Calculée au taux du document, une main
 * d'œuvre à 10 % sur une facture à 20 % s'annonçait 9 % trop chère, et c'est
 * ce chiffre que le client reprend pour son crédit d'impôt. Avec plusieurs
 * taux, rien ne dit lequel porte la main d'œuvre : la ligne se tait plutôt
 * que d'inventer (`docs/AGENT.md` §3).
 *
 * **Le TTC se compte par LA règle des totaux** (vague 2 des doublons,
 * 17 décembre 2026) : le HT remisé arrondi, puis sa TVA. Recalculé ici d'un
 * trait à pleine précision, il donnait 98,11 € là où la règle du papier donne
 * 98,10 € (99,99 € remisés de 7 %, à 5,5 %).
 */
function informations(data: FacturePdfData): string[] {
  if (!data.mainDoeuvreHt) return [];
  const remise = data.reductionPourcent ?? null;
  const { parTaux } = totauxAvecReduction(data.lignes, data.tauxTva, remise);
  if (parTaux.length !== 1) return [];
  const ttc = totauxAvecReduction([{ montant: data.mainDoeuvreHt }], parTaux[0].taux, remise).totalTtc;
  // En franchise, aucune taxe n'est comprise : « TTC » le dirait.
  const taxe = enFranchise(data) ? "" : " TTC";
  return [`Pour information, montant de la main d’œuvre${taxe} : ${enEuros(ttc)}.`];
}

export async function composerFacturePdf(
  data: FacturePdfData,
  options: OptionsFacturePdf = {}
): Promise<{ pdf: Uint8Array; trace: TraceDocument }> {
  // La date, l'échéance, le devis d'origine — le numéro, lui, est à droite du
  // titre (sa planche).
  const references = referencesDeLaFacture(data);
  // Une seule réponse pour les colonnes, la TVA et le mot du total, comme le
  // devis (`devis-pdf.ts`), pour la page en cases comme pour la forme Cause.
  const franchise = enFranchise(data);
  const sansTvaDue = !!data.autoliquidation || franchise;
  const forme = options.forme ?? null;

  return composerDocument(data, {
    enCases: forme ? pageEnCases(data, forme, references, { franchise, sansTva: sansTvaDue }) : null,
    allure: options.allure ?? null,
    logo: options.logo ?? null,
    places: options.places ?? null,
    autresLogos: options.autresLogos ?? [],
    imageDuFond: options.imageDuFond ?? null,
    sansPapier: options.sansPapier,
    attestation: options.attestation ?? null,
    servicesALaPersonne: options.servicesALaPersonne ?? null,
    // Le brouillon porte le même titre que l'émise : sa décision du
    // 15 décembre 2026 (`ARCHITECTURE.md` §695).
    titre: "FACTURE",
    numero: data.numeroCommercial,
    titreLibre: data.titre,
    references: references.map((r) => [r.libelle, r.valeur]),
    titreNotes: "NOTES / CONDITIONS",
    notesEnGras: notesEnGras(data),
    sousLeTotalHt: data.mainDoeuvreHt ? [{ libelle: LIBELLE_MAIN_DOEUVRE, montant: data.mainDoeuvreHt }] : [],
    apresTotal: lignesApresTotal(data, forme !== null),
    // Sous-traitance : la maquette du 3 octobre 2026, ni ligne de TVA ni
    // « TTC » là où il n'y a pas de taxe. En franchise, pas davantage, et ni
    // « TVA % » ni « TOTAL TTC » dans les colonnes (sa A du 6 décembre 2026).
    sansTva: sansTvaDue,
    sansColonnesDeTva: franchise,
    libelleTotalTtc: sansTvaDue ? LIBELLE_TOTAL_A_PAYER : undefined,
    tampon: tamponAcquittee(data.totalTtc, data.reglements ?? []),
    informations: informations(data),
    mentionLegale: () => mentionLegaleFacture(data).phrase,
    cadreSignature: false,
    filigrane: options.exemple ? "EXEMPLE" : null,
    archivable: options.archivable,
  });
}

/**
 * LA FACTURE D'ACOMPTE (migration 0256) : le papier de la facture, son titre
 * changé (la planche `appli/soignee/facture-d-acompte.html`, choisie le
 * 22 décembre 2026). Une ligne par taux qui nomme le devis, ses totaux, la
 * note de ce qui a été reçu et le tampon : elle naît payée. La mention du
 * pied est celle de la facture (`mentionLegaleFacture`) : une facture
 * d'acompte est une facture.
 */
export async function composerFactureDAcomptePdf(
  data: FacturePdfData & { noteDeLAcompte: string },
  options: OptionsFacturePdf = {}
): Promise<{ pdf: Uint8Array; trace: TraceDocument }> {
  // La liste de la facture, moins ce qu'elle ne peut pas dire : née payée, elle
  // n'a pas d'échéance ; versée avant les travaux, pas de date des travaux.
  const references = referencesDeLaFacture(data)
    .filter((r) => r.donnee !== "echeance" && r.donnee !== "travaux")
    .map((r): [string, string] => [r.libelle, r.valeur]);
  return composerDocument(data, {
    allure: options.allure ?? null,
    logo: options.logo ?? null,
    places: options.places ?? null,
    autresLogos: options.autresLogos ?? [],
    imageDuFond: options.imageDuFond ?? null,
    attestation: options.attestation ?? null,
    titre: "FACTURE D'ACOMPTE",
    numero: data.numeroCommercial,
    references,
    titreNotes: "NOTES / CONDITIONS",
    notesEnGras: [data.noteDeLAcompte],
    apresTotal: [],
    sansTva: enFranchise(data),
    sansColonnesDeTva: enFranchise(data),
    libelleTotalTtc: enFranchise(data) ? LIBELLE_TOTAL_A_PAYER : undefined,
    tampon: tamponAcquittee(data.totalTtc, data.reglements ?? []),
    mentionLegale: () => mentionLegaleFacture(data).phrase,
    cadreSignature: false,
  });
}

export async function genererPdfFacture(
  data: FacturePdfData,
  options: OptionsFacturePdf = {}
): Promise<Uint8Array> {
  return (await composerFacturePdf(data, options)).pdf;
}
