// Ce que le patron transmet au client pour lui remettre son devis.
//
// Fonction pure, hors de tout écran : le même message sert à construire le
// bouton, à l'éprouver, et servira demain à l'envoi automatique. Deux
// implémentations finiraient par diverger, et c'est le client qui lirait la
// mauvaise.
//
// Pourquoi ce chemin existe alors qu'Atlas doit envoyer lui-même : aucun
// prestataire d'e-mail ni de SMS n'est raccordé (docs/A-FAIRE.md §5), et cela
// suppose un abonnement ET un nom de domaine — deux achats. En attendant, le
// message part de la boîte du patron, comme il le faisait sur Arborea. Atlas
// prépare, le patron expédie.
//
// Ce que ce chemin ne donne pas, et qu'il faut assumer : Atlas ne sait pas que
// le message est parti, ni quand. Donc pas de relance automatique à sept jours.
// La réponse du client, elle, revient normalement : il répond sur la page web,
// pas par retour de courrier.

import { avecCivilite, type CiviliteChoisie } from "./civilite";
import { objetDeLaFactureDAcompte, type ObjetDeLAcompte } from "./facture-d-acompte";
import { VALIDITE_LIEN_JOURS } from "./etat-envoi";
import { jourLisible } from "./jour";
import { genreDuNumero, numeroInternational } from "./numero-telephone";
import { parTelephone, type CanalClient } from "./canal-client";

export type MessageClient = {
  objet: string;
  corps: string;
};

/* ═══ SON MESSAGE, ÉCRIT PAR LUI — sa décision du 23 août 2026 ═══════════
 *
 * *« Y a-t-il un endroit dans les réglages où l'utilisateur peut rédiger ce
 * message automatique ? S'il n'y en a pas, il faut en créer un. »* Il n'y en
 * avait pas : ce texte vivait ici, en dur, identique pour tout le monde.
 *
 * **Trois choses qu'il a tranchées, et qui commandent tout ce qui suit :**
 *
 *   1. le réglage vit dans « Devis & factures » (sa réponse : A) ;
 *   2. **le lien est OBLIGATOIRE** — Atlas REFUSE d'enregistrer un message qui
 *      ne le porte pas, il ne se contente pas de prévenir. Sans lui, le message
 *      part et le client ne peut rien ouvrir : ce serait un envoi perdu, et le
 *      patron ne l'apprendrait qu'au téléphone ;
 *   3. ~~un seul message pour ses trois documents~~ — **RENVERSÉ LE 7 SEPTEMBRE
 *      2026, par lui**, et ce fichier a été refait pour ça.
 *
 * ═══ TROIS MESSAGES, ET LA PHRASE DU MILIEU LUI APPARTIENT ═══════════════
 *
 * *« En fait il faut faire deux messages par défaut, un pour devis et un pour
 * facture »*, puis — le compte rendu de passage retrouvé — *« dans ce cas faut
 * faire 3 messages par défaut et garder le système un seul mot change »*.
 *
 * **Ce que la version d'avant coûtait, et qui l'a fait tomber :** la phrase qui
 * distingue les trois envois était écrite par Atlas et posée à l'endroit du
 * `[document]`. C'était le seul morceau de son message qu'il ne pouvait pas
 * toucher — et précisément celui qu'il voulait écrire.
 *
 * **Ce qui reste d'Atlas dans son texte** tient en cinq mots qui se remplissent
 * seuls : le prénom, le mot du document, le numéro, l'échéance, le lien, son
 * nom. **Deux ne se retirent pas** — le lien et le mot du document
 * (`refusDuMessage`) : sans le premier le client n'ouvre rien, sans le second il
 * ne sait pas s'il reçoit un devis à signer ou une facture à payer.
 */

/**
 * Ce qu'Atlas remplace. Une pastille inconnue reste telle quelle, en clair.
 *
 * **`[document]` A CHANGÉ DE SENS LE 7 SEPTEMBRE 2026, et c'est le cœur du
 * lot.** Il portait LA PHRASE ENTIÈRE du document — « Voici votre devis. Vous
 * pouvez le consulter et choisir votre date… » —, écrite par Atlas et
 * verrouillée. Le patron l'a fait sauter : *« il faut faire 3 messages par
 * défaut et garder le système un seul mot change »*. La phrase est donc
 * désormais DANS son modèle, en texte qu'il modifie, et `[document]` ne pose
 * plus que le mot — « devis », « facture », « retour d'intervention ».
 *
 * **Conséquence pour les messages déjà enregistrés**, et la migration 0075 s'en
 * charge : un modèle d'avant porte `[document]` au sens ancien, et le rendre
 * avec le nouveau enverrait au client un message qui dit « Voici votre devis »
 * réduit au seul mot « devis ». La migration y réécrit la phrase en clair.
 *
 * **`[numero]` et `[echeance]` sont nouveaux**, et l'échéance EMPORTE SES MOTS :
 * elle rend « , à régler avant le 21 septembre » ou rien du tout. Une facture
 * sans échéance — le délai de paiement est un interrupteur, il s'éteint —
 * laisserait sinon « Voici votre facture F2026-0008, à régler avant le . »
 * chez le client.
 */
