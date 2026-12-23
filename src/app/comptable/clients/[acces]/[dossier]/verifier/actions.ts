"use server";

import { CABINET_FERME, poserVerdictAuCabinet, renvoyerAuCabinet } from "@/server/repositories/verification-comptable";
import { parLeCabinet } from "@/server/repositories/acces-comptables";
import { signerEtPrevenir } from "@/server/attestation-comptable";
import { jetonDeLaSessionComptable } from "@/server/session-comptable";
import { empreinteDuJeton } from "@/server/empreinte-du-code";
import { envoyerCourriel } from "@/server/courriel";
import { logger } from "@/server/logger";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";
import { verifierLimite, LIMITES } from "@/server/rate-limit";
import { lireLeRenvoi } from "@/lib/retour-comptable";
import { refusDuVerdict, TROP_D_APPUIS, type VerdictDuComptable } from "@/lib/pour-mon-comptable";
import type { Conclusion } from "@/lib/attestation-comptable";
import type { CorrectionDemandee } from "@/lib/corriger-une-ligne";
import { corrigerDepuisSonEcran, direDepuisSonEcran, type CorrectionRendue } from "../../../../[jeton]/corriger-depuis-son-ecran";

const cadenceDesVerdicts = async (jeton: string) => (await verifierLimite(`verdict-comptable:session:${empreinteDuJeton(jeton)}`, LIMITES.verdictComptable)).autorise;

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
  ligneId: string,
  verdict: VerdictDuComptable | null,
  note: string | null
): Promise<{ ok: true } | { ok: false; raison: string }> {
  const illisible = refusDuVerdict(verdict, ligneId);
  if (illisible) return { ok: false, raison: illisible };
  const jeton = await jetonDeLaSessionComptable();
  if (!(await cadenceDesVerdicts(jeton))) return { ok: false, raison: TROP_D_APPUIS };
  try {
    const r = await poserVerdictAuCabinet(jeton, acces, dossier, ligneId, verdict, typeof note === "string" ? note : null);
    if (r.ok) declarerLEcriture();
    return r;
  } catch (err) {
    // Le message d'une exception n'arriverait jamais jusqu'à elle (`HANDOVER.md`).
    logger.error("Le verdict de la comptable invitée n'a pas pu s'enregistrer", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "Ce choix n'a pas pu s'enregistrer. Réessayez." };
  }
}

/** ELLE CORRIGE LA LIGNE, DEPUIS SON ESPACE : par le même chemin que le lien, à son nom. */
export async function corrigerLaLigneAuCabinetAction(acces: string, dossier: string, ligneId: string, correction: CorrectionDemandee): Promise<CorrectionRendue> {
  const jeton = await jetonDeLaSessionComptable();
  if (!(await cadenceDesVerdicts(jeton))) return { ok: false, raison: TROP_D_APPUIS };
  const r = await corrigerDepuisSonEcran({ porte: parLeCabinet(jeton, acces, dossier), fermee: CABINET_FERME }, ligneId, correction);
  if (r.ok) declarerLEcriture();
  return r;
}

export async function direOuSEcritAuCabinetAction(acces: string, dossier: string, ligneId: string, ailleurs: boolean): Promise<CorrectionRendue> {
  const jeton = await jetonDeLaSessionComptable();
  if (!(await cadenceDesVerdicts(jeton))) return { ok: false, raison: TROP_D_APPUIS };
  const r = await direDepuisSonEcran({ porte: parLeCabinet(jeton, acces, dossier), fermee: CABINET_FERME }, ligneId, ailleurs);
  if (r.ok) declarerLEcriture();
  return r;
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
    declarerLEcriture();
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

/**
 * SIGNER L'ATTESTATION, DEPUIS SON ESPACE (sa réponse du 16 décembre 2026,
 * « il faut qu'elle puisse signer l'attestation depuis son espace »). Le même
 * chemin que par le lien (`signerEtPrevenir`) : refusée tant qu'une ligne
 * reste à vérifier, comptes refaits au serveur, jamais réécrite. Sa session est
 * relue à la lecture du dossier ET au rangement.
 */
export async function signerAttestationAuCabinetAction(
  acces: string,
  dossier: string,
  saisie: { conclusion: unknown; observations: unknown; signataire: Record<string, unknown> },
  signature: string
): Promise<{ ok: true; conclusion: Conclusion; signeLe: string } | { ok: false; raison: string }> {
  const jeton = await jetonDeLaSessionComptable();
  if (!(await verifierLimite(`attestation-comptable:session:${empreinteDuJeton(jeton)}`, LIMITES.attestationComptable)).autorise) {
    return { ok: false, raison: "Trop de signatures d'un coup. Réessayez dans quelques minutes." };
  }
  try {
    return await signerEtPrevenir({ par: "cabinet", session: jeton, acces, dossier }, { saisie, signature }, new Date());
  } catch (err) {
    logger.error("L'attestation de la comptable invitée n'a pas pu se signer", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "L'attestation n'a pas pu s'enregistrer. Réessayez." };
  }
}
