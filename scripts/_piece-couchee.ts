import assert from "node:assert/strict";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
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
 * Une pièce importée en photo AVANT le 21 décembre 2026, rangée par l'ancien
 * `photoEnPdf`, recopié tel qu'il était (`git show 07d1b03:src/server/import/lire-piece.ts`) :
 * la photo peinte telle que rangée, sur une page à sa taille rangée.
 */
export async function pieceDAvant(octets: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const image = await doc.embedJpg(octets);
  const page = doc.addPage([image.width, image.height]);
  page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
  return doc.save();
}
