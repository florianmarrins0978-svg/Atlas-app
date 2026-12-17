// UNE IMAGE ENTRE DANS LE PDF QUEL QUE SOIT L'ENDROIT OÙ ELLE COMMENCE EN
// MÉMOIRE — 17 décembre 2026.
//
// pdf-lib 1.17.1 lit un JPEG depuis le début de son bloc de mémoire, sans
// regarder où l'image y commence. Node range les petits tampons (moins de
// 4 Ko) dans une réserve commune : une photo nettoyée, un objet relu du
// stockage y commencent n'importe où. Le logo couché de
// `test-placer-mon-logo-e2e` tombait ainsi une batterie sur deux, « illisible
// par le lecteur du PDF » : la même image, lue au mauvais octet.
//
// Le hasard de la réserve ne se rejoue pas : l'image se pose ici, de façon
// sûre, au milieu d'un bloc plus grand, et chaque porte vers le PDF doit la
// lire.
//
// Usage : npx tsx scripts/test-image-du-pdf.ts
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { tailleDuLogo } from "../src/server/pdf/document-commun";
import { photoEnPdf } from "../src/server/import/lire-piece";
import { PDFDocument } from "pdf-lib";

let echecs = 0;
const cas = async (nom: string, verifier: () => Promise<void> | void) => {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
};

/** L'image au milieu d'un bloc plus grand, comme la réserve commune de Node la range. */
function auMilieuDUnBloc(image: Uint8Array): Uint8Array {
  const bloc = new Uint8Array(image.length + 4096);
  bloc.set(image, 1234);
  return bloc.subarray(1234, 1234 + image.length);
}

/** Les fichiers de `src/`, pour la règle : une seule porte. */
function fichiersDe(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = path.join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiersDe(chemin) : /\.tsx?$/.test(nom) ? [chemin] : [];
  });
}

async function main() {
  console.log("=== Une image entre dans le PDF, où qu'elle commence en mémoire ===\n");

  const jpeg = new Uint8Array(await sharp({ create: { width: 300, height: 400, channels: 3, background: { r: 40, g: 110, b: 60 } } }).jpeg().toBuffer());
  const png = new Uint8Array(await sharp({ create: { width: 30, height: 40, channels: 4, background: { r: 40, g: 110, b: 60, alpha: 0.5 } } }).png().toBuffer());
  const jpegDecale = auMilieuDUnBloc(jpeg);
  assert.notEqual(jpegDecale.byteOffset, 0, "l'image d'essai commence au début de son bloc : le cas ne prouverait rien");

  await cas("le logo JPEG se mesure, même au milieu de son bloc", async () => {
    assert.deepEqual(await tailleDuLogo({ octets: Buffer.from(jpegDecale.buffer, jpegDecale.byteOffset, jpegDecale.byteLength), mime: "image/jpeg" }), { largeur: 300, hauteur: 400 });
  });

  await cas("le logo PNG se mesure, même au milieu de son bloc", async () => {
    const pngDecale = auMilieuDUnBloc(png);
    assert.deepEqual(await tailleDuLogo({ octets: Buffer.from(pngDecale.buffer, pngDecale.byteOffset, pngDecale.byteLength), mime: "image/png" }), { largeur: 30, hauteur: 40 });
  });

  await cas("une photo de pièce en JPEG devient un PDF à sa taille, même au milieu de son bloc", async () => {
    const pdf = await PDFDocument.load(await photoEnPdf(jpegDecale, "image/jpeg"));
    const { width, height } = pdf.getPage(0).getSize();
    assert.deepEqual([width, height], [300, 400]);
  });

  // **Une seule porte** : une porte de plus qui appelle `embedJpg` elle-même
  // retrouverait le défaut, au hasard de la mémoire, sans qu'aucun essai le voie.
  await cas("aucune image n'entre dans un PDF par une autre porte que `embarquerImage`", () => {
    const racine = path.join(__dirname, "..", "src");
    const autres = fichiersDe(racine)
      .filter((f) => !f.endsWith(path.join("server", "pdf", "image-du-pdf.ts")))
      .filter((f) => /\.embed(Jpg|Png)\(/.test(readFileSync(f, "utf8")))
      .map((f) => path.relative(racine, f));
    assert.deepEqual(autres, [], `ces fichiers posent une image dans un PDF sans la porte : ${autres.join(", ")}`);
  });

  if (echecs) {
    console.error(`\n❌ Une image au mauvais octet : ${echecs} échec(s).`);
    process.exit(1);
  }
  console.log("\n✅ Chaque image entre dans le PDF, où qu'elle commence en mémoire.");
}

void main();
