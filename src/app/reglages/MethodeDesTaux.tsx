"use client";

import { colors } from "@/lib/design-tokens";
import ChoixEnPhrases, { useChoixEnregistre } from "@/components/atlas/reglages/ChoixEnPhrases";
import { reglerMethodeDesTauxAction } from "./actions";
import type { MethodeDesTaux as Methode } from "@/lib/methode-des-taux";

const OPTIONS: { valeur: Methode; titre: string; quoi: string; dataAtlas: string }[] = [
  { valeur: "proportion", titre: "Chaque taux, à proportion", quoi: "Un peu de chaque taux de la facture.", dataAtlas: "methode-proportion" },
  { valeur: "taux_haut", titre: "D’abord le taux le plus haut", quoi: "La part à 20 % d’abord, puis la suivante.", dataAtlas: "methode-taux_haut" },
];

/**
 * COMMENT UN ACOMPTE OU UN RÈGLEMENT SE PARTAGE ENTRE LES TAUX — le réglage,
 * dans « Mon entreprise », sous celui du moment où la TVA est due.
 *
 * **Sa décision du 27 décembre 2026**, sur la planche
 * `appli/soignee/tva-acomptes-a-part.html` (état « Le réglage ») : *« Oui code
 * la D avec le réglage »*. La règle vit dans `src/lib/methode-des-taux.ts` ;
 * l'écran ne décide de rien, il enregistre.
 *
 * **Un réglage, pas un choix fait sur son cas** (`CLAUDE.md` § 3) : la
 * proportion reste le défaut, celle des autres logiciels ; la sienne se coche.
 * La dernière ligne dit ce qui ne bouge pas, et qui valide : un choix qui
 * touche la TVA se montre au comptable avant d'être coché. Ce sont les mots
 * de la planche qu'il a validée, pas une autre phrase.
 */
export default function MethodeDesTaux({ actuelle }: { actuelle: Methode }) {
  const { valeur, enCours, choisir } = useChoixEnregistre(actuelle, reglerMethodeDesTauxAction);
  return (
    <div className="mt-[18px]" data-atlas="methode-des-taux">
      <ChoixEnPhrases libelle="Un acompte ou un règlement paie" options={OPTIONS} valeur={valeur} enCours={enCours} onChoix={choisir} />
      <p className="mx-0.5 mt-2.5 text-[13.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
        Les règlements déjà reçus gardent leur TVA. Votre comptable valide ce choix.
      </p>
    </div>
  );
}
