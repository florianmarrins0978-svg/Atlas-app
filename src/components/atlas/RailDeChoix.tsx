import type { ReactNode } from "react";
import { colors, voile } from "@/lib/design-tokens";

/**
 * Le rail au ton des cases, la case prise levée et cernée d'or : ce que le
 * doigt déplace dans « Placer mon logo », et le document réglé dans « L'allure
 * de mes devis » (planche `appli/soignee/la-meme-chose-pour-la-facture.html`).
 * Le dessin est celui de `ChoixCivilite`, sans son second appui qui rend le
 * choix : ici, il y a toujours une case prise.
 */
export default function RailDeChoix<V extends string>({
  libelle,
  repere,
  options,
  valeur,
  onChoix,
  pareilles = false,
  className,
}: {
  /** Ce que le lecteur d'écran annonce avant les cases. */
  libelle: string;
  repere: string;
  options: readonly { valeur: V; repere: string; contenu: ReactNode; aria?: string }[];
  valeur: V;
  onChoix: (v: V) => void;
  /** Des cases de même largeur ; sinon chacune suit son mot. */
  pareilles?: boolean;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={libelle}
      data-atlas={repere}
      className={`flex gap-[2px] rounded-full p-[3px] ${className ?? ""}`}
      style={{ backgroundColor: colors.rustTint }}
    >
      {options.map((o) => {
        const actif = o.valeur === valeur;
        return (
          <button
            key={o.valeur}
            type="button"
            aria-pressed={actif}
            aria-label={o.aria}
            data-atlas={o.repere}
            onClick={() => onChoix(o.valeur)}
            className="min-h-[38px] flex-auto rounded-full px-[10px] text-[15px] transition-[background-color,box-shadow] duration-200 ease-out"
            style={{
              flexBasis: pareilles ? 0 : undefined,
              backgroundColor: actif ? colors.card : "transparent",
              color: actif ? colors.ink : colors.inkSoft,
              boxShadow: actif ? `0 1px 3px ${voile(colors.ink, 0.12)}, inset 0 0 0 1px ${colors.or}` : "none",
            }}
          >
            {o.contenu}
          </button>
        );
      })}
    </div>
  );
}
