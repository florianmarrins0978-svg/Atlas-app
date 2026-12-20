/**
 * « 1ᵉʳ » s'écrit « 1er » sur le papier (sa décision du 20 décembre 2026,
 * `rangEcrit`) : les polices du papier n'ont pas les lettres en exposant.
 *
 * La revue du même jour a trouvé que le PDF des jours travaillés, changé par
 * le lot, n'était composé par aucune suite, et qu'aucune n'éprouvait la police
 * qui convertit (`policeSansExposants`). Celle-ci relit le PDF lui-même, par
 * pdfjs, comme un lecteur l'ouvre : pas une trace tenue à côté.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import fontkit from "@cantoo/fontkit";
import { PDFDocument } from "pdf-lib";
import { rangEcrit } from "../src/lib/jour";
import { pdfDesJoursTravailles } from "../src/server/pdf/jours-travailles-pdf";
import { policeSansExposants } from "../src/server/pdf/polices-embarquees";
import type { MoisDesSalaries } from "../src/server/repositories/jours-travailles";

let echecs = 0;
async function cas(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : String(e)}`);
  }
}

async function texteDuPdf(octets: Uint8Array): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const standardFontDataUrl = `${pathToFileURL(path.resolve("node_modules/pdfjs-dist/standard_fonts")).href}/`;
  const doc = await pdfjs.getDocument({ data: octets.slice(), standardFontDataUrl }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const items = (await (await doc.getPage(i)).getTextContent()).items;
    pages.push(items.map((x) => ("str" in x ? x.str : "")).join(" "));
  }
  return pages.join("\n").replace(/\s+/g, " ");
}

/** Une page écrite en Inter, avec ou sans la conversion des exposants. */
async function unePage(texte: string, convertie: boolean): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const brute = await doc.embedFont(await readFile(path.resolve("src/server/pdf/polices/inter-400.ttf")), { subset: true });
  const police = convertie ? policeSansExposants(brute) : brute;
  doc.addPage([300, 100]).drawText(texte, { x: 20, y: 50, size: 12, font: police });
  return doc.save();
}

async function main() {
  console.log("\n=== Le papier écrit « 1er » ===\n");

  await cas("une police convertie écrit « 1er » et le mesure comme tel", async () => {
    const lu = await texteDuPdf(await unePage(`le ${rangEcrit(1)} décembre`, true));
    assert.match(lu, /le 1er décembre/);
    assert.doesNotMatch(lu, /[\u1d49\u02b3]/);
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);
    const inter = await readFile(path.resolve("src/server/pdf/polices/inter-400.ttf"));
    const brute = await doc.embedFont(inter, { subset: true });
    const convertie = policeSansExposants(await doc.embedFont(inter, { subset: true }));
    assert.equal(convertie.widthOfTextAtSize("1ᵉʳ", 12), brute.widthOfTextAtSize("1er", 12), "la ligne se coupe sur ce que le papier porte");
  });

  await cas("le contrôle sait échouer : sans la conversion, le papier ne porte pas « 1er »", async () => {
    const lu = await texteDuPdf(await unePage(`le ${rangEcrit(1)} décembre`, false));
    assert.doesNotMatch(lu, /le 1er décembre/);
  });

  await cas("le PDF des jours travaillés écrit le férié du 1ᵉʳ novembre « 1er »", async () => {
    const mois: MoisDesSalaries = {
      mois: "2026-11",
      entreprise: { nom: "Jardins Essai", adresse: null, siret: null },
      alsaceMoselle: false,
      ouvres: 20,
      feries: [
        { jour: "2026-11-01", nom: "Toussaint" },
        { jour: "2026-11-11", nom: "Armistice" },
      ],
      periode: null,
      reglage: null,
      salaries: [],
    };
    const lu = await texteDuPdf(await pdfDesJoursTravailles(mois, "2026-12-20"));
    assert.match(lu, /20 jours ouvrés, 1er et 11 fériés/);
    assert.doesNotMatch(lu, /[\u1d49\u02b3]/);
  });

  console.log(echecs === 0 ? "\nLes exposants du papier : vert." : `\n${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
