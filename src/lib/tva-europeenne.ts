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
 * fichier lit. Seul `isValid` vrai ou faux tranche ; toute autre forme (un
 * service national indisponible, une réponse qu'on ne comprend pas) rend
 * `illisible`, et la case reste « FR » : un doute ne pose aucun numéro.
 */
export type ReponseDeVies = "valide" | "invalide" | "illisible";

export function lireLaReponseDeVies(reponse: unknown): ReponseDeVies {
  if (typeof reponse !== "object" || reponse === null) return "illisible";
  const { isValid, userError } = reponse as { isValid?: unknown; userError?: unknown };
  if (isValid === true) return "valide";
  // Un service national en panne répond aussi « pas valide », avec sa raison
  // (`userError`) : seul « INVALID » dit que le numéro n'existe pas.
  if (isValid === false && (userError === undefined || userError === "INVALID")) return "invalide";
  return "illisible";
}
