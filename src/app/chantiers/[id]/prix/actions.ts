"use server";

import { exigerGestionDevis } from "@/server/garde-action";
import { getCurrentCtx } from "@/server/session-ctx";
import { ajouterLignePrix, listerLignesPrix, modifierLignePrix, supprimerLignePrix } from "@/server/repositories/lignes-prix";
import { marquerPrixValide } from "@/server/repositories/chantiers";
import { preparerPropositionPrix } from "@/server/chiffrage/proposition-prix";
import { appliquerPropositionPrix, type ResultatApplicationPrix } from "@/server/chiffrage/appliquer-proposition";
import { peutPreparerLaPiece, PrixNonPreparableError } from "@/lib/preparation-devis";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";

export async function ajouterLignePrixAction(chantierId: string) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "ajouter une ligne de prix");
  const ligne = await ajouterLignePrix(ctx, chantierId, "", "0.00");
  declarerLEcriture();
  return ligne;
}

// Utilisée uniquement par le flux IA (confirmation de proposition) : insère
// le libellé et le montant définitifs en un seul appel, donc une seule
// transaction — jamais de ligne vide intermédiaire (remédiation bug 4).
// Le flux manuel de l'écran Prix continue d'utiliser ajouterLignePrixAction
// ci-dessus (ligne vide puis édition inline), UX inchangée.
export async function ajouterLignePrixDirectAction(chantierId: string, libelle: string, montant: string) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "ajouter une ligne de prix");
  const ligne = await ajouterLignePrix(ctx, chantierId, libelle, montant);
  declarerLEcriture();
  return ligne;
}

export async function modifierLignePrixAction(id: string, data: { libelle?: string; montant?: string }) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "modifier une ligne de prix");
  const ligne = await modifierLignePrix(ctx, id, data);
  declarerLEcriture();
  return ligne;
}

export async function supprimerLignePrixAction(id: string) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "supprimer une ligne de prix");
  const retiree = await supprimerLignePrix(ctx, id);
  declarerLEcriture();
  return retiree;
}

// Réutilise le jalon prixValideAt déjà établi par l'architecture (même motif que
// la validation des Informations) — ne crée aucun devis, ne modifie aucun autre
// champ du chantier.
export async function validerPrixAction(chantierId: string) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "valider les prix");

  // L'écran grise déjà le bouton, mais un écran ne protège rien : une page
  // restée ouverte pendant qu'on supprime la dernière ligne ailleurs, ou un
  // second appui, suffiraient à valider un prix inexistant. On relit les
  // lignes en base et on applique **la même fonction** que l'écran
  // (`CLAUDE.md` §3) — jamais une seconde version de la règle.
  const lignes = await listerLignesPrix(ctx, chantierId);
  const verdict = peutPreparerLaPiece(lignes);
  if (!verdict.possible) {
    throw new PrixNonPreparableError(`${verdict.probleme} ${verdict.marcheASuivre}`);
  }

  const chantier = await marquerPrixValide(ctx, chantierId);
  declarerLEcriture();
  return chantier;
}

// --- Proposition de prix -------------------------------------------------

// Recalcule la proposition côté serveur, à la demande. N'écrit rien : afficher
// un prix n'est pas le retenir.
export async function calculerPropositionPrixAction(chantierId: string) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "calculer une proposition de prix");
  return preparerPropositionPrix(ctx, chantierId);
}

// Ajoute la proposition au détail du chantier, sur action explicite.
//
// La règle elle-même vit dans `src/server/chiffrage/appliquer-proposition.ts` :
// l'enchaînement complet depuis la dictée l'emprunte aussi, et deux copies
// auraient fini par diverger — voir `CLAUDE.md` §3.
export async function appliquerPropositionPrixAction(
  chantierId: string,
  tarifIdChoisi?: string
): Promise<ResultatApplicationPrix> {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "appliquer une proposition de prix");
  const applique = await appliquerPropositionPrix(ctx, chantierId, tarifIdChoisi);
  if (applique.succes) declarerLEcriture();
  return applique;
}
