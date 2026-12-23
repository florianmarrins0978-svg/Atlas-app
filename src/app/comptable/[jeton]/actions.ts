"use server";

import { LIEN_FERME, parLeLien, poserVerdictParJeton, renvoyerParJeton } from "@/server/repositories/verification-comptable";
import { signerEtPrevenir } from "@/server/attestation-comptable";
import type { CorrectionDemandee } from "@/lib/corriger-une-ligne";
import { corrigerDepuisSonEcran, direDepuisSonEcran, type CorrectionRendue } from "./corriger-depuis-son-ecran";
import { envoyerCourriel } from "@/server/courriel";
import type { Conclusion } from "@/lib/attestation-comptable";
import { lireLeRenvoi } from "@/lib/retour-comptable";
import { logger } from "@/server/logger";
import { verifierLimite, LIMITES } from "@/server/rate-limit";
import { horsProductionReelle, sourceDuVisiteur } from "@/server/source-visiteur";
import { SOURCE_NON_ETABLIE } from "@/lib/source-visiteur";
import { refusDuVerdict, TROP_D_APPUIS, type VerdictDuComptable } from "@/lib/pour-mon-comptable";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";

type Limite = { max: number; fenetreMs: number };

/**
 * Sa page est ouverte SANS session : chaque écriture est bornée en cadence, par
 * lien et par visiteur, comme la réponse au devis et l'accusé de la facture
 * (`factures/[jeton]/actions.ts`).
 */
async function cadenceTenue(geste: string, jeton: string, parLien: Limite, parSource: Limite): Promise<boolean> {
  const source = await sourceDuVisiteur(horsProductionReelle());
  const seuils: Array<readonly [string, Limite]> = [[`${geste}:${jeton}`, parLien]];
  // Seulement si la source est établie : sans `ATLAS_PROXY_SAUTS`, tous les
  // visiteurs partagent un seul seau (la leçon de F9, `factures/[jeton]`).
  if (source !== SOURCE_NON_ETABLIE) seuils.push([`${geste}:source:${source}`, parSource]);
  for (const [cle, limite] of seuils) {
    if (!(await verifierLimite(cle, limite)).autorise) return false;
  }
  return true;
}

/** LE VERDICT DU COMPTABLE, sur une ligne de son dossier. */
export async function poserVerdictAction(
  jeton: string,
  ligneId: string,
  verdict: VerdictDuComptable | null,
  note: string | null
): Promise<{ ok: true } | { ok: false; raison: string }> {
  const illisible = refusDuVerdict(verdict, ligneId);
  if (illisible) return { ok: false, raison: illisible };

  if (!(await cadenceTenue("verdict-comptable", jeton, LIMITES.verdictComptable, LIMITES.verdictComptableParSource))) return { ok: false, raison: TROP_D_APPUIS };

  try {
    const r = await poserVerdictParJeton(jeton, ligneId, verdict, typeof note === "string" ? note : null);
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
 * ELLE CORRIGE LA LIGNE, ou dit où sa correction s'écrit : la même serrure et
 * la même cadence que son verdict, dont c'est la suite.
 */
export async function corrigerLaLigneAction(jeton: string, ligneId: string, correction: CorrectionDemandee): Promise<CorrectionRendue> {
  if (!(await cadenceTenue("verdict-comptable", jeton, LIMITES.verdictComptable, LIMITES.verdictComptableParSource))) return { ok: false, raison: TROP_D_APPUIS };
  const r = await corrigerDepuisSonEcran({ porte: parLeLien(jeton, new Date()), fermee: LIEN_FERME }, ligneId, correction);
  if (r.ok) declarerLEcriture();
  return r;
}

export async function direOuSEcritAction(jeton: string, ligneId: string, ailleurs: boolean): Promise<CorrectionRendue> {
  if (!(await cadenceTenue("verdict-comptable", jeton, LIMITES.verdictComptable, LIMITES.verdictComptableParSource))) return { ok: false, raison: TROP_D_APPUIS };
  const r = await direDepuisSonEcran({ porte: parLeLien(jeton, new Date()), fermee: LIEN_FERME }, ligneId, ailleurs);
  if (r.ok) declarerLEcriture();
  return r;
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
  if (!(await cadenceTenue("attestation-comptable", jeton, LIMITES.attestationComptable, LIMITES.attestationComptableParSource))) {
    return { ok: false, raison: "Trop de signatures d'un coup. Réessayez dans quelques minutes." };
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

  if (!(await cadenceTenue("retour-comptable", jeton, LIMITES.retourComptable, LIMITES.retourComptableParSource))) {
    return { ok: false, raison: "Trop de renvois d'un coup. Réessayez dans quelques minutes." };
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
