"use server";

import { declarerLEcriture } from "@/server/declarer-l-ecriture";
import { patronQuiImporte } from "@/server/import/garde";
import { annulerRangement, getEnvoi, piecesLuesDeLEnvoi, rangerEnvoiSelonLePlan, supprimerPieceImportee } from "@/server/repositories/pieces-importees";
import { clientsQuOnPeutReconnaitre } from "@/server/repositories/clients";
import { effacerLaFicheAvecSaSeulePiece } from "@/server/repositories/donnees-client";
import { lignesDesPdf, type PieceLueDuPdf } from "@/lib/import-pieces";
import { correctionRecue, lignesPourLeClient, planDeRangement, type ChoixAdresse, type ClientConnu, type CorrectionDeLigne } from "@/lib/import-tableau";
import { logger } from "@/server/logger";

// Lire, ranger, annuler. **Un refus se rend, il ne se lève pas** : le message
// d'une exception levée par une action serveur n'arrive jamais jusqu'à l'écran
// (`AGENTS.md`, « rendre le défaut bavard »).

type Refus = { ok: false; raison: string };
const INTROUVABLE: Refus = { ok: false, raison: "Cet envoi n'existe plus." };
const PIECE_INTROUVABLE: Refus = { ok: false, raison: "Cette pièce n’existe plus." };
// Les six secondes passées, ou un envoi plus récent ouvert entre-temps
// (`annulerRangement`) : le bandeau le dit à la place de son compte.
const PLUS_ANNULABLE: Refus = { ok: false, raison: "Ce rangement ne peut plus s’annuler." };
/**
 * Le client chez qui l'envoi se range, s'il part de sa fiche et que la fiche
 * existe encore ; sinon personne : ses pièces se rangent par leur nom.
 */
const destinationDe = (envoi: { clientId: string | null }, connus: readonly ClientConnu[]) =>
  (envoi.clientId && connus.find((c) => c.id === envoi.clientId)) || null;

/** Les colonnes que l'écran et la règle connaissent d'un client, et elles seules. */
const pourLEcran = (c: ClientConnu): ClientConnu => ({ id: c.id, nom: c.nom, telephone: c.telephone, email: c.email, adresse: c.adresse, creeLe: c.creeLe });

/**
 * Les PDF lus d'un envoi, et les clients déjà là : de quoi montrer l'écran
 * « Par client » des tableaux (sa demande du 31 octobre 2026, *« que ça soit
 * un CSV, Excel ou un PDF, il faut que ça soit la même chose »*).
 */
export async function piecesDeLEnvoiAction(
  envoiId: string
): Promise<{ ok: true; pieces: PieceLueDuPdf[]; connus: ClientConnu[]; pourLeClient: ClientConnu | null } | Refus> {
  const ctx = await patronQuiImporte();
  const envoi = ctx ? await getEnvoi(ctx, envoiId) : undefined;
  if (!ctx || !envoi) return INTROUVABLE;
  const [pieces, connus] = await Promise.all([piecesLuesDeLEnvoi(ctx, envoiId), clientsQuOnPeutReconnaitre(ctx)]);
  // **Ouvert depuis sa fiche** (8 novembre 2026) : l'écran ne connaît que lui,
  // et tout s'y range (`lignesPourLeClient`).
  // Son client effacé depuis, l'envoi redevient un envoi de Vos clients : ses
  // pièces se rangent par leur nom (migration 0177).
  const client = destinationDe(envoi, connus);
  if (client) return { ok: true, pieces, connus: [pourLEcran(client)], pourLeClient: pourLEcran(client) };
  return { ok: true, pieces, connus: connus.map(pourLEcran), pourLeClient: null };
}

/**
 * Ses réponses, puis le rangement. **Le serveur ne se fie pas au plan de
 * l'écran** : il relit les pièces en base et refait le plan avec la même règle
 * (`lignesDesPdf`, `planDeRangement`), comme pour un tableau, et refuse ce qui
 * attend encore une réponse.
 *
 * Ses corrections (une pièce retirée, un nom, une adresse, un téléphone) et
 * les genres répondus arrivent par l'identifiant de la pièce, jamais par un
 * rang que l'écran aurait calculé. Les pièces retirées partent, fichier
 * compris (`rangerEnvoiSelonLePlan`).
 */
