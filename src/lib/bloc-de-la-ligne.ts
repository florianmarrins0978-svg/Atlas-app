/**
 * DANS QUEL BLOC UNE LIGNE DE FACTURE TOMBE-T-ELLE ?
 *
 * ─── CE QUE CE FICHIER DÉCIDAIT, ET CE QU'IL DÉCIDE ────────────────────────
 *
 * Il s'appelait `lignes-corrigeables.ts` et répondait à « quelles lignes le
 * patron a-t-il le droit de corriger ? », par sa règle du 9 septembre 2026 :
 * *« le devis ne se réécrit pas, seulement la case travaux supplémentaires ; le
 * reste, impossible de les modifier »*.
 *
 * **Sa demande du 17 décembre 2026 l'a remplacée** : *« avant d'envoyer la
 * facture, je puisse supprimer des lignes si je le souhaite et je puisse
 * modifier le prix des lignes si je le souhaite. Et qu'en fonction de si je
 * supprime une ligne ou si je modifie le prix, que le total bouge en
 * conséquence. »* Sur une facture en BROUILLON, toute ligne se corrige et se
 * retire ; une facture partie ne bouge plus (`factureEncoreEnBrouillon`, et le
 * trigger de la migration 0018). La question « laquelle se corrige » n'a donc
 * plus de réponse à garder ici : la garde de l'écriture l'a supprimée.
 *
 * **Ce qui reste, c'est la PROVENANCE.** La facture d'un devis se lit en deux
 * blocs, à l'écran comme sur le papier : ce que le client a accepté (« Le
 * devis »), puis ce qui s'y est ajouté (« En plus », « Travaux
 * supplémentaires »). Le prix d'une ligne du devis peut changer : elle reste
 * une ligne du devis.
 *
 * Fonction pure, sans base et sans écran : elle s'éprouve à la main
 * (`scripts/test-bloc-de-la-ligne.ts`).
 */

/** Ce que la règle a besoin de savoir d'une facture. Rien de plus. */
export type FacturePourLeBloc = {
  /** `null` : elle est née sans devis (migration 0086). */
  devisId: string | null;
};

/** Ce que la règle a besoin de savoir d'une ligne. Rien de plus. */
export type LignePourLeBloc = {
  /** Ajoutée après coup, hors du devis (migration 0082). */
  supplement: boolean | null;
};

/**
 * Une facture née SANS devis : toutes ses lignes forment un seul bloc.
 *
 * C'est aussi ce qui décide du bloc dans lequel une ligne neuve est rangée :
 * sur une facture directe elle est une ligne ordinaire (`supplement = false`),
 * sinon un travail supplémentaire. Marquer « supplément » les lignes d'une
 * facture qui n'a jamais eu de devis ferait imprimer au client le titre
 * « TRAVAUX SUPPLÉMENTAIRES » au-dessus de la seule chose qu'on lui facture,
 * supplémentaire à quoi ?
 */
export function factureNeeSansDevis(facture: FacturePourLeBloc): boolean {
  return facture.devisId === null;
}

/**
 * Cette ligne vient-elle du devis ?
 *
 * Vrai sur une facture née d'un devis, pour ce qui n'a pas été ajouté après
 * lui. Une ligne d'avant la colonne (`supplement` nul, migration 0082) vient
 * du devis : on ne l'a jamais marquée, et toute facture d'alors en naissait.
 */
export function ligneDuDevis(facture: FacturePourLeBloc, ligne: LignePourLeBloc): boolean {
  return !factureNeeSansDevis(facture) && ligne.supplement !== true;
}
