"use client";

import { colors, font, surPlein, voile } from "@/lib/design-tokens";
import { DEMIS, MOT_DEMI, moitiesDe, quandDesMoities } from "@/lib/planning-jour";
import type { MomentEntier } from "./types-du-planning";
import { Rubrique } from "./ElementsDuPlanning";

/** La durée lue à droite du titre : les mots de la carte du jour. */
const DUREE_LUE: Record<MomentEntier, string> = {
  matin: "Une demi-journée",
  apres_midi: "Une demi-journée",
  journee: "Une journée",
};

/**
 * LES DEUX CASES DU MOMENT — pour poser un client ou autre chose sur un jour.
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
 * **L'absence ne les prend pas** : sa décision du même soir, *« je change rien
 * pour absent »*. Elle garde `BasculeDuMoment` et la piste des salariés.
 *
 * **Un chantier qui attend arrive coché, et sa durée se lit en titre** (sa
 * version du 8 décembre 2026, `appli/soignee/poser-et-la-duree.html`) :
 * *« Durée du chantier, 3 jours et 2 jours restent à poser, il faut que ça
 * soit bien visible »*. La durée prend la lettre des titres du planning ; le
 * reste, un bandeau à l'or voilé, sous les cases. Les mots viennent de
 * `creneaux-chantier.ts`, ici rien ne se calcule.
 *
 * Le contrat des suites : `quand-poser`, `data-quand`, `aria-pressed`,
 * `duree-lue` et `reste-a-poser`.
 */
export function CasesDuMoment({
  retenu,
  onChoisir,
  titre,
  duree,
  reste,
}: {
  retenu: MomentEntier | null;
  /** `null` : plus aucune case cochée. */
  onChoisir: (moment: MomentEntier | null) => void;
  /** « Durée du chantier », et la durée lue à droite ; sans titre, les cases seules. */
  titre?: string;
  /** La durée du chantier retenu (« 3 jours ») ; sans elle, les cases la disent. */
  duree?: string;
  /** Ce qui reste à poser après ces cases, ou rien. */
  reste?: string | null;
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
            style={{
              fontFamily: font.display,
              fontSize: 21,
              lineHeight: 1.1,
              color: duree || retenu ? colors.ink : colors.inkSoft,
            }}
          >
            {duree ?? (retenu ? DUREE_LUE[retenu] : "À choisir")}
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
              data-atlas="quand-poser"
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
      {reste && (
        <p
          data-atlas="reste-a-poser"
          aria-live="polite"
          className="mt-2.5 rounded-[9px] px-3 py-2.5 text-[15.5px] font-semibold"
          style={{ background: voile(colors.or, 0.2), color: colors.ink }}
        >
          {reste}
        </p>
      )}
    </div>
  );
}
