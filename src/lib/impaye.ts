import { enEuros } from "./euros";

/**
 * L'IMPAYÉ — ce que les conditions générales promettent (version 5, articles
 * 12 et 14.5) : *« À défaut de régularisation dans un délai de quinze jours
 * après mise en demeure, l'accès peut être suspendu, sans que les données soient
 * supprimées. »*
 *
 * Jusqu'au 1er décembre 2026, rien de cela n'existait : un impayé affichait un
 * bandeau et laissait tout ouvert, et c'était le tableau de bord du prestataire
 * qui décidait seul du jour de la coupure (contre-audit des CGU). Une coupure
 * plus rapide que quinze jours aurait été une rupture du contrat par Cause.
 *
 * | Ce qui se passe | Quand |
 * |---|---|
 * | le prestataire rapporte un paiement refusé | l'abonnement passe en `impaye`, `impayeDepuis` se pose |
 * | la mise en demeure part aux patrons | au plus tôt, et sa date ne se pose que sur un envoi RÉEL |
 * | l'accès passe en lecture seule | quinze jours pleins après cette date, rien n'est supprimé |
 * | un paiement réussi | les deux dates partent, tout se rouvre |
 *
 * Toutes les règles vivent ici, sans base : `withEntreprise` les lit pour
 * fermer l'écriture, l'opération planifiée et le crochet pour savoir qui mettre
 * en demeure, l'écran pour le dire.
 */

const UN_JOUR_MS = 24 * 60 * 60 * 1000;

/** Le délai des conditions générales, article 14.5 : quinze jours après la mise en demeure. */
export const JOURS_APRES_MISE_EN_DEMEURE = 15;

export type AbonnementImpaye = { statut: string; miseEnDemeureLe?: Date | null } | null | undefined;

/** Le jour où l'accès passe en lecture seule, quinze jours pleins après la mise en demeure. */
export function dateDeCoupure(miseEnDemeureLe: Date): Date {
  return new Date(miseEnDemeureLe.getTime() + JOURS_APRES_MISE_EN_DEMEURE * UN_JOUR_MS);
}

/**
 * L'accès est-il coupé pour impayé ? Seulement un abonnement encore impayé,
 * mis en demeure, et dont les quinze jours sont passés.
 *
 * **Sans mise en demeure, jamais** : un e-mail qui n'est pas parti ne fait
 * courir aucun délai. Couper sur la seule date du refus de paiement, ce serait
 * suspendre sans l'avertissement que l'article 12 promet.
 */
export function coupePourImpaye(abonnement: AbonnementImpaye, maintenant: Date): boolean {
  if (abonnement?.statut !== "impaye" || !abonnement.miseEnDemeureLe) return false;
  return maintenant.getTime() >= dateDeCoupure(abonnement.miseEnDemeureLe).getTime();
}

/** Reste-t-il à le mettre en demeure ? Un impayé qui n'a pas encore reçu la sienne. */
export function aMettreEnDemeure(abonnement: AbonnementImpaye): boolean {
  return abonnement?.statut === "impaye" && !abonnement.miseEnDemeureLe;
}

/**
 * « 16 décembre 2026 », à l'heure de Paris : l'e-mail dit un jour, et une date
 * posée à minuit en temps universel ne doit pas s'y lire la veille.
 */
function jourEnMots(d: Date): string {
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
}

/**
 * L'E-MAIL DE MISE EN DEMEURE — court, en phrases : la somme due et la date
 * limite. **La somme est celle de l'échéance refusée**, TTC, telle qu'elle se
 * calcule depuis la formule (`montantDu`) : le prestataire ne la transmet pas
 * dans l'objet d'abonnement que le crochet relit.
 */
export function courrielDeMiseEnDemeure(params: { montantTtc: number; miseEnDemeureLe: Date }): { objet: string; texte: string } {
  const limite = jourEnMots(dateDeCoupure(params.miseEnDemeureLe));
  return {
    objet: "Votre paiement Cause n'est pas passé",
    texte:
      `Le paiement de votre abonnement Cause, ${enEuros(params.montantTtc)} TTC, a été refusé.\n\n` +
      `Ce message vaut mise en demeure. Sans paiement d'ici le ${limite}, votre compte passera en lecture seule : ` +
      "vous pourrez encore tout consulter et télécharger, mais plus rien créer. Aucune donnée ne sera supprimée.\n\n" +
      "Pour régler, changez de carte dans Réglages, puis Abonnement, Gérer mon abonnement.",
  };
}