export const PASTILLES = [
  "[client]",
  "[document]",
  "[numero]",
  "[echeance]",
  "[autre-date]",
  "[lien]",
  "[validite]",
  "[entreprise]",
] as const;

/** Les trois documents qui partent chez le client, et rien d'autre. */
export const GENRES = ["devis", "facture", "passage"] as const;
export type GenreDocument = (typeof GENRES)[number];

/**
 * Ce qui entoure la phrase, et qui ne change pas d'un document à l'autre.
 *
 * **Écrite une fois pour les trois.** Le bonjour, la place du lien et la
 * signature sont les mêmes partout : les recopier trois fois ferait qu'un jour
 * l'un d'eux dirait « Bien à vous » et l'autre « Cordialement », sans que
 * personne ne l'ait décidé.
 */
function enveloppe(phrase: string, sousLeLien: string[] = []): string {
  return [
    "Bonjour [client],",
    "",
    phrase,
    // **Une ligne vide de chaque côté, et le lien SEUL sur la sienne.** Le patron,
    // le 10 août 2026 : *« le lien n'est pas cliquable, je suis obligé de le
    // copier »*. Collé sous une phrase, un lien est lu par beaucoup de messageries
    // comme la suite du paragraphe ; isolé, il redevient une adresse à leurs yeux.
    "",
    "[lien]",
    "",
    ...sousLeLien.flatMap((ligne) => [ligne, ""]),
    "Bien à vous,",
    "[entreprise]",
  ].join("\n");
}

/**
 * TROIS MESSAGES, UN PAR DOCUMENT — sa décision du 7 septembre 2026.
 *
 * *« En fait il faut faire deux messages par défaut, un pour devis et un pour
 * facture »*, puis, une fois le troisième document retrouvé : *« dans ce cas
 * faut faire 3 messages par défaut et garder le système un seul mot change »*.
 *
 * **Le texte est celui d'avant, mot pour mot** : les phrases sortent de
 * `phraseDuDocument`, qui les portait en dur. Rien n'est réécrit — ce qui
 * change, c'est qu'elles vivent maintenant dans SON modèle, donc qu'il peut
 * les modifier.
 *
 * **Le troisième document existe, et il a failli être oublié.** Le retour
 * d'intervention part avec ce même modèle (`composerMessageEntretien`) : à deux
 * messages, il serait resté sur le texte d'Atlas pendant que les deux autres
 * portaient la voix du patron. **Il s'appelait « compte rendu de passage »**
 * jusqu'au 8 septembre 2026 ; c'est LUI qui l'a renommé, et le nom d'écran est
 * le seul à avoir changé — les identifiants du code gardent « passage ».*
 */
export const MESSAGES_PAR_DEFAUT: Record<GenreDocument, string> = {
  // **Deux morceaux d'Atlas depuis le 29 septembre 2026**, et sa planche
  // `appli/lien-valable-45-jours.html`, A retenue. `[autre-date]` n'est posé
  // que si la case « Votre client peut proposer une autre date » est cochée :
  // la phrase était dans le texte, et le client la lisait case décochée.
  // `[validite]` dit jusqu'à quand le lien répond, et qu'ensuite il faudra
  // appeler.
  devis: enveloppe(
    "Voici votre [document]. Vous pouvez le consulter et choisir votre date " +
      "d'intervention.[autre-date] Tout se fait sur cette page :",
    ["[validite]"]
  ),
  facture: enveloppe(
    "Voici votre [document] [numero][echeance]. Vous pouvez la consulter et la " +
      "télécharger ici :"
  ),
  passage: enveloppe("Voici mon [document] après le passage chez vous :"),
};

/**
 * Le message d'un document tant qu'il n'a rien écrit.
 *
 * `null` en base veut dire « celui-ci » : recopier ce texte dans la colonne à
 * la création d'une entreprise l'y figerait, et le jour où l'on corrige une
 * virgule, les anciennes garderaient l'ancienne version sans que personne ne
 * s'en aperçoive.
 */
export function messageParDefaut(genre: GenreDocument): string {
  return MESSAGES_PAR_DEFAUT[genre];
}

/**
 * La borne. Un message est un message, pas une lettre.
 *
 * Tronquer serait pire que refuser ici — à l'inverse de la note de chantier :
 * un message coupé part QUAND MÊME, et c'est le client qui lit la moitié d'une
 * phrase. On refuse donc, et l'écran le dit avant l'enregistrement.
 */
export const MESSAGE_MAX = 2000;

