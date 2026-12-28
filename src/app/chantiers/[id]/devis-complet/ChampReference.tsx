"use client";

import { colors } from "@/lib/design-tokens";
import { REFERENCE_AU_PLUS } from "@/lib/prix-achat";

/**
 * ─── LA RÉFÉRENCE D'UNE LIGNE, DANS SA CASE « RÉF. » ─────────────────────────
 *
 * **Sa question du 27 décembre 2026 :** *« si la réf il y a un numéro comment
 * on fait ? »* ; **sa réponse devant la planche** (`appli/soignee/sa-reference-sur-la-ligne.html`),
 * le 28 : *« la A mais ça c'est seulement si dans son devis il garde la forme
 * tableau et que son tableau comporte une ligne réf »*.
 *
 * Une case comme celle de la quantité. Un prix fournisseur choisi sous la
 * ligne y écrit sa référence ; il peut la taper, la changer ou la vider.
 * L'écran ne la montre que si la page l'imprime (`montreLaReference`).
 */
export default function ChampReference({
  valeur,
  fige,
  aria,
  onChange,
  onFini,
}: {
  valeur: string;
  fige: boolean;
  aria: string;
  onChange: (v: string) => void;
  /** Reçoit ce que la case porte quand on la quitte (la leçon de `ChampNu`). */
  onFini: (valeur: string) => void;
}) {
  return (
    <input
      value={valeur}
      readOnly={fige}
      aria-label={aria}
      data-atlas="reference-ligne"
      placeholder={fige ? "" : "Aucune"}
      maxLength={REFERENCE_AU_PLUS}
      autoCapitalize="characters"
      autoComplete="off"
      spellCheck={false}
      onChange={(e) => onChange(e.target.value)}
      onBlur={(e) => onFini(e.currentTarget.value)}
      className="w-[8rem] border-0 bg-transparent px-1 text-right outline-none focus:bg-[var(--voile-champ)] sm:w-full"
      style={{ color: colors.ink, fontSize: "16px", minHeight: 44 }}
    />
  );
}
