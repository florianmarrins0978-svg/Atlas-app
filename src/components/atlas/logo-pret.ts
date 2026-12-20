import { LOGO_MAX_OCTETS, LOGOS_ACCEPTES, logoCouche, refusDuLogo } from "@/lib/allure-documents";
import { cadreDuDessin, echelleDuRendu, tailleDuLogo, type Cadre } from "@/lib/logo-depuis-un-pdf";
import { estUnPdf } from "@/lib/type-de-fichier";

/**
 * Le logo choisi, prêt à partir : tel quel s'il est en PNG ou en JPEG et
 * léger, réduit s'il pèse plus que `LOGO_MAX_OCTETS` (une photo de téléphone,
 * 14 décembre 2026), peint en PNG s'il est en PDF (sa demande du 8 décembre
 * 2026). Le refus vient toujours de `refusDuLogo`, la même fonction que le
 * serveur.
 *
 * **Un seul chemin pour les trois images** : le logo de l'allure de ses
 * devis, l'image du fond de page, et le logo des services à la personne.
 * Deux copies de la même conversion finiraient par ne plus rendre le même
 * logo.
 */
export type LogoPret = { ok: true; logo: File } | { ok: false; raison: string };

/** Au-delà, ce n'est pas un logo : on ne le charge pas dans la mémoire du téléphone. */
const PDF_MAX_OCTETS = 15 * 1024 * 1024;

/** L'EXIF d'un JPEG est en tête, et un APP1 ne dépasse pas 64 Ko. */
const DEBUT_LU = 256 * 1024;

export async function logoPret(fichier: File): Promise<LogoPret> {
  if (!estUnPdf(fichier.type, fichier.name)) {
    const refus = refusDuLogo(fichier.type, fichier.size);
    // **Trop lourde, dans un format que le devis embarque : on la réduit.**
    // Une photo de téléphone pèse deux à cinq Mo, et le refus lui demandait de
    // la réduire lui-même, ce qu'un téléphone ne sait pas faire. Il a choisi
    // sa photo en fond de page, et rien ne se posait (14 décembre 2026).
    const tropLourde = refus !== null && (LOGOS_ACCEPTES as readonly string[]).includes(fichier.type) && fichier.size > LOGO_MAX_OCTETS;
    if (refus && !tropLourde) return { ok: false, raison: refus };
    // **Couchée, on la repeint debout** (16 décembre 2026) : le navigateur la
    // redresse, le devis non. La toile la peint comme elle se tient, et ne
    // garde pas le mot qui disait de la tourner. Une photo trop lourde passe
    // déjà par la toile.
    const couchee = !tropLourde && logoCouche(new Uint8Array(await fichier.slice(0, DEBUT_LU).arrayBuffer()), fichier.type);
    if (!tropLourde && !couchee) return { ok: true, logo: fichier };
    return imageReduite(fichier, refus ?? "Cette photo n'a pas pu être redressée. Prenez-en une plus légère.");
  }
  if (fichier.size > PDF_MAX_OCTETS) return { ok: false, raison: "Ce PDF est trop lourd pour un logo." };
  return logoDepuisUnPdf(fichier);
}

export type Format = "image/png" | "image/jpeg";

/**
 * Une photo réencodée en PNG pèserait cinq fois plus : elle reste en JPEG, à la
 * qualité des photos de tickets (`nettoyer-photo.ts`). Un PNG reste un PNG,
 * pour garder la transparence d'un logo.
 */
export function enImage(toile: HTMLCanvasElement, nom: string, format: Format): Promise<File | null> {
  const extension = format === "image/png" ? ".png" : ".jpg";
  return new Promise((resolve) =>
    toile.toBlob((b) => resolve(b ? new File([b], nom.replace(/\.[^.]+$/, "") + extension, { type: format }) : null), format, 0.85)
  );
}

/** Le cadre recopié sur une toile neuve, à la taille voulue. */
function recadrer(source: CanvasImageSource, cadre: Cadre, facteur: number): HTMLCanvasElement | null {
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

/**
 * Le cadre, ramené à 2 000 pixels au plus (`tailleDuLogo`), puis réduit
 * encore jusqu'à passer sous `LOGO_MAX_OCTETS`, plutôt que d'être refusé.
 * `"illisible"` : la toile manque ; `"trop chargée"` : rien ne passe.
 */
async function reduireJusquAPasser(source: CanvasImageSource, cadre: Cadre, nom: string, format: Format): Promise<File | "illisible" | "trop chargée"> {
  for (const facteur of [1, 0.75, 0.5, 0.35]) {
    const recadre = recadrer(source, cadre, facteur);
    const image = recadre && (await enImage(recadre, nom, format));
    if (!image) return "illisible";
    if (!refusDuLogo(image.type, image.size)) return image;
  }
  return "trop chargée";
}

async function imageReduite(fichier: File, refus: string): Promise<LogoPret> {
  // L'orientation de la prise de vue est appliquée par défaut
  // (`imageOrientation: "from-image"`) : une photo prise en portrait reste debout.
  const image = await createImageBitmap(fichier).catch(() => null);
  if (!image) return { ok: false, raison: "Cette image ne s'ouvre pas." };
  try {
    const r = await reduireJusquAPasser(image, { x: 0, y: 0, largeur: image.width, hauteur: image.height }, fichier.name, fichier.type === "image/png" ? "image/png" : "image/jpeg");
    if (r === "illisible") return { ok: false, raison: "Ce téléphone n'a pas pu lire cette image." };
    return r === "trop chargée" ? { ok: false, raison: refus } : { ok: true, logo: r };
  } finally {
    image.close();
  }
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

    // Un logo plein de dégradés peut dépasser 1,5 Mo en PNG.
    const r = await reduireJusquAPasser(toile, cadre, fichier.name, "image/png");
    if (r === "illisible") return { ok: false, raison: "Ce téléphone n'a pas pu lire le PDF." };
    return r === "trop chargée" ? { ok: false, raison: "Ce PDF est trop chargé pour un logo. Prenez-en un en PNG." } : { ok: true, logo: r };
  } finally {
    await document_.destroy();
  }
}
