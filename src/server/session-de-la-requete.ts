import { cache } from "react";
import { auth } from "../auth";

/**
 * La session de la requête, déchiffrée UNE fois par rendu — 7 décembre 2026.
 *
 * `auth()` déchiffre le cookie à chaque appel (une dérivation de clé, puis le
 * déchiffrement du jeton) : la garde de l'adresse, celle des conditions,
 * `getCurrentCtx` et la charte du gabarit l'appelaient chacune, soit quatre
 * fois par changement d'écran pour la même réponse.
 *
 * `cache()` de React ne vit que le temps d'un rendu : l'écran suivant relit le
 * cookie, et une action serveur, qui n'a pas de mémoire, l'appelle à chaque
 * fois comme avant. Rien n'est gardé d'une requête à l'autre.
 */
export const sessionDeLaRequete = cache(async function sessionDeLaRequete() {
  return auth();
});
