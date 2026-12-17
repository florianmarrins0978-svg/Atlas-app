// UNE IMAGE, UN PDF, UNE POLICE ENTRENT DANS LE PDF QUEL QUE SOIT L'ENDROIT OÙ
// ILS COMMENCENT EN MÉMOIRE — 17 décembre 2026.
//
// pdf-lib 1.17.1 lisait un JPEG depuis le début de son bloc de mémoire, sans
// regarder où l'image y commence. Node range les petits tampons (moins de
// 4 Ko) dans une réserve commune : une photo nettoyée, un objet relu du
// stockage y commencent n'importe où. Le logo couché de
// `test-placer-mon-logo-e2e` tombait ainsi une batterie sur deux, « illisible
// par le lecteur du PDF » : la même image, lue au mauvais octet. La
// bibliothèque est depuis sa reprise maintenue, `@cantoo/pdf-lib`, qui lit à
// la bonne place (`ARCHITECTURE.md` §721 et §723).
//
// Le hasard de la réserve ne se rejoue pas : chaque fichier se pose ici, de
// façon sûre, au milieu d'un bloc plus grand, derrière un leurre quand il en
// faut un, et chaque porte où nous donnons des octets à la bibliothèque doit
// lire le bon : l'image, le PDF ouvert, la page reprise, la police.
//
// Usage : npx tsx scripts/test-image-du-pdf.ts
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import fontkit from "@cantoo/fontkit";
import { tailleDuLogo } from "../src/server/pdf/document-commun";
import { refusDuPdfDepose } from "../src/server/pdf/attestation-deposee";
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

/**
 * Le fichier au milieu d'un bloc plus grand, comme la réserve commune de Node
 * le range. Le `leurre`, s'il y en a un, l'encadre : un lecteur qui partirait
 * du début du bloc lirait un AUTRE fichier valable, et rendrait une réponse
 * plausible et fausse plutôt qu'une erreur. C'est le cas le plus traître, et
 * c'est celui qu'on veut voir rougir.
 *
 * Il est posé des deux côtés, parce que les lecteurs se trompent chacun à sa
 * façon : une police se lit depuis le début du bloc, donc le leurre de tête
 * l'emporte ; un PDF se lit en entier et le dernier objet d'un numéro gagne,
 * donc c'est le leurre de queue qui l'emporte sur le vrai.
 */
function auMilieuDUnBloc(fichier: Uint8Array, leurre: Uint8Array = new Uint8Array(0)): Uint8Array {
  const debut = Math.max(1234, leurre.length + 64);
  const bloc = new Uint8Array(debut + fichier.length + 64 + leurre.length + 4096);
  bloc.set(leurre, 0);
  bloc.set(fichier, debut);
  bloc.set(leurre, debut + fichier.length + 64);
  return bloc.subarray(debut, debut + fichier.length);
}

/** Un PDF de `pages` pages, toutes de la même taille. */
async function pdfDe(pages: number, largeur: number, hauteur: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([largeur, hauteur]);
  return doc.save();
}

/** Les fichiers de `src/`, pour la règle : une seule porte. */
function fichiersDe(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = path.join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiersDe(chemin) : /\.tsx?$/.test(nom) ? [chemin] : [];
  });
}

async function main() {
  console.log("=== Ce qui entre dans le PDF y entre, où qu'il commence en mémoire ===\n");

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

  // Un PDF de 1 page, encadré par un leurre de 3 : lu au mauvais octet, il en
  // aurait 3, et la porte des attestations déposées le refuserait.
  const pdf = await pdfDe(1, 300, 400);
  const leurre = await pdfDe(3, 500, 500);

  await cas("un PDF déposé s'ouvre, même au milieu de son bloc", async () => {
    assert.equal(await refusDuPdfDepose(auMilieuDUnBloc(pdf, leurre), 1), null);
  });

  await cas("la page d'un PDF se reprend dans un autre, même au milieu de son bloc", async () => {
    const doc = await PDFDocument.create();
    const [page] = await doc.embedPdf(auMilieuDUnBloc(pdf, leurre), [0]);
    assert.deepEqual([page.width, page.height], [300, 400]);
  });

  await cas("une police s'embarque, même au milieu de son bloc", async () => {
    const polices = path.join(__dirname, "..", "src", "server", "pdf", "polices");
    const inter = new Uint8Array(readFileSync(path.join(polices, "inter-400.ttf")));
    const garamond = new Uint8Array(readFileSync(path.join(polices, "eb-garamond-400.ttf")));
    for (const subset of [false, true]) {
      const doc = await PDFDocument.create();
      doc.registerFontkit(fontkit);
      const police = await doc.embedFont(auMilieuDUnBloc(inter, garamond), { subset });
      assert.match(police.name, /Inter/, `police lue : ${police.name}${subset ? ", en sous-ensemble" : ""}`);
      doc.addPage().drawText("Devis n° 12", { x: 40, y: 700, size: 10, font: police });
      await doc.save();
    }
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
    console.error(`\n❌ Une lecture au mauvais octet : ${echecs} échec(s).`);
    process.exit(1);
  }
  console.log("\n✅ Chaque image, chaque PDF, chaque police entre dans le PDF, où qu'il commence en mémoire.");
}

void main();
