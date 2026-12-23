"use client";

import { useState, useTransition } from "react";
import { colors, font } from "@/lib/design-tokens";
import { enCapitale } from "@/lib/capitale";
import type { CarteDuComptable, CorrectionDuComptable } from "@/lib/cartes-du-comptable";
import BottomSheet from "@/components/atlas/BottomSheet";
import PieceEnFeuille from "@/components/atlas/PieceEnFeuille";
import { remettreCommeAvantAction } from "../actions";

/** Au-delà, la carte repousserait ses dossiers hors de l'écran. */
const MONTREES = 3;

/**
 * « Claire Martin a corrigé 1 ticket » : ce que sa comptable a changé, en tête
 * de Mes dossiers (`appli/soignee/la-comptable-corrige.html`, son choix A du
 * 23 décembre 2026). Rien n'attend son accord ; il voit, et il peut remettre.
 */
export default function CorrigeParMonComptable({ cartes }: { cartes: CarteDuComptable[] }) {
  const [enCours, demarrer] = useTransition();
  const [reponse, setReponse] = useState<string | null>(null);
  const [vue, setVue] = useState<CorrectionDuComptable | null>(null);
  const [toutes, setToutes] = useState(false);

  function remettre(carte: CarteDuComptable, c: CorrectionDuComptable) {
    setReponse(null);
    demarrer(async () => {
      const r = await remettreCommeAvantAction(carte.dossierId, c.ligneId);
      setReponse(r.ok ? `${c.remise} ${enCapitale(carte.par)} le voit sur sa ligne.` : r.raison);
    });
  }

  return (
    <>
      {cartes.map((carte) => {
        const montrees = toutes ? carte.corrections : carte.corrections.slice(0, MONTREES);
        const autres = carte.corrections.length - montrees.length;
        return (
          <section key={`${carte.dossierId}:${carte.par}`} className="mx-6 mt-5 rounded-[18px] px-[18px] py-4" style={{ backgroundColor: colors.carteVertFond, color: colors.carteVertTexte }} data-atlas="corrige-par-mon-comptable">
            <h2 className="text-[19px] leading-[1.25]" style={{ fontFamily: font.display }}>
              {carte.titre}
            </h2>
            {montrees.map((c, i) => (
              <div key={c.ligneId} className={i > 0 ? "mt-3 pt-1" : ""} style={i > 0 ? { borderTop: `1px solid ${colors.line}` } : undefined} data-atlas="correction-du-comptable">
                <p className="mt-2 text-[15.5px] font-semibold [overflow-wrap:anywhere]">{c.titre}</p>
                {c.mots.map((m) => (
                  <p key={m} className="mt-1 text-[15px] leading-[1.45]">
                    {m}
                  </p>
                ))}
                <div className="mt-3.5 grid gap-2">
                  {c.piece?.fichier && (
                    <button
                      type="button"
                      onClick={() => setVue(c)}
                      className="flex min-h-[52px] w-full items-center justify-center rounded-full px-5 text-[16px] font-semibold"
                      style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, backgroundColor: colors.card, color: colors.ink }}
                      data-atlas="voir-la-piece"
                    >
                      {c.piece.facture ? "Voir la facture" : "Voir le ticket"}
                    </button>
                  )}
                  <button type="button" disabled={enCours} onClick={() => remettre(carte, c)} className="min-h-[48px] w-full text-[15.5px] font-semibold disabled:opacity-60" data-atlas="remettre-comme-avant">
                    Remettre comme avant
                  </button>
                </div>
              </div>
            ))}
            {autres > 0 && (
              <button type="button" onClick={() => setToutes(true)} className="mt-1 min-h-[48px] w-full text-[15.5px] font-semibold" style={{ borderTop: `1px solid ${colors.line}` }} data-atlas="voir-les-autres-corrections">
                {autres === 1 ? "Voir l’autre" : `Voir les ${autres} autres`}
              </button>
            )}
          </section>
        );
      })}
      {reponse && (
        <p className="mx-6 mt-5 rounded-[14px] px-4 py-3 text-[15px] leading-[1.45]" style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, backgroundColor: colors.card, color: colors.ink }} role="status" data-atlas="reponse-de-la-correction">
          {reponse}
        </p>
      )}
      <BottomSheet open={vue !== null} onBackdropClick={() => setVue(null)}>
        {vue?.piece?.fichier && (
          <PieceEnFeuille titre={vue.titre} sous={vue.mots[0] ?? ""} fichier={`/termines/tva/ticket/${vue.piece.achatId}`} nature={vue.piece.fichier} quoi={vue.piece.facture ? "facture" : "ticket"}>
            <button type="button" onClick={() => setVue(null)} className="mt-2 min-h-[48px] w-full text-[15.5px] font-semibold" style={{ color: colors.inkSoft }}>
              Fermer
            </button>
          </PieceEnFeuille>
        )}
      </BottomSheet>
    </>
  );
}
