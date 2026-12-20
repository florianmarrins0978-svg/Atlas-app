"use client";

import { colors } from "@/lib/design-tokens";

/**
 * LA CROIX QUI RETIRE UNE LIGNE — celle du devis, et de la facture en
 * brouillon depuis sa demande du 17 décembre 2026 (*« je puisse supprimer des
 * lignes si je le souhaite »*).
 *
 * **Une seule croix pour les deux écrans.** Elle vivait recopiée dans la ligne
 * du devis ; la facture en avait besoin à son tour, et deux croix auraient
 * divergé au premier réglage de sa place, celle-là même qu'il a dû faire
 * corriger (`CLAUDE.md` §3). Le retrait, lui, passe par le tiroir de chaque
 * écran (`useRetraits`) : rien ne s'écrit tant qu'« Annuler » est possible.
 *
 * **Sa place, au-dessus de la colonne des chiffres, montée au haut de la
 * ligne** : sa réponse « D » du 16 octobre 2026
 * (`appli/devis-croix-plus-a-droite.html`), après *« il arrive encore
 * fréquemment qu'on appuie sur la petite croix sans faire exprès »*. Sa zone
 * de 44 px commençait 8 px après la fin du texte : en retouchant une
 * description, on retirait la ligne. Elle en est à 18 px, poussée de 20 px vers
 * le bord de la feuille (`-right-5`), et le × se dessine en haut de sa zone
 * (`items-start`), qui reste entière dans la ligne (`-top-3` annule le
 * `py-3`). Toujours sur la rangée du TEXTE : c'est sur la quantité et le prix
 * que « Retirer » se posait sous son doigt. Sur grand écran, la ligne devient
 * un tableau : 20 px la poseraient sur la colonne Qté, elle s'arrête donc au
 * bord de l'espace entre les deux (`sm:-right-3`, le `sm:gap-3`).
 *
 * Elle se pose dans la case de la description, qui la porte (`relative`) et
 * lui garde sa place à droite (`pr-[42px]`).
 */
export default function CroixDeLaLigne({ nom, onRetirer }: { nom: string; onRetirer: () => void }) {
  return (
    <button
      type="button"
      aria-label={`Retirer ${nom}`}
      data-atlas="croix-ligne"
      onClick={onRetirer}
      className="absolute -right-5 -top-3 flex sm:-right-3 h-11 w-11 items-start justify-center text-[22px] leading-none"
      style={{ color: colors.muted }}
    >
      ×
    </button>
  );
}
