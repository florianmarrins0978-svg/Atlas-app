import { lireLaCorrection } from "@/lib/corriger-une-ligne";
import { refusDuVerdict } from "@/lib/pour-mon-comptable";
import { corrigerLaLigne, direOuSEcritLaCorrection, type Corrigee } from "@/server/corrections-du-comptable";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";
import { logger } from "@/server/logger";
import type { PorteDuDossier } from "@/server/repositories/dossiers-comptables";

/**
 * CE QUE SES DEUX ENTRÉES FONT PAREIL quand elle corrige : relire ce que le
 * navigateur envoie, ouvrir la porte, journaliser une panne avant de répondre
 * (le message d'une exception n'arriverait jamais jusqu'à elle). La cadence et
 * la porte restent à chacune (`actions.ts`).
 */

export type CorrectionRendue = { ok: true; ou?: Corrigee["ou"] } | { ok: false; raison: string };

type Entree = { porte: PorteDuDossier; /** Ce qui se dit quand elle ne s'ouvre plus. */ fermee: string };

async function rendre(entree: Entree, geste: () => Promise<CorrectionRendue | null>): Promise<CorrectionRendue> {
  try {
    const r = await geste();
    if (r === null) return { ok: false, raison: entree.fermee };
    if (r.ok) declarerLEcriture();
    return r;
  } catch (err) {
    logger.error("La correction de la comptable n'a pas pu s'enregistrer", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "Cette correction n'a pas pu s'enregistrer. Réessayez." };
  }
}

export async function corrigerDepuisSonEcran(entree: Entree, ligneId: unknown, brut: unknown): Promise<CorrectionRendue> {
  const inconnue = refusDuVerdict(null, ligneId);
  if (inconnue) return { ok: false, raison: inconnue };
  const lue = lireLaCorrection(brut);
  return lue.ok ? rendre(entree, () => corrigerLaLigne(entree.porte, ligneId as string, lue.valeur)) : lue;
}

export async function direDepuisSonEcran(entree: Entree, ligneId: unknown, ailleurs: unknown): Promise<CorrectionRendue> {
  const inconnue = refusDuVerdict(null, ligneId);
  if (inconnue) return { ok: false, raison: inconnue };
  return rendre(entree, () => direOuSEcritLaCorrection(entree.porte, ligneId as string, ailleurs === true));
}
