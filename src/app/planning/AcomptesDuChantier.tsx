"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import BottomSheet from "@/components/atlas/BottomSheet";
import ChampChiffre from "@/components/atlas/ChampChiffre";
import { useCaseQuiRefuse } from "@/components/atlas/useCaseQuiRefuse";
import IconeTrait, { ICONE_DU_MOYEN } from "@/components/atlas/IconeTrait";
import TuilesDuMoyen from "@/components/atlas/TuilesDuMoyen";
import PlafondDesEspeces from "@/components/atlas/PlafondDesEspeces";
import { colors, font } from "@/lib/design-tokens";
import { enEuros } from "@/lib/euros";
import { lireUnMontantTape } from "@/lib/import-tarifs";
import { jourIso, jourLisible, jourNumerique } from "@/lib/jour";
import {
  LIBELLES_MOYEN,
  especesAuDelaDuPlafond,
  estUnMoyenPropose,
  totalRecu,
  type MoyenDePaiement,
} from "@/lib/acomptes-facture";
import type {
  AcompteNote,
  AcomptesDuChantier as Acomptes,
} from "@/server/repositories/paiements-facture";
import {
  corrigerAcompteDuChantierAction,
  faireLaFactureDAcompteAction,
  lireAcomptesDuChantierAction,
  noterAcompteDuChantierAction,
  retirerAcompteDuChantierAction,
  type ResultatAcomptes,
} from "./acomptes-actions";

/**
 * ─── « LES ACOMPTES », DANS LA FEUILLE DU CHANTIER — sa demande du 19 décembre 2026 ──
 *
 * *« Si c'est un chantier qui dure sur 6 mois, il faut pouvoir noter tous les
 * acomptes. Il y en aura peut-être 5 ou 6. Il faut les noter au fur et à
 * mesure. »* Sa planche (`appli/soignee/acomptes-au-fil-du-chantier.html`),
 * puis devant les captures du chemin : *« Très bien code ça »*.
 *
 * **Une ligne, pas un bouton plein** : la feuille d'un chantier commencé porte
 * déjà « Créer la facture » en aplat, et la règle n'en veut qu'un
 * (`PortesDuChantier`). Un appui la déplie : chaque acompte noté, son jour,
 * son moyen et son montant, puis « Noter un acompte », qui ouvre la feuille
 * des quatre tuiles (`TuilesDuMoyen`, la même que sur la facture).
 *
 * **Tant que la facture n'existe pas.** Née, elle reprend ces acomptes cochés
 * (`porterLesAcomptesNotes`), et c'est sur elle qu'ils se tiennent : la ligne
 * s'efface d'ici plutôt que d'offrir un second endroit où les corriger.
 *
 * **Aussi sur la facture à créer**, où mène un chantier rangé dans Terminés :
 * sa réponse « 2. Oui » du 20 décembre 2026 à la planche
 * `appli/soignee/acomptes-termines-et-quatrieme.html`. Là, au-dessus de
 * « Créer la facture », la pièce s'ouvre dépliée : on y vient pour elle.
 */
