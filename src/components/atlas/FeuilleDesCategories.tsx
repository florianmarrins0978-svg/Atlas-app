import type { ReactNode } from "react";
import { colors, font } from "@/lib/design-tokens";
import { styleTitreDePaquet } from "@/components/atlas/reglages/Paquet";
import { FAMILLES, NOM_FAMILLE, type ChoixDeCategorie, type CleCompta } from "@/lib/categories-comptables";
import Icone from "@/components/atlas/IconeTrait";

/**
 * LA CATÉGORIE D'UNE LIGNE, par familles, chacune avec son numéro : la même
 * feuille dans le relevé du patron et sur la page de sa comptable (son choix A
 * du 23 décembre 2026, `appli/soignee/la-comptable-corrige.html`).
 */
export default function FeuilleDesCategories({
  titre,
  sous,
  choix,
  prise,
  enCours,
  refus,
  choisir,
  fermer,
  children,
}: {
  titre: string;
  sous: string;
  choix: readonly ChoixDeCategorie[];
  prise: CleCompta;
  enCours: boolean;
  refus: string | null;
  choisir: (cle: CleCompta) => void;
  fermer: () => void;
  /** Un geste de plus, au-dessus de « Fermer ». */
  children?: ReactNode;
}) {
  return (
    <div role="dialog" aria-modal="true" aria-label="La catégorie de la ligne" data-atlas="feuille-categories">
      <p className="text-[22px] leading-[1.25]" style={{ fontFamily: font.display }}>
        {titre}
      </p>
      <p className="mt-1 text-[15px]" style={{ color: colors.inkSoft }}>
        {sous}
      </p>
      {FAMILLES.map((famille) => {
        const cles = choix.filter((c) => c.famille === famille);
        if (cles.length === 0) return null;
        return (
          <div key={famille} className="mt-5">
            <p className="mb-1.5 text-[13px] font-semibold uppercase" style={styleTitreDePaquet}>
              {NOM_FAMILLE[famille]}
            </p>
            <ul>
              {cles.map((c, i) => {
                const pris = c.cle === prise;
                return (
                  <li key={c.cle} style={i > 0 ? { boxShadow: `inset 0 1px 0 ${colors.line}` } : undefined}>
                    <button
                      type="button"
                      disabled={enCours}
                      aria-pressed={pris}
                      onClick={() => choisir(c.cle)}
                      className={`flex min-h-[52px] w-full items-center justify-between gap-3 text-left text-[16px] ${pris ? "font-semibold" : ""}`}
                      style={{ color: colors.ink }}
                      data-atlas={`categorie-${c.cle}`}
                    >
                      <span className="flex items-center gap-2.5">
                        {pris && <Icone nom="coche" taille={18} epaisseur={2.2} />}
                        {c.nom}
                      </span>
                      <span className="tabular-nums" style={{ color: colors.orTexte }}>
                        {c.numero}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {refus && (
        <p role="alert" className="mt-3 rounded-[12px] px-3.5 py-2.5 text-center text-[14px]" style={{ backgroundColor: colors.carteRougeFond, color: colors.carteRougeTexte }}>
          {refus}
        </p>
      )}
      {children}
      <button type="button" onClick={fermer} className="mt-0.5 min-h-[48px] w-full text-[16px] font-medium" style={{ color: colors.inkSoft }}>
        Fermer
      </button>
    </div>
  );
}
