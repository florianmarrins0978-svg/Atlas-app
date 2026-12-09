// Où en est le devis d'un chantier, du point de vue du patron.
//
// Une seule fonction, pure, lue par la liste des chantiers, la fiche et le
// planning. Trois écrans qui déduiraient chacun cet état à leur façon finiraient
// par se contredire — et c'est précisément sur cet état que le patron décide
// s'il doit relancer, replanifier ou ne rien faire.
//
// Voir docs/AGENT.md §2.2 : tant que le client n'a pas répondu, le chantier est
// BLOQUÉ. Ni planifié, ni facturable, ni à planifier soi-même.

import { sansDateAChoisir } from "./dates-envoi";

/**
 * Durée de vie du lien d'un devis. Au-delà, la page ne répond plus. Elle vit
 * ici, avec les autres règles de l'envoi, parce que le MESSAGE la dit au client
 * (`clauseValidite`) : une règle pure ne peut pas la lire dans un dépôt.
 */
export const VALIDITE_LIEN_JOURS = 45;

/** Au bout de combien de jours sans réponse le patron doit songer à relancer. */
export const RELANCE_APRES_JOURS = 7;

export type EtatEnvoi =
  /** Aucun devis n'est parti. */
  | "non_envoye"
  /** Parti, le client n'a pas répondu, le lien est encore valable. */
  | "en_attente"
  /** Parti depuis assez longtemps pour qu'un silence mérite un coup de fil. */
  | "a_relancer"
  /** Le lien a expiré sans réponse : le devis ne vaut plus rien tel quel. */
  | "caduc"
  /** Le client a dit non. Souvent le début d'une négociation, pas une fin. */
  | "retourne"
  /**
   * Le client veut le même devis, corrigé — une coquille, un oubli, un prix à
   * revoir. Ni un oui, ni un non : distinguer les deux est tout l'intérêt.
   * Le confondre avec un refus décourageait le patron pour une faute de frappe.
   */
  | "a_corriger"
  /** Le client a dit oui : le chantier porte sa date, ou l'attend s'il a signé sans date. */
  | "accepte";

export const etatEnvoiLabel: Record<EtatEnvoi, string> = {
  non_envoye: "Devis non envoyé",
  en_attente: "En attente de réponse",
  a_relancer: "À relancer",
  caduc: "Devis caduc",
  retourne: "Devis retourné",
  a_corriger: "Correction demandée",
  accepte: "Devis accepté",
};

/**
 * Une phrase qui dit au patron ce qu'il peut faire, pas seulement où il en est.
 *
 * Un libellé d'état seul laisse la question ouverte : « en attente », et
 * alors ? Ces phrases répondent, y compris quand la réponse est « rien ».
 */
export const etatEnvoiExplication: Record<EtatEnvoi, string> = {
  non_envoye: "Le client n'a rien reçu.",
  en_attente: "Le client choisit sa date. Le chantier attend sa réponse.",
  a_relancer: "Sans nouvelles depuis une semaine. Un appel vaut mieux qu'un devis oublié.",
  caduc: "Le lien a expiré sans réponse. Il faut renvoyer le devis pour le remettre en jeu.",
  retourne: "Le client n'a pas donné suite. Le devis peut être repris et renvoyé.",
  a_corriger: "Le client a signalé quelque chose à corriger. Son message est ci-dessous.",
  accepte: "Le client a accepté. La date est retenue.",
};

/** Signé sans date : l'écran du devis et la carte de la cloche le disent avec les mêmes mots. */
export const ACCEPTE_SANS_DATE = "Le client a accepté. La date reste à poser au planning.";

/**
 * Signé sans date, PUIS posé au planning. La date n'est plus « à poser » :
 * la carte de l'accueil et l'écran du devis le disaient encore une fois le
 * chantier posé, tant que la carte n'était pas acquittée (8 décembre 2026).
 * C'est le jour du CHANTIER qui décide, l'envoi n'en porte aucun.
 */
export function accepteSansDate(datePlanifiee: string | null): string {
  return datePlanifiee ? "Le client a accepté. La date est posée au planning." : ACCEPTE_SANS_DATE;
}

