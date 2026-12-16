import { trouverLeTicket, type ImageRvba } from "@/lib/redresser-ticket";
import { feuilleARedresser, pageBlanchie, pageRedressee, PAGE_COTE_MAX } from "@/lib/page-photographiee";
import type { LogoDecoupe } from "@/lib/logo-de-la-photo";
import { estUnPdf } from "@/lib/type-de-fichier";
import { versToile } from "./nettoyer-photo";

/**
 * LE DEVIS PHOTOGRAPHIÉ, PRÉPARÉ SUR LE TÉLÉPHONE (sa planche du 16 décembre
 * 2026, `appli/soignee/photo-reprend-le-logo.html`).
 *
 * **Ce qui part, c'est la PAGE, plus la photo** : la feuille remise droite et
 * blanchie (`page-photographiee.ts`). L'IA y lit les couleurs sans la table ni
 * la lampe autour, et le cadre du logo qu'elle rend tombe sur la page que le
 * téléphone garde : c'est là que le logo se découpe ensuite
 * (`decouperLeLogo`). Le banc l'a mesuré ainsi, étape 4.
 *
 * **Un PDF part tel quel**, comme avant (`document-a-lire.ts`) : ses pages
 * suivantes portent parfois les conditions. Sa première page est seulement
 * peinte ici, sur du blanc, pour que le logo s'y découpe.
 *
 * **Une photo que le navigateur ne sait pas lire part entière** (certains
 * HEIC) : le serveur sait la refuser avec la bonne phrase
 * (`photo-entrante.ts`), et il n'y a simplement pas de logo à découper.
 */

/** La photo est lue à 2 400 pixels au plus : assez pour une page de 1 600, sans la mémoire de 12 millions de pixels. */
const COTE_LU = 2400;

export type DocumentPrepare = {
  /** Ce qui part au serveur. */
  envoi: File;
  /** La page où le logo se découpera, ou `null` : rien à découper. */
  page: ImageRvba | null;
};

function toile(largeur: number, hauteur: number): { toile: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const t = document.createElement("canvas");
  t.width = largeur;
  t.height = hauteur;
  const ctx = t.getContext("2d", { willReadFrequently: true });
  return ctx ? { toile: t, ctx } : null;
}

function enFichier(t: HTMLCanvasElement, nom: string, type: "image/jpeg" | "image/png"): Promise<File | null> {
  const extension = type === "image/png" ? ".png" : ".jpg";
  return new Promise((resolve) =>
    t.toBlob((b) => resolve(b ? new File([b], nom.replace(/\.[^.]+$/, "") + extension, { type }) : null), type, 0.9)
  );
}

function pixelsDe(source: CanvasImageSource, largeur: number, hauteur: number): ImageRvba | null {
  const t = toile(largeur, hauteur);
  if (!t) return null;
  t.ctx.drawImage(source, 0, 0, largeur, hauteur);
  const p = t.ctx.getImageData(0, 0, largeur, hauteur);
  return { data: p.data, largeur: p.width, hauteur: p.height };
}

async function pageDuPdf(fichier: File): Promise<ImageRvba | null> {
  // Chargé à l'appui, comme pour un logo en PDF (`logo-pret.ts`).
  const pdfjs = await import("pdfjs-dist/webpack.mjs");
  const document_ = await pdfjs.getDocument({ data: await fichier.arrayBuffer(), isEvalSupported: false }).promise;
  try {
    const page = await document_.getPage(1);
    const naturelle = page.getViewport({ scale: 1 });
    const vue = page.getViewport({ scale: PAGE_COTE_MAX / Math.max(naturelle.width, naturelle.height) });
    const t = toile(Math.ceil(vue.width), Math.ceil(vue.height));
    if (!t) return null;
    // Le papier en blanc : la découpe cherche ce qui s'en écarte.
    await page.render({ canvas: t.toile, canvasContext: t.ctx, viewport: vue, background: "rgb(255,255,255)" }).promise;
    const p = t.ctx.getImageData(0, 0, t.toile.width, t.toile.height);
    return { data: p.data, largeur: p.width, hauteur: p.height };
  } finally {
    await document_.destroy();
  }
}

/**
 * Le document à envoyer, et la page où le logo se découpera.
 *
 * **La page préparée sert le logo, elle ne retient jamais la lecture.** Un
 * téléphone qui ne sait pas la peindre (un PDF protégé ou que pdf.js refuse,
 * une photo que le navigateur n'ouvre pas, la mémoire qui manque) envoie le
 * document tel qu'il le faisait avant la planche : les couleurs, la police et
 * les mentions se lisent quand même, et l'écran dit que le logo n'a pas pu
 * être découpé. Un refus levé ici ferait tomber l'écran entier.
 */
export async function preparerLeDocument(fichier: File): Promise<DocumentPrepare> {
  try {
    return await preparer(fichier);
  } catch (panne) {
    console.error("[photo du devis] la page n'a pas pu être préparée sur ce téléphone", panne);
    return { envoi: fichier, page: null };
  }
}

async function preparer(fichier: File): Promise<DocumentPrepare> {
  if (estUnPdf(fichier.type, fichier.name)) return { envoi: fichier, page: await pageDuPdf(fichier) };
  // L'orientation de la prise de vue est appliquée par défaut : une page
  // prise en portrait reste debout.
  const bitmap = await createImageBitmap(fichier);
  let page: ImageRvba | null;
  try {
    const reduite = (cote: number) => {
      const e = Math.min(1, cote / Math.max(bitmap.width, bitmap.height));
      return pixelsDe(bitmap, Math.round(bitmap.width * e), Math.round(bitmap.height * e));
    };
    const lue = reduite(COTE_LU);
    const coins = lue && feuilleARedresser(trouverLeTicket(lue), lue.largeur, lue.hauteur);
    // Remise droite, elle vient d'une photo : son blanc lui est rendu. Sans
    // feuille autour (un scan, une capture), la page est la photo, telle quelle.
    page = lue && coins ? pageBlanchie(pageRedressee(lue, coins)) : reduite(PAGE_COTE_MAX);
  } finally {
    bitmap.close();
  }
  if (!page) return { envoi: fichier, page: null };
  const t = versToile(page);
  const envoi = t && (await enFichier(t, fichier.name || "devis", "image/jpeg"));
  return envoi ? { envoi, page } : { envoi: fichier, page: null };
}

/** Le logo découpé, en PNG : sa transparence est ce qui le pose sur un devis à fond crème. */
export async function logoEnPng(logo: LogoDecoupe): Promise<File | null> {
  const t = versToile(logo.image);
  return t ? enFichier(t, "logo-de-la-photo", "image/png") : null;
}
