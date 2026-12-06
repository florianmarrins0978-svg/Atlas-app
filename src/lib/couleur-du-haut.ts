import { charte, CHARTE_PAR_DEFAUT, type Charte } from "@/lib/chartes";
import { estCheminPublic, estPageDuClient } from "@/lib/chemins-publics";

/**
 * Le fond de la porte, celui que peint `PorteDeNuit`.
 *
 * **Sous l'heure de l'appli installée, l'iPhone peint le fond de la PAGE**
 * (`html`, `body`), pas l'écran posé dessus : prouvé le 6 décembre 2026 par
 * trois pages d'essai ouvertes depuis leur icône, où seule celle au fond
 * sombre n'avait pas de bandeau. `globals.css` donne donc ce fond à la page
 * quand la porte est montée, et la couleur déclarée plus bas est la même.
 */
export const FOND_DE_LA_PORTE = charte("nuit").jetons.cream;

/**
 * La couleur que la page déclare pour le haut de l'écran (`theme-color`).
 *
 * Posée le 5 décembre 2026 en croyant que l'iPhone en faisait le voile sous
 * l'heure : les essais du 6 décembre ont montré que non (c'est le fond de la
 * page). Elle reste identique au réglage de l'essai sans bandeau : la nuit pour
 * la porte (les écrans publics qui ne sont pas ceux du client), la charte
 * choisie ailleurs, et le crème d'origine sans charte.
 */
export function couleurDuHaut(chemin: string | null, choisie: Charte | null): string {
  if (chemin && estCheminPublic(chemin) && !estPageDuClient(chemin)) return FOND_DE_LA_PORTE;
  return (choisie ?? charte(CHARTE_PAR_DEFAUT)).jetons.cream;
}
