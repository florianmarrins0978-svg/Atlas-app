"use server";

import { headers } from "next/headers";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";
import { after } from "next/server";
import { deposerLeDevisSigne, enregistrerLAccordDuClient, enregistrerReponse } from "@/server/repositories/envois-devis";
import { pousserLAccordDuClient, pousserLaReponseDuClient } from "@/server/repositories/notifications-telephone";
import { logger } from "@/server/logger";
import { verifierLimite, LIMITES } from "@/server/rate-limit";
import { horsProductionReelle, sourceDuVisiteur } from "@/server/source-visiteur";
import { seuilsDeLaReponseAuDevis } from "@/lib/seuils-reponse-devis";
import { adresseClient } from "@/lib/adresse-client";
import { SIGNEZ_AVANT_D_ACCEPTER } from "@/lib/signature-au-doigt";

export type EtatReponse =
  | { erreur: string }
  /** `accepte` : l'écran garde la signature sous ses yeux, et seulement là. */
  | { succes: string; accepte?: true }
  | undefined;

const MESSAGES: Record<string, string> = {
  introuvable: "Ce lien n'est plus valable. Contactez votre artisan pour en recevoir un nouveau.",
  expire: "Ce lien a expiré. Contactez votre artisan pour en recevoir un nouveau.",
  deja_repondu: "Vous avez déjà répondu à ce devis.",
  // Message volontairement actionnable : le client doit comprendre qu'il peut
  // recommencer, et que son intérêt pour le devis n'est pas perdu.
  date_indisponible:
    "Cette date vient d'être retenue par ailleurs. Choisissez-en une autre. Votre accord sur le devis reste valable.",
  date_manquante: "Choisissez une date d'intervention avant de valider.",
  // Elle a posé moins de jours que le chantier n'en prend. L'écran le dit déjà
  // avant d'envoyer ; cette phrase-ci ne sert qu'au formulaire rejoué.
  jours_incomplets:
    "Il manque des jours : retenez-en autant que le chantier en demande.",
  // Le patron n'a pas ouvert le calendrier sur cet envoi : la phrase le dit
  // sans accuser le client, et le renvoie vers ce qu'il peut faire.
  autre_date_refusee:
    "Votre artisan propose des dates précises pour ce chantier. Choisissez-en une, ou demandez-lui une correction en un mot.",
  // La case est sous ses yeux, juste au-dessus : la phrase dit pourquoi elle
  // compte, et ce qu'il peut faire s'il ne veut pas la cocher.
  demarrage_non_demande:
    "Cette date tombe dans vos 14 jours de rétractation : cochez la case pour demander que les travaux commencent plus tôt, ou choisissez une date plus lointaine.",
  message_manquant: "Dites en un mot ce qui doit être corrigé : sans cela, votre artisan ne saura pas quoi reprendre.",
  signature_manquante: SIGNEZ_AVANT_D_ACCEPTER,
};

/**
 * La cadence de sa page, la même pour ses deux gestes : accepter le devis, puis
 * répondre à la question des 14 jours. Rend la phrase à montrer, ou `null`.
 *
 * **LA SEULE ÉCRITURE D'ATLAS OUVERTE SANS SESSION, constat F9.**
 *
 * Partout ailleurs, une cadence se compte par entreprise ou par utilisateur,
 * parce qu'il y a quelqu'un de nommé. Ici, personne ne s'est nommé : c'est un
 * client qui ouvre le lien reçu par courriel.
 *
 * **Ce n'est PAS un secret qu'on défend ici.** Le jeton fait 256 bits tirés au
 * sort : il ne se devine pas, et compter les essais n'y ajouterait rien. Ce
 * qu'on borne, c'est le coût : une lecture, une écriture, et parfois une date
 * de chantier posée, à chaque appel, gratuitement.
 *
 * **Le mécanisme est le CENTRAL, jamais un second.** Les seuils vivent dans
 * `LIMITES` avec tous les autres (`src/server/rate-limit/types.ts`). Les deux
 * gestes partagent le même seau : deux seaux doubleraient ce qu'un formulaire
 * rejoué en boucle peut coûter.
 *
 * **La borne vient AVANT toute lecture en base**, sinon elle ne bornerait que
 * ce qui a déjà coûté. Le seuil par source ne vaut que pour une source établie,
 * sans quoi tous les clients partageraient un seau : la règle et son pourquoi
 * vivent dans `seuilsDeLaReponseAuDevis`.
 */
