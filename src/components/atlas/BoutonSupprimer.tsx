"use client";

import { colors } from "@/lib/design-tokens";
import IconeTrait from "@/components/atlas/IconeTrait";

/**
 * LE GESTE QUI SUPPRIME. **En toutes lettres depuis le 25 octobre 2026**, sur
 * sa planche : 9,5 px en capitales espacées étaient le texte le plus petit de
 * la fiche. Le mot passe à 15,5 px, en gras, précédé d'une croix ; il reste
 * sans cadre, et c'est la feuille qu'il ouvre qui protège, pas le dessin.
 *
 * **Un seul dessin pour un client et pour une pièce importée** : sa demande du
 * 21 décembre 2026, *« met le même bouton supprimer qui existe déjà dans les
 * clients »*.
 */
export default function BoutonSupprimer({
  libelle,
  dataAtlas,
  onClick,
}: {
  libelle: string;
  dataAtlas: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-atlas={dataAtlas}
      onClick={onClick}
      className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 text-[15.5px] font-bold"
      style={{ background: "transparent", color: colors.alert, WebkitTapHighlightColor: "transparent" }}
    >
      <IconeTrait nom="croix" />
      {libelle}
    </button>
  );
}
