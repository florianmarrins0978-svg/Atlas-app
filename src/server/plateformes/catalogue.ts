import { getEnv } from "../env";
import type { AdressesPlateforme } from "./api-commune";

/**
 * LES PLATEFORMES AGRÉÉES QU'ATLAS SAIT JOINDRE.
 *
 * **Une plateforme n'est offerte que si son adresse est connue** : l'API
 * commune (XP Z12-013) a une adresse par plateforme, et la deviner enverrait
 * les identifiants de l'artisan ailleurs. Sans adresse, la rubrique
 * « Facture électronique » ne s'affiche pas, comme Ma banque sans banque
 * reliable (`rubriques-reglages.ts`).
 *
 * **Trois adresses, ou rien** : le flux (déposer), le jeton (s'identifier) et
 * l'annuaire, d'où se lit l'adresse électronique du client (BT-49, sa décision
 * A du 26 décembre 2026). Sans l'annuaire, la facture n'aurait pas où arriver.
 *
 * Pennylane d'abord, sa décision du 26 septembre ; une suivante s'ajoute ici,
 * avec sa clé dans la contrainte de la migration 0169. Super PDP, retenue le
 * 23 novembre 2026, viendra avec sa liaison par bouton OAuth, planche d'abord
 * (`ARCHITECTURE.md` §610) : pas par ces deux cases.
 */
export const PLATEFORMES = {
  pennylane: { nom: "Pennylane" },
} as const;

export type ClePlateforme = keyof typeof PLATEFORMES;

export function adressesDe(cle: ClePlateforme): AdressesPlateforme | null {
  const env = getEnv();
  if (cle === "pennylane") {
    return env.pennylaneFluxUrl && env.pennylaneAnnuaireUrl
      ? { flux: env.pennylaneFluxUrl, jeton: env.pennylaneJetonUrl ?? null, annuaire: env.pennylaneAnnuaireUrl }
      : null;
  }
  return null;
}

/** Celles qu'un artisan peut relier aujourd'hui, dans l'ordre du catalogue. */
export function plateformesOffertes(): ClePlateforme[] {
  return (Object.keys(PLATEFORMES) as ClePlateforme[]).filter((c) => adressesDe(c) !== null);
}

export function estUnePlateforme(cle: string): cle is ClePlateforme {
  return Object.prototype.hasOwnProperty.call(PLATEFORMES, cle);
}
