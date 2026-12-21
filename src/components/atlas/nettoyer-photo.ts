import { avisSurLaPhoto, nettoyerTicket, redresser, trouverLeTicket, type Coins, type ImageRvba, type TicketTrouve } from "@/lib/redresser-ticket";

/** La photo d'origine part réduite : 1 600 pixels suffisent à la garder comme pièce, sans peser un mégaoctet. */
const COTE_ORIGINALE = 1600;
/**
 * La photo lue pour trouver et redresser le ticket : la pleine finesse du
 * téléphone, bornée pour sa mémoire. Le ticket gardé monte à 2 400 pixels
 * (`COTE_GARDE`) : le ramener à 1 000, c'était perdre la moitié de sa netteté
 * (sa photo du 24 novembre 2026).
 */
const COTE_LU = 4000;

function enJpeg(toile: HTMLCanvasElement, nom: string): Promise<File | null> {
  return new Promise((resolve) =>
    toile.toBlob((b) => resolve(b ? new File([b], nom.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : null), "image/jpeg", 0.85)
  );
}

/** Une toile neuve et son contexte, ou `null` quand le téléphone n'en donne pas. */
export function toile(largeur: number, hauteur: number): { toile: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const t = document.createElement("canvas");
  t.width = largeur;
  t.height = hauteur;
  const ctx = t.getContext("2d");
  return ctx ? { toile: t, ctx } : null;
}

/** Une image en pixels, posée sur une toile : pour l'envoyer, ou pour la montrer. */
export function versToile(img: ImageRvba): HTMLCanvasElement | null {
  const t = toile(img.largeur, img.hauteur);
  if (!t) return null;
  t.ctx.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.largeur, img.hauteur), 0, 0);
  return t.toile;
}

/** Ce qui part au serveur pour un ticket photographié. */
export type PhotoDuTicket = {
  /** La photo telle que prise, réduite : c'est la pièce. */
  originale: File;
  /** Le ticket seul, redressé et nettoyé comme un scan ; `null` quand il n'est pas gardé. */
  nette: File | null;
};

/**
 * La photo lue dans le téléphone : l'originale prête à partir, ses pixels, et
 * ce que la règle y a trouvé. `image` est `null` quand le navigateur ne sait pas
 * la décoder (certains HEIC) : elle part alors entière, et le serveur sait la
 * refuser avec la bonne phrase (`photo-entrante.ts`), ce que ce module ne
 * saurait pas dire.
 */
export type PhotoLue = {
  originale: File;
  nom: string;
  image: ImageRvba | null;
  /** La photo lue, sur une toile : la feuille des coins la montre, et sa loupe y lit. */
  toile: HTMLCanvasElement | null;
  trouve: TicketTrouve | null;
};

export async function lirePhotoDuTicket(fichier: File): Promise<PhotoLue> {
  const nom = fichier.name || "ticket";
  let image: ImageBitmap;
  try {
    // L'orientation de la prise de vue est appliquée par défaut
    // (`imageOrientation: "from-image"`) : un ticket pris en portrait reste debout.
    image = await createImageBitmap(fichier);
  } catch {
    // Le navigateur ne sait pas lire ce format : la photo part entière, le
    // serveur dira quoi faire.
    return { originale: fichier, nom, image: null, toile: null, trouve: null };
  }
  const dessiner = (cote: number) => {
    const e = Math.min(1, cote / Math.max(image.width, image.height));
    const t = toile(Math.round(image.width * e), Math.round(image.height * e));
    t?.ctx.drawImage(image, 0, 0, t.toile.width, t.toile.height);
    return t;
  };
  const petite = dessiner(COTE_ORIGINALE);
  const lue = dessiner(COTE_LU);
  image.close();
  const originale = (petite && (await enJpeg(petite.toile, nom))) ?? fichier;
  if (!lue) return { originale, nom, image: null, toile: null, trouve: null };
  const pixels = lue.ctx.getImageData(0, 0, lue.toile.width, lue.toile.height);
  const img: ImageRvba = { data: pixels.data, largeur: pixels.width, hauteur: pixels.height };
  return { originale, nom, image: img, toile: lue.toile, trouve: trouverLeTicket(img) };
}

/**
 * Le ticket redressé sur des coins, nettoyé, prêt à partir, et ce que le
 * téléphone dit de la photo (floue, ticket trop loin). Les coins sont ceux que
 * la règle a trouvés, ou ceux qu'il a posés du doigt.
 */
export async function ticketSurSesCoins(lue: PhotoLue, coins: Coins): Promise<{ nette: File | null; avis: string | null; apercu: HTMLCanvasElement | null }> {
  if (!lue.image) return { nette: null, avis: null, apercu: null };
  const r = redresser(lue.image, coins);
  const apercu = versToile(r.image);
  return { nette: apercu ? await enJpeg(apercu, `${lue.nom.replace(/\.[^.]+$/, "")}-net`) : null, avis: avisSurLaPhoto(r), apercu };
}

/**
 * Une photo de facture, sans feuille ni question : redressée quand le téléphone
 * la trouve avec assurance, entière sinon. Une seule pièce part, comme avant
 * (la facture faite hors de Cause jointe à un virement).
 */
export async function photoRedresseeOuEntiere(fichier: File): Promise<File> {
  const lue = await lirePhotoDuTicket(fichier);
  if (!lue.image) return lue.originale;
  const propre = nettoyerTicket(lue.image);
  const t = propre ? versToile(propre.image) : null;
  return (t && (await enJpeg(t, `${lue.nom.replace(/\.[^.]+$/, "")}-net`))) ?? lue.originale;
}
