/**
 * CE QUE L'ARTISAN FACTURE : des prestations, des ventes de biens, ou les deux.
 *
 * **La loi en donne trois réponses, pas une de plus** : l'article 242 nonies A,
 * I, 8° bis de l'annexe II du CGI en fait une mention de chaque facture, et la
 * norme de la facture électronique (XP Z12-012, BR-FR-08) la code par la lettre
 * du cadre de facturation (BT-23) : S, B ou M. Sa décision du 26 décembre 2026 :
 * *« Le choix, c'est seulement des prestations ou des ventes de biens. Ou les
 * deux. Il n'y a pas d'autre choix possible. »* Le détail, et pourquoi une
 * fourniture posée reste une prestation : `docs/facture-electronique-plateforme-comprise.md`.
 *
 * **Ses choix du 27 décembre sur la planche** (`appli/soignee/ce-que-vous-facturez.html`) :
 * le réglage ne se coche pas d'office, la première facture le demande (B) ; chez
 * qui fait les deux, chaque facture le dit, « Prestations » d'office (A).
 */

export const CE_QUE_L_ON_FACTURE = ["prestations", "biens", "les_deux"] as const;
export type CeQueLOnFacture = (typeof CE_QUE_L_ON_FACTURE)[number];

/** Ce que porte une facture de qui fait les deux, tant qu'il n'a rien touché. */
export const CATEGORIE_D_OFFICE: CeQueLOnFacture = "prestations";

export function estCeQueLOnFacture(v: unknown): v is CeQueLOnFacture {
  return typeof v === "string" && (CE_QUE_L_ON_FACTURE as readonly string[]).includes(v);
}

/**
 * La catégorie d'UNE facture. `null` : le réglage n'a pas de réponse, et la
 * facture attend, comme une adresse manquante. Chez qui fait les deux, le choix
 * posé sur la facture, ou la catégorie d'office.
 */
export function categorieDeLaFacture(
  reglage: CeQueLOnFacture | null,
  choixDeLaFacture: CeQueLOnFacture | null
): CeQueLOnFacture | null {
  if (reglage === null) return null;
  if (reglage !== "les_deux") return reglage;
  return choixDeLaFacture ?? CATEGORIE_D_OFFICE;
}

/** Ce que le papier imprime, dans les références de la facture. */
export const MOTS_DES_OPERATIONS: Record<CeQueLOnFacture, string> = {
  prestations: "Prestations de services",
  biens: "Livraisons de biens",
  les_deux: "Livraisons de biens et prestations de services",
};

const LETTRE: Record<CeQueLOnFacture, "S" | "B" | "M"> = { prestations: "S", biens: "B", les_deux: "M" };

/**
 * Le cadre de facturation (BT-23) : la lettre de la catégorie, et le chiffre 1,
 * « dépôt d'une facture ».
 *
 * **Pourquoi toujours 1.** Les autres chiffres demandent ce que Cause ne porte
 * pas dans le fichier : 2 (déjà payée) veut un net à payer nul et l'échéance
 * au jour du paiement (BR-FR-CO-09) ; 4 (définitive après acompte) suppose des
 * factures d'acompte déposées et citées, et les siennes ne passent par aucune
 * plateforme ; 5 et 6 (sous-traitant, cotraitant) viennent des cadres de la
 * commande publique et de son paiement direct : une sous-traitance privée en
 * autoliquidation se dépose comme une facture (confiance moyenne, la norme lue
 * ne définit pas ces chiffres : `docs/lot-ce-que-vous-facturez.md`). Une
 * facture ordinaire, avec ses règlements déduits, reste un dépôt.
 */
export function cadreDeFacturation(c: CeQueLOnFacture): string {
  return `${LETTRE[c]}1`;
}
