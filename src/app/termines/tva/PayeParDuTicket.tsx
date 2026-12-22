"use client";

import { useState } from "react";
import type { MoyenPropose } from "@/lib/acomptes-facture";
import { colors } from "@/lib/design-tokens";
import PayePar from "./PayePar";
import { direLePaiementAction } from "./actions";

/**
 * « Payé par » sous un ticket déjà saisi qui ne le dit pas (son choix A du
 * 21 décembre 2026, planche `appli/soignee/sans-banque-suite.html`), dans Ma
 * TVA et sur sa carte « À justifier » du dossier : un appui, et le dossier qui
 * reçoit le ticket écrit son paiement. Dit, la question disparaît avec l'écran
 * rendu à nouveau (`payeParADemander`).
 */
export default function PayeParDuTicket({ id, onDit }: { id: string; onDit?: () => void }) {
  const [moyen, setMoyen] = useState<MoyenPropose | null>(null);
  const [refus, setRefus] = useState<string | null>(null);

  async function dire(m: MoyenPropose) {
    setMoyen(m);
    setRefus(null);
    const r = await direLePaiementAction(id, m);
    if (r.ok) return onDit?.();
    setMoyen(null);
    setRefus(r.raison);
  }

  return (
    <div className="pb-0.5 pt-1" data-atlas="paye-par-du-ticket">
      <PayePar moyen={moyen} onChoix={dire} disabled={moyen !== null} />
      {refus && (
        <p role="alert" className="mt-2 text-[13px]" style={{ color: colors.alert }}>
          {refus}
        </p>
      )}
    </div>
  );
}
