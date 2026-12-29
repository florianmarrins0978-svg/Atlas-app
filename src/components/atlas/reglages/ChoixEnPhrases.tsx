"use client";

import { useState } from "react";
import { colors, font } from "@/lib/design-tokens";
import CocheRonde from "./CocheRonde";

/**
 * Un réglage qui se choisit entre deux ou trois phrases : sa pastille, son
 * titre, ce qu'il fait en une ligne. « Je reverse ma TVA aux impôts » et « Un
 * acompte ou un règlement paie », dans « Mon entreprise ».
 *
 * **Une seule pièce pour les deux** : le second réglage, venu avec la méthode
 * des taux (27 décembre 2026), avait recopié le premier ligne à ligne (trouvé
 * par la revue du lot). Deux écritures du même geste finissent par ne plus se
 * ressembler (`CLAUDE.md` §3), et `ChoixEnMots` tient déjà les choix en un mot.
 * « Vous facturez » la prend aussi : le lot qui l'a dessiné en avait écrit une
 * troisième copie (`ChoixEnRangees`, retirée à la fusion du 28 décembre 2026).
 *
 * **Rien n'est pris quand `valeur` est nul** : « Vous facturez » part sans
 * réponse (son choix B du 27 décembre 2026).
 */
export default function ChoixEnPhrases<V extends string>({
  libelle,
  annonce,
  options,
  valeur,
  enCours,
  onChoix,
}: {
  /** Ce qu'il lit au-dessus des phrases. */
  libelle: string;
  /** Ce que le lecteur d'écran annonce, quand il diffère de ce qui est écrit. */
  annonce?: string;
  options: readonly { valeur: V; titre: string; quoi: string; dataAtlas?: string }[];
  valeur: V | null;
  enCours: boolean;
  onChoix: (v: V) => void;
}) {
  return (
    <>
      {/* Le libellé en toutes lettres, et non plus en petites capitales
          espacées (planche soignée du 26 octobre 2026). */}
      <p className="mb-0.5 text-[14px] font-semibold" style={{ color: colors.inkSoft }}>
        {libelle}
      </p>
      <div role="radiogroup" aria-label={annonce ?? libelle} className="overflow-hidden rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }}>
        {options.map((o, rang) => (
          <button
            key={o.valeur}
            type="button"
            role="radio"
            aria-checked={valeur === o.valeur}
            disabled={enCours}
            onClick={() => onChoix(o.valeur)}
            data-atlas={o.dataAtlas}
            className="relative flex min-h-[60px] w-full items-start gap-3 py-[13px] text-left disabled:opacity-50"
          >
            {/* Le filet part après la pastille, comme sur la planche : il
                sépare deux phrases, pas deux pastilles. */}
            {rang > 0 && <span aria-hidden className="absolute left-[34px] right-0 top-0 h-px" style={{ backgroundColor: colors.line }} />}
            <span className="mt-px">
              <CocheRonde pris={valeur === o.valeur} />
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
    </>
  );
}

/**
 * Le geste d'un réglage enregistré au serveur : la pastille suit le doigt
 * tout de suite, et revient à **ce qui était coché avant** si le serveur
 * refuse. Revenir à la valeur reçue à l'ouverture se trompait après un
 * premier choix réussi (trouvé par la revue du lot). Le refus continue son
 * chemin, jusqu'au veilleur des réponses (`VeilleReponseServeur`) et au
 * journal : l'avaler laisserait croire que rien ne s'est passé.
 */
export function useChoixEnregistre<V>(enregistre: V, enregistrer: (v: V) => Promise<void>) {
  const [valeur, setValeur] = useState<V>(enregistre);
  const [enCours, setEnCours] = useState(false);

  async function choisir(v: V) {
    if (v === valeur || enCours) return;
    const avant = valeur;
    setValeur(v);
    setEnCours(true);
    try {
      await enregistrer(v);
    } catch (erreur) {
      setValeur(avant);
      throw erreur;
    } finally {
      setEnCours(false);
    }
  }

  return { valeur, enCours, choisir };
}
