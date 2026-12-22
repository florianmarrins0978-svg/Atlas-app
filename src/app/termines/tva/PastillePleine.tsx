"use client";

import { colors, surPlein } from "@/lib/design-tokens";

/**
 * Un choix parmi plusieurs : la nature d'un achat, le taux d'une
 * autoliquidation, le moyen de paiement, sur sa feuille et sous un ticket de
 * Ma TVA (`PayePar`). Choisie, elle se remplit du vert des boutons qu'on
 * appuie, jamais du noir de l'encre (sa demande du 21 décembre 2026 : *« je
 * veux pas que quand on clique, ça se sélectionne en noir »*). Un seul dessin
 * pour tous : des copies finiraient par diverger.
 */
export default function PastillePleine({
  choisie,
  onClick,
  large = false,
  disabled = false,
  children,
  ...marques
}: {
  choisie: boolean;
  onClick: () => void;
  /** Sur toute la largeur de sa case, le mot au milieu. */
  large?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
} & { [marque: `data-${string}`]: string | number }) {
  return (
    <button
      type="button"
      aria-pressed={choisie}
      onClick={onClick}
      disabled={disabled}
      className={`min-h-10 rounded-full px-[13px] py-2 text-[13.5px] ${large ? "w-full text-center" : ""}`}
      style={choisie ? { backgroundColor: colors.plein, color: surPlein, border: `1px solid ${colors.plein}` } : { color: colors.inkSoft, border: `1px solid ${colors.line}` }}
      {...marques}
    >
      {children}
    </button>
  );
}
