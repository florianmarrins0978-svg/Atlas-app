import type { Ctx } from "../repositories/context";
import { retenirLecon } from "../repositories/lecons-prix";
import { apprendrePrixGrille } from "./apprendre-grille";
import { apprendreTarif } from "./apprendre-tarif";
import type { LigneDuDevis } from "../../lib/tarif-depuis-devis";
import { logger } from "../logger";

/**
 * Ce qu'une ligne qu'il a chiffrée enseigne : sa mémoire des prix, sa grille,
 * et « Mes tarifs ».
 *
 * **Un seul endroit, quel que soit le chemin du prix** (sa demande du
 * 15 décembre 2026 : *« je veux qu'à la dictée ça fonctionne aussi »*).
 * L'apprentissage vivait dans l'action de l'écran du devis : un prix écrit à
 * la main créait sa catégorie, le même prix dicté n'en créait aucune, et une
 * ligne ajoutée au micro non plus. Trois chemins vers le devis, un seul
 * apprenait.
 *
 * **Seul un prix qu'il a DÉCIDÉ passe ici** : écrit, dicté, ou accepté au
 * micro. Un prix que l'application a calculé (sa grille, un tarif, le temps
 * réparti) n'enseigne rien de neuf, et le ranger dans ses tarifs ferait passer
 * un calcul pour sa décision.
 *
 * Chaque leçon est indépendante et non bloquante : ne pas savoir en tirer une
 * n'empêche ni les autres, ni la ligne. Les refus restent dits au journal, un
 * apprentissage muet ne se diagnostique pas (`AGENTS.md`).
 */
export async function apprendreDeLaLigne(
  ctx: Ctx,
  ligne: LigneDuDevis & { id: string; chantierId: string }
): Promise<void> {
  const lecons: [string, () => Promise<unknown>][] = [
    // Sa mémoire des prix : « la dernière fois, X € » sur un travail comparable.
    ["mémoire des prix", () => retenirLecon(ctx, ligne.id)],
    // Sa grille : fente, haie, souche, grumes, abattage. L'identifiant dit
    // quels travaux la ligne vend, donc leurs natures et leurs mesures en
    // colonnes plutôt que relues dans son texte (migration 0069).
    ["grille", () => apprendrePrixGrille(ctx, ligne.chantierId, { id: ligne.id, libelle: ligne.libelle, montant: ligne.montant })],
    // Une tâche qu'elle ne connaît pas devient un tarif.
    ["tarif", () => apprendreTarif(ctx, ligne)],
  ];
  for (const [quoi, apprendre] of lecons) {
    try {
      await apprendre();
    } catch (err) {
      logger.warn("Une ligne du devis n'a rien appris", {
        lecon: quoi,
        ligneId: ligne.id,
        erreur: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