/**
 * Pourquoi ce message ne peut pas être enregistré — ou `null` s'il le peut.
 *
 * **Rend une phrase, jamais une exception** : le message d'une exception levée
 * par une action serveur n'arrive jamais jusqu'au patron (`HANDOVER.md`,
 * piège 0 ter). Et c'est la MÊME fonction qui sert l'écran et le serveur : deux
 * règles pour un seul refus finiraient par diverger, et il verrait un bouton
 * allumé sur un message que le serveur rejette.
 */
export function refusDuMessage(modele: string, genre: GenreDocument): string | null {
  const texte = modele.trim();
  if (!texte) return "Écrivez votre message : il ne peut pas être vide.";
  if (modele.length > MESSAGE_MAX) {
    return `Votre message dépasse ${MESSAGE_MAX} caractères. Raccourcissez-le pour l'enregistrer.`;
  }
  /**
   * **LE MOT DU DOCUMENT NE SE RETIRE PAS — sa consigne du 7 septembre 2026 :**
   * *« le lien, les mots devis, facture et fiche client ne peuvent être
   * enlevés »*.
   *
   * Ce n'est pas de la mise en forme : les trois messages se ressemblent, et
   * celui qui perd son mot laisse le client deviner ce qu'il vient de recevoir
   * — un devis à signer, ou une facture à payer. On refuse, et on le dit.
   *
   * **Le refus est rendu AVANT celui du lien**, parce que c'est celui qu'il
   * verra en premier en effaçant le début de sa phrase.
   */
  if (!modele.includes("[document]")) {
    return (
      "Le mot du document est obligatoire : sans lui, votre client ne sait pas " +
      "s'il reçoit un devis, une facture ou un retour d'intervention. Reposez-le pour enregistrer."
    );
  }
  if (!modele.includes("[lien]")) {
    return (
      "Le lien est obligatoire : sans lui, votre client ne peut ni ouvrir son " +
      "document ni choisir sa date. Reposez-le pour enregistrer."
    );
  }
  /**
   * **LA DURÉE DU LIEN NE SE RETIRE PAS NON PLUS** — sa planche du 29 septembre
   * 2026 : elle reste *« même si vous avez réécrit votre message »*. Passé ce
   * délai le client ne peut plus répondre, et c'est le seul endroit où il
   * l'apprend avant de tomber sur « Ce lien n'est plus valable ».
   */
  if (genre === "devis" && !modele.includes("[validite]")) {
    return (
      "La durée du lien est obligatoire : sans elle, votre client ne sait pas " +
      "jusqu'à quand il peut répondre. Reposez-la pour enregistrer."
    );
  }
  return null;
}

/**
 * LA PHRASE « AUTRE DATE », AVEC SON ESPACE — ou rien.
 *
 * **Elle suit la case de l'envoi, jamais le texte.** Sa demande du 29 septembre
 * 2026 : *« vérifie vraiment que si je décoche la possibilité de laisser le
 * client me proposer une date, le message qu'il voit ne contient pas la
 * mention »*. Il la contenait : la phrase était écrite dans le modèle, et
 * aucun code ne savait qu'elle dépendait de la case. La page du devis, elle,
 * obéissait déjà (`formulaire.tsx`). L'espace de tête est dans la phrase, comme
 * la virgule de l'échéance : absente, elle ne laisse pas deux espaces.
 */
export function clauseAutreDate(autreDateAutorisee: boolean, sansDate = false): string {
  // **Sans date proposée, « aucune des dates proposées » parle de dates qui
  // n'existent pas** (sa planche du 8 décembre 2026) : la phrase d'avant, « et
  // choisir votre date d'intervention », dit déjà tout ce qu'il peut faire.
  return autreDateAutorisee && !sansDate
    ? " Et si aucune des dates proposées ne vous convient, vous pouvez en proposer une autre."
    : "";
}

/**
 * LA PROMESSE D'UN CHOIX DE DATE, telle que le message d'Atlas l'écrit.
 *
 * **Un devis parti sans date, interrupteur éteint, n'a aucune date à choisir**
 * (sa planche du 8 décembre 2026) : le message dit alors « Vous pouvez le
 * consulter et l'accepter. ». La phrase vit dans SON modèle depuis le
 * 7 septembre 2026 : elle ne se réécrit que si elle y est MOT POUR MOT, comme
 * l'a fait la migration 0115 pour la phrase « autre date ». Une phrase qu'il a
 * reformulée est à lui, et reste telle qu'il l'a écrite.
 *
 * Écarté : une pastille de plus (`[choix-date]`). Elle aurait figé ces mots en
 * doré dans l'écran où il écrit son message, et réécrit son texte en base,
 * pour un cas que cette phrase couvre déjà.
 */
const CHOIX_DE_LA_DATE = "et choisir votre date d'intervention.";

function sansChoixDeDate(modele: string): string {
  return modele.replace(CHOIX_DE_LA_DATE, "et l'accepter.");
}

