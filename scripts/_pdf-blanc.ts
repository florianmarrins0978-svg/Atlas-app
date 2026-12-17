import { PDFDocument, PageSizes } from "pdf-lib";

/**
 * Un PDF de `pages` pages blanches, toutes au même format (A4 par défaut, celui
 * que prend `addPage()` sans argument).
 *
 * Trois suites en tenaient chacune sa copie, au nom près (`pdfDe` dans
 * `test-attestation-deposee`, `test-document-a-lire` et `test-image-du-pdf`) :
 * relevé par la revue des oublis du 17 décembre 2026, une seule désormais.
 */
export async function pdfBlanc(pages: number, format: [number, number] = PageSizes.A4): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage(format);
  return doc.save();
}
