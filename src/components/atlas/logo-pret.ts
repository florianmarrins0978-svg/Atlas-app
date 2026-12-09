import { refusDuLogo } from "@/lib/allure-documents";
import { cadreDuDessin, echelleDuRendu, tailleDuLogo, type Cadre } from "@/lib/logo-depuis-un-pdf";
import { estUnPdf } from "@/lib/type-de-fichier";

/**
 * Le logo choisi, prêt à partir : tel quel s'il est en PNG ou en JPEG, peint
 * en PNG s'il est en PDF (sa demande du 8 décembre 2026). Le refus vient
 * toujours de `refusDuLogo`, la même fonction que le serveur.
 *
 * **Un seul chemin pour les deux logos** : celui de l'allure de ses devis et
 * celui des services à la personne. Deux copies de la même conversion
 * finiraient par ne plus rendre le même logo.
 */
export type LogoPret = { ok: true; logo: File } | { ok: false; raison: string };

/** Au-delà, ce n'est pas un logo : on ne le charge pas dans la mémoire du téléphone. */
const PDF_MAX_OCTETS = 15 * 1024 * 1024;

export async function logoPret(fichier: File): Promise<LogoPret> {
  if (!estUnPdf(fichier.type, fichier.name)) {
    const refus = refusDuLogo(fichier.type, fichier.size);
    return refus ? { ok: false, raison: refus } : { ok: true, logo: fichier };
  }
  if (fichier.size > PDF_MAX_OCTETS) return { ok: false, raison: "Ce PDF est trop lourd pour un logo." };
  return logoDepuisUnPdf(fichier);
}

function enPng(toile: HTMLCanvasElement, nom: string): Promise<File | null> {
  return new Promise((resolve) =>
    toile.toBlob((b) => resolve(b ? new File([b], nom.replace(/\.pdf$/i, "") + ".png", { type: "image/png" }) : null), "image/png")
  );
}

/** Le cadre recopié sur une toile neuve, à la taille voulue. */
function recadrer(source: HTMLCanvasElement, cadre: Cadre, facteur: number): HTMLCanvasElement | null {
  const taille = tailleDuLogo(cadre, facteur);
  const toile = document.createElement("canvas");
  toile.width = taille.largeur;
  toile.height = taille.hauteur;
  const ctx = toile.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, cadre.x, cadre.y, cadre.largeur, cadre.hauteur, 0, 0, taille.largeur, taille.hauteur);
  return toile;
}

async function logoDepuisUnPdf(fichier: File): Promise<LogoPret> {
  // **Chargé à l'appui, jamais au départ**, comme la visionneuse : la
  // bibliothèque pèse plus que tout l'écran des réglages.
  const pdfjs = await import("pdfjs-dist/webpack.mjs");
  const ouvert = await pdfjs
    .getDocument({ data: await fichier.arrayBuffer(), isEvalSupported: false })
    .promise.then((document_) => ({ document_ }))
    .catch((err: unknown) => ({
      raison: err instanceof Error && err.name === "PasswordException" ? "Ce PDF est protégé par un mot de passe." : "Ce PDF ne s'ouvre pas.",
    }));
  if ("raison" in ouvert) return { ok: false, raison: ouvert.raison };
  const { document_ } = ouvert;
  try {
    const page = await document_.getPage(1);
    const naturelle = page.getViewport({ scale: 1 });
    const vue = page.getViewport({ scale: echelleDuRendu(naturelle.width, naturelle.height) });
    const toile = document.createElement("canvas");
    toile.width = Math.ceil(vue.width);
    toile.height = Math.ceil(vue.height);
    const ctx = toile.getContext("2d", { willReadFrequently: true });
    if (!ctx) return { ok: false, raison: "Ce téléphone n'a pas pu lire le PDF." };
    // Un fond transparent : pdf.js peint la page en blanc sans cela. Et le
    // contexte se donne : sur la toile seule, pdf.js 5 en ouvre un OPAQUE, où
    // ce fond devient noir (la page de « Placer mon logo », 9 décembre 2026).
    await page.render({ canvas: toile, canvasContext: ctx, viewport: vue, background: "rgba(0,0,0,0)" }).promise;

    const cadre = cadreDuDessin(ctx.getImageData(0, 0, toile.width, toile.height).data, toile.width, toile.height);
    if (!cadre) return { ok: false, raison: "La première page de ce PDF est vide." };

    // Un logo plein de dégradés peut dépasser 1,5 Mo en PNG : on le réduit
    // jusqu'à ce qu'il passe, plutôt que de le refuser.
    for (const facteur of [1, 0.75, 0.5, 0.35]) {
      const recadre = recadrer(toile, cadre, facteur);
      const logo = recadre && (await enPng(recadre, fichier.name));
      if (!logo) return { ok: false, raison: "Ce téléphone n'a pas pu lire le PDF." };
      if (!refusDuLogo(logo.type, logo.size)) return { ok: true, logo };
    }
    return { ok: false, raison: "Ce PDF est trop chargé pour un logo. Prenez-en un en PNG." };
  } finally {
    await document_.destroy();
  }
}
