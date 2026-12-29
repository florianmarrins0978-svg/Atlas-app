import { trouverLeTicket, type ImageRvba } from "@/lib/redresser-ticket";
import { feuilleARedresser, pageBlanchie, pageRedressee, PAGE_COTE_MAX } from "@/lib/page-photographiee";
import type { LogoDecoupe } from "@/lib/logo-de-la-photo";
import { estUnPdf } from "@/lib/type-de-fichier";
import { toileEnFichier } from "./logo-pret";
import { peindreLaPremierePage } from "./premiere-page";
import { toile, versToile } from "./nettoyer-photo";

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
  /**
   * Cette page en JPEG, que l'écran montre avec ce que la lecture y a trouvé
   * encadré, ou `null` : son téléphone n'a pas su la peindre. Celle d'une photo
   * est son envoi même ; celle d'un PDF, qui part tel quel, s'encode à part.
   */
  montree: { fichier: File; largeur: number; hauteur: number } | null;
};

const SANS_PAGE = (fichier: File): DocumentPrepare => ({ envoi: fichier, page: null, montree: null });
const enMontree = (fichier: File, page: ImageRvba) => ({ fichier, largeur: page.largeur, hauteur: page.hauteur });

function pixelsDe(source: CanvasImageSource, largeur: number, hauteur: number): ImageRvba | null {
  const t = toile(largeur, hauteur);
  if (!t) return null;
  t.ctx.drawImage(source, 0, 0, largeur, hauteur);
  const p = t.ctx.getImageData(0, 0, largeur, hauteur);
  return { data: p.data, largeur: p.width, hauteur: p.height };
}

async function pageDuPdf(fichier: File): Promise<ImageRvba | null> {
  // Le papier en blanc : la découpe cherche ce qui s'en écarte.
  const peinte = await peindreLaPremierePage(
    await fichier.arrayBuffer(),
    (largeur, hauteur) => PAGE_COTE_MAX / Math.max(largeur, hauteur),
    "rgb(255,255,255)",
    true
  );
  if (!peinte) return null;
  const p = peinte.contexte.getImageData(0, 0, peinte.toile.width, peinte.toile.height);
  return { data: p.data, largeur: p.width, hauteur: p.height };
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
    return await preparerSurLeTelephone(fichier);
  } catch (panne) {
    console.error("[photo du devis] la page n'a pas pu être préparée sur ce téléphone", panne);
    return SANS_PAGE(fichier);
  }
}

async function preparerSurLeTelephone(fichier: File): Promise<DocumentPrepare> {
  if (estUnPdf(fichier.type, fichier.name)) {
    const page = await pageDuPdf(fichier);
    const jpeg = page && (await pageEnJpeg(page, "page-lue"));
    return { envoi: fichier, page, montree: page && jpeg ? enMontree(jpeg, page) : null };
  }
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
  if (!page) return SANS_PAGE(fichier);
  const envoi = await pageEnJpeg(page, fichier.name || "devis");
  return envoi ? { envoi, page, montree: enMontree(envoi, page) } : SANS_PAGE(fichier);
}

async function pageEnJpeg(page: ImageRvba, nom: string): Promise<File | null> {
  const t = versToile(page);
  return t ? toileEnFichier(t, nom, "image/jpeg") : null;
}

/** Le logo découpé, en PNG : sa transparence est ce qui le pose sur un devis à fond crème. */
export async function logoEnPng(logo: LogoDecoupe): Promise<File | null> {
  const t = versToile(logo.image);
  return t ? toileEnFichier(t, "logo-de-la-photo", "image/png") : null;
}
