import type { Ctx } from "../repositories/context";
import { prestationsDeLaLigne } from "../repositories/lignes-prix";
import { corrigerTarifAppris, creerTarifAppris, tarifsPourApprendre } from "../repositories/tarifs";
import { tarifDepuisLaLigne, type LigneDuDevis } from "../../lib/tarif-depuis-devis";
import { logger } from "../logger";

/**
 * Le prix qu'il écrit sur une ligne du devis devient un tarif de « Mes
 * tarifs », quand la tâche n'en a pas encore (sa demande du 15 décembre 2026).
 * La règle entière vit dans `src/lib/tarif-depuis-devis.ts` ; ce fichier lit
 * et écrit.
 *
 * **Quiconque écrit le devis l'enseigne** (sa réponse du 15 décembre 2026 :
 * *« si c'est un devis qui a été créé, il faut quand même que ça crée un
 * tarif, même si ça a été créé par un salarié ; ce sera créé par un commercial
 * de toute façon »*). Sa règle du 13 août 2026 tient toujours là où elle
 * parle : Réglages, Mes tarifs reste au patron (`exigerProprietaire`), et un
 * tarif qu'il a posé ou retouché ne bouge pour personne (`origine`).
 *
 * Non bloquant, comme les autres apprentissages : l'appelant l'enveloppe, et ne
 * pas savoir tirer une leçon d'une ligne n'empêche jamais d'écrire cette ligne.
 */
export async function apprendreTarif(ctx: Ctx, ligne: LigneDuDevis & { id: string }): Promise<void> {
  const [travaux, tarifs] = await Promise.all([prestationsDeLaLigne(ctx, ligne.id), tarifsPourApprendre(ctx)]);
  const decision = tarifDepuisLaLigne(ligne, travaux, tarifs);
  if (decision.geste === "creer") {
    await creerTarifAppris(ctx, { intitule: decision.intitule, prix: decision.prix, unite: decision.unite });
    logger.info("Tarif appris d'un devis", { ligneId: ligne.id });
  } else if (decision.geste === "corriger") {
    await corrigerTarifAppris(ctx, decision.tarifId, { prix: decision.prix, unite: decision.unite });
    logger.info("Tarif appris corrigé par un devis", { ligneId: ligne.id });
  }
}
