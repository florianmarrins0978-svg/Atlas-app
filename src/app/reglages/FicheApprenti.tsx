"use client";

import { useRef, useState, useTransition } from "react";
import FichePhoto from "@/components/atlas/FichePhoto";
import Picto, { type NomPicto } from "@/components/atlas/reglages/Picto";
import Icone from "@/components/atlas/IconeTrait";
import { styleValeurReglage } from "@/components/atlas/reglages/LigneReglage";
import { colors, font, surPlein, voile } from "@/lib/design-tokens";
import { duJourAuJour, jourEtMois, jourNumerique, moisEnTitre } from "@/lib/jour";
import type { JourIso } from "@/lib/disponibilites";
import {
  ajouterDesPeriodes,
  basculerUnJour,
  fenetreDuCalendrierDEcole,
  joursDesPeriodes,
  jourOuvre,
  moisDuCalendrierDEcole,
  motDuLot,
  peintureDuJour,
  periodesDuLot,
  relirePeriodesDEcole,
  toucherLaLigne,
  toucherLeLot,
  variableEcole,
  variableTexteEcole,
  type PeintureDuJour,
  type PeriodeDEcole,
  type PeriodeEnAttente,
  type PeriodeSaisie,
} from "@/lib/jours-d-ecole";
import { grilleDuMois } from "@/lib/mois";
import { moisVoisin } from "@/lib/periode";
import { lireCalendrierEcoleAction, validerFicheApprentiAction } from "./actions";
import { enCapitale } from "@/lib/capitale";

type Resultat<T> = ({ ok: true } & T) | { ok: false; raison: string };

/**
 * LA FICHE D'UN APPRENTI — sa planche du 9 décembre 2026, choisie et codée le
 * même soir (`appli/soignee/apprentie-ecole.html`).
 *
 * La fiche de la photo (`FichePhoto`), avec sous son nom ses jours d'école :
 * « Par périodes » ou « Sur le calendrier » (sa demande du même soir, *« à la
 * place met choisir les jours sur le calendrier »*), deux façons de voir le
 * même brouillon. **« Du », « Au » et « Ajouter une période » ouvrent le mois
 * de « Sur le calendrier » sous la ligne** (sa planche du 25 décembre 2026,
 * `appli/soignee/ecole-du-au.html`, « A, plusieurs d'un coup ») : un seul
 * calendrier pour le début et la fin, comme un billet aller retour, et
 * plusieurs périodes d'un coup ; puis « Importer le calendrier de l'école » (*« soit en
 * l'important avec les fichiers, soit en le prenant en photo, un PDF ou
 * manuellement »*) ; et « Valider » (*« il faut que je puisse valider les
 * périodes »*). **Rien n'entre au planning avant « Valider »** ; « Annuler »,
 * la poignée et le voile jettent le brouillon.
 *
 * Les couleurs sont celles de l'apprenti, posées en variables par l'écran
 * (`variablesDesApprentis`) : sur Nuit et Sylve, elles s'éclaircissent.
 */