/**
 * JUSQU'À QUAND LE LIEN RÉPOND, et ce qu'il faudra faire après.
 *
 * Sa décision du 29 septembre 2026 : *« garder 45 jours, mais sur le message
 * qu'il reçoit il faut préciser que le lien est valide 45 jours »*, avec la
 * date (A), puis *« faut dire que passé ce délai ils ne pourront plus prévenir
 * l'artisan via l'appli, il faudra l'appeler »*. Le nom de l'entreprise, et pas
 * « nous » ni « moi » : il vaut qu'on travaille seul ou non.
 *
 * `expireLe` est le jour où le lien meurt (« AAAA-MM-JJ »), lu sur l'envoi :
 * jamais recalculé ici, sinon une relance dirait une autre date que le lien.
 */
export function clauseValidite(expireLe: string, entreprise: string, aujourdHui: Date = new Date()): string {
  return (
    `Ce lien est valable ${VALIDITE_LIEN_JOURS} jours, jusqu'au ${jourLisible(expireLe, aujourdHui)}. ` +
    `Passé ce délai, vous ne pourrez plus répondre depuis ce lien : il faudra appeler ${entreprise}.`
  );
}

/**
 * LE MOT QUI NOMME LE DOCUMENT — ce qu'Atlas pose à la place de `[document]`.
 *
 * **Un mot, plus une phrase, depuis le 7 septembre 2026.** La phrase entière
 * vivait ici et s'imposait à son message ; elle est passée dans les modèles
 * (`MESSAGES_PAR_DEFAUT`), où elle se modifie. Ne reste que ce qui ne peut pas
 * être écrit d'avance parce qu'il change d'un envoi à l'autre.
 *
 * **« retour d'intervention », et c'est SON mot.** C'est celui du produit
 * entier — l'écran des Terminés, le planning, la fiche : *« ils se retrouveront
 * dans la catégorie retour d'intervention »*. Le mot rendu au client est donc
 * celui qu'il emploie lui-même, et renommer se déciderait d'un bloc plutôt que
 * de se glisser ici.
 *
 * *(Ce commentaire annonçait « compte rendu » alors que la ligne rend autre
 * chose depuis le 9 septembre 2026. Une documentation qui contredit son code
 * est pire qu'absente : on s'y fie encore — `CLAUDE.md` §1.)*
 */
export function motDuDocument(genre: GenreDocument): string {
  if (genre === "devis") return "devis";
  if (genre === "facture") return "facture";
  return "retour d'intervention";
}

/**
 * L'échéance AVEC SES MOTS — « , à régler avant le 21 septembre », ou rien.
 *
 * **Elle emporte sa ponctuation, et c'est la seule façon sûre.** Le délai de
 * paiement est un interrupteur : éteint, il n'y a pas d'échéance. Une pastille
 * qui ne rendrait que la date laisserait alors « Voici votre facture F2026-0008,
 * à régler avant le . » dans la boîte du client — une phrase cassée, sur le seul
 * document qu'il faut lire sans hésiter.
 */
export function clauseEcheance(echeanceLisible?: string | null): string {
  return echeanceLisible ? `, à régler avant le ${echeanceLisible}` : "";
}

/**
 * Le message final, pastilles remplacées.
 *
 * **Une seule fonction pour l'aperçu et pour l'envoi.** L'écran des réglages
 * montre ce que le client recevra en appelant celle-ci ; s'il en avait une
 * copie, l'aperçu et le vrai message finiraient par ne plus dire la même chose
 * — et c'est le second que le client lit (`CLAUDE.md` §3).
 */
export function rendreMessage(
  modele: string,
  valeurs: {
    client: string;
    /** Le mot du document : « devis », « facture », « retour d'intervention ». */
    document: string;
    /** Le numéro du document. Vide quand il n'y en a pas encore. */
    numero?: string;
    /** L'échéance AVEC ses mots, ou vide (voir `clauseEcheance`). */
    echeance?: string;
    /** La phrase « autre date » AVEC son espace, ou vide (voir `clauseAutreDate`). */
    autreDate?: string;
    lien: string;
    /** Jusqu'à quand le lien répond (voir `clauseValidite`), ou vide hors devis. */
    validite?: string;
    entreprise: string;
  }
): string {
  const rendu = modele
    .replace(/\[client\]/g, valeurs.client)
    .replace(/\[document\]/g, valeurs.document)
    .replace(/\[numero\]/g, valeurs.numero ?? "")
    .replace(/\[echeance\]/g, valeurs.echeance ?? "")
    .replace(/\[autre-date\]/g, valeurs.autreDate ?? "")
    .replace(/\[lien\]/g, valeurs.lien)
    .replace(/\[validite\]/g, valeurs.validite ?? "")
    .replace(/\[entreprise\]/g, valeurs.entreprise);

  // **UN CLIENT SANS NOM NE DOIT PAS DONNER « Bonjour , ».**
  //
  // Il arrive : un chantier créé au vol, un client nommé plus tard. Le message
  // par défaut écrit « Bonjour [client], » — la virgule est à lui, pas à nous.
  // Une pastille vide laisse donc une espace orpheline devant elle, et c'est le
  // client qui la lit.
  //
  // **Le nettoyage ne s'applique QUE dans ce cas**, et c'est important : le
  // français met une espace insécable devant « ; », « : », « ! » et « ? », et
  // rogner à tout coup abîmerait ce qu'il a tapé lui-même.
  if (valeurs.client === "") return rendu.replace(/[ \t]+,/g, ",").replace(/[ \t]{2,}/g, " ");
  return rendu;
}

