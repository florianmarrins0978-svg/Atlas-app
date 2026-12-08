/**
 * LE ZOOM À DEUX DOIGTS SUR UN DOCUMENT — sa capture du 7 décembre 2026 sur
 * « Voir un exemple » : *« je peux pas zoomer »*, puis, la planche vue
 * (`appli/soignee/zoom-sur-la-facture.html`) : *« partout où il y a des
 * factures ou des devis ou des PDF, je veux bien que tu me mettes le zoom »*.
 *
 * **Pourquoi pas le zoom du navigateur.** `maximumScale: 1` (`layout.tsx`)
 * l'interdit sur tout l'écran, et le rendre ferait grandir l'en-tête et la
 * barre du bas avec la page. Seul le document grandit ; le reste garde sa
 * taille. Les règles du geste vivent ici, sans écran : le composant
 * (`ZoomDuDocument.tsx`) ne fait que les appliquer.
 */

/** Quatre fois : le plus petit texte d'une facture y dépasse celui de l'écran. */
export const ZOOM_MAX = 4;

/** Deux touches rapides : assez pour lire une ligne, assez peu pour garder la colonne. */
export const ZOOM_DOUBLE = 2.5;

/** Au-dessus, la page est dite agrandie : « Page entière » se montre. */
export const SEUIL_AGRANDI = 1.02;

export function borne(z: number): number {
  return Math.min(ZOOM_MAX, Math.max(1, z));
}

/**
 * Pendant le pincement, un peu de jeu au-delà des bornes : le doigt sent la
 * limite au lieu de buter dessus. La page revient dans ses bornes au lâcher.
 */
export function souple(voulu: number): number {
  if (voulu < 1) return 1 - (1 - voulu) * 0.35;
  if (voulu > ZOOM_MAX) return ZOOM_MAX + (voulu - ZOOM_MAX) * 0.2;
  return voulu;
}

/**
 * Le point du document sous le doigt, à sa taille normale.
 *
 * Mesuré depuis le CADRE, qui ne grandit pas, et non depuis le document : la
 * boîte d'un élément agrandi ne se lit pas pareil d'un navigateur à l'autre.
 * Le cadre, lui, a la même place partout.
 */
export function pointSousLeDoigt(p: {
  doigtX: number;
  doigtY: number;
  /** Bord gauche du document quand rien n'est défilé de côté. */
  gauche: number;
  /** Haut du cadre, à l'écran. */
  haut: number;
  defileDeCote: number;
  z: number;
}): { dx: number; dy: number } {
  return { dx: (p.doigtX - p.gauche + p.defileDeCote) / p.z, dy: (p.doigtY - p.haut) / p.z };
}

/**
 * Où défiler, de côté dans le cadre et en hauteur dans la page, pour que le
 * point noté reste sous le doigt une fois le document à la taille `z`.
 */
export function defilementPourGarder(p: {
  dx: number;
  dy: number;
  z: number;
  doigtX: number;
  doigtY: number;
  gauche: number;
  /** Haut du cadre dans la page (il ne bouge pas quand la page défile). */
  hautDansLaPage: number;
}): { deCote: number; enHauteur: number } {
  return {
    deCote: Math.max(0, p.gauche + p.dx * p.z - p.doigtX),
    enHauteur: Math.max(0, p.hautDansLaPage + p.dy * p.z - p.doigtY),
  };
}

/**
 * Ctrl et la molette sur l'ordinateur. Un cran de molette vaut cent points,
 * un pincement du pavé tactile quelques-uns : borné, un cran agrandit d'une
 * fois et demie au plus.
 */
export function facteurDeLaMolette(deltaY: number): number {
  return Math.exp(-Math.max(-40, Math.min(40, deltaY)) * 0.01);
}

/**
 * Combien de points de toile par point d'écran pour une page de PDF agrandie.
 *
 * Une toile se peint à la taille où on la regarde, sinon le texte agrandi est
 * flou. Mais un iPhone refuse une toile trop grande, et ne dessine alors RIEN :
 * la page devient blanche. Au-delà de `pixelsMax`, la toile reste au plus
 * grand qu'il accepte, un peu moins nette, jamais vide.
 */
export function definitionDeLaToile(p: {
  densite: number;
  z: number;
  largeur: number;
  /** Hauteur sur largeur de la page (√2 pour un A4). */
  rapport: number;
  pixelsMax: number;
}): number {
  const voulue = p.densite * p.z;
  const largeurMax = Math.sqrt(p.pixelsMax / p.rapport);
  return Math.max(p.densite, Math.min(voulue, largeurMax / p.largeur));
}

/** 8 millions de points par toile : ce qu'un iPhone peint sans rechigner. */
export const PIXELS_MAX_PAR_TOILE = 8_000_000;
