"use client";

import { useRef, useState } from "react";
import { colors, font } from "@/lib/design-tokens";
import { styleValeurReglage } from "@/components/atlas/reglages/LigneReglage";
import { styleTitreDePaquet } from "@/components/atlas/reglages/Paquet";
import Picto from "@/components/atlas/reglages/Picto";
import ListeDeroulante, { LigneDeLaListe } from "@/components/atlas/reglages/ListeDeroulante";
import { ChampRecherche } from "@/components/atlas/ChampRecherche";

/** Une ligne de la liste : ce qu'elle choisit, son nom, et ce qu'on lit à droite. */
type ChoixDuBandeau = { valeur: string; titre: string; note?: string; repere?: string };

/** Des lignes, sous le nom de leur famille quand la liste en a. */
export type GroupeDuBandeau = { famille?: string; repere?: string; choix: readonly ChoixDuBandeau[] };

/** La barre de recherche en tête de la liste ouverte ; celui qui la pose filtre ses groupes. */
type RechercheDuBandeau = { valeur: string; onChange: (valeur: string) => void; placeholder: string; repere: string };

/**
 * LE BANDEAU DÉROULANT — *« un bandeau déroulant avec toutes les formes
 * juridiques, et qu'on ait juste à sélectionner et cliquer »* (sa demande du
 * 14 août 2026), puis la fin de l'année comptable (sa planche du 1er décembre)
 * et son métier (*« mets un bandeau déroulant avec paysagiste, élagueur,
 * jardinier »*, 27 décembre 2026).
 *
 * **Un seul dessin pour les trois** : le bandeau et son chevron d'or, la liste
 * qui s'ouvre dessous (`ListeDeroulante`, que l'indicatif du téléphone lit
 * aussi).
 * Il était recopié dans la forme juridique et dans la fin d'exercice ; une
 * troisième copie pour le métier aurait fini par ne plus leur ressembler.
 *
 * **Choisi tout en bas d'une longue liste, le bandeau refermé revient au
 * milieu de l'écran**, comme sur sa planche : les 235 métiers font plusieurs
 * écrans, et la liste qui se referme laissait la page sur ce qui suit, la
 * valeur choisie hors de vue. Au plus près, il se collait au bord du haut, son
 * libellé au-dessus, caché.
 *
 * **Une longue liste a sa barre de recherche en tête** (le métier : sa réponse
 * du 27 décembre 2026, *« oui, tu peux mettre une barre de recherche »*). La
 * barre de l'appli (`ChampRecherche`) ; elle se vide quand la liste se referme,
 * pour que la liste rouverte soit entière.
 */
export default function BandeauDeroulant({
  valeur,
  vide,
  groupes,
  pris,
  onChoix,
  repere,
  recherche,
}: {
  /** Ce que le bandeau fermé montre. */
  valeur: string;
  /** Ce qu'il montre, en pâle, quand rien n'est choisi. */
  vide?: string;
  groupes: readonly GroupeDuBandeau[];
  /** La valeur de la ligne entourée ; `null` : aucune. */
  pris: string | null;
  onChoix: (valeur: string) => void;
  repere?: string;
  recherche?: RechercheDuBandeau;
}) {
  const [ouvert, setOuvert] = useState(false);
  const bandeau = useRef<HTMLButtonElement>(null);
  const sansValeur = valeur.trim() === "";

  function fermer() {
    setOuvert(false);
    recherche?.onChange("");
  }

  function choisir(choisie: string) {
    fermer();
    bandeau.current?.scrollIntoView({ block: "center" });
    onChoix(choisie);
  }

  return (
    <>
      <button
        ref={bandeau}
        type="button"
        onClick={() => (ouvert ? fermer() : setOuvert(true))}
        aria-expanded={ouvert}
        className="flex w-full items-center gap-3 text-left"
        style={{ minHeight: 30 }}
        data-atlas={repere}
      >
        <span className="min-w-0 flex-1" style={{ ...styleValeurReglage, color: sansValeur ? colors.muted : colors.ink }}>
          {sansValeur ? vide : valeur}
        </span>
        {/* Le chevron en or, comme sur la planche soignée : il dit qu'une
            liste s'ouvre, sans un mot de plus. */}
        <span style={{ color: colors.or }}>
          <Picto nom="bas" taille={20} />
        </span>
      </button>

      {ouvert && (
        <ListeDeroulante>
          {recherche && (
            <div className="px-3.5">
              <ChampRecherche
                valeur={recherche.valeur}
                onChange={recherche.onChange}
                placeholder={recherche.placeholder}
                ariaLabel={recherche.placeholder}
                dataAtlas={recherche.repere}
              />
            </div>
          )}
          {groupes.map((groupe, rangDuGroupe) => (
            <div key={groupe.famille ?? `groupe-${rangDuGroupe}`}>
              {groupe.famille && (
                <p
                  className="px-3.5 pb-1.5 pt-4 text-[13px] uppercase"
                  style={{ ...styleTitreDePaquet, borderTop: rangDuGroupe > 0 ? `1px solid ${colors.line}` : undefined }}
                  data-atlas={groupe.repere}
                >
                  {groupe.famille}
                </p>
              )}
              {groupe.choix.map((c, rang) => (
                <LigneDeLaListe
                  key={c.valeur}
                  pris={c.valeur === pris}
                  // Un filet entre deux lignes, jamais entre un titre et sa première.
                  filet={rang > 0 || (!groupe.famille && rangDuGroupe > 0)}
                  onChoisir={() => choisir(c.valeur)}
                  repere={c.repere}
                >
                  <span className="flex-none" style={{ fontFamily: font.display, fontSize: 16 }}>
                    {c.titre}
                  </span>
                  {c.note !== undefined && (
                    <span className="flex-1 text-right text-[13.5px] leading-[1.4]" style={{ color: colors.inkSoft }}>
                      {c.note}
                    </span>
                  )}
                </LigneDeLaListe>
              ))}
            </div>
          ))}
        </ListeDeroulante>
      )}
    </>
  );
}
