import type { ReactNode } from "react";

/**
 * **Le devis et la facture s'écrivent à l'encre** : sa demande du 17 décembre
 * 2026, *« pour la facture et le devis il faut que tout soit écrit en noir
 * minimum rien en gris »* (`ARCHITECTURE.md` §728). La règle vit dans
 * `globals.css` (`.atlas-a-l-encre`) ; ce composant dit OÙ elle s'applique.
 *
 * Il se monte au gabarit de chaque route de la pièce (`layout.tsx` du devis,
 * du devis parti, de la facture et des deux pages du client), et une fois
 * hors de l'écran, là où un portail sort de la page (le bandeau de mise en
 * forme) ou là où un écran partagé montre la pièce (l'aperçu du PDF). Posée
 * sur la racine de chaque page, la classe avait oublié l'écran du devis
 * parti, ceux de la facture et les écrans de retour du client ; au gabarit,
 * un écran neuf de la pièce l'a sans qu'on y pense.
 *
 * `display: contents` : l'enveloppe ne dessine aucune boîte, la page reste
 * l'enfant direct de son cadre pour la mise en page (`atlas-ecran`, les
 * hauteurs, le flex) ; seules les teintes descendent.
 */
export default function PieceALEncre({ children }: { children: ReactNode }) {
  return (
    <div className="atlas-a-l-encre" style={{ display: "contents" }}>
      {children}
    </div>
  );
}
