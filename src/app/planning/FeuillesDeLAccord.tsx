"use client";

import BottomSheet from "@/components/atlas/BottomSheet";
import { colors, font, surPlein } from "@/lib/design-tokens";
import { jourLisible } from "@/lib/jour";
import { jourDuTitre, type DecisionDAccord } from "@/lib/accord-avant-le-delai";
import type { AccordAProposer } from "@/server/repositories/accord-avant-le-delai";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * LES DEUX FEUILLES DE LA QUESTION DES 14 JOURS — sa planche du 8 décembre
 * 2026 (`appli/soignee/accord-avant-le-delai.html`).
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * **Elles n'écrivent rien elles-mêmes** : la première rend sa décision à
 * l'écran, qui rejoue le geste arrêté ; la seconde rend la main pour
 * « Continuer sans son accord » ou « Renvoyer le message ». Ce qui se décide
 * vit dans `src/lib/accord-avant-le-delai.ts` et au seul écrivain des créneaux.
 */

const BOUTON_PLEIN = "atlas-plein h-[52px] w-full cursor-pointer rounded-full text-[15px] font-semibold disabled:opacity-60";
const BOUTON_TRAIT = "h-[52px] w-full cursor-pointer rounded-full text-[15px] font-semibold disabled:opacity-60";
const SORTIE = "mt-4 block w-full cursor-pointer text-center text-[13px] disabled:opacity-60";

/**
 * « Commencer le jeudi 10 ? » : le jour qu'il vient de toucher tombe dans le
 * délai de son client. Trois issues, et la troisième n'écrit rien.
 */
export function FeuilleDuDelai({
  accord,
  enCours,
  onDecider,
  onAutreJour,
}: {
  accord: AccordAProposer | null;
  enCours: boolean;
  onDecider: (decision: DecisionDAccord) => void;
  onAutreJour: () => void;
}) {
  return (
    <BottomSheet open={accord !== null} onBackdropClick={onAutreJour}>
      {accord && (
        <div data-atlas="feuille-delai">
          <h2 className="mb-2 text-[26px] leading-[1.15]" style={{ fontFamily: font.display, color: colors.ink }}>
            Commencer le {jourDuTitre(accord.jour)} ?
          </h2>
          <p className="mb-6 text-[15px] leading-[1.5]" style={{ color: colors.inkSoft }}>
            {`${accord.qui} a 14 jours pour se rétracter, jusqu'au ${jourLisible(accord.fin)}. `}
            Pour commencer les travaux avant, il vous faut son accord.
          </p>
          <button
            type="button"
            data-atlas="demander-accord"
            disabled={enCours}
            onClick={() => onDecider("demander")}
            className={BOUTON_PLEIN}
            style={{ backgroundColor: colors.plein, color: surPlein }}
          >
            Lui demander son accord
          </button>
          <button
            type="button"
            data-atlas="sans-accord"
            disabled={enCours}
            onClick={() => onDecider("sans_accord")}
            className={`mt-2.5 ${BOUTON_TRAIT}`}
            style={{ color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }}
          >
            Ajouter sans son accord
          </button>
          <button
            type="button"
            data-atlas="autre-jour"
            disabled={enCours}
            onClick={onAutreJour}
            className={SORTIE}
            style={{ color: colors.muted }}
          >
            Choisir un autre jour
          </button>
        </div>
      )}
    </BottomSheet>
  );
}

/**
 * « Attend l'accord de Mme Aubry » : ouverte depuis la ligne rouge du
 * chantier. Le refus du serveur s'y lit, sous le geste qui l'a provoqué.
 */
export function FeuilleDeLAttente({
  attente,
  enCours,
  refus,
  onContinuer,
  onRenvoyer,
  onFermer,
}: {
  attente: { qui: string; fin: string } | null;
  enCours: boolean;
  refus: string | null;
  onContinuer: () => void;
  onRenvoyer: () => void;
  onFermer: () => void;
}) {
  return (
    <BottomSheet open={attente !== null} onBackdropClick={onFermer}>
      {attente && (
        <div data-atlas="feuille-attente">
          <h2 className="mb-2 text-[26px] leading-[1.15]" style={{ fontFamily: font.display, color: colors.ink }}>
            {`Attend l'accord de ${attente.qui}`}
          </h2>
          <p className="mb-5 text-[15px] leading-[1.5]" style={{ color: colors.inkSoft }}>
            {`${attente.qui} peut se rétracter jusqu'au ${jourLisible(attente.fin)}.`}
          </p>
          <button
            type="button"
            data-atlas="continuer-sans-accord"
            disabled={enCours}
            onClick={onContinuer}
            className={BOUTON_TRAIT}
            style={{ color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }}
          >
            Continuer sans son accord
          </button>
          {refus && (
            <p role="alert" className="mt-3 text-[14px] font-semibold" style={{ color: colors.alert }}>
              {refus}
            </p>
          )}
          <button
            type="button"
            data-atlas="renvoyer-accord"
            disabled={enCours}
            onClick={onRenvoyer}
            className={SORTIE}
            style={{ color: colors.muted }}
          >
            Renvoyer le message
          </button>
        </div>
      )}
    </BottomSheet>
  );
}
