import { colors, font } from "@/lib/design-tokens";
import CocheRonde from "./CocheRonde";

/**
 * Un choix entre quelques phrases, une par rangée : la pastille, un titre, la
 * ligne qui dit ce qu'il change. « Je reverse ma TVA aux impôts » et « Vous
 * facturez », dans la même carte de Mon entreprise : deux réglages côte à côte
 * ne se dessinent pas chacun à sa façon (sa planche du 27 décembre 2026).
 *
 * **Rien n'est pris quand `valeur` est nul** : « Vous facturez » part sans
 * réponse (son choix B).
 */
export default function ChoixEnRangees<V extends string>({
  options,
  valeur,
  onChoix,
  libelle,
  enCours = false,
}: {
  options: readonly { valeur: V; titre: string; quoi: string; dataAtlas?: string }[];
  valeur: V | null;
  onChoix: (v: V) => void;
  /** Ce que le lecteur d'écran annonce avant les rangées. */
  libelle: string;
  /** Le temps de l'écriture : les rangées ne se touchent plus. */
  enCours?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={libelle}
      className="overflow-hidden rounded-[6px] px-[18px]"
      style={{ backgroundColor: colors.card }}
    >
      {options.map((o, rang) => (
        <button
          key={o.valeur}
          type="button"
          role="radio"
          aria-checked={valeur === o.valeur}
          disabled={enCours}
          data-atlas={o.dataAtlas}
          onClick={() => onChoix(o.valeur)}
          className="relative flex min-h-[60px] w-full items-start gap-3 py-[13px] text-left disabled:opacity-50"
        >
          {/* Le filet part après la pastille, comme sur la planche : il
              sépare deux phrases, pas deux pastilles. */}
          {rang > 0 && (
            <span aria-hidden className="absolute left-[34px] right-0 top-0 h-px" style={{ backgroundColor: colors.line }} />
          )}
          <span className="mt-px">
            <CocheRonde pris={valeur === o.valeur} />
          </span>
          <span className="min-w-0">
            <span className="block text-[17.5px] leading-[1.25]" style={{ fontFamily: font.display, color: colors.ink }}>
              {o.titre}
            </span>
            <span className="mt-0.5 block text-[14px] leading-[1.4]" style={{ color: colors.inkSoft }}>
              {o.quoi}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
