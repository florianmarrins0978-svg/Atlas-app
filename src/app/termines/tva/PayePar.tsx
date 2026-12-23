"use client";

import { MOYENS_PROPOSES, moyenEnTete, type MoyenPropose } from "@/lib/acomptes-facture";
import { PAS_ENCORE_PAYE } from "@/lib/achat-tva";
import { colors } from "@/lib/design-tokens";
import PastillePleine from "./PastillePleine";

/**
 * « Payé par » : sur la feuille d'un achat, sous un ticket de Ma TVA qui ne
 * le dit pas (son choix A du 21 décembre 2026, `PayeParDuTicket`), et quand il
 * dit payée une facture qui ne l'était pas (`PayerLaFacture`). Le même dessin
 * partout. `attente` : « Pas encore payé » (sa demande du 23 décembre 2026),
 * sous les quatre moyens, là où il peut se dire (`refusDePasEncorePaye`).
 */
export default function PayePar({
  moyen,
  onChoix,
  attente,
  disabled = false,
}: {
  moyen: MoyenPropose | null;
  onChoix: (m: MoyenPropose) => void;
  attente?: { choisie: boolean; onChoix: () => void };
  disabled?: boolean;
}) {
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
        {attente && (
          <span className="col-span-2">
            <PastillePleine choisie={attente.choisie} onClick={attente.onChoix} disabled={disabled} data-moyen={PAS_ENCORE_PAYE} large>
              Pas encore payé
            </PastillePleine>
          </span>
        )}
      </div>
    </>
  );
}
