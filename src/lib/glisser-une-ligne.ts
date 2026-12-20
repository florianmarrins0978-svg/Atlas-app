import Decimal from "decimal.js";
import { lignesDeLaPiece } from "./franchise-tva";
import { lignesParCategorie, tauxDeLaLigne, tauxEnBase } from "./reduction-devis";
import { ligneDuDevis, type FacturePourLeBloc, type LignePourLeBloc } from "./bloc-de-la-ligne";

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
      return { ...ligne, tauxTva: tauxEnBase(vise, tauxDuDocument) };
    });
  const change = tauxChange || apres.some((l, i) => l.id !== lignes[i]!.id);
  return change ? { lignes: apres, change, tauxChange } : inchange;
}

/**
 * Ce que la base écrit après un glissé : le rang de chaque ligne qui en
 * change, et le taux de la ligne posée quand elle a changé de TVA.
 *
 * **Une seule règle pour le devis et la facture** (revue du 17 décembre
 * 2026) : les deux dépôts recopiaient la même boucle, et la première retouche
 * de l'une aurait laissé l'autre à l'ancienne. Toutes les lignes sont
 * comparées, pas seulement celle qui bouge : deux lignes au même rang en base
 * (un ajout en rafale) en reçoivent chacune un. Revenue au taux du document,
 * la ligne écrit un taux vide (`null`) : c'est ce que la base appelle « le
 * taux du document ».
 */
export function ecrituresDuGlisse<T extends { id: string; tauxTva?: string | null }>(
  avant: readonly { id: string; ordre: number }[],
  pose: { lignes: readonly T[]; tauxChange: boolean },
  id: string
): { id: string; ordre: number; tauxTva?: string | null }[] {
  const rangAvant = new Map(avant.map((l) => [l.id, l.ordre]));
  return pose.lignes.flatMap((l, rang) => {
    const taux = l.id === id && pose.tauxChange ? { tauxTva: l.tauxTva ?? null } : {};
    if (rangAvant.get(l.id) === rang && !("tauxTva" in taux)) return [];
    return [{ id: l.id, ordre: rang, ...taux }];
  });
}

/**
 * GLISSER UNE LIGNE DE LA FACTURE — sa demande du 17 décembre 2026.
 *
 * *« Pouvoir déplacer les cases en restant appuyé dessus, en fait il faut
 * faire exactement la même chose que pour les devis, tout pareil. »* C'est la
 * règle du devis (`poserLaLigneGlissee`), posée **bloc par bloc** : la facture
 * d'un devis se lit en deux blocs, à l'écran comme sur le papier
 * (`lignesParBloc`), et la provenance d'une ligne ne change pas en glissant
 * (`ligneDuDevis`).
 *
 * | la ligne | où elle va |
 * |---|---|
 * | du devis | parmi les lignes du devis, **à son taux** : le client l'a acceptée à ce taux, et l'écran n'en montre pas d'autre dans ce bloc |
 * | un travail en plus, ou une ligne d'une facture sans devis | comme sur le devis, jusque dans l'autre TVA, dont elle prend le taux |
 * | sans TVA (franchise, sous-traitance) | change de place, jamais de taux |
 *
 * Un repère pris dans l'autre bloc vaut « au bout », comme un repère hors de
 * la TVA visée (`categoriesPendantLeGlisse`). **L'écran et la base appellent
 * cette correction** : l'un dessine la ligne où l'autre l'écrira.
 */
export function placeSurLaFacture<T extends { id: string; tauxTva?: string | null } & LignePourLeBloc>(
  lignes: readonly T[],
  facture: FacturePourLeBloc,
  id: string,
  place: PlaceDansLeDevis,
  tauxDuDocument: string,
  sansTva = false
): PlaceDansLeDevis {
  const ligne = lignes.find((l) => l.id === id);
  if (!ligne) return place;
  const duMemeBloc = (l: T) => ligneDuDevis(facture, l) === ligneDuDevis(facture, ligne);
  const avant = place.avant !== null && lignes.some((l) => l.id === place.avant && duMemeBloc(l)) ? place.avant : null;
  if (!ligneDuDevis(facture, ligne) && !sansTva) return { taux: place.taux, avant };
  const [vue] = lignesDeLaPiece([ligne], sansTva);
  return { taux: tauxDeLaLigne(vue!, tauxDuDocument), avant };
}

/**
 * Ce qui s'écrit quand il relâche : l'ordre ENTIER de la facture, et le taux
 * de la ligne. **Les places de l'autre bloc ne bougent pas** : en base, une
 * reprise du devis réécrit ses lignes à ses propres rangs, et les deux blocs
 * peuvent s'y entrelacer. Seules les places du bloc touché tournent.
 */
export function poserLaLigneSurLaFacture<T extends { id: string; tauxTva?: string | null } & LignePourLeBloc>(
  lignes: readonly T[],
  facture: FacturePourLeBloc,
  id: string,
  place: PlaceDansLeDevis,
  tauxDuDocument: string,
  sansTva = false
): { lignes: T[]; change: boolean; tauxChange: boolean } {
  const ligne = lignes.find((l) => l.id === id);
  if (!ligne) return { lignes: [...lignes], change: false, tauxChange: false };
  const duBloc = (l: T) => ligneDuDevis(facture, l) === ligneDuDevis(facture, ligne);
  const bloc = lignes.filter(duBloc);
  const pose = poserLaLigneGlissee(bloc, id, placeSurLaFacture(lignes, facture, id, place, tauxDuDocument, sansTva), tauxDuDocument, sansTva);
  if (!pose.change) return { lignes: [...lignes], change: false, tauxChange: false };
  let rang = 0;
  return { lignes: lignes.map((l) => (duBloc(l) ? pose.lignes[rang++]! : l)), change: true, tauxChange: pose.tauxChange };
}