export default function AcomptesDuChantier({
  chantierId,
  deplieDAbord = false,
}: {
  chantierId: string;
  deplieDAbord?: boolean;
}) {
  const [acomptes, setAcomptes] = useState<Acomptes | null>(null);
  const [deplie, setDeplie] = useState(deplieDAbord);
  const [feuille, setFeuille] = useState<EnFeuille | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let vivant = true;
    void lireAcomptesDuChantierAction(chantierId).then((a) => {
      if (vivant) setAcomptes(a);
    });
    return () => {
      vivant = false;
    };
  }, [chantierId]);

  // « -50 » quitté ne reste pas dans la case : elle reprend ce qu'elle
  // portait, et la phrase dit pourquoi, comme le règlement de la facture.
  const caseMontant = useCaseQuiRefuse({
    valeur: feuille?.montant ?? "",
    poser: (montant) => setFeuille((f) => (f ? { ...f, montant } : f)),
    lire: lireUnMontantTape,
    dire: setErreur,
  });

  if (!acomptes?.ouverts) return null;
  const { notes } = acomptes;

  function ouvrir(enFeuille: EnFeuille) {
    setErreur(null);
    setFeuille(enFeuille);
  }

  async function appliquer(promesse: Promise<ResultatAcomptes>) {
    setEnCours(true);
    setErreur(null);
    try {
      const r = await promesse;
      if (!r.succes) {
        setErreur(r.erreur);
        return;
      }
      setAcomptes(r.acomptes);
      setFeuille(null);
    } finally {
      setEnCours(false);
    }
  }

  function enregistrer(f: EnFeuille, moyen: MoyenDePaiement) {
    const saisie = { date: f.date, montant: f.montant, moyen };
    void appliquer(
      f.id === null
        ? noterAcompteDuChantierAction(chantierId, saisie)
        : corrigerAcompteDuChantierAction(f.id, saisie),
    );
  }

  return (
    <>
      <button
        type="button"
        data-atlas="porte-acomptes"
        aria-expanded={deplie}
        onClick={() => setDeplie((d) => !d)}
        className="flex w-full items-center justify-between gap-3 px-1 py-4 text-left text-[15px]"
        style={{ color: colors.ink, borderTop: `1px solid ${colors.lineSoft}` }}
      >
        <span>Les acomptes</span>
        {notes.length > 0 && (
          <span
            data-atlas="total-des-acomptes"
            className="text-[13px] tabular-nums"
            style={{ color: colors.muted }}
          >
            {enEuros(totalRecu(notes))}
          </span>
        )}
      </button>

      {deplie && (
        <div data-atlas="acomptes-du-chantier" className="pb-2">
          {notes.map((n, i) => (
            <div key={n.id}>
            <button
              type="button"
              data-atlas="acompte-note"
              // Facturé, il ne se corrige ni ne se retire plus
              // (`refusDeToucherUnAcompteFacture`) : la feuille ne s'ouvre pas.
              disabled={n.factureDAcompte !== null}
              onClick={() =>
                ouvrir({
                  id: n.id,
                  numero: i + 1,
                  montant: n.montant,
                  date: n.date,
                  moyen: n.moyen,
                })
              }
              className="grid w-full grid-cols-[auto_1fr_auto] items-center gap-3 px-1 py-3 text-left text-[14.5px] tabular-nums"
              style={{
                color: colors.ink,
                borderTop: `1px solid ${colors.lineSoft}`,
              }}
            >
              <span>{jourNumerique(n.date)}</span>
              <MoyenDeLaNote moyen={n.moyen} />
              <span className="whitespace-nowrap">{enEuros(n.montant)}</span>
            </button>
            {/* SA FACTURE D'ACOMPTE, pour un client professionnel ou public
                (sa B du 22 décembre 2026) : faite, son numéro ouvre son
                papier, d'où elle part comme une facture ; à faire, un bouton. */}
            {acomptes.facturesDAcompte && (
              <div
                data-atlas="facture-d-acompte"
                className="-mt-1.5 flex items-center justify-between gap-3 px-1 pb-3 text-[13px]"
                style={{ color: colors.muted }}
              >
                {n.factureDAcompte ? (
                  <a
                    href={`/chantiers/${chantierId}/facture/acompte/${n.factureDAcompte.id}`}
                    data-atlas="ouvrir-la-facture-d-acompte"
                    className="underline underline-offset-2"
                    style={{ color: colors.ink }}
                  >
                    Facture d’acompte {n.factureDAcompte.numero}
                  </a>
                ) : (
                  <>
                    <span>Pas de facture d’acompte</span>
                    {/* Sans devis parti, sa TVA n'est pas connue : rien à faire (`offreLaFactureDAcompte`). */}
                    {n.aFaire && (
                    <button
                      type="button"
                      data-atlas="faire-la-facture-d-acompte"
                      disabled={enCours}
                      onClick={() => void appliquer(faireLaFactureDAcompteAction(chantierId, n.id))}
                      className="min-h-[34px] rounded-full px-3.5 text-[13.5px] font-medium"
                      style={{ color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.ink}` }}
                    >
                      La faire
                    </button>
                    )}
                  </>
                )}
              </div>
            )}
            </div>
          ))}
          {/* Un refus de « La faire » se dit ici, la feuille fermée. */}
          {erreur && !feuille && (
            <p role="alert" data-atlas="refus-facture-d-acompte" className="px-1 pb-2 text-[13px]" style={{ color: colors.alert }}>
              {erreur}
            </p>
          )}
          <button
            type="button"
            data-atlas="noter-un-acompte"
            onClick={() =>
              ouvrir({
                id: null,
                numero: notes.length + 1,
                montant: acomptes.prochain ?? "",
                date: jourIso(new Date()),
                moyen: null,
              })
            }
            className="mt-2 block min-h-[48px] w-full rounded-full text-[15px] font-medium"
            style={{
              color: colors.ink,
              boxShadow: `inset 0 0 0 1.5px ${colors.ink}`,
            }}
          >
            Noter un acompte
          </button>
          {/* La règle de la facture, au même endroit sous ses règlements :
              ces acomptes iront sur elle, et la loi compte les espèces d'une
              même facture. L'écran prévient, il n'empêche rien. */}
          {especesAuDelaDuPlafond("especes", 0, notes) && <PlafondDesEspeces marge="mt-3" />}
        </div>
      )}

      {/* La feuille du moyen monte par-dessus celle du chantier, posée sur le
          corps de la page : sur ordinateur, la feuille du chantier est
          décalée (`.atlas-feuille`, `translate`), et une feuille fixe rendue
          dedans s'y accrocherait au lieu de l'écran. Même geste que
          l'absence d'un jour (`PasLaCeJour`). */}
      {feuille &&
        createPortal(
          <BottomSheet open onBackdropClick={() => setFeuille(null)}>
            <div data-atlas="feuille-du-moyen">
              <p
                className="text-[26px] leading-[1.15]"
                style={{ fontFamily: font.display, color: colors.ink }}
              >
                Acompte {feuille.numero}
              </p>
              <label
                data-atlas="acompte-montant"
                className="mt-4 flex items-baseline gap-2 pb-1.5"
                style={{ borderBottom: `1.5px solid ${colors.line}` }}
              >
                <ChampChiffre
                  {...caseMontant.champChiffreProps}
                  aria-label="Montant reçu"
                  placeholder="0,00"
                  largeurMinimum={null}
                  className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[32px] tabular-nums outline-none"
                  style={{ fontFamily: font.display, color: colors.ink }}
                />
                <span
                  className="text-[22px]"
                  style={{ fontFamily: font.display, color: colors.ink }}
                >
                  €
                </span>
              </label>
              {/* Le calendrier natif posé dessus, transparent : lui seul ouvre
                  la roue du téléphone (« Payé le », Ma TVA). */}
              <label
                data-atlas="acompte-jour"
                className="relative mb-5 mt-2.5 inline-block text-[14.5px] underline underline-offset-4"
                style={{ color: colors.inkSoft }}
              >
                {feuille.date === jourIso(new Date())
                  ? "reçu aujourd’hui"
                  : `reçu le ${jourLisible(feuille.date)}`}
                <input
                  type="date"
                  value={feuille.date}
                  onChange={(e) =>
                    e.target.value &&
                    setFeuille({ ...feuille, date: e.target.value })
                  }
                  aria-label="Jour où il a été reçu"
                  className="absolute inset-0 h-full w-full opacity-0"
                  style={{ fontSize: "16px" }}
                />
              </label>
              <TuilesDuMoyen
                touche={feuille.moyen}
                eteintes={enCours || caseMontant.vientDeRefuser}
                onChoisir={(m) => enregistrer(feuille, m)}
              />
              {erreur && (
                <p
                  role="alert"
                  className="mt-3 text-[13px]"
                  style={{ color: colors.alert }}
                >
                  {erreur}
                </p>
              )}
              {feuille.id !== null && (
                <button
                  type="button"
                  data-atlas="retirer-l-acompte"
                  disabled={enCours}
                  onClick={() =>
                    feuille.id !== null &&
                    void appliquer(retirerAcompteDuChantierAction(feuille.id))
                  }
                  className="mt-3 block min-h-[48px] w-full text-[15px] font-medium"
                  style={{ color: colors.alert }}
                >
                  Retirer cet acompte
                </button>
              )}
              <button
                type="button"
                onClick={() => setFeuille(null)}
                className="mt-1 block min-h-[48px] w-full text-[15px] font-medium"
                style={{ color: colors.inkSoft }}
              >
                Annuler
              </button>
            </div>
          </BottomSheet>,
          document.body,
        )}
    </>
  );
}

/** Ce que la feuille montre : un acompte à noter (`id` nul), ou celui qu'il a touché. */
type EnFeuille = {
  id: string | null;
  numero: number;
  montant: string;
  date: string;
  moyen: MoyenDePaiement | null;
};

function MoyenDeLaNote({ moyen }: { moyen: AcompteNote["moyen"] }) {
  return (
    <span
      className="flex items-center gap-1.5"
      style={{ color: colors.inkSoft }}
    >
      {estUnMoyenPropose(moyen) && (
        <span style={{ color: colors.or }}>
          <IconeTrait nom={ICONE_DU_MOYEN[moyen]} taille={17} />
        </span>
      )}
      {moyen ? LIBELLES_MOYEN[moyen] : ""}
    </span>
  );
}
