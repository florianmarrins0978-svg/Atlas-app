"use server";

import { poserVerdictParJeton, renvoyerParJeton } from "@/server/repositories/verification-comptable";
import { signerEtPrevenir } from "@/server/attestation-comptable";
import { envoyerCourriel } from "@/server/courriel";
import type { Conclusion } from "@/lib/attestation-comptable";
import { lireLeRenvoi } from "@/lib/retour-comptable";
import { logger } from "@/server/logger";
import { verifierLimite, LIMITES } from "@/server/rate-limit";
import { horsProductionReelle, sourceDuVisiteur } from "@/server/source-visiteur";
import { SOURCE_NON_ETABLIE } from "@/lib/source-visiteur";
import { refusDuVerdict, type VerdictDuComptable } from "@/lib/pour-mon-comptable";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";

/**
 * LE VERDICT DU COMPTABLE — la seule écriture de sa page, ouverte SANS
 * session. Bornée en cadence par le mécanisme central, comme la réponse au
 * devis et l'accusé de la facture (`factures/[jeton]/actions.ts`).
 */
export async function poserVerdictAction(
  jeton: string,
  mouvementId: string,
  verdict: VerdictDuComptable | null,
  note: string | null
): Promise<{ ok: true } | { ok: false; raison: string }> {
  const illisible = refusDuVerdict(verdict, mouvementId);
  if (illisible) return { ok: false, raison: illisible };

  const source = await sourceDuVisiteur(horsProductionReelle());
  const seuils: Array<readonly [string, { max: number; fenetreMs: number }]> = [[`verdict-comptable:${jeton}`, LIMITES.verdictComptable]];
  // Seulement si la source est établie : sans `ATLAS_PROXY_SAUTS`, tous les
  // visiteurs partagent un seul seau (la leçon de F9, `factures/[jeton]`).
  if (source !== SOURCE_NON_ETABLIE) seuils.push([`verdict-comptable:source:${source}`, LIMITES.verdictComptableParSource]);
  for (const [cle, limite] of seuils) {
    if (!(await verifierLimite(cle, limite)).autorise) return { ok: false, raison: "Trop d'appuis d'un coup. Réessayez dans une minute." };
  }

  try {
    const r = await poserVerdictParJeton(jeton, mouvementId, verdict, typeof note === "string" ? note : null);
    if (r.ok) declarerLEcriture();
    return r;
  } catch (err) {
    // Une panne imprévue se journalise avant de répondre : le message d'une
    // exception n'arriverait jamais jusqu'au comptable (`HANDOVER.md`).
    logger.error("Le verdict du comptable n'a pas pu s'enregistrer", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "Ce choix n'a pas pu s'enregistrer. Réessayez." };
  }
}

/**
 * L'ATTESTATION SIGNÉE — sa planche du 27 octobre 2026. Ouverte sans session,
 * comme le verdict : le jeton est la garde, la cadence est bornée, et tout ce
 * que le navigateur envoie se relit (`signerEtPrevenir`).
 */
export async function signerAttestationAction(
  jeton: string,
  saisie: { conclusion: unknown; observations: unknown; signataire: Record<string, unknown> },
  signature: string
): Promise<{ ok: true; conclusion: Conclusion; signeLe: string } | { ok: false; raison: string }> {
  const source = await sourceDuVisiteur(horsProductionReelle());
  const seuils: Array<readonly [string, { max: number; fenetreMs: number }]> = [[`attestation-comptable:${jeton}`, LIMITES.attestationComptable]];
  if (source !== SOURCE_NON_ETABLIE) seuils.push([`attestation-comptable:source:${source}`, LIMITES.attestationComptableParSource]);
  for (const [cle, limite] of seuils) {
    if (!(await verifierLimite(cle, limite)).autorise) return { ok: false, raison: "Trop de signatures d'un coup. Réessayez dans quelques minutes." };
  }

  try {
    return await signerEtPrevenir({ par: "lien", jeton }, { saisie, signature }, new Date());
  } catch (err) {
    logger.error("L'attestation du comptable n'a pas pu se signer", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "L'attestation n'a pas pu s'enregistrer. Réessayez." };
  }
}

/**
 * RENVOYER À CORRIGER — sa planche du 27 octobre 2026. Même porte et même
 * serrure que le verdict : le jeton est la garde, la cadence est bornée, le
 * mot et l'adresse se relisent (`lireLeRenvoi`). Refusé sans ligne rejetée
 * (`renvoyerParJeton`).
 *
 * L'avis part chez le patron, à qui il est adressé ; Atlas n'écrit jamais au
 * comptable. Son échec ne défait rien : la demande est sur l'accueil.
 */
export async function renvoyerAction(jeton: string, saisie: { message: unknown; email: unknown }): Promise<{ ok: true; rejetees: number } | { ok: false; raison: string }> {
  const lu = lireLeRenvoi({ message: saisie?.message, email: saisie?.email });
  if (!lu.ok) return lu;

  const source = await sourceDuVisiteur(horsProductionReelle());
  const seuils: Array<readonly [string, { max: number; fenetreMs: number }]> = [[`retour-comptable:${jeton}`, LIMITES.retourComptable]];
  if (source !== SOURCE_NON_ETABLIE) seuils.push([`retour-comptable:source:${source}`, LIMITES.retourComptableParSource]);
  for (const [cle, limite] of seuils) {
    if (!(await verifierLimite(cle, limite)).autorise) return { ok: false, raison: "Trop de renvois d'un coup. Réessayez dans quelques minutes." };
  }

  try {
    const r = await renvoyerParJeton(jeton, lu.valeur, new Date());
    if (!r.ok) return r;
    declarerLEcriture();
    if (r.courriel) {
      const envoi = await envoyerCourriel(r.courriel);
      if (!envoi.ok) logger.warn("L'avis du renvoi à corriger n'est pas parti chez le patron", { raison: envoi.raison });
    }
    return { ok: true, rejetees: r.retour.rejetees };
  } catch (err) {
    logger.error("Le renvoi du comptable n'a pas pu s'enregistrer", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "Le renvoi n'a pas pu s'enregistrer. Réessayez." };
  }
}
