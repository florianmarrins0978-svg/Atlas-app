"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { reglementTenu } from "@/lib/facture-d-acompte";
import PastilleAjout from "@/components/atlas/PastilleAjout";
import BottomSheet from "@/components/atlas/BottomSheet";
import IconeTrait from "@/components/atlas/IconeTrait";
import TuilesDuMoyen from "@/components/atlas/TuilesDuMoyen";
import { colors, font, smallCaps, surPlein } from "@/lib/design-tokens";
import { enEuros } from "@/lib/euros";
import { ttcApresAvoirs } from "@/lib/avoir";
import { adresseDeLaVisionneuse } from "@/lib/visionneuse-pdf";
import { jourIso, jourLisible, jourNumerique } from "@/lib/jour";
import {
  LIBELLES_MOYEN,
  MOYENS_PROPOSES,
  acomptesACocher,
  moyenEnTete,
  especesAuDelaDuPlafond,
  estUnMoyenPropose,
  estAcquittee,
  montantDuReglementRecu,
  netAPayer,
  nomAcompte,
  tamponAcquittee,
  type MoyenDePaiement,
  type PromesseDuDevis,
} from "@/lib/acomptes-facture";
import type { CorrectionReglement, ReglementEnregistre } from "@/server/repositories/paiements-facture";
import PlafondDesEspeces from "@/components/atlas/PlafondDesEspeces";
import ChampChiffre from "@/components/atlas/ChampChiffre";
import { ZoneQuiGrandit } from "../devis-complet/ChampsDuDevis";
import { chiffreLisible } from "@/lib/chiffre-saisi";
import {
  basculerAcquitteeAction,
  cocherAcompteAction,
  majReglementRecuAction,
  poserReglementRecuAction,
  retirerReglementRecuAction,
  faireLaFactureDAcompteSurLaFactureAction,
  noterLAcompteEtFaireSaFactureAction,
  type ResultatReglements,
} from "./actions";

/**
 * ─── LES RÈGLEMENTS REÇUS, SUR LA FACTURE — sa planche du 14 septembre 2026 ─
 *
 * Quatre colonnes centrées : l'acompte et sa date, le moyen, le numéro du
 * chèque, le montant. *« Chaque montant perçu avant la fin du chantier est un
 * acompte »* : celui qui EST un acompte du devis porte son taux (« Acompte
 * 30 % », `nomAcompte`), un autre s'appelle « Acompte » tout court. On touche
 * le moyen pour le changer ; seul un chèque a sa case pour le numéro.
 *
 * Puis le net à payer — ce que le papier écrit, par les mêmes fonctions
 * (`src/lib/acomptes-facture.ts`) —, et sous lui « Facture acquittée » :
 * allumé, le solde est compté reçu à la date du jour ; il s'allume seul quand
 * les règlements couvrent tout.
 *
 * **Les acomptes du devis arrivent DÉCOCHÉS** (sa demande du 17 décembre
 * 2026, la feuille A de sa planche `appli/soignee/facture-acompte-a-cocher.html`) :
 * un rond vide, leur moment, et le net à payer entier. Le rond demande le
 * moyen sur une feuille ; touché, l'acompte est reçu. Un second appui le
 * décoche. « Règlement reçu » ne les propose plus : il posait l'acompte comme
 * reçu dès l'appui, et c'était sa capture.
 *
 * **Un chiffre touché est sélectionné en entier** : on tape, l'ancien part.
 */
// La carte fait 310 px sur un téléphone de 390 : cinq colonnes n'y tiennent
// qu'en débordant de 8 px sur chaque marge de la carte (`-mx-2`) et en
// mesurant chaque cellule au plus long qu'elle porte — « Acompte 30 % »,
// « Virement », sept chiffres de chèque, « 1 337,28 ». L'en-tête suit la
// même grille.
const COLONNES = "22px 92px 1.3fr 1fr 74px";

