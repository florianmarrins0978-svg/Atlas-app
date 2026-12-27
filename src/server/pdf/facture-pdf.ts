import { mentionFranchise, sousFranchise } from "@/lib/franchise-tva";
import { MENTION_AUTOLIQUIDATION } from "@/lib/autoliquidation";
import { estUneEntreprise, estUnClientPublic } from "@/lib/civilite";
import { MENTION_RETARD_PUBLIC } from "@/lib/facture-publique";
import {
  composerDocument,
  type DonneesDocument,
  type LigneDocument,
  type TraceDocument,
  type AttestationDocument,
  type LogoDocument,
  type OptionsDocument,
  type ServicesALaPersonneDocument,
} from "./document-commun";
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
  /** Les conditions figées sur le devis d'origine — ou celles des Réglages, sans devis. */
  conditionsReglees?: ConditionsLues | null;
  /** La date des travaux (migration 0118). Nulle sur les factures d'avant : rien ne s'imprime. */
  dateTravaux?: string | null;
  /** Sous-traitance du bâtiment, sans TVA (`src/lib/autoliquidation.ts`). */
  autoliquidation?: boolean;
};

export function mentionLegaleFacture(data: FacturePdfData): string {
  // **Les 40 € ne se réclament qu'à un professionnel** (C. com. L441-10,
  // D441-5) : sur la facture d'un particulier, ils lui demandaient ce qu'il ne
  // doit pas (`docs/check-up-legal-documents.md`, point 5).
  //
  // **Un acheteur public a son propre taux** (22 octobre 2026) : celui de la
  // commande publique, dû de plein droit (`MENTION_RETARD_PUBLIC`).
  const base = estUnClientPublic(data.clientNom, data.clientCivilite)
    ? MENTION_RETARD_PUBLIC
    : estUneEntreprise(data.clientNom, data.clientCivilite)
    ? "En cas de retard de paiement, une pénalité au taux de trois fois le taux d'intérêt légal " +
      "est exigible, ainsi qu'une indemnité forfaitaire pour frais de recouvrement de 40 €. " +
      "Pas d'escompte pour paiement anticipé."
    : "En cas de retard de paiement, une pénalité au taux de trois fois le taux d'intérêt légal " +
      "est exigible. Pas d'escompte pour paiement anticipé.";
  // L'autoliquidation passe AVANT la lecture du taux : à 0 % sur une facture
  // d'avant 0039 (régime nul), `sousFranchise` répondrait « franchise », et la
  // pièce porterait deux mentions qui se contredisent.
  if (data.autoliquidation) return `${base} ${MENTION_AUTOLIQUIDATION}`;
  return enFranchise(data) ? `${base} ${mentionFranchise(data.dateEmission)}` : base;
}

/**
 * La facture est-elle en franchise ? L'autoliquidation passe avant le taux, pour
 * la raison écrite juste au-dessus : la mention, les colonnes et le mot du
 * total se lisent sur cette seule réponse.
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
};

/**
 * Sous le Total TTC : chaque acompte reçu en gris — « Acompte 30 % », « Acompte
 * 50 % », « Acompte » —, puis « Net à payer » dans la fonte du total.
 *
 * **Le trait d'union, jamais le « moins » typographique** : WinAnsi ne le
 * connaît pas, et l'acompte sortirait « ? » (avant la reprise de pdf-lib,
 * `ARCHITECTURE.md` §725, c'était toute la facture qui ne se générait plus).
 */
function lignesApresTotal(data: FacturePdfData): { libelle: string; montant: string; style?: "doux" | "grand" }[] {
  const reglements = data.reglements ?? [];
  const acomptes = data.acomptesDuDevis ?? [];
  return [
    ...reglements.map((g) => ({
      libelle: nomSurLaFacture(g, acomptes),
      montant: `-${g.montant}`,
      style: "doux" as const,
    })),
    { libelle: "Net à payer", montant: netAPayer(data.totalTtc, reglements), style: "grand" as const },
  ];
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
  const references: [string, string][] = [["Date", jourNumerique(data.dateEmission)]];
  if (data.dateEcheance) references.push(["Échéance", jourNumerique(data.dateEcheance)]);
  if (data.dateTravaux) references.push(["Travaux réalisés", jourNumerique(data.dateTravaux)]);
  if (data.numeroDevis) references.push(["Devis", data.numeroDevis]);
  // Une seule réponse pour les colonnes, la TVA et le mot du total, comme le devis (`devis-pdf.ts`).
  const franchise = enFranchise(data);
  const sansTvaDue = !!data.autoliquidation || franchise;

  return composerDocument(data, {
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
    references,
    titreNotes: "NOTES / CONDITIONS",
    notesEnGras: notesEnGras(data),
    sousLeTotalHt: data.mainDoeuvreHt ? [{ libelle: LIBELLE_MAIN_DOEUVRE, montant: data.mainDoeuvreHt }] : [],
    apresTotal: lignesApresTotal(data),
    // Sous-traitance : la maquette du 3 octobre 2026, ni ligne de TVA ni
    // « TTC » là où il n'y a pas de taxe. En franchise, pas davantage, et ni
    // « TVA % » ni « TOTAL TTC » dans les colonnes (sa A du 6 décembre 2026).
    sansTva: sansTvaDue,
    sansColonnesDeTva: franchise,
    libelleTotalTtc: sansTvaDue ? LIBELLE_TOTAL_A_PAYER : undefined,
    tampon: tamponAcquittee(data.totalTtc, data.reglements ?? []),
    informations: informations(data),
    mentionLegale: () => mentionLegaleFacture(data),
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
  const references: [string, string][] = [["Date", jourNumerique(data.dateEmission)]];
  if (data.numeroDevis) references.push(["Devis", data.numeroDevis]);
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
    mentionLegale: () => mentionLegaleFacture(data),
    cadreSignature: false,
  });
}

export async function genererPdfFacture(
  data: FacturePdfData,
  options: OptionsFacturePdf = {}
): Promise<Uint8Array> {
  return (await composerFacturePdf(data, options)).pdf;
}
