import type { ReactNode } from "react";
import Link from "next/link";
import { visionneuseDeLaFactureRecue } from "@/lib/visionneuse-pdf";
import { colors, font } from "@/lib/design-tokens";
import Icone from "./IconeTrait";

/**
 * LA PIÈCE D'UNE LIGNE, DANS SA FEUILLE : la photo du ticket sous les yeux, ou
 * le PDF qui s'ouvre d'un appui. Ce que la feuille propose ensuite est à chaque
 * écran (`children`).
 */
export default function PieceEnFeuille({ titre, sous, fichier, nature, quoi, children }: { titre: string; sous: string; fichier: string; nature: "photo" | "pdf"; quoi: "ticket" | "facture"; children: ReactNode }) {
  return (
    <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={quoi === "ticket" && nature === "photo" ? "Photo du ticket" : "La facture"} data-atlas="photo-du-ticket">
      <p className="text-[22px] leading-[1.25]" style={{ fontFamily: font.display }}>
        {titre}
      </p>
      <p className="mt-1 text-[15px]" style={{ color: colors.inkSoft }}>
        {sous}
      </p>
      {nature === "photo" ? (
        <div className="mt-3.5 flex justify-center rounded-[18px] px-3 py-5" style={{ backgroundColor: colors.rustTint }}>
          {/* eslint-plugin-next préfère <Image> ; une photo privée servie par une
              route qui relit la RLS ne passe pas par l'optimiseur d'images. */}
          <img src={fichier} alt={quoi === "ticket" ? "Photo du ticket" : "Photo de la facture"} className="max-h-[52vh] w-auto max-w-full rounded-md" />
        </div>
      ) : (
        // **Dans la visionneuse, jamais dans Safari** : ouverte dans un onglet,
        // la facture n'avait pas la flèche de l'appli (sa règle du 24 décembre
        // 2026, *« Il faut pouvoir faire marche arrière à chaque fois »*).
        // Chaque route de pièce a sa voisine `…/pdf`, qui sert le même fichier.
        <Link href={visionneuseDeLaFactureRecue(fichier, titre)} className="mt-3.5 inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full text-[16px] font-medium" style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, color: colors.ink }}>
          <Icone nom="document" taille={21} />
          Ouvrir la facture
        </Link>
      )}
      {children}
    </div>
  );
}