export default function ReglementsRecus({
  factureId,
  totalTtc,
  promesseDuDevis,
  initiaux,
  fige,
  carte = true,
  emise = false,
  offreSaFactureDAcompte = false,
  auChangement,
  avoirs,
}: {
  factureId: string;
  totalTtc: string;
  /**
   * Les avoirs de la facture (§413) : ils se lisent parmi les règlements, et
   * le « Net à payer » descend d'autant — sa planche `appli/avoir.html`. Une
   * facture en cours n'en a jamais : un avoir ne se fait que sur une facture
   * partie.
   */
  avoirs: readonly { id: string; numero: string; dateEmission: string; totalTtc: string }[];
  /** Les acomptes du devis et le total sur lequel ils se comptent. */
  promesseDuDevis: PromesseDuDevis;
  initiaux: ReglementEnregistre[];
  fige: boolean;
  /**
   * Le bloc porte-t-il sa propre carte ?
   *
   * Sur la page de la facture, oui : il y est une carte parmi d'autres. Sur la
   * feuille où il remplit, non — il vient **sous le Total TTC, dans la même
   * feuille**, comme sa planche le montre. Une seconde carte posée sur la
   * première se lirait comme un autre document.
   */
  carte?: boolean;
  /**
   * **La facture est partie** : « Facture acquittée » note alors le solde au
   * relevé de TVA (sa demande du 23 octobre 2026,
   * `appli/facture-acquittee.html`). Partie ou non, avec le moyen qu'il touche
   * (20 décembre 2026).
   *
   * L'interrupteur était fermé sur une facture arrêtée depuis le 22 septembre ;
   * l'assurance d'un client qui réclame la facture acquittée l'a rouvert, et
   * l'interrupteur s'offre désormais partout où la pièce se montre.
   */
  emise?: boolean;
  /**
   * « Facture d'acompte », sous les règlements : son « La A » du 28 décembre
   * 2026 (`appli/soignee/facture-d-acompte-pour-tous.html`). Sur la page de la
   * facture en brouillon, pour tout client : il tape ce qu'il reçoit, touche le
   * moyen, et l'acompte se note avec sa facture d'acompte. Partie, la facture
   * des travaux reprend déjà les acomptes : il n'y en a plus à faire.
   */
  offreSaFactureDAcompte?: boolean;
  /** Prévient l'écran quand les règlements changent : l'envoi en dépend. */
  auChangement?: (reglements: ReglementEnregistre[]) => void;
}) {
  const [reglements, setReglements] = useState(initiaux);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  const net = netAPayer(ttcApresAvoirs(totalTtc, avoirs), reglements);
  const acquittee = estAcquittee(totalTtc, reglements);
  // Un acompte se perçoit avant la facture : partie, ce qui arrive se note
  // depuis Terminés, et ses règlements ne se touchent plus ici.
  const aCocher = emise ? [] : acomptesACocher(promesseDuDevis, totalTtc, reglements);
  const aRecevoir = montantDuReglementRecu(totalTtc, reglements, aCocher);
  /** Ce dont la feuille demande le moyen, et la tuile touchée. */
  const [enChoix, setEnChoix] = useState<ANoter | null>(null);
  const [moyenTouche, setMoyenTouche] = useState<MoyenDePaiement | null>(null);
  /** Ce qu'il tape dans la feuille de la facture d'acompte : rien d'office, le papier né ne se reprend pas. */
  const [montantTape, setMontantTape] = useState("");
  /** L'interrupteur se montre allumé dès l'appui, pendant qu'il choisit le moyen. */
  const allume = acquittee || enChoix?.solde === true;
  /** Le mot du papier, mot pour mot : « Acquittée le 21/09/2026 ». */
  const tampon = tamponAcquittee(totalTtc, reglements);

  /** Rend vrai quand le serveur a fait le geste ; refusé, le refus est sous ses yeux. */
  async function appliquer(promesse: Promise<ResultatReglements>): Promise<boolean> {
    setEnCours(true);
    setErreur(null);
    const r = await promesse;
    setEnCours(false);
    if (!r.succes) {
      setErreur(r.erreur);
      return false;
    }
    setReglements(r.reglements);
    auChangement?.(r.reglements);
    return true;
  }

  /** La feuille s'ouvre sans le refus d'un geste d'avant, et se ferme avec le sien. */
  function choisir(aNoter: ANoter | null) {
    setErreur(null);
    setMontantTape("");
    setEnChoix(aNoter);
  }

  // Comme l'acompte et le solde : le moyen se touche. L'appui posait « Chèque »
  // d'office, que rien ne distinguait d'un moyen qu'il aurait dit (sa règle du
  // 22 décembre 2026, aucun règlement sans son mode de paiement).
  function ajouter() {
    choisir({
      nom: "Règlement reçu",
      montant: aRecevoir,
      solde: false,
      noter: (moyen) => poserReglementRecuAction(factureId, { date: jourIso(new Date()), montant: aRecevoir, moyen, numero: null }),
    });
  }

  // La tuile touchée se remplit le temps que le serveur réponde ; la feuille
  // se referme sur la réponse, ou garde le refus sous les yeux.
  async function noter(aNoter: ANoter, moyen: MoyenDePaiement) {
    setMoyenTouche(moyen);
    const fait = await appliquer(aNoter.noter(moyen, montantTape));
    setMoyenTouche(null);
    if (fait) setEnChoix(null);
  }

  // Seul ce qu'il a changé part : le serveur le pose sur la ligne telle qu'elle
  // est en base. Compléter ici avec la ligne reçue écrasait le champ changé juste
  // avant, pas encore revenu (22 novembre 2026).
  /**
   * Figé, ou facturé : un acompte qui a sa facture d'acompte (migration 0256)
   * ne change plus ni de jour, ni de moyen, ni de montant, et ne se retire pas
   * (`refusDeToucherUnAcompteFacture`) ; son nom se change encore, et le
   * numéro de son chèque tant que la facture n'est pas partie
   * (`rienDeSaPieceNeChange`).
   */
  const tenu = (g: ReglementEnregistre) => reglementTenu(g, fige);
  // La facture d'acompte s'ouvre depuis la facture des travaux aussi : le
  // planning ne montre plus les acomptes une fois la facture née.
  const { id: chantierId } = useParams<{ id: string }>();

  function corriger(g: ReglementEnregistre, correction: CorrectionReglement) {
    void appliquer(majReglementRecuAction(g.id, correction));
  }

  const entete = { ...styleEntete, color: colors.muted };

  return (
    <div
      // La carte des écrans soignés (sa planche de la facture, 2 novembre 2026).
      className={carte ? "rounded-[6px] p-[18px]" : ""}
      style={carte ? { backgroundColor: colors.card } : undefined}
      data-atlas="reglements-recus"
    >
      <p className={smallCaps} style={{ color: colors.muted, marginBottom: 10 }}>
        Règlements reçus
      </p>

      {reglements.length + aCocher.length > 0 && (
        <div className="-mx-2 grid items-center gap-x-1 text-center" style={{ gridTemplateColumns: COLONNES }}>
          <span />
          <span />
          <span style={entete}>Moyen</span>
          <span style={entete}>N°</span>
          <span style={entete}>Montant</span>
        </div>
      )}

      {reglements.map((g) => (
        <div
          key={g.id}
          data-atlas="reglement-recu"
          className="-mx-2 grid items-center gap-x-1 py-2 text-center text-[14px]"
          style={{ gridTemplateColumns: COLONNES, borderBottom: `1px solid ${colors.lineSoft}`, color: colors.ink }}
        >
          {g.acompteRang !== null && !emise ? (
            <RondDeLAcompte
              coche
              nom={nomAcompte(g, promesseDuDevis.acomptes)}
              // Le rond se décoche même sur la pièce arrêtée : seule sa
              // facture d'acompte le tient.
              eteint={enCours || reglementTenu(g, false)}
              onClick={() => void appliquer(retirerReglementRecuAction(g.id))}
            />
          ) : tenu(g) ? (
            <span />
          ) : (
            <button
              type="button"
              aria-label="Retirer ce règlement"
              data-atlas="retirer-reglement"
              disabled={enCours}
              onClick={() => void appliquer(retirerReglementRecuAction(g.id))}
              className="flex h-[22px] w-[22px] items-center justify-center rounded-full text-[14px] leading-none"
              style={{ border: `1px solid ${colors.inkSoft}`, color: colors.inkSoft }}
            >
              −
            </button>
          )}
          {/* **Le mot qu'il écrit peut être long** — « Arrhes à la signature »
              ne tient pas dans les 92 px de la colonne. Vu sur la capture du
              21 septembre 2026 : sans report à la ligne, il passait par-dessus
              la colonne du moyen. Le `nowrap` d'avant valait pour « Acompte
              30 % », qui tenait ; il n'était juste que tant que le nom était
              déduit. */}
          <span className="break-words leading-tight [text-wrap:balance]">
            {/* **CE QUE C'EST, ÉCRIT PAR LUI — 21 septembre 2026.** « Acompte
                30 % » reste proposé d'office (`nomAcompte`, la même règle que
                le papier), mais des arrhes ou un avoir ne sont pas des
                acomptes : *« faut que je puisse écrire ce que c'est »*. Vidé,
                le champ rend la proposition plutôt qu'un blanc. */}
            {fige ? (
              <span data-atlas="nom-acompte">{nomAcompte(g, promesseDuDevis.acomptes)}</span>
            ) : (
              <>
              <NomDuReglement
                // La proposition change aussi (« Solde » à l'acquittement) :
                // elle fait partie de la clé, sans quoi le champ la garderait.
                key={`${g.libelle ?? ""}|${nomAcompte(g, promesseDuDevis.acomptes)}`}
                propose={nomAcompte(g, promesseDuDevis.acomptes)}
                auFini={(ecrit, propose) => {
                  if (ecrit !== propose) corriger(g, { libelle: ecrit || null });
                }}
              />
              </>
            )}
            {/* Sa facture d'acompte, que le papier nomme après le sien
                (`nomSurLaFacture`) : son numéro ne s'écrit pas, il ouvre la
                pièce, d'où elle s'envoie. */}
            {g.factureDAcompte && g.factureDAcompteId && (
              <a
                href={`/chantiers/${chantierId}/facture/acompte/${g.factureDAcompteId}`}
                data-atlas="facture-d-acompte-du-reglement"
                className="block text-[12px] underline underline-offset-2"
                style={{ color: colors.ink }}
              >
                facture <span className="whitespace-nowrap">{g.factureDAcompte}</span>
              </a>
            )}
            {/* « La faire », comme au planning (sa B du 22 décembre 2026) :
                un acompte repris avant sa facture d'acompte la trouve ici,
                tant que la facture des travaux n'est pas partie. */}
            {g.factureDAcompteAFaire && (
              <span className="mt-1 block text-[12px]" style={{ color: colors.muted }}>
                Pas de facture d’acompte
                <button
                  type="button"
                  data-atlas="faire-la-facture-d-acompte-sur-la-facture"
                  disabled={enCours}
                  onClick={() => void appliquer(faireLaFactureDAcompteSurLaFactureAction(factureId, g.id))}
                  className="mx-auto mt-1 block min-h-[34px] rounded-full px-3.5 text-[13.5px] font-medium"
                  style={{ color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.ink}` }}
                >
                  La faire
                </button>
              </span>
            )}
            {tenu(g) ? (
              <small className="block text-[12px]" style={{ color: colors.muted }}>{jourNumerique(g.date)}</small>
            ) : (
              <input
                type="date"
                value={g.date}
                aria-label="Date du règlement"
                data-atlas="date-reglement"
                onChange={(e) => e.target.value && corriger(g, { date: e.target.value })}
                className="mt-0.5 block w-full border-0 bg-transparent p-0 text-center text-[12px] outline-none"
                style={{ color: colors.muted }}
              />
            )}
          </span>
          {tenu(g) ? (
            <span>{LIBELLES_MOYEN[g.moyen ?? "autre"]}</span>
          ) : (
            <select
              value={estUnMoyenPropose(g.moyen) ? g.moyen : ""}
              aria-label="Moyen de paiement"
              data-atlas="moyen-reglement"
              onChange={(e) => {
                const moyen = e.target.value as MoyenDePaiement;
                corriger(g, { moyen });
              }}
              // La flèche native du navigateur mange « Virement » sur un téléphone
              // (390 px) : la planche dessine la sienne, 4 px, comme ici.
              className="w-full appearance-none border-0 bg-transparent p-0 pr-[12px] text-center text-[13px] outline-none"
              style={{
                color: colors.ink,
                fontFamily: font.body,
                textAlignLast: "center",
                backgroundImage: `linear-gradient(45deg, transparent 50%, ${colors.muted} 50%), linear-gradient(135deg, ${colors.muted} 50%, transparent 50%)`,
                backgroundPosition: "right 4px top 55%, right 0 top 55%",
                backgroundSize: "4px 4px, 4px 4px",
                backgroundRepeat: "no-repeat",
              }}
            >
              {/* Noté d'avant sans son moyen : sans cette ligne, le navigateur montrait « Chèque ». */}
              {!estUnMoyenPropose(g.moyen) && (
                <option value="" disabled>
                  À dire
                </option>
              )}
              {MOYENS_PROPOSES.map((m) => (
                <option key={m} value={m}>
                  {moyenEnTete(m)}
                </option>
              ))}
            </select>
          )}
          {g.moyen === "cheque" ? (
            fige ? (
              <span>{g.numero ?? ""}</span>
            ) : (
              <input
                defaultValue={g.numero ?? ""}
                placeholder="n°"
                inputMode="numeric"
                aria-label="Numéro du chèque"
                data-atlas="numero-cheque"
                onBlur={(e) => {
                  if ((e.currentTarget.value.trim() || null) !== (g.numero ?? null)) corriger(g, { numero: e.currentTarget.value });
                }}
                className="w-full border-0 bg-transparent p-0 text-center text-[13px] outline-none focus:bg-[var(--voile-champ)]"
                style={{ color: colors.ink }}
              />
            )
          ) : (
            <span />
          )}
          <span className="whitespace-nowrap text-right">
            {tenu(g) ? (
              enEuros(g.montant)
            ) : (
              <>
                <ChampChiffre
                  valeur={g.montant}
                  aria-label="Montant reçu"
                  data-atlas="montant-reglement"
                  onFocus={(e) => e.currentTarget.select()}
                  onFini={(tape) => {
                    const v = tape.trim();
                    if (v !== "" && v !== chiffreLisible(g.montant)) corriger(g, { montant: v });
                  }}
                  largeurMinimum="58px"
                  className="border-0 bg-transparent p-0 text-right text-[15px] outline-none focus:bg-[var(--voile-champ)]"
                  style={{ color: colors.ink }}
                />{" "}
                €
              </>
            )}
          </span>
        </div>
      ))}

      {aCocher.map((a) => (
        <div
          key={a.rang}
          data-atlas="acompte-a-cocher"
          className="-mx-2 grid items-center gap-x-1 py-2 text-center text-[14px]"
          style={{ gridTemplateColumns: COLONNES, borderBottom: `1px solid ${colors.lineSoft}`, color: colors.ink }}
        >
          <RondDeLAcompte
            coche={false}
            nom={a.nom}
            eteint={enCours}
            onClick={() =>
              choisir({ nom: a.nom, montant: a.montant, solde: false, noter: (m) => cocherAcompteAction(factureId, a.rang, m) })
            }
          />
          <span className="break-words leading-tight [text-wrap:balance]">
            <span data-atlas="nom-acompte">{a.nom}</span>
            <small className="block text-[12px]" style={{ color: colors.muted }}>
              {a.moment}
            </small>
          </span>
          <span />
          <span />
          <span className="whitespace-nowrap text-right">{enEuros(a.montant)}</span>
        </div>
      ))}

      {/* ─── LA FEUILLE DU MOYEN, LA A — son choix du 19 décembre 2026 ────────
          *« Fait qlqc de plus jolie pour choisir le mode de règlement »*, puis
          *« Très bien code ça »* devant la planche. Quatre tuiles avec leur
          dessin, dans la coquille de toutes les feuilles (`BottomSheet`).
          **Le solde y passe aussi** : celui d'une facture partie, sa réponse
          du 19 décembre 2026, *« oui même tuile »* (les pastilles de « Facture
          acquittée » étaient le seul autre choix du moyen de l'écran) ; celui
          d'un brouillon, *« met les 4 tuiles ici aussi »*, le 20 décembre. */}
      <BottomSheet open={enChoix !== null} onBackdropClick={() => choisir(null)}>
        {enChoix && (
          <div data-atlas="feuille-du-moyen">
            <p className="text-[26px] leading-[1.15]" style={{ fontFamily: font.display, color: colors.ink }}>
              {enChoix.nom}
            </p>
            {enChoix.tape ? (
              // Le montant se tape ici, sur le total de la facture (sa planche).
              <label className="mb-5 mt-2 flex items-center gap-2.5 text-[14.5px]" style={{ color: colors.inkSoft }}>
                <ChampChiffre
                  valeur={montantTape}
                  onChange={setMontantTape}
                  autoFocus
                  aria-label="Montant reçu"
                  data-atlas="montant-de-la-facture-d-acompte"
                  largeurMinimum="132px"
                  className="flex-none rounded-[12px] border-0 px-3.5 py-2.5 text-right text-[22px] tabular-nums outline-none"
                  style={{ fontFamily: font.display, color: colors.ink, backgroundColor: colors.card, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }}
                />
                <span className="leading-[1.3]">
                  € reçus aujourd’hui
                  <small className="block text-[12.5px]" style={{ color: colors.muted }}>
                    sur {enEuros(totalTtc)}
                  </small>
                </span>
              </label>
            ) : (
              <p className="mb-5 mt-1.5 text-[14.5px] tabular-nums" style={{ color: colors.inkSoft }}>
                {enEuros(enChoix.montant)}, reçu aujourd’hui
              </p>
            )}
            <TuilesDuMoyen touche={moyenTouche} eteintes={enCours} onChoisir={(m) => void noter(enChoix, m)} />
            {erreur && (
              <p role="alert" className="mt-3 text-[13px]" style={{ color: colors.alert }}>
                {erreur}
              </p>
            )}
            <button
              type="button"
              onClick={() => choisir(null)}
              className="mt-3 block min-h-[48px] w-full text-[15px] font-medium"
              style={{ color: colors.inkSoft }}
            >
              Annuler
            </button>
          </div>
        )}
      </BottomSheet>

      {avoirs.map((a) => (
        <a
          key={a.id}
          href={adresseDeLaVisionneuse(`/api/avoirs/${a.id}/pdf`, { surtitre: "Avoir", titre: a.numero })}
          data-atlas="avoir-de-la-facture"
          className="flex items-baseline justify-between gap-3 py-2.5 text-[14px] no-underline"
          style={{ borderBottom: `1px solid ${colors.lineSoft}`, color: colors.ink }}
        >
          <span>
            Avoir {a.numero}
            <small className="block text-[12px]" style={{ color: colors.muted }}>
              {jourLisible(a.dateEmission)}
            </small>
          </span>
          {/* **« moins », écrit en toutes lettres** — sa planche du 2 novembre
              2026 relevait « - 100,00 € » : un trait d'union collé à un montant
              se lit mal, et passe pour un tiret de liste. */}
          <span className="whitespace-nowrap">moins {enEuros(a.totalTtc)}</span>
        </a>
      ))}

      {/* **En pastille depuis le 4 novembre 2026**, son « oui » devant la
          facture sans devis : le petit lien doré était le seul geste de
          l'écran à ne pas avoir pris la forme des autres ajouts (« Main
          d'œuvre », « Ajouter une TVA », « Remise »). Le geste n'a pas
          changé ; l'euro est celui de « Ajouter un acompte » du devis. */}
      {!fige && (
        <div className="mt-3">
          <PastilleAjout
            or
            icone="euro"
            libelle="Règlement reçu"
            repere="poser-reglement"
            eteinte={enCours || Number(aRecevoir) <= 0}
            onClick={ajouter}
          />
        </div>
      )}

      {/* Les acomptes se notent et se corrigent ligne par ligne : ce sont les
          espèces déjà notées sur la facture qui dépassent, ou non. */}
      {especesAuDelaDuPlafond("especes", 0, reglements) && <PlafondDesEspeces marge="mt-3" />}

      {/* Feuille ouverte, le refus est dans la feuille : une fois suffit. */}
      {erreur && enChoix === null && (
        <p role="alert" data-atlas="refus-reglement" className="mt-2 text-[13px]" style={{ color: colors.alert }}>
          {erreur}
        </p>
      )}

      {/* « Facture d'acompte », juste au-dessus du net qu'elle fait descendre. */}
      {offreSaFactureDAcompte && (
        <div className="mt-3">
          <PastilleAjout
            or
            icone="euro"
            libelle="Facture d’acompte"
            repere="faire-une-facture-d-acompte"
            eteinte={enCours || Number(net) <= 0}
            onClick={() => choisir({ nom: "Facture d’acompte", tape: true, solde: false, noter: (moyen, montant) => noterLAcompteEtFaireSaFactureAction(factureId, { montant, moyen }) })}
          />
        </div>
      )}

      <div className="mt-3 flex items-center justify-between pt-3" style={{ borderTop: `2px solid ${colors.ink}` }}>
        <span className="text-[17px] font-semibold" style={{ color: colors.ink }}>
          Net à payer
        </span>
        <span className="text-[26px]" style={{ fontFamily: font.display, color: colors.ink }} data-atlas="net-a-payer">
          {enEuros(net)}
        </span>
      </div>

      {/* ─── L'INTERRUPTEUR, SOUS LE NET À PAYER — 22 septembre 2026 ─────────
          *« Il doit y avoir sous net à payer un bouton on off facture
          acquitté. »* Il vivait au-dessus, sous la liste des règlements. Le
          net est le chiffre qu'il regarde ; l'acquittement est ce qui le met
          à zéro, et sa place est juste en dessous, là où la réponse se lit
          dans le même mouvement. */}
      {/* **Dans un cadre doré** — sa demande du 3 octobre 2026 : *« une
          bordure dorée autour de facture acquittée comme pour sous-traitance »*.
          Les deux interrupteurs qui changent ce que la pièce dit se repèrent
          pareil. */}
      <div
        className="-mx-2 mt-4 flex items-center justify-between gap-3 px-3 py-3.5 text-[15px]"
        style={{ boxShadow: `0 0 0 2px ${colors.or}`, borderRadius: 14, color: colors.ink }}
      >
        <span>
          Facture acquittée
          {!emise && (
            <small className="block text-[12.5px]" style={{ color: colors.muted }}>
              Tout est réglé avant l’envoi
            </small>
          )}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={allume}
          aria-label="Facture acquittée"
          data-atlas="facture-acquittee"
          disabled={enCours}
          // **Le moyen se touche, il ne se suppose pas**, partie ou non (sa
          // réponse du 20 décembre 2026, « met les 4 tuiles ici aussi ») : le
          // relevé de TVA et le PDF lisent ce règlement, un « virement » posé
          // d'office sur un chèque serait une donnée inventée (`CLAUDE.md` §4).
          onClick={() => {
            if (!acquittee) {
              choisir({
                nom: nomAcompte({ solde: true, libelle: null, acompteRang: null }, promesseDuDevis.acomptes),
                montant: net,
                solde: true,
                noter: (m) => basculerAcquitteeAction(factureId, true, m),
              });
            } else void appliquer(basculerAcquitteeAction(factureId, false));
          }}
          className="relative h-7 w-[46px] flex-none rounded-full"
          style={{ backgroundColor: allume ? colors.rust : colors.line }}
        >
          <span
            className="absolute top-[3px] h-[22px] w-[22px] rounded-full transition-[left]"
            style={{ left: allume ? 21 : 3, backgroundColor: colors.card }}
          />
        </button>
      </div>
      {/* ─── « ACQUITTÉE LE 21/09/2026 », EN OR ET DANS UN CADRE ─────────────
          **Sa correction du 21 septembre 2026, planche en main :** *« mets
          facture acquittée en doré, comme sur la facture »*, puis, devant le
          papier : *« il faut que les deux pages soient identiques »*.

          Deux choses s'alignent ici. L'OR : l'écran l'écrivait à l'encre
          pendant que le PDF en fait un tampon d'or, si bien que le même fait
          se lisait de deux façons. Et le MOT : le papier porte la date depuis
          toujours — c'est ce qu'on vient chercher trois mois plus tard —, et
          c'est `tamponAcquittee` qui l'écrit, pour le PDF comme pour ici. Une
          seconde rédaction aurait divergé au premier ajustement. */}
      {tampon && (
        <div className="mt-3 rounded-[4px] px-4 py-3" style={{ border: `1px solid ${colors.or}` }}>
          <p className={`${smallCaps} text-center`} style={{ color: colors.or }} data-atlas="acquittee">
            {tampon}
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * **LE MOT PASSE À LA LIGNE, IL NE SE ROGNE PAS — 9 décembre 2026.** Sa
 * capture : *« l'acompte de 30 %, le pourcentage il est coupé »*. La case
 * d'une seule ligne faisait les 92 px de la colonne, et « Acompte 30 % » en
 * demande davantage ; la colonne ne peut pas s'élargir sans prendre la place du
 * moyen. Le mot va donc à la ligne, comme sur la facture qui le lit, et
 * l'équilibre des lignes garde le chiffre avec son « % » (« Acompte » puis
 * « 30 % », jamais « Acompte 30 » puis « % »).
 *
 * Une zone de texte accepte un retour à la ligne : il ne veut rien dire dans
 * un nom, il redevient une espace.
 */
function NomDuReglement({ propose, auFini }: { propose: string; auFini: (ecrit: string, propose: string) => void }) {
  const [valeur, setValeur] = useState(propose);
  return (
    <ZoneQuiGrandit
      valeur={valeur}
      onChange={setValeur}
      onFini={(tape) => auFini(tape.replace(/\s+/g, " ").trim(), propose)}
      onTouche={(e) => e.currentTarget.select()}
      placeholder=""
      aria="Ce que ce règlement est"
      repere="nom-acompte"
      fige={false}
      className="block w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-center text-[14px] leading-tight outline-none [text-wrap:balance] focus:bg-[var(--voile-champ)]"
      style={{ color: colors.ink }}
    />
  );
}

const styleEntete = { fontSize: 9.5, letterSpacing: "0.2em", textTransform: "uppercase" as const, fontWeight: 500 };

/**
 * Ce que la feuille du moyen note : un acompte du devis, un règlement reçu, ou
 * le solde de la facture. Son nom et son montant s'y lisent ; `solde` tient
 * l'interrupteur allumé le temps du choix.
 */
type ANoter = {
  nom: string;
  solde: boolean;
  noter: (moyen: MoyenDePaiement, montantTape: string) => Promise<ResultatReglements>;
} & (
  | { tape?: false; montant: string }
  /** Le montant se tape dans la feuille (la facture d'acompte) : `noter` reçoit ce qu'il a tapé. */
  | { tape: true }
);

/**
 * LE ROND D'UN ACOMPTE DU DEVIS : vide, il n'est pas reçu ; plein, il l'est.
 * Le rond fait 22 px, la colonne aussi ; la zone touchable déborde de 11 px
 * tout autour, pour un doigt (44 px).
 */
function RondDeLAcompte({ coche, nom, eteint, onClick }: { coche: boolean; nom: string; eteint: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={coche}
      aria-label={`${nom} reçu`}
      data-atlas="rond-acompte"
      disabled={eteint}
      onClick={onClick}
      className="relative flex h-[22px] w-[22px] items-center justify-center rounded-full transition-colors duration-150 before:absolute before:-inset-[11px] before:content-['']"
      style={coche ? { backgroundColor: colors.plein, color: surPlein } : { boxShadow: `inset 0 0 0 1.5px ${colors.ink}` }}
    >
      {coche && <IconeTrait nom="coche" taille={14} epaisseur={2.6} />}
    </button>
  );
}
