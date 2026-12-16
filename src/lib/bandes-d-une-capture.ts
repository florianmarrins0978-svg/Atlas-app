/**
 * ─── LES BANDES SOMBRES D'UNE CAPTURE D'ÉCRAN ───────────────────────────────
 *
 * **Sa capture du 16 décembre 2026 :** *« le devis s'affiche en noir »*. Le
 * devis reçu était une capture d'écran de son téléphone : un PDF ouvert dans la
 * visionneuse du téléphone, dont le fond gris très sombre (41, 42, 47)
 * remplissait le haut et le bas de l'image, un tiers de sa hauteur. Cause
 * montait l'image telle quelle, et l'on voyait deux pavés noirs autour d'une
 * page minuscule.
 *
 * **Le fichier n'est pas touché** : il reste celui qu'il a donné, et c'est lui
 * que l'IA lit. Seul l'affichage écarte les bandes, dans la visionneuse.
 *
 * Une bande, c'est une rangée de points **d'une seule couleur, plus sombre que
 * du papier**, collée à un bord. Ce que la règle ne coupe JAMAIS :
 *
 * | | pourquoi |
 * |---|---|
 * | une marge blanche | c'est le papier du document, pas un fond d'écran |
 * | une table, un sol | une photo a du grain : aucune rangée n'y est d'une seule couleur |
 * | un trait d'un point au bord | ce n'est pas une bande |
 * | une image presque toute sombre | couper les trois quarts d'une image à l'aveugle cacherait ce qu'elle montre |
 *
 * Fonction pure, sur les points d'une image réduite : elle s'éprouve sans
 * navigateur (`scripts/test-bandes-d-une-capture.ts`). Elle rend des
 * PROPORTIONS, que la visionneuse applique à l'image entière.
 */

export type Bandes = { haut: number; bas: number; gauche: number; droite: number };

const RIEN: Bandes = { haut: 0, bas: 0, gauche: 0, droite: 0 };

/** L'écart toléré, par canal : le grain d'un JPEG, pas une autre couleur. */
const TOLERANCE = 16;
/** Plus clair que cela, c'est du papier : une marge blanche n'est pas une bande. */
const LUMINANCE_DU_PAPIER = 200;
/** Une bande fait au moins 2 % du côté, et jamais moins de 3 points. */
const PART_MINIMALE = 0.02;
/** Ce qui reste montré : au moins le quart de chaque côté, sinon rien n'est coupé. */
const PART_GARDEE = 0.25;

export function bandesDeLaCapture(pixels: Uint8ClampedArray, largeur: number, hauteur: number): Bandes {
  if (largeur <= 0 || hauteur <= 0 || pixels.length < largeur * hauteur * 4) return RIEN;

  const point = (x: number, y: number) => (y * largeur + x) * 4;
  const fond = (i: number) =>
    0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2] < LUMINANCE_DU_PAPIER;
  const pareil = (i: number, ref: number) =>
    Math.abs(pixels[i] - pixels[ref]) <= TOLERANCE &&
    Math.abs(pixels[i + 1] - pixels[ref + 1]) <= TOLERANCE &&
    Math.abs(pixels[i + 2] - pixels[ref + 2]) <= TOLERANCE;
  const rangee = (y: number, ref: number) => {
    for (let x = 0; x < largeur; x++) if (!pareil(point(x, y), ref)) return false;
    return true;
  };
  const colonne = (x: number, de: number, a: number, ref: number) => {
    for (let y = de; y < a; y++) if (!pareil(point(x, y), ref)) return false;
    return true;
  };
  // **La rangée qui touche la bande part avec elle.** Réduite pour l'analyse,
  // l'image y mêle le fond et la page : ni l'un ni l'autre, elle arrêtait la
  // bande un point trop tôt, et un fil sombre restait au bord de la page (vu
  // sur la capture de la visionneuse, 16 décembre 2026).
  const assez = (n: number, cote: number) => (n >= Math.max(3, Math.ceil(cote * PART_MINIMALE)) ? Math.min(n + 1, cote) : 0);

  let haut = 0;
  const refHaut = point(0, 0);
  if (fond(refHaut)) while (haut < hauteur && rangee(haut, refHaut)) haut++;
  let bas = 0;
  const refBas = point(0, hauteur - 1);
  if (fond(refBas)) while (hauteur - 1 - bas >= haut && rangee(hauteur - 1 - bas, refBas)) bas++;
  haut = assez(haut, hauteur);
  bas = assez(bas, hauteur);
  if (hauteur - haut - bas < hauteur * PART_GARDEE) return RIEN;

  // Les côtés se lisent entre les deux bandes : le fond du haut n'y est plus.
  const de = haut;
  const a = hauteur - bas;
  let gauche = 0;
  const refGauche = point(0, de);
  if (fond(refGauche)) while (gauche < largeur && colonne(gauche, de, a, refGauche)) gauche++;
  let droite = 0;
  const refDroite = point(largeur - 1, de);
  if (fond(refDroite)) while (largeur - 1 - droite >= gauche && colonne(largeur - 1 - droite, de, a, refDroite)) droite++;
  gauche = assez(gauche, largeur);
  droite = assez(droite, largeur);
  if (largeur - gauche - droite < largeur * PART_GARDEE) return RIEN;

  return { haut: haut / hauteur, bas: bas / hauteur, gauche: gauche / largeur, droite: droite / largeur };
}
