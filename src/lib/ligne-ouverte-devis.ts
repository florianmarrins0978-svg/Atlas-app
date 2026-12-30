/**
 * La ligne ouverte d'avance, sur un devis qui n'en porte aucune.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Sa demande du 20 septembre 2026, capture à l'appui :** *« quand j'ouvre la
 * page du devis il doit avoir une ligne d'ouverte déjà, je dois pas avoir
 * besoin de cliquer sur ajouter une ligne »*.
 *
 * Il arrive sur sa feuille pour écrire ; le premier geste qu'on lui demandait
 * ne servait qu'à ouvrir une case. Une feuille de devis s'ouvre avec sa
 * première ligne, comme un carnet.
 *
 * **Et la FACTURE l'a demandée à son tour, le 22 septembre 2026** — *« quand je
 * crée une facture il devrait déjà avoir une ligne d'ouverte »*. C'est le même
 * geste, donc la même règle : `ligneOuverteAPoserSurLaFacture`, tout en bas de
 * ce fichier, dit la seule chose qui change.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **ET ELLE N'EXISTE PAS EN BASE TANT QU'IL N'A RIEN ÉCRIT — c'est tout
 * l'enjeu de ce fichier.**
 *
 * Écrire une ligne vide à l'ouverture de l'écran aurait été plus simple d'une
 * ligne de code, et cela ressuscitait **la panne du 7 août 2026** — *« le devis
 * ne comporte aucune ligne, gros bug »*. Trois endroits du produit lisent
 * « aucune ligne » comme « la chaîne n'a pas encore tourné » :
 *
 * | | |
 * |---|---|
 * | `devis-depuis-dictee.ts` | n'écrit les prestations dictées que sur un devis vide |
 * | `devis-a-preparer.ts` | décide si la dictée doit être reprise à l'arrivée |
 * | `api/…/devis-pret` | dit à l'écran qui attend que le devis est prêt |
 *
 * Une ligne vide posée en base aurait menti aux trois, et la dictée du patron
 * aurait de nouveau disparu. La ligne ouverte vit donc dans l'ÉCRAN seul : elle
 * s'écrit en base au premier mot, et pas avant.
 * ───────────────────────────────────────────────────────────────────────────
 */

import { chiffreCanonique } from "./chiffre-saisi";
import { lireLeNombreTape, type CaseDeLigne } from "./montant-ecrivable";

/**
 * L'identifiant de la ligne ouverte d'avance.
 *
 * **Il ne peut croiser aucune ligne réelle** : celles-là portent un UUID. C'est
 * la même précaution que `CLE_REDUCTION` sur l'écran du devis, et elle permet
 * au tiroir des retirés de traiter cette ligne comme les autres.
 *
 * **Constant, jamais tiré au hasard** : cet écran est rendu une première fois
 * sur le serveur. Un identifiant différent de part et d'autre mettrait deux
 * valeurs dans le même attribut, et React refait alors la page à l'arrivée.
 */
export const LIGNE_OUVERTE = "ligne-ouverte";

export function estLigneOuverte(id: string): boolean {
  return id === LIGNE_OUVERTE;
}

/**
 * Les cases avec lesquelles la ligne ouverte naît, sur le devis comme sur la
 * facture : une quantité de 1, aucun prix. C'est aussi ce qu'elle reprend
 * quand un chiffre tapé est refusé avant qu'elle soit en base
 * (`refusDeLaLigneOuverte`).
 */
export const CASES_DE_LA_LIGNE_OUVERTE = { quantite: "1", prixUnitaire: "" } as const;

/**
 * La phrase qui refuse un chiffre tapé sur la ligne ouverte, ou `null`.
 *
 * **Un chiffre refusé ne fait pas naître la ligne** (revue des oublis du
 * 17 décembre 2026). « -50 » tapé en premier comptait comme quelque chose à
 * écrire : la ligne vide naissait en base, puis le dépôt refusait le prix, et
 * elle restait. C'était la ligne vide du 7 août, par une autre porte.
 *
 * Tant qu'elle n'est pas en base, aucun dépôt ne peut refuser à sa place ni
 * dire ce qu'elle garde : la phrase est donc celle du dépôt
 * (`lireLeNombreTape`), lue ici avant de la créer. Une case vide n'est pas un
 * refus : le dépôt la lit comme « rien ».
 */
export function refusDeLaLigneOuverte(frais: { quantite?: string; prixUnitaire?: string }): string | null {
  const cases: [string | undefined, CaseDeLigne][] = [
    [frais.quantite, "une quantité"],
    [frais.prixUnitaire, "un prix"],
  ];
  for (const [saisi, quoi] of cases) {
    if (saisi === undefined || saisi.trim() === "") continue;
    const lu = lireLeNombreTape(saisi, quoi, "sur une ligne");
    if (!lu.ok) return lu.raison;
  }
  return null;
}

/**
 * Faut-il ouvrir une ligne d'avance sur ce devis ?
 *
 * Trois conditions, et chacune a sa raison :
 *
 * - **le devis est un brouillon** — un devis parti est immuable, et il doit
 *   montrer exactement ce que le client a reçu, pas une case de plus ;
 * - **il ne porte aucune ligne** — sinon la case vide s'ajouterait à un devis
 *   déjà rempli, où c'est « + Ajouter une ligne » qui dit ce qu'on veut ;
 * - **aucune dictée n'attend d'être reprise** — la chaîne va écrire les
 *   prestations dictées, et elle ne le fait que sur un devis vide. Une ligne
 *   remplie pendant qu'elle tourne lui ferait tout abandonner.
 */
