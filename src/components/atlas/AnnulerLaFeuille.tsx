import { colors } from "@/lib/design-tokens";

/**
 * « Annuler », sous le bouton d'une feuille : la refermer sans rien écrire
 * (sa règle du 24 décembre 2026, *« Il faut pouvoir faire marche arrière à
 * chaque fois »*). Une seule écriture : quatre feuilles la recopiaient
 * (27 décembre 2026).
 */
export default function AnnulerLaFeuille({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-2 block min-h-[44px] w-full text-center text-[15px] font-semibold"
      style={{ color: colors.inkSoft }}
    >
      Annuler
    </button>
  );
}
