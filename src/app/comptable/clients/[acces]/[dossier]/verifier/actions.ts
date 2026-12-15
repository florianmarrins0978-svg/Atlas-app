"use server";

import { poserVerdictAuCabinet, renvoyerAuCabinet } from "@/server/repositories/verification-comptable";
import { jetonDeLaSessionComptable } from "@/server/session-comptable";
import { empreinteDuJeton } from "@/server/empreinte-du-code";
import { envoyerCourriel } from "@/server/courriel";
import { logger } from "@/server/logger";
import { verifierLimite, LIMITES } from "@/server/rate-limit";
import { lireLeRenvoi } from "@/lib/retour-comptable";
import { refusDuVerdict, type VerdictDuComptable } from "@/lib/pour-mon-comptable";

/**
 * VALIDER OU REJETER, DEPUIS SON ESPACE (sa réponse du 15 décembre 2026, « il
 * faut que la comptable puisse rejeter une ligne »). La garde est sa session,
 * relue avec SON accès et le dossier à chaque appui (`poserVerdictAuCabinet`) :
 * l'accès et le dossier venus du navigateur désignent, ils n'ouvrent rien.
 *
 * La cadence est celle du lien (`../../../../[jeton]/actions.ts`), comptée par
 * session : une session tient une seule personne, quelle que soit sa source.
 */
export async function poserVerdictAuCabinetAction(
  acces: string,
  dossier: string,
  mouvementId: string,
  verdict: VerdictDuComptable | null,
  note: string | null
): Promise<{ ok: true } | { ok: false; raison: string }> {
  const illisible = refusDuVerdict(verdict, mouvementId);
  if (illisible) return { ok: false, raison: illisible };
  const jeton = await jetonDeLaSessionComptable();
  if (!(await verifierLimite(`verdict-comptable:session:${empreinteDuJeton(jeton)}`, LIMITES.verdictComptable)).autorise) {
    return { ok: false, raison: "Trop d'appuis d'un coup. Réessayez dans une minute." };
  }
  try {
    return await poserVerdictAuCabinet(jeton, acces, dossier, mouvementId, verdict, typeof note === "string" ? note : null);
  } catch (err) {
    // Le message d'une exception n'arriverait jamais jusqu'à elle (`HANDOVER.md`).
    logger.error("Le verdict de la comptable invitée n'a pas pu s'enregistrer", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "Ce choix n'a pas pu s'enregistrer. Réessayez." };
  }
}

/**
 * RENVOYER À CORRIGER, DEPUIS SON ESPACE. Son adresse est celle de sa session,
 * jamais une saisie (`renvoyerAuCabinet`) : seul son mot se relit ici. L'avis
 * part chez le patron, comme par le lien, et son échec ne défait rien.
 */
export async function renvoyerAuCabinetAction(
  acces: string,
  dossier: string,
  saisie: { message: unknown }
): Promise<{ ok: true; rejetees: number } | { ok: false; raison: string }> {
  const lu = lireLeRenvoi({ message: saisie?.message, email: null });
  if (!lu.ok) return lu;
  const jeton = await jetonDeLaSessionComptable();
  if (!(await verifierLimite(`retour-comptable:session:${empreinteDuJeton(jeton)}`, LIMITES.retourComptable)).autorise) {
    return { ok: false, raison: "Trop de renvois d'un coup. Réessayez dans quelques minutes." };
  }
  try {
    const r = await renvoyerAuCabinet(jeton, acces, dossier, { message: lu.valeur.message }, new Date());
    if (!r.ok) return r;
    if (r.courriel) {
      const envoi = await envoyerCourriel(r.courriel);
      if (!envoi.ok) logger.warn("L'avis du renvoi à corriger n'est pas parti chez le patron", { raison: envoi.raison });
    }
    return { ok: true, rejetees: r.retour.rejetees };
  } catch (err) {
    logger.error("Le renvoi de la comptable invitée n'a pas pu s'enregistrer", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "Le renvoi n'a pas pu s'enregistrer. Réessayez." };
  }
}
