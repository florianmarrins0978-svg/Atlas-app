import { LARGEUR_MIN, ecartEntre, largeurSurSesCoins, type Coins, type TicketTrouve } from "./redresser-ticket";

/**
 * LE SCAN AUTOMATIQUE : quand le viseur se déclenche seul. Sa demande du 20
 * décembre 2026, *« j'aimerais bien avoir le scan automatique en plus de ce
 * qu'on a déjà »*, dessinée sur la planche `appli/soignee/ticket-scan-automatique.html`
 * et choisie le 21 décembre.
 *
 * Le viseur cherche le ticket image après image avec la règle de la photo
 * (`trouverLeTicket`) ; ce fichier juge la suite des images : il se déclenche
 * quand le ticket est trouvé avec assurance, assez grand pour se lire, et tenu
 * immobile. La largeur est celle que `avisSurLaPhoto` exige d'une photo
 * (`LARGEUR_MIN`), mesurée dans l'image de la caméra : un ticket trop loin ne
 * déclenche rien, il dit « Plus près ».
 */

/** Le temps qu'il faut tenir le ticket immobile avant le déclic. */
export const TENIR_MS = 700;
/** Un coin qui bouge de plus de 2 % de la diagonale d'une image à l'autre : le téléphone bouge. */
const BOUGE = 0.02;
/** Une prise jetée parce que floue : le viseur le dit ce temps là. */
const DIRE_LA_LUMIERE_MS = 2000;

/** Ce que le viseur retient d'une image à la suivante. */
export type SuiviDuTicket = {
  /** Les coins de l'image d'avant, pour savoir si le téléphone bouge. */
  precedent: Coins | null;
  /** Depuis quand le ticket est tenu immobile, assez grand ; `null` tant qu'il ne l'est pas. */
  immobileDepuis: number | null;
  /** Jusqu'à quand dire « Plus de lumière », après une prise jetée parce que floue. */
  lumiereJusqua: number;
};

export const SUIVI_VIERGE: SuiviDuTicket = { precedent: null, immobileDepuis: null, lumiereJusqua: 0 };

export type IndiceDuViseur = "Montrez le ticket" | "Plus près" | "Ne bougez plus" | "Plus de lumière";

export type ImageJugee = {
  suivi: SuiviDuTicket;
  indice: IndiceDuViseur;
  /** L'anneau du déclencheur, de 0 à 1 : la part du temps d'immobilité déjà tenue. */
  progression: number;
  declencher: boolean;
};

/**
 * Une image du viseur jugée. `trouve` est en pixels de l'image analysée
 * (`largeur` × `hauteur`) ; `echelle` ramène ces pixels à ceux de la caméra,
 * où se mesure la largeur du ticket. `maintenant` en millisecondes.
 */
export function jugerUneImage(
  suivi: SuiviDuTicket,
  trouve: TicketTrouve | null,
  image: { largeur: number; hauteur: number },
  echelle: number,
  maintenant: number,
): ImageJugee {
  const attendre = (indice: IndiceDuViseur, precedent: Coins | null): ImageJugee => ({
    suivi: { ...suivi, precedent, immobileDepuis: null },
    indice,
    progression: 0,
    declencher: false,
  });
  if (!trouve) return attendre("Montrez le ticket", null);
  const c = trouve.coins;
  if (!trouve.sur) return attendre("Montrez le ticket", c);
  if (largeurSurSesCoins(c) * echelle < LARGEUR_MIN) return attendre("Plus près", c);
  const diagonale = Math.hypot(image.largeur, image.hauteur);
  const avant = suivi.precedent;
  const bouge = avant ? Math.max(...c.map((p, i) => ecartEntre(p, avant[i]!))) / diagonale : 1;
  if (bouge > BOUGE) return attendre("Ne bougez plus", c);
  const depuis = suivi.immobileDepuis === null ? maintenant : suivi.immobileDepuis;
  const progression = Math.min(1, (maintenant - depuis) / TENIR_MS);
  return {
    suivi: { ...suivi, precedent: c, immobileDepuis: depuis },
    indice: maintenant < suivi.lumiereJusqua ? "Plus de lumière" : "Ne bougez plus",
    progression,
    declencher: progression >= 1,
  };
}

/** Ce que la lecture a fait de la prise (`aiguillerLaPhoto`). */
export type PriseLue = "sure" | "floue" | "doute" | "telle-quelle";

/**
 * Une prise rendue à l'écran, ou jetée. Seule une prise sûre part seule ; une
 * prise voulue à la main est toujours montrée, floue ou douteuse, même quand la
 * main a appuyé pendant un essai automatique déjà en cours : la pression n'est
 * pas perdue, la prise en cours devient la sienne.
 */
export function priseGardee(prise: PriseLue, aLaMain: boolean): boolean {
  return aLaMain || prise === "sure";
}

/**
 * Une prise automatique que le téléphone n'a pas gardée : floue, ou dont il
 * doute en pleine finesse. Elle n'est jamais montrée ; le viseur recommence à
 * compter, et dit « Plus de lumière » quand elle était floue.
 */
export function priseJetee(suivi: SuiviDuTicket, floue: boolean, maintenant: number): SuiviDuTicket {
  return { ...suivi, immobileDepuis: null, lumiereJusqua: floue ? maintenant + DIRE_LA_LUMIERE_MS : suivi.lumiereJusqua };
}
