import { jourNumerique } from "./jour";

/**
 * LE DEVIS SIGNÉ PAR LE CLIENT SUR SON LIEN, en mots — sa planche du
 * 17 novembre 2026 (`ARCHITECTURE.md` §584).
 *
 * Le PDF signé et l'écran du devis disent la même chose. Écrites deux fois,
 * ces phrases avaient déjà divergé : l'écran réclamait encore la mention
 * manuscrite d'un devis signé en ligne (sa capture du 7 décembre 2026).
 */

/** Sous le cadre : qui a signé, et le jour. Sans l'heure, sa demande du 18 novembre 2026. */
export function phraseDeLaSignatureEnLigne(nom: string, jour: string): string {
  return `Signé en ligne par ${nom}, le ${jourNumerique(jour)}.`;
}

/** La fin de la mention du pied : signé en ligne, elle ne réclame plus la signature manuscrite. */
export function mentionDAccord(jourSigne: string | null): string {
  return jourSigne
    ? `Accepté et signé en ligne par le client le ${jourNumerique(jourSigne)}.`
    : "Bon pour accord précédé de la mention manuscrite, daté et signé par le client.";
}
