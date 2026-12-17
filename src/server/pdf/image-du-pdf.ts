import type { PDFDocument, PDFImage } from "pdf-lib";

/**
 * LA SEULE PORTE D'UNE IMAGE VERS UN PDF (17 décembre 2026) : le lecteur de
 * son format, PNG ou JPEG, et rien d'autre.
 *
 * **pdf-lib 1.17.1 lit un JPEG depuis le début de son bloc de mémoire**
 * (`new DataView(octets.buffer)` dans son `JpegEmbedder`), sans regarder où
 * l'image y commence. Node range les petits tampons, moins de 4 Ko, dans une
 * réserve commune de 8 Ko : une photo nettoyée (`preparerPhotoEntrante`), un
 * objet relu du stockage (`s3-storage.ts`) y commencent n'importe où, et
 * pdf-lib lit alors ce qui les précède : « SOI not found in JPEG ». Au hasard
 * de la réserve, une fois sur plusieurs. C'était le logo couché qui passait
 * seul et tombait dans la batterie ; c'était aussi un petit logo JPEG absent
 * d'un devis, sans un mot. Le lecteur PNG part du bon octet
 * (`scripts/test-image-du-pdf.ts`).
 *
 * Une porte par fichier PDF, chacune avec son `embedJpg`, aurait gardé le
 * défaut partout où l'on oubliait la copie : le contrôle refuse toute autre
 * porte.
 */
export function embarquerImage(doc: PDFDocument, octets: Uint8Array, mime: string): Promise<PDFImage> {
  if (mime === "image/png") return doc.embedPng(octets);
  // pansement assumé : le défaut est dans pdf-lib 1.17.1, qui ignore où le JPEG commence ; une copie à sa taille commence au premier octet de son bloc
  return doc.embedJpg(new Uint8Array(octets));
}
