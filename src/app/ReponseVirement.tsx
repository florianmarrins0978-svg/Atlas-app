"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import TuilesDuMoyen from "@/components/atlas/TuilesDuMoyen";
import type { MoyenPropose } from "@/lib/acomptes-facture";
import { colors, font } from "@/lib/design-tokens";
import type { ChoixDuVirement, QuestionDeVirement } from "@/lib/virement-en-mots";
import {
  confirmerVirementAction,
  defaireVirementAction,
  ecarterVirementAction,
} from "./reponses-virements";

/**
 * LA RÉPONSE À UN VIREMENT REÇU — la même sur l'accueil et dans Ma banque.
 * (Ma TVA a pris la B le 28 octobre 2026 : ses deux boutons, remplis par la
 * banque, à la place de la question.)
 *
 * Ses choix du 23 octobre 2026 (`appli/banque-numero-et-termines.html`,
 * variante A) : « Oui » ou « Non », et quand deux factures font le montant,
 * la liste des deux. Après la réponse, ce qui s'est passé s'écrit, avec
 * « Annuler » : une erreur de doigt se rattrape (sa règle du 5 septembre).
 *
 * **Le moyen se touche quand la banque ne l'écrit pas** (sa planche du
 * 19 décembre 2026) : « REMISE CHEQUE » dit le chèque, « VIR » le virement ;
 * un libellé muet ouvre au « Oui » les quatre tuiles (`TuilesDuMoyen`, les
 * mêmes qu'au planning et sur la facture). Relier la ligne à un règlement
 * déjà noté ne le demande pas : il a déjà le sien.
 *
 * **`relire`** : Ma banque se relit après la réponse, pour que la ligne quitte
 * les virements à relier. L'accueil, lui, garde la phrase sous les
 * yeux ; sa relecture habituelle (`VeilleDesNouvelles`) range la carte ensuite.
 */
export default function ReponseVirement({
  virementId,
  question,
  oui,
  cible,
  choix,
  moyenLu,
  relire = false,
}: {
  virementId: string;
  question: string;
  oui: string;
  /** Le moyen que la banque écrit ; `null` : le « Oui » le demande. */
  moyenLu: MoyenPropose | null;
  /** Une facture, ou l'acompte d'un devis : le mot du refus s'accorde (« Aucune », « Aucun »). */
  cible: QuestionDeVirement["cible"];
  /** Une facture ou un acompte : « Oui » / « Non ». Plusieurs : la liste, puis « Aucune ». */
  choix: ChoixDuVirement[];
  relire?: boolean;
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [fait, setFait] = useState<string | null>(null);
  const [refus, setRefus] = useState<string | null>(null);
  /** Le choix qui attend son moyen : les tuiles sont ouvertes. */
  const [sansMoyen, setSansMoyen] = useState<string | null>(null);

  function jouer(geste: () => Promise<{ ok: true; fait: string } | { ok: false; raison: string }>) {
    setRefus(null);
    demarrer(async () => {
      const r = await geste();
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      setFait(r.fait || null);
      setSansMoyen(null);
      if (relire) router.refresh();
    });
  }

  if (fait) {
    return (
      <div data-atlas="virement-repondu">
        <p className="mt-2.5 text-[13.5px] leading-[1.5]" style={{ color: colors.carteVertTexte }}>
          {fait}
        </p>
        <div className="-mx-2 mt-1 flex items-center">
          <button
            type="button"
            disabled={enCours}
            onClick={() =>
              jouer(async () => {
                const r = await defaireVirementAction(virementId);
                if (r.ok) setFait(null);
                return r.ok ? { ok: true, fait: "" } : r;
              })
            }
            className="min-h-[44px] px-2 text-[14px] font-medium disabled:opacity-60"
            style={{ color: colors.inkSoft }}
          >
            Annuler
          </button>
        </div>
      </div>
    );
  }

  /** « Oui » à ce choix : tout de suite, ou les tuiles d'abord quand le moyen manque. */
  function direOui(c: ChoixDuVirement) {
    if (!c.relie && moyenLu === null) {
      setSansMoyen(c.id);
      return;
    }
    jouer(() => confirmerVirementAction(virementId, c.id));
  }

  const plusieurs = choix.length > 1;
  return (
    <div data-atlas="question-virement">
      <p className="mt-2.5 text-[14.5px] leading-[1.45]" style={{ color: colors.ink }}>
        {question}
      </p>
      {plusieurs && (
        <div className="mt-2.5 flex flex-col overflow-hidden rounded-[12px]" style={{ gap: 1, backgroundColor: colors.lineSoft }}>
          {choix.map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={enCours}
              onClick={() => direOui(c)}
              className="flex min-h-[50px] items-baseline justify-between gap-3 px-3.5 py-3 text-left disabled:opacity-60"
              style={{ backgroundColor: colors.cream, color: colors.ink }}
            >
              <span className="min-w-0">
                <span className="block text-[14.5px]">{c.client ?? c.numero}</span>
                <span className="block text-[11.5px]" style={{ color: colors.muted }}>
                  {c.numero}
                </span>
              </span>
              <span className="flex-none text-[15.5px] tabular-nums" style={{ fontFamily: font.display }}>
                {c.reste}
              </span>
            </button>
          ))}
        </div>
      )}
      {sansMoyen !== null && (
        <div data-atlas="moyen-du-virement" className="mt-3">
          <TuilesDuMoyen touche={null} eteintes={enCours} onChoisir={(m) => jouer(() => confirmerVirementAction(virementId, sansMoyen, m))} />
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {!plusieurs && sansMoyen === null && (
          <button
            type="button"
            data-atlas="oui-virement"
            disabled={enCours}
            onClick={() => direOui(choix[0])}
            className="atlas-plein min-h-[44px] rounded-full px-5 py-2.5 text-[14px] font-medium disabled:opacity-60"
            style={{ backgroundColor: colors.plein, color: colors.card }}
          >
            {oui}
          </button>
        )}
        <button
          type="button"
          data-atlas="non-virement"
          disabled={enCours}
          onClick={() => jouer(() => ecarterVirementAction(virementId))}
          className={`min-h-[44px] text-[14px] font-medium disabled:opacity-60 ${plusieurs ? "-mx-2 px-2" : "px-2"}`}
          style={{ color: colors.inkSoft }}
        >
          {!plusieurs ? "Non" : cible === "facture" ? (choix.length === 2 ? "Aucune des deux" : "Aucune") : choix.length === 2 ? "Aucun des deux" : "Aucun"}
        </button>
      </div>
      {refus && (
        <p role="alert" className="mt-2 rounded-lg px-3 py-2 text-[13px]" style={{ backgroundColor: colors.carteRougeFond, color: colors.carteRougeTexte }}>
          {refus}
        </p>
      )}
    </div>
  );
}
