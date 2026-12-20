"use client";

import { useSyncExternalStore } from "react";

/**
 * Vrai dès que le navigateur a la main ; faux au rendu du serveur, et au
 * premier rendu du navigateur, celui qui reprend la page du serveur.
 *
 * **Le premier rendu doit être IDENTIQUE à celui du serveur**, sinon React
 * régénère tout l'arbre en annonçant « Hydration failed » : l'erreur que le
 * patron a signalée le 13 août (`ARCHITECTURE.md` §68, §81).
 *
 * **Et ce n'est pas un `useState` corrigé par un `useEffect`** : le lint de
 * Next le refuse, et il a raison, poser un état dans un effet relance un rendu
 * en cascade. `useSyncExternalStore` dit la même chose sans effet : un
 * instantané pour le serveur, un autre pour le navigateur, et React choisit.
 *
 * L'abonnement ne fait rien : une page ne retourne pas au serveur.
 */
export function useSurLeClient(): boolean {
  return useSyncExternalStore(rienAEcouter, () => true, () => false);
}

const rienAEcouter = () => () => {};
