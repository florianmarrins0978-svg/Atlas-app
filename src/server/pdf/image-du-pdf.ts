import { degrees, type PDFDocument, type PDFImage, type PDFPage } from "pdf-lib";
import { orientationDuJpeg } from "@/lib/exif";
import { poseRangee, tailleVue, type Orientation } from "@/lib/orientation-image";

/**
 * UNE IMAGE DANS UN PDF PASSE PAR ICI — 16 décembre 2026.
 *
 * pdf-lib ignore l'étiquette EXIF qui dit dans quel sens montrer une photo de
 * téléphone. Chaque PDF qui posait une photo (le logo, le fond, l'attestation
 * d'assurance, les tickets du comptable, les fiches de sécurité, une facture
 * importée en photo) la posait donc de côté, alors que l'écran la montrait
 * debout. La racine est d'avoir laissé chaque PDF parler à pdf-lib : ici
 * seulement on embarque une image, et l'on rend sa taille VUE.
 *
 * **L'image de pdf-lib ne sort pas de ce fichier** : on ne peut la poser
 * qu'avec `dessinerImage`, qui suit l'étiquette. Un PDF de plus ne peut donc
 * pas refaire le défaut, et `test-photos-debout-pdf.ts` refuse un
 * `embedJpg` écrit ailleurs.
 */

const IMAGE = Symbol("image de pdf-lib");

export type ImageDuPdf = {
  /** La taille que l'œil voit, en pixels : celle qui donne le rapport de la place. */
  readonly largeur: number;
  readonly hauteur: number;
  readonly orientation: Orientation;
  readonly [IMAGE]: PDFImage;
};

/**
 * Embarque une image PNG ou JPEG dans le document. Le format est celui que
 * l'appelant connaît (`mime`) ; un fichier qui n'est pas ce qu'il dit lève,
 * comme pdf-lib le faisait.
 */
export async function embarquerImage(doc: PDFDocument, octets: Uint8Array, mime: string): Promise<ImageDuPdf> {
  const png = mime === "image/png";
  const image = png ? await doc.embedPng(octets) : await doc.embedJpg(octets);
  const orientation = (png ? null : orientationDuJpeg(octets)) ?? 1;
  return { ...tailleVue(orientation, image.width, image.height), orientation, [IMAGE]: image };
}

/**
 * Pose une image dans la boîte VUE (x, y) bas gauche, largeur et hauteur,
 * tournée de `angle` degrés autour de ce coin comme `drawImage`, pâlie à
 * `opacite`. Droite, l'appel est exactement celui d'avant ce lot.
 */
export function dessinerImage(
  page: PDFPage,
  image: ImageDuPdf,
  boite: { x: number; y: number; largeur: number; hauteur: number; angle?: number; opacite?: number }
): void {
  const pose = poseRangee(image.orientation, { x: boite.x, y: boite.y, largeur: boite.largeur, hauteur: boite.hauteur, angle: boite.angle ?? 0 });
  page.drawImage(image[IMAGE], {
    x: pose.x,
    y: pose.y,
    width: pose.largeur,
    height: pose.hauteur,
    ...(pose.angle ? { rotate: degrees(pose.angle) } : {}),
    ...(boite.opacite !== undefined ? { opacity: boite.opacite } : {}),
  });
}
