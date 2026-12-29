/**
 * La première page d'un PDF peinte sur une toile, à l'échelle que sa taille
 * en points demande : « Placer mon logo » la coupe en morceaux, « Votre
 * tableau » la montre entière, la photo du devis et le logo en PDF y lisent
 * leurs pixels (`lirePixels`). `null` : ce téléphone n'a pas pu la peindre ;
 * un PDF que pdf.js refuse d'ouvrir lève `PdfQuiNeSOuvrePas`, et rien d'autre
 * ne la lève : une peinture ratée n'est pas la faute du fichier.
 *
 * **Chargé à l'appui, jamais au départ**, comme la visionneuse : la
 * bibliothèque pèse plus que tout l'écran des réglages.
 *
 * **Le contexte se donne, il ne se laisse pas créer** : sur la toile seule,
 * pdf.js 5 ouvre un contexte OPAQUE (`alpha: false`), et un fond transparent
 * demandé devient noir. C'est la page noire que son patron a vue le
 * 9 décembre 2026 en agrandissant le logo.
 */
/** Le fichier lui-même refusé par pdf.js : protégé par un mot de passe, ou abîmé. */
export class PdfQuiNeSOuvrePas extends Error {
  constructor(readonly protege: boolean) {
    super(protege ? "PDF protégé par un mot de passe" : "PDF que pdf.js n'ouvre pas");
    this.name = "PdfQuiNeSOuvrePas";
  }
}

export async function peindreLaPremierePage(
  octets: ArrayBuffer | Uint8Array,
  echelle: (largeur: number, hauteur: number) => number,
  fond: string,
  lirePixels = false
): Promise<{ toile: HTMLCanvasElement; contexte: CanvasRenderingContext2D } | null> {
  const pdfjs = await import("pdfjs-dist/webpack.mjs");
  const document_ = await pdfjs.getDocument({ data: octets, isEvalSupported: false }).promise.catch((err: unknown) => {
    throw new PdfQuiNeSOuvrePas(err instanceof Error && err.name === "PasswordException");
  });
  try {
    const page = await document_.getPage(1);
    const naturelle = page.getViewport({ scale: 1 });
    const vue = page.getViewport({ scale: echelle(naturelle.width, naturelle.height) });
    const toile = document.createElement("canvas");
    toile.width = Math.ceil(vue.width);
    toile.height = Math.ceil(vue.height);
    const contexte = toile.getContext("2d", { willReadFrequently: lirePixels });
    if (!contexte) return null;
    await page.render({ canvas: toile, canvasContext: contexte, viewport: vue, background: fond }).promise;
    return { toile, contexte };
  } finally {
    await document_.destroy();
  }
}