export default function FicheApprenti({
  rang,
  nom,
  photo,
  initialPeriodes,
  aujourdHui,
  alsaceMoselle,
  envoyer,
  retirer,
  onPhoto,
  onValide,
  onFermer,
}: {
  rang: number;
  /** Son nom tel qu'il est enregistré, vide s'il n'en a pas. */
  nom: string;
  photo: string | null;
  /** Ses périodes à venir, telles que la base les porte. */
  initialPeriodes: PeriodeDEcole[];
  aujourdHui: JourIso;
  alsaceMoselle: boolean;
  envoyer: (fichier: File) => Promise<Resultat<{ photo: string }>>;
  retirer: () => Promise<Resultat<object>>;
  onPhoto: (cle: string | null) => void;
  onValide: (r: { nom: string | null; periodes: PeriodeDEcole[]; chantiersLiberes: { id: string; nom: string }[] }) => void;
  onFermer: () => void;
}) {
  const [nomSaisi, setNomSaisi] = useState(nom);
  const [periodes, setPeriodes] = useState<PeriodeSaisie[]>(() => initialPeriodes.map((p) => ({ ...p })));
  const [vue, setVue] = useState<"periodes" | "calendrier">("periodes");
  const [mois, setMois] = useState(aujourdHui.slice(0, 7));
  const [refus, setRefus] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const [importer, setImporter] = useState(false);
  // Un seul mois ouvert à la fois : sous une ligne (ses deux dates), ou sous
  // « Ajouter une période » (le lot, qui attend « Ajouter »).
  const [ligneOuverte, setLigneOuverte] = useState<{ index: number; attend: "du" | "au" } | null>(null);
  const [lot, setLot] = useState<PeriodeEnAttente[] | null>(null);
  const dejaPris = joursDesPeriodes(periodes, alsaceMoselle);

  // **Le lot fait partie du brouillon** : ce qu'il a touché n'est jamais jeté
  // en silence. Tout geste qui referme le mois (une ligne, l'autre vue,
  // l'import, « Ajouter une période » retouché) le pose d'abord dans les
  // lignes, et « Valider » l'enregistre avec elles. Une ligne de trop se
  // retire par sa croix : on peut toujours revenir en arrière.
  function poserLeLot() {
    if (lot && lot.length) setPeriodes((cur) => ajouterDesPeriodes(cur, periodesDuLot(lot)));
    setLot(null);
  }

  function ouvrirLaLigne(touchee: number, quoi: "du" | "au") {
    const p = periodes[touchee];
    const attend = quoi === "au" && !p.premierJour ? "du" : quoi;
    let index = touchee;
    if (lot) {
      // Poser le lot range les lignes par date : la ligne touchée se retrouve par ses dates.
      const rangees = ajouterDesPeriodes(periodes, periodesDuLot(lot));
      index = rangees.findIndex((x) => x.premierJour === p.premierJour && x.dernierJour === p.dernierJour);
      setPeriodes(rangees);
      setLot(null);
    }
    if (ligneOuverte?.index === index && ligneOuverte.attend === attend) {
      setLigneOuverte(null);
      return;
    }
    setLigneOuverte({ index, attend });
    setMois(moisDuCalendrierDEcole(attend === "au" ? p.dernierJour || p.premierJour : p.premierJour, aujourdHui));
  }

  function toucherPourLaLigne(index: number, jour: JourIso) {
    if (!ligneOuverte) return;
    const r = toucherLaLigne(periodes[index], jour, ligneOuverte.attend);
    setPeriodes((cur) => cur.map((x, k) => (k === index ? r.periode : x)));
    setLigneOuverte(r.attend ? { index, attend: r.attend } : null);
  }

  function basculerLeLot() {
    setLigneOuverte(null);
    if (lot) poserLeLot();
    else {
      setLot([]);
      setMois(aujourdHui.slice(0, 7));
    }
  }

  function valider() {
    // La même règle que le serveur : un refus se dit tout de suite, sans aller-retour.
    const relues = relirePeriodesDEcole(ajouterDesPeriodes(periodes, periodesDuLot(lot ?? [])));
    if (!relues.ok) {
      setRefus(relues.raison);
      return;
    }
    setRefus(null);
    demarrer(async () => {
      const r = await validerFicheApprentiAction(rang, nomSaisi, relues.periodes);
      if (r.ok) onValide({ nom: r.nom, periodes: r.periodes, chantiersLiberes: r.chantiersLiberes });
      else setRefus(r.raison);
    });
  }

  function ajouterLues(lues: PeriodeDEcole[]) {
    setPeriodes((cur) => ajouterDesPeriodes(ajouterDesPeriodes(cur, periodesDuLot(lot ?? [])), lues));
    setLot(null);
    setLigneOuverte(null);
    setImporter(false);
  }

  return (
    <FichePhoto
      repli={rang}
      nom={`Salarié ${rang}`}
      photo={photo}
      envoyer={envoyer}
      retirer={retirer}
      onPhoto={onPhoto}
      onFermer={enCours ? () => undefined : onFermer}
      nomAEcrire={{ valeur: nomSaisi, onEcrire: setNomSaisi }}
      aLaPlace={importer ? { contenu: <ImportCalendrier rang={rang} onAjouter={ajouterLues} onRetour={() => setImporter(false)} />, onRefermer: () => setImporter(false) } : undefined}
    >
      <div data-atlas="jours-d-ecole" className="mt-5 w-full text-left">
        <p className="mb-2 mt-1 flex items-center gap-[7px] px-0.5 text-[15px] font-semibold" style={{ color: colors.inkSoft }}>
          <Carre rang={rang} taille={10} />
          À l&apos;école
        </p>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Comment choisir ses jours d'école">
          {(
            [
              ["periodes", "Par périodes"],
              ["calendrier", "Sur le calendrier"],
            ] as const
          ).map(([cle, mot]) => (
            <button
              key={cle}
              type="button"
              aria-pressed={vue === cle}
              data-atlas={`vue-${cle}`}
              onClick={() => {
                setVue(cle);
                setLigneOuverte(null);
                poserLeLot();
              }}
              className="min-h-[50px] rounded-full border-0 px-2.5 text-[15.5px] font-semibold"
              style={{
                fontFamily: font.body,
                backgroundColor: colors.card,
                color: colors.ink,
                boxShadow: vue === cle ? `inset 0 0 0 2px ${colors.rust}` : `inset 0 0 0 1px ${colors.line}`,
                transition: "box-shadow 180ms ease-out",
                WebkitTapHighlightColor: "transparent",
              }}
            >
              {mot}
            </button>
          ))}
        </div>

        {vue === "periodes" ? (
          <div className="mt-3">
            {periodes.map((p, i) => (
              <div key={i}>
                <LignePeriode
                  periode={p}
                  attend={ligneOuverte?.index === i ? ligneOuverte.attend : null}
                  onOuvrir={(quoi) => ouvrirLaLigne(i, quoi)}
                  onRetirer={() => {
                    setPeriodes((cur) => cur.filter((_, k) => k !== i));
                    setLigneOuverte(null);
                  }}
                />
                {ligneOuverte?.index === i ? (
                  <div className="pb-3">
                    <MoisDEcole
                      rang={rang}
                      mois={mois}
                      setMois={setMois}
                      aujourdHui={aujourdHui}
                      alsaceMoselle={alsaceMoselle}
                      peinture={(jour) => peintureDuJour(jour, [p], new Set(), alsaceMoselle)}
                      onToucher={(jour) => toucherPourLaLigne(i, jour)}
                    />
                  </div>
                ) : null}
              </div>
            ))}
            <LigneGeste dessin="plus" repere="ajouter-periode-ecole" onClick={basculerLeLot}>
              Ajouter une période
            </LigneGeste>
            {lot ? (
              <div className="pb-3 pt-1" data-atlas="lot-de-periodes">
                <MoisDEcole
                  rang={rang}
                  mois={mois}
                  setMois={setMois}
                  aujourdHui={aujourdHui}
                  alsaceMoselle={alsaceMoselle}
                  peinture={(jour) => peintureDuJour(jour, lot, dejaPris, alsaceMoselle)}
                  onToucher={(jour) => setLot((cur) => toucherLeLot(cur ?? [], jour, dejaPris))}
                />
                <button
                  type="button"
                  data-atlas="ajouter-les-periodes"
                  onClick={poserLeLot}
                  className="mt-3 flex min-h-[52px] w-full items-center justify-center rounded-full border-0 text-[16px] font-semibold"
                  style={{
                    fontFamily: font.body,
                    backgroundColor: colors.card,
                    color: colors.ink,
                    boxShadow: `inset 0 0 0 2px ${colors.rust}`,
                    WebkitTapHighlightColor: "transparent",
                  }}
                >
                  {motDuLot(lot)}
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="mt-3 pb-3">
            <MoisDEcole
              rang={rang}
              mois={mois}
              setMois={setMois}
              aujourdHui={aujourdHui}
              alsaceMoselle={alsaceMoselle}
              peinture={(jour) => peintureDuJour(jour, [], dejaPris, alsaceMoselle)}
              onToucher={(jour) => setPeriodes((cur) => basculerUnJour(cur, jour, alsaceMoselle))}
            />
          </div>
        )}

        <LigneGeste dessin="document" repere="importer-calendrier-ecole" onClick={() => setImporter(true)}>
          Importer le calendrier de l&apos;école
        </LigneGeste>

        {refus ? (
          <p role="alert" className="mt-3 px-0.5 text-[14px] leading-[1.5]" style={{ color: colors.alert }} data-atlas="refus-jours-d-ecole">
            {refus}
          </p>
        ) : null}
        <button
          type="button"
          data-atlas="valider-fiche-apprenti"
          disabled={enCours}
          onClick={valider}
          className="atlas-plein mt-5 flex min-h-[56px] w-full items-center justify-center rounded-full text-[17px] font-semibold"
          style={{ backgroundColor: colors.plein, color: surPlein }}
        >
          {enCours ? "Un instant…" : "Valider"}
        </button>
        <span aria-hidden className="mt-6 block h-px w-full" style={{ backgroundColor: colors.line }} />
      </div>
    </FichePhoto>
  );
}

/** Le petit carré de sa couleur, celui de la légende du férié. */
function Carre({ rang, taille }: { rang: number; taille: number }) {
  return (
    <i
      aria-hidden
      className="block flex-shrink-0"
      style={{ width: taille, height: taille, borderRadius: 3, background: `var(${variableEcole(rang)})` }}
    />
  );
}

/** Une ligne de geste en or, sous son filet : « Ajouter une période », « Importer… ». */
function LigneGeste({
  dessin,
  repere,
  onClick,
  children,
}: {
  dessin: NomPicto;
  repere: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <span aria-hidden className="absolute inset-x-0 top-0 h-px" style={{ backgroundColor: colors.line }} />
      <button
        type="button"
        data-atlas={repere}
        onClick={onClick}
        className="inline-flex min-h-[52px] items-center gap-2 border-0 bg-transparent px-0.5 text-[16px] font-semibold"
        style={{ color: colors.or }}
      >
        <Picto nom={dessin} taille={20} />
        {children}
      </button>
    </div>
  );
}

/**
 * « Du », « Au », et la croix qui la retire : les dates d'une période, au pixel
 * près. Chaque date ouvre le mois sous la ligne (`toucherLaLigne`) ; celle
 * qu'on attend se souligne d'or.
 */
function LignePeriode({
  periode,
  attend,
  onOuvrir,
  onRetirer,
}: {
  periode: PeriodeSaisie;
  attend: "du" | "au" | null;
  onOuvrir: (quoi: "du" | "au") => void;
  onRetirer: () => void;
}) {
  const date = (quoi: "du" | "au", mot: string, libelle: string, valeur: string) => (
    <div className="block min-w-0">
      <span className="block text-[14px] font-semibold" style={{ color: colors.inkSoft }}>
        {mot}
      </span>
      <button
        type="button"
        aria-label={libelle}
        aria-expanded={attend === quoi}
        data-atlas={`date-${quoi}-ecole`}
        onClick={() => onOuvrir(quoi)}
        className="mt-[3px] block min-h-[27px] text-left"
        style={{
          ...styleValeurReglage,
          color: valeur ? colors.ink : colors.muted,
          boxShadow: attend === quoi ? `0 2px 0 ${colors.or}` : "none",
        }}
      >
        {valeur ? jourNumerique(valeur) : "jj/mm/aaaa"}
      </button>
    </div>
  );
  return (
    <div className="relative grid items-end gap-[14px] py-3.5" style={{ gridTemplateColumns: "1fr 1fr 44px" }} data-atlas="periode-ecole">
      <span aria-hidden className="absolute inset-x-0 top-0 h-px" style={{ backgroundColor: colors.line }} />
      {date("du", "Du", "Premier jour d'école", periode.premierJour)}
      {date("au", "Au", "Dernier jour d'école", periode.dernierJour)}
      <button
        type="button"
        aria-label="Retirer cette période"
        onClick={onRetirer}
        className="grid h-11 w-11 place-items-center rounded-full"
        style={{ color: colors.muted }}
      >
        <Picto nom="croix" taille={20} />
      </button>
    </div>
  );
}

const JOURS_COURTS = ["L", "M", "M", "J", "V", "S", "D"];

/**
 * Le mois où il touche ses jours. L'en-tête est celui du mois de
 * « Jours travaillés » ; la grille, celle du calendrier de l'appli. Le même
 * mois sert les trois gestes : « Sur le calendrier » (un jour à la fois,
 * `basculerUnJour`), les dates d'une ligne (`toucherLaLigne`) et le lot
 * d'« Ajouter une période » (`toucherLeLot`) ; chacun dit comment peindre une
 * case (`peintureDuJour`) et ce que fait un toucher.
 *
 * **Ce qui ne se touche pas** : le week-end, le férié, et les jours passés (la
 * fiche ne tient que ses jours à venir ; un jour passé ajouté ici partirait
 * dans une période qu'elle ne montrerait plus). Douze mois devant soi : une
 * année d'apprentissage.
 */
function MoisDEcole({
  rang,
  mois,
  setMois,
  aujourdHui,
  alsaceMoselle,
  peinture,
  onToucher,
}: {
  rang: number;
  mois: string;
  setMois: (m: string) => void;
  aujourdHui: JourIso;
  alsaceMoselle: boolean;
  peinture: (jour: JourIso) => PeintureDuJour;
  onToucher: (jour: JourIso) => void;
}) {
  const { premierMois, dernierMois } = fenetreDuCalendrierDEcole(aujourdHui);
  const [a, m] = mois.split("-").map(Number);

  const fleche = (sens: -1 | 1) => {
    const bord = sens === -1 ? mois <= premierMois : mois >= dernierMois;
    return (
      <button
        type="button"
        aria-label={sens === -1 ? "Le mois d’avant" : "Le mois d’après"}
        data-atlas={sens === -1 ? "mois-ecole-avant" : "mois-ecole-apres"}
        disabled={bord}
        onClick={() => setMois(moisVoisin(mois, sens))}
        className="grid h-14 w-14 flex-none place-items-center rounded-full"
        style={{ color: bord ? voile(colors.or, 0.28) : colors.or }}
      >
        <Icone nom={sens === -1 ? "retour" : "suivant"} taille={26} epaisseur={2} />
      </button>
    );
  };

  return (
    <>
      <div className="flex items-center justify-between gap-2 rounded-[22px] p-1.5" style={{ backgroundColor: colors.card }}>
        {fleche(-1)}
        <span className="text-center text-[26px] leading-[1.1]" style={{ fontFamily: font.display, color: colors.ink }}>
          {moisEnTitre(mois)}
        </span>
        {fleche(1)}
      </div>
      <div className="mt-3 grid select-none grid-cols-7 gap-1 text-center" style={{ color: colors.ink }} data-atlas="grille-jours-d-ecole">
        {JOURS_COURTS.map((j, i) => (
          <span key={i} aria-hidden className="pb-1 text-[11px] uppercase opacity-45">
            {j}
          </span>
        ))}
        {grilleDuMois(a, m - 1).map(({ jour, numero, horsMois }) => {
          const duMois = !horsMois;
          const touchable = duMois && jourOuvre(jour, alsaceMoselle) && jour >= aujourdHui;
          const teinte = duMois ? peinture(jour) : null;
          const pris = teinte === "pris" || teinte === "bout";
          const fond = `var(${variableEcole(rang)})`;
          const texte = `var(${variableTexteEcole(rang)})`;
          return (
            <button
              key={jour}
              type="button"
              data-jour-ecole={jour}
              data-peinture={teinte ?? undefined}
              aria-pressed={teinte !== null}
              aria-hidden={duMois ? undefined : true}
              aria-label={duMois ? jourEtMois(jour) : undefined}
              disabled={!touchable}
              onClick={() => onToucher(jour)}
              className="flex h-11 items-center justify-center rounded-full text-[15px] transition-colors"
              style={
                !duMois
                  ? { opacity: 0.18 }
                  : pris
                    ? {
                        backgroundColor: fond,
                        color: texte,
                        fontWeight: 600,
                        opacity: touchable ? 1 : 0.6,
                        // Un bout de la période qu'on choisit se cercle : l'aller et le retour.
                        boxShadow: teinte === "bout" ? `inset 0 0 0 2px ${texte}` : undefined,
                      }
                    : teinte === "entre"
                      ? { backgroundColor: voile(fond, 0.55), color: texte }
                      : !touchable
                      ? { opacity: 0.22 }
                      : jour === aujourdHui
                        ? { boxShadow: `inset 0 0 0 1.5px ${colors.or}`, fontWeight: 600 }
                        : { backgroundColor: voile(colors.ink, 0.035) }
              }
            >
              {numero}
            </button>
          );
        })}
      </div>
    </>
  );
}

/**
 * L'IMPORT DU CALENDRIER DU CFA, dans la même feuille : la feuille d'ajout
 * de document des véhicules (titre en serif, trois sources dans une plage),
 * puis « Cause lit le document », puis ce qu'il a lu, à vérifier. Rien
 * n'entre dans les dates avant « Valider », et celles-ci attendent encore le
 * « Valider » de la fiche.
 */
function ImportCalendrier({
  rang,
  onAjouter,
  onRetour,
}: {
  rang: number;
  onAjouter: (periodes: PeriodeDEcole[]) => void;
  onRetour: () => void;
}) {
  const [enCours, demarrer] = useTransition();
  const [lues, setLues] = useState<PeriodeDEcole[] | null>(null);
  const [refus, setRefus] = useState<string | null>(null);
  const phototheque = useRef<HTMLInputElement>(null);
  const appareil = useRef<HTMLInputElement>(null);
  const fichiers = useRef<HTMLInputElement>(null);

  const envoyer = (f: File | undefined) => {
    if (!f) return;
    setRefus(null);
    const formulaire = new FormData();
    formulaire.append("fichier", f);
    demarrer(async () => {
      const r = await lireCalendrierEcoleAction(formulaire);
      if (r.ok) setLues(r.periodes);
      else setRefus(r.raison);
    });
  };

  const champ = (ref: React.RefObject<HTMLInputElement | null>, accept: string, capture?: "environment") => (
    <input
      ref={ref}
      type="file"
      accept={accept}
      capture={capture}
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        envoyer(f);
      }}
    />
  );
  const titre = (texte: string) => (
    <p className="mt-1.5 text-[26px] leading-[1.15]" style={{ fontFamily: font.display, color: colors.ink }}>
      {texte}
    </p>
  );
  const sous = (texte: string) => (
    <p className="mb-3.5 mt-2 text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }}>
      {texte}
    </p>
  );
  const annuler = (
    <button
      type="button"
      onClick={onRetour}
      disabled={enCours}
      className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-full text-[16px] font-semibold"
      style={{ color: colors.inkSoft }}
    >
      Annuler
    </button>
  );

  return (
    <div data-atlas="import-calendrier-ecole">
      {champ(phototheque, "image/jpeg,image/png")}
      {champ(appareil, "image/jpeg,image/png", "environment")}
      {champ(fichiers, "application/pdf,image/jpeg,image/png")}

      {enCours ? (
        <p className="flex flex-col items-center pb-9 pt-7 text-center text-[16px]" style={{ color: colors.inkSoft }} data-atlas="lecture-en-cours">
          <span className="mb-3 motion-safe:animate-spin [animation-duration:1.4s]" style={{ color: colors.or }}>
            <Picto nom="etincelle" taille={34} />
          </span>
          Cause lit le document
        </p>
      ) : lues ? (
        <>
          {titre(lues.length ? `Cause a lu ${lues.length} ${lues.length > 1 ? "périodes" : "période"}` : "Aucune période gardée")}
          {sous("Vérifiez-les avant de valider.")}
          <div className="overflow-hidden rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }} data-atlas="periodes-lues">
            {lues.map((p, i) => (
              <div key={`${p.premierJour}${p.dernierJour}`} className="relative flex min-h-[60px] w-full items-center gap-3.5 px-0.5 text-[17px]" style={{ color: colors.ink }}>
                <span aria-hidden className="absolute inset-x-0 -top-px h-px" style={{ backgroundColor: colors.line }} />
                <Carre rang={rang} taille={12} />
                <span className="min-w-0 flex-1">{phraseDUnePeriode(p)}</span>
                <button
                  type="button"
                  aria-label="Écarter cette période"
                  onClick={() => setLues((cur) => (cur ?? []).filter((_, k) => k !== i))}
                  className="-mr-2.5 grid h-11 w-11 place-items-center rounded-full"
                  style={{ color: colors.muted }}
                >
                  <Picto nom="croix" taille={20} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            data-atlas="ajouter-periodes-lues"
            disabled={lues.length === 0}
            onClick={() => onAjouter(lues)}
            className="atlas-plein mt-6 flex min-h-[56px] w-full items-center justify-center rounded-full text-[17px] font-semibold disabled:opacity-40"
            style={{ backgroundColor: colors.plein, color: surPlein }}
          >
            Valider
          </button>
          {annuler}
        </>
      ) : (
        <>
          {titre("Ajoutez le calendrier de l’école")}
          {sous("Cause y lit ses jours d’école.")}
          <div className="overflow-hidden rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }}>
            <LigneSource dessin="photo" onClick={() => phototheque.current?.click()}>
              Photothèque
            </LigneSource>
            <LigneSource dessin="scanner" onClick={() => appareil.current?.click()}>
              Prendre une photo
            </LigneSource>
            <LigneSource dessin="document" onClick={() => fichiers.current?.click()}>
              Choisir un fichier
            </LigneSource>
          </div>
          {annuler}
        </>
      )}

      {refus && (
        <p role="alert" className="mt-3 text-[14px] leading-[1.5]" style={{ color: colors.alert }} data-atlas="refus-calendrier-ecole">
          {refus}
        </p>
      )}
    </div>
  );
}

/** « Du 14 au 18 décembre », « Le 9 janvier ». */
function phraseDUnePeriode(p: PeriodeDEcole): string {
  const t = duJourAuJour(p.premierJour, p.dernierJour);
  return enCapitale(t);
}

/** Une source : une ligne de la plage, 60 px sous le doigt, comme la feuille des véhicules. */
function LigneSource({ dessin, onClick, children }: { dessin: NomPicto; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex min-h-[60px] w-full items-center gap-3.5 px-0.5 text-left text-[17px]"
      style={{ color: colors.ink }}
    >
      <span aria-hidden className="absolute inset-x-0 -top-px h-px" style={{ backgroundColor: colors.line }} />
      <span style={{ color: colors.or }}>
        <Picto nom={dessin} />
      </span>
      {children}
    </button>
  );
}
