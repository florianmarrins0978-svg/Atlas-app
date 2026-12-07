"use client";

import { colors, surPlein, voile } from "@/lib/design-tokens";
import { DEMIS, MOT_DEMI, moitiesDe, quandDesMoities } from "@/lib/planning-jour";
import type { MomentEntier } from "./types-du-planning";
import { Rubrique } from "./ElementsDuPlanning";

/** Le moment, dit dans une phrase : « absent le matin », « la journée ». */
export const DIT_DU_MOMENT: Record<MomentEntier, string> = {
  matin: "matin",
  apres_midi: "après-midi",
  journee: "journée",
};

/** La durée lue à droite du titre : les mots de la carte du jour. */
const DUREE_LUE: Record<MomentEntier, string> = {
  matin: "Une demi-journée",
  apres_midi: "Une demi-journée",
  journee: "Une journée",
};

/**
 * LES DEUX CASES DU MOMENT — écrites une fois, la pose et l'absence les prennent.
 *
 * **Sa planche B du 7 décembre 2026** (`appli/soignee/duree-et-salaries.html`) :
 * ses utilisateurs touchaient « Matin » puis « Après-midi » pour faire la
 * journée, et les trois mots exclusifs d'avant (`BasculeDuMoment`) gardaient
 * le second seul. Deux cases, et les deux font la journée
 * (`quandDesMoities`). Aucune n'est cochée d'office : avec « Matin » déjà
 * coché, toucher « Après-midi » pour l'après-midi seul donnerait une journée.
 *
 * **Leur peinture** : *« pas les boutons noirs »*, puis les cases, puis
 * *« entourées en doré ; quand on clique dessus, le doré devient plus gras et
 * le petit carré se coche »* (`appli/soignee/duree-cases-dorees.html`, son
 * « oui » du même soir). Le mot pris passe en encre : l'or seul se lit mal
 * sur la crème (2,8 pour 1).
 *
 * Le contrat des suites : le repère du geste, `data-quand` et `aria-pressed`.
 */
export function CasesDuMoment({
  retenu,
  onChoisir,
  repere,
  titre,
}: {
  retenu: MomentEntier | null;
  /** `null` : plus aucune case cochée. */
  onChoisir: (moment: MomentEntier | null) => void;
  /**
   * **Le repère des suites, et il change avec le GESTE** : la pose et
   * l'absence peuvent être ouvertes dans la même carte, et une suite viserait
   * les cases de l'autre.
   */
  repere: "quand-poser" | "quand-absent";
  /** « Durée du chantier », et la durée lue à droite ; sans titre, les cases seules. */
  titre?: string;
}) {
  const moities = moitiesDe(retenu);
  return (
    <div className={titre ? "mt-5" : "mt-1"}>
      {titre && (
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <Rubrique>{titre}</Rubrique>
          <span
            data-atlas="duree-lue"
            aria-live="polite"
            className="text-[14px]"
            style={{ color: retenu ? colors.ink : colors.inkSoft }}
          >
            {retenu ? DUREE_LUE[retenu] : "À choisir"}
          </span>
        </div>
      )}
      <div role="group" aria-label={titre ?? "Moment"} className="grid grid-cols-2 gap-2">
        {DEMIS.map((d) => {
          const coche = moities[d];
          return (
            <button
              key={d}
              type="button"
              data-atlas={repere}
              data-quand={d}
              aria-pressed={coche}
              onClick={() => onChoisir(quandDesMoities({ ...moities, [d]: !coche }))}
              className="flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-[9px] border-0 px-3 text-left text-[16px] transition-[box-shadow,background-color,color] duration-[180ms] ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
              style={{
                background: coche ? `linear-gradient(${voile(colors.or, 0.1)}, ${voile(colors.or, 0.1)}), ${colors.card}` : colors.card,
                // L'or s'épaissit quand la case est prise : 1,5 px, puis 2,5.
                boxShadow: `inset 0 0 0 ${coche ? 2.5 : 1.5}px ${colors.or}`,
                color: coche ? colors.ink : colors.inkSoft,
                fontWeight: coche ? 600 : 400,
                outlineColor: colors.or,
                WebkitTapHighlightColor: "transparent",
              }}
            >
              <span
                aria-hidden="true"
                className="flex h-5 w-5 flex-none items-center justify-center rounded-[5px] transition-[background-color,box-shadow] duration-[180ms] ease-out motion-reduce:transition-none"
                style={{
                  background: coche ? colors.or : "transparent",
                  boxShadow: coche ? "none" : `inset 0 0 0 1.5px ${colors.line}`,
                  color: surPlein,
                }}
              >
                {coche && (
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                    <path d="M3 8.6l3.2 3.2L13 4.9" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              <span>{MOT_DEMI[d]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
