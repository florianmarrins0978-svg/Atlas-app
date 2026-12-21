/**
 * LES NOTIFICATIONS SUR LE TÉLÉPHONE, en règles pures (sa planche du
 * 8 décembre 2026, `appli/soignee/notifications-telephone.html`, choisie le 9).
 *
 * **Aucun SMS, ni ici ni ailleurs** : sa décision du 9 décembre 2026, *« il faut
 * mettre qu'un bouton pour notification, pas pour SMS. Je veux pas qu'ils
 * reçoivent des SMS »*. Ce qui part, c'est une notification du navigateur
 * (Web Push), gratuite : Apple et Google l'acheminent sans frais.
 *
 * Ce fichier décide ; `src/server/notifications/` envoie, et l'écran
 * « Réglages › Notifications » montre. Rien ici ne parle à la base ni au réseau.
 */
import { FUSEAU_DU_PATRON } from "./jour";
import { delaiDuRappel, type ReglagesRappels } from "./rappels";

/**
 * Ce qui peut sonner, un nom par ligne de l'écran : les quatre rappels réglables
 * et les deux alertes toujours signalées. **Les noms des rappels sont ceux de
 * `GenreRappel`** : la tournée qui les pousse les lit tels quels.
 */
export const TYPES_TELEPHONE = [
  "chantier-sans-devis",
  "devis-sans-reponse",
  "chantier-non-facture",
  "facture-impayee",
  "reponse-devis",
  "devis-caduc",
] as const;

export type TypeTelephone = (typeof TYPES_TELEPHONE)[number];

/**
 * **Par défaut, seules les réponses de clients sonnent** (décidé avec la
 * planche) : les rappels restent sur l'accueil, sinon le téléphone sonnerait
 * chaque matin pour des devis qui tardent. Le même défaut est écrit dans la
 * migration 0223 ; `test-notifications-telephone.ts` tient les deux ensemble.
 */
export const TELEPHONE_PAR_DEFAUT: readonly TypeTelephone[] = ["reponse-devis"];

export function estTypeTelephone(valeur: unknown): valeur is TypeTelephone {
  return typeof valeur === "string" && (TYPES_TELEPHONE as readonly string[]).includes(valeur);
}

/**
 * Ce qu'on garde d'un choix venu de l'écran : les seuls noms connus, une fois
 * chacun, dans l'ordre de l'écran. Un nom inconnu se tait au lieu de faire
 * échouer l'écriture : il ne peut venir que d'une page plus vieille ou plus
 * jeune que le serveur, et refuser tout le choix pour lui perdrait les autres.
 */
export function choixRecevable(brut: unknown): TypeTelephone[] {
  if (!Array.isArray(brut)) return [...TELEPHONE_PAR_DEFAUT];
  const voulus = new Set(brut.filter(estTypeTelephone));
  return TYPES_TELEPHONE.filter((t) => voulus.has(t));
}

/**
 * LES SERVICES DE NOTIFICATION RECONNUS, et eux seuls.
 *
 * **C'est une barrière de sécurité, pas une préférence.** L'adresse d'un
 * abonnement vient du navigateur, donc de quiconque tient une session : sans
 * cette liste, il suffirait d'inscrire `http://169.254.169.254/…` ou l'adresse
 * d'un service interne pour que le serveur de Cause y envoie des requêtes à sa
 * place, à chaque réponse de client. Seuls les acheminements d'Apple, de
 * Google, de Mozilla et de Microsoft sont joignables, en HTTPS, sur leur port
 * ordinaire.
 */
const HOTES_RECONNUS: readonly RegExp[] = [
  /^web\.push\.apple\.com$/,
  /^[a-z0-9-]+\.push\.apple\.com$/,
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
];

/** La longueur au-delà de laquelle une adresse n'est plus celle d'un service. */
const LONGUEUR_MAX_ADRESSE = 2048;

export function serviceDeNotificationReconnu(adresse: string): boolean {
  if (typeof adresse !== "string" || adresse.length === 0 || adresse.length > LONGUEUR_MAX_ADRESSE) return false;
  let url: URL;
  try {
    url = new URL(adresse);
  } catch {
    // Une adresse qui ne se lit pas n'est pas un service : refusée, pas réparée.
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.port !== "" && url.port !== "443") return false;
  if (url.username !== "" || url.password !== "") return false;
  return HOTES_RECONNUS.some((motif) => motif.test(url.hostname));
}

