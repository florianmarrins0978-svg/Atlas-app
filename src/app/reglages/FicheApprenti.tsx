"use client";

import { useRef, useState, useTransition } from "react";
import FichePhoto from "@/components/atlas/FichePhoto";
import Picto, { type NomPicto } from "@/components/atlas/reglages/Picto";
import Icone from "@/components/atlas/IconeTrait";
import { styleValeurReglage } from "@/components/atlas/reglages/LigneReglage";
import { colors, font, surPlein, voile } from "@/lib/design-tokens";
import { libelleAbsence } from "@/lib/absences-equipe";
import type { JourIso } from "@/lib/disponibilites";
import {
  basculerUnJour,
  joursDesPeriodes,
  jourOuvre,
  relirePeriodesDEcole,
  variableEcole,
  variableTexteEcole,
  type PeriodeDEcole,
  type PeriodeSaisie,
} from "@/lib/jours-d-ecole";
import { lireCalendrierEcoleAction, validerFicheApprentiAction } from "./actions";

type Resultat<T> = ({ ok: true } & T) | { ok: false; raison: string };

/**
 * LA FICHE D'UN APPRENTI — sa planche du 9 décembre 2026, choisie et codée le
 * même soir (`appli/soignee/apprentie-ecole.html`).
 *
 * La fiche de la photo (`FichePhoto`), avec sous son nom ses jours d'école :
 * « Par périodes » ou « Sur le calendrier » (sa demande du même soir, *« à la
 * place met choisir les jours sur le calendrier »*), deux façons de voir le
 * même brouillon ; puis « Importer le calendrier de l'école » (*« soit en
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

  function valider() {
    // La même règle que le serveur : un refus se dit tout de suite, sans aller-retour.
    const relues = relirePeriodesDEcole(periodes);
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
    // Celles déjà saisies ne se doublent pas ; elles attendent « Valider ».
    const deja = new Set(periodes.map((p) => `${p.premierJour}|${p.dernierJour}`));
    const neuves = lues.filter((p) => !deja.has(`${p.premierJour}|${p.dernierJour}`));
    setPeriodes((cur) => [...cur, ...neuves.map((p) => ({ ...p }))].sort((a, b) => ((a.premierJour || "9") < (b.premierJour || "9") ? -1 : 1)));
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
              onClick={() => setVue(cle)}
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
              <LignePeriode
                key={i}
                periode={p}
                onChanger={(nouvelle) => setPeriodes((cur) => cur.map((x, k) => (k === i ? nouvelle : x)))}
                onRetirer={() => setPeriodes((cur) => cur.filter((_, k) => k !== i))}
              />
            ))}
            <LigneGeste dessin="plus" repere="ajouter-periode-ecole" onClick={() => setPeriodes((cur) => [...cur, { premierJour: "", dernierJour: "" }])}>
              Ajouter une période
            </LigneGeste>
          </div>
        ) : (
          <div className="mt-3 pb-3">
            <MoisDEcole
              rang={rang}
              mois={mois}
              setMois={setMois}
              periodes={periodes}
              aujourdHui={aujourdHui}
              alsaceMoselle={alsaceMoselle}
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

/** « Du », « Au », et la croix qui la retire : les dates d'une absence, au pixel près. */
function LignePeriode({
  periode,
  onChanger,
  onRetirer,
}: {
  periode: PeriodeSaisie;
  onChanger: (p: PeriodeSaisie) => void;
  onRetirer: () => void;
}) {
  return (
    <div className="relative grid items-end gap-[14px] py-3.5" style={{ gridTemplateColumns: "1fr 1fr 44px" }} data-atlas="periode-ecole">
      <span aria-hidden className="absolute inset-x-0 top-0 h-px" style={{ backgroundColor: colors.line }} />
      <label className="block min-w-0">
        <span className="block text-[14px] font-semibold" style={{ color: colors.inkSoft }}>
          Du
        </span>
        <input
          type="date"
          aria-label="Premier jour d'école"
          value={periode.premierJour}
          onChange={(e) => onChanger({ ...periode, premierJour: e.target.value })}
          className="mt-[3px] block"
          style={styleValeurReglage}
        />
      </label>
      <label className="block min-w-0">
        <span className="block text-[14px] font-semibold" style={{ color: colors.inkSoft }}>
          Au
        </span>
        <input
          type="date"
          aria-label="Dernier jour d'école"
          value={periode.dernierJour}
          min={periode.premierJour || undefined}
          onChange={(e) => onChanger({ ...periode, dernierJour: e.target.value })}
          className="mt-[3px] block"
          style={styleValeurReglage}
        />
      </label>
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

/** « 2026-12 » décalé de `n` mois. */
function moisDecale(mois: string, n: number): string {
  const [a, m] = mois.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

/**
 * Le mois où il touche ses jours un à un. L'en-tête est celui du mois de
 * « Jours travaillés » ; la grille, celle du calendrier de l'appli. Un jour
 * touché prend sa couleur et change aussitôt les périodes (`basculerUnJour`).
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
  periodes,
  aujourdHui,
  alsaceMoselle,
  onToucher,
}: {
  rang: number;
  mois: string;
  setMois: (m: string) => void;
  periodes: PeriodeSaisie[];
  aujourdHui: JourIso;
  alsaceMoselle: boolean;
  onToucher: (jour: JourIso) => void;
}) {
  const premierMois = aujourdHui.slice(0, 7);
  const dernierMois = moisDecale(premierMois, 12);
  const choisis = joursDesPeriodes(periodes, alsaceMoselle);
  const [a, m] = mois.split("-").map(Number);
  const debut = new Date(Date.UTC(a, m - 1, 1));
  const avant = (debut.getUTCDay() + 6) % 7;
  const nbJours = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const cases = Math.ceil((avant + nbJours) / 7) * 7;
  const nomDuMois = debut.toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

  const fleche = (sens: -1 | 1) => {
    const bord = sens === -1 ? mois <= premierMois : mois >= dernierMois;
    return (
      <button
        type="button"
        aria-label={sens === -1 ? "Le mois d’avant" : "Le mois d’après"}
        data-atlas={sens === -1 ? "mois-ecole-avant" : "mois-ecole-apres"}
        disabled={bord}
        onClick={() => setMois(moisDecale(mois, sens))}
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
          {nomDuMois.charAt(0).toUpperCase() + nomDuMois.slice(1)}
        </span>
        {fleche(1)}
      </div>
      <div className="mt-3 grid select-none grid-cols-7 gap-1 text-center" style={{ color: colors.ink }} data-atlas="grille-jours-d-ecole">
        {JOURS_COURTS.map((j, i) => (
          <span key={i} aria-hidden className="pb-1 text-[11px] uppercase opacity-45">
            {j}
          </span>
        ))}
        {Array.from({ length: cases }, (_, i) => {
          const d = new Date(Date.UTC(a, m - 1, 1 - avant + i));
          const jour = d.toISOString().slice(0, 10);
          const duMois = d.getUTCMonth() === m - 1;
          const touchable = duMois && jourOuvre(jour, alsaceMoselle) && jour >= aujourdHui;
          const pris = choisis.has(jour);
          return (
            <button
              key={jour}
              type="button"
              data-jour-ecole={jour}
              aria-pressed={pris}
              aria-hidden={duMois ? undefined : true}
              aria-label={duMois ? libelleAbsence(jour, jour).replace(/^le /, "") : undefined}
              disabled={!touchable}
              onClick={() => onToucher(jour)}
              className="flex h-11 items-center justify-center rounded-full text-[15px] transition-colors"
              style={
                !duMois
                  ? { opacity: 0.18 }
                  : pris
                    ? {
                        backgroundColor: `var(${variableEcole(rang)})`,
                        color: `var(${variableTexteEcole(rang)})`,
                        fontWeight: 600,
                        opacity: touchable ? 1 : 0.6,
                      }
                    : !touchable
                      ? { opacity: 0.22 }
                      : jour === aujourdHui
                        ? { boxShadow: `inset 0 0 0 1.5px ${colors.or}`, fontWeight: 600 }
                        : { backgroundColor: voile(colors.ink, 0.035) }
              }
            >
              {d.getUTCDate()}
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
  const t = libelleAbsence(p.premierJour, p.dernierJour);
  return t.charAt(0).toUpperCase() + t.slice(1);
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
