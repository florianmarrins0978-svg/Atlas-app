import { chantierSigne, type ChantierSigne } from "../src/lib/fiche-securite";
import type { Ctx } from "../src/server/repositories/context";
import { contexteDuChantier, signerLaFiche } from "../src/server/repositories/fiches-securite";

/**
 * Signer une fiche dans une suite comme `signerLaFicheAction` la signe : avec ce
 * que le chantier dit ce jour-là, que la signature arrête (`ChantierSigne`).
 * L'action elle-même ne se joue pas hors d'une requête (sa session, ses gardes).
 *
 * Un chantier que ce contexte ne voit pas (une autre entreprise) n'a rien à
 * arrêter : la signature reçoit un chantier vide, et c'est au dépôt de refuser.
 */
export async function signerEnEssai(ctx: Ctx, chantierId: string, quoi: { signaturePng: string; signataire: string }) {
  const contexte = await contexteDuChantier(ctx, chantierId);
  const rien: ChantierSigne = { chantierNom: "", numeroDevis: null, adresse: null, datePlanifiee: null, entrepriseNom: "", clientNom: null };
  return signerLaFiche(ctx, chantierId, { ...quoi, chantier: contexte ? chantierSigne(contexte) : rien });
}
