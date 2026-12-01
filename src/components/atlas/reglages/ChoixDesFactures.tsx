"use client";

import { colors, surPlein } from "@/lib/design-tokens";
import { LIBELLES_CHOIX, ligneDuChoix, type ChoixFactures } from "@/lib/fermeture-compte";

/**
 * « LES GARDER DIX ANS » OU « LES EFFACER » — la question de ses factures au
 * départ (planche `appli/soignee/garder-ses-factures.html`, validée le
 * 1er décembre 2026). Une seule pièce, posée dans les deux feuilles qui font
 * partir : Fermer mon compte et Avant de partir. Deux dessins finiraient par
 * diverger, et il reconnaît ses écrans à ce qui s'y ressemble.
 *
 * **Rien n'est choisi d'avance** : `choix` vaut null jusqu'au premier appui,
 * et c'est la feuille qui retient son bouton tant qu'il l'est. La réponse
 * choisie s'allume dans le vert de l'appli, sa demande sur la planche.
 */
export default function ChoixDesFactures({
  choix,
  onChoix,
  effacementLe,
}: {
  choix: ChoixFactures | null;
  onChoix: (c: ChoixFactures) => void;
  /** Le jour où tout s'effacerait, en ISO : la ligne d'« effacer » le dit. */
  effacementLe: string;
}) {
  return (
    <>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Vos factures">
        {(Object.keys(LIBELLES_CHOIX) as ChoixFactures[]).map((c) => {
          const choisie = choix === c;
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={choisie}
              data-atlas={`factures-${c}`}
              onClick={() => onChoix(c)}
              className="min-h-[44px] rounded-full px-4 text-[15px]"
              style={{
                backgroundColor: choisie ? colors.plein : "transparent",
                color: choisie ? surPlein : colors.ink,
                boxShadow: choisie ? "none" : `inset 0 0 0 1px ${colors.line}`,
              }}
            >
              {LIBELLES_CHOIX[c]}
            </button>
          );
        })}
      </div>
      {choix && (
        <p className="mt-2.5 text-[14px] leading-[1.45]" style={{ color: colors.inkSoft }} data-atlas="ligne-du-choix">
          {ligneDuChoix(choix, new Date(effacementLe))}
        </p>
      )}
    </>
  );
}
