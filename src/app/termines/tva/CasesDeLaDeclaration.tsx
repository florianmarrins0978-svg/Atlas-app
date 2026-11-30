"use client";

import { useState } from "react";
import { colors } from "@/lib/design-tokens";
import type { CasesDeLaDeclaration as Cases } from "@/lib/achat-tva";

/**
 * Sous l'autoliquidée de Ma TVA, la ligne de la déclaration où chaque montant
 * s'écrit (sa planche `appli/soignee/cases-de-la-declaration.html`, validée le
 * 30 novembre 2026). Une case touchée dit ce qui y va, juste dessous : la
 * planche le disait dans une bulle, l'écran n'en a pas.
 */
export default function CasesDeLaDeclaration({ cases, base, taxeParLigne }: { cases: Cases; base: string; taxeParLigne: Partial<Record<"08" | "09", string>> }) {
  const [ouverte, setOuverte] = useState<string | null>(null);
  const dit: Record<string, string> = {
    A2: `${base} hors taxe : la base de l'achat au sous-traitant, avec les autres opérations imposables.`,
    "08": `${taxeParLigne["08"] ?? ""} : avec la TVA de vos ventes à 20 %, base comprise.`,
    "09": `${taxeParLigne["09"] ?? ""} : avec la TVA de vos ventes à 5,5 %, base comprise.`,
    "20": "La même TVA, avec la TVA de vos autres achats : elle s'annule, rien de plus à payer.",
  };
  const caseTouchee = (ligne: string, mots: string) => (
    <button
      type="button"
      onClick={() => setOuverte(ouverte === ligne ? null : ligne)}
      aria-expanded={ouverte === ligne}
      data-atlas={`case-${ligne}`}
      className="text-left underline decoration-dotted underline-offset-4"
    >
      {mots}
    </button>
  );
  return (
    <div className="-mt-1 pb-1 text-[13.5px]" style={{ color: colors.inkSoft }} data-atlas="cases-de-la-declaration">
      <p>
        {caseTouchee("A2", "Base en ligne A2")},{" "}
        {cases.taxe.length === 1
          ? caseTouchee(cases.taxe[0]!, `TVA en ligne ${cases.taxe[0]}`)
          : (
              <>
                TVA en lignes {caseTouchee("08", "08")} et {caseTouchee("09", "09")}
              </>
            )}
        , {caseTouchee("20", "déduite en ligne 20")}.
      </p>
      {ouverte && (
        <p className="mt-1.5" style={{ color: colors.ink }} data-atlas="ce-qui-va-dans-la-case">
          {dit[ouverte]}
        </p>
      )}
    </div>
  );
}
