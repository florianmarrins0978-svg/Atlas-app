import type { StatutAbonnement } from "./abonnements";
import { archiveEchue } from "./conservation";

/**
 * FERMER SON COMPTE — ses décisions du 5 novembre 2026 (`docs/QUESTIONS.md`,
 * question 33 ; planche `appli/soignee/fermer-mon-compte.html`).
 *
 * | Ce qui se passe | Quand |
 * |---|---|
 * | il appuie sur « Fermer mon compte » | `demandeeLe` |
 * | le compte passe en lecture seule, les salariés perdent l'accès | `effectiveLe` : la fin de ce qui est payé (son choix A), sinon tout de suite |
 * | ce qui ne se garde pas s'efface | trente jours après `effectiveLe` |
 * | ce qui se garde (factures, avoirs, devis et contrats acceptés) | dix ans, lisible avec son mot de passe |
 *
 * Toutes les règles vivent ici, sans base : `withEntreprise` les lit pour
 * fermer l'écriture, la purge planifiée pour savoir qui effacer, l'écran pour
 * le dire. Trois lecteurs d'une seule règle (`CLAUDE.md` §3).
 */

const UN_JOUR_MS = 24 * 60 * 60 * 1000;

/**
 * Les trente jours entre la fermeture et l'effacement du reste.
 *
 * Décidés le 18 octobre 2026 (`docs/A-FAIRE.md`, « trente jours après ») et
 * tenus jusque-là par `RETENTION.compteFermeJours`, qui ne s'appliquait à
 * rien : aucun chemin de fermeture n'existait. Le chiffre a déménagé ici, et
 * l'ancienne constante est partie avec son avertissement.
 */
export const JOURS_AVANT_EFFACEMENT = 30;

export type Fermeture = {
  demandeeLe: Date | null;
  effectiveLe: Date | null;
  resteEffaceLe: Date | null;
};

/**
 * SES FACTURES AU DÉPART — ses décisions du 30 novembre et du 1er décembre
 * 2026 (planche `appli/soignee/garder-ses-factures.html`, migration 0209).
 *
 * Il répond en fermant comme en résiliant, et rien n'est choisi d'avance : ni
 * l'un ni l'autre ne part sans réponse. Sans aucun geste de sa part (impayé,
 * carte expirée), la réponse manque, et manquer veut dire garder : la règle du
 * 5 novembre (question 33) devient le défaut, le côté qui ne détruit rien.
 */
export type ChoixFactures = "garder" | "effacer";

export const LIBELLES_CHOIX: Record<ChoixFactures, string> = {
  garder: "Les garder dix ans",
  effacer: "Les effacer",
};

/** La question, telle que chaque feuille la pose. */
export const QUESTION_FACTURES = {
  fermer: "Vos factures",
  resilier: "Vos factures après votre départ",
} as const;
export type LieuDeLaQuestion = keyof typeof QUESTION_FACTURES;

/** Une réponse venue du navigateur ne se croit pas : l'action la relit ici. */
export function estChoixFactures(v: unknown): v is ChoixFactures {
  return v === "garder" || v === "effacer";
}

/** Le refus d'un départ sans réponse, le même mot à l'écran et dans l'action. */
export const CHOISIR_D_ABORD = "Choisissez d'abord pour vos factures.";

/** Les pièces gardées dix ans partent-elles aussi ? Seulement s'il l'a dit. */
export function effacerAussiLesPieces(choix: ChoixFactures | null | undefined): boolean {
  return choix === "effacer";
}

/**
 * Un compte qui rouvre oublie sa réponse : elle valait pour CE départ. Gardée,
 * un ancien « effacer » s'appliquerait à une fermeture future sans qu'il l'ait
 * redit, par exemple celle qu'un impayé provoquerait. Les quatre colonnes de la
 * migration 0209 partent ensemble, comme sa contrainte l'exige.
 */
export const REPONSE_OUBLIEE = {
  facturesAuDepart: null,
  facturesAuDepartLe: null,
  facturesAuDepartPar: null,
  facturesAuDepartPhrase: null,
} as const;

/** La ligne sous les deux pastilles, une fois l'une touchée. */
export function ligneDuChoix(choix: ChoixFactures, effacementLe: Date): string {
  return choix === "effacer"
    ? `Effacées le ${jourEnMots(effacementLe)}. Téléchargez-les avant.`
    : "Vous les lisez et les téléchargez avec votre mot de passe.";
}

/**
 * La phrase qu'il a lue, gardée avec sa réponse : la question, son choix, et
 * la ligne qui le suivait. Calculée par la même règle que l'écran, sur la même
 * date : l'action la recompose plutôt que de recevoir un texte du navigateur.
 */
