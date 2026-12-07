"use client";

import { useCallback, useMemo } from "react";
import { absentsParCreneau, type AbsenceEquipe } from "@/lib/absences-equipe";
import { effectifDe, nomDeLaCoche, salariesAffiches, type PatronAuPlanning } from "@/lib/equipes";
import { equipesDuJour } from "@/lib/equipes-par-jour";
import { occupationDemi, type Demi } from "@/lib/planning-jour";
import {
  cleCreneau,
  creneauxPoses,
  type JourIso,
} from "@/lib/disponibilites";
import type { ChantierPlanning } from "@/app/planning/types-du-planning";

/**
 * QUI OCCUPE QUELLE DEMI-JOURNÉE — la règle, écrite une fois.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Pourquoi ce fichier existe.** Depuis le 22 août 2026, deux écrans peignent
 * la même journée : le planning, et l'écran d'envoi quand le patron choisit une
 * date à proposer (sa demande, planche 91). Deux calculs séparés de la charge
 * finiraient par ne pas dire la même chose de la même journée — le planning
 * annonçant libre un jour que l'envoi refuse. Ce défaut-là s'est déjà produit
 * dans ce dépôt, et `CLAUDE.md` §3 l'interdit nommément.
 *
 * **Trois précautions y sont, chacune payée une fois :**
 *
 *   · une carte construite UNE fois plutôt qu'un parcours de la liste à chaque
 *     case : le calendrier interroge quarante-deux jours, la fiche du jour deux
 *     demi-journées, la liste sept jours ;
 *   · les absents comptent comme des personnes prises : les ignorer ferait
 *     proposer au client un jour où personne ne peut venir ;
 *   · les GENS COCHÉS sur la demi-journée comptent, et non le seul nombre
 *     de chantiers : sans cela, un mardi où ses deux gars sont chez le même
 *     client s'annonçait « incomplet » (22 août 2026).
 *
 * **Depuis le 26 août 2026, ce qu'on coche est un SALARIÉ et non une équipe**
 * (planche 97, réponse A). La charge passe donc par `placesPrises`, avec le
 * nombre de gens : complet quand les chantiers atteignent la capacité, ou quand
 * tout le monde est pris s'il y a au moins autant de gens que de chantiers
 * (sa règle du 7 décembre 2026). À effectif égal, le cas de son entreprise, le
 * résultat est identique à celui d'avant.
 * ───────────────────────────────────────────────────────────────────────────
 */
export function useOccupation({
  chantiers,
  nombreEquipes,
  nombreSalaries,
  patronSurLesChantiers,
  patronAuPlanning,
  absences,
  equipesNommees,
}: {
  /** Les chantiers DATÉS à faire compter — au planning, ceux qui restent visibles. */
  chantiers: readonly ChantierPlanning[];
  /** La CAPACITÉ : combien de chantiers tiennent dans une journée. */
  nombreEquipes: number;
  /** Combien de GENS : ce qui décide des noms cochables sur une demi-journée. */
  nombreSalaries: number;
  /** Le patron se coche-t-il aussi (migration 0216) : il compte alors parmi les gens. */
  patronSurLesChantiers: boolean;
  /** Le nom de sa coche : celui qu'il s'est donné, sinon « Vous » ou « Le patron ». */
  patronAuPlanning: PatronAuPlanning;
  absences: readonly AbsenceEquipe[];
  equipesNommees: readonly { rang: number; nom: string | null }[];
}) {
  const parCreneau = useMemo(() => {
    const m = new Map<string, ChantierPlanning[]>();
    for (const c of chantiers) {
      if (!c.datePlanifiee) continue;
      // **Ses créneaux s'il en a, son bloc sinon** — la même règle qu'au
      // serveur, et elle vit dans `creneauxPoses` : le planning et l'écran
      // d'envoi doivent répondre la même chose à « ce jour est-il pris ».
      const creneaux = creneauxPoses({
        jour: c.datePlanifiee,
        moment: c.creneauDebut === "apres_midi" ? "apres_midi" : "matin",
        dureeDemiJournees: c.dureeDemiJournees ?? null,
        creneaux: c.creneaux ?? null,
      });
      for (const x of creneaux) {
        const cle = cleCreneau(x);
        const siens = m.get(cle);
        if (siens) siens.push(c);
        else m.set(cle, [c]);
      }
    }
    return m;
  }, [chantiers]);

  // Combien de salariés manquent, par créneau : la règle des bornes incluses
  // vit dans `src/lib/absences-equipe.ts`, et ce qu'ils retirent dans
  // `placesPrises`.
  const absentesParCreneau = useMemo(
    () => absentsParCreneau(absences),
    [absences]
  );

  const occupationDe = useCallback(
    (jour: JourIso, demi: Demi) => {
      // **Le week-end porte sa charge comme les autres.** Sa règle du 23 août
      // 2026 : il y travaille en extra, et un samedi chargé qui s'affiche vide
      // lui ferait poser un second chantier par-dessus.
      const cle = cleCreneau({ jour, moment: demi });
      return occupationDemi(
        parCreneau.get(cle) ?? [],
        effectifDe({ nombreEquipes, nombreSalaries, patronSurLesChantiers }),
        absentesParCreneau.get(cle) ?? 0,
        // **Ceux de CE jour** — la coche peut ne valoir qu'à partir du 4e jour
        // (migration 0093), et la règle vit dans `equipes-par-jour.ts`.
        (c) => equipesDuJour(c.equipes, jour)[demi].length
      );
    },
    [parCreneau, absentesParCreneau, nombreEquipes, nombreSalaries, patronSurLesChantiers]
  );

  const lignesEquipes = useMemo(
    () => salariesAffiches(equipesNommees, nombreSalaries),
    [equipesNommees, nombreSalaries]
  );

  /**
   * Le nom d'un salarié, ou son rang en repli.
   *
   * `libelleSalarie` décide seule : elle sert aussi au serveur et aux documents,
   * et deux implémentations divergeraient le jour où l'artisan nomme le
   * troisième sans avoir touché le deuxième (`src/lib/equipes.ts`).
   */
  const nomEquipe = useCallback(
    (rang: number) => nomDeLaCoche(rang, lignesEquipes, nombreSalaries, patronAuPlanning),
    [lignesEquipes, nombreSalaries, patronAuPlanning]
  );

  return { occupationDe, nomEquipe, lignesEquipes };
}
