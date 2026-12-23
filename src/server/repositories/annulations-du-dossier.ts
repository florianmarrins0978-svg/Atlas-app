import type { DbOrTx } from "../db/client";
import { annulationsDuDossier, type AnnulationDuDossier } from "@/lib/annulations-au-registre";
import { correctionsDuDossier } from "@/lib/ecritures-correctives";
import type { FenetreDuDossier } from "@/lib/pour-mon-comptable";
import { lireLesArrets } from "./dossiers-comptables";
import { lireLesCorrections, lireLesNomsDesReglements } from "./ecritures-correctives";
import { lireFacturesDuDossier } from "./ventes-du-dossier";

/**
 * Les règlements qu'un dossier annule, tels que la comptable les lit : dans le
 * dossier qu'elle vérifie, et dans celui qu'elle regarde en cours. Dans une
 * transaction dont l'entreprise est DÉJÀ posée. À part d'`ecritures-correctives`,
 * que les paiements lisent et que les ventes liraient en retour.
 */
export async function lireLesAnnulationsDuDossier(tx: DbOrTx, fenetre: FenetreDuDossier): Promise<AnnulationDuDossier[]> {
  const toutes = await lireLesCorrections(tx);
  const annulations = correctionsDuDossier(toutes, fenetre);
  if (annulations.length === 0) return [];
  return annulationsDuDossier({
    annulations,
    toutes,
    factures: await lireFacturesDuDossier(tx, fenetre, annulations.map((a) => a.facture)),
    fenetre,
    arrets: await lireLesArrets(tx),
    noms: await lireLesNomsDesReglements(tx, annulations.map((a) => a.reglementId)),
  });
}
