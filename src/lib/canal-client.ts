/**
 * Les canaux par lesquels il écrit à son client, et les règles qui en découlent.
 *
 * **La liste vit ici, et ici seulement** : le schéma de la base, les refus du
 * serveur, l'assistant et les écrans la lisent. WhatsApp s'y est ajouté le
 * 15 décembre 2026, à sa demande : *« Comme avec le SMS ou le mail envoyé. »*
 * Jusque-là, « sms » et « email » étaient recopiés à la main dans une
 * quarantaine de fichiers ; un troisième canal ajouté ainsi aurait laissé un
 * écran sur deux canaux pendant que les autres en montraient trois, et un
 * envoi par WhatsApp refusé au dernier moment par celui qu'on aurait oublié.
 *
 * Fonctions pures, hors de tout écran (`CLAUDE.md` §3).
 */

export const CANAUX = ["sms", "email", "whatsapp"] as const;

export type CanalClient = (typeof CANAUX)[number];

/** Le nom du canal, tel qu'il se lit sur une capsule. */
export const NOM_DU_CANAL: Record<CanalClient, string> = {
  sms: "SMS",
  email: "E-mail",
  whatsapp: "WhatsApp",
};

/** La capsule qui le choisit au pied d'un envoi : « Par SMS », « Par e-mail ». */
export const PAR_LE_CANAL: Record<CanalClient, string> = {
  sms: "Par SMS",
  email: "Par e-mail",
  whatsapp: "Par WhatsApp",
};

/** Le bouton qui ouvre le message tout prêt dans ce canal. */
export const ENVOYER_PAR: Record<CanalClient, string> = {
  sms: "Envoyer par SMS",
  email: "Envoyer par e-mail",
  whatsapp: "Envoyer par WhatsApp",
};

/** Un canal relu d'un formulaire, de l'assistant ou de la base, et rien d'autre. */
export function estUnCanal(valeur: unknown): valeur is CanalClient {
  return (CANAUX as readonly unknown[]).includes(valeur);
}

/**
 * Le refus d'un canal inconnu. Le type ne protège que le code qui compile :
 * une action serveur reçoit ce que le navigateur envoie, et la contrainte de la
 * base lèverait une exception dont le message ne lui parviendrait pas
 * (`AGENTS.md`).
 */
export const CANAL_INCONNU = "Choisissez SMS, e-mail ou WhatsApp.";

/** SMS et WhatsApp écrivent à un numéro ; l'e-mail, à une adresse. */
export function parTelephone(canal: CanalClient): boolean {
  return canal !== "email";
}

/** La coordonnée qu'emploie ce canal, `""` quand le client ne l'a pas. */
export function coordonneeDuCanal(
  canal: CanalClient,
  client: { telephone?: string | null; email?: string | null }
): string {
  return (parTelephone(canal) ? client.telephone : client.email)?.trim() ?? "";
}

/**
 * Le canal qu'il a choisi sur une fiche, **retenu seulement si la coordonnée
 * qu'il emploie existe**. Un canal sans sa coordonnée est un cul-de-sac :
 * l'envoi s'annoncerait possible puis échouerait au dernier moment. On
 * n'enregistre alors rien, et l'écran d'envoi le dit.
 *
 * La création du chantier, la reprise de ses coordonnées et l'assistant lisent
 * par ici : la règle était recopiée dans chacun.
 */
export function canalRetenu(
  saisi: unknown,
  client: { telephone?: string | null; email?: string | null }
): CanalClient | undefined {
  return estUnCanal(saisi) && coordonneeDuCanal(saisi, client) ? saisi : undefined;
}
