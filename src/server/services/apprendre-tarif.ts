import type { Ctx } from "../repositories/context";
import { prestationsDeLaLigne } from "../repositories/lignes-prix";
import { corrigerTarifAppris, creerTarifAppris, tarifsPourApprendre } from "../repositories/tarifs";
import { estProprietaire } from "../autorisation";
import { tarifDepuisLaLigne, type LigneDuDevis } from "../../lib/tarif-depuis-devis";
import { logger } from "../logger";

/**
 * Le prix qu'il écrit sur une ligne du devis devient un tarif de « Mes
 * tarifs », quand la tâche n'en a pas encore (sa demande du 15 décembre 2026).
 * La règle entière vit dans `src/lib/tarif-depuis-devis.ts` ; ce fichier lit
 * et écrit.
 *
 * **Seul le propriétaire l'enseigne.** Sa règle du 13 août 2026 : *« un
 * salarié ne doit évidemment pas pouvoir modifier les tarifs »*. Un devis écrit
 * par le commercial ne crée donc pas de tarif dans son dos, et n'en corrige
 * aucun.
 *
 * Non bloquant, comme les autres apprentissages : l'appelant l'enveloppe, et ne
 * pas savoir tirer une leçon d'une ligne n'empêche jamais d'écrire cette ligne.
 */
export async function apprendreTarif(ctx: Ctx, ligne: LigneDuDevis & { id: string }): Promise<void> {
  if (!(await estProprietaire(ctx))) return;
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