/** « Bonjour Mr. Martins, », ou « Bonjour, » quand on ne sait pas son nom. */
function nommer(clientNom: string, clientCivilite?: CiviliteChoisie): string {
  // **La civilité vient de `src/lib/civilite.ts`** — la même qui nomme le client
  // sur l'écran du devis. La recopier ici ferait dire « Mr. Martins » à l'écran
  // et « Martins » dans le message que le client reçoit, c'est-à-dire au seul
  // endroit qui compte (le patron, le 13 août 2026).
  return clientNom.trim() ? avecCivilite(clientNom, clientCivilite) : "";
}

/** Ce que l'envoi d'un devis a fixé et que son message dit : le jour où le lien meurt, et la case « autre date ». */
export type EnvoiDuDevis = {
  /** « AAAA-MM-JJ », le jour de `expire_at`. */
  expireLe: string;
  autreDateAutorisee: boolean;
  /**
   * Parti sans date proposée (`partiSansDate`, 8 décembre 2026). **Obligatoire,
   * comme la case** : absent, le message promettrait « les dates proposées » à
   * un client qui n'en a reçu aucune.
   */
  sansDate: boolean;
};

/**
 * Compose le message remettant le devis au client.
 *
 * Volontairement sobre et sans engagement commercial : ce texte part au nom du
 * patron, et rien de ce qu'il n'aurait pas écrit lui-même n'y figure. Aucun
 * prix n'y est répété — il est dans le devis, et deux endroits finiraient par
 * se contredire.
 */
export function composerMessageClient(params: {
  clientNom: string;
  /** Ce qu'il a choisi. Absent : la règle d'avant le 13 août 2026 s'applique. */
  clientCivilite?: CiviliteChoisie;
  entrepriseNom: string;
  lien: string;
  /** Le numéro du devis, quand il en porte un. */
  numeroDevis?: string | null;
  /** SON message de devis, s'il en a écrit un. Absent : celui d'Atlas. */
  modele?: string | null;
  /**
   * Ce que l'envoi a fixé, et que le message doit dire tel quel. **Obligatoire** :
   * c'est son absence qui laissait partir la phrase « autre date » case
   * décochée (29 septembre 2026).
   */
  envoi: EnvoiDuDevis;
}): MessageClient {
  const { clientNom, clientCivilite, entrepriseNom, numeroDevis, lien, modele, envoi } = params;
  const sien = modele?.trim() || MESSAGES_PAR_DEFAUT.devis;
  return {
    // **L'objet ne se règle pas, et c'est délibéré.** Il ne se lit que par
    // courriel — jamais par SMS —, il doit rester reconnaissable dans une boîte
    // de réception, et un objet vide ou trompeur envoie le message aux
    // indésirables. Ce qu'il écrit, c'est le corps.
    objet: `Votre devis de ${entrepriseNom}`,
    corps: rendreMessage(envoi.sansDate && !envoi.autreDateAutorisee ? sansChoixDeDate(sien) : sien, {
      client: nommer(clientNom, clientCivilite),
      document: motDuDocument("devis"),
      numero: numeroDevis ?? "",
      autreDate: clauseAutreDate(envoi.autreDateAutorisee, envoi.sansDate),
      lien,
      validite: clauseValidite(envoi.expireLe, entrepriseNom),
      entreprise: entrepriseNom,
    }),
  };
}

/**
 * Compose le message remettant la FACTURE au client.
 *
 * Même sobriété que pour le devis, et pour la même raison : ce texte part au
 * nom du patron. Le montant n'y est pas répété — il est sur la facture, et deux
 * endroits finiraient par se contredire. L'échéance, si — c'est la seule chose
 * que le client doit savoir sans ouvrir la pièce jointe.
 */
