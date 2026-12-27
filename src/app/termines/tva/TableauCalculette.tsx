import { Fragment } from "react";
import Link from "next/link";
import Decimal from "decimal.js";
import { colors, font } from "@/lib/design-tokens";
import { enEuros } from "@/lib/euros";
import { recapParTaux, tauxLisible } from "@/lib/tva-par-taux";
import CopierLeChiffre from "./CopierLeChiffre";

/**
 * Une pièce de la page de vérification : qui, quand, et ses parts par taux.
 *
 * `montant` nul : un achat écrit à la main sans son total. `taux` nul : la
 * pièce ne le dit pas. Les deux s'écrivent « non noté », jamais zéro.
 */
export type PieceCalculette = {
  cle: string;
  nom: string;
  sous: string[];
  /** Pourquoi la ligne compte moins que son ticket : une phrase qui peut
   *  passer à la ligne, contrairement à la date. */
  raison?: string;
  /** La facture s'ouvre depuis le nom, comme sur la preuve de Ma TVA. */
  href?: string;
  /** `sur` : la TVA du ticket quand la ligne en compte moins (planche B du
   *  23 octobre 2026, `appli/tva-voiture-80.html`). Le comptable retrouve
   *  ainsi le chiffre de son papier sous celui du relevé. */
  parts: { taux: string | null; montant: string | null; tva: string; sur?: string }[];
};

/** La part de chaque colonne, en pour cent : la table et la grille des taux d'une pièce. */
const LARGEURS = { qui: 33, montant: 26, taux: 15, tva: 26 };

/**
 * Le tableau à la calculette, pour la TVA collectée comme pour la déductible.
 *
 * **Sa planche du 25 septembre 2026** (`appli/tva-collectee-a-la-calculette.html`),
 * variante A : le montant, le taux, la TVA, chaque colonne finie par son total,
 * puis le récapitulatif par taux. **Chiffres centrés dans leur colonne** : sa
 * retouche du même jour, « centre tous les chiffres dans leur colonne ».
 *
 * **Une seule pièce pour les deux pages** : si l'une gagnait une règle que
 * l'autre n'a pas, elles ne s'additionneraient plus de la même façon.
 *
 * **Le total de TVA est celui de Ma TVA, pas une seconde addition** : il arrive
 * de l'appelant, lu là où Ma TVA le lit. La somme des lignes y retombe par
 * construction (`src/lib/tva-par-taux.ts`).
 */
