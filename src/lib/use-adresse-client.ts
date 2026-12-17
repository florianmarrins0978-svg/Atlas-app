"use client";

import { adressePourLeClient } from "./adresse-du-client";
import { useSurLeClient } from "./use-sur-le-client";

/**
 * L'adresse à mettre dans un lien, corrigée dès que le navigateur a la main.
 *
 * **Le problème que ce crochet résout.** Il faut deux choses à la fois, et
 * elles se contredisent :
 *
 *   1. **le premier rendu doit être IDENTIQUE à celui du serveur**
 *      (`use-sur-le-client.ts`) ;
 *   2. **ensuite, c'est l'adresse du navigateur qui fait foi** : derrière le
 *      tunnel de son espace de travail, le serveur ne voit que `localhost`
 *      (`ARCHITECTURE.md` §175).
 *
 * L'adresse d'une page ne change pas sous les pieds de celui qui la lit : elle
 * est fixée au chargement.
 */
export function useAdressePourLeClient(depuisLeServeur: string): string {
  return useSurLeClient() ? adressePourLeClient(depuisLeServeur) : depuisLeServeur;
}

/** Le même geste sur un lien tout fait : seule son origine est remplacée. */
export function useLienPourLeClient(lien: string): string {
  const surLeClient = useSurLeClient();
  if (!surLeClient) return lien;
  try {
    const u = new URL(lien);
    return adressePourLeClient(u.origin) + u.pathname + u.search + u.hash;
  } catch {
    return lien;
  }
}
