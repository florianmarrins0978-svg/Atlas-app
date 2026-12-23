"use client";

import { useState, useTransition } from "react";
import { colors, font, surPlein } from "@/lib/design-tokens";
import { COULEUR_CATEGORIE, NOM_CATEGORIE } from "@/lib/couleurs-comptable";
import { ecartDeMontant, ecartEnMots, justesDAbord, libelleMotif, motifsDuSens, type Motif } from "@/lib/pour-mon-comptable";
import { enEuros } from "@/lib/euros";
import { motDesPieces } from "@/lib/achat-tva";
import { lireUnMontantTape } from "@/lib/import-tarifs";
import { jourIso } from "@/lib/jour";
import type { PhotoDuTicket } from "@/components/atlas/nettoyer-photo";
import { usePriseDuTicket } from "@/components/atlas/PriseDuTicket";
import { useCaseQuiRefuse } from "@/components/atlas/useCaseQuiRefuse";
import FeuilleAchat, { type DepartDeLaFeuille } from "../tva/FeuilleAchat";
import EnDouble from "../tva/EnDouble";
import PayeParDuTicket from "../tva/PayeParDuTicket";
import PayerLaFacture from "../tva/PayerLaFacture";
import { achatACorrigerAction, joindrePhotoAchatAction, rangerPhotoSeuleAction, rangerTicketAction } from "../tva/actions";
import type { AchatACorriger } from "@/server/repositories/achats-tva";
import {
  abandonnerFactureHorsAtlasAction,
  confirmerEntreeAction,
  deposerFactureHorsAtlasAction,
  joindreFactureAction,
  joindreFactureHorsAtlasAction,
  motifAction,
  relierTicketAction,
  ticketPerduAction,
  type PieceDeposee,
} from "./actions";
import type { ARegarder, Facture } from "./a-regarder";
import Icone from "@/components/atlas/IconeTrait";
import TuilesDuMoyen from "@/components/atlas/TuilesDuMoyen";
import type { MoyenPropose } from "@/lib/acomptes-facture";

/**
 * UNE LIGNE QUI ATTEND SA RÉPONSE — la carte de la planche choisie le
 * 25 octobre 2026 (`appli/soignee/termines-comptable.html`).
 *
 * En grand, le nom et le montant ; ce qui manque, en rouge, avec son signe ;
 * un geste cerné, et l'autre réponse dessous. Ses gestes : choisir parmi deux
 * tickets ; photographier le ticket (la feuille de Ma TVA, qui le lit) ;
 * « Ticket perdu », annoncé AVANT d'être validé ; pour un virement envoyé,
 * joindre une facture de fournisseur ou dire ce que c'est ; pour un virement
 * REÇU, choisir la facture d'Atlas, joindre une facture faite hors d'Atlas, ou
 * dire ce que c'est. Avant cela, il renvoyait vers l'accueil, où rien
 * n'apparaissait quand aucune facture ne faisait le montant. Un ticket entré
 * seul qui attend (`attente`) porte les gestes de Ma TVA : « En double ? » et
 * « Payé par ».
 *
 * **Une pièce qui ne tombe pas juste montre l'écart avant d'être jointe** (sa
 * remarque du même jour). Le serveur refuse sans son accord et rend les deux
 * montants ; joindre quand même reste possible (un acompte, deux factures pour
 * un virement), et l'écart reste écrit sur le relevé et chez le comptable.
 */

type Ecart = {
  ligne: number;
  piece: number;
  /** Comment la pièce se nomme dans l'encart : « La facture F-2026-012 ». */
  nom: string;
  /** D'où elle vient : ce qui décide des deux réponses proposées. */
  source: "ticket" | "facture" | "recu" | "hors-atlas";
  /** La facture faite hors d'Atlas déjà rangée : reprise, elle quitte le stockage. */
  deposee?: PieceDeposee;
  joindre: () => void;
};