async function cadenceDepassee(jeton: string): Promise<string | null> {
  const source = await sourceDuVisiteur(horsProductionReelle());
  const seuils = seuilsDeLaReponseAuDevis(jeton, source).map(
    ({ cle, quel }) => [cle, quel === "jeton" ? LIMITES.reponseDevis : LIMITES.reponseDevisParSource] as const
  );
  for (const [cle, limite] of seuils) {
    const cadence = await verifierLimite(cle, limite);
    if (!cadence.autorise) {
      // **Le message ne dit pas « vous êtes bloqué », il dit quoi faire.** Le
      // client n'a rien à se reprocher, et il n'a aucun recours sur cet écran :
      // la seule chose utile est de lui dire d'attendre, et que son devis
      // l'attend toujours. C'est la leçon du 6 août 2026 : un refus muet fait
      // conclure que l'application est cassée.
      const minutes = Math.max(1, Math.ceil(cadence.retryAfterSecondes / 60));
      logger.warn("Cadence atteinte sur la réponse à un devis");
      return (
        `Trop de tentatives en peu de temps. Patientez ${minutes} minute${minutes > 1 ? "s" : ""}, ` +
        `puis recommencez : votre devis reste valable.`
      );
    }
  }
  return null;
}

const MESSAGES_ACCORD: Record<string, string> = {
  introuvable: MESSAGES.introuvable,
  expire: MESSAGES.expire,
  plus_de_question: "Votre artisan a changé la date entre-temps. Rechargez la page.",
  date_changee: "Votre artisan a changé la date entre-temps. Rechargez la page.",
};

/**
 * SA RÉPONSE À LA QUESTION DES 14 JOURS — sa planche du 8 décembre 2026.
 *
 * Son artisan a posé le chantier dans son délai et lui demande son accord.
 * **La case est exigée ici ET au dépôt** : l'écran la vérifie pour lui dire
 * tout de suite ; le serveur pour qu'un formulaire rejoué ne vaille pas
 * demande expresse.
 */
export async function repondreALAccordAction(
  _etatPrecedent: EtatReponse,
  formData: FormData
): Promise<EtatReponse> {
  const jeton = String(formData.get("jeton") ?? "");
  const choix = String(formData.get("choix") ?? "");
  const jour = String(formData.get("jour") ?? "");
  if (choix !== "oui" && choix !== "attendre") return { erreur: "Indiquez votre choix." };
  if (choix === "oui" && formData.get("demarrageAnticipe") !== "oui") {
    return { erreur: "Cochez la case pour confirmer." };
  }

  const trop = await cadenceDepassee(jeton);
  if (trop) return { erreur: trop };

  const entetes = await headers();
  const r = await enregistrerLAccordDuClient(jeton, {
    choix,
    jour,
    adresseIp: adresseClient(entetes),
    agentUtilisateur: entetes.get("user-agent"),
  });
  if (!r.succes) return { erreur: MESSAGES_ACCORD[r.motif] ?? "Impossible d'enregistrer votre réponse." };
  logger.info("Réponse du client à la question des 14 jours", { choix });
  // Son téléphone sonne APRÈS la réponse : le client n'attend pas Apple.
  after(() => pousserLAccordDuClient(jeton));
  // La page se redessine depuis la base : ce qu'elle montre ensuite (« Jeudi
  // 10 décembre. », « Date à convenir. ») est ce que Cause a écrit, et ce que
  // le client relira en rouvrant son SMS.
  declarerLEcriture();
  return undefined;
}

