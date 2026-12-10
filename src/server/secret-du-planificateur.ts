import { NextResponse } from "next/server";
import { getEnv } from "./env";
import { logger } from "./logger";

/**
 * LA PORTE DES TÂCHES PLANIFIÉES (`/api/cron/*`) : un secret, `CRON_SECRET`,
 * dans l'en-tête `x-cron-secret`.
 *
 * **Une seule porte pour toutes les tâches**, depuis que la tournée des
 * notifications (9 décembre 2026) a rejoint la purge : deux copies de la
 * comparaison finiraient par diverger, et la plus faible ouvrirait les deux.
 *
 * @returns la réponse de refus, ou `null` si l'appel est bien celui du planificateur.
 */
export function refusDuPlanificateur(request: Request, tache: string): NextResponse | null {
  const env = getEnv();
  if (!env.cronSecret) {
    logger.error(`Tentative d'appel de la ${tache} sans CRON_SECRET configuré`);
    return NextResponse.json({ erreur: "Non configuré." }, { status: 503 });
  }
  if (!secretValide(request.headers.get("x-cron-secret"), env.cronSecret)) {
    logger.warn(`Tentative d'appel de la ${tache} avec un secret invalide ou absent`);
    return NextResponse.json({ erreur: "Non autorisé." }, { status: 401 });
  }
  return null;
}

// Comparaison en longueur constante, pour qu'aucune mesure de temps ne dise
// combien de caractères étaient justes.
function secretValide(requeteSecret: string | null, attendu: string): boolean {
  if (!requeteSecret || requeteSecret.length !== attendu.length) return false;
  let diff = 0;
  for (let i = 0; i < attendu.length; i++) {
    diff |= requeteSecret.charCodeAt(i) ^ attendu.charCodeAt(i);
  }
  return diff === 0;
}
