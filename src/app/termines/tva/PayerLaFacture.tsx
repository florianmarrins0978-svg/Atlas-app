"use client";

import { useState } from "react";
import type { MoyenPropose } from "@/lib/acomptes-facture";
import { colors, surPlein } from "@/lib/design-tokens";
import { jourIso } from "@/lib/jour";
import PayePar from "./PayePar";
import { payerLaFactureAction } from "./actions";

/** Ce que l'écran sait d'une facture à payer, ou d'un paiement à corriger (`depart`). */
export type FactureAPayer = {
  id: string;
  dateAchat: string;
  /** « payée » ou « payé » : la facture d'un fournisseur, ou un ticket. */
  facture: boolean;
  /** Le paiement que son comptable a rejeté, rouvert tel qu'il l'avait dit. */
  depart?: { moyen: MoyenPropose; jour: string };
};

/**
 * « Je l'ai payée », sous une facture qu'il a dite « Pas encore payé » (sa
 * demande du 23 décembre 2026) : dans « À payer » du dossier et dans Ma TVA. Un
 * verbe, comme « J'ai reçu le paiement » d'une facture de client : « Payée »
 * dans un bouton se lisait comme un état (`EnAttenteDePaiement.tsx`).
 *
 * Le moyen se choisit, puis s'enregistre : une fois dit, son paiement ne se
 * reprend plus d'ici, un appui de travers coûterait trop. Rejeté par son
 * comptable, il se corrige par la même case.
 */
export default function PayerLaFacture({ a, onPayee }: { a: FactureAPayer; onPayee?: () => void }) {
  const [ouvert, setOuvert] = useState(a.depart !== undefined);
  const [moyen, setMoyen] = useState<MoyenPropose | null>(a.depart?.moyen ?? null);
  const [jour, setJour] = useState(a.depart?.jour ?? "");
  const [envoi, setEnvoi] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);
  const payee = a.facture ? "payée" : "payé";

  function ouvrir() {
    setJour(jourIso(new Date()));
    setOuvert(true);
  }

  async function enregistrer() {
    if (moyen === null) return;
    setEnvoi(true);
    setRefus(null);
    const r = await payerLaFactureAction(a.id, moyen, jour);
    if (r.ok) return onPayee?.();
    setEnvoi(false);
    setRefus(r.raison);
  }

  if (!ouvert) {
    return (
      <button
        type="button"
        onClick={ouvrir}
        className="mt-2.5 min-h-[48px] w-full rounded-full px-5 text-[16px] font-medium"
        style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, color: colors.ink }}
        data-atlas="je-l-ai-payee"
      >
        Je l’ai {payee}
      </button>
    );
  }

  return (
    <div className="mt-2.5" data-atlas="payer-la-facture">
      <PayePar moyen={moyen} onChoix={setMoyen} disabled={envoi} />
      <label className="mt-2.5 flex min-h-[48px] items-center justify-between gap-3 text-[15px]" style={{ boxShadow: `inset 0 1px 0 ${colors.line}`, color: colors.inkSoft }}>
        Le
        <input
          type="date"
          value={jour}
          min={a.dateAchat}
          onChange={(e) => setJour(e.target.value)}
          disabled={envoi}
          aria-label="Date du paiement"
          className="bg-transparent text-right text-[16px] outline-none"
          style={{ color: colors.ink }}
        />
      </label>
      {refus && (
        <p role="alert" className="mt-1 text-[14px]" style={{ color: colors.alert }}>
          {refus}
        </p>
      )}
      <button
        type="button"
        onClick={() => void enregistrer()}
        disabled={envoi || moyen === null || jour === ""}
        className="atlas-plein mt-2 min-h-[50px] w-full rounded-full px-5 text-[16px] font-medium disabled:opacity-40"
        style={{ backgroundColor: colors.plein, color: surPlein }}
        data-atlas="enregistrer-le-paiement"
      >
        Enregistrer
      </button>
      {!a.depart && (
        <button type="button" onClick={() => setOuvert(false)} disabled={envoi} className="min-h-[44px] w-full text-[15px]" style={{ color: colors.inkSoft }}>
          Annuler
        </button>
      )}
    </div>
  );
}
