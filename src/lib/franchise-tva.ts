/**
 * La franchise en base de TVA, et la phrase qu'elle impose.
 *
 * **Une seule lecture pour le devis et la facture** (`CLAUDE.md` §3). Elle
 * vivait dans `facture-pdf.ts` seul : le devis d'un compte en franchise partait
 * donc sans la mention, avec une colonne « TVA % » à 0 que rien n'expliquait
 * au client (relevé le 3 octobre 2026, `docs/lot-mentions-facture-devis.md`).
 */
/**
 * Le jour où la franchise change d'article, et la phrase avec.
 *
 * **Vérifié le 6 novembre 2026** (sa consigne : « si t'as vérifié, change la
 * phrase tout de suite ») : l'article L. 233-3 du code des impositions sur les
 * biens et services, créé par l'ordonnance n° 2026-671 du 27 juillet 2026, est
 * en vigueur le 1er janvier 2027 (Légifrance, LEGIARTI000054524584). Le citer
 * plus tôt, c'est citer un article qui n'existe pas encore ; la phrase change
 * donc d'elle-même, au jour de la pièce. Les renvois au CGI restent permis sur
 * les factures jusqu'au 31 décembre 2027 (BOFiP, BOI-RES-TVA-000253, version
 * du 7 octobre 2026) : une pièce de 2026 rééditée en 2027 garde la sienne.
 * La formule nouvelle est celle d'impots.gouv.fr (« En tant que
 * micro-entrepreneur, puis-je être redevable de la TVA ? », lue le même jour).
 */
export const PASSAGE_AU_CIBS = "2027-01-01";

/** La phrase de la franchise au jour d'une pièce (« AAAA-MM-JJ », à Paris). */
export function mentionFranchise(jour: string): string {
  return jour >= PASSAGE_AU_CIBS
    ? "TVA non applicable, article L. 233-3 du code des impositions sur les biens et services (CIBS)."
    : "TVA non applicable, art. 293 B du CGI.";
}

/**
 * CE TEXTE CITE-T-IL LA FRANCHISE ? Les deux phrases de `mentionFranchise`, et
 * celles que les autres logiciels impriment.
 *
 * **Une seule règle pour la reconnaître** (17 décembre 2026). La lecture d'une
 * pièce importée cherchait « 293 B » seul, et aurait manqué toute pièce en
 * franchise datée de 2027 ; la photo d'un devis en avait recopié une autre.
 * Elle vit à côté de la phrase, et `test-mention-franchise` les confronte.
 */
const CITE_LA_FRANCHISE = /\b293\s*B\b|\bL\.?\s*233-3\b|\btva\s+non\s+applicable\b/i;

export function citeLaFranchise(texte: string): boolean {
  return CITE_LA_FRANCHISE.test(texte);
}

/**
 * Le document est-il sous franchise ?
 *
 * Le régime FIGÉ sur le document décide. Un document d'avant qu'il soit figé
 * (`null`) se lit à son taux : 0 % voulait dire franchise, c'est ce que la
 * facture faisait depuis la migration 0039, et les pièces déjà parties ne
 * changent pas.
 */
export function sousFranchise(
  regimeTva: "assujettie" | "franchise" | null | undefined,
  tauxTva: string | number | null | undefined
): boolean {
  if (regimeTva != null) return regimeTva === "franchise";
  return Number(tauxTva) === 0;
}

/**
 * UNE PIÈCE SANS TVA : la sous-traitance, ou la franchise.
 *
 * Sa question du 6 décembre 2026 : choisir la franchise ne changeait aucun
 * taux, et devis comme factures partaient à 20 %. Or une TVA écrite sur une
 * facture est due, même en franchise (BOFiP, BOI-TVA-DECLA-40-10-20, § 60 ;
 * `docs/franchise-tva-ce-que-dit-la-loi.md`).
 *
 * **Les deux s'écrivent pareil en base** : les taux de la pièce à zéro
 * (`TAUX_SANS_TVA`, `src/lib/autoliquidation.ts`). Tout ce qui lit les lignes
 * rend alors une pièce sans TVA (l'écran, le papier, le relevé, le FEC), et
 * aucun ne peut l'oublier. Seule la phrase les sépare : « Autoliquidation »
 * pour l'une, `mentionFranchise` pour l'autre.
 *
 * Le régime est celui de l'entreprise AUJOURD'HUI : une pièce qui naît, ou un
 * brouillon qu'on réécrit, suit ce qui est vrai le jour où il partira.
 */
export function sansTva(p: {
  autoliquidation: boolean | null | undefined;
  regimeTva: "assujettie" | "franchise" | null | undefined;
}): boolean {
  return p.autoliquidation === true || p.regimeTva === "franchise";
}

/**
 * Les lignes telles que la pièce les porte : **sans taux à elles sur une pièce
 * sans TVA**, elles suivent son zéro. Leur catégorie reste sur la feuille des
 * prix, et revient avec la TVA si l'entreprise quitte la franchise.
 *
 * Une seule règle pour le document (`getOuCreerDevisBrouillon`, la facture
 * qui naît) et pour l'écran qui le montre : deux auraient fini par diverger,
 * et l'écran aurait compté une TVA que la pièce ne porte pas.
 */
export function lignesDeLaPiece<L extends { tauxTva?: string | null }>(lignes: L[], sans: boolean): L[] {
  return sans ? lignes.map((l) => ({ ...l, tauxTva: null })) : lignes;
}

/**
 * La ligne de TVA d'un écran en franchise, au jour de la pièce : la phrase de
 * la loi, raccourcie à ce qu'une ligne de total peut porter. Sa remarque du
 * 6 décembre 2026 : *« sur la facture il n'y a pas l'article »*. Le papier,
 * lui, porte la phrase entière (`mentionFranchise`).
 */
export function ligneDeTvaFranchise(jour: string): string {
  return jour >= PASSAGE_AU_CIBS ? "TVA non applicable, art. L. 233-3 du CIBS" : "TVA non applicable, art. 293 B du CGI";
}
