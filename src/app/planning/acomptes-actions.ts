"use server";

import { exigerFacturation } from "@/server/garde-action";
import { getCurrentCtx } from "@/server/session-ctx";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";
import { logger } from "@/server/logger";
import {
  acomptesDuChantier,
  corrigerAcompteDuChantier,
  noterAcompteDuChantier,
  retirerAcompteDuChantier,
  type AcomptesDuChantier,
  type ResultatAcomptesDuChantier,
} from "@/server/repositories/paiements-facture";
import type { MoyenDePaiement } from "@/lib/acomptes-facture";
import { faireLaFactureDAcompte } from "@/server/repositories/factures-d-acompte";

/**
 * Les acomptes notés au fil du chantier, depuis sa feuille au planning (sa
 * demande du 19 décembre 2026). Noter un acompte, c'est facturer : la même
 * garde que les règlements de la facture (`exigerFacturation`).
 */
export type ResultatAcomptes = { succes: true; acomptes: AcomptesDuChantier } | { succes: false; erreur: string };

export async function lireAcomptesDuChantierAction(chantierId: string): Promise<AcomptesDuChantier> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "voir les acomptes du chantier");
  return acomptesDuChantier(ctx, chantierId);
}

/**
 * Un refus attendu revient en mots ; une panne imprévue se journalise avant
 * de rendre sa phrase (`AGENTS.md`, piège 0 ter) : le message d'une exception
 * levée par une action serveur ne lui arriverait jamais.
 */
async function enAcomptes(geste: string, fn: () => Promise<ResultatAcomptesDuChantier>): Promise<ResultatAcomptes> {
  try {
    const r = await fn();
    declarerLEcriture();
    return r.ok ? { succes: true, acomptes: r.acomptes } : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error(`${geste} : impossible`, { erreur: err instanceof Error ? err.message : String(err) });
    return { succes: false, erreur: "Cet acompte n'a pas pu être enregistré. Réessayez." };
  }
}

export async function noterAcompteDuChantierAction(
  chantierId: string,
  saisie: { date: string; montant: string; moyen: MoyenDePaiement }
): Promise<ResultatAcomptes> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "noter un acompte");
  return enAcomptes("Acompte noté", () => noterAcompteDuChantier(ctx, chantierId, saisie));
}

export async function corrigerAcompteDuChantierAction(
  paiementId: string,
  correction: { date: string; montant: string; moyen: MoyenDePaiement }
): Promise<ResultatAcomptes> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "corriger un acompte");
  return enAcomptes("Acompte corrigé", () => corrigerAcompteDuChantier(ctx, paiementId, correction));
}

export async function retirerAcompteDuChantierAction(paiementId: string): Promise<ResultatAcomptes> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "retirer un acompte");
  return enAcomptes("Acompte retiré", () => retirerAcompteDuChantier(ctx, paiementId));
}

/**
 * « La faire » : la facture d'acompte de cet acompte (sa B du 22 décembre
 * 2026, `appli/soignee/facture-d-acompte.html`), puis les acomptes relus.
 */
export async function faireLaFactureDAcompteAction(chantierId: string, paiementId: string): Promise<ResultatAcomptes> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "faire une facture d'acompte");
  return enAcomptes("Facture d'acompte faite", async () => {
    const r = await faireLaFactureDAcompte(ctx, paiementId);
    return r.ok ? { ok: true as const, acomptes: await acomptesDuChantier(ctx, chantierId) } : r;
  });
}