export function composerMessageFacture(params: {
  clientNom: string;
  clientCivilite?: CiviliteChoisie;
  entrepriseNom: string;
  numeroFacture: string;
  echeanceLisible?: string | null;
  lien: string;
  modele?: string | null;
  /**
   * L'exemplaire acquitté (sa demande du 23 octobre 2026) : « Voici votre
   * facture F2026-000028 acquittée. » Le mot suit le numéro, dans son modèle
   * comme dans celui d'Atlas, et l'échéance se tait : rien n'est plus à régler.
   */
  acquittee?: boolean;
}): MessageClient {
  const { clientNom, clientCivilite, entrepriseNom, numeroFacture, echeanceLisible, lien, modele, acquittee } =
    params;
  const numero = acquittee ? `${numeroFacture} acquittée` : numeroFacture;
  return {
    objet: `Votre facture ${numero}, ${entrepriseNom}`,
    corps: rendreMessage(modele?.trim() || MESSAGES_PAR_DEFAUT.facture, {
      client: nommer(clientNom, clientCivilite),
      document: motDuDocument("facture"),
      numero,
      // **L'échéance entre dans la phrase, avant le lien**, et elle emporte ses
      // mots : sans échéance, la clause disparaît en entier plutôt que de
      // laisser « à régler avant le . » chez le client.
      echeance: clauseEcheance(acquittee ? null : echeanceLisible),
      lien,
      entreprise: entrepriseNom,
    }),
  };
}

/**
 * Compose le message remettant la FACTURE D'ACOMPTE (migration 0256) : elle
 * part par le même geste que la facture (sa décision du 22 décembre 2026,
 * « par le même chemin qu'une facture normale »), sur un lien à elle, puisqu'elle
 * naît avant la facture des travaux. Pas de modèle réglable, comme l'avoir.
 */
export function composerMessageFactureDAcompte(params: {
  clientNom: string;
  clientCivilite?: CiviliteChoisie;
  entrepriseNom: string;
  numero: string;
  /** Son devis, ou sans devis les travaux (migration 0274), comme son papier. */
  paie: ObjetDeLAcompte;
  lien: string;
}): MessageClient {
  const { clientNom, clientCivilite, entrepriseNom, numero, paie, lien } = params;
  const surQuoi = paie.devis !== null ? `le ${objetDeLaFactureDAcompte(paie)}` : `les travaux : ${objetDeLaFactureDAcompte(paie)}`;
  return {
    objet: `Votre facture d'acompte ${numero} de ${entrepriseNom}`,
    corps: rendreMessage(
      enveloppe(
        `Voici votre facture d'acompte [numero], pour l'acompte reçu sur ${surQuoi}. ` +
          "Vous pouvez la consulter et la télécharger ici :"
      ),
      {
        client: nommer(clientNom, clientCivilite),
        document: "facture d'acompte",
        numero,
        lien,
        entreprise: entrepriseNom,
      }
    ),
  };
}

/**
 * Compose le message remettant l'AVOIR au client — sa question du 24 septembre
 * 2026 : *« lorsque j'envoie l'avoir, ça fait comme pour envoyer un devis, ça
 * ouvre soit les SMS soit les mails ? »*
 *
 * **Le lien est celui de la FACTURE**, et c'est délibéré : l'avoir corrige une
 * facture, le client la retrouve donc là où il l'a déjà ouverte, avec l'avoir
 * posé dessous. Un second système de liens publics serait une seconde porte à
 * garder, pour un document qu'il dit lui-même « hyper rare ».
 *
 * **Pas de modèle réglable** : les trois messages qu'il écrit (devis, facture,
 * retour d'intervention) vivent dans ses réglages ; un quatrième pour une pièce
 * aussi rare ajouterait une case que personne ne remplira. Le texte d'Atlas suit
 * la même enveloppe que les trois autres, donc la même voix.
 */
export function composerMessageAvoir(params: {
  clientNom: string;
  clientCivilite?: CiviliteChoisie;
  entrepriseNom: string;
  numeroAvoir: string;
  numeroFacture: string;
  lien: string;
}): MessageClient {
  const { clientNom, clientCivilite, entrepriseNom, numeroAvoir, numeroFacture, lien } = params;
  return {
    objet: `Votre avoir ${numeroAvoir} de ${entrepriseNom}`,
    corps: rendreMessage(
      enveloppe(
        `Voici votre avoir [numero], qui rectifie la facture ${numeroFacture}. ` +
          "Vous pouvez le consulter et le télécharger ici :"
      ),
      {
        client: nommer(clientNom, clientCivilite),
        document: "avoir",
        numero: numeroAvoir,
        lien,
        entreprise: entrepriseNom,
      }
    ),
  };
}

/**
 * Compose le message remettant le compte rendu de passage au client.
 *
 * **Même forme que le devis et la facture, et c'est le sujet.** Un client
 * abordé « Bonjour Mr. Martins » sur son devis et « Bonjour Martins » sur son
 * compte rendu douterait que les deux viennent du même artisan. Le lien reste
 * seul sur sa ligne, entre deux lignes vides — sans quoi les messageries ne le
 * rendent pas cliquable (payé le 10 août 2026).
 *
 * **Aucun prix, aucune facture évoquée.** Un compte rendu de passage dit ce qui
 * a été fait, rien d'autre : mêler les deux ferait lire une relance là où il
 * n'y en a pas.
 */
