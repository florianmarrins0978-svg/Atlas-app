import type { InterventionPourLeClient } from "@/lib/accord-avant-le-delai";
import { jourLisible } from "@/lib/jour";
import { colors, font } from "@/lib/design-tokens";
import QuestionDeLAccord from "./QuestionDeLAccord";

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * « Votre intervention », sous « Devis accepté » : la date que son artisan a
 * posée, sa question quand elle tombe dans ses 14 jours, et sa réponse une
 * fois donnée (sa planche du 8 décembre 2026). Ce qu'elle montre se décide
 * dans `interventionPourLeClient`, jamais ici.
 */
export default function VotreIntervention({
  jeton,
  intervention,
}: {
  jeton: string;
  intervention: InterventionPourLeClient;
}) {
  return (
    <section
      data-atlas="accord-delai"
      className="mt-6 rounded-md px-3 py-[9px] text-left"
      style={{ backgroundColor: colors.card }}
    >
      <h2 className="text-[18px] leading-tight" style={{ fontFamily: font.display, color: colors.ink }}>
        Votre intervention
      </h2>
      {intervention.etat === "question" && (
        <QuestionDeLAccord jeton={jeton} jour={intervention.jour} jourEnLettres={jourLisible(intervention.jour)} />
      )}
      {intervention.etat === "confirme" && (
        <>
          <p className="mt-0.5 text-[15px]" style={{ color: colors.ink }}>
            {majuscule(jourLisible(intervention.jour))}.
          </p>
          <p className="mt-1 text-[13px] leading-[1.36]" style={{ color: colors.inkSoft }}>
            Vous avez demandé que les travaux commencent avant la fin de votre délai.
          </p>
        </>
      )}
      {intervention.etat === "attendre" && (
        <>
          <p className="mt-0.5 text-[15px]" style={{ color: colors.ink }}>
            Date à convenir.
          </p>
          <p className="mt-1 text-[13px] leading-[1.36]" style={{ color: colors.inkSoft }}>
            Votre artisan vous proposera un jour après le {jourLisible(intervention.fin)}.
          </p>
        </>
      )}
    </section>
  );
}
