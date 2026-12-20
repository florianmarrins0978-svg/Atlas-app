import { readFileSync } from "node:fs";
import fontkit, { type Font } from "@cantoo/fontkit";

/**
 * Ouvre un fichier de police pour en lire les dessins.
 *
 * `@cantoo/fontkit` rend une police OU une collection (`.ttc`), et seule la
 * police sait dire quels caractères elle dessine. Nos polices sont toutes des
 * `.ttf` d'une seule face : une collection ici serait un fichier remplacé par
 * erreur, et le contrôle qui la lirait conclurait sur rien. Il s'arrête donc.
 */
export function ouvrirUnePolice(chemin: string): Font {
  const ouverte = fontkit.create(readFileSync(chemin));
  if ("fonts" in ouverte) throw new Error(`${chemin} est une collection de polices, pas une police`);
  return ouverte;
}
