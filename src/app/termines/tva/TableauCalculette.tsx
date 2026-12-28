"use client";

import { Fragment, useState } from "react";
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
  /** Le titre de la famille qu'elle ouvre : la page TVA collectée met les acomptes à part (sa planche du 27 décembre 2026). */
  intertitre?: string;
  /** Pourquoi la pièce a ces taux, ouvert au toucher de ses chiffres. */
  detail?: DetailDesTaux;
  /** Ses règlements, un par rangée sous son total (sa planche C du 27 décembre 2026). */
  reglements?: ReglementCalculette[];
};

/** La phrase qui dit pourquoi un règlement a ces taux, puis sa part à chacun. */
export type DetailDesTaux = { phrase: string; parts: { taux: string | null; montant: string; tva: string }[] };

/** Un règlement d'une pièce : son jour, son montant, ses taux, sa TVA. */
export type ReglementCalculette = { cle: string; mot: string; montant: string; taux: (string | null)[]; tva: string; detail?: DetailDesTaux };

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
  // **La phrase ne vient qu'au geste** (sa demande du 27 décembre 2026, *« il
  // faut expliquer pq il y a deux tva sur un paiement »*) : l'écran montre, il
  // n'explique pas. Toucher la rangée l'ouvre dessous, la toucher encore la
  // referme.
  const [ouverts, setOuverts] = useState<ReadonlySet<string>>(new Set());
  const basculer = (cle: string) =>
    setOuverts((avant) => {
      const apres = new Set(avant);
      if (!apres.delete(cle)) apres.add(cle);
      return apres;
    });
  const touchable = (cle: string, detail: DetailDesTaux | undefined) =>
    detail
      ? {
          role: "button" as const,
          tabIndex: 0,
          "aria-expanded": ouverts.has(cle),
          "data-atlas-detail": cle,
          onClick: () => basculer(cle),
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              basculer(cle);
            }
          },
          style: { cursor: "pointer" },
        }
      : {};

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
        // « Met tout les montant en gras » : sa retouche du 27 décembre 2026.
        className={`whitespace-nowrap px-1 ${marges(C)} text-center align-top text-[15.5px] font-bold`}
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
        {pieces.map((p, rangDeLaPiece) => {
          const enRangees = p.reglements !== undefined;
          const somme = (k: "montant" | "tva") =>
            p.parts.reduce((acc, x) => (x[k] === null ? acc : acc.plus(new Decimal(x[k] as string))), new Decimal(0)).toFixed(2);
          return (
            <Fragment key={p.cle}>
              {p.intertitre && (
                <tr data-atlas="intertitre-calculette">
                  <td
                    colSpan={4}
                    className={`pb-1.5 ${rangDeLaPiece === 0 ? "pt-[6px]" : "pt-[26px]"} text-[10.5px] font-semibold uppercase tracking-[0.12em]`}
                    style={{ color: colors.muted }}
                  >
                    {p.intertitre}
                  </td>
                </tr>
              )}
              <tr data-atlas="ligne-calculette" style={{ borderTop: `1px solid ${colors.lineSoft}` }}>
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
                    ne les écarte pas. Avec ses règlements dessous, elle ne porte que
                    ses totaux : les taux sont sur chaque règlement. */}
                <td colSpan={3} className="py-[11px] align-top" {...touchable(p.cle, p.detail)}>
                  <div
                    className="grid gap-y-1.5"
                    style={{ gridTemplateColumns: `${LARGEURS.montant}fr ${LARGEURS.taux}fr ${LARGEURS.tva}fr` }}
                  >
                    {enRangees ? (
                      <>
                        {chiffre(somme("montant"), false, undefined, "div")}
                        <div />
                        {chiffre(somme("tva"), true, undefined, "div")}
                      </>
                    ) : (
                      p.parts.map((x, k) => (
                        <Fragment key={k}>
                          {chiffre(x.montant, false, undefined, "div")}
                          {taux(x.taux, "div")}
                          {chiffre(x.tva, true, x.sur, "div")}
                        </Fragment>
                      ))
                    )}
                  </div>
                </td>
              </tr>
              {p.detail && ouverts.has(p.cle) && <Detail detail={p.detail} />}
              {p.reglements?.map((r, k, tous) => (
                <Fragment key={r.cle}>
                  <tr data-atlas="reglement-calculette" {...touchable(r.cle, r.detail)}>
                    <td className={`${k === 0 ? "pt-0.5" : "pt-0"} ${k === tous.length - 1 && !ouverts.has(r.cle) ? "pb-3" : "pb-1.5"} pr-1 align-top text-[12.5px]`} style={{ color: colors.inkSoft }}>
                      {r.mot}
                    </td>
                    <td colSpan={3} className={`${k === 0 ? "pt-0.5" : "pt-0"} ${k === tous.length - 1 && !ouverts.has(r.cle) ? "pb-3" : "pb-1.5"} align-top`}>
                      <div className="grid" style={{ gridTemplateColumns: `${LARGEURS.montant}fr ${LARGEURS.taux}fr ${LARGEURS.tva}fr` }}>
                        <Montant valeur={r.montant} taille="text-[14px]" couleur={colors.inkSoft} />
                        <span
                          className={`px-1 text-center ${r.taux.length > 1 ? "text-[12px] leading-[1.25]" : "whitespace-nowrap text-[13.5px]"}`}
                          style={{ color: colors.inkSoft, fontFamily: font.display, fontVariantNumeric: "tabular-nums" }}
                        >
                          {r.taux.map((t) => (t === null ? "non noté" : tauxLisible(t))).join(" et ")}
                        </span>
                        <Montant valeur={r.tva} taille="text-[14px]" couleur={colors.or} />
                      </div>
                    </td>
                  </tr>
                  {r.detail && ouverts.has(r.cle) && <Detail detail={r.detail} dernier={k === tous.length - 1} />}
                </Fragment>
              ))}
            </Fragment>
          );
        })}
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

