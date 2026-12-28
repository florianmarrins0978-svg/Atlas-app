import { NextResponse } from "next/server";
import { tourneeDesNotifications } from "@/server/repositories/notifications-telephone";
import { redemanderLeRegistrePourLaFile } from "@/server/repositories/entreprises";
import { faireAvancerLesFacturesCause } from "@/server/repositories/factures-atlas";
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
 *
 * Le même réveil redemande au registre le SIRET qu'une facture Cause attend
 * (28 décembre 2026) : un second déclencheur chez l'hébergeur serait un geste
 * de plus pour lui, pour une tâche du même rythme. Puis il fait avancer la
 * file des factures Cause : ce qui peut partir part, ce qui attend le SIRET ou
 * l'adresse de l'artisan le relance au jour dit (sa réponse « A » du même
 * jour, `faireAvancerLesFacturesCause`). Le registre d'abord : une facture
 * qu'il vient de faire partir n'est pas relancée.
 */
export async function POST(request: Request) {
  const requestId = idRequeteValideOuGenere(request.headers.get("x-request-id"));
  return executerAvecContexte({ requestId }, async () => {
    const refus = refusDuPlanificateur(request, "tournée des notifications");
    if (refus) return refus;
    try {
      const bilan = await tourneeDesNotifications();
      logger.info("Tournée des notifications exécutée", bilan);
      // Le seul réveil que l'hébergeur appelle : il redemande aussi au registre
      // le SIRET qu'une facture Cause attend (`redemanderLeRegistrePourLaFile`).
      const siretConfirmes = await redemanderLeRegistrePourLaFile();
      if (siretConfirmes > 0) logger.info("Registre redemandé pour les factures Cause en attente", { siretConfirmes });
      const file = await faireAvancerLesFacturesCause();
      if (file.parties + file.relances > 0) logger.info("File des factures Cause avancée", file);
      return NextResponse.json({ statut: "ok", ...bilan, siretConfirmes, facturesCause: file });
    } catch (erreur) {
      logger.error("Échec de la tournée des notifications", { erreur });
      return NextResponse.json({ erreur: "Échec de la tournée." }, { status: 500 });
    }
  });
}
