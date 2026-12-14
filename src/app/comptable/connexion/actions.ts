"use server";

import { redirect } from "next/navigation";
import { logger } from "@/server/logger";
import { LIMITES, verifierLimite } from "@/server/rate-limit";
import { horsProductionReelle, sourceDuVisiteur } from "@/server/source-visiteur";
import { demanderUnCodeComptable, entrerAvecLeCode, fermerLaSessionComptable } from "@/server/repositories/acces-comptables";
import { jetonDeLaSessionComptable, oterLaSessionComptable, poserLaSessionComptable } from "@/server/session-comptable";

/**
 * LA PORTE DU COMPTABLE — sans session : c'est tout le sens de l'écran.
 *
 * **Bornée par SOURCE**, en plus des bornes par adresse que tient la base
 * (trois codes par quart d'heure, cinq essais par code) : sans elle, une
 * seule machine pourrait faire partir un code vers mille adresses invitées.
 * Chaque refus revient en VALEUR (`AGENTS.md`).
 */

const TROP = "Trop de demandes. Réessayez dans un quart d’heure.";

async function porteOuverte(): Promise<boolean> {
  const source = await sourceDuVisiteur(horsProductionReelle());
  const limite = await verifierLimite(`porte-du-comptable:${source}`, LIMITES.porteDuComptable);
  if (!limite.autorise) logger.warn("Trop de demandes à la porte du comptable depuis cette source");
  return limite.autorise;
}

export async function recevoirUnCodeComptableAction(saisie: string): Promise<{ ok: true } | { ok: false; refus: string }> {
  if (!(await porteOuverte())) return { ok: false, refus: TROP };
  const r = await demanderUnCodeComptable(saisie, new Date());
  return r.ok ? r : { ok: false, refus: r.raison };
}

export async function entrerComptableAction(saisie: string, code: string): Promise<{ ok: true } | { ok: false; refus: string; codeMort: boolean }> {
  if (!(await porteOuverte())) return { ok: false, refus: TROP, codeMort: false };
  const r = await entrerAvecLeCode(saisie, String(code), new Date());
  if (!r.ok) return { ok: false, refus: r.raison, codeMort: r.codeMort };
  await poserLaSessionComptable(r.jeton);
  return { ok: true };
}

export async function seDeconnecterComptableAction(): Promise<void> {
  await fermerLaSessionComptable(await jetonDeLaSessionComptable(), new Date());
  await oterLaSessionComptable();
  redirect("/comptable/connexion");
}