export function ligneOuverteAPoser(devis: {
  statut: string;
  nombreDeLignes: number;
  dicteeAPreparer: boolean;
}): boolean {
  return devis.statut === "brouillon" && devis.nombreDeLignes === 0 && !devis.dicteeAPreparer;
}

/**
 * Y a-t-il quelque chose à écrire ? — la question qui fait naître la ligne.
 *
 * **Un champ qu'on traverse ne vaut pas une ligne.** Le devis enregistre à la
 * sortie de chaque case, qu'elle ait changé ou non : sans cette question, poser
 * le doigt sur la description puis le retirer écrirait une ligne vide en base —
 * exactement celle que ce fichier existe pour ne pas écrire.
 *
 * La quantité par défaut vaut « 1 » et ne compte donc pas : c'est ce que la
 * ligne porte sans qu'il y ait touché. La référence tapée la première, si :
 * sans elle, la case « Réf. » quittée ne s'écrivait nulle part (la revue du
 * 28 décembre 2026).
 */
export function ligneOuverteAEcrire(ligne: {
  libelle: string;
  quantite: string;
  prixUnitaire: string;
  unite?: string | null;
  reference?: string | null;
}): boolean {
  if (ligne.libelle.trim() !== "") return true;
  if ((ligne.unite ?? "").trim() !== "") return true;
  if ((ligne.reference ?? "").trim() !== "") return true;
  // Lus comme la case les écrira (`chiffreCanonique`, vague 2 des doublons) :
  // `Number()` ne lisait pas « 1 234,56 », et ce prix tapé avant la
  // description se perdait. Ce qui ne se lit pas n'est rien à écrire.
  const prix = chiffreCanonique(ligne.prixUnitaire);
  if (prix !== null && Number(prix) !== 0) return true;
  const quantite = chiffreCanonique(ligne.quantite);
  return quantite !== null && Number(quantite) !== Number(CASES_DE_LA_LIGNE_OUVERTE.quantite);
}

/**
 * Faut-il ouvrir une ligne d'avance sur cette FACTURE ?
 *
 * **Sa demande du 22 septembre 2026, capture à l'appui :** *« quand je crée une
 * facture il devrait déjà avoir une ligne d'ouverte ; je ne dois pas avoir
 * besoin d'ajouter une ligne au début »*. C'est le même geste que sur le devis,
 * et c'est pourquoi la règle vit ici plutôt qu'une seconde fois dans l'écran
 * (`CLAUDE.md` §3).
 *
 * **Une facture NÉE D'UN DEVIS n'en ouvre pas**, et ce n'est pas un oubli : ses
 * lignes viennent du devis, et la seule chose qu'on y saisit est un travail
 * SUPPLÉMENTAIRE. Une case vide d'office y ferait apparaître le bandeau
 * « Travaux supplémentaires » sur une facture qui n'en porte aucun — l'écran
 * annoncerait au patron un ajout qu'il n'a pas fait, juste avant qu'il vérifie
 * ce qui part chez son client.
 *
 * Aucune dictée ne se déverse dans une facture : la garde du devis ne s'applique
 * pas ici, et c'est la seule différence entre les deux.
 */
export function ligneOuverteAPoserSurLaFacture(facture: {
  statut: string;
  /** Née sans devis (migration 0086) — c'est ici qu'on saisit ses lignes. */
  sansDevis: boolean;
  nombreDeLignes: number;
}): boolean {
  if (!facture.sansDevis) return false;
  return ligneOuverteAPoser({
    statut: facture.statut,
    nombreDeLignes: facture.nombreDeLignes,
    dicteeAPreparer: false,
  });
}

/**
 * La ligne vide qu'une main d'œuvre vient REMPLIR, parmi les lignes de sa TVA,
 * plutôt que d'en poser une de plus sous elle.
 *
 * **Sa capture du 30 décembre 2026** : *« J'ai cliqué sur ajouter une TVA,
 * ensuite ajouter une main d'œuvre, et en fait la main d'œuvre ne se met pas
 * juste en dessous de la TVA. Il y a une ligne qui s'est créée. C'est pas bon
 * ça. »* « Ajouter une TVA » ouvre sa catégorie avec une ligne vide (une
 * catégorie n'existe que par ses lignes) ; la main d'œuvre s'ajoutait après
 * elle, et la ligne vide restait entre la bande de la TVA et la main d'œuvre.
 * La première ligne ouverte d'un devis ou d'une facture neufs, pareil.
 *
 * Vide se lit par la question qui fait naître une ligne
 * (`ligneOuverteAEcrire`), comme le retrait d'une TVA le fait déjà
 * (`retirerCategorieTva`) : une seule règle dit ce qu'une ligne porte.
 */
export function laLigneVide<L extends LigneQuiPeutEtreVide>(lignes: readonly L[]): L | undefined {
  return lignes.find(estUneLigneARemplir);
}

type LigneQuiPeutEtreVide = Parameters<typeof ligneOuverteAEcrire>[0] & {
  /** Un forfait (migration 0229) : ses lignes liées vivent en lui. */
  forfait?: boolean;
};

/**
 * La question de `laLigneVide`, que le serveur repose sur la ligne relue.
 * **Un forfait n'est jamais vide** : sa description effacée, il porte encore
 * ses lignes liées, que le remplir effacerait.
 */
export function estUneLigneARemplir(ligne: LigneQuiPeutEtreVide): boolean {
  return ligne.forfait !== true && !ligneOuverteAEcrire(ligne);
}
