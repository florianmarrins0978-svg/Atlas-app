import { refusDuPdfImporte } from "./import/lire-piece";
import { preparerPhotoEntrante } from "./photo-entrante";
import { verifierTailleFichier } from "./upload-limits";
import { logger } from "./logger";

/**
 * UN DOCUMENT QUE L'IA VA LIRE : une photo, ou un PDF.
 *
 * **Sa demande du 8 décembre 2026 :** *« au moment d'apporter un devis, ce
 * qu'il faudrait, c'est pouvoir importer en PDF »*. Son devis d'un autre
 * logiciel est un PDF reçu par courriel : il devait l'imprimer, puis le
 * photographier, pour qu'Atlas en reprenne l'allure. Les deux fournisseurs de
 * vision lisent un PDF tel quel (`anthropic.ts`, `openai.ts`) ; seule la porte
 * le refusait.
 *
 * **Une photo passe TOUJOURS par la porte des images** (`photo-entrante.ts`) :
 * rien ne part chez le fournisseur sans être nettoyé. Ce fichier n'en est pas
 * une seconde, il l'appelle.
 *
 * **Le PDF part tel quel, et c'est la règle de l'import des pièces**
 * (`api/pieces-importees`) : Atlas ne sait pas réécrire un PDF sans risquer de
 * l'abîmer. Ici, rien n'est rangé : il est lu, puis oublié.
 *
 * **Un PDF se reconnaît à ses octets**, jamais au type annoncé : un fichier
 * tiré de « Fichiers » arrive parfois en « application/octet-stream », ou sans
 * type du tout. Annoncé PDF sans en être un, il est refusé comme tel.
 */

/**
 * Chaque page se paie à la lecture. Un devis en compte une à trois ; au-delà
 * de dix, c'est un catalogue, et le fournisseur refuse de toute façon après
 * cent.
 */
export const PAGES_MAX_A_LIRE = 10;

export type DocumentALire = {
  /** Les octets, en base64, sans le préfixe `data:`. Une photo est NETTOYÉE. */
  base64: string;
  mimeType: string;
};

export type ResultatDocumentALire = { ok: true; document: DocumentALire } | { ok: false; raison: string };

const SIGNATURE_PDF = "%PDF-";

/**
 * @param quoi  D'où vient le document, pour le journal seulement.
 * @param bornePlusSerree  La même que celle de la porte des images : elle borne
 *   une facture de lecture, et vaut pour le PDF comme pour la photo.
 */
export async function preparerDocumentALire(
  fichier: unknown,
  quoi: string,
  bornePlusSerree?: { octets: number; message: string }
): Promise<ResultatDocumentALire> {
  if (!(fichier instanceof File) || fichier.size === 0) {
    return { ok: false, raison: "Aucun fichier reçu." };
  }

  // La taille AVANT de lire les octets, comme la porte des images.
  const taille = verifierTailleFichier(fichier);
  if (!taille.ok) return { ok: false, raison: taille.message };
  if (bornePlusSerree && fichier.size > bornePlusSerree.octets) {
    return { ok: false, raison: bornePlusSerree.message };
  }

  const tete = new TextDecoder().decode(new Uint8Array(await fichier.slice(0, SIGNATURE_PDF.length).arrayBuffer()));
  const annoncePdf = fichier.type.split(";")[0].trim().toLowerCase() === "application/pdf";

  if (tete === SIGNATURE_PDF || annoncePdf) {
    const octets = new Uint8Array(await fichier.arrayBuffer());
    const refus = await refusDuPdfImporte(octets, PAGES_MAX_A_LIRE);
    if (refus) {
      logger.info("PDF à lire refusé", { quoi, refus });
      return { ok: false, raison: refus };
    }
    return { ok: true, document: { base64: Buffer.from(octets).toString("base64"), mimeType: "application/pdf" } };
  }

  // La borne est déjà tenue au-dessus, pour les deux.
  const prete = await preparerPhotoEntrante(fichier, quoi);
  if (!prete.ok) return { ok: false, raison: prete.raison };
  return { ok: true, document: { base64: prete.photo.octets.toString("base64"), mimeType: prete.photo.mimeType } };
}
