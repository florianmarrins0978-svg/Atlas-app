import { estUnIdentifiant } from "@/lib/identifiant";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

export type ContexteRequete = {
  requestId: string;
  entrepriseId?: string;
  utilisateurId?: string;
};

const stockage = new AsyncLocalStorage<ContexteRequete>();

// Un identifiant entrant n'est repris que s'il a la forme d'un uuid
// (`estUnIdentifiant`) ; sinon il est remplacé, jamais tronqué ni réutilisé en
// partie : rien d'arbitraire n'entre dans les journaux.
export function idRequeteValideOuGenere(entrant: string | null | undefined): string {
  if (entrant && entrant.length <= 100 && estUnIdentifiant(entrant)) return entrant;
  return randomUUID();
}

// Exécute fn() avec un contexte de requête actif. Limite documentée : repose
// sur AsyncLocalStorage (runtime Node — Route Handlers et Server Actions de
// ce projet s'exécutent tous en runtime Node, jamais Edge, à l'exception du
// middleware qui a sa propre configuration allégée et n'a pas besoin de ce
// contexte). Ne requiert aucune modification des signatures de repository :
// la propagation est implicite via l'AsyncLocalStorage, pas explicite.
export function executerAvecContexte<T>(contexte: ContexteRequete, fn: () => Promise<T>): Promise<T> {
  return stockage.run(contexte, fn);
}

export function getContexteRequete(): ContexteRequete | undefined {
  return stockage.getStore();
}

// Permet d'enrichir le contexte en cours (ex. une fois entrepriseId/
// utilisateurId connus après authentification) sans ouvrir un nouveau
// contexte imbriqué.
export function enrichirContexteRequete(partiel: Partial<Omit<ContexteRequete, "requestId">>): void {
  const actuel = stockage.getStore();
  if (actuel) Object.assign(actuel, partiel);
}
