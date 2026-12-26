import { MENTION_AUTOLIQUIDATION } from "./autoliquidation";
import { mentionFranchise } from "./franchise-tva";
import type { CategorieClient } from "./civilite";

/**
 * LA MENTION DU BAS DE LA FACTURE, en une phrase pour le papier et en notes
 * codées pour la Factur-X.
 *
 * **Pourquoi deux formes d'une même source** (26 décembre 2026). Le validateur
 * public de Super PDP a refusé la Factur-X de Cause sur la règle française
 * BR-FR-05 : les pénalités de retard (code PMD), l'indemnité de 40 € (PMT) et
 * l'escompte (AAB) doivent être trois notes, chacune avec son code
 * (`docs/facture-electronique-plateforme-comprise.md`). La phrase imprimée,
 * elle, ne change pas d'un caractère : une facture émise est archivée, mais son
 * exemplaire acquitté se refait plus tard sur ce texte, et il doit dire ce que
 * disait l'original. Les deux formes se composent des mêmes morceaux : un taux
 * qui change ne change qu'à un endroit. Le rappel du devis
 * (`lignesConditionsDevis`) a encore sa propre rédaction pour une entreprise et
 * un particulier ; il ne prend ici que le taux public (`TODO.md`).
 */

/** Les sujets de note de la liste UNTDID 4451 que BR-FR-05 exige. */
export type CodeDeNote = "PMD" | "PMT" | "AAB";

export type NoteDeFacture = { code: CodeDeNote | null; texte: string };

export type MentionDeLaFacture = { phrase: string; notes: readonly NoteDeFacture[] };

const SI_RETARD = "En cas de retard de paiement";
const PENALITE_COMMERCIALE = "une pénalité au taux de trois fois le taux d'intérêt légal est exigible";
/**
 * Le taux d'un acheteur public, celui de la commande publique, dû de plein
 * droit : la phrase des entreprises (« trois fois le taux d'intérêt légal ») ne
 * vaut pas pour lui. Il vient de sources concordantes, pas du texte de
 * l'article R2192-31 lu ici : à faire confirmer (`ARCHITECTURE.md`).
 */
export const PENALITE_PUBLIQUE = "intérêts moratoires au taux de la BCE majoré de 8 points";
const INDEMNITE = "indemnité forfaitaire pour frais de recouvrement de 40 €";
const ESCOMPTE = "Pas d'escompte pour paiement anticipé.";

export function mentionDeLaFacture(p: {
  /**
   * **Les 40 € ne se réclament qu'à un professionnel** (C. com. L441-10,
   * D441-5), et un acheteur public a son propre taux (`PENALITE_PUBLIQUE`).
   */
  acheteur: CategorieClient;
  autoliquidation: boolean;
  franchise: boolean;
  /** `AAAA-MM-JJ` : la phrase de la franchise change au 1er janvier 2027. */
  dateEmission: string;
}): MentionDeLaFacture {
  const penalite = p.acheteur === "public" ? PENALITE_PUBLIQUE : PENALITE_COMMERCIALE;
  const retard =
    p.acheteur === "public"
      ? `${SI_RETARD}, ${penalite}, et ${INDEMNITE}.`
      : p.acheteur === "entreprise"
      ? `${SI_RETARD}, ${penalite}, ainsi qu'une ${INDEMNITE}.`
      : `${SI_RETARD}, ${penalite}.`;
  const notes: NoteDeFacture[] = [{ code: "PMD", texte: `${SI_RETARD}, ${penalite}.` }];
  if (p.acheteur !== "particulier") notes.push({ code: "PMT", texte: `${SI_RETARD}, une ${INDEMNITE} est due.` });
  notes.push({ code: "AAB", texte: ESCOMPTE });

  // L'autoliquidation passe AVANT la franchise : à 0 % sur une facture
  // d'avant 0039 (régime nul), la franchise se lirait aussi, et la pièce
  // porterait deux mentions qui se contredisent.
  const tva = p.autoliquidation ? MENTION_AUTOLIQUIDATION : p.franchise ? mentionFranchise(p.dateEmission) : null;
  if (tva) notes.push({ code: null, texte: tva });
  return { phrase: [retard, ESCOMPTE, tva].filter(Boolean).join(" "), notes };
}
