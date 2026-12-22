import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { bandesDuTicket } from "@/lib/bandes-du-ticket";
import type { ImagePourLecture } from "./ai/providers/llm/interface";

/**
 * UNE PIÈCE EN MORCEAUX que l'IA sait lire, dans l'ordre du papier.
 *
 * Deux limites tiennent chacune à la taille du document : ce que le modèle voit
 * d'une grande image (`src/lib/bandes-du-ticket.ts`), et le temps que prend une
 * longue réponse. Un morceau borne les deux : un ticket redressé se coupe entre
 * deux lignes, un PDF se coupe entre deux pages.
 *
 * Une photo prise telle quelle reste entière : on ne coupe entre les lignes
 * qu'un papier remis droit.
 */

/** Un appel par morceau, tous en même temps : au-delà de vingt pages, elles se lisent à plusieurs par morceau. */
const MORCEAUX_MAX = 20;

/** Au-delà, ce n'est pas la photo d'un téléphone : elle ne s'ouvre pas dans la mémoire du serveur. */
const PIXELS_MAX = 30_000_000;

/**
 * La plus grande image qu'un modèle lit sans la réduire (Anthropic : 1 568
 * pixels de côté, 1,15 million en tout ; OpenAI ramène en plus le petit côté à
 * 768). Une bande y est amenée, agrandie s'il le faut : agrandir n'ajoute rien
 * au ticket, mais le modèle regarde une petite image de moins près. Un ticket
 * de 160 lignes, large de 480 pixels : 133 lignes justes sur 156 telles
 * quelles, 156 agrandies.
 */
const COTE_LU_MAX = 1568;
const SURFACE_LUE_MAX = 1_150_000;
const aLaTailleDeLecture = (b: { largeur: number; hauteur: number }) =>
  Math.min(Math.sqrt(SURFACE_LUE_MAX / (b.largeur * b.hauteur)), COTE_LU_MAX / Math.max(b.largeur, b.hauteur));

const morceau = (octets: Uint8Array, mimeType: string): ImagePourLecture => ({ base64: Buffer.from(octets).toString("base64"), mimeType });

export async function morceauxALire(piece: { octets: Buffer; mimeType: string; redressee: boolean }): Promise<ImagePourLecture[]> {
  const entiere = [morceau(piece.octets, piece.mimeType)];
  if (piece.mimeType === "application/pdf") return pagesDuPdf(piece.octets, entiere);
  if (!piece.redressee) return entiere;
  const { data, info } = await sharp(piece.octets, { limitInputPixels: PIXELS_MAX }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const bandes = bandesDuTicket({ data: new Uint8ClampedArray(data), largeur: info.width, hauteur: info.height }, MORCEAUX_MAX);
  if (bandes.length === 1) return entiere;
  return Promise.all(
    bandes.map(async (b) => {
      const brut = { width: b.largeur, height: b.hauteur, channels: 4 as const };
      return morceau(await sharp(b.data, { raw: brut }).removeAlpha().resize({ width: Math.round(b.largeur * aLaTailleDeLecture(b)) }).jpeg({ quality: 88 }).toBuffer(), "image/jpeg");
    })
  );
}

async function pagesDuPdf(octets: Buffer, entiere: ImagePourLecture[]): Promise<ImagePourLecture[]> {
  const source = await PDFDocument.load(octets, { updateMetadata: false });
  if (source.getPageCount() <= 1) return entiere;
  const parMorceau = Math.ceil(source.getPageCount() / MORCEAUX_MAX);
  const morceaux: ImagePourLecture[] = [];
  for (let i = 0; i < source.getPageCount(); i += parMorceau) {
    const partie = await PDFDocument.create();
    for (const page of await partie.copyPages(source, source.getPageIndices().slice(i, i + parMorceau))) partie.addPage(page);
    morceaux.push(morceau(await partie.save(), "application/pdf"));
  }
  return morceaux;
}
