/**
 * L'ADRESSE OÙ L'ON ÉCRIT À CAUSE, celle des conditions générales (article 1)
 * et des mentions légales du site.
 *
 * **Sa décision du 4 décembre 2026** : contact@cause.fr, ouverte chez OVH,
 * sert par défaut pour tout ce qui touche à l'application. Elle remplace
 * l'adresse provisoire du 24 novembre (florian.martins0978@laposte.net).
 * Les pages publiées (conditions générales, mentions légales) la portent
 * aussi ; elles se changent avec elle.
 */
export const COURRIEL_DE_CAUSE = "contact@cause.fr";

/** Un message à Cause, prêt à partir : l'objet et le corps sont dans l'adresse. */
export function ecrireACause(objet: string, corps: string): string {
  return `mailto:${COURRIEL_DE_CAUSE}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(corps)}`;
}