/** Un abonnement tel que le serveur le garde : l'adresse et les deux clés du navigateur. */
export type AbonnementTelephone = { endpoint: string; p256dh: string; auth: string };

/**
 * Ce que le navigateur rend (`PushSubscription.toJSON()`), relu avant d'être
 * gardé : une adresse reconnue, une clé publique P-256 non compressée
 * (65 octets, commençant par 0x04) et un secret de 16 octets. Le reste ne se
 * garde pas : un abonnement faux ne recevrait jamais rien, et l'écran dirait
 * « Activé » sur un téléphone qui ne sonnera pas.
 */
export function abonnementRecevable(brut: unknown): AbonnementTelephone | null {
  if (!brut || typeof brut !== "object") return null;
  const { endpoint, keys } = brut as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof endpoint !== "string" || !serviceDeNotificationReconnu(endpoint)) return null;
  if (!keys || typeof keys !== "object") return null;
  const { p256dh, auth } = keys;
  if (typeof p256dh !== "string" || typeof auth !== "string") return null;
  const cle = octetsBase64Url(p256dh);
  const secret = octetsBase64Url(auth);
  if (!cle || cle.length !== 65 || cle[0] !== 0x04) return null;
  if (!secret || secret.length !== 16) return null;
  return { endpoint, p256dh, auth };
}

function octetsBase64Url(texte: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(texte)) return null;
  const b64 = texte.replace(/-/g, "+").replace(/_/g, "/");
  try {
    const brut = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    return Uint8Array.from(brut, (c) => c.charCodeAt(0));
  } catch {
    // Un texte qui ne se décode pas n'est pas une clé : la même réponse que
    // pour une longueur fausse.
    return null;
  }
}

/**
 * LES HEURES OÙ LA TOURNÉE DES RAPPELS SONNE, à l'heure du patron : un
 * réglage de l'entreprise, 8 h à 20 h par défaut (sa demande du 16 décembre
 * 2026, *« comme ça eux ils choisiront. Sinon par défaut tu peux laisser
 * 20h 8h »*).
 *
 * Une réponse de client sonne à l'instant, quelle que soit l'heure : c'est une
 * nouvelle, et c'est lui qui a choisi de la recevoir. Un rappel, lui, décrit
 * une situation qui dure depuis des jours ; le réveiller à trois heures pour
 * un devis qui tarde serait la meilleure façon de lui faire tout couper. Le
 * lien de devis expiré passe par la même tournée : il attend les mêmes heures.
 *
 * **Aucune limite** : sa décision du 20 décembre 2026, devant la planche,
 * *« je veux pas de limite de temps pour les rappels, les utilisateurs
 * choisiront d'eux même »*. Une boulangère se lève à 4 h, un dépanneur
 * travaille la nuit : une fin avant le début franchit minuit, et une fin égale
 * au début, c'est toute la journée.
 */
export type HeuresDesRappels = { debut: number; fin: number };

export const HEURES_DES_RAPPELS_PAR_DEFAUT: HeuresDesRappels = { debut: 8, fin: 20 };

export function heureDePousserLesRappels(maintenant: Date, heures: HeuresDesRappels): boolean {
  // **La seule part « heure », jamais le texte entier** : en français, l'heure
  // seule s'écrit « 08 h », que `Number` lit comme NaN, et la tournée ne
  // sonnait alors jamais (attrapé par `test-notifications-telephone.ts`).
  const heure = Number(
    new Intl.DateTimeFormat("fr-FR", { timeZone: FUSEAU_DU_PATRON, hour: "numeric", hourCycle: "h23" })
      .formatToParts(maintenant)
      .find((p) => p.type === "hour")?.value
  );
  return heureOuverte(heure, heures);
}

/** La tournée sonne-t-elle à cette heure du jour (0 à 23) ? */
function heureOuverte(heure: number, { debut, fin }: HeuresDesRappels): boolean {
  // Une fin égale au début tombe dans la seconde branche, vraie à toute heure :
  // toute la journée, sans cas à part.
  return debut < fin ? heure >= debut && heure < fin : heure >= debut || heure < fin;
}

