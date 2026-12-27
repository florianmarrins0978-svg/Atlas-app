import { AUTRE_METIER, FAMILLES, METIERS_DU_JARDIN, type FamilleDeMetiers } from "@/lib/metiers";
import { normaliserPourRecherche } from "@/lib/recherche-client";

// À part de `metiers.ts` : la planche (`appli/scripts/metier-de-l-entreprise/composer-bandeau.mjs`)
// lit la liste avec Node seul, qui ne suit pas les imports `@/` de l'appli.

/** Une part du bandeau : les noms trouvés, sous le titre de leur famille quand ils en ont une. */
export type MetiersTrouves = { famille?: FamilleDeMetiers["famille"]; metiers: readonly string[] };

/**
 * LA RECHERCHE DANS LA LISTE : sa réponse du 27 décembre 2026, *« oui, tu peux
 * mettre une barre de recherche »*. 235 noms font plusieurs écrans à faire
 * défiler sur un téléphone.
 *
 * Un nom répond quand il contient ce qu'il a tapé, n'importe où, accents et
 * majuscules ignorés : la règle de toutes les recherches de l'appli
 * (`normaliserPourRecherche`). Une famille sans aucun nom trouvé perd son
 * titre. **« Autre métier » reste toujours en dernier** : c'est la réponse de
 * tout métier que la liste ne nomme pas, donc celle qu'il cherche justement
 * quand rien d'autre ne répond.
 */
export function metiersTrouves(saisie: string): readonly MetiersTrouves[] {
  const cherche = normaliserPourRecherche(saisie);
  const garde = (noms: readonly string[]) => noms.filter((nom) => normaliserPourRecherche(nom).includes(cherche));
  const parts: MetiersTrouves[] = [
    { metiers: garde(METIERS_DU_JARDIN) },
    ...FAMILLES.map((f) => ({ famille: f.famille, metiers: garde(f.metiers.map(([nom]) => nom)) })),
  ];
  return [...parts.filter((p) => p.metiers.length > 0), { metiers: [AUTRE_METIER] }];
}
