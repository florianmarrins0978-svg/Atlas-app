"use client";

import IconeTrait from "./IconeTrait";
import { colors, font } from "@/lib/design-tokens";

/**
 * ─── UN RANG DE LA FEUILLE « MAIN D'ŒUVRE », ET SON COMPTEUR ─────────────────
 *
 * Nés dans la feuille du devis (`FeuilleMainDoeuvre`), sortis le 16 décembre
 * 2026 quand la carte de la dictée a reçu les gars et la marge d'un partenaire
 * (`PartenairesDeLaMainOeuvre`) : un rang recopié ailleurs aurait pris une
 * autre marge, une autre taille, au premier remaniement (`CLAUDE.md` §3).
 */

/** Un titre, ce qui le fonde dessous, et la case à droite. */
export function RangDeFeuille({ titre, sous, children }: { titre: string; sous: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3" style={{ boxShadow: `inset 0 -1px 0 ${colors.line}` }}>
      <div className="min-w-0">
        <p className="text-[17px]" style={{ fontFamily: font.display, color: colors.ink }}>
          {titre}
        </p>
        <p className="text-[14px]" style={{ color: colors.inkSoft }}>
          {sous}
        </p>
      </div>
      {children}
    </div>
  );
}

/** Moins, la valeur, plus. Le repère nomme la valeur ; ses boutons en dérivent. */
export function CompteurDeFeuille({
  valeur,
  moins,
  plus,
  peutMoins,
  repere,
  nom,
}: {
  valeur: string;
  moins: () => void;
  plus: () => void;
  peutMoins: boolean;
  repere: string;
  nom: string;
}) {
  const rond = "grid h-11 w-11 place-items-center rounded-full disabled:opacity-40";
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={moins}
        disabled={!peutMoins}
        aria-label={`${nom}, moins`}
        data-atlas={`${repere}-moins`}
        className={rond}
        style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, color: colors.ink }}
      >
        <IconeTrait nom="moins" taille={20} />
      </button>
      <output className="min-w-[68px] text-center text-[19px]" style={{ fontFamily: font.display, color: colors.ink }} data-atlas={repere}>
        {valeur}
      </output>
      <button
        type="button"
        onClick={plus}
        aria-label={`${nom}, plus`}
        data-atlas={`${repere}-plus`}
        className={rond}
        style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, color: colors.ink }}
      >
        <IconeTrait nom="plus" taille={20} />
      </button>
    </div>
  );
}
