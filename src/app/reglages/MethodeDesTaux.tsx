"use client";

import { useState } from "react";
import { colors, font } from "@/lib/design-tokens";
import CocheRonde from "@/components/atlas/reglages/CocheRonde";
import { reglerMethodeDesTauxAction } from "./actions";
import type { MethodeDesTaux as Methode } from "@/lib/methode-des-taux";

const OPTIONS: { valeur: Methode; titre: string; quoi: string }[] = [
  { valeur: "proportion", titre: "Chaque taux, à proportion", quoi: "Un peu de chaque taux de la facture." },
  { valeur: "taux_haut", titre: "D’abord le taux le plus haut", quoi: "La part à 20 % d’abord, puis la suivante." },
];

/**
 * COMMENT UN ACOMPTE OU UN RÈGLEMENT SE PARTAGE ENTRE LES TAUX — le réglage,
 * dans « Mon entreprise », sous celui du moment où la TVA est due.
 *
 * **Sa décision du 27 décembre 2026**, sur la planche
 * `appli/soignee/tva-acomptes-a-part.html` (état « Le réglage ») : *« Oui code
 * la D avec le réglage »*. La règle vit dans `src/lib/methode-des-taux.ts` ;
 * l'écran ne décide de rien, il enregistre.
 *
 * **Un réglage, pas un choix fait sur son cas** (`CLAUDE.md` § 3) : la
 * proportion reste le défaut, celle des autres logiciels ; la sienne se coche.
 * La dernière ligne dit ce qui ne bouge pas, et qui valide : un choix qui
 * touche la TVA se montre au comptable avant d'être coché.
 */
export default function MethodeDesTaux({ actuelle }: { actuelle: Methode }) {
  const [choisie, setChoisie] = useState<Methode>(actuelle);
  const [enCours, setEnCours] = useState(false);

  async function choisir(methode: Methode) {
    if (methode === choisie) return;
    setChoisie(methode);
    setEnCours(true);
    try {
      await reglerMethodeDesTauxAction(methode);
    } catch (erreur) {
      // Refusé par le serveur : la coche revient à ce qui est enregistré, et
      // l'erreur suit son chemin jusqu'au journal.
      setChoisie(actuelle);
      throw erreur;
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="mt-[18px]" data-atlas="methode-des-taux">
      <p className="mb-0.5 text-[14px] font-semibold" style={{ color: colors.inkSoft }}>
        Un acompte ou un règlement paie
      </p>
      <div
        role="radiogroup"
        aria-label="Un acompte ou un règlement paie"
        className="overflow-hidden rounded-[6px] px-[18px]"
        style={{ backgroundColor: colors.card }}
      >
        {OPTIONS.map((o, rang) => (
          <button
            key={o.valeur}
            type="button"
            role="radio"
            aria-checked={choisie === o.valeur}
            disabled={enCours}
            onClick={() => choisir(o.valeur)}
            data-atlas={`methode-${o.valeur}`}
            className="relative flex min-h-[60px] w-full items-start gap-3 py-[13px] text-left disabled:opacity-50"
          >
            {rang > 0 && (
              <span aria-hidden className="absolute left-[34px] right-0 top-0 h-px" style={{ backgroundColor: colors.line }} />
            )}
            <span className="mt-px">
              <CocheRonde pris={choisie === o.valeur} />
            </span>
            <span className="min-w-0">
              <span className="block text-[17.5px] leading-[1.25]" style={{ fontFamily: font.display, color: colors.ink }}>
                {o.titre}
              </span>
              <span className="mt-0.5 block text-[14px] leading-[1.4]" style={{ color: colors.inkSoft }}>
                {o.quoi}
              </span>
            </span>
          </button>
        ))}
      </div>
      <p className="mx-0.5 mt-2.5 text-[13.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
        Les factures déjà émises et les acomptes déjà reçus ne changent pas. Votre comptable valide ce choix.
      </p>
    </div>
  );
}
