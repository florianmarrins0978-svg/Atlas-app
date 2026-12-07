import Decimal from "decimal.js";
import { lignesDeLaPiece } from "./franchise-tva";
import { lignesParCategorie, tauxDeLaLigne } from "./reduction-devis";

/**
 * GLISSER UNE LIGNE DU DEVIS — sa demande du 7 décembre 2026.
 *
 * *« Si on reste appuyé sur les lignes du devis, qu'on puisse les déplacer… je
 * reste appuyé sur la ligne du milieu et hop, je peux la slider en bas ou en
 * haut. »* Il a choisi la B de la planche (`appli/devis-glisser-une-ligne.html`) :
 * la ligne peut aussi passer dans l'autre TVA, et prend alors son taux.
 *
 * **Une seule règle pour l'écran et pour la base** (`CLAUDE.md` §3) : l'écran
 * dessine la ligne où elle va se poser, le serveur relit ses lignes et rejoue
 * la même fonction. Deux calculs auraient fini par poser la ligne à deux
 * endroits différents, et il aurait relu un devis qui n'est plus son écran.
 */

/** Où il lâche la ligne : dans quelle TVA, et devant quelle ligne (`null` : au bout). */
export type PlaceDansLeDevis = { taux: string; avant: string | null };

type Categorie<T> = { taux: string; lignes: T[] };

/**
 * Les catégories telles qu'elles se dessinent PENDANT le glissé : la ligne à la
 * place visée, et AUCUNE catégorie ne disparaît sous le doigt.
 *
 * Une TVA vidée en cours de route garde sa bande jusqu'au relâchement : la
 * retirer ferait remonter d'un coup tout ce qui est dessous, et la ligne se
 * poserait ailleurs que là où il la regarde.
 */
export function categoriesPendantLeGlisse<T extends { id: string }>(
  categories: readonly Categorie<T>[],
  id: string,
  place: PlaceDansLeDevis
): Categorie<T>[] {
  const ligne = categories.flatMap((c) => c.lignes).find((l) => l.id === id);
  if (!ligne || !categories.some((c) => c.taux === place.taux)) return [...categories];
  return categories.map((c) => {
    const autres = c.lignes.filter((l) => l.id !== id);
    if (c.taux !== place.taux) return { ...c, lignes: autres };
    const rang = place.avant === null ? -1 : autres.findIndex((l) => l.id === place.avant);
    return { ...c, lignes: rang < 0 ? [...autres, ligne] : [...autres.slice(0, rang), ligne, ...autres.slice(rang)] };
  });
}

/**
 * Ce qui s'écrit quand il relâche : l'ordre ENTIER du devis, et le taux de la
 * ligne.
 *
 * **L'ordre rendu est celui de l'écran, catégorie par catégorie**, et non la
 * liste d'avant avec une ligne déplacée. En base, les catégories se rangent par
 * leur première ligne (`lignesParCategorie`) : faire partir la première ligne
 * du devis vers 10 % aurait mis toute la TVA à 10 % au-dessus de celle à 20 %,
 * au rechargement.
 *
 * **Son taux ne change que si elle change de TVA.** Revenue au taux du devis,
 * elle porte « pas de taux », comme ce que la feuille « Déplacer cette ligne »
 * écrit (`deplacerLigneVersCategorie`) ; restée dans sa TVA, elle garde ce
 * qu'elle portait.
 *
 * **Sans TVA (sous-traitance, franchise), toutes forment une seule catégorie**,
 * comme à l'écran (`lignesDeLaPiece`) : la ligne change de place, jamais de
 * taux. Rangée par ses taux de la feuille des prix, une ligne aurait été posée
 * ailleurs que là où il l'a lâchée.
 */
export function poserLaLigneGlissee<T extends { id: string; tauxTva?: string | null }>(
  lignes: readonly T[],
  id: string,
  place: PlaceDansLeDevis,
  tauxDuDocument: string,
  sansTva = false
): { lignes: T[]; change: boolean; tauxChange: boolean } {
  const inchange = { lignes: [...lignes], change: false, tauxChange: false };
  const vues = lignesDeLaPiece([...lignes], sansTva);
  const vue = vues.find((l) => l.id === id);
  const vise = new Decimal(place.taux).toFixed(2);
  const categories = lignesParCategorie(vues, tauxDuDocument);
  if (!vue || !categories.some((c) => c.taux === vise)) return inchange;

  const tauxChange = tauxDeLaLigne(vue, tauxDuDocument) !== vise;
  const parId = new Map(lignes.map((l) => [l.id, l]));
  const apres = categoriesPendantLeGlisse(categories, id, { taux: vise, avant: place.avant })
    .flatMap((c) => c.lignes)
    .map(({ id: autre }) => {
      const ligne = parId.get(autre)!;
      if (autre !== id || !tauxChange) return ligne;
      return { ...ligne, tauxTva: vise === new Decimal(tauxDuDocument).toFixed(2) ? null : vise };
    });
  const change = tauxChange || apres.some((l, i) => l.id !== lignes[i]!.id);
  return change ? { lignes: apres, change, tauxChange } : inchange;
}
