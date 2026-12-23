"use client";

import { useState, type ReactNode } from "react";
import { colors, font, surPlein } from "@/lib/design-tokens";
import { COULEUR_CATEGORIE } from "@/lib/couleurs-comptable";
import { montantSaisi, tvaDuTotal } from "@/lib/achat-tva";
import { compteDeLaLigneSeule, type ChoixDeCategorie, type CleCompta, type ComptesDeLEntreprise } from "@/lib/categories-comptables";
import { lireLeFournisseur, lireLeMontant, type CorrectionDemandee, type MontantACorriger } from "@/lib/corriger-une-ligne";
import BottomSheet from "@/components/atlas/BottomSheet";
import ChampChiffre from "@/components/atlas/ChampChiffre";
import FeuilleDesCategories from "@/components/atlas/FeuilleDesCategories";
import FeuilleDuNumero from "@/components/atlas/FeuilleDuNumero";
import Icone from "@/components/atlas/IconeTrait";
import type { CorrectionAffichee, LigneAVerifier } from "./Verification";

/**
 * ELLE CORRIGE UNE LIGNE D'UN APPUI (sa demande du 23 décembre 2026 : *« elle
 * peut cliquer sur les lignes pour modifier les intitulés ou les chiffres »*),
 * dessin A de `appli/soignee/la-comptable-corrige.html` : un crayon au bout de
 * ce qui se change, et là seulement. Ce qui se change sort des règles que le
 * serveur relit (`ceQuiSeCorrige`) : l'écran n'en décide pas.
 */

/** Ce qu'elle est en train de changer : une case au bas de la pièce, ou une feuille. */
export type CorrectionEnCours = { quoi: "montant" | "fournisseur" | "categorie" | "compte" } | { quoi: "retenir"; cle: CleCompta } | null;

/** Les deux boutons d'un bas de pièce : Valider et Rejeter, Enregistrer et Annuler. */
export const BOUTON_DU_BAS = "min-h-[50px] min-w-0 flex-1 basis-0 rounded-full px-2 text-center text-[15.5px] font-semibold disabled:opacity-60";
export const BOUTON_CREUX = { boxShadow: `inset 0 0 0 1.5px ${colors.line}`, backgroundColor: colors.card, color: colors.ink };
const PLEIN = { backgroundColor: colors.plein, color: surPlein };

/** La ligne en haut de sa pièce : ce qu'elle dit, et un crayon où ça se corrige. */
export function CarteDeLaLigne({ ligne: l, corriger }: { ligne: LigneAVerifier; corriger: (c: CorrectionEnCours) => void }) {
  const { fournisseur, montant, categorie, compte } = l.seCorrige;
  const tva = l.tva && (
    <>
      dont TVA <span className="tabular-nums">{l.tva}</span>
      {l.pourquoiMoinsDeTva && <span className="block text-[13.5px]" style={{ color: colors.inkSoft }}>{l.pourquoiMoinsDeTva}</span>}
    </>
  );
  // Payé par la banque, le libellé et le montant sont les siens : ce que dit sa pièce se corrige sur ses rangées à elle.
  const aLaBanque = !l.parSaPiece;
  const toucher = (quoi: "montant" | "fournisseur" | "categorie" | "compte", oui: boolean) => (oui ? () => corriger({ quoi }) : null);
  return (
    <div className="rounded-xl px-4 py-1" style={{ backgroundColor: colors.cream }} data-atlas="carte-de-la-ligne">
      <Rang toucher={toucher("fournisseur", !aLaBanque && fournisseur !== null)} atlas="corriger-fournisseur">
        <span className="block text-[15px] font-semibold [overflow-wrap:anywhere]">{l.libelle}</span>
        <span className="mt-1 block text-[13.5px]" style={{ color: colors.inkSoft }}>
          {/* Un achat entré par sa pièce n'est pas passé par la banque : son nom dit comment il a été payé. */}
          {l.jourLong}
          {aLaBanque ? " à la banque" : ""}
        </span>
      </Rang>
      <Rang toucher={toucher("montant", !aLaBanque && montant !== null)} atlas="corriger-montant" haut>
        <span className="block text-[26px] leading-[1.1] tabular-nums" style={{ fontFamily: font.display, color: l.sens === "entree" ? colors.montantEntree : colors.montantSortie }}>
          {l.montant}
        </span>
        {!aLaBanque && tva && (
          <span className="mt-1 block text-[13.5px]" style={{ color: colors.inkSoft }}>
            {tva}
          </span>
        )}
      </Rang>
      {aLaBanque && fournisseur !== null && (
        <Rang toucher={toucher("fournisseur", true)} atlas="corriger-fournisseur" haut>
          <span className="block text-[15px] [overflow-wrap:anywhere]">Sa pièce, {fournisseur}</span>
        </Rang>
      )}
      {aLaBanque && (tva || montant !== null) && (
        <Rang toucher={toucher("montant", montant !== null)} atlas="corriger-montant" haut>
          <span className="block text-[15px]">{tva || "Son total"}</span>
        </Rang>
      )}
      <Rang toucher={toucher("categorie", categorie)} atlas="corriger-categorie" haut>
        <span className="flex items-center gap-2 text-[15px] font-semibold">
          <i className="h-2.5 w-2.5 flex-none rounded-full" style={{ backgroundColor: COULEUR_CATEGORIE[l.compte.couleur] }} />
          {l.compte.nom}
        </span>
      </Rang>
      <Rang toucher={toucher("compte", compte)} atlas="corriger-compte" haut>
        <span className="block text-[14.5px] tabular-nums">
          {l.compte.numero}, {l.compte.intitule}
        </span>
      </Rang>
    </div>
  );
}

