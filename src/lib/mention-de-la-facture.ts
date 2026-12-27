import { MENTION_AUTOLIQUIDATION } from "./autoliquidation";
import { mentionFranchise } from "./franchise-tva";
import type { CategorieClient } from "./civilite";
import type { CeQueLOnFacture } from "./cadre-de-facturation";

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
 * (`lignesConditionsDevis`) prend la phrase du retard d'ici, mot pour mot : sa
 * décision du 27 décembre 2026 sur la planche « Les mots du devis » (*« La
 * planche rappel des pénalité me vas »*).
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
const PENALITE_PUBLIQUE = "intérêts moratoires au taux de la BCE majoré de 8 points";
const penaliteDe = (acheteur: CategorieClient) => (acheteur === "public" ? PENALITE_PUBLIQUE : PENALITE_COMMERCIALE);
const INDEMNITE = "indemnité forfaitaire pour frais de recouvrement de 40 €";
const ESCOMPTE = "Pas d'escompte pour paiement anticipé.";
/**
 * L'option pour la TVA sur les débits, mention de chaque facture de qui l'a
 * prise (CGI, ann. II, art. 242 nonies A, I-11° bis), mot pour mot.
 */
const MENTION_DEBITS = "Option pour le paiement de la taxe d'après les débits.";

/**
 * LES MENTIONS DE TVA D'UNE PIÈCE : la facture, et l'avoir qui la corrige, qui
 * porte les mentions de sa facture (CGI, art. 289, I-5).
 *
 * L'autoliquidation passe AVANT la franchise : à 0 % sur une facture d'avant
 * 0039 (régime nul), la franchise se lirait aussi, et la pièce porterait deux
 * mentions qui se contredisent. **L'option pour les débits ne vaut que pour des
 * prestations** (CGI, art. 269, 2-c ; « Lorsque le prestataire a opté »,
 * 242 nonies A, I-11° bis) : ni sur une vente de biens seule, dont la TVA est
 * due à la livraison, ni sur une pièce sans TVA, où l'artisan n'en reverse
 * aucune.
 */
export function mentionsDeTva(p: {
  autoliquidation: boolean;
  franchise: boolean;
  /** `AAAA-MM-JJ` : la phrase de la franchise change au 1er janvier 2027. */
  dateEmission: string;
  /** Figée sur la facture à son émission (migration 0262). */
  tvaSurLesDebits: boolean;
  categorie: CeQueLOnFacture | null;
}): string[] {
  const tva = p.autoliquidation ? MENTION_AUTOLIQUIDATION : p.franchise ? mentionFranchise(p.dateEmission) : null;
  if (tva) return [tva];
  return p.tvaSurLesDebits && p.categorie !== "biens" ? [MENTION_DEBITS] : [];
}

/**
 * La phrase du retard, celle de la facture et du rappel du devis : les 40 € à
 * un professionnel seulement, le taux de la commande publique pour un acheteur
 * public.
 */
export function phraseDuRetard(acheteur: CategorieClient): string {
  const penalite = penaliteDe(acheteur);
  return acheteur === "public"
    ? `${SI_RETARD}, ${penalite}, et ${INDEMNITE}.`
    : acheteur === "entreprise"
    ? `${SI_RETARD}, ${penalite}, ainsi qu'une ${INDEMNITE}.`
    : `${SI_RETARD}, ${penalite}.`;
}

export function mentionDeLaFacture(p: {
  /**
   * **Les 40 € ne se réclament qu'à un professionnel** (C. com. L441-10,
   * D441-5), et un acheteur public a son propre taux (`PENALITE_PUBLIQUE`).
   */
  acheteur: CategorieClient;
} & Parameters<typeof mentionsDeTva>[0]): MentionDeLaFacture {
  const retard = phraseDuRetard(p.acheteur);
  const notes: NoteDeFacture[] = [{ code: "PMD", texte: `${SI_RETARD}, ${penaliteDe(p.acheteur)}.` }];
  if (p.acheteur !== "particulier") notes.push({ code: "PMT", texte: `${SI_RETARD}, une ${INDEMNITE} est due.` });
  notes.push({ code: "AAB", texte: ESCOMPTE });

  const tva = mentionsDeTva(p);
  for (const texte of tva) notes.push({ code: null, texte });
  return { phrase: [retard, ESCOMPTE, ...tva].join(" "), notes };
}
