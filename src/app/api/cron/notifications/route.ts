import { NextResponse } from "next/server";
import { tourneeDesNotifications } from "@/server/repositories/notifications-telephone";
import { logger } from "@/server/logger";
import { idRequeteValideOuGenere, executerAvecContexte } from "@/server/request-context";
import { refusDuPlanificateur } from "@/server/secret-du-planificateur";

export const dynamic = "force-dynamic";

/**
 * LA TOURNÉE DES NOTIFICATIONS SUR LE TÉLÉPHONE, appelée toutes les heures
 * (9 décembre 2026) : par le planificateur de l'hébergeur en production, par
 * `scripts/banc.mjs` sur son espace.
 *
 * Elle peut être appelée aussi souvent qu'on veut : ce qui a déjà sonné ne
 * ressonne pas, et rien ne part hors des heures que chaque entreprise a
 * réglées (8 h à 20 h par défaut). C'est ce qui permet de ne pas avoir à
 * régler l'heure du planificateur.
 */
export async function POST(request: Request) {
  const requestId = idRequeteValideOuGenere(request.headers.get("x-request-id"));
  return executerAvecContexte({ requestId }, async () => {
    const refus = refusDuPlanificateur(request, "tournée des notifications");
    if (refus) return refus;
    try {
      const bilan = await tourneeDesNotifications();
      logger.info("Tournée des notifications exécutée", bilan);
      return NextResponse.json({ statut: "ok", ...bilan });
    } catch (erreur) {
      logger.error("Échec de la tournée des notifications", { erreur });
      return NextResponse.json({ erreur: "Échec de la tournée." }, { status: 500 });
    }
  });
}
