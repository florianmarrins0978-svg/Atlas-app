"use client";

import { useState } from "react";
import { colors, font } from "@/lib/design-tokens";
import { PIECES_TROUVEES_MAX, piecesTrouvees, piecesTrouveesEnMots } from "@/lib/acces-comptable";
import { ChampRecherche } from "@/components/atlas/ChampRecherche";
import type { PieceDeLExercice } from "@/server/repositories/acces-comptables";
import RangsDuCabinet from "./RangsDuCabinet";

/**
 * CHERCHER UNE PIÈCE SUR L'EXERCICE (sa planche du 8 décembre,
 * `appli/soignee/comptable-acces.html`) : un numéro, un nom, un montant. Le
 * champ se pose sous les exercices ; dès qu'elle écrit, ce qu'elle trouve
 * prend la place du dossier en cours et des dossiers arrêtés, et les rend
 * quand elle efface. La règle est `piecesTrouvees` ; l'écran ne décide de
 * rien.
 */
export default function ChercherDansLExercice({ acces, pieces, children }: { acces: string; pieces: readonly PieceDeLExercice[]; children: React.ReactNode }) {
  const [saisie, setSaisie] = useState("");
  const trouvees = piecesTrouvees(pieces, saisie);
  return (
    <>
      <ChampRecherche valeur={saisie} onChange={setSaisie} placeholder="Une pièce, un montant, un nom" ariaLabel="Chercher dans l’exercice" dataAtlas="chercher-piece" className="mx-[22px] mt-5" />
      {saisie.trim() ? (
        <section data-atlas="pieces-trouvees">
          <h2 className="mx-[22px] mb-2.5 mt-7 text-[13px] font-semibold uppercase tracking-[0.12em]" style={{ color: colors.inkSoft, fontFamily: font.body }} data-atlas="pieces-trouvees-titre">
            {piecesTrouveesEnMots(trouvees.length)}
          </h2>
          {trouvees.length > 0 && (
            <ul className="mx-[22px] rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }}>
              <RangsDuCabinet acces={acces} rangs={trouvees.slice(0, PIECES_TROUVEES_MAX)} />
            </ul>
          )}
        </section>
      ) : (
        children
      )}
    </>
  );
}
