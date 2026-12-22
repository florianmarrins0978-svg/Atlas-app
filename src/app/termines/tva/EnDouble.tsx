"use client";

import { useState } from "react";
import { colors } from "@/lib/design-tokens";
import type { QuestionDeDouble } from "@/lib/achat-en-double";
import { jourEtMois } from "@/lib/jour";
import { trancherLeDoubleAction } from "./actions";

const bouton = "flex w-full items-center justify-center rounded-full px-5 font-semibold disabled:opacity-50";
const styleBouton = { color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}`, minHeight: 44, fontSize: 15 };

/**
 * « En double ? » sous un achat qui ressemble à un autre (son choix B du
 * 22 décembre 2026, planche `appli/soignee/sans-banque-quatre-choix.html`,
 * puis ses deux tickets de carburant scannés du même jour) : dans Ma TVA, et
 * sur sa carte « À justifier » du dossier. Les deux réponses attendent que
 * « Payé par » soit dit quand il le faut (`paiementDAbord`), et le serveur
 * refuse par la même règle (`trancherLeDouble`). Tranchée, la question
 * disparaît avec l'écran rendu à nouveau.
 */
export default function EnDouble({ question: q, onTranche }: { question: QuestionDeDouble; onTranche?: () => void }) {
  const [envoi, setEnvoi] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);

  async function trancher(reponse: "la_meme" | "une_autre") {
    setEnvoi(true);
    setRefus(null);
    const r = await trancherLeDoubleAction(q.porteurId, q.autreId, reponse);
    if (r.ok) return onTranche?.();
    setEnvoi(false);
    setRefus(r.raison);
  }

  return (
    <div className="mb-2 mt-1 rounded-[14px] px-3.5 py-3" style={{ backgroundColor: colors.carteAmbreFond, color: colors.carteAmbreTexte }} data-atlas="en-double">
      <p className="text-[15px] font-semibold">En double ?</p>
      <p className="mt-0.5 text-[14px] leading-[1.35]">
        Le même montant que {q.face.facture ? "la facture" : "l’achat"} du {jourEtMois(q.face.dateAchat)}.
        {q.paiementDAbord && (q.facture ? " Dites d’abord comment elle a été payée." : " Dites d’abord comment il a été payé.")}
      </p>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <button type="button" className={bouton} style={styleBouton} disabled={q.paiementDAbord || envoi} onClick={() => trancher("la_meme")} data-atlas="la-meme">
          {q.facture ? "La même" : "Le même"}
        </button>
        <button type="button" className={bouton} style={styleBouton} disabled={q.paiementDAbord || envoi} onClick={() => trancher("une_autre")} data-atlas="une-autre">
          {q.facture ? "Une autre" : "Un autre"}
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
