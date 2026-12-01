import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "../db/client";
import { abonnements, entreprises } from "../db/schema";
import { aMettreEnDemeure, courrielDeMiseEnDemeure } from "@/lib/impaye";
import { estModule, formule, montantDu } from "@/lib/abonnements";
import { ttcEnCentimes } from "@/lib/changement-de-formule";
import { envoyerCourriel } from "../courriel";
import { getEnv } from "../env";
import { logger } from "../logger";
import { adressesDesPatronsDans } from "./membres-entreprise";

/**
 * L'IMPAYÉ EN BASE — la mise en demeure, et rien d'autre (CGU version 5,
 * articles 12 et 14.5). Les règles sont dans `src/lib/impaye.ts` ; la coupure
 * elle-même est posée par `withEntreprise`, l'unique porte de chaque écriture,
 * depuis la date que ce fichier écrit.
 *
 * **Deux chemins, une seule fonction** : le crochet du prestataire la joue dès
 * qu'un paiement est refusé, et l'opération planifiée la rejoue pour chaque
 * compte, au cas où le service d'e-mail était coupé au moment du crochet.
 * Une mise en demeure déjà partie ne repart jamais (`aMettreEnDemeure`).
 */

/**
 * Met en demeure les patrons d'une entreprise dont l'abonnement est impayé.
 *
 * **La date ne se pose que sur un envoi RÉEL.** C'est elle qui fait courir les
 * quinze jours avant la lecture seule : posée sur un e-mail qui n'est pas parti,
 * elle couperait un artisan qui n'a jamais été averti, ce que l'article 12
 * interdit. Le service `dev` journalise sans rien envoyer : il ne compte pas, et
 * l'absence de service se dit au journal plutôt que de passer pour un envoi.
 *
 * Le contexte d'entreprise est posé depuis l'identifiant reçu du crochet (déduit
 * de la ligne d'abonnement, jamais d'une valeur du prestataire) ou de la liste
 * des entreprises : `abonnements` et `membres_entreprise` sont sous FORCE RLS.
 *
 * @returns `true` si la mise en demeure est partie maintenant.
 */
export async function mettreEnDemeure(entrepriseId: string, maintenant: Date = new Date()): Promise<boolean> {
  const aEnvoyer = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${entrepriseId}, true)`);
    const [a] = await tx
      .select({
        statut: abonnements.statut,
        miseEnDemeureLe: abonnements.miseEnDemeureLe,
        formule: abonnements.formule,
        periodicite: abonnements.periodicite,
        modules: abonnements.modules,
      })
      .from(abonnements)
      .where(eq(abonnements.entrepriseId, entrepriseId))
      .limit(1);
    if (!a || !aMettreEnDemeure(a)) return null;
    const f = formule(a.formule);
    if (!f) {
      // Une formule inconnue ne s'invente pas un prix : la somme due serait fausse.
      logger.error("Mise en demeure impossible : formule inconnue", { entrepriseId, formule: a.formule });
      return null;
    }
    const montantTtc = ttcEnCentimes(montantDu(f, a.periodicite, a.modules.filter(estModule))) / 100;
    return { montantTtc, patrons: await adressesDesPatronsDans(tx, entrepriseId) };
  });
  if (!aEnvoyer) return false;

  if (getEnv().courrielProvider !== "brevo") {
    logger.error("Mise en demeure NON envoyée : aucun service d'e-mail branché, les quinze jours ne courent pas", {
      entrepriseId,
    });
    return false;
  }
  if (aEnvoyer.patrons.length === 0) {
    logger.error("Mise en demeure NON envoyée : aucune adresse de patron", { entrepriseId });
    return false;
  }

  const courriel = courrielDeMiseEnDemeure({ montantTtc: aEnvoyer.montantTtc, miseEnDemeureLe: maintenant });
  let parti = false;
  for (const email of aEnvoyer.patrons) {
    const r = await envoyerCourriel({ a: email, ...courriel });
    if (r.ok) parti = true;
    else logger.warn("Mise en demeure non partie", { entrepriseId, raison: r.raison });
  }
  if (!parti) return false;

  // Toujours impayé, et toujours sans mise en demeure : un paiement arrivé
  // pendant l'envoi a effacé l'impayé, et la date ne doit pas renaître dessus.
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${entrepriseId}, true)`);
    await tx
      .update(abonnements)
      .set({ miseEnDemeureLe: maintenant, updatedAt: maintenant })
      .where(
        and(
          eq(abonnements.entrepriseId, entrepriseId),
          eq(abonnements.statut, "impaye"),
          isNull(abonnements.miseEnDemeureLe)
        )
      );
  });
  logger.info("Mise en demeure partie", { entrepriseId });
  return true;
}

/**
 * LE RATTRAPAGE PLANIFIÉ — chaque compte repasse par `mettreEnDemeure`.
 *
 * **Toutes les entreprises, une par une** : `abonnements` est sous FORCE RLS,
 * et la liste des impayés ne se lit pas sans contexte. `entreprises`, elle, ne
 * l'est pas. À l'échelle d'aujourd'hui (quelques comptes), une transaction
 * courte par compte et par jour ne coûte rien ; une vue réservée au planificateur
 * serait la suite si les comptes se comptaient par milliers (`TODO.md`).
 *
 * Un compte qui échoue n'arrête pas les autres : il repassera au passage suivant.
 */
export async function mettreEnDemeureLesImpayes(maintenant: Date = new Date()): Promise<number> {
  const comptes = await db.select({ id: entreprises.id }).from(entreprises);
  let parties = 0;
  for (const { id } of comptes) {
    try {
      if (await mettreEnDemeure(id, maintenant)) parties++;
    } catch (e) {
      logger.error("Échec de la mise en demeure d'un compte", { entrepriseId: id, erreur: e });
    }
  }
  return parties;
}
