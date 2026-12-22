"use client";

import { useState } from "react";
import { colors } from "@/lib/design-tokens";
import { jourEtMois } from "@/lib/jour";
import { trancherLeDoubleAction } from "./actions";

const bouton = "flex w-full items-center justify-center rounded-full px-5 font-semibold disabled:opacity-50";
const styleBouton = { color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}`, minHeight: 44, fontSize: 15 };

/**
 * « En double ? » sous l'achat né d'une facture déposée (son choix B du
 * 22 décembre 2026, planche `appli/soignee/sans-banque-quatre-choix.html`).
 * Les deux réponses attendent que « Payé par », dessous, soit dit : sa demande
 * (« il faut d'abord sélectionner le mode de paiement avant de pouvoir la
 * valider ou non »). Le serveur refuse par la même règle (`trancherLeDouble`).
 * Tranchée, la question disparaît avec l'écran rendu à nouveau.
 */
export default function EnDouble({ factureId, autre, attendLePaiement }: { factureId: string; autre: { id: string; dateAchat: string }; attendLePaiement: boolean }) {
  const [envoi, setEnvoi] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);

  async function trancher(reponse: "la_meme" | "une_autre") {
    setEnvoi(true);
    setRefus(null);
    const r = await trancherLeDoubleAction(factureId, autre.id, reponse);
    if (!r.ok) {
      setEnvoi(false);
      setRefus(r.raison);
    }
  }

  return (
    <div className="mb-2 mt-1 rounded-[14px] px-3.5 py-3" style={{ backgroundColor: colors.carteAmbreFond, color: colors.carteAmbreTexte }} data-atlas="en-double">
      <p className="text-[15px] font-semibold">En double ?</p>
      <p className="mt-0.5 text-[14px] leading-[1.35]">
        Le même montant que l’achat du {jourEtMois(autre.dateAchat)}.{attendLePaiement && " Dites d’abord comment elle a été payée."}
      </p>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <button type="button" className={bouton} style={styleBouton} disabled={attendLePaiement || envoi} onClick={() => trancher("la_meme")} data-atlas="la-meme">
          La même
        </button>
        <button type="button" className={bouton} style={styleBouton} disabled={attendLePaiement || envoi} onClick={() => trancher("une_autre")} data-atlas="une-autre">
          Une autre
        </button>
      </div>
      {refus && (
        <p role="alert" className="mt-2 text-[13px]" style={{ color: colors.alert }}>
          {refus}
        </p>
      )}
    </div>
  );
}
