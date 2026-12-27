"use client";

import { useState } from "react";
import { colors, font } from "@/lib/design-tokens";
import LigneReglage from "@/components/atlas/reglages/LigneReglage";
import BandeauDeroulant from "@/components/atlas/reglages/BandeauDeroulant";
import { FORMES_JURIDIQUES, FORME_AUTRE, formeConnue } from "@/lib/formes-juridiques";

/**
 * La forme juridique : on choisit, on n'écrit plus.
 *
 * *Demandé par le patron le 14 août 2026 : « un bandeau déroulant avec toutes
 * les formes juridiques, et qu'on ait juste à sélectionner et cliquer. »* Il
 * avait tapé « Sas » en minuscules — un sigle mal capitalisé qui part ensuite
 * sur chaque devis.
 *
 * **« Autre » n'est pas une valeur, c'est une ISSUE.** Le choisir rouvre le
 * champ libre. Une liste fermée finirait par exclure une société civile, une
 * association, un GAEC — et l'artisan exclu ne pourrait plus rien saisir du
 * tout.
 *
 * **Ce qui est déjà en base n'est jamais écrasé.** « Sas » retrouve son entrée
 * « SAS » (comparaison sans casse ni points) ; ce que la liste ignore reste
 * affiché tel quel, sous « Autre ».
 *
 * **`onFini` reçoit la valeur, elle ne la relit jamais dans `valeur`.** En
 * cliquant une ligne de la liste, `choisir()` appelait `onChange(sigle)` puis
 * `onFini()` dans le MÊME battement — avant que React n'ait reposé l'état.
 * `onFini` lisait donc, chez l'appelant, la forme d'AVANT le clic (souvent
 * vide) : la case s'affichait juste, mais c'est cette valeur périmée qui
 * partait en base. Trouvé le 30 août 2026 en construisant le capital et le
 * RCS (migration 0072) — la première fois que la forme juridique servait à
 * autre chose qu'à s'afficher, donc la première fois que son enregistrement
 * manqué se voyait.
 */
export default function ChampFormeJuridique({
  valeur,
  onChange,
  onFini,
}: {
  valeur: string;
  onChange: (v: string) => void;
  onFini: (v: string) => void;
}) {
  const connue = formeConnue(valeur);
  // Une valeur hors liste garde son champ libre ouvert : sans cela, « GAEC »
  // disparaîtrait de l'écran en donnant l'impression d'avoir été effacé.
  const [libre, setLibre] = useState(valeur.trim() !== "" && connue === null);

  function choisir(sigle: string) {
    if (sigle === FORME_AUTRE) {
      setLibre(true);
      return;
    }
    setLibre(false);
    onChange(sigle);
    onFini(sigle);
  }

  return (
    <LigneReglage libelle="Forme juridique">
      {/* Le nom complet à côté du sigle : « EURL » ne se retient pas, et sans
          lui il faudrait chercher ailleurs pour choisir. */}
      <BandeauDeroulant
        valeur={valeur}
        vide="SASU, EI, EURL…"
        groupes={[
          {
            choix: [...FORMES_JURIDIQUES, { sigle: FORME_AUTRE, nom: "À écrire vous-même" }].map((f) => ({
              valeur: f.sigle,
              titre: f.sigle,
              note: f.nom,
              repere: "choix-forme",
            })),
          },
        ]}
        pris={connue ? connue.sigle : null}
        onChoix={choisir}
        repere="forme-juridique"
      />

      {libre && (
        <input
          type="text"
          autoComplete="off"
          spellCheck={false}
          aria-label="Forme juridique, à écrire"
          placeholder="Société civile, association…"
          value={connue ? "" : valeur}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => onFini(valeur)}
          className="mt-2.5 block w-full rounded-[10px] border-0 px-3.5 py-3 outline-none"
          style={{ backgroundColor: colors.cream, fontFamily: font.display, fontSize: 18, lineHeight: 1.3, color: colors.ink }}
        />
      )}
    </LigneReglage>
  );
}
