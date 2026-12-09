import { font } from "@/lib/design-tokens";
import { variableEcole, variableTexteEcole } from "@/lib/jours-d-ecole";

/**
 * « Léa à l'école », à côté de la date d'un jour.
 *
 * Sa planche de l'apprentie du 9 décembre 2026 (`appli/soignee/apprentie-ecole.html`) :
 * la pastille du férié (`PastilleFerie.tsx`), une par apprenti, chacune à SA
 * couleur, celle de sa case au mois et de sa ligne dans « Couleurs ». Écrite
 * une fois : la liste de la semaine et la fiche du jour la posent toutes les
 * deux.
 */
export default function PastilleEcole({ rang, nom }: { rang: number; nom: string }) {
  return (
    <span
      data-atlas="pastille-ecole"
      data-rang={rang}
      className="inline-flex min-h-[28px] items-center whitespace-nowrap rounded-full px-[11px] text-[13.5px] font-semibold leading-none"
      style={{ background: `var(${variableEcole(rang)})`, color: `var(${variableTexteEcole(rang)})`, fontFamily: font.body }}
    >
      {nom} à l&apos;école
    </span>
  );
}
