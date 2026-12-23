"use client";

import { useEffect, useState } from "react";
import { colors, font, libelleCaps, voile } from "@/lib/design-tokens";
import BottomSheet from "@/components/atlas/BottomSheet";
import { useCaseQuiRefuse } from "@/components/atlas/useCaseQuiRefuse";
import {
  achatAutoliquide,
  factureRepasExigee,
  LIBELLE_NATURE,
  nomDeFournisseur,
  TAUX_AUTOLIQUIDATION,
  montantSaisi,
  tauxSaisi,
  NATURES_ACHAT,
  PAIEMENT_A_DIRE,
  PAS_ENCORE_PAYE,
  recuperation,
  lireLeChampDuTicket,
  refusDuTicket,
  saisieDepuisLaLecture,
  estTauxAutoliquidation,
  tvaDepuisTtc,
  tvaDuTicket,
  type NatureAchat,
  type ReponseDuPaiement,
  type RepasAchat,
  type TauxAutoliquidation,
  type VehiculeAchat,
} from "@/lib/achat-tva";
import type { LigneImprimee } from "@/lib/ticket-imprime";
import { ecartEnMots } from "@/lib/pour-mon-comptable";
import { enEuros } from "@/lib/euros";
import { jourEtMois } from "@/lib/jour";
import { natureDeLaCle } from "@/lib/type-de-fichier";
import PastillePleine from "./PastillePleine";
import PayePar from "./PayePar";
import PreuvesRepas from "./PreuvesRepas";
import { ajouterAchatAction, contexteAutoliquidationAction, corrigerAchatAction } from "./actions";
import { taperLesTotauxAction } from "@/app/reglages/fournisseurs/actions";
import type { AchatACorriger } from "@/server/repositories/achats-tva";

/** Ce que la lecture propose — jamais ce qui est enregistré. */
export type TicketLuAffiche = {
  fournisseur: string | null;
  date: string | null;
  totalTtc: number | null;
  tauxTva: number | null;
  tvaDeductible: number | null;
  nature: NatureAchat | null;
  lignes: LigneImprimee[] | null;
  /** La facture porte la mention « Autoliquidation ». */
  autoliquidation?: boolean;
};

/** Ce avec quoi la feuille s'ouvre : une photo rangée et ce qu'on en a lu, ou rien. */
export type DepartDeLaFeuille = {
  photoCle: string | null;
  /** La photo nettoyée au téléphone, rangée à côté de l'originale. */
  photoNetteCle: string | null;
  lu: TicketLuAffiche | null;
  /** Ce que la lecture a su faire, ou n'a pas su — dit au patron tel quel. */
  lecture: string | null;
  refus: string | null;
};

/**
 * LA FEUILLE QUI SAISIT UN ACHAT — sortie d'`AchatsTva.tsx` le 24 octobre 2026
 * (lot 5 de « Pour mon comptable ») pour s'ouvrir aussi depuis une ligne du
 * Check up. Une seule feuille, deux endroits : deux copies de la règle du
 * repas d'affaires ou du véhicule finiraient par diverger (`CLAUDE.md` §3).
 *
 * **Ce que la lecture rend est une PROPOSITION, jamais un enregistrement.**
 * Un ticket thermique pâlit et se froisse ; elle se trompera. Le patron voit
 * ce qui a été lu, corrige d'un doigt, et c'est SA valeur qui part en base.
 *
 * Elle s'ouvre neuve à chaque fois : le parent la remonte (sa `key`) plutôt
 * que de remettre ses champs un à un.
 */