/**
 * LA PHRASE DE L'ÉTAT, quand l'envoi est parti SANS DATE — sa planche du
 * 8 décembre 2026, `appli/soignee/devis-sans-date.html`.
 *
 * Seuls deux états mentent alors, et seuls deux changent de MOTS (jamais de
 * place, `CLAUDE.md` §3) : « Le client choisit sa date » quand il n'a rien à
 * choisir, et « La date est retenue » quand il a signé sans en retenir une.
 * Sans envoi lu, la phrase d'avant.
 */
export function explicationDeLEnvoi(
  etat: EtatEnvoi,
  envoi: { datesProposees: readonly string[]; autreDateAutorisee: boolean; dateRetenue: string | null } | null,
  /** Le jour posé au planning pour ce chantier, ou `null`. */
  datePlanifiee: string | null = null
): string {
  if (
    envoi &&
    etat === "en_attente" &&
    sansDateAChoisir({ nombreDeDates: envoi.datesProposees.length, autreDateAutorisee: envoi.autreDateAutorisee })
  ) {
    return "Envoyé sans date. Le chantier attend sa réponse.";
  }
  if (envoi && etat === "accepte" && !envoi.dateRetenue) return accepteSansDate(datePlanifiee);
  return etatEnvoiExplication[etat];
}

/**
 * Ce que le planning dit sous le nom d'un chantier « En attente du client » —
 * la même règle que la phrase ci-dessus, lue sur ce que le planning reçoit du
 * dernier envoi. Sans ces champs, ce qu'il disait toujours.
 */
export function ceQueFaitLeClient(c: {
  envoiNombreDeDates?: number | null;
  envoiAutreDateAutorisee?: boolean | null;
}): string {
  const { envoiNombreDeDates: nombre, envoiAutreDateAutorisee: autre } = c;
  return nombre != null && autre != null && sansDateAChoisir({ nombreDeDates: nombre, autreDateAutorisee: autre })
    ? "Envoyé sans date"
    : "Il choisit sa date";
}

export type EnvoiPourEtat = {
  /** `null` si aucun envoi n'existe pour ce chantier. */
  envoyeAt: Date | string | null;
  expireAt: Date | string | null;
  reponse: "acceptee" | "refusee" | "correction" | null;
};

function versDate(v: Date | string | null): Date | null {
  if (v === null) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * L'état du dernier envoi d'un chantier.
 *
 * L'ordre des tests n'est pas indifférent : une réponse tranche toujours, même
 * arrivée après l'expiration du lien. Un devis accepté la veille de sa
 * péremption reste accepté — le contraire ferait disparaître un engagement.
 */
export function etatEnvoi(envoi: EnvoiPourEtat | null, maintenant: Date = new Date()): EtatEnvoi {
  if (!envoi || !envoi.envoyeAt) return "non_envoye";

  if (envoi.reponse === "acceptee") return "accepte";
  if (envoi.reponse === "refusee") return "retourne";
  if (envoi.reponse === "correction") return "a_corriger";

  const expire = versDate(envoi.expireAt);
  if (expire && expire <= maintenant) return "caduc";

  const envoye = versDate(envoi.envoyeAt);
  if (envoye && maintenant.getTime() - envoye.getTime() >= RELANCE_APRES_JOURS * 86_400_000) {
    return "a_relancer";
  }

  return "en_attente";
}

/**
 * Le chantier attend-il quelque chose du client ?
 *
 * Sert à l'écran Planning : proposer de planifier soi-même un chantier dont le
 * client est en train de choisir sa date, c'est préparer un double engagement
 * sur le même jour.
 */
export function attendLeClient(etat: EtatEnvoi): boolean {
  return etat === "en_attente" || etat === "a_relancer";
}

/**
 * Le devis appelle-t-il un geste du patron ?
 *
 * Un refus, un silence trop long, un lien périmé : trois situations différentes
 * qui appellent la même chose — que quelqu'un s'en occupe. C'est ce que compte
 * la pastille de l'écran d'accueil.
 */
export function demandeUneAction(etat: EtatEnvoi): boolean {
  return etat === "retourne" || etat === "a_corriger" || etat === "a_relancer" || etat === "caduc";
}
