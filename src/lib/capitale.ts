/**
 * La première lettre en capitale : « lundi 10 août » devient « Lundi 10 août ».
 *
 * `toLocaleUpperCase("fr")` et non `toUpperCase()` : le second connaît l'ASCII
 * et rien d'autre. Aucun jour ni aucun mois français ne commence par une
 * lettre accentuée aujourd'hui, mais une chaîne vide ou une lettre hors ASCII
 * ne doit pas rendre autre chose qu'elle-même.
 *
 * Elle vivait dans `chantier-etat.ts`, et une quarantaine d'écrans et de règles
 * la recopiaient en ligne (`charAt(0).toUpperCase()`) jusqu'au 20 décembre
 * 2026, `jour.ts` compris : il ne pouvait pas l'importer de là sans boucle.
 * `scripts/test-une-seule-capitale.ts` refuse qu'elle se recopie.
 */
export function enCapitale(texte: string): string {
  return texte ? texte[0].toLocaleUpperCase("fr") + texte.slice(1) : texte;
}

/**
 * L'inverse, pour un mot repris au milieu d'une phrase : « Payé par carte »
 * devient « payé par carte » après « Ticket Point P, ». Sept règles le
 * recopiaient en ligne jusqu'au 22 décembre 2026 (trouvé par la revue du lot
 * `quatre-choix`) ; la même garde le refuse.
 */
export function enMinuscule(texte: string): string {
  return texte ? texte[0].toLocaleLowerCase("fr") + texte.slice(1) : texte;
}