export function composerMessageEntretien(params: {
  clientNom: string;
  clientCivilite?: CiviliteChoisie;
  entrepriseNom: string;
  lien: string;
  modele?: string | null;
  /**
   * La facture du passage, quand son contrat d'entretien l'envoie AVEC le
   * compte rendu (26 septembre 2026). **Elle s'ajoute en fin de message**, le
   * lien seul sur sa ligne comme l'autre : son modèle à lui reste intact, et
   * « aucune facture évoquée » reste vrai de tout compte rendu qui n'en porte
   * pas.
   */
  lienFacture?: string | null;
}): MessageClient {
  const { clientNom, clientCivilite, entrepriseNom, lien, modele, lienFacture } = params;
  const corps = rendreMessage(modele?.trim() || MESSAGES_PAR_DEFAUT.passage, {
    client: nommer(clientNom, clientCivilite),
    document: motDuDocument("passage"),
    lien,
    entreprise: entrepriseNom,
  });
  return {
    objet: lienFacture ? `Retour d'intervention et facture de ${entrepriseNom}` : `Retour d'intervention de ${entrepriseNom}`,
    corps: lienFacture ? `${corps}\n\nVotre facture pour ce passage :\n\n${lienFacture}\n` : corps,
  };
}

/**
 * Le message qui porte le CONTRAT D'ENTRETIEN (26 septembre 2026).
 *
 * **Même enveloppe que les trois autres** : le bonjour, le lien seul sur sa
 * ligne, la signature. **Pas encore de modèle à lui dans les Réglages** : les
 * trois messages modifiables sont ceux qu'il a décidés le 7 septembre, et en
 * ajouter un quatrième à l'écran des réglages se lui demande (`TODO.md`).
 */
export function composerMessageContrat(params: {
  clientNom: string;
  clientCivilite?: CiviliteChoisie;
  entrepriseNom: string;
  lien: string;
}): MessageClient {
  const { clientNom, clientCivilite, entrepriseNom, lien } = params;
  return {
    objet: `Contrat d'entretien de ${entrepriseNom}`,
    corps: rendreMessage(
      enveloppe("Voici votre contrat d'entretien. Vous pouvez le lire, le télécharger et l'accepter sur cette page :"),
      { client: nommer(clientNom, clientCivilite), document: "contrat d'entretien", lien, entreprise: entrepriseNom }
    ),
  };
}

/**
 * Le message des DATES DU MOIS d'un contrat (planche 130) : un seul lien pour
 * tous les passages du mois. `duMois` vaut « d'octobre », « de novembre ».
 */
export function composerMessageDatesDuMois(params: {
  clientNom: string;
  clientCivilite?: CiviliteChoisie;
  entrepriseNom: string;
  duMois: string;
  lien: string;
}): MessageClient {
  const { clientNom, clientCivilite, entrepriseNom, duMois, lien } = params;
  return {
    objet: `Vos passages ${duMois}`,
    corps: rendreMessage(
      enveloppe(`Voici les dates de vos passages ${duMois}. Vous pouvez les valider sur cette page :`),
      { client: nommer(clientNom, clientCivilite), document: "dates de passage", lien, entreprise: entrepriseNom }
    ),
  };
}

/**
 * Le message qui DEMANDE SON ACCORD pour commencer avant la fin de son délai
 * de rétractation (sa planche du 8 décembre 2026, mot pour mot).
 *
 * **Même enveloppe que les autres** : le bonjour, le lien seul sur sa ligne,
 * la signature. Pas de modèle à lui dans les Réglages : ses trois messages
 * modifiables sont ceux qu'il a décidés le 7 septembre, et un quatrième se
 * lui demande, comme pour le contrat (`TODO.md`).
 *
 * `jour` en toutes lettres, « jeudi 10 décembre » : c'est la date que sa page
 * redira, et celle qu'elle confirme.
 */
export function composerMessageAccord(params: {
  clientNom: string;
  clientCivilite?: CiviliteChoisie;
  entrepriseNom: string;
  jour: string;
  lien: string;
}): MessageClient {
  const { clientNom, clientCivilite, entrepriseNom, jour, lien } = params;
  return {
    objet: `Début de vos travaux avec ${entrepriseNom}`,
    corps: rendreMessage(
      enveloppe(
        `Je peux commencer vos travaux le ${jourLisible(jour)}, avant la fin de votre délai de rétractation. ` +
          "Si cela vous convient, confirmez-le sur cette page :"
      ),
      { client: nommer(clientNom, clientCivilite), document: "devis", lien, entreprise: entrepriseNom }
    ),
  };
}

/**
 * Adresse `mailto:`, `sms:` ou `whatsapp:` ouvrant l'application du patron, message prêt.
 *
 * Le destinataire peut manquer : le message s'ouvre alors sans lui plutôt que
 * de ne pas s'ouvrir du tout — le patron le complète, il connaît son client.
 *
 * `sms:` porte le corps dans `body`, avec un point-virgule avant le `?` sur
 * iOS. La forme `?&body=` est celle qui fonctionne des deux côtés : sans elle,
 * iOS ouvre bien Messages mais laisse le texte de côté, et le patron envoie un
 * SMS vide sans s'en apercevoir.
 */
