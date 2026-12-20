import { creneauxPoses, dureeConnue, libelleDuree, type Creneau } from "@/lib/disponibilites";
import type { ChantierPlanning } from "./types-du-planning";

/**
 * Les créneaux qu'occupe un chantier posé — **ceux qu'il porte**, sinon son bloc.
 *
 * **Il recalculait le bloc, et c'est la capture qui l'a montré** (10 septembre
 * 2026) : un chantier d'une journée dont on rend le matin garde sa durée et
 * repart de l'après-midi — le bloc de deux demi-journées débordait alors sur le
 * MATIN DU LENDEMAIN, qui se noircissait au calendrier. Le jour d'après passait
 * pour occupé par un chantier qui n'y est pas, et l'écran d'envoi le retirait
 * des dates proposées au client.
 *
 * `creneauxPoses` est la seule réponse à « quelles demi-journées prend-il »
 * (`src/lib/disponibilites.ts`) : le repli sur le bloc y vit déjà, pour les
 * chantiers d'avant la migration 0085 qui n'ont pas de créneaux écrits.
 */
export function creneauxDe(c: ChantierPlanning) {
  if (!c.datePlanifiee) return [];
  return creneauxPoses({
    jour: c.datePlanifiee,
    moment: c.creneauDebut === "apres_midi" ? "apres_midi" : "matin",
    dureeDemiJournees: c.dureeDemiJournees,
    creneaux: c.creneaux as Creneau[] | undefined,
  });
}

export function ditCeQuIlOccupe(c: ChantierPlanning): string {
  const poses = creneauxDe(c).length;
  // **La durée du chantier, jamais ce qui se voit ce jour-là** (sa demande du
  // 22 août 2026, planche 86) : compter les demi-journées visibles ferait
  // annoncer « une journée » à un chantier de trois jours.
  if (poses > 0) return libelleDuree(poses);
  // **Une durée inconnue se dit** (8 décembre 2026) : le tiroir écrivait la
  // journée par défaut, puis toucher le nom ouvrait des cases vides. La liste
  // de la carte dit déjà « Sans durée » (`ditLaDureeDeLaLigne`).
  const connue = dureeConnue(c);
  return connue === null ? "sans durée" : libelleDuree(connue);
}

