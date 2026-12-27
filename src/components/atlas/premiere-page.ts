/**
 * La première page d'un PDF peinte sur une toile, `definition` pixels par
 * point : « Placer mon logo » la coupe en morceaux, « Votre tableau » la
 * montre entière. `null` : ce téléphone n'a pas pu la peindre.
 *
 * **Le contexte se donne, il ne se laisse pas créer** : sur la toile seule,
 * pdf.js 5 ouvre un contexte OPAQUE (`alpha: false`), et un fond transparent
 * demandé devient noir. C'est la page noire que son patron a vue le
 * 9 décembre 2026 en agrandissant le logo.
 */
export async function peindreLaPremierePage(octets: Uint8Array, definition: number, fond: string): Promise<HTMLCanvasElement | null> {
  const pdfjs = await import("pdfjs-dist/webpack.mjs");
  const document_ = await pdfjs.getDocument({ data: octets }).promise;
  try {
    const page = await document_.getPage(1);
    const vue = page.getViewport({ scale: definition });
    const toile = document.createElement("canvas");
    toile.width = Math.ceil(vue.width);
    toile.height = Math.ceil(vue.height);
    const contexte = toile.getContext("2d");
    if (!contexte) return null;
    await page.render({ canvas: toile, canvasContext: contexte, viewport: vue, background: fond }).promise;
    return toile;
  } finally {
    await document_.destroy();
  }
}
