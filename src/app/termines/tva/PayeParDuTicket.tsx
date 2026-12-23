"use client";

import { useState } from "react";
import { PAS_ENCORE_PAYE, type ReponseDuPaiement } from "@/lib/achat-tva";
import { colors } from "@/lib/design-tokens";
import PayePar from "./PayePar";
import { direLePaiementAction } from "./actions";

/**
 * « Payé par » sous un ticket déjà saisi qui ne le dit pas (son choix A du
 * 21 décembre 2026, planche `appli/soignee/sans-banque-suite.html`), dans Ma
 * TVA et sur sa carte « À justifier » du dossier : un appui, et le dossier qui
 * reçoit le ticket écrit son paiement. Dit, la question disparaît avec l'écran
 * rendu à nouveau (`payeParADemander`). `peutAttendre` : « Pas encore payé »
 * peut se dire de lui (`refusDePasEncorePaye`).
 */
export default function PayeParDuTicket({ id, peutAttendre, onDit }: { id: string; peutAttendre: boolean; onDit?: () => void }) {
  const [dit, setDit] = useState<ReponseDuPaiement | null>(null);
  const [refus, setRefus] = useState<string | null>(null);

  async function dire(m: ReponseDuPaiement) {
    setDit(m);
    setRefus(null);
    const r = await direLePaiementAction(id, m);
    if (r.ok) return onDit?.();
    setDit(null);
    setRefus(r.raison);
  }

  return (
    <div className="pb-0.5 pt-1" data-atlas="paye-par-du-ticket">
      <PayePar
        moyen={dit === PAS_ENCORE_PAYE ? null : dit}
        onChoix={dire}
        attente={peutAttendre ? { choisie: dit === PAS_ENCORE_PAYE, onChoix: () => void dire(PAS_ENCORE_PAYE) } : undefined}
        disabled={dit !== null}
      />
      {refus && (
        <p role="alert" className="mt-2 text-[13px]" style={{ color: colors.alert }}>
          {refus}
        </p>
      )}
    </div>
  );
}
