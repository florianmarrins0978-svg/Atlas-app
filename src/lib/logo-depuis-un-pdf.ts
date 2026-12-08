/**
 * SON LOGO EN PDF : ce qui se décide, sans écran ni navigateur.
 *
 * **Sa demande du 8 décembre 2026 :** *« pouvoir importer en PDF et pouvoir
 * aller dans Fichiers, même pour le logo »*. Un imprimeur, un graphiste, NOVA
 * pour les services à la personne : un logo arrive souvent en PDF. Le devis,
 * lui, n'embarque qu'un PNG ou un JPEG (`LOGOS_ACCEPTES`).
 *
 * **La conversion se fait sur le téléphone, et c'est délibéré.** Le serveur
 * garde sa porte telle qu'elle est : un PNG, nettoyé, de moins de 1,5 Mo. Rien
 * de nouveau ne s'y ouvre ; le PDF ne quitte jamais l'appareil. Le dessin de sa
 * première page est peint (pdf.js, déjà chargé par la visionneuse), puis
 * recadré sur ce qui est dessiné : un logo exporté en PDF est souvent posé
 * dans le coin d'une page A4 entière.
 *
 * **Le fond reste transparent** : peint en blanc, le logo ferait un rectangle
 * sur un devis à fond crème.
 */

/** La toile peinte ne dépasse pas huit millions de pixels : la mémoire d'un téléphone. */
export const PIXELS_RENDU_MAX = 8_000_000;
/** Jamais plus de huit pixels par point : au-delà, rien ne se voit de plus à l'impression. */
export const ECHELLE_MAX = 8;
/** Le logo gardé ne dépasse pas 2 000 pixels sur son grand côté : bien plus qu'il n'en faut sur un A4. */
export const COTE_LOGO_MAX = 2000;

/** Un PDF, au type annoncé ou, à défaut, au nom : un fichier tiré de « Fichiers » arrive parfois sans type. */
export function estUnPdf(type: string, nom: string): boolean {
  const t = type.split(";")[0].trim().toLowerCase();
  if (t === "application/pdf") return true;
  return (t === "" || t === "application/octet-stream") && /\.pdf$/i.test(nom.trim());
}

/** L'échelle de peinture d'une page de `largeur` × `hauteur` points. */
export function echelleDuRendu(largeurPt: number, hauteurPt: number): number {
  if (largeurPt <= 0 || hauteurPt <= 0) return 1;
  return Math.min(ECHELLE_MAX, Math.sqrt(PIXELS_RENDU_MAX / (largeurPt * hauteurPt)));
}

export type Cadre = { x: number; y: number; largeur: number; hauteur: number };

/**
 * Un pixel « dessiné » : assez opaque, et pas blanc. Le blanc compte comme du
 * vide, sans quoi un PDF qui peint sa page en blanc garderait la page entière.
 * Il n'est que RECADRÉ, jamais effacé : un blanc à l'intérieur du logo reste.
 */
function dessine(r: number, g: number, b: number, a: number): boolean {
  return a >= 16 && !(r >= 245 && g >= 245 && b >= 245);
}

/**
 * Le cadre de ce qui est dessiné, avec une petite marge pour ne pas rogner
 * l'adoucissement des bords. `null` quand la page est vide.
 */
export function cadreDuDessin(rvba: Uint8ClampedArray | Uint8Array, largeur: number, hauteur: number): Cadre | null {
  let gauche = largeur;
  let droite = -1;
  let haut = hauteur;
  let bas = -1;
  for (let y = 0; y < hauteur; y++) {
    const ligne = y * largeur * 4;
    for (let x = 0; x < largeur; x++) {
      const i = ligne + x * 4;
      if (!dessine(rvba[i], rvba[i + 1], rvba[i + 2], rvba[i + 3])) continue;
      if (x < gauche) gauche = x;
      if (x > droite) droite = x;
      if (y < haut) haut = y;
      if (y > bas) bas = y;
    }
  }
  if (droite < 0) return null;
  const marge = Math.max(2, Math.round(Math.max(droite - gauche, bas - haut) * 0.01));
  const x = Math.max(0, gauche - marge);
  const y = Math.max(0, haut - marge);
  return {
    x,
    y,
    largeur: Math.min(largeur, droite + marge + 1) - x,
    hauteur: Math.min(hauteur, bas + marge + 1) - y,
  };
}

/** La taille du logo gardé : le cadre, ramené sous `COTE_LOGO_MAX` à proportion gardée, puis réduit d'un `facteur`. */
export function tailleDuLogo(cadre: Cadre, facteur = 1): { largeur: number; hauteur: number } {
  const reduction = Math.min(1, COTE_LOGO_MAX / Math.max(cadre.largeur, cadre.hauteur)) * facteur;
  return {
    largeur: Math.max(1, Math.round(cadre.largeur * reduction)),
    hauteur: Math.max(1, Math.round(cadre.hauteur * reduction)),
  };
}
