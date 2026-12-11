import PrimaryButton from "./PrimaryButton";
import { colors, surPlein } from "@/lib/design-tokens";

/**
 * LES PIÈCES DU GESTE « FORFAIT », sur le devis ET sur la facture — ses
 * planches du 9 et du 11 décembre 2026 (`appli/soignee/devis-lier-en-forfait.html`,
 * `appli/soignee/facture-lier-en-forfait.html`).
 *
 * Le rond qu'il coche et les boutons de la barre vivent ici, et seulement
 * ici : recopiés sur le second écran, ils auraient divergé au premier
 * ajustement (`CLAUDE.md` §3). Chaque écran garde sa PLACE (le pied du devis,
 * la colonne fixe de la facture) ; la pièce est la même.
 */

/** Le rond, à la place de la croix : vide tant qu'elle n'est pas choisie. */
export function RondDuForfait({ choisie, className }: { choisie: boolean; className: string }) {
  return (
    <span aria-hidden="true" data-atlas="rond-du-forfait" className={className}>
      <span
        className="grid h-[26px] w-[26px] place-items-center rounded-full"
        style={
          choisie
            ? { backgroundColor: colors.plein, color: surPlein }
            : { boxShadow: `inset 0 0 0 1.5px ${colors.line}`, color: "transparent" }
        }
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
    </span>
  );
}

/** Le refus, « Lier N lignes en un forfait » et « Annuler ». */
export function BarreDuForfait({
  nombre,
  refus,
  onLier,
  onAnnuler,
}: {
  nombre: number;
  refus: string | null;
  onLier: () => void;
  onAnnuler: () => void;
}) {
  return (
    <div data-atlas="barre-du-forfait" className="flex flex-col gap-1.5">
      {refus && (
        <p role="alert" data-atlas="refus-du-forfait" className="text-center text-[13px] leading-[1.45]" style={{ color: colors.alert }}>
          {refus}
        </p>
      )}
      {/* Le bouton dit combien de lignes partent ensemble ; sous deux, il dit quoi faire. */}
      <PrimaryButton pleineLargeur repere="lier-le-forfait" disabled={nombre < 2} onClick={onLier}>
        {nombre < 2 ? "Touchez les lignes à lier" : `Lier ${nombre} lignes en un forfait`}
      </PrimaryButton>
      <button type="button" onClick={onAnnuler} className="min-h-[36px] text-[13px]" style={{ color: colors.muted }}>
        Annuler
      </button>
    </div>
  );
}