export default function FeuilleAchat({
  ouverte,
  onFermer,
  depart,
  aujourdHui,
  mouvementId,
  corriger,
  facture,
  avantLeBouton,
  onEnregistre,
}: {
  ouverte: boolean;
  onFermer: () => void;
  depart: DepartDeLaFeuille;
  aujourdHui: string;
  /** La ligne de banque que ce ticket justifie, quand il est pris depuis le Check up. */
  mouvementId?: string;
  /**
   * Un ticket que son comptable a rejeté, rouvert pour le corriger (son choix
   * du 21 décembre 2026) : la feuille repart de ce qu'il avait écrit, dit la
   * raison du rejet, et enregistre sur lui (`corrigerAchatAction`).
   */
  corriger?: { achat: AchatACorriger; raison: string | null };
  /**
   * Une facture déposée sur la fiche d'un fournisseur, ses totaux non lus (son
   * choix du 22 décembre 2026, `appli/soignee/sans-banque-quatre-choix.html`) :
   * la feuille se réduit à son total, son taux et sa TVA ; son fournisseur et
   * sa nature viennent de la fiche, et ses totaux se posent comme des totaux
   * lus (`taperLesTotauxAction`). « Payé par » ne s'exige pas ici : une facture
   * se paie souvent des semaines après, et le demander empêcherait de la
   * ranger. Elle le demande dans Ma TVA et au dossier, qui ne l'écrit qu'après.
   */
  facture?: { id: string; fournisseur: string; nom: string; nature: NatureAchat };
  /** Ce qui se dit sous la saisie selon la date (la période où l'achat tombera). */
  avantLeBouton?: (date: string) => React.ReactNode;
  /** `joint` : il a rejoint la ligne de banque d'où la feuille s'est ouverte. */
  onEnregistre: (date: string, joint: boolean) => void;
}) {
  const { photoCle, lu } = depart;
  // Une facture reçue en PDF (8 décembre 2026) n'a pas de papier à garder :
  // le PDF est l'original, et il est rangé tel quel.
  const enPdf = photoCle !== null && natureDeLaCle(photoCle) === "pdf";
  const garderLePapier = enPdf ? "" : " Gardez le papier, la photo ne le remplace pas.";
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState<string | null>(depart.refus);
  // Pris pour une ligne de banque, le ticket ne tombe pas sur son montant : il
  // choisit de le joindre quand même, de corriger le total, ou de le ranger seul.
  const [ecart, setEcart] = useState<{ ligne: number; piece: number } | null>(null);
  // « Le ranger sans le joindre » : la ligne ne le paiera pas, la feuille lui
  // demande alors son paiement, comme à tout achat.
  const [rangeSeul, setRangeSeul] = useState(false);
  const pourLaLigne = mouvementId && !rangeSeul ? mouvementId : null;

  const deja = corriger?.achat ?? null;
  const [fournisseur, setFournisseur] = useState(deja?.fournisseur ?? facture?.fournisseur ?? lu?.fournisseur ?? "");
  const [date, setDate] = useState(deja?.dateAchat ?? lu?.date ?? aujourdHui);
  const [saisie] = useState(() =>
    saisieDepuisLaLecture(
      deja
        ? { totalTtc: deja.totalTtc === null ? null : Number(deja.totalTtc), tauxTva: deja.tauxTva === null ? null : Number(deja.tauxTva), tvaDeductible: Number(deja.tvaTicket) }
        : lu
    )
  );
  const [ttc, setTtc] = useState(saisie.ttc);
  const [taux, setTaux] = useState(saisie.taux);
  const [tva, setTva] = useState(saisie.tva);
  // Une TVA venue de la lecture, ou écrite par lui, ne s'écrase plus par le
  // calcul : son ticket fait foi.
  const [tvaEcrite, setTvaEcrite] = useState(saisie.tvaEcrite);
  // La phrase du dernier nombre refusé (`useCaseQuiRefuse`). Ce que la photo a
  // lu se juge dès l'ouverture : rien ne quittera sa case pour le relire.
  const [refusDUneCase, setRefusDUneCase] = useState(() => refusDuTicket(saisie));

  // **Ce qu'est l'achat — sa demande du 13 octobre 2026.** Tout se note ; seul
  // ce qui se récupère compte (`recuperation`, `src/lib/achat-tva.ts`).
  // Utilitaire et Perso sont cochés d'avance : *« 99 % du temps ce sera ça »*.
  // La lecture PROPOSE la nature ; sans elle, aucune puce n'est cochée.
  const [nature, setNature] = useState<NatureAchat | null>(deja?.nature ?? facture?.nature ?? lu?.nature ?? null);
  const [vehicule, setVehicule] = useState<VehiculeAchat>(deja?.vehicule ?? "utilitaire");
  const [repas, setRepas] = useState<RepasAchat>(deja?.repas ?? "perso");
  const [avecQui, setAvecQui] = useState(deja?.avecQui ?? "");
  const [pourquoi, setPourquoi] = useState(deja?.pourquoi ?? "");
  const [justificatif, setJustificatif] = useState(deja?.justificatif ?? false);

  // **L'autoliquidation** (sa planche, validée le 30 novembre 2026). Allumée
  // d'avance quand la facture porte la mention, ou quand la dernière facture
  // du même fournisseur l'était ; un appui de sa part l'emporte ensuite.
  const [autoliquidee, setAutoliquidee] = useState(deja ? deja.autoliquidation : Boolean(lu?.autoliquidation));
  const [tauxAuto, setTauxAuto] = useState<TauxAutoliquidation>(() => {
    const t = Number(deja?.tauxTva);
    return deja?.autoliquidation && estTauxAutoliquidation(t) ? t : 20;
  });
  // « Payé par » (son choix du 21 décembre 2026) : sans banque, rien d'autre
  // ne dit au dossier comment l'achat a été payé. Rien n'est choisi d'avance,
  // et sans lui rien ne s'enregistre (sa règle du 22 décembre 2026). Sa ligne
  // de banque le paie, rien à demander ; une facture tapée le dit ensuite.
  const [dit, setDit] = useState<ReponseDuPaiement | null>(deja?.paiement ?? null);
  // À corriger, une facture payée après coup rouvre aussi le jour où elle l'a été.
  const [payeLe, setPayeLe] = useState(deja?.payeLe ?? "");
  const demandeLePaiement = !pourLaLigne && !facture && !deja?.payeAilleurs;
  // À corriger, son choix d'autoliquidation est déjà fait : la dernière
  // facture du fournisseur ne le rallume pas.
  const [touche, setTouche] = useState(deja !== null);
  const [contexte, setContexte] = useState<{ franchise: boolean; fournisseurs: string[] } | null>(null);
  useEffect(() => {
    // Une facture aux totaux tapés n'est pas autoliquidée ici : comme une facture lue, elle ne le dit pas.
    if (facture) return;
    let vivant = true;
    contexteAutoliquidationAction()
      .then((c) => vivant && setContexte(c))
      .catch((e) => console.error("[tva] contexte de l'autoliquidation illisible", e));
    return () => {
      vivant = false;
    };
  }, [facture]);
  const deLaDerniere = !lu?.autoliquidation && contexte !== null && fournisseur.trim() !== "" && contexte.fournisseurs.includes(nomDeFournisseur(fournisseur));
  const auto = facture ? false : touche ? autoliquidee : autoliquidee || deLaDerniere;
  // Allumée, l'autoliquidation date l'achat de son paiement : il est donc payé.
  const paiement = auto && dit === PAS_ENCORE_PAYE ? null : dit;

  /** La TVA se calcule pendant la frappe — la faire calculer de tête sur un
   *  coin de camionnette, c'est la faire écrire fausse. */
  function recalculer(nouveauTtc: string, nouveauTaux: string) {
    // La pièce exigée d'un repas change au seuil de 150 € HT : la coche donnée
    // pour la note ne vaut pas pour une facture, elle se décoche.
    if (
      factureRepasExigee(montantSaisi(ttc), tauxSaisi(taux)) !==
      factureRepasExigee(montantSaisi(nouveauTtc), tauxSaisi(nouveauTaux))
    ) {
      setJustificatif(false);
    }
    if (tvaEcrite) return;
    const calcul = tvaDepuisTtc(montantSaisi(nouveauTtc), tauxSaisi(nouveauTaux));
    setTva(calcul === null ? "" : calcul.toFixed(2).replace(".", ","));
  }

  async function enregistrer(malgreEcart = false) {
    setEnCours(true);
    setRefus(null);
    setEcart(null);
    const fd = new FormData();
    fd.set("fournisseur", fournisseur);
    fd.set("dateAchat", date);
    fd.set("totalTtc", ttc);
    if (auto) fd.set("autoliquidation", String(tauxAuto));
    else {
      fd.set("tauxTva", taux);
      fd.set("tvaTicket", tva);
    }
    if (nature) fd.set("nature", nature);
    if (nature === "carburant") fd.set("vehicule", vehicule);
    if (nature === "repas") {
      fd.set("repas", repas);
      if (repas === "affaires") {
        fd.set("avecQui", avecQui);
        fd.set("pourquoi", pourquoi);
        if (justificatif) fd.set("justificatif", "oui");
      }
    }
    if (paiement && !pourLaLigne) fd.set("moyen", paiement);
    if (payeLe) fd.set("payeLe", payeLe);
    fd.set("saisie", photoCle ? "scan" : "main");
    if (photoCle) fd.set("photoCle", photoCle);
    if (depart.photoNetteCle) fd.set("photoNetteCle", depart.photoNetteCle);
    if (lu?.lignes) fd.set("lignes", JSON.stringify(lu.lignes));
    if (pourLaLigne) fd.set("mouvementId", pourLaLigne);
    if (malgreEcart) fd.set("malgreEcart", "oui");
    // Corrigé, il n'est pris pour aucune ligne : jamais d'écart à montrer.
    const r: { ok: true } | { ok: false; raison: string; ecart?: { ligne: number; piece: number } } = corriger
      ? await corrigerAchatAction(corriger.achat.id, fd)
      : facture
        ? await taperLesTotauxAction(facture.id, fd)
        : await ajouterAchatAction(fd);
    setEnCours(false);
    if (!r.ok) {
      if (r.ecart) setEcart(r.ecart);
      else setRefus(r.raison);
      return;
    }
    onEnregistre(date, pourLaLigne !== null);
  }

  // Ce qui comptera, calculé par la MÊME règle que le dépôt : l'écran l'annonce
  // avant l'appui, le serveur le recalcule, et les deux ne peuvent pas diverger.
  const tvaTicket = tvaDuTicket(tva, montantSaisi(ttc));
  const affaires = nature === "repas" && repas === "affaires";
  const compte =
    nature && tvaTicket !== null
      ? recuperation({
          nature,
          vehicule: nature === "carburant" ? vehicule : null,
          repas: nature === "repas" ? repas : null,
          avecQui,
          pourquoi,
          justificatif,
          totalTtc: montantSaisi(ttc),
          tauxTva: tauxSaisi(taux),
          tvaTicket,
        })
      : null;

  // Autoliquidée : la même règle que le dépôt dit ce qui est dû et ce qui se déduit.
  const dueAuto = auto ? achatAutoliquide({ baseHt: montantSaisi(ttc), taux: tauxAuto, franchise: Boolean(contexte?.franchise) }) : null;

  // **Un nombre négatif ne se note pas** (sa demande du 17 décembre 2026 :
  // *« Le pire : un achat de TVA s'enregistre à -50 € »*). La règle est celle
  // que l'action rejoue (`refusDuTicket`) ; autoliquidée, la feuille n'envoie
  // ni taux ni TVA. Le bouton suit la frappe ; la case quittée sur un refus
  // reprend ce qu'elle portait, et la phrase le dit (`useCaseQuiRefuse`).
  const refusDesNombres = refusDuTicket({ ttc, taux: auto ? "" : taux, tva: auto ? "" : tva });
  // Une case reprise rend aussi ce que sa frappe avait changé à côté : une TVA
  // tapée puis refusée ne reste pas « écrite » (le total suivant ne la
  // recalculerait plus), et la coche d'un repas ne tombe pas sur un total refusé.
  const garderACote = () => {
    const ecrite = tvaEcrite;
    const coche = justificatif;
    return () => {
      setTvaEcrite(ecrite);
      setJustificatif(coche);
    };
  };
  const caseTtc = useCaseQuiRefuse({
    valeur: ttc,
    poser: (v) => {
      setTtc(v);
      setEcart(null);
      recalculer(v, taux);
    },
    lire: (v) => lireLeChampDuTicket("ttc", v),
    dire: setRefusDUneCase,
    garder: garderACote,
  });
  const caseTaux = useCaseQuiRefuse({
    valeur: taux,
    poser: (v) => {
      setTaux(v);
      recalculer(ttc, v);
    },
    lire: (v) => lireLeChampDuTicket("taux", v),
    dire: setRefusDUneCase,
    garder: garderACote,
  });
  const caseTva = useCaseQuiRefuse({
    valeur: tva,
    poser: (v) => {
      setTva(v);
      setTvaEcrite(true);
    },
    lire: (v) => lireLeChampDuTicket("tva", v),
    dire: setRefusDUneCase,
    garder: garderACote,
  });

  // Le geste qui vient de quitter une case sur un refus n'enregistre rien
  // (`useCaseQuiRefuse`) : ni l'ajout, ni les deux boutons de l'écart.
  const caseRefusee = caseTtc.vientDeRefuser || caseTaux.vientDeRefuser || caseTva.vientDeRefuser;
  const complet =
    !caseRefusee &&
    fournisseur.trim() !== "" &&
    refusDesNombres === null &&
    (auto ? dueAuto !== null : tvaTicket !== null) &&
    nature !== null;
  const sansPaiement = demandeLePaiement && paiement === null;
  const armé = complet && !sansPaiement && !enCours;
  const payePar = (
    <PayePar
      moyen={paiement === PAS_ENCORE_PAYE ? null : paiement}
      onChoix={setDit}
      attente={auto ? undefined : { choisie: paiement === PAS_ENCORE_PAYE, onChoix: () => setDit(PAS_ENCORE_PAYE) }}
    />
  );

  return (
    <BottomSheet open={ouverte} onBackdropClick={onFermer}>
      <p className={`text-center ${libelleCaps}`} style={{ color: colors.or }}>
        {corriger ? "Corriger un achat" : facture ? facture.fournisseur : photoCle ? (enPdf ? "Facture en PDF" : "Ticket photographié") : "Écrire un achat"}
      </p>
      <p className={`${corriger ? "" : "mb-3.5 "}mt-2 text-center text-[20px]`} style={{ fontFamily: font.display }}>
        {corriger ? jourEtMois(corriger.achat.dateAchat) : facture ? facture.nom : photoCle ? "Ses montants" : "À la main"}
      </p>
      {corriger && (
        <p className="mb-3.5 text-center text-[15px]" style={{ color: colors.carteRougeTexte }} data-atlas="raison-du-rejet">
          {corriger.raison ? `« ${corriger.raison} »` : "Sans raison écrite."}
        </p>
      )}

      <div className="flex flex-col gap-px overflow-hidden rounded-xl" style={{ backgroundColor: colors.lineSoft }}>
        {!facture && (
          <>
        <Ligne libelle="Où">
          <input
            value={fournisseur}
            onChange={(e) => setFournisseur(e.target.value)}
            placeholder="Station, magasin…"
            className="w-full bg-transparent text-right text-[15.5px] outline-none"
          />
        </Ligne>
        <Ligne libelle={auto ? "Payée le" : "Date"}>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full bg-transparent text-right text-[15.5px] outline-none" />
        </Ligne>
        <div className="px-[15px] pb-3.5 pt-[13px]" style={{ backgroundColor: colors.card }}>
          <span className="mb-2 block text-[13px]" style={{ color: colors.muted }}>
            Quoi
          </span>
          <div className="flex flex-wrap gap-1.5" data-atlas="nature-achat">
            {NATURES_ACHAT.map((n) => (
              <PastillePleine key={n} choisie={nature === n} onClick={() => setNature(n)} data-nature={n}>
                {LIBELLE_NATURE[n]}
              </PastillePleine>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 px-[15px] py-[10px]" style={{ backgroundColor: colors.card }}>
          <span className="flex-shrink-0 text-[13px]" style={{ color: colors.muted }}>
            Autoliquidation
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={auto}
            aria-label="Autoliquidation"
            onClick={() => {
              setTouche(true);
              setAutoliquidee(!auto);
            }}
            className="relative h-8 w-[52px] flex-none rounded-full"
            style={{ backgroundColor: auto ? colors.plein : voile(colors.ink, 0.18), transition: "background-color .22s cubic-bezier(.22,.61,.36,1)" }}
            data-atlas="bascule-autoliquidation"
          >
            <span
              aria-hidden="true"
              className="absolute left-[3px] top-[3px] h-[26px] w-[26px] rounded-full"
              style={{ backgroundColor: colors.card, boxShadow: `0 1px 2px ${voile(colors.ink, 0.2)}`, transform: auto ? "translateX(20px)" : "none", transition: "transform .24s cubic-bezier(.34,1.4,.5,1)" }}
            />
          </button>
        </div>
        {auto && (
          <div className="flex items-center justify-between gap-3 px-[15px] py-[10px]" style={{ backgroundColor: colors.card }} data-atlas="taux-autoliquidation">
            <span className="flex-shrink-0 text-[13px]" style={{ color: colors.muted }}>
              Son taux
            </span>
            <span className="flex gap-1.5">
              {TAUX_AUTOLIQUIDATION.map((t) => (
                <PastillePleine key={t} choisie={tauxAuto === t} onClick={() => setTauxAuto(t)} data-taux-auto={t}>
                  {String(t).replace(".", ",")} %
                </PastillePleine>
              ))}
            </span>
          </div>
        )}
          </>
        )}

        {nature === "carburant" && (
          <EnDeux
            libelle="Véhicule"
            marque="vehicule-achat"
            choix={[
              ["utilitaire", "Utilitaire"],
              ["voiture", "Voiture (VP)"],
            ]}
            valeur={vehicule}
            onChoix={setVehicule}
          />
        )}
        {nature === "repas" && (
          <EnDeux
            libelle="Repas"
            marque="repas-achat"
            choix={[
              ["affaires", "D’affaires"],
              ["perso", "Perso"],
            ]}
            valeur={repas}
            onChoix={setRepas}
          />
        )}
        {affaires && (
          <PreuvesRepas
            avecQui={avecQui}
            pourquoi={pourquoi}
            justificatif={justificatif}
            totalTtc={montantSaisi(ttc)}
            tauxTva={tauxSaisi(taux)}
            onAvecQui={setAvecQui}
            onPourquoi={setPourquoi}
            onJustificatif={setJustificatif}
          />
        )}

        {/* Autoliquidée, la facture n'a ni taux ni TVA : son montant est son hors taxe. */}
        <Ligne libelle={auto ? "Total hors taxe" : facture ? "Total TTC" : "Total payé"}>
          <input
            inputMode="decimal"
            {...caseTtc.caseProps}
            placeholder="0,00 €"
            className="w-full bg-transparent text-right text-[15.5px] tabular-nums outline-none"
          />
        </Ligne>
        {demandeLePaiement && !rangeSeul && (
          <div className="px-[15px] pb-3.5 pt-[13px]" style={{ backgroundColor: colors.card }}>
            {payePar}
          </div>
        )}
        {demandeLePaiement && deja?.payeLe && !auto && paiement !== PAS_ENCORE_PAYE && (
          <Ligne libelle="Payé le">
            <input type="date" value={payeLe} min={date} onChange={(e) => setPayeLe(e.target.value)} className="w-full bg-transparent text-right text-[15.5px] outline-none" data-atlas="paye-le" />
          </Ligne>
        )}
        {!auto && (
          <>
        <Ligne libelle="Taux">
          <input
            inputMode="decimal"
            {...caseTaux.caseProps}
            placeholder="aucun"
            className="w-full bg-transparent text-right text-[15.5px] tabular-nums outline-none"
          />
        </Ligne>
        <Ligne libelle={facture ? "TVA de la facture" : "TVA du ticket"}>
          <input
            inputMode="decimal"
            {...caseTva.caseProps}
            placeholder={montantSaisi(ttc) === null ? "calculée" : "aucune"}
            className="w-full bg-transparent text-right text-[15.5px] tabular-nums outline-none"
          />
        </Ligne>
          </>
        )}
        <div className="flex items-center justify-between gap-3 px-[15px] py-[13px]" style={{ backgroundColor: colors.rustTint }} data-atlas="tva-recuperee">
          <span className="flex-shrink-0 text-[13px]" style={{ color: colors.or }}>
            {auto ? "TVA autoliquidée" : "TVA récupérée"}
          </span>
          <span className="text-[16px] tabular-nums" style={auto || (compte && compte.tvaRecuperee > 0) ? { color: colors.or, fontFamily: font.display } : { color: colors.muted }}>
            {auto
              ? dueAuto === null
                ? ""
                : dueAuto.tvaAutoliquidee.toFixed(2).replace(".", ",") + " €"
              : compte === null
              ? ""
              : compte.manques.length > 0
                ? "Pas encore"
                : compte.tvaRecuperee > 0
                  ? compte.tvaRecuperee.toFixed(2).replace(".", ",") + " €"
                  : "Non récupérable"}
          </span>
        </div>
      </div>

      {/* Ce que la règle a décidé, dit en une phrase quand ce n'est pas
          « tout compte ». Rien quand tout compte : il n'y a rien à dire. */}
      {auto &&
        (contexte?.franchise ? (
          <p className="mt-2.5 rounded-xl px-3.5 py-3 text-[12.5px] leading-[1.5]" style={{ backgroundColor: colors.carteAmbreFond, color: colors.carteAmbreTexte }} data-atlas="mot-autoliquidation">
            En franchise, vous la payez sans pouvoir la déduire : elle vous coûte {dueAuto ? enEuros(dueAuto.tvaAutoliquidee) : "sa TVA"}.
          </p>
        ) : (
          <p className="mt-2.5 rounded-xl px-3.5 py-3 text-[12.5px] leading-[1.5]" style={{ backgroundColor: colors.rustTint, color: colors.inkSoft }} data-atlas="mot-autoliquidation">
            Due et déduite du même montant : elle se déclare, elle ne coûte rien.
          </p>
        ))}

      {!auto && compte && (compte.manques.length > 0 || compte.tvaRecuperee < (tvaTicket ?? 0)) && (
        <p className="mt-2.5 rounded-xl px-3.5 py-3 text-[12.5px] leading-[1.5]" style={{ backgroundColor: colors.rustTint, color: colors.inkSoft }} data-atlas="mot-recuperation">
          {compte.manques.length > 0
            ? `Il manque ${enPhrase(compte.manques)}.${affaires ? " Le repas est noté, sa TVA ne compte pas encore." : ""}`
            : compte.tvaRecuperee > 0
              ? "Voiture : 80 % de la TVA du carburant."
              : "Noté, mais pas compté dans la TVA déductible."}
        </p>
      )}

      <p className="mt-2.5 rounded-xl px-3.5 py-3 text-[12.5px] leading-[1.5]" style={{ backgroundColor: voile(colors.or, 0.1), color: colors.or }}>
        {auto && lu?.autoliquidation && !touche
          ? `« Autoliquidation » lu sur la facture.${depart.lecture ? ` ${depart.lecture}` : ""}${garderLePapier}`
          : auto && deLaDerniere && !touche
            ? "Autoliquidée sur sa dernière facture : vérifiez que celle-ci porte la mention."
            : photoCle
          ? `${depart.lecture || `${enPdf ? "Facture lue" : "Ticket lu"}. Vérifiez les montants avant d’ajouter.`}${garderLePapier}`
          : `La TVA se calcule depuis le total et le taux. Si votre ${facture ? "facture" : "ticket"} en affiche une autre, écrivez la sienne : c’est elle qui fait foi.`}
      </p>

      {avantLeBouton?.(date)}

      {(refus ?? refusDUneCase) && (
        <p role="alert" className="mt-2.5 text-center text-[13px]" style={{ color: colors.alert }}>
          {refus ?? refusDUneCase}
        </p>
      )}

      {ecart && (
        <div className="mt-2.5 rounded-xl px-3.5 py-3" style={{ backgroundColor: colors.carteAmbreFond, color: colors.ink }} data-atlas="ecart-du-ticket">
          <p className="text-[14px] font-bold" style={{ color: colors.carteAmbreTexte }}>
            Pas le même montant
          </p>
          <p className="mt-1.5 flex justify-between gap-3 text-[14px]">
            <span>La ligne de banque</span>
            <span className="tabular-nums">{enEuros(ecart.ligne / 100)}</span>
          </p>
          <p className="mt-0.5 flex justify-between gap-3 text-[14px]">
            <span>Le ticket</span>
            <span className="tabular-nums">{enEuros(ecart.piece / 100)}</span>
          </p>
          <p className="mt-1.5 text-[14px] leading-[1.45]">{ecartEnMots(ecart, "sortie")} Corrigez le total s’il est mal lu.</p>
          <button type="button" disabled={enCours || caseRefusee} onClick={() => enregistrer(true)} className="mt-2.5 min-h-[46px] w-full rounded-full text-[15px] font-medium" style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, backgroundColor: colors.card, color: colors.ink }} data-atlas="joindre-ticket-malgre-ecart">
            Le joindre quand même
          </button>
          <button
            type="button"
            disabled={enCours || caseRefusee}
            onClick={() => {
              setEcart(null);
              setRangeSeul(true);
            }}
            className="min-h-[44px] w-full text-[15px] font-medium"
            style={{ color: colors.inkSoft }}
            data-atlas="ranger-sans-joindre"
          >
            Le ranger sans le joindre
          </button>
        </div>
      )}
      {/* À la place de l'écart, sous son doigt : le même choix que sur la feuille. */}
      {rangeSeul && (
        <div className="mt-2.5 rounded-xl px-[15px] pb-3.5 pt-[13px]" style={{ backgroundColor: colors.card }}>
          {payePar}
        </div>
      )}

      {/* Tout est là sauf lui : un bouton éteint sans raison ferait chercher. */}
      {complet && sansPaiement && (
        <p className="mt-2.5 text-center text-[13px]" style={{ color: colors.inkSoft }} data-atlas="paiement-a-dire">
          {PAIEMENT_A_DIRE}
        </p>
      )}

      <button
        type="button"
        onClick={() => enregistrer()}
        disabled={!armé}
        className="atlas-plein mt-3 w-full rounded-full py-[15px] text-[15px]"
        style={{ backgroundColor: colors.plein, color: colors.cream, fontFamily: font.display, opacity: armé ? 1 : 0.35 }}
        data-atlas="ajouter-aux-achats"
      >
        {enCours ? "Enregistrement…" : corriger || facture ? "Enregistrer" : "Ajouter aux achats"}
      </button>
      <button type="button" onClick={onFermer} className="mt-1.5 w-full rounded-full py-3 text-[14.5px]" style={{ color: colors.muted }}>
        Annuler
      </button>
    </BottomSheet>
  );
}

/** « a, b et c » : ce qui manque se lit comme une phrase. */
function enPhrase(liste: string[]): string {
  return liste.length < 2 ? liste.join("") : `${liste.slice(0, -1).join(", ")} et ${liste[liste.length - 1]}`;
}

/**
 * Deux choix sur une ligne, l'un coché d'avance : le véhicule, le repas.
 *
 * *Sa demande : « véhicule utilitaire coché direct, et un bouton à côté pour
 * noter VP si c'est le cas pour ce ticket »*. Pas un réglage : un geste par
 * ticket, là où il le fait.
 */
function EnDeux<T extends string>({
  libelle,
  marque,
  choix,
  valeur,
  onChoix,
}: {
  libelle: string;
  marque: string;
  choix: [T, string][];
  valeur: T;
  onChoix: (v: T) => void;
}) {
  return (
    <div className="px-[15px] pb-[13px] pt-[11px]" style={{ backgroundColor: colors.card }}>
      <span className="mb-2 block text-[13px]" style={{ color: colors.muted }}>
        {libelle}
      </span>
      <div className="flex rounded-full p-[3px]" style={{ border: `1px solid ${colors.line}` }} data-atlas={marque}>
        {choix.map(([v, mot]) => (
          <button
            key={v}
            type="button"
            aria-pressed={valeur === v}
            data-choix={v}
            onClick={() => onChoix(v)}
            className="flex min-h-[42px] flex-1 items-center justify-center gap-[7px] rounded-full px-2 py-2.5 text-[14px]"
            style={valeur === v ? { backgroundColor: colors.plein, color: colors.cream } : { color: colors.inkSoft }}
          >
            {valeur === v && (
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M3 8.5l3.2 3L13 4.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            {mot}
          </button>
        ))}
      </div>
    </div>
  );
}

function Ligne({ libelle, accent, children }: { libelle: string; accent?: boolean; children: React.ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-3 px-[15px] py-[13px]" style={{ backgroundColor: accent ? colors.rustTint : colors.card }}>
      <span className="flex-shrink-0 text-[13px]" style={{ color: accent ? colors.or : colors.muted }}>
        {libelle}
      </span>
      {children}
    </label>
  );
}