function Rang({ toucher, atlas, haut = false, children }: { toucher: (() => void) | null; atlas: string; haut?: boolean; children: ReactNode }) {
  const forme = "flex min-h-[52px] w-full items-center gap-3 py-2 text-left";
  const trait = haut ? { borderTop: `1px solid ${colors.line}` } : undefined;
  const dedans = <span className="min-w-0 flex-1">{children}</span>;
  if (!toucher) {
    return (
      <div className={forme} style={trait}>
        {dedans}
      </div>
    );
  }
  return (
    <button type="button" onClick={toucher} className={forme} style={trait} data-atlas={atlas}>
      {dedans}
      <span className="inline-flex flex-none" style={{ color: colors.or }}>
        <Icone nom="crayon" taille={17} />
      </span>
    </button>
  );
}

/** Ce qui a été corrigé sous la carte, où cela s'écrit, et le geste qui le défait. */
export function CeQuiAEteCorrige({ correction: c, enCours, remettre, dire }: { correction: CorrectionAffichee; enCours: boolean; remettre: () => void; dire: (ailleurs: boolean) => void }) {
  return (
    <div className="mt-3" data-atlas="correction-de-la-ligne">
      <p className="text-[14.5px] font-semibold leading-[1.45]" style={{ color: colors.montantEntree }}>
        {c.phrase}
      </p>
      <OuCelaSEcrit correction={c} enCours={enCours} dire={dire} />
      {c.parElle && (
        <button type="button" disabled={enCours} onClick={remettre} className="min-h-[44px] text-[15px] font-semibold disabled:opacity-60" style={{ color: colors.orTexte }} data-atlas="remettre-comme-avant">
          Remettre comme avant
        </button>
      )}
    </div>
  );
}

/**
 * Son logiciel a déjà le dossier : la correction part dans le suivant, ou elle
 * l'a faite chez elle et Cause ne l'écrit pas une seconde fois. Une fois ce
 * dossier-là arrêté, il ne reste qu'à lire où elle est.
 */
export function OuCelaSEcrit({ correction: { ou, auChoix }, enCours, dire }: { correction: Pick<CorrectionAffichee, "ou" | "auChoix">; enCours: boolean; dire: (ailleurs: boolean) => void }) {
  if (ou === "arrete") return null;
  if (!auChoix) {
    return (
      <p className="mt-1 text-[14px]" style={{ color: colors.inkSoft }}>
        {ou === "ailleurs" ? "Faite dans votre logiciel." : "Écrite au dossier suivant."}
      </p>
    );
  }
  const choix = (ailleurs: boolean, mot: string, atlas: string) => {
    const oui = (ou === "ailleurs") === ailleurs;
    return (
      <button
        type="button"
        aria-pressed={oui}
        disabled={enCours}
        onClick={() => !oui && dire(ailleurs)}
        className="min-h-[44px] rounded-full px-4 text-[14.5px] font-semibold"
        style={{ boxShadow: `inset 0 0 0 1px ${oui ? colors.ink : colors.line}`, backgroundColor: oui ? colors.ink : "transparent", color: oui ? colors.cream : colors.inkSoft }}
        data-atlas={atlas}
      >
        {mot}
      </button>
    );
  };
  return (
    <div className="my-2 flex flex-wrap gap-2" role="group" aria-label="Où la correction s'écrit">
      {choix(false, "Écrire au dossier suivant", "ecrire-au-suivant")}
      {choix(true, "Déjà fait dans mon logiciel", "deja-fait")}
    </div>
  );
}

