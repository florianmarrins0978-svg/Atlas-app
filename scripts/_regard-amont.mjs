/**
 * CE QUE LA FICHE DE SON ESPACE VOIT DU DISTANT, RANGÉ À PART — 9 décembre 2026.
 *
 * Son espace a servi le code du 4 décembre au soir pendant cinq jours, 332
 * versions derrière `main`. Sa fiche de 07 h 36 disait « Dernière m.à.j. :
 * 07:21, impossible : le dépôt distant n'a pas pu être joint » et, quelques
 * lignes plus bas, comptait ces 332 versions sur un distant qu'elle venait de
 * joindre elle-même.
 *
 * À l'allumage, `demarrer.sh` lance la fiche (détachée), puis la mise à jour,
 * dans la même seconde : deux `git fetch origin main` dans le même dépôt, qui
 * écrivaient tous deux `refs/remotes/origin/main`. Git verrouille une référence
 * le temps de l'écrire ; le second trouve le verrou, ou une valeur qui a bougé
 * sous lui, et refuse (« cannot lock ref »). Quand le perdant était la mise à
 * jour, elle abandonnait jusqu'à l'allumage suivant, qui rejouait la même
 * course.
 *
 * **La fiche regarde, elle n'écrit pas ce que la mise à jour écrit.** Ce
 * qu'elle voit se range sous une référence à elle, et `--refmap=` (vide)
 * l'empêche de mettre `origin/*` à jour au passage, ce que `git fetch origin
 * <branche>` fait de lui-même. Seule la mise à jour écrit `origin/<branche>`.
 *
 * Partagé avec `test-mise-a-jour-espace.ts`, qui rejoue la course avec ce
 * regard-ci et nul autre.
 */

/** La référence où la fiche range la tête du distant qu'elle a vue. */
export const refDuRegard = (branche) => `refs/atlas/regard/${branche}`;

/** Les arguments du `git fetch` de la fiche, pour `branche`. */
export const regarderLAmont = (branche) => [
  "fetch",
  "--quiet",
  "--refmap=",
  "origin",
  `+refs/heads/${branche}:${refDuRegard(branche)}`,
];
