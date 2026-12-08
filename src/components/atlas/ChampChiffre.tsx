"use client";

import { useState, type InputHTMLAttributes } from "react";
import { chiffreLisible } from "@/lib/chiffre-saisi";

/**
 * ─── LE CHIFFRE QUI SE TAPE DANS UNE PHRASE ──────────────────────────────────
 *
 * « Acompte 30 % », « TVA (20 %) », « Remise de 5 % », « 522,23 € » : une case
 * sans bord, posée dans le texte, qui porte un chiffre de la base.
 *
 * **Sa capture du 7 décembre 2026 :** « Acompte 30.0( % ». Deux défauts
 * l'un sur l'autre, et chacun avait déjà été corrigé ailleurs :
 *
 *   · la base rend « 30.00 » ; la TVA et la remise le relisaient, chacune
 *     avec sa copie de la règle, et l'acompte, posé après, avait oublié ;
 *   · la case faisait 36 px fixes : assez pour « 30 », jamais pour « 33,33 ».
 *
 * *« Je comprends pas comment ces problèmes réapparaissent »* : parce que
 * chaque case neuve devait se souvenir des deux. Ils vivent donc ICI, et une
 * case de chiffre dans une phrase ne s'écrit plus autrement
 * (`scripts/test-chiffre-dans-la-case.ts` refuse l'ancienne façon).
 *
 *   · **la relecture** : hors de la frappe, la case montre `chiffreLisible`,
 *     quoi que l'appelant lui donne ; pendant la frappe, ce que le doigt tape,
 *     intact (« 33, » ne se réécrit pas sous lui) ;
 *   · **la largeur** : jamais moins que `largeurMinimum` (la place qu'elle
 *     avait, pour que la phrase ne bouge pas), et assez de `ch` pour chaque
 *     signe au-delà. Un chiffre ne dépasse pas un `ch`, une virgule moins.
 *     `null` : la mise en page décide (une colonne de tableau, un champ
 *     pleine largeur), et seule la relecture vaut.
 */
export default function ChampChiffre({
  valeur,
  onChange,
  onFini,
  largeurMinimum = "2.25rem",
  style,
  ...attributs
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange" | "onBlur"> & {
  /** Le chiffre tel que la base ou l'appelant le porte : « 30.00 », « 33,3 », vide. */
  valeur: string | number | null | undefined;
  onChange?: (valeur: string) => void;
  /** Le doigt quitte la case : ce que la CASE porte à cet instant (`Remise.tsx`, `onFini`). */
  onFini?: (valeur: string) => void;
  largeurMinimum?: string | null;
}) {
  const [frappe, setFrappe] = useState<string | null>(null);
  const affiche = frappe ?? chiffreLisible(valeur);
  return (
    <input
      inputMode="decimal"
      {...attributs}
      value={affiche}
      onChange={(e) => {
        setFrappe(e.target.value);
        onChange?.(e.target.value);
      }}
      onBlur={(e) => {
        const tape = e.currentTarget.value;
        setFrappe(null);
        onFini?.(tape);
      }}
      style={largeurMinimum === null ? style : { ...style, width: `max(${largeurMinimum}, ${affiche.length + 0.5}ch)` }}
    />
  );
}