export function phraseLue(lieu: LieuDeLaQuestion, choix: ChoixFactures, effacementLe: Date): string {
  return `${QUESTION_FACTURES[lieu]} : ${LIBELLES_CHOIX[choix]}. ${ligneDuChoix(choix, effacementLe)}`;
}

export type EtatFermeture =
  | { statut: "ouvert" }
  /** Demandée : il garde tout jusqu'à la fin de ce qui est payé. */
  | { statut: "programmee"; effectiveLe: Date; effacementLe: Date }
  /** Lecture seule ; le reste n'est pas encore effacé, « Rouvrir » rend tout. */
  | { statut: "fermee"; effectiveLe: Date; effacementLe: Date }
  /** Le reste est effacé : ne demeurent que les pièces gardées dix ans. */
  | { statut: "archivee"; effectiveLe: Date };

/** Le jour où le reste s'efface, trente jours pleins après la fermeture. */
export function dateDEffacement(effectiveLe: Date): Date {
  return new Date(effectiveLe.getTime() + JOURS_AVANT_EFFACEMENT * UN_JOUR_MS);
}

export function etatDeLaFermeture(f: Fermeture | null | undefined, maintenant: Date): EtatFermeture {
  if (!f?.demandeeLe || !f.effectiveLe) return { statut: "ouvert" };
  const effacementLe = dateDEffacement(f.effectiveLe);
  if (f.resteEffaceLe) return { statut: "archivee", effectiveLe: f.effectiveLe };
  if (maintenant.getTime() < f.effectiveLe.getTime()) {
    return { statut: "programmee", effectiveLe: f.effectiveLe, effacementLe };
  }
  return { statut: "fermee", effectiveLe: f.effectiveLe, effacementLe };
}

/** Le compte est-il fermé, donc en lecture seule et réservé au patron ? */
export function compteFerme(f: Fermeture | null | undefined, maintenant: Date): boolean {
  const s = etatDeLaFermeture(f, maintenant).statut;
  return s === "fermee" || s === "archivee";
}

/**
 * Le reste de ce compte doit-il être effacé maintenant ?
 *
 * Seulement une fois les trente jours écoulés, et une seule fois : la date
 * posée par la purge l'empêche de repasser.
 */
export function resteAEffacer(f: Fermeture | null | undefined, maintenant: Date): boolean {
  const e = etatDeLaFermeture(f, maintenant);
  return e.statut === "fermee" && maintenant.getTime() >= e.effacementLe.getTime();
}

/**
 * QUAND LE COMPTE SE FERME — son choix A du 5 novembre 2026 : *« le compte
 * reste ouvert jusqu'à la fin de ce qui est payé, puis se ferme »*.
 *
 * Seul un abonnement ACTIF a une période payée devant lui. Un essai n'a rien
 * coûté, un impayé n'a pas été payé, un résilié est déjà fini : la fermeture
 * prend effet tout de suite. Une date de fin absente ne se devine pas, elle
 * vaut « tout de suite » aussi, le côté qui ne prolonge rien.
 */
export function dateDeFermeture(
  abonnement: { statut: StatutAbonnement; periodeFin: Date | null } | null | undefined,
  maintenant: Date
): Date {
  if (abonnement?.statut === "actif" && abonnement.periodeFin && abonnement.periodeFin.getTime() > maintenant.getTime()) {
    return abonnement.periodeFin;
  }
  return maintenant;
}

/**
 * COMMENT IL ROUVRE, selon où il en est.
 *
 * | | |
 * |---|---|
 * | `annuler` | fermeture seulement programmée : rien n'a changé, il reste abonné |
 * | `se-reabonner` | fermé, et son compte est passé par l'abonnement (essai ou payant) : rouvrir, c'est payer de nouveau |
 * | `rouvrir` | fermé, sans aucune ligne d'abonnement : un compte d'avant l'offre, qui n'a jamais rien payé |
 * | `null` | rien à rouvrir |
 */
export type CommentRouvrir = "annuler" | "se-reabonner" | "rouvrir";

export function commentRouvrir(etat: EtatFermeture, aUneLigneDAbonnement: boolean): CommentRouvrir | null {
  if (etat.statut === "ouvert") return null;
  if (etat.statut === "programmee") return "annuler";
  return aUneLigneDAbonnement ? "se-reabonner" : "rouvrir";
}

/**
 * UN ABONNEMENT REPRIS ROUVRE LE COMPTE.
 *
 * Fermé, il se réabonne : l'abonnement redevient actif, et la fermeture doit
 * partir avec, sinon il paierait pour un compte en lecture seule. Le même
 * geste vaut « Ne pas arrêter » avant l'échéance.
 *
 * **Une résiliation encore demandée ne rouvre rien** : c'est l'état exact que
 * laisse la fermeture d'un compte abonné (Stripe garde l'abonnement actif
 * jusqu'à la fin de ce qui est payé). La lire comme une reprise effacerait la
 * fermeture à la seconde où elle s'écrit.
 */
