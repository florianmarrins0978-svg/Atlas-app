/**
 * LE SENS D'UNE PHOTO SUR LE PAPIER — 16 décembre 2026.
 *
 * Un téléphone range une photo prise debout couchée, avec une étiquette EXIF
 * (1 à 8) qui dit comment la montrer. Le navigateur la suit ; pdf-lib ne la
 * lit pas, et posait de côté le logo, le fond, la photo de l'attestation
 * d'assurance ou un ticket. Ici, la règle qui la suit, sans pdf-lib : le
 * serveur (`image-du-pdf.ts`) ne fait que la donner à `drawImage`.
 *
 * **Le nettoyage garde l'étiquette, et c'est voulu** (`retirerMetadonnees`,
 * 27 octobre 2026) : sans elle, l'écran montrerait la photo couchée à son
 * tour. Le papier la suit donc, au lieu de la perdre.
 */

import { tourner } from "./places-du-papier";

/** Une orientation lue, ou rien : 1 et l'absence d'étiquette se valent. */
export type Orientation = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

const TOURNEES = [2, 3, 4, 5, 6, 7, 8] as const;

/** La valeur d'une étiquette, si elle tourne l'image (2 à 8) ; toute autre ne dit rien. */
export function orientationTournee(valeur: number): Exclude<Orientation, 1> | null {
  return TOURNEES.find((o) => o === valeur) ?? null;
}

/** De 5 à 8, l'image rangée est couchée : sa largeur vue est sa hauteur rangée. */
function estCouchee(orientation: Orientation): boolean {
  return orientation >= 5;
}

/** La taille que l'œil voit, d'après la taille rangée. */
export function tailleVue(orientation: Orientation, largeur: number, hauteur: number): { largeur: number; hauteur: number } {
  return estCouchee(orientation) ? { largeur: hauteur, hauteur: largeur } : { largeur, hauteur };
}

/**
 * Une image posée comme `drawImage` la pose : (x, y) le coin bas gauche, la
 * largeur et la hauteur VUES, tournée de `angle` degrés autour de ce coin,
 * dans le sens inverse des aiguilles.
 */
export type PoseDImage = { x: number; y: number; largeur: number; hauteur: number; angle: number };

/**
 * Chaque orientation est un quart de tour `quart`, puis, s'il le faut, un
 * miroir de la largeur ; `coin` dit quel coin de la boîte vue reçoit le coin
 * bas gauche de l'image rangée, en fraction de la largeur et de la hauteur.
 *
 * Ce tableau se déduit de la norme (ligne 0 et colonne 0 de l'image rangée) ;
 * `test-photos-debout-pdf.ts` la réécrit à part, et confronte les deux.
 */
const TOURS: Record<Orientation, { quart: 0 | 90 | 180 | -90; miroir: boolean; coin: [number, number] }> = {
  1: { quart: 0, miroir: false, coin: [0, 0] },
  2: { quart: 0, miroir: true, coin: [1, 0] },
  3: { quart: 180, miroir: false, coin: [1, 1] },
  4: { quart: 180, miroir: true, coin: [0, 1] },
  5: { quart: 90, miroir: true, coin: [1, 1] },
  6: { quart: -90, miroir: false, coin: [0, 1] },
  7: { quart: -90, miroir: true, coin: [0, 0] },
  8: { quart: 90, miroir: false, coin: [1, 0] },
};

/**
 * Ce qu'il faut donner à `drawImage` pour que l'image rangée apparaisse dans
 * le sens de son étiquette, à la place `vue`. Droite (1), le calcul rend la
 * pose telle quelle (aucun tour, aucun miroir, le coin à l'origine) : le papier
 * de celui dont la photo n'a pas d'étiquette ne change pas d'un octet.
 *
 * Le miroir passe par une largeur négative : `drawImage` la donne telle
 * quelle à l'opérateur `cm`, qui retourne l'image. Le quart de tour échange
 * la largeur et la hauteur rangées, et le coin se recalcule pour que l'image
 * reste dans sa boîte, tournée avec elle de `vue.angle`.
 */
export function poseRangee(orientation: Orientation, vue: PoseDImage): PoseDImage {
  const { quart, miroir, coin } = TOURS[orientation];
  const couchee = quart === 90 || quart === -90;
  const largeur = (couchee ? vue.hauteur : vue.largeur) * (miroir ? -1 : 1);
  const hauteur = couchee ? vue.largeur : vue.hauteur;
  const decalage = tourner(coin[0] * vue.largeur, coin[1] * vue.hauteur, vue.angle);
  return { x: vue.x + decalage.x, y: vue.y + decalage.y, largeur, hauteur, angle: vue.angle + quart };
}

/** Une matrice `cm` : ce qu'un PDF fait subir à ce qu'il peint ensuite. */
export type MatricePdf = readonly [number, number, number, number, number, number];

const NEUTRE: MatricePdf = [1, 0, 0, 1, 0, 0];
const memeMatrice = (a: MatricePdf, b: MatricePdf) => a.every((v, i) => v === b[i]);

/**
 * UNE PHOTO PEINTE SANS SON TOUR : ce que `photoEnPdf` rangeait du 7 au 21
 * décembre 2026. La page avait la taille RANGÉE de la photo, et la photo y
 * était étirée telle quelle (`largeur 0 0 hauteur 0 0 cm`, les autres `cm`
 * neutres), alors que son étiquette la tournait.
 *
 * Le `photoEnPdf` d'aujourd'hui la tourne (`poseRangee`) : un quart de tour,
 * un miroir ou un décalage s'ajoutent, jamais cette seule matrice. Une pièce
 * redressée ne se reconnaît donc plus, et aucune ne se tourne deux fois.
 */
export function peinteSansSonTour(
  orientation: Exclude<Orientation, 1> | null,
  matrices: readonly MatricePdf[],
  image: { largeur: number; hauteur: number },
  page: { largeur: number; hauteur: number }
): boolean {
  if (orientation === null) return false;
  const utiles = matrices.filter((m) => !memeMatrice(m, NEUTRE));
  return (
    utiles.length === 1 &&
    memeMatrice(utiles[0], [image.largeur, 0, 0, image.hauteur, 0, 0]) &&
    page.largeur === image.largeur &&
    page.hauteur === image.hauteur
  );
}
