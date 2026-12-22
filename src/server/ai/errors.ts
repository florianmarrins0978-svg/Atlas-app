export type TypeErreurIA =
  | "fournisseur_indisponible"
  | "timeout"
  | "reponse_invalide"
  // La lecture d'une image arrêtée par son plafond (`lectureDImage`,
  // `appel-fournisseur.ts`). Distinct de `reponse_invalide`, que l'écran
  // traduit par « reprenez la photo » : ici la photo est bonne.
  | "reponse_coupee"
  | "schema_invalide"
  | "quota_depasse"
  | "cle_api_absente"
  // Distinct de `cle_api_absente`, et la distinction vaut son existence : une
  // clé refusée se corrige en la remplaçant, une clé absente en la posant.
  // Confondre les deux, c'est envoyer chercher au mauvais endroit — un
  // « fournisseur indisponible » sur un HTTP 401 a fait croire à une panne du
  // prestataire alors que la clé était simplement mauvaise.
  | "cle_api_refusee"
  // Le plafond du mois est atteint (`compteur.ts`) : rien n'est parti chez le
  // fournisseur. Ni une panne, ni une clé : l'IA reprend le 1er du mois suivant.
  | "credits_epuises"
  // Le compte de Cause chez le fournisseur est vide (`appel-fournisseur.ts`).
  // Distinct de `quota_depasse`, qui passe en une minute, et de
  // `credits_epuises`, le plafond de l'artisan : celui-ci ne revient qu'une
  // fois le compte rechargé.
  | "credit_fournisseur_epuise";

export type ErreurIA = { type: TypeErreurIA; message: string };

/**
 * CE QUI NE SE PAIE PAS : le fournisseur n'a rien reçu, ou l'a refusé sans le
 * traiter (16 décembre 2026). Le compteur (`compteur.ts`) ne compte pas ces
 * issues à l'artisan ; toutes les autres, si, parce que la réponse a pu être
 * produite.
 *
 * **Ce sens est un contrat, tenu par celui qui nomme l'issue**
 * (`appel-fournisseur.ts`) : `fournisseur_indisponible` n'y veut dire que
 * « rien n'est arrivé chez lui » (connexion jamais établie, refus HTTP, ou
 * fournisseur non implémenté). Une liaison coupée en route, où l'on ne sait
 * pas, se nomme `reponse_invalide` : dans le doute, on compte.
 */
const RIEN_N_EST_FACTURE: ReadonlySet<TypeErreurIA> = new Set([
  "cle_api_absente",
  "cle_api_refusee",
  "quota_depasse",
  "credit_fournisseur_epuise",
  "fournisseur_indisponible",
]);

export function rienNEstFacture(erreur: ErreurIA): boolean {
  return RIEN_N_EST_FACTURE.has(erreur.type);
}

export function erreurIA(type: TypeErreurIA, message: string): ErreurIA {
  return { type, message };
}

/**
 * Les refus dont la phrase s'adresse telle quelle à celui qui a demandé : ils
 * disent quoi faire (attendre le 1er du mois, recharger le compte), et une
 * phrase générique « réessayez » l'enverrait réessayer pour rien.
 */
export function seDitTelQuel(erreur: ErreurIA): boolean {
  return erreur.type === "credits_epuises" || erreur.type === "credit_fournisseur_epuise";
}
