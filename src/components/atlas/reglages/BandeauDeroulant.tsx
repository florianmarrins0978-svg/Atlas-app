"use client";

import { useRef, useState } from "react";
import { colors, font, voile } from "@/lib/design-tokens";
import { styleValeurReglage } from "@/components/atlas/reglages/LigneReglage";
import { styleTitreDePaquet } from "@/components/atlas/reglages/Paquet";
import Picto from "@/components/atlas/reglages/Picto";

/** Une ligne de la liste : ce qu'elle choisit, son nom, et ce qu'on lit à droite. */
export type ChoixDuBandeau = { valeur: string; titre: string; note?: string; repere?: string };

/** Des lignes, sous le nom de leur famille quand la liste en a. */
export type GroupeDuBandeau = { famille?: string; repere?: string; choix: readonly ChoixDuBandeau[] };

/**
 * LE BANDEAU DÉROULANT — *« un bandeau déroulant avec toutes les formes
 * juridiques, et qu'on ait juste à sélectionner et cliquer »* (sa demande du
 * 14 août 2026), puis la fin de l'année comptable (sa planche du 1er décembre)
 * et son métier (*« mets un bandeau déroulant avec paysagiste, élagueur,
 * jardinier »*, 27 décembre 2026).
 *
 * **Un seul dessin pour les trois** : le bandeau et son chevron d'or, la liste
 * qui s'ouvre dessous sur le fond de la page, la ligne choisie voilée d'encre.
 * Il était recopié dans la forme juridique et dans la fin d'exercice ; une
 * troisième copie pour le métier aurait fini par ne plus leur ressembler.
 *
 * **Choisi tout en bas d'une longue liste, le bandeau refermé revient sous les
 * yeux** : les 235 métiers font plusieurs écrans, et la liste qui se referme
 * laissait la page sur ce qui suit, la valeur choisie hors de vue.
 */
export default function BandeauDeroulant({
  valeur,
  vide,
  groupes,
  pris,
  onChoix,
  repere,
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
}) {
  const [ouvert, setOuvert] = useState(false);
  const bandeau = useRef<HTMLButtonElement>(null);
  const sansValeur = valeur.trim() === "";

  function choisir(choisie: string) {
    setOuvert(false);
    bandeau.current?.scrollIntoView({ block: "nearest" });
    onChoix(choisie);
  }

  let premiere = true;
  return (
    <>
      <button
        ref={bandeau}
        type="button"
        onClick={() => setOuvert((o) => !o)}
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
        // Sur la plage claire du paquet, la liste se pose sur le fond de la
        // page et un cheveu la borde : en `card`, elle s'y confondait.
        <div
          className="mt-2.5 overflow-hidden rounded-[10px]"
          style={{ backgroundColor: colors.cream, boxShadow: `inset 0 0 0 1px ${colors.line}` }}
        >
          {groupes.map((groupe, rangDuGroupe) => {
            const titre = groupe.famille && (
              <p
                className="px-3.5 pb-1.5 pt-4 text-[13px] uppercase"
                style={{ ...styleTitreDePaquet, borderTop: premiere ? undefined : `1px solid ${colors.line}` }}
                data-atlas={groupe.repere}
              >
                {groupe.famille}
              </p>
            );
            // Le filet sépare deux lignes, jamais un titre de sa première ligne.
            if (groupe.famille) premiere = true;
            return (
              <div key={groupe.famille ?? `groupe-${rangDuGroupe}`}>
                {titre}
                {groupe.choix.map((c) => {
                  const entouree = c.valeur === pris;
                  const filet = !premiere;
                  premiere = false;
                  return (
                    <button
                      key={c.valeur}
                      type="button"
                      onClick={() => choisir(c.valeur)}
                      aria-pressed={entouree}
                      className="flex w-full items-center gap-3 px-3.5 text-left"
                      style={{
                        borderTop: filet ? `1px solid ${colors.line}` : undefined,
                        minHeight: 46,
                        backgroundColor: entouree ? voile(colors.ink, 0.06) : "transparent",
                        color: colors.ink,
                      }}
                      data-atlas={c.repere}
                    >
                      <span className="flex-none" style={{ fontFamily: font.display, fontSize: 16 }}>
                        {c.titre}
                      </span>
                      {c.note !== undefined && (
                        <span className="flex-1 text-right text-[13.5px] leading-[1.4]" style={{ color: colors.inkSoft }}>
                          {c.note}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
