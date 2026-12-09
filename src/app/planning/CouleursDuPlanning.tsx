"use client";

import { useState, useTransition } from "react";
import { colors, texteSituation } from "@/lib/design-tokens";
import { charte, type NomCharte } from "@/lib/chartes";
import {
  couleurDApparence,
  COULEURS_DU_PLANNING,
  RACCOURCIS_DU_PLANNING,
  type CleCouleur,
  type CouleursPlanning,
} from "@/lib/couleurs-planning";
import { MOT_ETAT } from "@/lib/planning-jour";
import { Couleur } from "@/components/atlas/Couleur";
import { couleurDejaPrise, couleursDesApprentis, PALETTE_ECOLE, type Apprenti } from "@/lib/jours-d-ecole";
import { poserCouleurEcoleAction } from "@/app/reglages/actions";
import { majCouleurPlanningAction } from "./couleurs-actions";

/**
 * « Couleurs », sous la légende du planning, et la feuille qu'il ouvre.
 *
 * **Sa demande du 29 septembre 2026**, planche `appli/couleurs-du-planning.html`
 * validée (« Parfait ») : le même réglage que les couleurs des devis, un
 * nuancier libre et quatre raccourcis dont le premier est la couleur de
 * l'apparence, enregistré au fur et à mesure. Le mois se repeint sous ses
 * doigts : `onChanger` remonte le choix à l'écran, qui repose ses variables.
 */
export default function CouleursDuPlanning({
  couleurs,
  nomCharte,
  onChanger,
  apprentis = [],
  onChangerApprenti,
}: {
  couleurs: CouleursPlanning;
  nomCharte: NomCharte | null;
  onChanger: (c: CouleursPlanning) => void;
  /** Une ligne par apprenti, « école de Léa » (sa planche du 9 décembre 2026). */
  apprentis?: readonly (Apprenti & { nom: string })[];
  onChangerApprenti?: (rang: number, couleur: string) => void;
}) {
  const [ouverte, setOuverte] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);
  const [, demarrer] = useTransition();
  const apparence = charte(nomCharte);

  function poser(etat: CleCouleur, v: string) {
    onChanger({ ...couleurs, [etat]: v });
    demarrer(async () => {
      const r = await majCouleurPlanningAction(etat, v);
      setRefus(r.ok ? null : r.raison);
      // On réaffiche ce que la base porte : la couleur de l'apparence y est
      // retombée à vide, et une valeur mal formée n'y est pas entrée.
      if (r.ok) onChanger(r.couleurs);
    });
  }

  // La couleur que chacun PORTE : la sienne, sinon celle que la palette lui
  // donne, exactement comme le planning la peint.
  const couleursEcole = couleursDesApprentis(apprentis);

  function poserEcole(rang: number, v: string) {
    // **Deux apprentis d'une même couleur ne se distingueraient plus** : le
    // refus se dit avant d'écrire, et la base refuse aussi (même règle).
    const autre = couleurDejaPrise(apprentis, rang, v);
    if (autre !== null) {
      const nom = apprentis.find((a) => a.rang === autre)?.nom ?? `Salarié ${autre}`;
      setRefus(`C'est déjà la couleur de ${nom}.`);
      return;
    }
    const avant = couleursEcole.get(rang) ?? null;
    onChangerApprenti?.(rang, v);
    demarrer(async () => {
      const r = await poserCouleurEcoleAction(rang, v);
      setRefus(r.ok ? null : r.raison);
      if (r.ok) onChangerApprenti?.(rang, r.couleur);
      else if (avant) onChangerApprenti?.(rang, avant);
    });
  }

  return (
    <>
      <button
        type="button"
        data-atlas="ouvrir-couleurs"
        onClick={() => setOuverte(true)}
        // **En phrase, à côté de la légende — sa planche du 25 octobre 2026** :
        // en capitales de 11 px espacées, seul sous le mois, le mot flottait.
        className="min-h-[44px] border-0 bg-transparent px-1 text-[15px] font-semibold"
        style={{ color: colors.or }}
      >
        Couleurs
      </button>

      {ouverte && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setOuverte(false)}
            className="fixed inset-0 z-[29]"
            style={{ background: "rgba(0,0,0,0.32)" }}
          />
          <div
            role="dialog"
            aria-label="Couleurs du planning"
            data-atlas="feuille-couleurs"
            className="atlas-colonne-fixe z-[30] rounded-t-[22px] px-5 pb-5 pt-2.5"
            style={{ bottom: "var(--atlas-barre)", background: colors.cream, borderTop: `2px solid ${colors.or}` }}
          >
            <button
              type="button"
              aria-label="Fermer"
              onClick={() => setOuverte(false)}
              className="mx-auto mb-4 block h-[22px] w-[60px] border-0 bg-transparent"
            >
              <span className="mx-auto block h-1 w-10 rounded-full" style={{ background: colors.line }} />
            </button>
            {/* Le férié en dernier, sous les quatre états : il peint la case du
                jour, pas sa barre (sa réponse du 6 novembre 2026, « réglable »). */}
            {COULEURS_DU_PLANNING.map((etat) => {
              const dApparence = couleurDApparence(etat, apparence);
              return (
                <Couleur
                  key={etat}
                  titre={etat === "ferie" ? "férié" : MOT_ETAT[etat]}
                  valeur={couleurs[etat] ?? dApparence}
                  clef={`planning-${etat}`}
                  rapides={[[dApparence, "Celle d'aujourd'hui"], ...RACCOURCIS_DU_PLANNING[etat]]}
                  onChoisir={(v) => poser(etat, v)}
                />
              );
            })}
            {/* Sous le férié, une ligne par apprenti : ses jours d'école
                peignent la case à cette couleur. */}
            {apprentis.map((a) => (
              <Couleur
                key={`ecole-${a.rang}`}
                titre={`école de ${a.nom}`}
                valeur={couleursEcole.get(a.rang) ?? PALETTE_ECOLE[0].fond}
                clef={`planning-ecole-${a.rang}`}
                rapides={PALETTE_ECOLE.map((p) => [p.fond, p.mot] as [string, string])}
                onChoisir={(v) => poserEcole(a.rang, v)}
              />
            ))}
            <p className={texteSituation} style={{ color: refus ? colors.bordeaux : colors.inkSoft }}>
              {refus ?? "Enregistré au fur et à mesure."}
            </p>
          </div>
        </>
      )}
    </>
  );
}
