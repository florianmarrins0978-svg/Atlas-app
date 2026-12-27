// Un morceau de papier sur une planche : l'image coupée d'un PDF composé, lue
// à 110 points par pouce ; plus large que le téléphone, elle se fait glisser.
// Employée par les planches du dossier du comptable (`annulations-sur-le-pdf`,
// `factures-d-acompte-au-dossier`, `dossier-dit-la-methode`).
import { readFileSync } from "node:fs";

/**
 * @param dossier  le dossier des morceaux (`<fichier>.png`, rendus à 200 points par pouce)
 * @param alt      le texte de l'image, la légende par défaut
 */
export function figureDuPapier(dossier, fichier, legende, alt = legende) {
  const octets = readFileSync(`${dossier}/${fichier}.png`);
  const largeur = Math.round(octets.readUInt32BE(16) * (110 / 200));
  return `<figure class="mb-5"><div style="overflow-x:auto;padding:2px 2px 6px"><img src="data:image/png;base64,${octets.toString("base64")}" alt="${alt}" style="width:${largeur}px;max-width:none;display:block;border-radius:6px;background:#fff;box-shadow:0 1px 3px rgba(28,28,26,0.18)"></div><figcaption class="mt-1.5 text-[13px]" style="color:var(--atlas-inkSoft, #4a4a44)">${legende}, à faire glisser</figcaption></figure>`;
}
