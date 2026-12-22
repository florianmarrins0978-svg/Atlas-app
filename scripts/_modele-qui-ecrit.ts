/**
 * Un modèle qui écrit, et que SON PLAFOND coupe : ce que font les vrais, chacun
 * avec son mot pour le dire. Mesuré le 22 décembre 2026 sur la vraie lecture
 * d'un ticket de gazole de vingt lignes : 1 901 caractères pour 561 jetons.
 */
export const CARACTERES_PAR_JETON = 1901 / 561;

/** `texte` tel qu'un fournisseur le rend, coupé au plafond que la requête `recu` porte. */
export function reponseCoupeeAuPlafond(texte: string, recu: string) {
  const place = Math.floor((JSON.parse(recu) as { max_tokens: number }).max_tokens * CARACTERES_PAR_JETON);
  const coupe = texte.length > place;
  const rendu = texte.slice(0, place);
  return {
    content: [{ type: "text", text: rendu }],
    stop_reason: coupe ? "max_tokens" : "end_turn",
    choices: [{ message: { content: rendu }, finish_reason: coupe ? "length" : "stop" }],
  };
}