/**
 * Aucune heure où ils attendent : l'écran dit « Toute la journée. ».
 *
 * **Lu dans la règle même**, heure par heure, et pas récrit à côté
 * (`debut === fin` dans l'écran) : si la règle change, la phrase suit.
 */
export function sonnentToutLeJour(heures: HeuresDesRappels): boolean {
  return Array.from({ length: 24 }, (_, h) => h).every((h) => heureOuverte(h, heures));
}

/** Une heure de 0 à 23, entière. */
function heureRecevable(brut: unknown): brut is number {
  return typeof brut === "number" && Number.isInteger(brut) && brut >= 0 && brut <= 23;
}

/** Les heures venues de l'écran, ou `null` : rien d'autre ne s'enregistre. */
export function heuresRecevables(brut: unknown): HeuresDesRappels | null {
  if (typeof brut !== "object" || brut === null) return null;
  const { debut, fin } = brut as Record<string, unknown>;
  return heureRecevable(debut) && heureRecevable(fin) ? { debut, fin } : null;
}

/** Une heure plus tôt ou plus tard : après 23 h vient 0 h, avant 0 h, 23 h. */
export function heureVoisine(heure: number, pas: 1 | -1): number {
  return (heure + pas + 24) % 24;
}

/**
 * La tournée a-t-elle quelque chose à faire sonner ? Un rappel allumé dont la
 * notification est choisie, ou le lien de devis expiré. Sinon les heures ne
 * règlent rien, et leur ligne s'efface de l'écran comme le délai d'un rappel
 * éteint : la laisser inviterait à régler ce qui ne sonne pas.
 *
 * **Le lien expiré seul suffit à la faire paraître**, ce que sa planche ne
 * montrait pas : sa décision du 21 décembre 2026, devant cet écart, *« Laisse
 * la »*. Sans elle, des heures qu'il ne voit pas retiendraient ce lien.
 */
export function laTourneeSonne(reglages: ReglagesRappels, choix: readonly TypeTelephone[]): boolean {
  return choix.some((type) => {
    if (type === "devis-caduc") return true;
    if (type === "reponse-devis") return false;
    return delaiDuRappel(type, reglages) !== null;
  });
}

/** Ce que le téléphone affiche : un titre, une ligne, et où l'ouvrir. */
export type MessageTelephone = { titre: string; corps: string; lien: string };

/**
 * Une carte de l'accueil, dite sur l'écran verrouillé.
 *
 * **Le titre de la carte, le chantier et le client, jamais le message du
 * client** (décidé avec la planche) : l'écran verrouillé se lit par-dessus
 * l'épaule, et ce que le client a écrit ne regarde que lui. Le titre vient de
 * la carte elle-même (`src/lib/cartes-de-l-accueil.ts`) : le téléphone et
 * l'accueil disent le même mot.
 *
 * **Le toucher ouvre l'accueil**, où la carte est en tête : c'est là que se
 * trouvent « J'ai vu » et la suite, et une notification qui mènerait plus loin
 * laisserait la carte non lue derrière elle.
 */
export function messageDeLaCarte(carte: { titre: string; chantierNom: string }, clientNom: string | null): MessageTelephone {
  const chantier = carte.chantierNom.trim();
  const client = clientNom?.trim() ?? "";
  // Un chantier qui porte déjà le nom du client ne le redit pas.
  const corps = client && client !== chantier ? `${chantier}, ${client}.` : `${chantier}.`;
  return { titre: carte.titre, corps, lien: "/" };
}

/**
 * Plusieurs rappels nés dans la même tournée : UNE notification, pas dix.
 *
 * Allumer un rappel sur une entreprise qui a douze devis qui tardent ferait
 * sinon sonner douze fois de suite. Un seul : ses mots à lui ; plusieurs : leur
 * nombre, et les deux premiers chantiers.
 */
export function messageDesRappels(messages: readonly MessageTelephone[]): MessageTelephone | null {
  if (messages.length === 0) return null;
  if (messages.length === 1) return messages[0];
  const noms = messages.map((m) => m.corps.replace(/\.$/, ""));
  const reste = noms.length - 2;
  const corps =
    reste > 0
      ? `${noms[0]} ; ${noms[1]} ; et ${reste} autre${reste > 1 ? "s" : ""}.`
      : `${noms[0]} ; ${noms[1]}.`;
  return { titre: `${messages.length} rappels`, corps, lien: "/" };
}

