import { revalidatePath } from "next/cache";

/**
 * **TOUTE ÉCRITURE DU DEVIS LE DÉCLARE CHANGÉ** — sa remarque du 16 décembre
 * 2026 : *« quand je clique sur aperçu et que je reviens en arrière, le gras
 * souligné du devis a disparu »*.
 *
 * Au RETOUR, Next.js ressort l'écran tel qu'il a été rendu, tant qu'aucune
 * écriture n'a dit qu'il avait changé (`ARCHITECTURE.md` §391). L'écran du
 * devis lit ses lignes UNE fois de ce rendu : il revenait de l'aperçu sans le
 * gras, le prix ni la ligne de la visite, et le geste suivant réécrivait en
 * base ce qu'il montrait. Le gras était effacé pour de bon (§709).
 *
 * **Le motif, et non l'adresse d'un chantier** : l'émetteur figure sur tous
 * les devis, et une ligne ne connaît que son identifiant. Le navigateur, lui,
 * vide son cache du retour à la moindre déclaration, quel que soit l'écran.
 *
 * **Ce que cela coûte** : la réponse de l'écriture porte l'écran du devis
 * rendu à nouveau. L'état de l'écran n'en bouge pas (il est lu une fois, sous
 * la même clé), seule la page gardée pour le retour change.
 */
export function leDevisAChange(): void {
  revalidatePath("/chantiers/[id]/devis-complet", "page");
}
