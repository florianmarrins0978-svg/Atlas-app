import assert from "node:assert/strict";
import sharp from "sharp";
import { concatTransformationMatrix, drawObject, PDFDocument, popGraphicsState, pushGraphicsState } from "pdf-lib";
import { retirerMetadonnees } from "../src/lib/exif";

/**
 * Une photo de téléphone : 300 × 200 rangée, tournée par son étiquette,
 * nettoyée comme le serveur la range (`retirerMetadonnees` garde l'étiquette).
 * La moitié gauche rangée est claire : une suite y lit le sens.
 */
export async function photoDeTelephone(orientation: number): Promise<{ octets: Uint8Array; mime: "image/jpeg" }> {
  const pixels = Buffer.alloc(300 * 200 * 3);
  for (let i = 0; i < pixels.length; i += 3) pixels[i] = (i / 3) % 300 < 150 ? 220 : 30;
  const brute = await sharp(pixels, { raw: { width: 300, height: 200, channels: 3 } }).jpeg().withMetadata({ orientation }).toBuffer();
  const nettoyage = retirerMetadonnees(new Uint8Array(brute), "image/jpeg");
  assert.ok(nettoyage.nettoye, "le serveur refuserait cette photo");
  return { octets: nettoyage.octets, mime: "image/jpeg" };
}

/**
 * Une pièce importée en photo avant le lot des photos debout, rangée par l'ancien
 * `photoEnPdf`, recopié tel qu'il était (`git show 07d1b03:src/server/import/lire-piece.ts`) :
 * la photo peinte telle que rangée, sur une page à sa taille rangée. Celles du
 * 22 octobre au 17 décembre sont sorties de pdf-lib 1.17.1 :
 * `scripts/fixtures/piece-couchee-pdf-lib-1.17.1.pdf`.
 */
export async function pieceDAvant(octets: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const image = await doc.embedJpg(octets);
  const page = doc.addPage([image.width, image.height]);
  page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
  return doc.save();
}

/**
 * Une pièce dessinée comme l'ancienne, dont la photo porte son étiquette mais
 * plus ses pixels (le JPEG coupé avant ses tables) : reconnue couchée, elle ne
 * se recompose pas. pdf-lib refuse d'embarquer un tel JPEG : le flux se pose à
 * la main.
 */
export async function pieceAPhotoCassee(): Promise<Uint8Array> {
  const { octets } = await photoDeTelephone(6);
  let fin = 2;
  while (octets[fin] === 0xff && octets[fin + 1] >= 0xe0 && octets[fin + 1] <= 0xef) fin += 2 + ((octets[fin + 2] << 8) | octets[fin + 3]);
  const coupe = new Uint8Array([...octets.subarray(0, fin), 0xff, 0xd9]);
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 200]);
  const image = doc.context.register(
    doc.context.stream(coupe, { Type: "XObject", Subtype: "Image", Width: 300, Height: 200, ColorSpace: "DeviceRGB", BitsPerComponent: 8, Filter: "DCTDecode" })
  );
  const nom = page.node.newXObject("Image", image);
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(300, 0, 0, 200, 0, 0), drawObject(nom), popGraphicsState());
  return doc.save();
}
