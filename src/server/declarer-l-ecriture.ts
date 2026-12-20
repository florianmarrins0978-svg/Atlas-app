import { refresh } from "next/cache";

/**
 * **TOUTE ACTION QUI ÉCRIT LE DÉCLARE, ET PAR ICI SEULEMENT.** Sa remarque du
 * 16 décembre 2026 : *« quand je clique sur aperçu et que je reviens en
 * arrière, le gras souligné du devis a disparu »*. Puis le même soir, ailleurs :
 * un mot ajouté au catalogue qui n'est plus sur sa carte au retour, et un
 * message de devis remis à l'ancien en base par l'enregistrement de celui de la
 * facture (`scripts/test-retour-apres-ecriture-e2e.ts`).
 *
 * **La racine.** Au RETOUR, Next.js ressort l'écran tel qu'il a été rendu, tant
 * qu'aucune écriture n'a dit qu'il avait changé (`ARCHITECTURE.md` §391). Un
 * écran qui lit ses valeurs UNE fois de ce rendu revient donc d'avant, et le
 * geste suivant réécrit en base ce qu'il montre : la donnée est perdue pour de
 * bon (§712, §713). Deux cents actions ne le disaient pas ; celles qui le
 * disaient le disaient de trois façons (des chemins nommés un à un, le motif
 * des chantiers, un `router.refresh()` dans l'écran), et chacune pouvait
 * s'oublier sans que rien ne rougisse.
 *
 * **`refresh()`, et pas `revalidatePath`.** Aucune page de l'application ne se
 * construit d'avance et aucune donnée n'est gardée côté serveur : il n'y a rien
 * à invalider là-bas, seulement l'écran du navigateur à prévenir. C'est
 * exactement ce que fait `refresh()` : la réponse de l'écriture porte l'écran
 * rendu à nouveau, et l'historique gardé pour le retour est vidé. Nommer des
 * chemins n'ajoutait rien (Next.js 16 vide tout l'historique quel que soit le
 * chemin) et vidait en plus les préchargements de toute l'application, coût
 * que la charte écartait déjà (`reglages/apparence/actions.ts`).
 *
 * **Après l'écriture, jamais avant** : une déclaration faite avant une écriture
 * refusée ferait relire l'écran pour rien, et une écriture qui lève ne doit pas
 * avoir prévenu l'écran d'un changement qui n'a pas eu lieu.
 *
 * **Hors d'un serveur Next.js, rien à prévenir.** Les suites base et les
 * scripts appellent les actions comme des fonctions : aucun écran n'y attend
 * de rendu, et `refresh()` y lève faute de requête. `NEXT_RUNTIME` est posé par
 * Next.js lui-même au démarrage de tout serveur (`next start`, `next dev`), et
 * c'est la variable que `instrumentation.ts` lit déjà pour la même question.
 * Dans un serveur, en revanche, un appel hors d'une action (un écran qui
 * l'appellerait pendant son rendu) lève, et c'est voulu : il dirait un défaut.
 *
 * **Ce que cela coûte** : de 0,1 à 0,3 seconde par écriture (l'écran rendu à
 * nouveau, mesuré sur un serveur d'essai). L'état d'un écran n'en bouge pas :
 * ce qu'il a lu une fois sous la même clé, il le garde.
 */
export function declarerLEcriture(): void {
  if (!process.env.NEXT_RUNTIME) return;
  refresh();
}