/**
 * Ce que la tournée pousse, et ce qu'elle oublie.
 *
 * **Un rappel sonne une fois, quand il apparaît.** La tournée passe toutes les
 * heures : sans mémoire, le même devis qui tarde sonnerait douze fois par jour.
 * La mémoire est `notifications_poussees`, une ligne par rappel poussé.
 *
 * **Un rappel qui disparaît est oublié** (`perimees`) : s'il revient, après un
 * « J'ai vu » qui l'a fait taire ou un nouvel envoi, il sonne de nouveau, comme
 * sa carte revient sur l'accueil.
 *
 * **La facture impayée seule se redit**, au rythme qu'il a réglé (« Puis me le
 * redire ») : c'est le seul rappel qui peut durer des mois.
 */
export function aPousser(params: {
  courantes: readonly { cle: string; type: TypeTelephone }[];
  dejaPoussees: ReadonlyMap<string, Date>;
  maintenant: Date;
  rythmeFactureJours: number;
}): { nouvelles: string[]; perimees: string[] } {
  const { courantes, dejaPoussees, maintenant, rythmeFactureJours } = params;
  const presentes = new Set(courantes.map((c) => c.cle));
  const nouvelles = courantes
    .filter((c) => {
      const le = dejaPoussees.get(c.cle);
      if (!le) return true;
      if (c.type !== "facture-impayee") return false;
      return maintenant.getTime() - le.getTime() >= rythmeFactureJours * 24 * 60 * 60 * 1000;
    })
    .map((c) => c.cle);
  const perimees = [...dejaPoussees.keys()].filter((cle) => !presentes.has(cle));
  return { nouvelles, perimees };
}

/** La notification d'essai, mot pour mot celle de la planche. */
export const MESSAGE_D_ESSAI: MessageTelephone = {
  titre: "Essai",
  corps: "Les réponses de vos clients arriveront ainsi.",
  lien: "/reglages/notifications",
};

/**
 * CE QUE « Sur ce téléphone » MONTRE, selon ce que le téléphone permet.
 *
 * L'ordre des refus compte, et c'est celui qu'il rencontre :
 *   · rien ne part tant que le serveur n'a pas ses clés (`indisponible`) ;
 *   · sur l'iPhone, Safari n'abonne rien : seule Cause posée sur l'écran
 *     d'accueil le peut (iOS 16.4 et après). Le lui dire vaut mieux qu'un
 *     interrupteur qui ne ferait rien (`safari`) ;
 *   · un navigateur sans notifications (`navigateur`) ;
 *   · un « Refuser » se rétablit dans les réglages du téléphone, jamais
 *     depuis Cause : le navigateur ne redemande plus (`refuse`).
 */
export type EtatDuTelephone = "indisponible" | "safari" | "navigateur" | "refuse" | "eteint" | "allume";

export function etatDuTelephone(faits: {
  cleServeur: boolean;
  ios: boolean;
  ecranAccueil: boolean;
  pushPossible: boolean;
  permission: "default" | "granted" | "denied";
  abonne: boolean;
}): EtatDuTelephone {
  if (!faits.cleServeur) return "indisponible";
  if (faits.ios && !faits.ecranAccueil) return "safari";
  if (!faits.pushPossible) return "navigateur";
  if (faits.permission === "denied") return "refuse";
  return faits.permission === "granted" && faits.abonne ? "allume" : "eteint";
}

/** La ligne sous l'interrupteur, mot pour mot celle de la planche. */
export function ligneDuTelephone(etat: EtatDuTelephone, ios: boolean): string {
  switch (etat) {
    case "indisponible":
      return "Pas encore en service sur Cause.";
    case "safari":
      return "Ajoutez d'abord Cause à l'écran d'accueil : dans Safari, Partager, puis Sur l'écran d'accueil.";
    case "navigateur":
      return "Ce navigateur ne reçoit pas de notifications.";
    case "refuse":
      return ios
        ? "Refusé sur ce téléphone. Pour le rétablir : Réglages de l'iPhone, Notifications, Cause."
        : "Refusé sur cet appareil. Pour le rétablir : réglages du navigateur, Notifications.";
    case "eteint":
      return "Elles arrivent même Cause fermé.";
    case "allume":
      return "Activé sur ce téléphone.";
  }
}