/** Un montant d'une rangée de règlement ou de détail : centré dans sa colonne, en gras comme tous les montants. */
function Montant({ valeur, taille, couleur }: { valeur: string; taille: string; couleur: string }) {
  return (
    <span
      className={`whitespace-nowrap px-1 text-center font-bold ${taille}`}
      style={{ color: couleur, fontFamily: font.display, fontVariantNumeric: "tabular-nums" }}
    >
      {enEuros(valeur)}
    </span>
  );
}

/**
 * Ce qui s'ouvre sous la rangée touchée : la phrase qui dit pourquoi, en
 * italique sur toute la largeur, puis sa part à chaque taux (sa planche du
 * 27 décembre 2026).
 */
function Detail({ detail, dernier = true }: { detail: DetailDesTaux; dernier?: boolean }) {
  return (
    <>
      <tr data-atlas="detail-calculette">
        <td colSpan={4} className="pb-1.5 pl-3 pt-0 text-[12px] italic leading-[1.4]" style={{ color: colors.inkSoft }}>
          {detail.phrase}
        </td>
      </tr>
      {detail.parts.map((x, k) => (
        <tr key={k} data-atlas="detail-calculette">
          <td className={`pl-3 pt-0 ${dernier && k === detail.parts.length - 1 ? "pb-2.5" : "pb-1.5"} align-top text-[12px]`} style={{ color: colors.inkSoft }}>
            {x.taux === null ? "dont sans taux" : `dont à ${tauxLisible(x.taux)}`}
          </td>
          <td colSpan={3} className={`pt-0 ${dernier && k === detail.parts.length - 1 ? "pb-2.5" : "pb-1.5"} align-top`}>
            <div className="grid" style={{ gridTemplateColumns: `${LARGEURS.montant}fr ${LARGEURS.taux}fr ${LARGEURS.tva}fr` }}>
              <Montant valeur={x.montant} taille="text-[13px]" couleur={colors.inkSoft} />
              <span />
              <Montant valeur={x.tva} taille="text-[13px]" couleur={colors.or} />
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}
