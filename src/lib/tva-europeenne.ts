/**
 * CE QUE LE REGISTRE EUROPÉEN DE LA TVA (VIES) DIT D'UN NUMÉRO — pour la fiche
 * du registre sous le SIRET d'un client, sa planche du 28 décembre 2026, « la
 * A » (`appli/soignee/siret-remplit-la-fiche-client.html`).
 *
 * **Pourquoi lui, et pas le seul calcul.** Le n° TVA se calcule à partir du
 * SIREN (`numeroTvaFrancais`), mais une entreprise en franchise n'en a pas : le
 * numéro calculé serait faux sur la facture (`AvisNumeroTva`). Le registre des
 * entreprises ne dit pas qui est inscrit à la TVA ; VIES, si.
 *
 * **Fonction pure, comme `lireLeRegistre`** : le serveur va chercher, ce
 * fichier lit. Seul `isValid` vrai ou faux tranche ; un service national
 * occupé rend `occupe`, toute autre forme `illisible`, et la case reste
 * « FR » : un doute ne pose aucun numéro.
 */
export type ReponseDeVies = "valide" | "invalide" | "occupe" | "illisible";

/**
 * **« Occupé » se redemande** (`demanderAVies`) : le 30 décembre 2026, 13
 * demandes sur 24 au service français ont reçu `MS_MAX_CONCURRENT_REQ`, que
 * VIES documente comme « à soumettre de nouveau plus tard » ; redemandé tout
 * de suite, il a confirmé dix numéros sur dix (`docs/lot-siret-remplit-tout.md`,
 * « Les inventaires », avec les commandes).
 */
const OCCUPE = new Set(["MS_MAX_CONCURRENT_REQ", "GLOBAL_MAX_CONCURRENT_REQ", "MS_UNAVAILABLE", "SERVICE_UNAVAILABLE", "TIMEOUT"]);

export function lireLaReponseDeVies(reponse: unknown): ReponseDeVies {
  if (typeof reponse !== "object" || reponse === null) return "illisible";
  const { isValid, userError } = reponse as { isValid?: unknown; userError?: unknown };
  if (isValid === true) return "valide";
  // Un service national en panne répond aussi « pas valide », avec sa raison
  // (`userError`) : seul « INVALID » dit que le numéro n'existe pas.
  if (isValid === false && (userError === undefined || userError === "INVALID")) return "invalide";
  if (isValid === false && typeof userError === "string" && OCCUPE.has(userError)) return "occupe";
  return "illisible";
}
