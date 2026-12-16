import { revalidatePath } from "next/cache";

/**
 * **TOUTE ÉCRITURE D'UN CHANTIER LE DÉCLARE CHANGÉ** : son devis, l'aperçu de
 * son devis, son envoi, sa facture. Sa remarque du 16 décembre 2026 : *« quand je clique
 * sur aperçu et que je reviens en arrière, le gras souligné du devis a
 * disparu »*.
 *
 * Au RETOUR, Next.js ressort l'écran tel qu'il a été rendu, tant qu'aucune
 * écriture n'a dit qu'il avait changé (`ARCHITECTURE.md` §391). Le devis et la
 * facture lisent leurs lignes UNE fois de ce rendu : ils revenaient de l'aperçu
 * ou de « Voir le PDF » sans le gras, le prix, la ligne ni le titre de la
 * visite, et le geste suivant réécrivait en base ce qu'ils montraient. Le gras
 * était effacé pour de bon, le titre de la facture aussi (§709, §710).
 *
 * **Le chantier entier, et non l'écran qui écrit.** La facture se remplit sur
 * une page et se relit sur une autre ; le devis se montre à son écran, à son
 * envoi, à sa fiche. Next.js prévient que la déclaration ne videra un jour que
 * les pages qu'elle nomme : nommer l'écran qui écrit laisserait alors ses
 * voisines revenir d'avant. Le motif couvre tous les chantiers, parce que
 * l'émetteur figure sur tous les devis et qu'une ligne ne connaît que son
 * identifiant.
 *
 * **Ce que cela coûte** : la réponse de l'écriture porte l'écran rendu à
 * nouveau (de 0,1 à 0,3 seconde par écriture, mesuré sur un serveur d'essai).
 * L'état de l'écran n'en bouge pas, il est lu une fois sous la même clé ;
 * seule la page gardée pour le retour change.
 *
 * **Après l'écriture, jamais avant** : hors d'un serveur Next.js (les suites
 * base), la déclaration lève, et l'écriture doit déjà être faite pour que la
 * base dise si elle est passée.
 */
export function leChantierAChange(): void {
  revalidatePath("/chantiers/[id]", "layout");
}