export function lienTransmission(params: {
  canal: CanalClient;
  destinataire: string | null;
  message: MessageClient;
}): string {
  const { canal, destinataire, message } = params;
  const cible = destinataire?.trim() ?? "";

  if (canal === "sms") {
    // Le numéro est saisi à la main sur la fiche du client, donc espacé :
    // « 06 12 34 56 78 » — c'est même la forme que propose le champ. Laissé
    // tel quel, chaque espace part en %20 dans l'adresse et l'application de
    // messagerie n'y reconnaît plus un numéro : elle ouvre un message SANS
    // destinataire, sans rien signaler. Le patron le découvre dans Messages,
    // c'est-à-dire trop tard.
    //
    // L'objet, lui, n'existe pas en SMS : tout tient dans le corps.
    const numero = cible.replace(/[\s.()-]/g, "");
    return `sms:${numero}?&body=${encodeURIComponent(message.corps)}`;
  }

  if (canal === "whatsapp") {
    // **Le schéma de l'application, comme `sms:`** : WhatsApp s'ouvre et la
    // page de Cause reste où elle est. `wa.me`, touché pour lui, remplacerait
    // la page de Cause par celle de WhatsApp. Le numéro passe en international
    // (`numeroInternational`) ; illisible, il est omis, et WhatsApp demande le
    // contact, le message prêt. Pas d'objet, comme en SMS.
    const numero = numeroInternational(cible);
    const texte = `text=${encodeURIComponent(message.corps)}`;
    return numero ? `whatsapp://send?phone=${numero}&${texte}` : `whatsapp://send?${texte}`;
  }

  return (
    `mailto:${encodeURIComponent(cible)}` +
    `?subject=${encodeURIComponent(message.objet)}` +
    `&body=${encodeURIComponent(message.corps)}`
  );
}

/**
 * Par quel canal joindre ce client — **sans jamais en inventer un**.
 *
 * **Écrit le 20 août 2026, après son défaut** : *« sur la fiche client j'ai
 * choisi d'envoyer le devis par email […] c'est l'application SMS qui s'est
 * ouverte »*. La cause principale était ailleurs (deux sources pour un même
 * canal, voir `DevisCompletClient`), mais les écrans portaient aussi un
 * `?? "sms"` écrit à la main : un client qui n'a QU'UNE adresse e-mail et
 * aucun canal convenu se voyait proposer un SMS, vers un numéro qui n'existe
 * pas.
 *
 * L'ordre, et il n'a rien d'arbitraire :
 *
 *   1. **le canal convenu**, si la coordonnée correspondante existe — c'est un
 *      accord avec la personne, il prime sur toute déduction ;
 *   2. **la seule coordonnée renseignée**, s'il n'y en a qu'une — deviner est
 *      ici sans risque, il n'existe pas d'autre chemin ;
 *   3. sinon **`null`** : on ne sait pas, et on le dit. L'envoi est de toute
 *      façon bloqué en amont tant qu'aucun canal n'est convenu
 *      (`preparerEnvoi`, blocage « canal_absent »).
 *
 * La création du chantier, la facture et la fiche d'un passage proposent un
 * canal même quand les deux existent : `canalDevine`, bâti sur celle-ci.
 */
export function canalPourJoindre(client: {
  canal?: CanalClient | null;
  telephone?: string | null;
  email?: string | null;
}): CanalClient | null {
  const aTelephone = Boolean(client.telephone?.trim());
  const aEmail = Boolean(client.email?.trim());
  if (client.canal && parTelephone(client.canal) && aTelephone) return client.canal;
  if (client.canal === "email" && aEmail) return "email";
  if (aTelephone && !aEmail) return "sms";
  if (aEmail && !aTelephone) return "email";
  return null;
}

/**
 * Le canal à proposer d'office sur une fiche : celui de `canalPourJoindre`,
 * et quand le client a un téléphone et un e-mail, le portable ; **un fixe ne
 * reçoit pas de SMS** (`genreDuNumero`), l'e-mail passe devant. Depuis le
 * 30 décembre 2026, le SIRET d'une mairie pose son standard et son e-mail
 * (`contactALAnnuaire`), et « un téléphone, donc SMS » envoyait son devis
 * vers le standard (`docs/lot-siret-remplit-tout.md`). La création du
 * chantier, la facture et la fiche d'un passage en avaient chacune leur copie.
 */
export function canalDevine(client: { telephone?: string | null; email?: string | null }): CanalClient | null {
  const joint = canalPourJoindre(client);
  if (joint || !client.telephone?.trim()) return joint;
  return genreDuNumero(client.telephone) === "fixe" ? "email" : "sms";
}
