"use client";

import { FINS_DE_MOIS, finDExerciceEnMots } from "@/lib/exercice";
import LigneReglage from "@/components/atlas/reglages/LigneReglage";
import BandeauDeroulant from "@/components/atlas/reglages/BandeauDeroulant";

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
 * Le bandeau de la forme juridique (`BandeauDeroulant`) : la même ligne, la
 * même liste qui s'ouvre dessous, un appui pour choisir.
 */
export default function ChampFinDExercice({ valeur, onChoix }: { valeur: number; onChoix: (mois: number) => void }) {
  return (
    <LigneReglage libelle="Fin de votre année comptable" sous="Presque toujours le 31 décembre. Si votre comptable arrête vos comptes à une autre date, mettez la sienne.">
      <BandeauDeroulant
        valeur={finDExerciceEnMots(valeur)}
        groupes={[
          {
            choix: FINS_DE_MOIS.map((mot, rang) => ({
              valeur: String(rang + 1),
              titre: mot,
              note: rang + 1 === 12 ? "L'année civile" : "",
              repere: `fin-d-exercice-${rang + 1}`,
            })),
          },
        ]}
        pris={String(valeur)}
        onChoix={(choisi) => {
          if (Number(choisi) !== valeur) onChoix(Number(choisi));
        }}
        repere="fin-d-exercice"
      />
    </LigneReglage>
  );
}