export function abonnementRouvreLeCompte(etat: { statut: StatutAbonnement; annulationDemandee: boolean }): boolean {
  return etat.statut === "actif" && !etat.annulationDemandee;
}

/**
 * LE PRESTATAIRE A ARRÊTÉ L'ABONNEMENT, SANS GESTE DE SA PART : LE COMPTE SE
 * FERME (1er décembre 2026, l'article 13 de la version 5 des conditions).
 *
 * Impayé laissé sans suite, carte expirée, essai jamais converti : Stripe
 * annule, et rien ne fermait le compte. Il restait en lecture seule pour
 * toujours, avec les clients de l'artisan dedans, alors que le contrat promet
 * l'effacement trente jours après la fin. **Sans réponse, on garde** (sa règle
 * du 30 novembre) : la fermeture se pose sans rien dans les colonnes de la
 * réponse. `impaye` ne ferme rien : il se règle encore.
 */
export function abonnementFermeLeCompte(etat: { statut: StatutAbonnement }): boolean {
  return etat.statut === "resilie";
}

/**
 * L'ARCHIVE GARDÉE DIX ANS S'EFFACE À SON TERME (article 13 de la version 5).
 *
 * Seulement pour un compte dont le reste est déjà parti (`archivee`), qui a
 * répondu « garder » ou rien (« effacer » n'a plus d'archive), et quand la
 * DERNIÈRE de ses pièces est échue : la règle de `archiveEchue`, qui efface
 * l'archive d'un bloc (un avoir tient à sa facture, une facture à son devis).
 * Les échéances viennent de la règle qui les dit à l'écran
 * (`echeanceConservation`) ; une pièce sans date sûre n'en a pas, et rien ne
 * part.
 */
export function archiveAEffacer(
  f: Fermeture | null | undefined,
  choix: ChoixFactures | null | undefined,
  echeances: Date[],
  maintenant: Date
): boolean {
  if (effacerAussiLesPieces(choix)) return false;
  if (etatDeLaFermeture(f, maintenant).statut !== "archivee") return false;
  return archiveEchue(echeances, maintenant);
}

/**
 * « 5 décembre 2026 », à l'heure de Paris : l'écran dit un jour, et une date
 * posée à minuit en temps universel ne doit pas s'y lire la veille.
 */
export function jourEnMots(d: Date): string {
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
}

/**
 * L'E-MAIL D'AVANT L'EFFACEMENT — sept jours avant (6 novembre 2026, et
 * `docs/A-FAIRE.md` le disait le 18 octobre : « prévenu par e-mail avant »).
 *
 * Sept jours, pas trente : fermé, il le sait déjà ; ce que l'e-mail apporte,
 * c'est la date, au moment où il peut encore télécharger ou rouvrir. Un seul
 * envoi : `prevenuLe` posé, plus rien ne part.
 */
export const JOURS_AVANT_PREVENIR = 7;

export function aPrevenir(f: Fermeture | null | undefined, prevenuLe: Date | null, maintenant: Date): boolean {
  if (prevenuLe) return false;
  const e = etatDeLaFermeture(f, maintenant);
  if (e.statut !== "fermee") return false;
  return maintenant.getTime() >= e.effacementLe.getTime() - JOURS_AVANT_PREVENIR * UN_JOUR_MS;
}

export function courrielAvantEffacement(
  effacementLe: Date,
  choix: ChoixFactures | null
): { objet: string; texte: string } {
  const jour = jourEnMots(effacementLe);
  // Il a demandé que tout parte : l'e-mail ne doit pas lui promettre dix ans
  // qu'il a refusés, c'est le dernier moment où il peut encore télécharger.
  if (effacerAussiLesPieces(choix)) {
    return {
      objet: `Votre compte Cause s'efface le ${jour}`,
      texte:
        `Votre compte Cause est fermé. Le ${jour}, tout s'efface, comme vous l'avez demandé : ` +
        "vos factures et vos avoirs, vos devis et contrats, vos chantiers et vos clients, vos réglages.\n\n" +
        "Pour en garder une copie, téléchargez vos données avant cette date : Réglages, puis Mes données.",
    };
  }
  return {
    objet: `Votre compte Cause s'efface le ${jour}`,
    texte:
      `Votre compte Cause est fermé. Le ${jour}, ce qui ne se garde pas s'efface : ` +
      "les devis jamais acceptés, les clients sans facture, les photos, les notes et les dictées.\n\n" +
      "Vos factures, vos avoirs, vos devis et contrats acceptés restent dix ans, lisibles avec votre mot de passe.\n\n" +
      "Pour garder une copie de tout, ou pour rouvrir votre compte : Réglages, puis Mes données.",
  };
}