type Etape =
  | { e: "ouvert" }
  /** Le seul ticket proposé n'est pas le bon : les gestes d'une ligne que rien n'explique. */
  | { e: "autre" }
  | { e: "perdu" }
  | { e: "facture" }
  | { e: "motif" }
  | { e: "lecture" }
  | { e: "ecart"; ecart: Ecart }
  /** La ligne ne dit pas comment le client a payé : il le touche, comme sur l'accueil. */
  | { e: "moyen"; confirmer: (touche: MoyenPropose) => void }
  /** Le total d'une facture faite hors d'Atlas ne s'est pas lu : il le tape. */
  | { e: "total"; piece: PieceDeposee };

type Resultat = { ok: true; fait?: string } | { ok: false; raison: string; ecart?: { ligne: number; piece: number }; moyenAToucher?: true };

export default function CarteARegarder({
  a,
  factures,
  onFait,
  sousLaLigne = false,
}: {
  a: ARegarder;
  factures: Facture[];
  onFait?: (texte: string) => void;
  /** Posée sous sa ligne du relevé, qui porte déjà le nom, le montant et ce qui manque : la carte ne redit que les gestes. */
  sousLaLigne?: boolean;
}) {
  const [enCours, demarrer] = useTransition();
  const [etape, setEtape] = useState<Etape>({ e: "ouvert" });
  const [refus, setRefus] = useState<string | null>(null);
  const [totalTape, setTotalTape] = useState("");
  // « -50 » se refuse à la sortie de la case, par la règle que l'action
  // rejoue (`joindreFactureHorsAtlasAction`), et la case revient à ce
  // qu'elle portait.
  const caseTotal = useCaseQuiRefuse({
    valeur: totalTape,
    poser: setTotalTape,
    lire: (v) => lireUnMontantTape(v, "un total"),
    dire: setRefus,
  });
  // Le ticket rejeté peut être la facture d'un fournisseur (0248) : la prise
  // la nomme comme la carte.
  const priseDuTicket = usePriseDuTicket(envoyerLaPhoto, a.facture ? "facture" : "ticket");
  // La facture faite hors de Cause se prend par la même prise : sûr de lui, le
  // téléphone la montre aussi avant qu'elle parte (sa réponse du 21 décembre
  // 2026), et le menu du téléphone s'ouvre directement, comme avant.
  const priseDeLaFacture = usePriseDuTicket(deposer, "facture");
  // **La photo se prend ICI, pour CETTE ligne** (lot 5, 24 octobre 2026) :
  // la même feuille que Ma TVA, et le ticket rejoint sa ligne à l'enregistrement.
  const [feuille, setFeuille] = useState<(DepartDeLaFeuille & { aujourdHui: string }) | null>(null);
  const [aCorriger, setACorriger] = useState<AchatACorriger | null>(null);

  // Chaque geste qui mène ici a déclaré son écriture : la liste est déjà
  // relue quand il répond.
  const fini = (texte: string) => onFait?.(texte);

  /**
   * Joue un geste. Un refus porteur d'un écart ouvre l'encart des deux
   * montants ; `nomDeLaPiece` et `source` disent comment le montrer, et
   * `malgre` rejoue le même geste avec son accord.
   */
  function jouer(geste: (malgreEcart: boolean) => Promise<Resultat>, succes: string, ecart?: { nom: string; source: Ecart["source"] }, malgreEcart = false) {
    setRefus(null);
    demarrer(async () => {
      const r = await geste(malgreEcart);
      if (r.ok) return fini(r.fait ?? succes);
      if (r.ecart && ecart) {
        setEtape({
          e: "ecart",
          ecart: {
            ...r.ecart,
            ...ecart,
            joindre: () => jouer(geste, succes, ecart, true),
          },
        });
        return;
      }
      // Les tuiles viennent de s'ouvrir : elles posent la question, un refus en rouge la redirait.
      if (!r.moyenAToucher) setRefus(r.raison);
    });
  }

  /** « C'est cette facture » ; la ligne muette sur le moyen ouvre ses tuiles, et le même geste repart avec lui. */
  function confirmerLaFacture(f: { id: string; numero: string }, touche: MoyenPropose | null = null, malgre = false) {
    jouer(
      async (malgreEcart) => {
        const r = await confirmerEntreeAction(a.id, f.id, malgreEcart, touche);
        if (!r.ok && r.moyenAToucher) setEtape({ e: "moyen", confirmer: (m) => confirmerLaFacture(f, m, malgreEcart) });
        return r;
      },
      "Facture confirmée.",
      { nom: `La facture ${f.numero} attend`, source: "recu" },
      malgre
    );
  }

  // La prise du ticket, la même que dans Ma TVA (`PriseDuTicket.tsx`) : ce qui
  // en sort part ici.
  function envoyerLaPhoto(photo: PhotoDuTicket) {
    setRefus(null);
    demarrer(async () => {
      const fd = new FormData();
      fd.set("ticket", photo.originale);
      if (photo.nette) fd.set("ticketNet", photo.nette);
      // Un ticket déjà saisi garde ses chiffres : sa photo le rejoint, sans
      // feuille, et sans lecture, qui serait jetée.
      if (a.genre === "ticket") {
        const rangee = await rangerPhotoSeuleAction(fd);
        const jointe = rangee.ok ? await joindrePhotoAchatAction(a.id, rangee.cle, rangee.cleNette) : rangee;
        if (jointe.ok) fini("Photo jointe.");
        else setRefus(jointe.raison);
        return;
      }
      const r = await rangerTicketAction(fd);
      const aujourdHui = jourIso(new Date());
      setFeuille(
        r.ok
          ? {
              photoCle: r.cle,
              photoNetteCle: r.cleNette,
              lu: r.lu,
              lecture: r.lecture,
              refus: null,
              aujourdHui,
            }
          : {
              photoCle: null,
              photoNetteCle: null,
              lu: null,
              lecture: null,
              refus: r.raison,
              aujourdHui,
            },
      );
    });
  }

  /** La feuille du ticket rejeté, rouverte sur ce qu'il avait écrit. */
  function ouvrirLaCorrection() {
    setRefus(null);
    demarrer(async () => {
      const r = await achatACorrigerAction(a.id);
      if (r.ok) setACorriger(r.achat);
      else setRefus(r.raison);
    });
  }

  /** La facture faite hors d'Atlas : rangée, lue, comparée au virement. */
  function deposer(photo: PhotoDuTicket) {
    setRefus(null);
    setEtape({ e: "lecture" });
    demarrer(async () => {
      const fd = new FormData();
      fd.set("mouvementId", a.id);
      // Une seule pièce, comme avant : la facture gardée, redressée, ou la
      // photo entière (« Garder la photo entière », un PDF).
      fd.set("fichier", photo.nette ? photo.nette : photo.originale);
      const r = await deposerFactureHorsAtlasAction(fd);
      if (r.ok) return fini(r.fait);
      if (r.piece && r.ecart) {
        const piece = r.piece;
        setEtape({
          e: "ecart",
          ecart: {
            ...r.ecart,
            nom: "La facture lue",
            source: "hors-atlas",
            deposee: piece,
            joindre: () => joindreLue(piece, true),
          },
        });
        return;
      }
      if (r.piece) {
        setTotalTape("");
        setEtape({ e: "total", piece: r.piece });
        return;
      }
      setEtape({ e: "facture" });
      setRefus(r.raison);
    });
  }

  function joindreLue(piece: PieceDeposee, malgreEcart: boolean) {
    setRefus(null);
    demarrer(async () => {
      const r = await joindreFactureHorsAtlasAction(a.id, piece, malgreEcart);
      if (r.ok) return fini(r.fait);
      if (r.ecart && r.piece) {
        const p = r.piece;
        setEtape({
          e: "ecart",
          ecart: {
            ...r.ecart,
            nom: "La facture",
            source: "hors-atlas",
            deposee: p,
            joindre: () => joindreLue(p, true),
          },
        });
        return;
      }
      setRefus(r.raison);
    });
  }

  /** Une facture déposée et jamais jointe quitte le stockage, et l'appareil photo se rouvre. */
  function reprendre(piece: PieceDeposee | null) {
    setEtape({ e: "facture" });
    if (piece) demarrer(async () => void (await abandonnerFactureHorsAtlasAction(piece.cle)));
    priseDeLaFacture.choisir();
  }

  const fermer = () => {
    setRefus(null);
    setEtape({ e: "ouvert" });
  };

  const creux = "inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full px-5 text-[16px] font-medium disabled:opacity-60";
  const styleCreux = {
    boxShadow: `inset 0 0 0 1.5px ${colors.line}`,
    backgroundColor: colors.card,
    color: colors.ink,
  };
  const texte = "min-h-[46px] w-full px-2.5 text-center text-[16px] font-medium disabled:opacity-60";
  const pieces = motDesPieces(a.tickets);
  const marque = (montantBrut: string | null) => (montantBrut === null ? null : ecartDeMontant(a.montantBrut, montantBrut).genre === "juste");

  const motifs = motifsDuSens(a.genre === "entree" ? "entree" : "sortie");
  const rejetee = a.rejet !== undefined;

  return (
    <article
      className={sousLaLigne ? "" : "rounded-[18px] px-[18px] py-4"}
      style={sousLaLigne ? undefined : { backgroundColor: rejetee ? colors.carteRougeFond : colors.card }}
      data-atlas="ligne-a-regarder"
    >
      {!sousLaLigne && (
        <>
      {rejetee ? (
        <p className="flex items-center gap-2 text-[14px] font-semibold" style={{ color: colors.carteRougeTexte }}>
          <i className="inline-block h-[7px] w-[7px] flex-none rounded-full" style={{ backgroundColor: "currentColor" }} />
          Rejetée par votre comptable
        </p>
      ) : (
        <p className="flex items-center gap-2 text-[14px] font-semibold" style={{ color: colors.inkSoft }}>
          <i className="inline-block h-2.5 w-2.5 flex-none rounded-full" style={{ backgroundColor: COULEUR_CATEGORIE[a.categorie] }} />
          {NOM_CATEGORIE[a.categorie]}
          <span className="ml-auto font-normal">{a.jour}</span>
        </p>
      )}
      <p className="mt-2 flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-[19px] leading-[1.25] [overflow-wrap:anywhere]" style={{ fontFamily: font.display }}>
          {a.qui}
        </span>
        <span className="flex-none whitespace-nowrap text-[22px] leading-[1.1] tabular-nums" style={{ fontFamily: font.display }}>
          {a.montant}
        </span>
      </p>
      {rejetee && (
        <>
          <p className="mt-0.5 text-[14.5px]" style={{ color: colors.inkSoft }}>
            {a.jour}
          </p>
          <p className="mt-2 text-[15px] leading-[1.45]" style={{ color: colors.ink }} data-atlas="raison-du-comptable">
            {a.rejet ? `« ${a.rejet} »` : "Sans raison écrite."}
          </p>
        </>
      )}
        </>
      )}

      {a.attente ? (
        <div className={sousLaLigne ? "" : "mt-2.5"}>
          {a.attente.double && <EnDouble key={a.attente.double.autreId} question={a.attente.double} onTranche={() => fini("C’est noté.")} />}
          {a.attente.paiement && <PayeParDuTicket id={a.id} peutAttendre={a.peutAttendre} onDit={() => fini("Paiement noté.")} />}
        </div>
      ) : a.paiement ? (
        <PayerLaFacture a={a.paiement} onPayee={() => fini("Paiement corrigé.")} />
      ) : etape.e === "lecture" ? (
        <p className="mt-2.5 flex items-center gap-2 text-[15px]" style={{ color: colors.inkSoft }} role="status">
          <span style={{ color: colors.or }}>
            <Icone nom="sablier" />
          </span>
          Lecture de la facture…
        </p>
      ) : etape.e === "ecart" ? (
        <EncartEcart
          ecart={etape.ecart}
          sens={a.genre === "entree" ? "entree" : "sortie"}
          enCours={enCours}
          onAutre={() =>
            etape.ecart.source === "hors-atlas"
              ? reprendre(etape.ecart.deposee ?? null)
              : setEtape(etape.ecart.source === "ticket" ? { e: "ouvert" } : { e: "facture" })
          }
        />
      ) : etape.e === "moyen" ? (
        <div data-atlas="moyen-de-la-ligne" className="mt-3">
          <p className="mb-2.5 text-[15px]" style={{ color: colors.inkSoft }}>
            Payé par
          </p>
          <TuilesDuMoyen touche={null} eteintes={enCours} onChoisir={etape.confirmer} />
          <button type="button" disabled={enCours} onClick={fermer} className={`mt-1 ${texte}`} style={{ color: colors.inkSoft }}>
            Annuler
          </button>
        </div>
      ) : etape.e === "total" ? (
        <>
          <p className="mt-2.5 text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }}>
            Le total ne se lit pas. Tapez-le.
          </p>
          <label
            className="mt-3 flex min-h-[52px] items-center gap-3 rounded-[12px] px-3.5"
            style={{
              boxShadow: `inset 0 0 0 1.5px ${colors.line}`,
              backgroundColor: colors.cream,
            }}
          >
            <span className="text-[15px]" style={{ color: colors.inkSoft }}>
              Son total
            </span>
            <input
              inputMode="decimal"
              {...caseTotal.caseProps}
              placeholder="0,00"
              className="min-w-0 flex-1 bg-transparent text-right text-[17px] tabular-nums outline-none"
              data-atlas="total-facture-hors-atlas"
            />
            <span className="text-[15px]">€</span>
          </label>
          <div className="mt-3.5 flex flex-col gap-0.5">
            <button
              type="button"
              disabled={enCours || totalTape.trim() === "" || caseTotal.vientDeRefuser}
              onClick={() => joindreLue({ ...etape.piece, total: totalTape }, false)}
              className={creux}
              style={styleCreux}
              data-atlas="joindre-facture-hors-atlas"
            >
              <Icone nom="coche" taille={21} />
              Joindre
            </button>
            <button type="button" disabled={enCours} onClick={() => reprendre(etape.piece)} className={texte} style={{ color: colors.inkSoft }}>
              Reprendre la photo
            </button>
          </div>
        </>
      ) : etape.e === "perdu" ? (
        <>
          <p
            className="mt-2.5 rounded-[14px] px-3.5 py-3 text-[15px] leading-[1.45]"
            style={{
              backgroundColor: colors.carteAmbreFond,
              color: colors.ink,
            }}
          >
            Validée sans ticket, la ligne porte la mention « ticket perdu ». <b className="font-semibold">Sa TVA ne sera pas déduite.</b>
          </p>
          <div className="mt-3.5 flex flex-col gap-0.5">
            <button
              type="button"
              data-atlas="valider-ticket-perdu"
              disabled={enCours}
              onClick={() => jouer(() => ticketPerduAction(a.id), "Ligne justifiée, ticket perdu.")}
              className={creux}
              style={styleCreux}
            >
              <Icone nom="coche" taille={21} />
              Valider
            </button>
            <button type="button" disabled={enCours} onClick={fermer} className={texte} style={{ color: colors.inkSoft }}>
              Annuler
            </button>
          </div>
        </>
      ) : etape.e === "facture" && a.genre === "entree" ? (
        <>
          <p className="mt-2.5 text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }}>
            {a.factures.length > 0 ? "Laquelle ? Les factures qui attendent leur paiement :" : "Aucune facture de Cause n’attend de paiement."}
          </p>
          <ul className="mt-3">
            {justesDAbord(a.factures, a.montantBrut, (f) => f.resteBrut).map((f) => (
              <li key={f.id}>
                <Piece
                  nom={f.qui ?? `Facture ${f.numero}`}
                  sous={f.qui ? `Facture ${f.numero}, reste à payer` : "Reste à payer"}
                  montant={f.reste}
                  juste={marque(f.resteBrut)}
                  disabled={enCours}
                  data="choix-facture-atlas"
                  onClick={() => confirmerLaFacture(f)}
                />
              </li>
            ))}
            <li>
              <Piece
                nom="Une facture faite hors de Cause"
                sous="La photographier ou choisir le PDF"
                disabled={enCours || priseDeLaFacture.lit}
                data="facture-hors-atlas"
                onClick={priseDeLaFacture.choisir}
              />
            </li>
          </ul>
          <button type="button" disabled={enCours} onClick={fermer} className={`mt-1 ${texte}`} style={{ color: colors.inkSoft }}>
            Annuler
          </button>
        </>
      ) : etape.e === "facture" ? (
        <>
          <ul className="mt-3">
            <li>
              <Piece
                nom="Photographier la facture"
                sous="Ou choisir une photo, un PDF"
                disabled={enCours || priseDeLaFacture.lit}
                data="facture-hors-atlas"
                onClick={priseDeLaFacture.choisir}
              />
            </li>
          </ul>
          {factures.length > 0 && (
            <>
              <p className="mt-3.5 text-[15px]" style={{ color: colors.inkSoft }}>
                Ou une facture déjà rangée :
              </p>
              <ul className="mt-3">
                {justesDAbord(factures, a.montantBrut, (f) => f.montantBrut).map((f) => (
                  <li key={f.id}>
                    <Piece
                      nom={f.societe}
                      sous={f.nom}
                      montant={f.montant}
                      juste={marque(f.montantBrut)}
                      disabled={enCours}
                      data="choix-facture"
                      onClick={() =>
                        jouer((m) => joindreFactureAction(a.id, f.id, m), "Facture jointe.", { nom: `La facture ${f.societe}`, source: "facture" })
                      }
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
          <button type="button" disabled={enCours} onClick={fermer} className={`mt-1 ${texte}`} style={{ color: colors.inkSoft }}>
            Annuler
          </button>
        </>
      ) : etape.e === "motif" ? (
        <>
          <p className="mt-2.5 text-[15px]" style={{ color: colors.inkSoft }}>
            C’est :
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {motifs.map((m: Motif) => (
              <button
                key={m}
                type="button"
                disabled={enCours}
                onClick={() =>
                  jouer(() => motifAction(a.id, m), `Ligne justifiée : ${libelleMotif(m, a.genre === "entree" ? "entree" : "sortie").toLowerCase()}.`)
                }
                className="min-h-[50px] rounded-full px-1 text-[15px] font-medium leading-[1.2] disabled:opacity-60"
                style={styleCreux}
                data-atlas="choix-motif"
              >
                {libelleMotif(m, a.genre === "entree" ? "entree" : "sortie")}
              </button>
            ))}
          </div>
          <button type="button" disabled={enCours} onClick={fermer} className={`mt-1.5 ${texte}`} style={{ color: colors.inkSoft }}>
            Annuler
          </button>
        </>
      ) : a.tickets.length > 0 && etape.e !== "autre" ? (
        <>
          <p className="mt-2.5 text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }}>
            {a.tickets.length > 1
              ? `Plusieurs ${pieces.mot}s du même montant. ${pieces.feminin ? "Laquelle" : "Lequel"} ?`
              : `${pieces.feminin ? "Une" : "Un"} ${pieces.mot} du même montant :`}
          </p>
          <ul className="mt-3">
            {a.tickets.map((t) => (
              <li key={t.id}>
                <Piece
                  nom={t.fournisseur}
                  sous={t.jour}
                  disabled={enCours}
                  data="choix-ticket"
                  onClick={() =>
                    jouer((m) => relierTicketAction(a.id, t.id, m), t.facture ? "Facture reliée." : "Ticket relié.", { nom: t.facture ? "La facture" : "Le ticket", source: "ticket" })
                  }
                />
              </li>
            ))}
          </ul>
          <button type="button" disabled={enCours} onClick={() => setEtape({ e: a.tickets.length > 1 || rejetee ? "perdu" : "autre" })} className={`mt-1 ${texte}`} style={{ color: colors.inkSoft }} data-atlas="aucune-piece-proposee">
            {a.tickets.length > 1 ? (pieces.feminin ? "Aucune des deux" : "Aucun des deux") : pieces.feminin ? "Ce n’est pas elle" : "Ce n’est pas lui"}
          </button>
        </>
      ) : a.genre === "ticket" ? (
        // Un ticket entré seul, rejeté : il se reprend en photo ou se corrige,
        // il ne se relie à aucun autre (son choix du 21 décembre 2026).
        <div className="mt-3 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={enCours || priseDuTicket.lit}
            onClick={priseDuTicket.ouvrir}
            className={`atlas-plein ${creux}`}
            style={{ backgroundColor: colors.plein, color: surPlein }}
            data-atlas="photo-du-ticket-rejete"
          >
            <Icone nom="photo" taille={21} />
            {enCours || priseDuTicket.lit ? "Envoi…" : `Prendre ${a.facture ? "la facture" : "le ticket"} en photo`}
          </button>
          <button type="button" disabled={enCours} onClick={ouvrirLaCorrection} className={creux} style={styleCreux} data-atlas="corriger-le-ticket">
            <Icone nom="document" taille={21} />
            Corriger {a.facture ? "la facture" : "le ticket"}
          </button>
        </div>
      ) : (
        <>
          {!rejetee && !sousLaLigne && (
            <p className="mt-2.5 flex items-start gap-2 text-[15px] font-semibold leading-[1.35]" style={{ color: colors.alert }}>
              <Icone nom="alerte" taille={19} epaisseur={2} className="mt-px" />
              {a.genre === "entree"
                ? a.factures.some((f) => marque(f.resteBrut))
                  ? "Sa facture n’est pas encore confirmée."
                  : "Aucune facture de Cause ne fait ce montant."
                : a.genre === "virement"
                  ? "Aucune facture jointe."
                  : "Aucun ticket ne correspond."}
            </p>
          )}
          <div className="mt-3.5 flex flex-col gap-0.5">
            {a.genre === "carte" ? (
              <>
                <button
                  type="button"
                  disabled={enCours || priseDuTicket.lit}
                  onClick={priseDuTicket.ouvrir}
                  className={creux}
                  style={styleCreux}
                  data-atlas="photographier-ticket"
                >
                  <Icone nom="photo" taille={21} />
                  {enCours || priseDuTicket.lit ? "Envoi…" : "Photographier le ticket"}
                </button>
                <button
                  type="button"
                  disabled={enCours}
                  onClick={() => setEtape({ e: "perdu" })}
                  className={texte}
                  style={{ color: colors.inkSoft }}
                  data-atlas="ticket-perdu"
                >
                  Ticket perdu
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={enCours}
                  onClick={() => setEtape({ e: "facture" })}
                  className={creux}
                  style={styleCreux}
                  data-atlas={a.genre === "entree" ? "choisir-la-facture" : "joindre-facture"}
                >
                  <Icone nom="facture" taille={21} />
                  {a.genre === "entree" ? "Choisir la facture" : "Joindre la facture"}
                </button>
                <button
                  type="button"
                  disabled={enCours}
                  onClick={() => setEtape({ e: "motif" })}
                  className={texte}
                  style={{ color: colors.inkSoft }}
                  data-atlas="autre-chose"
                >
                  C’est autre chose
                </button>
              </>
            )}
          </div>
        </>
      )}

      {priseDuTicket.feuille}
      {/* Un ticket entré seul ne dépose aucune facture hors de Cause : une
          seconde prise y doublerait l'entrée « fichier-facture-hors-atlas ». */}
      {a.genre !== "ticket" && priseDeLaFacture.feuille}
      {feuille && (
        <FeuilleAchat
          ouverte
          onFermer={() => setFeuille(null)}
          depart={feuille}
          aujourdHui={feuille.aujourdHui}
          mouvementId={a.id}
          onEnregistre={(_date, joint) => {
            setFeuille(null);
            fini(joint ? "Ticket rangé, il rejoint sa ligne." : "Ticket rangé sans sa ligne.");
          }}
        />
      )}

      {aCorriger && (
        <FeuilleAchat
          ouverte
          onFermer={() => setACorriger(null)}
          depart={{ photoCle: null, photoNetteCle: null, lu: null, lecture: null, refus: null }}
          aujourdHui={jourIso(new Date())}
          corriger={{ achat: aCorriger, raison: a.rejet ?? null }}
          onEnregistre={() => {
            setACorriger(null);
            fini(a.facture ? "Facture corrigée." : "Ticket corrigé.");
          }}
        />
      )}

      {refus && (
        <p
          role="alert"
          className="mt-2.5 rounded-[12px] px-3.5 py-2.5 text-[14px]"
          style={{
            backgroundColor: colors.carteRougeFond,
            color: colors.carteRougeTexte,
          }}
        >
          {refus}
        </p>
      )}
    </article>
  );
}

/** Un rang à choisir : une pièce, et son montant vert quand il tombe juste, rouge sinon. */
function Piece({
  nom,
  sous,
  montant,
  juste,
  disabled,
  data,
  onClick,
}: {
  nom: string;
  sous: string;
  montant?: string | null;
  juste?: boolean | null;
  disabled: boolean;
  data: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-[62px] w-full items-center gap-3 py-2.5 text-left disabled:opacity-60"
      style={{ boxShadow: `inset 0 1px 0 ${colors.line}`, color: colors.ink }}
      data-atlas={data}
    >
      <span className="h-[22px] w-[22px] flex-none rounded-full" style={{ boxShadow: `inset 0 0 0 2px ${colors.chevron}` }} />
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-medium">{nom}</span>
        <span className="mt-0.5 block text-[14px]" style={{ color: colors.inkSoft }}>
          {sous}
        </span>
      </span>
      {montant && (
        <span
          className="flex-none text-[17px] tabular-nums"
          style={{
            fontFamily: font.display,
            color: juste ? colors.carteVertTexte : colors.alert,
          }}
          data-juste={juste ? "oui" : "non"}
        >
          {montant}
        </span>
      )}
    </button>
  );
}

/**
 * Les deux montants, avant de joindre. Sur un virement reçu, une facture plus
 * grande est presque toujours un paiement en partie : la réponse qui l'accepte
 * vient en premier. Ailleurs, choisir une autre pièce vient d'abord, et joindre
 * quand même reste dessous.
 */
function EncartEcart({ ecart, sens, enCours, onAutre }: { ecart: Ecart; sens: "entree" | "sortie"; enCours: boolean; onAutre: () => void }) {
  const enPartie = sens === "entree" && ecart.piece > ecart.ligne;
  const oui = enPartie ? (ecart.source === "recu" ? "Oui, une partie" : "Elle paie une partie") : null;
  const autre =
    ecart.source === "hors-atlas"
      ? "Reprendre la photo"
      : ecart.source === "ticket"
        ? "Choisir un autre ticket"
        : enPartie
          ? "Choisir une autre facture"
          : "Choisir une autre pièce";
  const creux = "inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full px-5 text-[16px] font-medium disabled:opacity-60";
  const styleCreux = {
    boxShadow: `inset 0 0 0 1.5px ${colors.line}`,
    backgroundColor: colors.card,
    color: colors.ink,
  };
  const texte = "min-h-[46px] w-full px-2.5 text-center text-[16px] font-medium disabled:opacity-60";
  return (
    <>
      <div className="mt-3 rounded-[14px] px-4 py-3.5" style={{ backgroundColor: colors.carteAmbreFond }} data-atlas="ecart-de-montant">
        <p className="flex items-center gap-2 text-[15px] font-bold" style={{ color: colors.carteAmbreTexte }}>
          <Icone nom="alerte" taille={19} epaisseur={2} />
          Pas le même montant
        </p>
        <div className="mt-2.5 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-[15px]" style={{ color: colors.ink }}>
          <span>La ligne de banque</span>
          <b className="text-right text-[18px] font-normal tabular-nums" style={{ fontFamily: font.display }}>
            {enEuros(ecart.ligne / 100)}
          </b>
          <span>{ecart.nom}</span>
          <b className="text-right text-[18px] font-normal tabular-nums" style={{ fontFamily: font.display }}>
            {enEuros(ecart.piece / 100)}
          </b>
        </div>
        <p className="mt-2.5 text-[15px] leading-[1.45]" style={{ color: colors.ink }}>
          {ecartEnMots(ecart, sens)}
        </p>
      </div>
      <div className="mt-3.5 flex flex-col gap-0.5">
        {oui ? (
          <>
            <button type="button" disabled={enCours} onClick={ecart.joindre} className={creux} style={styleCreux} data-atlas="joindre-malgre-ecart">
              <Icone nom="coche" taille={21} />
              {oui}
            </button>
            <button type="button" disabled={enCours} onClick={onAutre} className={texte} style={{ color: colors.inkSoft }}>
              {autre}
            </button>
          </>
        ) : (
          <>
            <button type="button" disabled={enCours} onClick={onAutre} className={creux} style={styleCreux}>
              <Icone nom="facture" taille={21} />
              {autre}
            </button>
            <button
              type="button"
              disabled={enCours}
              onClick={ecart.joindre}
              className={texte}
              style={{ color: colors.inkSoft }}
              data-atlas="joindre-malgre-ecart"
            >
              La joindre quand même
            </button>
          </>
        )}
      </div>
    </>
  );
}
