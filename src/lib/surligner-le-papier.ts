/**
 * ─── SURLIGNER UNE RANGÉE DU PAPIER — sa demande du 26 décembre 2026 ────────
 *
 * *« lorsque je clique sur [...] facture, nanana, ce qui serait bien, c'est
 * que ça ouvre du coup la facture avec la ligne surlignée de ce qui correspond
 * à l'encaissé et à la TVA »* (planche
 * `appli/soignee/tva-collectee-par-facture.html`).
 *
 * **La place se lit dans le PDF servi, jamais dans un calcul refait** : la
 * visionneuse demande à pdf.js le texte de chaque page, et cette fonction y
 * cherche les libellés que le papier imprime (`libelleDeLaTva`,
 * `LIBELLE_TOTAL_TTC`). Une facture archivée garde ainsi sa propre mise en
 * page, quelle que soit celle du jour.
 *
 * Une bande couvre la rangée entière : le libellé et son montant, posé à sa
 * droite sur la même ligne de base. Elle se rend en POURCENTAGES de la page,
 * que la visionneuse applique à la feuille quelle que soit la loupe.
 */

/** Un morceau de texte d'une page, en points PDF, l'origine en bas à gauche. */
export type MorceauDuPapier = { texte: string; x: number; y: number; largeur: number; taille: number };

/** Le texte d'une page tel que pdf.js le rend (`getTextContent().items`). */
type TexteDePdfJs = { str: string; transform: readonly number[]; width: number } | { type: string };

/**
 * Le texte d'une page, dans la forme que `bandesDuPapier` cherche : la même
 * lecture pour la visionneuse et pour la suite qui l'éprouve.
 */
export function morceauxDuTexte(items: readonly TexteDePdfJs[]): MorceauDuPapier[] {
  return items.flatMap((i) =>
    "str" in i ? [{ texte: i.str, x: i.transform[4]!, y: i.transform[5]!, largeur: i.width, taille: Math.abs(i.transform[0]!) }] : []
  );
}

/** Une bande, en pourcentages de la page, l'origine en haut à gauche. */
export type BandeSurlignee = { libelle: string; gauche: number; haut: number; largeur: number; hauteur: number };

// Ce qui déborde du texte, en points : de quoi ne pas couper une lettre.
const MARGE = 5;
// Deux morceaux sur la même ligne de base, au demi-point près.
const MEME_LIGNE = 0.5;

export function bandesDuPapier(
  morceaux: readonly MorceauDuPapier[],
  libelles: readonly string[],
  page: { largeur: number; hauteur: number }
): BandeSurlignee[] {
  const cherches = new Set(libelles);
  return morceaux
    .filter((m) => cherches.has(m.texte.trim()))
    .map((tete) => {
      const rangee = morceaux.filter((m) => Math.abs(m.y - tete.y) < MEME_LIGNE && m.x >= tete.x);
      const fin = Math.max(...rangee.map((m) => m.x + m.largeur));
      const gauche = tete.x - MARGE;
      // La ligne de base est sous les lettres : la bande monte d'une taille et
      // descend sous les jambages, comme un trait de surligneur.
      const haut = page.hauteur - tete.y - tete.taille * 1.05;
      return {
        libelle: tete.texte.trim(),
        gauche: (gauche / page.largeur) * 100,
        haut: (haut / page.hauteur) * 100,
        largeur: ((fin + MARGE - gauche) / page.largeur) * 100,
        hauteur: ((tete.taille * 1.6) / page.hauteur) * 100,
      };
    });
}
