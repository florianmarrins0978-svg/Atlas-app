import { nature, natureDuLibelle } from "./natures-prestation";

/**
 * À QUEL TRAVAIL UN ACCESSOIRE DICTÉ SE RATTACHE — sa capture du 8 décembre 2026.
 *
 * « Évacuation des déchets de l'arrachage de l'olivier » était rangée sous la
 * haie de cyprès : le découpage des lignes (`lignes-vendables.ts`) ne savait
 * pas quel travail elle servait, alors que le modèle, qui a lu la phrase, le
 * savait. Il le dit désormais (`accompagne`, le libellé du travail tel qu'il
 * l'a écrit), et ce lien devient un identifiant gardé en base (migration 0218).
 *
 * **Rien d'approximatif ici** : le nom doit désigner UN travail de la même
 * dictée, à la casse et aux espaces près. Deux travaux au même nom, ou aucun,
 * et rien n'est lié : le découpage retombe alors sur ses propres règles.
 */
export type LigneDicteeALier = {
  libelle: string;
  nature?: string | null;
  /** Le libellé du travail que cet accessoire sert, tel que le modèle l'a écrit. */
  accompagne?: string | null;
};

const cle = (t: string) => t.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

function estAccessoire(l: LigneDicteeALier): boolean {
  return nature(l.nature?.trim() || natureDuLibelle(l.libelle))?.accessoire ?? false;
}

/**
 * Pour chaque accessoire lié : son rang dans la dictée, et l'identifiant du
 * travail qu'il sert.
 *
 * @param ids l'identifiant en base de chaque ligne de la dictée, au même rang ;
 *   `null` pour une ligne qui n'a pas été écrite.
 */
export function liensDAccompagnement(
  lignes: readonly LigneDicteeALier[],
  ids: readonly (string | null)[]
): Map<number, string> {
  const liens = new Map<number, string>();
  lignes.forEach((ligne, rang) => {
    const vise = ligne.accompagne?.trim();
    if (!vise || !ids[rang] || !estAccessoire(ligne)) return;
    const candidats = lignes
      .map((l, i) => ({ l, i }))
      .filter(({ l, i }) => i !== rang && cle(l.libelle) === cle(vise));
    if (candidats.length !== 1) return;
    const { l: travail, i } = candidats[0];
    const id = ids[i];
    // Un accessoire en sert un autre ? Ce n'est pas un travail qui porte une ligne.
    if (!id || estAccessoire(travail)) return;
    liens.set(rang, id);
  });
  return liens;
}