export default function TableauCalculette({
  qui,
  montant,
  pieces,
  totalTva,
}: {
  qui: string;
  montant: string;
  pieces: PieceCalculette[];
  totalTva: string;
}) {
  const parts = pieces.flatMap((p) => p.parts);
  const totalMontant = parts
    .reduce((acc, p) => (p.montant === null ? acc : acc.plus(new Decimal(p.montant))), new Decimal(0))
    .toFixed(2);
  const recap = recapParTaux(parts.map((p) => ({ taux: p.taux, tva: p.tva, ttc: p.montant })));

  // Une case du tableau (`td`, ses 11 px en haut et en bas), ou une case de
  // la grille où s'empilent les taux d'une pièce (`div`, la rangée les porte).
  type Case = "td" | "div";
  const marges = (c: Case) => (c === "td" ? "py-[11px]" : "");
  const chiffre = (valeur: string | null, tva = false, sur?: string, C: Case = "td") =>
    valeur === null ? (
      <C className={`px-1 ${marges(C)} text-center align-top text-[12px] italic`} style={{ color: colors.muted }}>
        non noté
      </C>
    ) : (
      <C
        className={`whitespace-nowrap px-1 ${marges(C)} text-center align-top text-[15.5px]`}
        style={{ color: tva ? colors.or : colors.ink, fontFamily: font.display, fontVariantNumeric: "tabular-nums" }}
      >
        {enEuros(valeur)}
        {sur !== undefined && (
          <span
            className="mt-0.5 block text-[11px] leading-[1.3]"
            style={{ color: colors.inkSoft, fontFamily: font.body }}
            data-atlas="tva-sur-le-ticket"
          >
            sur {enEuros(sur)}
          </span>
        )}
      </C>
    );
  const taux = (t: string | null, C: Case = "td") =>
    t === null ? (
      <C className={`whitespace-nowrap px-0 ${marges(C)} text-center align-top text-[11px] italic`} style={{ color: colors.muted }}>
        non noté
      </C>
    ) : (
      <C
        className={`whitespace-nowrap px-1 ${marges(C)} text-center align-top text-[15px]`}
        style={{ color: colors.inkSoft, fontFamily: font.display, fontVariantNumeric: "tabular-nums" }}
      >
        {tauxLisible(t)}
      </C>
    );
  // L'espacement des surtitres (`libelleCaps`, 0,28 em) écartait « À 20 % »
  // en « À  2 0  % » : un taux se lit, il ne s'épelle pas.
  const capsDuTableau = "text-[11px] font-bold uppercase tracking-[0.14em] whitespace-nowrap";
  const entete = "px-1 pb-2 text-center align-bottom text-[10.5px] font-semibold uppercase tracking-[0.12em]";

  return (
    <table className="mt-[18px] w-full border-collapse" style={{ tableLayout: "fixed" }} data-atlas="tableau-calculette">
      <colgroup>
        <col style={{ width: `${LARGEURS.qui}%` }} />
        <col style={{ width: `${LARGEURS.montant}%` }} />
        <col style={{ width: `${LARGEURS.taux}%` }} />
        <col style={{ width: `${LARGEURS.tva}%` }} />
      </colgroup>
      <thead>
        <tr>
          <th className={`${entete} pl-0 text-left`} style={{ color: colors.muted }}>{qui}</th>
          <th className={entete} style={{ color: colors.muted }}>{montant}</th>
          <th className={entete} style={{ color: colors.muted }}>Taux</th>
          <th className={entete} style={{ color: colors.or }}>TVA</th>
        </tr>
      </thead>
      <tbody>
        {pieces.map((p) => (
          <tr key={p.cle} data-atlas="ligne-calculette" style={{ borderTop: `1px solid ${colors.lineSoft}` }}>
            <td className="py-[11px] pr-1 align-top">
              {(() => {
                const qui = (
                  <>
                    <p className="text-[15px] leading-[1.25]" style={{ color: colors.ink }}>{p.nom}</p>
                    {p.sous.map((s) => (
                      <p key={s} className="mt-0.5 whitespace-nowrap text-[11px] leading-[1.3]" style={{ color: colors.muted }}>{s}</p>
                    ))}
                    {p.raison && (
                      <p className="mt-0.5 text-[11px] leading-[1.3]" style={{ color: colors.inkSoft }} data-atlas="raison-calculette">{p.raison}</p>
                    )}
                  </>
                );
                return p.href ? <Link href={p.href} data-atlas="ouvrir-la-facture" className="block">{qui}</Link> : qui;
              })()}
            </td>
            {/* **UNE LIGNE PAR PIÈCE** (sa planche A du 26 décembre 2026 : *« c'est
                hyper brouillon »*) : une facture payée en trois fois revenait
                trois fois, coupée par taux. Ses taux s'empilent à 6 px dans une
                grille aux colonnes du tableau : chaque chiffre reste en face de
                son taux, même avec un « sur » sous la TVA, et la hauteur du nom
                ne les écarte pas. */}
            <td colSpan={3} className="py-[11px] align-top">
              <div
                className="grid gap-y-1.5"
                style={{ gridTemplateColumns: `${LARGEURS.montant}fr ${LARGEURS.taux}fr ${LARGEURS.tva}fr` }}
              >
                {p.parts.map((x, k) => (
                  <Fragment key={k}>
                    {chiffre(x.montant, false, undefined, "div")}
                    {taux(x.taux, "div")}
                    {chiffre(x.tva, true, x.sur, "div")}
                  </Fragment>
                ))}
              </div>
            </td>
          </tr>
        ))}
        <tr data-atlas="total-calculette" style={{ borderTop: `1.5px solid ${colors.ink}` }}>
          <td className={`pt-3 align-top ${capsDuTableau}`} style={{ color: colors.ink }}>Total</td>
          <td className="px-1 pt-3 text-center align-top"><CopierLeChiffre montant={enEuros(totalMontant)} /></td>
          <td />
          <td className="px-1 pt-3 text-center align-top"><CopierLeChiffre montant={enEuros(totalTva)} tva /></td>
        </tr>
        <tr>
          <td colSpan={4} className="pb-1.5 pt-[30px] text-[10.5px] font-semibold uppercase tracking-[0.12em]" style={{ color: colors.muted }}>
            Par taux
          </td>
        </tr>
        {recap.map((r) => (
          <tr key={r.taux ?? "sans"} data-atlas="recap-taux" style={{ borderTop: `1px solid ${colors.lineSoft}` }}>
            <td className={`py-[11px] align-top ${capsDuTableau}`} style={{ color: colors.ink }}>
              {r.taux === null ? "Sans taux" : `À ${tauxLisible(r.taux)}`}
            </td>
            {chiffre(r.montantManquant && new Decimal(r.ttc).isZero() ? null : r.ttc)}
            {r.taux === null ? <td /> : taux(r.taux)}
            {chiffre(r.tva, true)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
