"use client";

import { useState } from "react";
import { colors, font, voile } from "@/lib/design-tokens";
import { FINS_DE_MOIS, finDExerciceEnMots } from "@/lib/exercice";
import LigneReglage, { styleValeurReglage } from "@/components/atlas/reglages/LigneReglage";
import Picto from "@/components/atlas/reglages/Picto";

/**
 * LA FIN DE L'ANNÉE COMPTABLE — sa planche du 1er décembre 2026
 * (`appli/soignee/fin-d-exercice.html`). Le journal des paiements se ferme ce
 * jour-là (BOI-TVA-DECLA-30-10-30, migration 0205) ; l'arrêt du dossier du
 * comptable, lui, reste choisi au jour près (`ARCHITECTURE.md` §632).
 *
 * **Le mot du comptable ne s'affiche pas.** Sa remarque devant « Fin de
 * l'exercice » : *« je lis ça, je sais pas pourquoi il y a ça »*. D'où son
 * libellé, et la ligne dessous, comme le SIREN sous le SIRET.
 *
 * Dessinée comme la forme juridique (`ChampFormeJuridique`) : la même ligne,
 * la même liste qui s'ouvre dessous, un appui pour choisir.
 */
export default function ChampFinDExercice({ valeur, onChoix }: { valeur: number; onChoix: (mois: number) => void }) {
  const [ouvert, setOuvert] = useState(false);

  return (
    <LigneReglage libelle="Fin de votre année comptable" sous="Presque toujours le 31 décembre. Si votre comptable arrête vos comptes à une autre date, mettez la sienne.">
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        className="flex w-full items-center gap-3 text-left"
        style={{ minHeight: 30 }}
        data-atlas="fin-d-exercice"
      >
        <span className="min-w-0 flex-1" style={{ ...styleValeurReglage, color: colors.ink }}>
          {finDExerciceEnMots(valeur)}
        </span>
        <span style={{ color: colors.or }}>
          <Picto nom="bas" taille={20} />
        </span>
      </button>

      {ouvert && (
        <div className="mt-2.5 overflow-hidden rounded-[10px]" style={{ backgroundColor: colors.cream, boxShadow: `inset 0 0 0 1px ${colors.line}` }}>
          {FINS_DE_MOIS.map((mot, rang) => {
            const mois = rang + 1;
            const pris = mois === valeur;
            return (
              <button
                key={mot}
                type="button"
                aria-pressed={pris}
                onClick={() => {
                  setOuvert(false);
                  if (!pris) onChoix(mois);
                }}
                className="flex w-full items-center gap-3 px-3.5 text-left"
                style={{
                  borderTop: rang > 0 ? `1px solid ${colors.line}` : undefined,
                  minHeight: 46,
                  backgroundColor: pris ? voile(colors.ink, 0.06) : "transparent",
                  color: colors.ink,
                }}
                data-atlas={`fin-d-exercice-${mois}`}
              >
                <span className="flex-none" style={{ fontFamily: font.display, fontSize: 16 }}>
                  {mot}
                </span>
                <span className="flex-1 text-right text-[13.5px] leading-[1.4]" style={{ color: colors.inkSoft }}>
                  {mois === 12 ? "L'année civile" : ""}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </LigneReglage>
  );
}
