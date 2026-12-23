"use client";

import { useState } from "react";
import { colors, font } from "@/lib/design-tokens";
import PrimaryButton from "@/components/atlas/PrimaryButton";
import { avisSurLeNumero, compteSuggere, intituleDuCompte, libelleDuCompte, lireNumeroDeCompte, nomCategorie, type CleCompta, type ComptesDeLEntreprise } from "@/lib/categories-comptables";

/**
 * LE COMPTE D'UNE CATÉGORIE, son numéro et son intitulé : la même feuille dans
 * Réglages et sous une ligne de sa comptable (son choix A du 23 décembre 2026,
 * `appli/soignee/la-comptable-corrige.html`). La saisie se relit avec la MÊME
 * règle que le serveur (`lireNumeroDeCompte`) : le refus se dit avant l'appui.
 *
 * Tant qu'il n'est pas tapé, l'intitulé suit le numéro : « Entretien et
 * réparations » resté sous un 6068 nommerait le mauvais compte.
 */
export default function FeuilleDuCompte({
  cle,
  comptes,
  porte,
  dit,
  avis,
  enCours,
  refus,
  enregistrer,
}: {
  cle: CleCompta;
  comptes: ComptesDeLEntreprise;
  /** Ce que le compte porte aujourd'hui, à cet endroit. */
  porte: { numero: string; intitule: string };
  /** Ce qui suit « Proposé par Cause : 601, … » : pourquoi celui-là, ou ce que vaudra le sien. */
  dit: string;
  /** Un numéro d'une autre classe se signale au patron ; sa comptable sait ce qu'elle fait. */
  avis: boolean;
  enCours: boolean;
  refus: string | null;
  enregistrer: (numero: string, intitule: string | null) => void;
}) {
  const [numero, setNumero] = useState(porte.numero);
  const [tape, setTape] = useState<string | null>(null);
  const lu = lireNumeroDeCompte(numero);
  const intitule = tape ?? (numero === porte.numero ? porte.intitule : libelleDuCompte(numero, cle, comptes.intitules));
  const propose = compteSuggere(cle, comptes.situation);
  const remarque = !lu.ok ? lu.raison : avis ? [intituleDuCompte(numero) ? null : "Absent de la liste de Cause : un numéro du plan de votre comptable.", avisSurLeNumero(cle, numero, comptes.situation)].filter(Boolean).join(" ") : "";
  return (
    <div data-atlas="feuille-compte">
      <h2 className="text-[26px] leading-[1.15]" style={{ fontFamily: font.display }}>
        {nomCategorie(cle)}
      </h2>
      <input
        value={numero}
        onChange={(e) => setNumero(e.target.value.replace(/\D/g, ""))}
        inputMode="numeric"
        autoComplete="off"
        maxLength={10}
        aria-label={`Numéro de compte, ${nomCategorie(cle)}`}
        aria-invalid={!lu.ok}
        className="mt-4 block min-h-[64px] w-full rounded-lg px-4 text-[30px] font-bold tabular-nums tracking-[0.04em]"
        style={{ backgroundColor: colors.card, color: colors.ink, boxShadow: `inset 0 0 0 ${lu.ok ? 1.5 : 2}px ${lu.ok ? colors.line : colors.alert}` }}
        data-atlas="saisie-du-compte"
      />
      {remarque && (
        <p className="mt-2.5 text-[15px]" style={{ color: lu.ok ? colors.inkSoft : colors.alert }} data-atlas="remarque-du-compte">
          {remarque}
        </p>
      )}
      <label className="mt-3 block text-[14px] font-semibold" style={{ color: colors.inkSoft }}>
        Intitulé
        <input
          value={intitule}
          onChange={(e) => setTape(e.target.value)}
          autoComplete="off"
          maxLength={60}
          className="mt-1.5 block min-h-[50px] w-full rounded-xl px-3 text-[17px] font-semibold outline-none"
          style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, backgroundColor: colors.card, color: colors.ink }}
          data-atlas="intitule-du-compte"
        />
      </label>
      <p className="mt-4 rounded-lg px-4 py-3 text-[15px] leading-[1.45]" style={{ backgroundColor: colors.card, color: colors.ink }}>
        Proposé par Cause : <b>{propose}</b>
        {intituleDuCompte(propose) ? `, ${intituleDuCompte(propose)}` : ""}.
        <br />
        {dit}
      </p>
      {refus && (
        <p role="alert" className="mt-3 text-[15px] font-semibold" style={{ color: colors.alert }}>
          {refus}
        </p>
      )}
      <div className="mt-5 grid gap-1">
        <PrimaryButton pleineLargeur disabled={enCours || !lu.ok} onClick={() => enregistrer(numero, intitule)} repere="enregistrer-le-compte">
          Enregistrer
        </PrimaryButton>
        {(numero !== propose || intitule !== libelleDuCompte(propose, cle)) && (
          <button type="button" disabled={enCours} onClick={() => enregistrer(propose, null)} className="min-h-[48px] text-[15.5px] font-semibold" style={{ color: colors.orTexte }} data-atlas="reprendre-le-propose">
            Reprendre celui de Cause
          </button>
        )}
      </div>
    </div>
  );
}
