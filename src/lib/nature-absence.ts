// La nature d'une absence : ce qu'elle dit au comptable, et si le jour compte
// travaillé.
//
// Sa planche du 5 novembre 2026, validée (`appli/soignee/motif-absence.html`) :
// six motifs d'un appui, au planning et dans Réglages, Équipe.
//
// **Déplacement et Formation comptent TRAVAILLÉS.** Le salarié n'est pas libre
// pour un chantier (l'absence le retire des dates proposées, comme toujours),
// mais sa journée est payée. C'est le piège trouvé en dessinant : une absence
// d'Atlas est née le 14 août 2026 pour « une équipe qui doit partir en
// déplacement pour cinq jours » ; la compter absente aurait retiré ces jours
// de sa paie.
//
// **École compte TRAVAILLÉE aussi** (migration 0224, sa planche de l'apprentie
// du 9 décembre 2026) : le temps au CFA est du temps de travail (article
// L6222-24 du Code du travail). Elle ne se choisit pas parmi les motifs : elle
// naît dans la fiche de l'apprenti, d'où `NATURES_AU_CHOIX`.
//
// **Une absence SANS nature compte absente**, et l'écran des jours travaillés
// demande pourquoi : un jour retiré à tort se voit et se corrige ; un jour
// compté travaillé à tort partirait payé sans que personne le remarque.

export const NATURES_ABSENCE = ["conge", "maladie", "sans_solde", "deplacement", "formation", "autre", "ecole"] as const;

export type NatureAbsence = (typeof NATURES_ABSENCE)[number];

/** Les six motifs qu'on touche sur l'absence ; « École » se dit dans la fiche de l'apprenti. */
export const NATURES_AU_CHOIX: readonly NatureAbsence[] = NATURES_ABSENCE.filter((n) => n !== "ecole");

/** Les mots de l'écran, et du PDF du comptable. */
export const LIBELLE_NATURE: Record<NatureAbsence, string> = {
  conge: "Congé",
  maladie: "Maladie",
  sans_solde: "Sans solde",
  deplacement: "Déplacement",
  formation: "Formation",
  autre: "Autre",
  ecole: "École",
};

/** Une valeur venue de l'écran ou de la base, relue : inconnue, elle ne vaut rien. */
export function natureLue(valeur: unknown): NatureAbsence | null {
  return typeof valeur === "string" && (NATURES_ABSENCE as readonly string[]).includes(valeur)
    ? (valeur as NatureAbsence)
    : null;
}

/** Le jour d'une absence de cette nature compte-t-il travaillé ? */
export function compteTravaille(nature: NatureAbsence | null): boolean {
  return nature === "deplacement" || nature === "formation" || nature === "ecole";
}

/** « Compté travaillé. » ou « Compté absent. » sous les motifs, rien sans motif. */
export function phraseDuCompte(nature: NatureAbsence | null): string | null {
  if (nature === null) return null;
  return compteTravaille(nature) ? "Compté travaillé." : "Compté absent.";
}
