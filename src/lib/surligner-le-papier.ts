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

/** Le texte d'une page, dans la forme que `bandesDuPapier` cherche. */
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

const sansBlanc = (texte: string) => texte.replace(/\s+/g, "");

/**
 * **Un libellé peut arriver en plusieurs morceaux.** Sous une police à chasse
 * fixe (Cousine), pdf.js rend « TVA 20 % » en trois : « TVA », « 20 », « % »,
 * les blancs perdus. Le libellé se lit donc sur la rangée, morceau après
 * morceau depuis sa tête, sans les blancs ; un écart plus large qu'une lettre
 * arrête la lecture, pour ne jamais coudre deux colonnes.
 */
export function bandesDuPapier(
  morceaux: readonly MorceauDuPapier[],
  libelles: readonly string[],
  page: { largeur: number; hauteur: number }
): BandeSurlignee[] {
  const cherches = new Map(libelles.map((l) => [sansBlanc(l), l] as const));
  const pleins = morceaux.filter((m) => sansBlanc(m.texte) !== "");
  return pleins.flatMap((tete) => {
    const suite = pleins.filter((m) => m !== tete && Math.abs(m.y - tete.y) < MEME_LIGNE && m.x > tete.x).sort((a, b) => a.x - b.x);
    let lu = "";
    let bout = tete.x;
    for (const m of [tete, ...suite]) {
      if (lu && m.x - bout > tete.taille) return [];
      lu += sansBlanc(m.texte);
      bout = m.x + m.largeur;
      const libelle = cherches.get(lu);
      if (libelle) return [bandeDeLaRangee(tete, libelle, [tete, ...suite], page)];
      if (![...cherches.keys()].some((c) => c.startsWith(lu))) return [];
    }
    return [];
  });
}

// La bande va de la tête du libellé au bout de la rangée : son montant compris.
function bandeDeLaRangee(
  tete: MorceauDuPapier,
  libelle: string,
  rangee: readonly MorceauDuPapier[],
  page: { largeur: number; hauteur: number }
): BandeSurlignee {
  const fin = Math.max(...rangee.map((m) => m.x + m.largeur));
  const gauche = tete.x - MARGE;
  // La ligne de base est sous les lettres : la bande monte d'une taille et
  // descend sous les jambages, comme un trait de surligneur.
  const haut = page.hauteur - tete.y - tete.taille * 1.05;
  return {
    libelle,
    gauche: (gauche / page.largeur) * 100,
    haut: (haut / page.hauteur) * 100,
    largeur: ((fin + MARGE - gauche) / page.largeur) * 100,
    hauteur: ((tete.taille * 1.6) / page.hauteur) * 100,
  };
}

/** Ce que la lecture demande à une page de pdf.js (`PDFPageProxy`). */
type PageDePdfJs = {
  getViewport(o: { scale: number }): { width: number; height: number };
  getTextContent(): Promise<{ items: readonly TexteDePdfJs[] }>;
};

/**
 * Les bandes d'une page, lues sur le PDF servi : la même lecture pour la
 * visionneuse et pour la suite qui l'éprouve. La taille se prend à l'échelle 1,
 * en points PDF, celle où pdf.js rend la place du texte.
 */
export async function bandesDeLaPage(page: PageDePdfJs, libelles: readonly string[]): Promise<BandeSurlignee[]> {
  const v = page.getViewport({ scale: 1 });
  return bandesDuPapier(morceauxDuTexte((await page.getTextContent()).items), libelles, { largeur: v.width, hauteur: v.height });
}
