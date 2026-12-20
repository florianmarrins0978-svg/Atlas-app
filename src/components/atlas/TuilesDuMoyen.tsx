"use client";

import IconeTrait, { ICONE_DU_MOYEN } from "@/components/atlas/IconeTrait";
import { colors, surPlein } from "@/lib/design-tokens";
import { MOYENS_PROPOSES, moyenEnTete, type MoyenDePaiement, type MoyenPropose } from "@/lib/acomptes-facture";

/**
 * ─── LES QUATRE TUILES DU MOYEN — la feuille A, son choix du 19 décembre 2026 ──
 *
 * *« Fait qlqc de plus jolie pour choisir le mode de règlement »*, puis
 * *« Très bien code ça »* devant la planche
 * (`appli/soignee/facture-acompte-a-cocher.html`). Chèque, virement, espèces,
 * carte, chacun avec son dessin ; la tuile touchée se remplit.
 *
 * **Une seule pièce pour deux feuilles** : celle de la facture (l'acompte du
 * devis, le solde d'une facture partie) et celle du chantier au planning (les
 * acomptes notés au fil des travaux, sa demande du 19 décembre 2026). Deux
 * dessins du même choix se liraient comme deux fonctions (`CLAUDE.md` §3).
 */
export default function TuilesDuMoyen({
  touche,
  eteintes,
  onChoisir,
}: {
  /** Le moyen déjà touché : sa tuile est pleine. */
  touche: MoyenDePaiement | null;
  eteintes: boolean;
  onChoisir: (moyen: MoyenPropose) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {MOYENS_PROPOSES.map((m) => {
        const pleine = touche === m;
        return (
          <button
            key={m}
            type="button"
            data-atlas="tuile-moyen"
            data-moyen={m}
            aria-pressed={pleine}
            disabled={eteintes}
            onClick={() => onChoisir(m)}
            className={`flex min-h-[96px] flex-col items-start justify-between gap-[18px] rounded-[16px] p-4 text-left text-[16.5px] font-medium transition-[background-color,color,transform] duration-200 active:scale-[0.97] ${pleine ? "atlas-plein" : ""}`}
            style={
              pleine
                ? { backgroundColor: colors.plein, color: surPlein }
                : { backgroundColor: colors.card, color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }
            }
          >
            <span className="transition-colors duration-200" style={{ color: pleine ? surPlein : colors.or }}>
              <IconeTrait nom={ICONE_DU_MOYEN[m]} taille={28} />
            </span>
            {moyenEnTete(m)}
          </button>
        );
      })}
    </div>
  );
}
