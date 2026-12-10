import { colors } from "@/lib/design-tokens";

/**
 * **LA DEMANDE EXPRESSE, écrite une seule fois** (article L221-25 du code de la
 * consommation). Elle sert à deux moments : quand le client choisit lui-même
 * une date proche en acceptant le devis, et quand son artisan pose le chantier
 * dans son délai et lui demande son accord (sa planche du 8 décembre 2026).
 *
 * Une seule phrase pour les deux : c'est elle qui l'autorise à commencer, et
 * deux copies finiraient par ne plus dire la même chose.
 *
 * Jamais pré-cochée : c'est cette demande, et elle seule, qui autorise
 * l'artisan à intervenir avant la fin du délai légal.
 */
export default function CaseDemarrageAnticipe() {
  return (
    <label
      className="mt-1.5 flex cursor-pointer items-start gap-2.5 rounded-[10px] px-2.5 py-2 text-[13px] leading-[1.32]"
      style={{ backgroundColor: colors.carteAmbreFond, color: colors.ink }}
    >
      <input
        type="checkbox"
        name="demarrageAnticipe"
        value="oui"
        className="mt-px h-5 w-5 shrink-0"
        style={{ accentColor: colors.carteAmbreTexte }}
      />
      <span>
        Cette date se situe dans mon délai de rétractation de 14 jours.
        <strong className="font-semibold"> Je demande expressément que les travaux commencent avant sa fin.</strong>
      </span>
    </label>
  );
}
