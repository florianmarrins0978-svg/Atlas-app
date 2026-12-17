import type { PDFDocument, PDFImage } from "pdf-lib";

/**
 * LA SEULE PORTE D'UNE IMAGE VERS UN PDF (17 décembre 2026) : le lecteur de
 * son format, PNG ou JPEG, et rien d'autre.
 *
 * **pdf-lib 1.17.1 lisait un JPEG depuis le début de son bloc de mémoire**
 * (`new DataView(octets.buffer)` dans son `JpegEmbedder`), sans regarder où
 * l'image y commence. Node range les petits tampons, moins de 4 Ko, dans une
 * réserve commune de 8 Ko : une photo nettoyée (`preparerPhotoEntrante`), un
 * objet relu du stockage (`s3-storage.ts`) y commencent n'importe où, et
 * pdf-lib lisait alors ce qui les précède : « SOI not found in JPEG ». C'était
 * le logo couché qui passait seul et tombait dans la batterie, et un petit logo
 * JPEG absent d'un devis, sans un mot (`ARCHITECTURE.md` §721).
 *
 * **Corrigé dans la bibliothèque, pas ici** : `pdf-lib` est désormais sa
 * reprise maintenue, `@cantoo/pdf-lib`, sous le même nom (`package.json`), qui
 * lit l'image à sa place. La copie qui compensait est partie avec la cause ;
 * `scripts/test-image-du-pdf.ts` pose l'image au milieu d'un bloc, et rougit si
 * une version y retombait.
 *
 * Une porte par fichier PDF aurait recopié le choix du lecteur dans chacun :
 * le contrôle refuse toute autre porte.
 */
export function embarquerImage(doc: PDFDocument, octets: Uint8Array, mime: string): Promise<PDFImage> {
  if (mime === "image/png") return doc.embedPng(octets);
  return doc.embedJpg(octets);
}