/** Le bas de la pièce pendant qu'elle corrige : la case, ou « Toujours pour ce fournisseur ». `null` : une feuille est ouverte, ses boutons restent. */
export function BasDeLaCorrection({ ligne, choix, quoi, enCours, envoyer, fermer }: { ligne: LigneAVerifier; choix: readonly ChoixDeCategorie[]; quoi: CorrectionEnCours; enCours: boolean; envoyer: (c: CorrectionDemandee) => void; fermer: () => void }) {
  if (quoi?.quoi === "montant" && ligne.seCorrige.montant) {
    return <SaisieDuMontant montant={ligne.seCorrige.montant} montantDeLaLigne={ligne.montantBrut} enCours={enCours} enregistrer={(total, tva) => envoyer({ quoi: "montant", total, tva })} fermer={fermer} />;
  }
  if (quoi?.quoi === "fournisseur") {
    return <SaisieDuFournisseur nom={ligne.seCorrige.fournisseur ?? ""} enCours={enCours} enregistrer={(nom) => envoyer({ quoi: "fournisseur", nom })} fermer={fermer} />;
  }
  if (quoi?.quoi === "retenir") {
    const { cle } = quoi;
    const choisie = choix.find((c) => c.cle === cle);
    const large = "flex min-h-[52px] w-full items-center justify-center rounded-full px-5 text-[16px] font-semibold disabled:opacity-60";
    return (
      <div data-atlas="retenir-la-categorie">
        <p className="mb-3 text-[17px]" style={{ fontFamily: font.display }}>
          {choisie?.nom}, {choisie?.numero}
        </p>
        <div className="grid gap-2">
          <button type="button" disabled={enCours} onClick={() => envoyer({ quoi: "categorie", cle, toujours: true })} className={large} style={PLEIN} data-atlas="toujours">
            Toujours pour {ligne.seCorrige.toujoursPour}
          </button>
          <button type="button" disabled={enCours} onClick={() => envoyer({ quoi: "categorie", cle, toujours: false })} className={large} style={BOUTON_CREUX} data-atlas="cette-fois">
            Cette fois
          </button>
          <button type="button" onClick={fermer} className="min-h-[48px] w-full text-[15.5px] font-semibold" style={{ color: colors.inkSoft }}>
            Annuler
          </button>
        </div>
      </div>
    );
  }
  return null;
}

const CASE = "mt-1.5 block min-h-[50px] w-full rounded-xl px-3 text-[17px] font-semibold tabular-nums outline-none";
const FOND_DE_LA_CASE = { boxShadow: `inset 0 0 0 1.5px ${colors.line}`, backgroundColor: colors.cream, color: colors.ink };

/** Le total et sa TVA, la photo au-dessus : la TVA suit le total tant qu'elle n'est pas tapée. */
function SaisieDuMontant({ montant: m, montantDeLaLigne, enCours, enregistrer, fermer }: { montant: MontantACorriger; montantDeLaLigne: string; enCours: boolean; enregistrer: (total: string, tva: string) => void; fermer: () => void }) {
  const [total, setTotal] = useState(m.total?.toFixed(2) ?? "");
  const [tva, setTva] = useState(m.tva?.toFixed(2) ?? "");
  const [tapee, setTapee] = useState(false);
  const lu = lireLeMontant({ total, tva }, m, montantDeLaLigne);
  const [refuse, setRefuse] = useState(false);

  function changerLeTotal(v: string) {
    setTotal(v);
    if (tapee || !m.regle) return;
    const n = montantSaisi(v);
    setTva(n ? tvaDuTotal(n, m.regle).comptee.toFixed(2) : "");
  }
  return (
    <div data-atlas="saisie-du-montant">
      <div className={m.total !== null && m.tva !== null ? "grid grid-cols-2 gap-2.5" : ""}>
        {m.total !== null && (
          <label className="block text-[14px] font-semibold" style={{ color: colors.inkSoft }}>
            Total TTC
            <ChampChiffre valeur={total} onChange={changerLeTotal} largeurMinimum={null} autoFocus onFocus={(e) => e.currentTarget.select()} autoComplete="off" className={CASE} style={FOND_DE_LA_CASE} data-atlas="total-corrige" />
          </label>
        )}
        {m.tva !== null && (
          <label className="block text-[14px] font-semibold" style={{ color: colors.inkSoft }}>
            dont TVA
            <ChampChiffre
              valeur={tva}
              onChange={(v) => {
                setTva(v);
                setTapee(true);
              }}
              largeurMinimum={null}
              autoFocus={m.total === null}
              onFocus={(e) => e.currentTarget.select()}
              autoComplete="off"
              className={CASE}
              style={FOND_DE_LA_CASE}
              data-atlas="tva-corrigee"
            />
          </label>
        )}
      </div>
      {refuse && !lu.ok && <Refus raison={lu.raison} />}
      <DeuxBoutons enCours={enCours} enregistrer={() => (lu.ok ? enregistrer(total, tva) : setRefuse(true))} fermer={fermer} />
    </div>
  );
}

