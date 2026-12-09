"use client";

import { useActionState, useRef, useState } from "react";
import { repondreALAccordAction } from "./actions";
import CaseDemarrageAnticipe from "./CaseDemarrageAnticipe";
import { colors, font, surPlein } from "@/lib/design-tokens";

/**
 * La question de son artisan, sous « Devis accepté » : il a posé le chantier
 * dans son délai de rétractation et attend son accord (sa planche du
 * 8 décembre 2026).
 *
 * **La case se vérifie ici pour lui répondre tout de suite**, et au dépôt pour
 * qu'un formulaire rejoué ne vaille pas demande expresse.
 */
export default function QuestionDeLAccord({
  jeton,
  jour,
  jourEnLettres,
}: {
  jeton: string;
  /** Le jour que son artisan a posé : la réponse ne vaut que pour lui. */
  jour: string;
  jourEnLettres: string;
}) {
  const [etat, action, enCours] = useActionState(repondreALAccordAction, undefined);
  const formulaireRef = useRef<HTMLFormElement>(null);
  const [fautCocher, setFautCocher] = useState(false);
  const erreur = fautCocher ? "Cochez la case pour confirmer." : etat && "erreur" in etat ? etat.erreur : null;

  return (
    <form ref={formulaireRef} action={action} onChange={() => setFautCocher(false)}>
      <input type="hidden" name="jeton" value={jeton} />
      <input type="hidden" name="jour" value={jour} />
      <p className="mt-0.5 text-[15px]" style={{ color: colors.ink }}>
        Votre artisan peut commencer le {jourEnLettres}.
      </p>
      <CaseDemarrageAnticipe />
      {erreur && (
        <p role="alert" className="mx-0.5 mt-1 text-[14px] font-semibold" style={{ color: colors.alert }}>
          {erreur}
        </p>
      )}
      <div className="mt-2 flex flex-col gap-1.5">
        <button
          type="submit"
          name="choix"
          value="oui"
          disabled={enCours}
          onClick={(e) => {
            const coche = formulaireRef.current?.querySelector<HTMLInputElement>('input[name="demarrageAnticipe"]')?.checked;
            if (!coche) {
              e.preventDefault();
              setFautCocher(true);
            }
          }}
          className="atlas-plein min-h-12 rounded-full text-[19px] disabled:opacity-50"
          style={{ backgroundColor: colors.plein, color: surPlein, fontFamily: font.display }}
        >
          Je confirme cette date
        </button>
        <button
          type="submit"
          name="choix"
          value="attendre"
          disabled={enCours}
          className="min-h-[50px] rounded-full px-3 py-1 text-[14.5px] font-medium leading-tight disabled:opacity-50"
          style={{ color: colors.inkSoft, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }}
        >
          Je préfère attendre
        </button>
      </div>
    </form>
  );
}
