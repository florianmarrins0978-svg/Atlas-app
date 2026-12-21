import { degrees, type PDFDocument, type PDFImage, type PDFPage } from "pdf-lib";
import { orientationDuJpeg } from "@/lib/exif";
import { poseRangee, tailleVue, type Orientation } from "@/lib/orientation-image";

/**
 * LA SEULE PORTE D'UNE IMAGE VERS UN PDF : on y entre par `embarquerImage`, on
 * n'en ressort que par `dessinerImage`. Deux raisons, nées à un jour d'écart
 * dans deux sessions, et réunies ici le 20 décembre 2026.
 *
 * **Le lecteur du format (17 décembre).** pdf-lib 1.17.1 lisait un JPEG depuis
 * le début de son bloc de mémoire (`new DataView(octets.buffer)` dans son
 * `JpegEmbedder`), sans regarder où l'image y commence. Node range les petits
 * tampons, moins de 4 Ko, dans une réserve commune de 8 Ko : une photo nettoyée
 * (`preparerPhotoEntrante`), un objet relu du stockage (`s3-storage.ts`) y
 * commencent n'importe où, et pdf-lib lisait alors ce qui les précède : « SOI
 * not found in JPEG ». Corrigé dans la bibliothèque : `pdf-lib` est désormais
 * sa reprise maintenue, `@cantoo/pdf-lib`, sous le même nom (`package.json`).
 * `scripts/test-image-du-pdf.ts` pose l'image au milieu d'un bloc, et rougit si
 * une version y retombait (`ARCHITECTURE.md` §721).
 *
 * **Le sens de la photo (16 décembre).** pdf-lib, l'ancienne comme sa reprise,
 * ignore l'étiquette EXIF qui dit dans quel sens montrer une photo de
 * téléphone. Chaque PDF qui posait une photo (le logo, le fond, l'attestation
 * d'assurance, les tickets du comptable, les fiches de sécurité, une facture
 * importée en photo) la posait donc de côté, alors que l'écran la montrait
 * debout. On rend ici sa taille VUE, et l'image de pdf-lib ne sort pas de ce
 * fichier : posée seulement par `dessinerImage`, qui suit l'étiquette, elle ne
 * peut plus partir de côté depuis un PDF de plus (`ARCHITECTURE.md` §737).
 *
 * Une porte par fichier PDF aurait recopié ces deux choix dans chacun :
 * `test-image-du-pdf.ts` refuse toute autre porte.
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
 * comme pdf-lib le fait.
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
 * `opacite`. Droite, l'appel est exactement celui de `drawImage`.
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