function SaisieDuFournisseur({ nom: depart, enCours, enregistrer, fermer }: { nom: string; enCours: boolean; enregistrer: (nom: string) => void; fermer: () => void }) {
  const [nom, setNom] = useState(depart);
  const [refuse, setRefuse] = useState(false);
  const lu = lireLeFournisseur(nom);
  return (
    <div data-atlas="saisie-du-fournisseur">
      <label className="block text-[14px] font-semibold" style={{ color: colors.inkSoft }}>
        Fournisseur
        <input value={nom} onChange={(e) => setNom(e.target.value)} autoFocus onFocus={(e) => e.currentTarget.select()} autoComplete="off" maxLength={120} className={CASE} style={FOND_DE_LA_CASE} data-atlas="fournisseur-corrige" />
      </label>
      {refuse && !lu.ok && <Refus raison={lu.raison} />}
      <DeuxBoutons enCours={enCours} enregistrer={() => (lu.ok ? enregistrer(lu.valeur) : setRefuse(true))} fermer={fermer} />
    </div>
  );
}

const Refus = ({ raison }: { raison: string }) => (
  <p role="alert" className="mt-2.5 text-[14px] font-semibold" style={{ color: colors.montantSortie }}>
    {raison}
  </p>
);

const DeuxBoutons = ({ enCours, enregistrer, fermer }: { enCours: boolean; enregistrer: () => void; fermer: () => void }) => (
  <div className="mt-3 flex gap-2">
    <button type="button" disabled={enCours} onClick={enregistrer} className={BOUTON_DU_BAS} style={PLEIN} data-atlas="enregistrer-la-correction">
      Enregistrer
    </button>
    <button type="button" onClick={fermer} className={BOUTON_DU_BAS} style={BOUTON_CREUX}>
      Annuler
    </button>
  </div>
);

/** Les deux feuilles d'une correction : les catégories, et le compte de la sienne. */
export function FeuillesDeLaCorrection({
  ligne,
  comptes,
  choix,
  quoi,
  enCours,
  refus,
  corriger,
  envoyer,
}: {
  ligne: LigneAVerifier;
  comptes: ComptesDeLEntreprise;
  choix: readonly ChoixDeCategorie[];
  quoi: CorrectionEnCours;
  enCours: boolean;
  refus: string | null;
  corriger: (c: CorrectionEnCours) => void;
  envoyer: (c: CorrectionDemandee) => void;
}) {
  const fermer = () => corriger(null);
  function choisir(cle: CleCompta) {
    if (cle === ligne.compte.cle) return fermer();
    // Sans fournisseur, il n'y a personne pour qui la retenir.
    if (ligne.seCorrige.toujoursPour === null) return envoyer({ quoi: "categorie", cle, toujours: false });
    corriger({ quoi: "retenir", cle });
  }
  return (
    <>
      <BottomSheet open={quoi?.quoi === "categorie"} onBackdropClick={fermer}>
        <FeuilleDesCategories titre={ligne.libelle} sous={`${ligne.jourLong}, ${ligne.montant}`} choix={choix} prise={ligne.compte.cle} enCours={enCours} refus={refus} choisir={choisir} fermer={fermer} />
      </BottomSheet>
      <BottomSheet open={quoi?.quoi === "compte"} onBackdropClick={fermer}>
        <FeuilleDuNumero
          cle={ligne.compte.cle}
          comptes={comptes}
          porte={ligne.compte}
          dit={compteDeLaLigneSeule(ligne.compte.cle) ? "Le vôtre vaut pour tout ce qui est rangé ici, les prochains dossiers compris." : "Le vôtre vaut pour les prochains dossiers."}
          avis={false}
          enCours={enCours}
          refus={refus}
          enregistrer={(numero, intitule) => envoyer({ quoi: "compte", numero, intitule })}
        />
      </BottomSheet>
    </>
  );
}
