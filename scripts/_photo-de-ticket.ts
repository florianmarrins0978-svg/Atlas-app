import { writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

/**
 * LA PHOTO D'UN TICKET, FABRIQUÉE : elle dit exactement où est le ticket, et
 * elle passe pour une vraie aux yeux de la règle (`src/lib/redresser-ticket.ts`).
 *
 * **Le ticket est grand et son texte serré**, comme chez lui. La première
 * version (440 px de large, une raie tous les 36 px) était jugée « floue » et
 * « trop loin » dès que la prise de vue s'est mise à le dire (29 novembre 2026) :
 * la netteté se mesure sur des caractères, pas sur des raies espacées.
 */

export const LARGEUR_PHOTO = 1800;
export const HAUTEUR_PHOTO = 2400;
export const LARGEUR_TICKET = 760;
export const HAUTEUR_TICKET = 1800;
const PENTE = (7 * Math.PI) / 180;

/** Un point du ticket (u, v) dans la photo. */
function versPhoto(u: number, v: number): [number, number] {
  const x = u - LARGEUR_TICKET / 2;
  const y = v - HAUTEUR_TICKET / 2;
  return [LARGEUR_PHOTO / 2 + x * Math.cos(PENTE) - y * Math.sin(PENTE), HAUTEUR_PHOTO / 2 + x * Math.sin(PENTE) + y * Math.cos(PENTE)];
}

/** Les quatre coins du ticket dans la photo, dans l'ordre de la règle : haut gauche, haut droit, bas droit, bas gauche. */
export const COINS_DU_TICKET = [versPhoto(0, 0), versPhoto(LARGEUR_TICKET, 0), versPhoto(LARGEUR_TICKET, HAUTEUR_TICKET), versPhoto(0, HAUTEUR_TICKET)];

/** Des lignes de caractères de 18 px sur 11, une ligne blanche toutes les six. */
function encre(u: number, v: number): boolean {
  const ligne = Math.floor(v / 30);
  const dansLaLigne = v % 30;
  if (u < 50 || u > LARGEUR_TICKET - 50 || dansLaLigne >= 18 || ligne % 6 === 5) return false;
  const c = Math.floor((u - 50) / 14);
  const x = (u - 50) % 14;
  if (x >= 11) return false;
  const forme = (c * 7 + ligne * 13) % 5;
  return x < 2 || (forme > 1 && dansLaLigne < 2) || (forme > 2 && x > 8) || (forme === 4 && dansLaLigne > 15);
}

/**
 * Le ticket, penché de 7 degrés sur une table en bois. Avec `carte`, une carte
 * de visite claire touche son bord droit : le téléphone doute, et demande les
 * coins. Avec `flou`, un flou gaussien de ce rayon.
 */
export async function photoDeTicket({ carte = false, flou = 0 }: { carte?: boolean; flou?: number } = {}): Promise<Buffer> {
  const W = LARGEUR_PHOTO;
  const H = HAUTEUR_PHOTO;
  const data = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = x - W / 2;
      const dy = y - H / 2;
      const u = dx * Math.cos(PENTE) + dy * Math.sin(PENTE) + LARGEUR_TICKET / 2;
      const v = -dx * Math.sin(PENTE) + dy * Math.cos(PENTE) + HAUTEUR_TICKET / 2;
      const surLeTicket = u >= 0 && v >= 0 && u < LARGEUR_TICKET && v < HAUTEUR_TICKET;
      const surLaCarte = carte && !surLeTicket && u >= LARGEUR_TICKET - 20 && u < LARGEUR_TICKET + 330 && v >= 500 && v < 720;
      const [r, g, b] = surLeTicket ? (encre(u, v) ? [40, 40, 38] : [244, 242, 236]) : surLaCarte ? [236, 233, 226] : [122, 74, 36];
      const k = (y * W + x) * 3;
      data[k] = r;
      data[k + 1] = g;
      data[k + 2] = b;
    }
  let image = sharp(data, { raw: { width: W, height: H, channels: 3 } });
  if (flou) image = image.blur(flou);
  return image.jpeg({ quality: 90 }).toBuffer();
}

/**
 * Ce que filme la fausse caméra de Chromium : la photo du ticket, cadrée en
 * portrait 1080 × 1920 autour de lui, comme un téléphone tenu au dessus. Rendu :
 * le chemin du fichier écrit dans `dossier`, à passer à `optionsDeLaFausseCamera`.
 */
export async function filmDuTicket(dossier: string, nom: string, flou = 0): Promise<string> {
  const image = await sharp(await photoDeTicket({ flou })).extract({ left: 360, top: 240, width: 1080, height: 1920 }).jpeg({ quality: 92 }).toBuffer();
  const chemin = join(dossier, `${nom}.mjpeg`);
  writeFileSync(chemin, image);
  return chemin;
}

/** Les options d'un Chromium dont la caméra, acceptée sans question, filme `fichier` sans fin. */
export function optionsDeLaFausseCamera(fichier: string): string[] {
  return ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-video-capture=${fichier}`];
}
