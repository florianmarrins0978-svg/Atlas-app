import { charte, CHARTE_PAR_DEFAUT, type Charte } from "@/lib/chartes";
import { estCheminPublic, estPageDuClient } from "@/lib/chemins-publics";

/**
 * La couleur que la page déclare pour le haut de l'écran (`theme-color`).
 *
 * **L'iPhone en fait un voile sous l'heure** — vu le 5 décembre 2026 sur sa
 * capture, appli installée : la page déclarait le crème d'origine partout, et la
 * porte, noire, portait un bandeau clair. Chaque écran déclare donc le fond
 * qu'il peint : la nuit pour la porte (les écrans publics qui ne sont pas ceux
 * du client), la charte choisie ailleurs, et le crème d'origine sans charte.
 */
export function couleurDuHaut(chemin: string | null, choisie: Charte | null): string {
  if (chemin && estCheminPublic(chemin) && !estPageDuClient(chemin)) return charte("nuit").jetons.cream;
  return (choisie ?? charte(CHARTE_PAR_DEFAUT)).jetons.cream;
}
