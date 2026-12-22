"use client";

import { MOYENS_PROPOSES, moyenEnTete, type MoyenPropose } from "@/lib/acomptes-facture";
import { colors } from "@/lib/design-tokens";
import PastillePleine from "./PastillePleine";

/**
 * « Payé par » : sur la feuille d'un achat, et sous un ticket de Ma TVA qui
 * ne le dit pas (son choix A du 21 décembre 2026, `PayeParDuTicket`). Le même
 * dessin aux deux endroits.
 */
export default function PayePar({ moyen, onChoix, disabled = false }: { moyen: MoyenPropose | null; onChoix: (m: MoyenPropose) => void; disabled?: boolean }) {
  return (
    <>
      <span className="mb-2 block text-[13px]" style={{ color: colors.muted }}>
        Payé par
      </span>
      {/* Deux par deux : à 390 px, quatre sur une ligne laissaient « Carte » seule dessous. */}
      <div className="grid grid-cols-2 gap-1.5" data-atlas="moyen-achat">
        {MOYENS_PROPOSES.map((m) => (
          <PastillePleine key={m} choisie={moyen === m} onClick={() => onChoix(m)} disabled={disabled} data-moyen={m} large>
            {moyenEnTete(m)}
          </PastillePleine>
        ))}
      </div>
    </>
  );
}
