// Ce que la page doit faire quand il revient sur Cause après l'avoir quittée.
//
// ─────────────────────────────────────────────────────────────────────────────
// **Sa phrase du 7 décembre 2026** : *« quand je quitte l'appli et que je
// reviens genre 5-6 minutes après, ma page sur laquelle j'étais est restée
// ouverte, mais elle devient bloquée, inerte, je peux plus rien faire, comme si
// elle avait freeze »*. Sur iPhone, Cause en icône sur l'écran d'accueil, sur
// n'importe quel écran. Une appli d'écran d'accueil n'a pas de bouton pour
// recharger : il la ferme et la rouvre.
//
// **Ce qui est prouvé** (mini appli Next 16.4.6 à part, `TODO.md`) : une seule
// requête de Next restée sans réponse empêche tout lien de changer l'écran tant
// qu'elle n'est pas finie. Le lien part bien chercher sa page ; React, qui rend
// toutes les transitions ensemble, ne la pose pas. Et Next ne borne jamais
// l'attente de ses requêtes.
//
// **Ce qui est rapporté, pas prouvé ici** : sur iPhone, une requête lancée à
// l'instant où la page redevient visible échoue au bout de 20 à 40 secondes, ou
// ne répond jamais, et l'annuler ne la débloque pas. Aucun poste de l'agent ne
// reproduit un iPhone.
//
// **D'où la règle, et elle ne dépend pas de la cause** : après une longue
// absence, un lien qui n'a pas changé l'écran au bout de quelques secondes est
// rouvert par le navigateur lui-même, en chargeant la page entière. Ce
// chargement ne passe ni par la file de Next ni par les transitions de React :
// rien de ce qui est resté coincé ne peut le retenir.
//
// **On regarde le GESTE, pas la requête.** Le lien qui ne mène nulle part est ce
// qu'il voit ; ce qui le retient (la relecture de l'accueil, un préchargement,
// la page demandée elle-même) change d'un écran à l'autre. Surveiller une
// requête précise laisserait passer les autres.

/** Une absence plus courte ne coupe pas la connexion : il le dit, cinq minutes. */
export const ABSENCE_LONGUE_MS = 60_000;

/**
 * Combien de temps après son retour un lien est surveillé. Il regarde l'écran
 * avant de toucher : la fenêtre doit couvrir ce temps-là, pas seulement
 * l'instant du retour.
 */
export const FENETRE_APRES_RETOUR_MS = 2 * 60_000;

/**
 * Au delà, un lien qui n'a pas changé l'écran est rouvert par le navigateur.
 * Une page de Cause se pose en moins de deux secondes ; huit laissent passer un
 * réseau de chantier lent, et restent bien en deçà du moment où il ferme l'appli.
 */
export const DELAI_SANS_CHANGEMENT_MS = 8_000;

/** Ce que la page retient de sa dernière absence. */
export type Retour = { revenuA: number; absenceMs: number };

/** Le lien touché, ce qu'il demande, et d'où il partait. */
export type LienEnCours = { cible: string; depuis: string; toucheA: number };

/**
 * Faut-il surveiller un lien touché à cet instant ? Seulement dans la fenêtre
 * qui suit une longue absence : ailleurs, une page lente reste une page lente,
 * et la recharger en entier coûterait plus qu'elle ne rend.
 */
export function aSurveiller(retour: Retour | null, toucheA: number): boolean {
  if (!retour || retour.absenceMs < ABSENCE_LONGUE_MS) return false;
  const depuisRetour = toucheA - retour.revenuA;
  return depuisRetour >= 0 && depuisRetour <= FENETRE_APRES_RETOUR_MS;
}

/**
 * L'adresse à ouvrir en entier, ou `null` si le lien a abouti.
 *
 * **Aboutir, c'est avoir QUITTÉ la page de départ**, pas être arrivé à la
 * cible : une page qui renvoie ailleurs (la connexion, un écran qui a changé
 * d'adresse) a bien répondu, et la rouvrir referait un chargement pour rien.
 * Un lien vers la page où il est déjà ne change rien à l'adresse : il n'y a
 * rien à rattraper.
 */
export function adresseARouvrir(lien: LienEnCours, adresseActuelle: string): string | null {
  const cible = sansAncre(lien.cible);
  const depuis = sansAncre(lien.depuis);
  if (cible === depuis) return null;
  if (sansAncre(adresseActuelle) !== depuis) return null;
  return lien.cible;
}

function sansAncre(adresse: string): string {
  const i = adresse.indexOf("#");
  return i === -1 ? adresse : adresse.slice(0, i);
}