export async function repondreAction(
  _etatPrecedent: EtatReponse,
  formData: FormData
): Promise<EtatReponse> {
  const jeton = String(formData.get("jeton") ?? "");
  const decision = String(formData.get("decision") ?? "");

  if (decision !== "accepte" && decision !== "refuse" && decision !== "correction") {
    return { erreur: "Indiquez si vous acceptez ce devis." };
  }

  // La borne vient AVANT toute lecture en base : `cadenceDepassee` dit pourquoi.
  const trop = await cadenceDepassee(jeton);
  if (trop) return { erreur: trop };

  const entetes = await headers();
  const preuve = {
    adresseIp: adresseClient(entetes),
    agentUtilisateur: entetes.get("user-agent"),
  };

  // Le message du client, borné pour ne pas transformer une précision en
  // réceptacle. Lu avant la décision : une demande de correction sans message
  // ne dit rien au patron, et c'est le dépôt qui la refusera.
  const precisionBrute = String(formData.get("precision") ?? "").trim();
  const precision = precisionBrute ? precisionBrute.slice(0, 500) : null;

  // « proposee » désigne l'une des dates offertes ; « autre » bascule sur le
  // calendrier. On ne devine jamais l'intention : sans choix explicite, on
  // redemande.
  const choix = String(formData.get("choixDate") ?? "");
  /**
   * **SES JOURS, et non plus une date** — sa demande du 20 septembre 2026.
   *
   * Séparés par des virgules, comme le champ caché les écrit. Rien n'est cru
   * sur parole : le serveur revérifie chaque jour contre la fenêtre de l'envoi
   * et le planning (`enregistrerReponse`), et refuse une liste plus courte que
   * le chantier.
   *
   * Le PREMIER jour reste `dateRetenue` : c'est par lui que le planning, la
   * notification et l'écran de retour désignent cette réponse.
   */
  const joursAutres = choix === "autre"
    ? String(formData.get("joursAutres") ?? "")
        .split(",")
        .map((j) => j.trim())
        .filter((j) => /^\d{4}-\d{2}-\d{2}$/.test(j))
        .sort()
    : [];
  const dateRetenue = choix === "autre" ? (joursAutres[0] ?? "") : choix;

  if (decision === "correction") {
    // **Ses dates partent AVEC la correction** — sa plainte du 27 septembre
    // 2026 : elles étaient postées, puis jetées ici avant d'être lues, et le
    // patron renvoyait le devis corrigé sans les avoir vues. Facultatives : une
    // correction sans date reste une correction.
    const r = await enregistrerReponse(jeton, {
      decision: "correction" as const,
      precision,
      dateRetenue: dateRetenue || undefined,
      joursRetenus: joursAutres.length > 0 ? joursAutres : undefined,
      ...preuve,
    });
    if (!r.succes) return { erreur: MESSAGES[r.motif] ?? "Impossible d'enregistrer votre demande." };
    logger.info("Correction demandée par le client");
    after(() => pousserLaReponseDuClient(jeton));
    return {
      succes: "Votre demande est transmise. Votre artisan corrigera le devis et vous le renverra.",
    };
  }

  if (decision === "refuse") {
    const r = await enregistrerReponse(jeton, { decision: "refuse" as const, precision, ...preuve });
    if (!r.succes) return { erreur: MESSAGES[r.motif] ?? "Impossible d'enregistrer votre réponse." };
    logger.info("Devis refusé par le client");
    after(() => pousserLaReponseDuClient(jeton));
    // Pas de déclaration ici : re-rendre la page la ferait basculer sur
    // l'écran « déjà répondu » et remplacerait le formulaire AVANT que le
    // client ait vu sa confirmation. Il la verra au prochain chargement, s'il
    // revient — c'est le rôle de cet écran, pas celui de cet instant.
    return { succes: "Votre réponse a bien été transmise." };
  }

  // **Sans date, c'est le dépôt qui tranche**, plus cette action (8 décembre
  // 2026) : un envoi parti sans date se signe sans date, les autres non
  // (`date_manquante`). Deux refus pour une règle finiraient par diverger.
  const r = await enregistrerReponse(jeton, {
    decision: "accepte" as const,
    dateRetenue: dateRetenue || undefined,
    joursRetenus: joursAutres.length > 0 ? joursAutres : undefined,
    precision,
    demarrageAnticipe: formData.get("demarrageAnticipe") === "oui",
    // Le trait et son nombre de points, tels que la toile les a posés : le
    // dépôt les juge (`signatureAuDoigtValable`), rien n'est cru ici.
    signature: {
      png: formData.get("signaturePng"),
      points: Number(formData.get("signaturePoints") ?? 0),
    },
    ...preuve,
  });

  if (!r.succes) return { erreur: MESSAGES[r.motif] ?? "Impossible d'enregistrer votre réponse." };

  // **L'exemplaire signé se range tout de suite**, pour que « Télécharger mon
  // devis » le serve dès la page suivante. Un échec ici n'annule pas l'accord :
  // le PDF se compose alors à la première ouverture (`cleDuDevisSigne`), et
  // l'échec se journalise, pour qu'on sache pourquoi.
  try {
    await deposerLeDevisSigne(jeton);
  } catch (erreur) {
    logger.error("Devis signé non composé après l'accord", { erreur: erreur instanceof Error ? erreur.message : String(erreur) });
  }

  logger.info("Devis accepté par le client", { contreProposee: r.contreProposee });
  // Son téléphone sonne APRÈS la réponse, comme pour les deux autres : la
  // page du client n'attend pas le service de notification.
  after(() => pousserLaReponseDuClient(jeton));
  return { succes: "C'est noté. Votre artisan est prévenu.", accepte: true };
}
