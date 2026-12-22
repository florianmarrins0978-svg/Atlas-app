import type { Ctx } from "../src/server/repositories/context";
import { reglerUnDocument, sesReglages, validerLesAllures } from "../src/server/repositories/allures-documents";
import { DOCUMENTS_HABILLES, type DocumentHabille, type ReglagesDuPapier } from "../src/lib/reglages-du-papier";

/**
 * Régler puis « Valider », par le chemin même des écrans : ce qui s'imprime
 * ensuite. Le devis et la facture ensemble, sauf demande contraire : c'est ce
 * que faisait un réglage avant le 22 décembre 2026, et ce que la plupart des
 * suites supposent.
 */
export async function habiller(
  ctx: Ctx,
  change: Partial<ReglagesDuPapier> | ((r: ReglagesDuPapier) => ReglagesDuPapier | null),
  documents: readonly DocumentHabille[] = DOCUMENTS_HABILLES
): Promise<{ aEffacer: string[] } | null> {
  const aEffacer: string[] = [];
  for (const d of documents) {
    const c = await reglerUnDocument(ctx, d, typeof change === "function" ? change : (r) => ({ ...r, ...change }));
    if (!c) return null;
    aEffacer.push(...c.aEffacer);
  }
  aEffacer.push(...(await validerLesAllures(ctx)).aEffacer);
  return { aEffacer };
}

/** Un seul logo, le sien. */
export const leSien = (cle: string, mime = "image/png") => ({ logos: [{ id: null, cle, mime }] });

/** Un document tel que ses pièces le portent, relu. */
export const relire = (ctx: Ctx, document: DocumentHabille = "devis") => sesReglages(ctx, document);