export async function rangerLesPdfAction(
  envoiId: string,
  reponses: { choix: Record<string, ChoixAdresse>; corrections: Record<string, CorrectionDeLigne>; genres: Record<string, "devis" | "facture"> },
  /** Le client que l'écran montre, ou `null` : ce qu'il a vu doit être ce qui se range. */
  pourLeClientId: string | null = null
): Promise<{ ok: true; rangees: number } | Refus> {
  const ctx = await patronQuiImporte();
  const envoi = ctx ? await getEnvoi(ctx, envoiId) : undefined;
  if (!ctx || !envoi) return INTROUVABLE;
  try {
    const genres: Record<string, "devis" | "facture"> = {};
    for (const [id, g] of Object.entries(reponses?.genres ?? {})) if (g === "devis" || g === "facture") genres[id] = g;
    const [pieces, connus] = await Promise.all([piecesLuesDeLEnvoi(ctx, envoiId), clientsQuOnPeutReconnaitre(ctx)]);
    const { lignes, idDuRang } = lignesDesPdf(pieces, genres);
    const choix = reponses?.choix && typeof reponses.choix === "object" ? reponses.choix : {};
    // **Ouvert depuis sa fiche** : le serveur refait le même plan que l'écran,
    // toutes les pièces sous son nom, et ne range rien ailleurs que chez lui.
    const client = destinationDe(envoi, connus);
    // Sa fiche effacée pendant qu'il regardait l'écran : rien ne se range
    // ailleurs que là où l'écran l'a montré.
    if ((client?.id ?? null) !== pourLeClientId) {
      return { ok: false, raison: "Ce client n’existe plus. Rouvrez l’import depuis Vos clients." };
    }
    const corrections: Record<number, CorrectionDeLigne> = {};
    for (const [rang, id] of idDuRang) {
      const c = correctionRecue(reponses?.corrections?.[id]);
      if (!c) continue;
      // Depuis sa fiche, ce qui est lu ne parle plus pour le client
      // (`lignesPourLeClient`) : il n'y a rien à y corriger, une pièce se retire.
      if (!client) corrections[rang] = c;
      else if (c.retiree) corrections[rang] = { retiree: true };
    }
    const retirees = [...idDuRang].filter(([rang]) => corrections[rang]?.retiree).map(([, id]) => id);
    const plan = client
      ? planDeRangement(lignesPourLeClient(lignes, client), [client], {}, corrections)
      : planDeRangement(lignes, connus, choix, corrections);
    if (!plan.ok) return { ok: false, raison: `Vérifiez ${plan.adresses} adresse${plan.adresses > 1 ? "s" : ""}.` };
    // Un nom qui ne se compare à rien (« M. » seul) ne retrouverait pas sa
    // fiche, et en ferait naître une : refusé plutôt que rangé ailleurs.
    if (client && plan.clients.some((c) => c.existant !== client.id)) {
      return { ok: false, raison: "Ce client ne se retrouve pas. Importez depuis Vos clients." };
    }
    const r = await rangerEnvoiSelonLePlan(ctx, envoiId, plan.clients, idDuRang, retirees);
    declarerLEcriture();
    return { ok: true, rangees: r.rangees };
  } catch (err) {
    logger.error("Rangement des pièces importées impossible", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "Les pièces n’ont pas pu être rangées. Réessayez." };
  }
}

export async function annulerRangementAction(envoiId: string): Promise<{ ok: true } | Refus> {
  const ctx = await patronQuiImporte();
  if (!ctx) return INTROUVABLE;
  try {
    const r = await annulerRangement(ctx, envoiId);
    if (!r.ok) return r.pourquoi === "introuvable" ? INTROUVABLE : PLUS_ANNULABLE;
    declarerLEcriture();
    return { ok: true };
  } catch (err) {
    logger.error("Annulation d'un rangement impossible", { erreur: err instanceof Error ? err.message : String(err) });
    // Sans « Réessayez » : le bandeau part avec ses six secondes, et le
    // bouton avec lui.
    return { ok: false, raison: "Le rangement n’a pas pu être annulé." };
  }
}

/**
 * Une pièce rangée quitte le dossier (`suppressionDeLaPiece`) ; avec
 * `aussiLaFiche`, sa fiche part avec elle, si elle ne porte rien d'autre
 * (`effacerLaFicheAvecSaSeulePiece`).
 */
export async function supprimerPieceImporteeAction(pieceId: string, aussiLaFiche = false): Promise<{ ok: true } | Refus> {
  const ctx = await patronQuiImporte();
  if (!ctx) return PIECE_INTROUVABLE;
  try {
    if (aussiLaFiche) {
      const r = await effacerLaFicheAvecSaSeulePiece(ctx, pieceId);
      if (r === "introuvable") return PIECE_INTROUVABLE;
      if (r === "porte-autre-chose") return { ok: false, raison: "Sa fiche porte autre chose maintenant. Rien n’a été retiré." };
    } else if (!(await supprimerPieceImportee(ctx, pieceId))) return PIECE_INTROUVABLE;
    declarerLEcriture();
    return { ok: true };
  } catch (err) {
    logger.error("Suppression d'une pièce importée impossible", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "La suppression n’a pas abouti. Rien n’a été retiré. Réessayez." };
  }
}
