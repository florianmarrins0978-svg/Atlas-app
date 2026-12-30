"use client";

import BoutonTelechargerDocument from "@/components/atlas/BoutonTelechargerDocument";
import ChoixEnMots from "@/components/atlas/reglages/ChoixEnMots";
import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import BottomSheet from "@/components/atlas/BottomSheet";
import { ChampRecherche } from "@/components/atlas/ChampRecherche";
import FiltreDeDate from "@/components/atlas/FiltreDeDate";
import PointsQuiSoufflent from "@/components/atlas/PointsQuiSoufflent";
import TiroirDesRetires from "@/components/atlas/TiroirDesRetires";
import { useRetraits } from "@/components/atlas/useRetraits";
import { useCaseQuiRefuse } from "@/components/atlas/useCaseQuiRefuse";
import CocheRonde from "@/components/atlas/reglages/CocheRonde";
import LigneReglage, { styleValeurReglage } from "@/components/atlas/reglages/LigneReglage";
import PastilleIcone from "@/components/atlas/reglages/PastilleIcone";
import PlageTon, { teintesDuTon } from "@/components/atlas/reglages/PlageTon";
import { colors, font, surPlein, voile } from "@/lib/design-tokens";
import { enEuros } from "@/lib/euros";
import { grouperEnBandes } from "@/lib/bandes-clients";
import { morceauxSurlignes } from "@/lib/recherche-client";
import { titreDeLaPeriode, porteeDeLaPeriode } from "@/lib/periode";
import {
  UNITES_ACHAT,
  ceQuiLaTrouve,
  dateesAMontrer,
  initialesDeLaSociete,
  ligneDeMarge,
  lignesAMontrer,
  lireAdresseMail,
  lireMarge,
  lireTelephone,
  margeEnPourcent,
  margeQuiVaut,
  phraseDeLaMargePropre,
  pastilleDeTva,
  prixDAchatEnMots,
  prixEncoreLa,
  ceQuIlPaieraEnMots,
  TAUX_D_ACHAT,
  tvaDeLaSource,
  tvaDuPrixEnMots,
  tvaQuiDemeure,
  resumeDeLaSociete,
  societesAMontrer,
  type RubriqueAchat,
} from "@/lib/prix-achat";
import { lireUnMontantTape } from "@/lib/import-tarifs";
import { detailDeLaLigneLue, DEVIS_RECU, DOCUMENT_RECU, ecarteesEnMots, prixAProposer, rapprocherDuPrix, recuEnMots, type EmetteurLu, type LectureDuDevis, type LigneDevisLue, type PrixConnu } from "@/lib/devis-fournisseur-lu";
import {
  accepterLignesDuDevisAction,
  ajouterLEtiquetteAction,
  augmenterLesPrixAction,
  changerPrixAction,
  lireUnDevisSansSocieteAction,
  rangerLeDevisLuAction,
  ajouterPrixAction,
  creerSocieteAction,
  deposerDevisRecuAction,
  reglerMargeGeneraleAction,
  reglerContactAction,
  reglerMargeSocieteAction,
  retirerDevisRecuAction,
  retirerPrixAction,
} from "./actions";
import type { SocieteProposee } from "./actions";
import Picto from "@/components/atlas/reglages/Picto";
import { retoucherLAdresse } from "@/components/atlas/journal-navigateur";
import { visionneuseDuDocumentRecu } from "@/lib/visionneuse-pdf";
import { natureDeLaRubrique } from "@/lib/achat-tva";
import FeuilleAchat from "@/app/termines/tva/FeuilleAchat";
import FeuilleDuTaux from "@/components/atlas/FeuilleDuTaux";
import AnnulerLaFeuille from "@/components/atlas/AnnulerLaFeuille";
import { apercuDeLaHausse, apresLaHausse, HAUSSES_PROPOSEES, lireUneHausse, lireUnPrix, prixEnvoye, type PrixDeLaFeuille } from "@/lib/feuilles-du-taux";
import { motAccorde, nombreAccorde } from "@/lib/accord";
import { tauxLisible } from "@/lib/reduction-devis";
import { detailDeLEtiquette, etiquetteLueEnMots, nomDeLEtiquette, seScanneUneEtiquette, UNITE_D_UNE_ETIQUETTE, type EtiquetteLue } from "@/lib/etiquette-lue";
import { jourIso } from "@/lib/jour";

export type SocieteVue = {
  id: string;
  nom: string;
  marge: string | null;
  email: string | null;
  /** Migration 0189 : tapé, ou lu sur son devis. */
  telephone: string | null;
  prix: { id: string; nom: string; reference: string | null; unite: string; prixHt: string; prixAvant: string | null; tauxTva: string | null; prixTtc: string | null; source: string; devisRecuId: string | null }[];
  devis: Recu[];
  /** Les factures reçues, sa planche du 23 octobre 2026 (`appli/fournisseur-factures.html`, B). */
  factures: Recu[];
  demandes: { id: string; nom: string; jour: string; envoyeeLe: string; lignes: number }[];
};

type Recu = {
  id: string;
  nom: string;
  jour: string;
  recuLe: string;
  nature: "photo" | "pdf" | "tableur";
  fichierNom: string | null;
  totalTtc: string | null;
  /** Une facture aux totaux non lus, qui n'est pas entrée aux achats (`totauxATaper`). */
  totauxATaper: boolean;
  /** Un devis se retire, une facture non (`seRetire`). */
  seRetire: boolean;
};

type Marges = { materiel: string | null; mainOeuvre: string | null };
type Partie = "prix" | "devis" | "factures" | "demandes";
const PARTIES: readonly Partie[] = ["prix", "devis", "factures", "demandes"];

/**
 * **La fiche ouverte se lit dans l'adresse** (`?fiche=…&partie=devis`), sa
 * capture du 16 décembre 2026. « Voir » ouvre désormais le devis dans la
 * visionneuse, un autre écran : gardée dans un état React seul, la fiche se
 * serait refermée au retour, et il aurait fallu la rouvrir, retoucher
 * « Devis », redescendre. C'est le geste de la feuille du planning
 * (`PlanningClient.tsx`, `montrerLesPortes`) : l'adresse se retouche sans
 * changer d'écran, et le journal la retient pour la flèche.
 */
/**
 * Une hausse telle que son geste l'a confiée au tiroir (`useRetraits`, `charge`),
 * ou `null` si elle ne se relit pas. **Sa société voyage avec elle** : la trace
 * se range sous l'adresse des fournisseurs, sans la fiche (`?fiche=`), et la
 * page suivante peut ouvrir une autre société d'abord. Écrite sous la société
 * de l'écran, la hausse ne touchait aucun prix, sans un mot (la revue des
 * oublis du 28 décembre 2026).
 */
function hausseGardee(charge: unknown): { taux: string; ids: string[]; societeId: string } | null {
  if (typeof charge !== "object" || charge === null) return null;
  const { taux, ids, societeId } = charge as { taux?: unknown; ids?: unknown; societeId?: unknown };
  if (typeof taux !== "string" || typeof societeId !== "string" || !Array.isArray(ids) || !ids.every((id) => typeof id === "string")) return null;
  return { taux, ids, societeId };
}

function ficheDeLAdresse(question: string): { id: string | null; partie: Partie } {
  const q = new URLSearchParams(question);
  const partie = q.get("partie");
  return { id: q.get("fiche"), partie: PARTIES.find((p) => p === partie) ?? "prix" };
}

function ecrireLaFiche(id: string | null, partie: Partie) {
  const q = new URLSearchParams(window.location.search);
  q.delete("fiche");
  q.delete("partie");
  if (id) q.set("fiche", id);
  if (id && partie !== "prix") q.set("partie", partie);
  const ecrit = q.toString();
  retoucherLAdresse(ecrit ? `?${ecrit}` : window.location.pathname);
}

/** Ce qui a été tapé, surligné comme dans la liste des clients. */
function Surligne({ texte, saisie }: { texte: string; saisie: string }) {
  return (
    <>
      {morceauxSurlignes(texte, saisie).map((m, i) =>
        m.trouve ? (
          <mark key={i} style={{ backgroundColor: voile(colors.or, 0.3), color: "inherit", borderRadius: 3 }}>
            {m.texte}
          </mark>
        ) : (
          <span key={i}>{m.texte}</span>
        )
      )}
    </>
  );
}

/** Le filet au-dessus d'une ligne : un trait droit, posé, qui ne suit aucun arrondi. */
function Filet({ depuis = 0 }: { depuis?: number }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute right-0 top-0 h-px"
      style={{ left: depuis, backgroundColor: colors.line }}
    />
  );
}

/**
 * Les lignes d'une liste rangée, sous leur lettre en serif, comme les clients ;
 * aucune lettre pendant une recherche.
 */
function EnBandes<T extends { id: string; nom: string }>({
  lignes,
  saisie,
  ligne,
}: {
  lignes: T[];
  saisie: string;
  ligne: (l: T) => React.ReactNode;
}) {
  const cherche = saisie.trim().length > 0;
  return (
    <>
      {grouperEnBandes(lignes).map((g, iBande) => (
        <div key={g.bande + iBande} className="relative">
          {iBande > 0 && <Filet />}
          {!cherche && (
            <p className="pb-[2px] pt-3.5 text-[17px] leading-none" style={{ fontFamily: font.display, color: colors.inkSoft }}>
              {g.bande}
            </p>
          )}
          {g.clients.map((l, i) => (
            <div key={l.id} className="relative">
              {i > 0 && <Filet />}
              {ligne(l)}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}


/**
 * La marge, sur sa bande dorée : le mot, le signe × devant la case, et sous
 * eux la faute de frappe ou ce que la marge vaut. L'or est la couleur d'un
 * chiffre à retenir (`PlageTon`).
 */
function BandeDeMarge({
  libelle,
  valeur,
  onChange,
  onQuitter,
  ariaLabel,
  dataAtlas,
  alerte,
  alerteAtlas,
  phrase,
  className,
}: {
  libelle: string;
  valeur: string;
  onChange: (valeur: string) => void;
  onQuitter: (valeur: string) => void;
  ariaLabel: string;
  dataAtlas: string;
  alerte: string | null;
  alerteAtlas?: string;
  phrase?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <PlageTon ton="or">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-0.5">
          <label htmlFor={id} className="text-[16px] font-semibold leading-[1.3]" style={{ color: colors.ink }}>
            {libelle}
          </label>
          {/* **La marge se tape en pour cent** (sa planche B du 20 novembre 2026,
              `appli/sans-marge-sur-les-pieces.html`) : « 30 % » comme il le dit,
              « 0 % » pour vendre au prix du fournisseur. Le « × » d'avant
              demandait un coefficient que personne ne dit. */}
          <span className="inline-flex items-center gap-1.5">
            <input
              id={id}
              inputMode="numeric"
              autoComplete="off"
              value={valeur}
              onChange={(e) => onChange(e.target.value)}
              onBlur={(e) => onQuitter(e.currentTarget.value)}
              aria-label={ariaLabel}
              data-atlas={dataAtlas}
              // Le trait doré dit où l'on tape : il remplace l'anneau noir du
              // navigateur, sans le retirer à qui navigue au clavier.
              className="h-[50px] w-[82px] rounded-[10px] border-0 px-3 text-right text-[20px] focus:outline-2 focus:-outline-offset-2"
              style={{
                backgroundColor: colors.card,
                color: colors.ink,
                fontFamily: font.display,
                fontVariantNumeric: "tabular-nums lining-nums",
                boxShadow: `inset 0 0 0 1px ${colors.line}`,
                outlineColor: colors.or,
              }}
            />
            <span aria-hidden className="text-[20px] leading-none" style={{ fontFamily: font.display, color: colors.inkSoft }}>
              %
            </span>
          </span>
          {alerte && (
            <p className="col-span-2 mt-1.5 text-[14px] font-semibold leading-[1.4]" style={{ color: colors.alert }} data-atlas={alerteAtlas}>
              {alerte}
            </p>
          )}
          {phrase && (
            <p className="col-span-2 mt-1 text-[14px] leading-[1.4]" style={{ color: colors.inkSoft }}>
              {phrase}
            </p>
          )}
        </div>
      </PlageTon>
    </div>
  );
}

/** Le chevron doré du sommaire : la ligne entière s'ouvre. */
function Chevron() {
  return (
    <span
      aria-hidden="true"
      className="h-2 w-2 flex-none rotate-45"
      style={{ borderRight: `1.5px solid ${colors.or}`, borderTop: `1.5px solid ${colors.or}` }}
    />
  );
}

/** « Cause lit le devis » : ce qui se lit pendant qu'un document ou une étiquette part au lecteur. */
function CauseLit({ repere, children }: { repere: string; children: React.ReactNode }) {
  return (
    <p className="mx-[2px] mt-3.5 flex items-center gap-2.5 text-[15px]" style={{ color: colors.inkSoft }} data-atlas={repere}>
      <span style={{ color: colors.or }}>
        <PointsQuiSoufflent />
      </span>
      {children}
    </p>
  );
}

/** Une phrase seule au milieu de la liste : rien à montrer, et pourquoi. */
/** « le prix « Sable 0/4 » », « les 3 prix » : ce que le tiroir dit avoir retiré. */
function lesPrixEnMots(pris: readonly { nom: string }[]): string {
  return pris.length === 1 ? `le prix « ${pris[0].nom} »` : `les ${pris.length} prix`;
}

/** « Retirer », sous un prix ou un devis reçu : un geste qui se rattrape (`useRetraits`), éteint pendant une hausse. */
function BoutonRetirer({ quoi, disabled, onClick, repere, className = "" }: { quoi: string; disabled: boolean; onClick: () => void; repere?: string; className?: string }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={`Retirer ${quoi}`}
      data-atlas={repere}
      className={`mt-0.5 min-h-[40px] pl-2.5 text-[15px] font-semibold disabled:opacity-50 ${className}`}
      style={{ color: colors.alert }}
    >
      Retirer
    </button>
  );
}

function Rien({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-1 py-[22px] text-center text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }}>
      {children}
    </p>
  );
}

const plageListe = "mt-2.5 rounded-[6px] px-4 py-[2px]";
const caseSaisie = "min-h-[52px] min-w-0 rounded-[6px] border-0 px-[15px] py-3 text-[16px] focus:outline-2 focus:-outline-offset-2";
const styleCase = {
  backgroundColor: colors.card,
  color: colors.ink,
  boxShadow: `inset 0 0 0 1px ${colors.lineSoft}`,
  outlineColor: colors.rust,
};
const boutonCreux = "flex min-h-[52px] items-center justify-center gap-2.5 rounded-full px-5 text-[17px] font-semibold";
const styleCreux = { color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}` };
const boutonPlein =
  "atlas-plein flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full px-[22px] text-[17px] font-semibold disabled:opacity-50";
const stylePlein = { backgroundColor: colors.plein, color: surPlein };

/**
 * « CE QUE JE PAIE » — sa planche du 18 et du 19 octobre 2026, au mot et à la
 * place près (`appli/reglages-fournisseurs-partenaires.html`).
 *
 * **La recherche et le rangement sont ceux de la liste des clients**
 * (`ChampRecherche`, `filtrerClientsParNom`, `rangerParNom`, `lettreDuClient`),
 * sa demande du 19 octobre : *« reprends le filtre qu'on utilise, triés par
 * ordre alphabétique comme pour nos clients »*. Le filtre de date est
 * `FiltreDeDate`, **aucun bouton de filtre**.
 *
 * **La planche soignée du 26 octobre 2026** (`appli/soignee/reglages-fournisseurs.html`)
 * garde tout cela et déplace un seul geste : **la marge passe en tête**, sur
 * une bande dorée. Sous la liste, elle descendait hors de l'écran dès une
 * dizaine de fournisseurs. Chaque société prend ses initiales et sa marge en
 * pastille ; la recherche se cache tant qu'il n'y a personne à chercher.
 *
 * **La planche portait aussi « Je dicte »** : c'était la démonstration du
 * devis qui prend ses prix ici. Dans l'application, ce devis est celui qu'il
 * dicte déjà (`proposition-prix.ts`) ; l'écran des réglages ne le refait pas.
 */
export default function FournisseursPartenaires({
  fournisseurs,
  partenaires,
  marges,
  mois,
  question,
}: {
  fournisseurs: SocieteVue[];
  partenaires: SocieteVue[];
  marges: Marges;
  /** Le mois en cours, posé au serveur : l'horloge du téléphone peut différer. */
  mois: string;
  /** La question de l'adresse, lue au serveur : la fiche qu'elle demande s'ouvre (`ficheDeLAdresse`). */
  question: string;
}) {
  const [enCours, demarrer] = useTransition();
  // **L'adresse d'abord, le serveur en repli** : revenir de la visionneuse
  // remonte l'écran sur le rendu serveur de l'ARRIVÉE, d'avant la fiche ouverte.
  // L'adresse, elle, la porte (`PlanningClient.tsx`, même raison).
  const [demandee, setDemandee] = useState(() => ficheDeLAdresse(typeof window === "undefined" ? question : window.location.search));
  const [rubrique, setRubrique] = useState<RubriqueAchat>(() =>
    partenaires.some((s) => s.id === demandee.id) ? "partenaire" : "fournisseur"
  );
  const [saisie, setSaisie] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [refus, setRefus] = useState<string | null>(null);
  const [margeTapee, setMargeTapee] = useState<Record<"materiel" | "mainOeuvre", string>>({
    materiel: margeEnPourcent(marges.materiel),
    mainOeuvre: margeEnPourcent(marges.mainOeuvre),
  });
  const ouverte = demandee.id;
  const setOuverte = (id: string | null) => {
    ecrireLaFiche(id, "prix");
    setDemandee({ id, partie: "prix" });
  };
  // La flèche de la visionneuse recule par l'historique : l'écran n'est pas
  // remonté, et c'est l'adresse qui dit quelle fiche était ouverte.
  useEffect(() => {
    const relire = () => setDemandee(ficheDeLAdresse(window.location.search));
    window.addEventListener("popstate", relire);
    return () => window.removeEventListener("popstate", relire);
  }, []);
  // Une fiche ouverte depuis une pièce cherchée s'ouvre sur cette pièce (sa
  // planche du 20 novembre 2026, « sa fiche s'ouvre sur ses terreaux »).
  const [rechercheDeLaFiche, setRechercheDeLaFiche] = useState("");
  // Un devis déposé depuis la liste, sans choisir la société (sa planche du
  // 19 novembre 2026) : lu, puis rangé sur son appui dans la feuille.
  const [lectureEnCours, demarrerLecture] = useTransition();
  const [devisLu, setDevisLu] = useState<{ fichier: File; resultat: ResultatDeLecture } | null>(null);
  // Une étiquette déposée d'ici (sa planche du 28 décembre 2026) : d'abord chez
  // qui, puis son prix ; la porte par où elle est venue se rouvre pour la suivante.
  const [etiquetteLue, setEtiquetteLue] = useState<{ lue: EtiquetteLue; siennes: SocieteProposee[]; porte: React.RefObject<HTMLInputElement | null> } | null>(null);
  const [chezQui, setChezQui] = useState<{ id: string; nom: string } | { nouveau: string } | null>(null);
  const [tvaDesEtiquettes, setTvaDesEtiquettes] = useState<string | null>(null);
  const [, demarrerEtiquette] = useTransition();
  const appareil = useRef<HTMLInputElement>(null);
  const fichiers = useRef<HTMLInputElement>(null);

  const lireLeDevis = (f: File | undefined, porte: React.RefObject<HTMLInputElement | null>) => {
    if (!f) return;
    const donnees = new FormData();
    donnees.set("fichier", f);
    donnees.set("rubrique", rubrique);
    demarrerLecture(async () => {
      const r = await lireUnDevisSansSocieteAction(donnees);
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      setRefus(null);
      if ("etiquette" in r) {
        setChezQui(null);
        setEtiquetteLue({ lue: r.etiquette, siennes: r.siennes, porte });
      } else setDevisLu({ fichier: f, resultat: r });
    });
  };
  // Le même geste que sur la fiche : la suivante rouvre sa porte dans le même
  // toucher, l'ajout part pendant qu'il vise ; terminer ouvre la fiche où le
  // prix est entré.
  const ajouterLEtiquetteLue = (e: NonNullable<typeof etiquetteLue>, chez: { id: string; nom: string } | { nouveau: string }, prix: PrixDeLaFeuille, tva: string | null, suivante: boolean) => {
    setEtiquetteLue(null);
    setChezQui(null);
    setTvaDesEtiquettes(tva);
    if (suivante) e.porte.current?.click();
    demarrerEtiquette(async () => {
      const r = await ajouterLEtiquetteAction("id" in chez ? chez.id : chez, { nom: nomDeLEtiquette(e.lue), reference: e.lue.reference }, prix, tva);
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      setRefus(null);
      if (!suivante) {
        setRechercheDeLaFiche("");
        setOuverte(r.societeId);
      }
    });
  };
  const champDuDevis = (ref: React.RefObject<HTMLInputElement | null>, accept: string, capture?: "environment") => (
    <input
      ref={ref}
      type="file"
      accept={accept}
      capture={capture}
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        lireLeDevis(f, ref);
      }}
    />
  );

  const societes = rubrique === "fournisseur" ? fournisseurs : partenaires;
  const laquelle = rubrique === "fournisseur" ? "materiel" : "mainOeuvre";
  const generale = marges[laquelle];
  const cherchables = useMemo(
    () =>
      societes.map((s) => ({
        ...s,
        contenu: [...s.prix.map((p) => p.nom), ...s.devis.map((d) => d.nom), ...s.factures.map((d) => d.nom), ...s.demandes.map((d) => d.nom)],
      })),
    [societes]
  );
  const montrees = useMemo(() => societesAMontrer(cherchables, saisie), [cherchables, saisie]);
  const fiche = societes.find((s) => s.id === ouverte) ?? null;

  // La faute de frappe se dit pendant qu'il tape, avant même de quitter la case.
  const lueGenerale = lireMarge(margeTapee[laquelle]);

  const enregistrerGenerale = (valeur: string) => {
    if (!lireMarge(valeur).ok) return;
    demarrer(async () => {
      const r = await reglerMargeGeneraleAction(laquelle, valeur);
      setRefus(r.ok ? null : r.raison);
    });
  };

  const ajouterSociete = () => {
    const nom = nouveau.trim();
    if (!nom) return;
    demarrer(async () => {
      const r = await creerSocieteAction(rubrique, nom);
      if (!r.ok) setRefus(r.raison);
      else {
        setRefus(null);
        setNouveau("");
      }
    });
  };

  return (
    <div className="px-[22px]" data-atlas="fournisseurs-partenaires">
      <ChoixEnMots
        className="mt-[18px]"
        libelle="Rubrique"
        options={[
          { valeur: "fournisseur", libelle: "Mes fournisseurs", dataAtlas: "rubrique-fournisseur" },
          { valeur: "partenaire", libelle: "Mes partenaires", dataAtlas: "rubrique-partenaire" },
        ]}
        valeur={rubrique}
        onChoix={(r) => {
          setRubrique(r);
          setSaisie("");
        }}
      />

      {/* Une marge par onglet, sa remarque du 19 octobre 2026 : le matériel chez
          les fournisseurs, la main d'œuvre chez les partenaires. Sous elle, plus
          de texte gris (« retire le texte grisé ») : seule la faute de frappe. */}
      <BandeDeMarge
        className="mt-3.5"
        libelle={rubrique === "fournisseur" ? "Ma marge sur le matériel" : "Ma marge sur la main d’œuvre"}
        valeur={margeTapee[laquelle]}
        onChange={(v) => setMargeTapee({ ...margeTapee, [laquelle]: v })}
        onQuitter={enregistrerGenerale}
        ariaLabel={rubrique === "fournisseur" ? "Marge sur le matériel" : "Marge sur la main d’œuvre"}
        dataAtlas="marge-generale"
        alerte={lueGenerale.ok ? null : lueGenerale.raison}
        alerteAtlas="conseil-marge"
      />

      {/* Personne à chercher sur un compte neuf : la recherche attend la première société. */}
      {societes.length > 0 && (
        <div className="sticky top-0 z-[5] -mx-[22px] px-[22px] pb-1 pt-2.5" style={{ backgroundColor: colors.cream }}>
          <ChampRecherche
            valeur={saisie}
            onChange={setSaisie}
            placeholder={rubrique === "fournisseur" ? "Chercher un fournisseur ou une pièce" : "Chercher un partenaire ou une prestation"}
            ariaLabel="Chercher"
            dataAtlas="chercher-societe"
          />
        </div>
      )}

      <div data-atlas="societes">
        {societes.length === 0 ? (
          <div className="mt-3.5 rounded-[6px] px-[18px] pb-[22px] pt-[26px] text-center" style={{ backgroundColor: colors.card }}>
            <span className="mx-auto mb-2.5 flex w-fit" style={{ color: colors.or }}>
              <Picto nom="carton" taille={36} epaisseur={1.5} />
            </span>
            <p className="mx-auto max-w-[18em] text-[15.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
              {rubrique === "fournisseur"
                ? "Aucun fournisseur. Ajoutez la société chez qui vous achetez."
                : "Aucun partenaire. Ajoutez la société avec qui vous travaillez."}
            </p>
          </div>
        ) : montrees.length === 0 ? (
          <Rien>
            {rubrique === "fournisseur" ? "Aucun fournisseur" : "Aucun partenaire"} ne s’appelle « {saisie.trim()} ».
          </Rien>
        ) : (
          <div className={plageListe} style={{ backgroundColor: colors.card }}>
            <EnBandes
              lignes={montrees}
              saisie={saisie}
              ligne={(s) => {
                const aussi = ceQuiLaTrouve(s, saisie);
                const aDonner = margeQuiVaut(s.marge, generale) === null;
                // **Une pièce trouvée se dit avec son prix** (sa planche du
                // 20 novembre 2026, `appli/le-prix-d-une-piece.html`) : « pour
                // voir à combien déjà on lui facture », sans ouvrir la fiche.
                const prixDe = (t: string) => s.prix.find((p) => p.nom === t);
                return (
                  <button
                    type="button"
                    data-atlas="societe"
                    onClick={() => {
                      setOuverte(s.id);
                      setRechercheDeLaFiche(aussi.some((t) => prixDe(t)) ? saisie : "");
                    }}
                    className="flex min-h-[76px] w-full items-center gap-3 pb-3 pt-2.5 text-left"
                  >
                    {/* Ses initiales, comme un client : on reconnaît la société avant de lire son nom. */}
                    <span
                      aria-hidden
                      className="grid h-11 w-11 flex-none place-items-center rounded-full text-[17px] leading-none"
                      style={{ fontFamily: font.display, backgroundColor: colors.rustTint, color: colors.rust }}
                    >
                      {initialesDeLaSociete(s.nom)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className="block text-[18.5px] leading-[1.25] [overflow-wrap:anywhere]"
                        style={{ fontFamily: font.display, color: colors.ink }}
                      >
                        <Surligne texte={s.nom} saisie={saisie} />
                      </span>
                      <span className="mt-0.5 block text-[14px] leading-[1.4]" style={{ color: colors.inkSoft }}>
                        {aussi.length > 0
                          ? aussi.map((t, i) => {
                              const prix = prixDe(t);
                              return (
                                <span key={i}>
                                  {i > 0 && ", "}
                                  <Surligne texte={t} saisie={saisie} />
                                  {prix && (
                                    <>
                                      {", "}
                                      <span className="whitespace-nowrap" data-atlas="prix-de-la-piece">
                                        {prixDAchatEnMots(prix)}
                                      </span>
                                    </>
                                  )}
                                </span>
                              );
                            })
                          : resumeDeLaSociete({ prix: s.prix.length, devis: s.devis.length, demandes: s.demandes.length })}
                      </span>
                      {/* Sa marge en pastille dorée ; celle qui manque en ambre, ce qui reste à faire. */}
                      <span className="mt-[7px] block">
                        <PastilleDeMarge aDonner={aDonner}>{ligneDeMarge(s.marge, generale)}</PastilleDeMarge>
                      </span>
                    </span>
                    <Chevron />
                  </button>
                );
              }}
            />
          </div>
        )}
      </div>

      <div className="mt-3 flex gap-2.5">
        <input
          value={nouveau}
          onChange={(e) => setNouveau(e.target.value)}
          placeholder={rubrique === "fournisseur" ? "Un autre fournisseur" : "Une société partenaire"}
          aria-label="Nom"
          autoComplete="off"
          data-atlas="nom-nouvelle-societe"
          className={`flex-1 ${caseSaisie}`}
          style={styleCase}
        />
        <button
          type="button"
          onClick={ajouterSociete}
          disabled={enCours}
          data-atlas="ajouter-societe"
          className={`flex-none ${boutonCreux}`}
          style={styleCreux}
        >
          Ajouter
        </button>
      </div>

      {/* **Un devis pris en photo sans choisir le fournisseur** (sa planche du
          19 novembre 2026, `appli/fournisseur-depuis-son-devis.html`) : Cause
          lit qui l'a émis, et propose sa fiche, ou reconnaît la sienne. Sous
          « Ajouter », rien d'autre ne bouge. */}
      {champDuDevis(appareil, "image/jpeg,image/png", "environment")}
      {champDuDevis(fichiers, DEVIS_RECU)}
      {lectureEnCours ? (
        <CauseLit repere="lecture-devis-liste">Cause lit le devis</CauseLit>
      ) : (
        <div className="mt-3.5 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={enCours}
            onClick={() => appareil.current?.click()}
            data-atlas="photo-devis-liste"
            className={boutonPlein}
            style={stylePlein}
          >
            <Picto nom="photo" />
            Prendre un devis en photo
          </button>
          <button
            type="button"
            disabled={enCours}
            onClick={() => fichiers.current?.click()}
            data-atlas="fichier-devis-liste"
            className={`w-full ${boutonCreux}`}
            style={styleCreux}
          >
            <Picto nom="document" />
            PDF, photo ou Excel
          </button>
        </div>
      )}

      {refus && (
        <p className="mx-[2px] mt-2 text-[14px] font-semibold leading-[1.4]" style={{ color: colors.alert }} data-atlas="refus-fournisseurs">
          {refus}
        </p>
      )}

      {etiquetteLue && chezQui === null && (
        <ChezQuelFournisseur lue={etiquetteLue.lue} siennes={etiquetteLue.siennes} onChoisir={setChezQui} onFermer={() => setEtiquetteLue(null)} />
      )}
      {etiquetteLue && chezQui !== null && (
        <FeuilleDeLEtiquette
          key={nomDeLEtiquette(etiquetteLue.lue)}
          lue={etiquetteLue.lue}
          chez={"id" in chezQui ? chezQui.nom : chezQui.nouveau.trim()}
          tvaInitiale={tvaDesEtiquettes}
          onAjouter={(p, tva, suivante) => ajouterLEtiquetteLue(etiquetteLue, chezQui, p, tva, suivante)}
          onFermer={() => setEtiquetteLue(null)}
        />
      )}

      {devisLu && (
        <RangerLeDevisLu
          key={devisLu.fichier.name + devisLu.fichier.size}
          fichier={devisLu.fichier}
          resultat={devisLu.resultat}
          rubrique={rubrique}
          prixDe={(id) => societes.find((s) => s.id === id)?.prix ?? []}
          onFermer={() => setDevisLu(null)}
          onRange={(societeId) => {
            setDevisLu(null);
            setRechercheDeLaFiche("");
            setOuverte(societeId);
          }}
        />
      )}

      {fiche && (
        <Fiche
          key={fiche.id}
          societe={fiche}
          partieDeDepart={demandee.partie}
          onPartie={(p) => ecrireLaFiche(fiche.id, p)}
          rechercheDeDepart={rechercheDeLaFiche}
          rubrique={rubrique}
          generale={generale}
          mois={mois}
          onFermer={() => setOuverte(null)}
        />
      )}
    </div>
  );
}

/** La marge d'une société, en pastille : un point ET un mot, jamais la couleur seule. */
function PastilleDeMarge({ aDonner, children }: { aDonner: boolean; children: React.ReactNode }) {
  const ambre = teintesDuTon("ambre");
  return (
    <span
      data-atlas="marge-societe"
      className="inline-flex min-h-[28px] items-center gap-[7px] whitespace-nowrap rounded-full px-[11px] text-[13.5px] font-semibold leading-none"
      style={
        aDonner
          ? { backgroundColor: ambre.fond, color: ambre.texte }
          : { color: colors.or, boxShadow: `inset 0 0 0 1px ${voile(colors.or, 0.6)}` }
      }
    >
      <span aria-hidden className="h-[7px] w-[7px] flex-none rounded-full" style={{ backgroundColor: aDonner ? ambre.texte : colors.or }} />
      {children}
    </span>
  );
}

/**
 * La fiche d'un fournisseur ou d'un partenaire : sa marge et son adresse en
 * tête (planche soignée du 26 octobre 2026), puis ses prix, ses devis, ses
 * factures, mes demandes.
 */
function Fiche({
  societe,
  partieDeDepart,
  onPartie,
  rechercheDeDepart,
  rubrique,
  generale,
  mois,
  onFermer,
}: {
  societe: SocieteVue;
  /** La partie que l'adresse demande : « Devis » au retour de la visionneuse. */
  partieDeDepart: Partie;
  onPartie: (p: Partie) => void;
  /** Ce qu'il cherchait quand la pièce l'a menée ici : la fiche s'ouvre dessus. */
  rechercheDeDepart: string;
  rubrique: RubriqueAchat;
  generale: string | null;
  mois: string;
  onFermer: () => void;
}) {
  const [enCours, demarrer] = useTransition();
  // La lecture d'un document a sa propre attente : régler la marge pendant
  // ce temps n'affiche pas « Atlas lit le devis », et l'inverse non plus.
  const [lectureEnCours, demarrerLecture] = useTransition();
  const [partie, setPartie] = useState<Partie>(partieDeDepart);
  const [saisie, setSaisie] = useState(rechercheDeDepart);
  const [periode, setPeriode] = useState(mois);
  const [margeTapee, setMargeTapee] = useState(margeEnPourcent(societe.marge));
  const [alerteMarge, setAlerteMarge] = useState<string | null>(null);
  const [adresse, setAdresse] = useState(societe.email ?? "");
  const [alerteAdresse, setAlerteAdresse] = useState<string | null>(null);
  const [telephone, setTelephone] = useState(societe.telephone ?? "");
  const [alerteTelephone, setAlerteTelephone] = useState<string | null>(null);
  const [refus, setRefus] = useState<string | null>(null);
  // La facture dont il tape les totaux : la feuille d'un achat s'ouvre sur elle.
  const [aTaper, setATaper] = useState<Recu | null>(null);
  const [article, setArticle] = useState({ nom: "", unite: UNITES_ACHAT[rubrique][0], prix: "" });
  // « -50 » se refuse à la sortie de la case, par la règle que l'action
  // rejoue (`ajouterPrixAction`), et la case revient à ce qu'elle portait.
  const casePrix = useCaseQuiRefuse({
    valeur: article.prix,
    poser: (prix) => setArticle((a) => ({ ...a, prix })),
    lire: (v) => lireUnMontantTape(v, "un prix"),
    dire: setRefus,
  });
  const [nomDevis, setNomDevis] = useState("");
  const [lu, setLu] = useState<{
    devisId: string;
    lignes: LigneDevisLue[];
    ecartees: number;
    totalHt: string | null;
    totalTtc: string | null;
    gardees: boolean[];
  } | null>(null);
  /** Pourquoi le document gardé ne propose aucun prix (`prixAProposer`) ; `null` tant que rien n'a manqué. */
  const [luRien, setLuRien] = useState<string | null>(null);
  const appareil = useRef<HTMLInputElement>(null);
  const fichiers = useRef<HTMLInputElement>(null);
  const idAdresse = useId();
  const idTelephone = useId();

  // **Retirer un prix d'achat se rattrape, comme un tarif** (planche soignée du
  // 26 octobre 2026) : il partait sans retour. Le prix tapé à la main ne se
  // reconstitue pas, et c'est lui qui chiffre le devis dicté après ses tarifs.
  // La mécanique est celle de tous les écrans qui retirent (`useRetraits`) :
  // rien n'est écrit tant que le tiroir est ouvert.
  const retraits = useRetraits({
    nom: "prix",
    valider: async (id) => {
      const r = await retirerPrixAction(id);
      return r.ok ? { succes: true } : { succes: false, erreur: r.raison };
    },
  });

  // **Retirer un devis reçu, du même geste** (sa demande du 26 décembre 2026 :
  // deux photos d'essai restaient sous sa fiche, sans moyen de les enlever).
  // Une facture n'en a pas : ses totaux ont pu entrer dans Ma TVA.
  const retraitsDevis = useRetraits({
    nom: "devis-recus",
    valider: async (id) => {
      const r = await retirerDevisRecuAction(id);
      return r.ok ? { succes: true } : { succes: false, erreur: r.raison };
    },
  });

  // **Augmenter tous ses prix se rattrape aussi** (sa règle du 24 décembre
  // 2026, *« Il faut pouvoir faire marche arrière à chaque fois »*) : la
  // planche n'avait pas d'« Annuler », et une hausse de 15 % au lieu de 5 % se
  // retaperait prix par prix. Rien n'est écrit tant que le tiroir est ouvert ;
  // les prix se montrent déjà augmentés (`apresLaHausse`), par la règle que le
  // serveur écrira.
  const [haussesPosees, setHaussesPosees] = useState<Record<string, { taux: string; ids: readonly string[] }>>({});
  // Le taux, les prix et leur société partent avec le geste (`charge`) : la page
  // suivante peut avoir à écrire la hausse, sans l'état de celle qui l'a posée.
  const augmentations = useRetraits({
    nom: "hausses",
    valider: async (_, hausse) => {
      const h = hausseGardee(hausse);
      if (!h) return { succes: false, erreur: "Cette hausse ne s’est pas gardée. Refaites-la." };
      const r = await augmenterLesPrixAction(h.societeId, h.ids, h.taux);
      return r.ok ? { succes: true } : { succes: false, erreur: r.raison };
    },
  });
  // **Un geste qui écrit des prix attend d'abord les tiroirs** : l'écran a
  // compté sans les prix masqués, le serveur compte avec la base. Un prix en
  // cours de retrait se voyait « nouveau » et le serveur le remplaçait (la
  // revue des oublis du 27 décembre 2026) ; l'attente de « Remettre le
  // modèle » (`ComposerMaFiche.tsx`).
  const viderLesTiroirs = () => Promise.all([retraits.fermer(), retraitsDevis.fermer(), augmentations.fermer()]);
  // Un prix ou plusieurs, du même geste : un seul « Annuler » les rend (`retirerEnsemble`).
  const retirerLesPrix = (pris: readonly { id: string; nom: string }[]) => retraits.retirerEnsemble(pris.map((p) => p.id), lesPrixEnMots(pris));

  // Les feuilles de la partie « Prix », sa planche du 27 décembre 2026.
  const [aChanger, setAChanger] = useState<SocieteVue["prix"][number] | null>(null);
  const [choisis, setChoisis] = useState<string[] | null>(null);
  const [hausseOuverte, setHausseOuverte] = useState(false);
  const [importOuvert, setImportOuvert] = useState(false);
  // L'étiquette lue, et la porte par où elle est venue : « étiquette suivante »
  // rouvre la même, l'appareil après un scan, ses photos après la photothèque.
  const [etiquette, setEtiquette] = useState<{ lue: EtiquetteLue; porte: React.RefObject<HTMLInputElement | null> } | null>(null);
  // La TVA touchée sur une étiquette reste choisie pour la suivante (sa planche
  // du 28 décembre 2026) : une tournée en pépinière ne change pas de taux.
  const [tvaDesEtiquettes, setTvaDesEtiquettes] = useState<string | null>(null);
  // La porte d'où vient le fichier qui se lit : « Scanner une étiquette » dit
  // qu'il lit l'étiquette, les autres le devis ou la facture.
  const [porteLue, setPorteLue] = useState<React.RefObject<HTMLInputElement | null> | null>(null);
  const appareilEtiquette = useRef<HTMLInputElement>(null);
  const photos = useRef<HTMLInputElement>(null);
  const documents = useRef<HTMLInputElement>(null);

  const apres = (r: { ok: true } | { ok: false; raison: string }) => setRefus(r.ok ? null : r.raison);

  const enregistrerMarge = (valeur: string) => {
    const l = lireMarge(valeur);
    if (!l.ok) {
      setAlerteMarge(l.raison);
      return;
    }
    setAlerteMarge(null);
    demarrer(async () => {
      const r = await reglerMargeSocieteAction(societe.id, valeur);
      if (!r.ok) setAlerteMarge(r.raison);
    });
  };

  const enregistrerAdresse = (valeur: string) => {
    const l = lireAdresseMail(valeur);
    if (!l.ok) {
      setAlerteAdresse(l.raison);
      return;
    }
    setAlerteAdresse(null);
    if (l.email === societe.email) return;
    demarrer(async () => {
      const r = await reglerContactAction(societe.id, { email: valeur });
      if (!r.ok) setAlerteAdresse(r.raison);
    });
  };

  const enregistrerTelephone = (valeur: string) => {
    const l = lireTelephone(valeur);
    if (!l.ok) {
      setAlerteTelephone(l.raison);
      return;
    }
    setAlerteTelephone(null);
    if (l.telephone === societe.telephone) return;
    demarrer(async () => {
      const r = await reglerContactAction(societe.id, { telephone: valeur });
      if (!r.ok) setAlerteTelephone(r.raison);
    });
  };

  const deposer = (f: File | undefined, porte: React.RefObject<HTMLInputElement | null>) => {
    if (!f) return;
    const donnees = new FormData();
    donnees.set("fichier", f);
    donnees.set("societeId", societe.id);
    donnees.set("nom", nomDevis);
    donnees.set("genre", partie === "factures" ? "facture" : "devis");
    if (porte === appareilEtiquette) donnees.set("porte", "scan");
    setLuRien(null);
    setPorteLue(porte);
    demarrerLecture(async () => {
      const r = await deposerDevisRecuAction(donnees);
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      setRefus(null);
      // Une étiquette reconnue n'a rien gardé : elle se lit comme scannée (sa
      // capture du 28 décembre 2026), et le nom tapé attend le prochain devis.
      if ("etiquette" in r) {
        setEtiquette({ lue: r.etiquette, porte });
        return;
      }
      setNomDevis("");
      const propose = prixAProposer(r.lecture);
      if (propose.propose) setLu({ devisId: r.devisId, ...propose.devis, gardees: propose.devis.lignes.map(() => true) });
      else setLuRien(propose.pourquoi);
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
        deposer(f, ref);
      }}
    />
  );

  const vide = (quoi: string) => (
    <Rien>
      {quoi} ne s’appelle « {saisie.trim()} ».
    </Rien>
  );
  const enLettres = (p: string) =>
    porteeDeLaPeriode(p) === "jour" ? `le ${titreDeLaPeriode(p).toLowerCase()}` : `en ${titreDeLaPeriode(p).toLowerCase()}`;

  // La hausse posée, tant qu'elle n'a pas rejoint la page redemandée.
  const hausseVue = Object.entries(haussesPosees).find(([cle]) => augmentations.estRetire(cle))?.[1] ?? null;
  const aujourdHui = jourIso(new Date());
  const restants = societe.prix
    .filter((p) => prixEncoreLa(p, retraits.estRetire, retraitsDevis.estRetire))
    .map((p) => (hausseVue && hausseVue.ids.includes(p.id) ? apresLaHausse(p, hausseVue.taux, aujourdHui) : p));
  const prix = lignesAMontrer(restants, saisie);
  const facture = partie === "factures";
  const tousRecus = facture ? societe.factures : societe.devis.filter((d) => !retraitsDevis.estRetire(d.id));
  const recus = dateesAMontrer(tousRecus, { saisie, periode });
  const demandes = dateesAMontrer(societe.demandes, { saisie, periode });
  // **Un tiroir ne quitte pas l'écran avec son onglet** (27 décembre 2026) : un
  // devis retiré, puis « Prix » touché pour voir ses prix partir, et « Annuler »
  // disparaissait alors que le retrait courait encore. Chaque tiroir se pose
  // sous sa liste, et en bas de la fiche sur les autres onglets.
  const tiroirDesPrix = <TiroirDesRetires dernier={retraits.dernier} nombre={retraits.nombre} onAnnuler={retraits.annuler} className="mt-3" />;
  const tiroirDesDevis = <TiroirDesRetires dernier={retraitsDevis.dernier} nombre={retraitsDevis.nombre} onAnnuler={retraitsDevis.annuler} className="mt-3" />;
  const tiroirDeLaHausse = (
    <TiroirDesRetires
      dernier={augmentations.dernier}
      nombre={augmentations.nombre}
      onAnnuler={augmentations.annuler}
      compteARebours={augmentations.compteARebours}
      situation={hausseVue ? motAccorde(hausseVue.ids.length, "Augmenté à l'instant", "Augmentés à l'instant") : undefined}
      annule={augmentations.dernier?.libelle}
      className="mt-3"
    />
  );
  // Une hausse à la fois, chacune sous sa clé : le refus montré est celui de
  // la dernière, sans quoi une hausse refusée restait dite après une réussie.
  const derniereHausse = Object.keys(haussesPosees).at(-1);
  const refusDeLaHausse = derniereHausse ? (augmentations.refuses[derniereHausse] ?? null) : null;
  // Pendant qu'une hausse attend, aucun prix ne se touche : il viserait la
  // ligne que la hausse va remplacer, et la toucherait pour rien.
  const hausseEnCours = hausseVue !== null;

  // L'étiquette lue entre au prix qu'il a tapé (son choix A), ou à celui de
  // l'étiquette touché, son TTC gardé (« Il faut la A », 29 décembre). « Suivante »
  // rouvre sa porte (l'appareil, ou ses photos) dans le même toucher, sans quoi
  // le téléphone refuse de l'ouvrir ; l'ajout part pendant qu'il vise.
  const ajouterLEtiquette = ({ lue, porte }: NonNullable<typeof etiquette>, prix: PrixDeLaFeuille, tva: string | null, suivante: boolean) => {
    setEtiquette(null);
    setTvaDesEtiquettes(tva);
    if (suivante) porte.current?.click();
    demarrer(async () => {
      await viderLesTiroirs();
      apres(await ajouterLEtiquetteAction(societe.id, { nom: nomDeLEtiquette(lue), reference: lue.reference }, prix, tva));
    });
  };

  // Ce qu'un document déposé a donné, montré là où il a été déposé : sous
  // « Devis », ou sous « Prix » par « Importer un fichier » ou le scan.
  const ceQuiEstLu = (
    <>
      {lectureEnCours &&
        (porteLue === appareilEtiquette ? (
          <CauseLit repere="lecture-etiquette">Cause lit l’étiquette</CauseLit>
        ) : (
          <CauseLit repere="lecture-devis">{facture ? "Cause lit la facture" : "Cause lit le devis"}</CauseLit>
        ))}
      {luRien && (
        <p className="mx-[2px] mt-3 text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }} data-atlas="garde-sans-prix">
          {facture ? "Facture gardée." : "Devis gardé."} {luRien} {partie === "prix" ? "Tapez les prix ci-dessus." : "Tapez les prix dans « Prix »."}
        </p>
      )}
      {lu && (
        <LuSurLeDevis
          lu={lu}
          connus={{ prix: restants, rubrique }}
          facture={facture}
          enCours={enCours}
          cocher={(i) => setLu({ ...lu, gardees: lu.gardees.map((g, k) => (k === i ? !g : g)) })}
          prendre={() =>
            demarrer(async () => {
              await viderLesTiroirs();
              const r = await accepterLignesDuDevisAction(
                lu.devisId,
                lu.lignes.filter((_, i) => lu.gardees[i])
              );
              if (r.ok) setLu(null);
              apres(r.ok ? { ok: true } : r);
            })
          }
          laisser={() => setLu(null)}
        />
      )}
    </>
  );
  const listeDesDevis = partie === "devis" || facture;

  return (
    <>
    <BottomSheet open onBackdropClick={onFermer}>
      <div data-atlas="fiche-societe" className="min-h-[70svh]">
        {champ(appareil, "image/jpeg,image/png", "environment")}
        {champ(photos, "image/jpeg,image/png")}
        {champ(fichiers, DEVIS_RECU)}
        {champ(documents, DOCUMENT_RECU)}
        {champ(appareilEtiquette, "image/jpeg,image/png", "environment")}
        <div className="mt-1 flex items-center gap-3">
          <h2 className="min-w-0 flex-1 text-[26px] leading-[1.15]" style={{ fontFamily: font.display, color: colors.ink }}>
            {societe.nom}
          </h2>
          <button type="button" onClick={onFermer} className="min-h-[44px] flex-none text-[16px] font-semibold" style={{ color: colors.rust }}>
            Fermer
          </button>
        </div>

        {/* Sa marge, en tête de sa fiche : la générale tant qu'on n'en donne pas d'autre. */}
        <BandeDeMarge
          className="mt-3.5"
          libelle={`Ma marge chez ${societe.nom}`}
          valeur={margeTapee}
          onChange={setMargeTapee}
          onQuitter={enregistrerMarge}
          ariaLabel={`Marge chez ${societe.nom}`}
          dataAtlas="marge-propre"
          alerte={alerteMarge}
          phrase={phraseDeLaMargePropre(societe.marge, generale)}
        />

        {/* Où part sa liste du plan d'arrosage : sa planche du 20 octobre 2026. */}
        {rubrique === "fournisseur" && (
          <div className="mt-2.5 overflow-hidden rounded-[6px] px-4" style={{ backgroundColor: colors.card }}>
            <LigneReglage libelle="Adresse mail" htmlFor={idAdresse}>
              <input
                id={idAdresse}
                type="email"
                inputMode="email"
                autoComplete="off"
                value={adresse}
                onChange={(e) => setAdresse(e.target.value)}
                onBlur={(e) => enregistrerAdresse(e.currentTarget.value)}
                placeholder="commande@…"
                aria-label={`Adresse mail de ${societe.nom}`}
                data-atlas="adresse-mail"
                style={styleValeurReglage}
              />
              {alerteAdresse && (
                <p className="mt-1 text-[14px] font-semibold leading-[1.4]" style={{ color: colors.alert }} data-atlas="refus-adresse">
                  {alerteAdresse}
                </p>
              )}
            </LigneReglage>
            {/* Son téléphone, sa planche du 19 novembre 2026 : tapé ici, ou lu
                sur son devis quand il manquait. */}
            <LigneReglage libelle="Téléphone" htmlFor={idTelephone}>
              <input
                id={idTelephone}
                type="tel"
                inputMode="tel"
                autoComplete="off"
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
                onBlur={(e) => enregistrerTelephone(e.currentTarget.value)}
                aria-label={`Téléphone de ${societe.nom}`}
                data-atlas="telephone-societe"
                style={styleValeurReglage}
              />
              {alerteTelephone && (
                <p className="mt-1 text-[14px] font-semibold leading-[1.4]" style={{ color: colors.alert }} data-atlas="refus-telephone">
                  {alerteTelephone}
                </p>
              )}
            </LigneReglage>
          </div>
        )}

        <ChoixEnMots
          className="mt-4"
          libelle="Partie de la fiche"
          options={[
            { valeur: "prix", libelle: "Prix", dataAtlas: "partie-prix" },
            { valeur: "devis", libelle: "Devis", dataAtlas: "partie-devis" },
            { valeur: "factures", libelle: "Factures", dataAtlas: "partie-factures" },
            { valeur: "demandes", libelle: "Demandes", dataAtlas: "partie-demandes" },
          ]}
          valeur={partie}
          onChoix={(p) => {
            setPartie(p);
            onPartie(p);
            setSaisie("");
            // Ce qui a été lu sur un devis ne s'affiche pas sous les factures,
            // ni le refus d'une autre partie : « Donnez son nom. », laissé par
            // un prix tapé sans nom, restait en rouge sous les devis (sa
            // capture du 16 décembre 2026).
            setLu(null);
            setLuRien(null);
            setRefus(null);
          }}
        />

        {partie !== "prix" && (
          <div className="-mx-[22px] mt-2">
            <FiltreDeDate periode={periode} choisir={setPeriode} />
          </div>
        )}

        <ChampRecherche
          valeur={saisie}
          onChange={setSaisie}
          placeholder={
            partie === "prix"
              ? rubrique === "fournisseur"
                ? "Chercher une fourniture"
                : "Chercher une prestation"
              : partie === "devis"
                ? "Chercher un devis"
                : partie === "factures"
                  ? "Chercher une facture"
                  : "Chercher une demande"
          }
          ariaLabel="Chercher dans la fiche"
          dataAtlas="chercher-fiche"
          className="mt-2.5"
        />

        {partie === "prix" && (
          <>
            {/* En haut, sa planche du 27 décembre 2026 : la hausse de tous les
                prix, « comme pour le devis », et le choix de plusieurs. */}
            {prix.length > 0 && (
              <div className="mt-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={hausseEnCours || enCours}
                  onClick={() => setHausseOuverte(true)}
                  data-atlas="augmenter-les-prix"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full pl-3 pr-4 text-[14.5px] font-semibold disabled:opacity-50"
                  style={{ color: colors.orTexte, boxShadow: `inset 0 0 0 1.5px ${voile(colors.or, 0.6)}` }}
                >
                  <Picto nom="etiquette" taille={20} />
                  Augmenter les prix
                </button>
                <button
                  type="button"
                  disabled={hausseEnCours || enCours}
                  onClick={() => setChoisis([])}
                  data-atlas="choisir-des-prix"
                  className="min-h-[44px] pl-3 text-[15.5px] font-semibold disabled:opacity-50"
                  style={{ color: colors.orTexte }}
                >
                  Choisir
                </button>
              </div>
            )}
            {/* L'« Annuler » d'une hausse se lit sous le bouton qui l'a posée :
                sous la liste, il quittait l'écran dès quatre prix (vu le
                27 décembre 2026, `npm run voir`). */}
            {tiroirDeLaHausse}
            {refusDeLaHausse && (
              <p role="alert" className="mx-[2px] mt-3 text-[14px] font-semibold leading-[1.4]" style={{ color: colors.alert }} data-atlas="refus-hausse">
                {refusDeLaHausse}
              </p>
            )}
            {restants.length === 0 ? (
              <Rien>
                {rubrique === "fournisseur"
                  ? "Aucune fourniture encore. Ajoutez-en, ou prenez un de ses devis en photo."
                  : "Aucun prix de main d’œuvre encore."}
              </Rien>
            ) : prix.length === 0 ? (
              vide(rubrique === "fournisseur" ? "Aucune fourniture" : "Aucune prestation")
            ) : (
              <div className={plageListe} style={{ backgroundColor: colors.card }}>
                <EnBandes
                  lignes={prix}
                  saisie={saisie}
                  ligne={(p) => {
                    const refusRetrait = retraits.refuses[p.id];
                    return (
                      <div className="flex items-start gap-3 py-3" data-atlas="prix-achat">
                        <span className="min-w-0 flex-1">
                          {/* Toucher la ligne ouvre son prix (sa planche du
                              27 décembre 2026) : le nom porte le geste, et son
                              aire s'étend à toute la ligne ; « Retirer » reste
                              au-dessus, son propre geste. */}
                          <button
                            type="button"
                            disabled={hausseEnCours}
                            onClick={() => setAChanger(p)}
                            aria-label={`Changer le prix « ${p.nom} »`}
                            data-atlas="changer-le-prix"
                            className="block w-full text-left text-[17.5px] leading-[1.3] [overflow-wrap:anywhere] after:absolute after:inset-0 after:content-['']"
                            style={{ fontFamily: font.display, color: colors.ink }}
                          >
                            <Surligne texte={p.nom} saisie={saisie} />
                          </button>
                          <small className="mt-[3px] block text-[13.5px] leading-[1.35]" style={{ color: colors.inkSoft }}>
                            {p.source}
                            {tvaDeLaSource(p.tauxTva)}
                          </small>
                          {refusRetrait && (
                            <small role="alert" className="mt-1 block text-[13.5px] font-semibold leading-[1.35]" style={{ color: colors.alert }}>
                              {refusRetrait}
                            </small>
                          )}
                        </span>
                        {/* « 8,00 € HT par sac », l'ancien barré devant : l'écriture de Mes tarifs.
                            Puis ce qu'il paie (sa planche du 28 décembre 2026) : son TTC,
                            sans TVA, ou la TVA à donner, en or, ce qui reste à faire. */}
                        <span className="flex flex-none flex-col items-end text-right">
                          <span
                            className="whitespace-nowrap text-[16.5px] font-bold leading-[1.25]"
                            style={{ color: colors.ink, fontVariantNumeric: "tabular-nums lining-nums" }}
                          >
                            {p.prixAvant && (
                              <s className="mr-1.5 text-[14px] font-normal" style={{ color: colors.inkSoft }} data-atlas="prix-avant">
                                {enEuros(p.prixAvant)}
                              </s>
                            )}
                            {enEuros(p.prixHt)} HT
                          </span>
                          <small
                            className="mt-0.5 whitespace-nowrap text-[14.5px] font-semibold"
                            style={{ color: p.tauxTva === null ? colors.orTexte : colors.ink, fontVariantNumeric: "tabular-nums lining-nums" }}
                            data-atlas="tva-du-prix"
                          >
                            {tvaDuPrixEnMots(p)}
                          </small>
                          <small className="mt-0.5 whitespace-nowrap text-[14px]" style={{ color: colors.inkSoft }}>
                            par {p.unite}
                          </small>
                          <BoutonRetirer quoi={lesPrixEnMots([p])} disabled={hausseEnCours} onClick={() => retirerLesPrix([p])} className="relative z-[1]" />
                        </span>
                      </div>
                    );
                  }}
                />
              </div>
            )}
            {tiroirDesPrix}
            <div className="mt-3.5 grid grid-cols-[minmax(0,1fr)_96px_92px] gap-2">
              <input
                value={article.nom}
                onChange={(e) => setArticle({ ...article, nom: e.target.value })}
                placeholder={rubrique === "fournisseur" ? "Fourniture" : "Prestation"}
                aria-label="Nom"
                autoComplete="off"
                data-atlas="article-nom"
                className={`${caseSaisie} px-3`}
                style={styleCase}
              />
              <select
                value={article.unite}
                onChange={(e) => setArticle({ ...article, unite: e.target.value })}
                aria-label="Unité"
                className={`${caseSaisie} px-3`}
                style={styleCase}
              >
                {UNITES_ACHAT[rubrique].map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
              <input
                {...casePrix.caseProps}
                inputMode="decimal"
                placeholder="Prix HT"
                aria-label="Prix HT"
                autoComplete="off"
                data-atlas="article-prix"
                className={`${caseSaisie} px-3 text-right`}
                style={styleCase}
              />
            </div>
            <button
              type="button"
              disabled={enCours || casePrix.vientDeRefuser}
              data-atlas="ajouter-prix"
              onClick={() =>
                demarrer(async () => {
                  await viderLesTiroirs();
                  const r = await ajouterPrixAction(societe.id, article);
                  apres(r);
                  if (r.ok) setArticle({ nom: "", unite: article.unite, prix: "" });
                })
              }
              className={`mt-2.5 w-full ${boutonCreux}`}
              style={styleCreux}
            >
              Ajouter ce prix
            </button>
            {/* Là où il ajoute un prix, le scan et l'import (sa demande du
                26 décembre 2026). Tant qu'une lecture court ou attend sa
                réponse, ils s'effacent : un seul geste à la fois. */}
            {!lectureEnCours && !lu && (
              <div className="mt-2.5 flex flex-col gap-2.5">
                {seScanneUneEtiquette(rubrique) && (
                  <button
                    type="button"
                    disabled={enCours}
                    onClick={() => appareilEtiquette.current?.click()}
                    data-atlas="scanner-une-etiquette"
                    className={boutonPlein}
                    style={stylePlein}
                  >
                    <Picto nom="photo" />
                    Scanner une étiquette
                  </button>
                )}
                <button
                  type="button"
                  disabled={enCours}
                  onClick={() => setImportOuvert(true)}
                  data-atlas="importer-un-fichier"
                  className={`w-full ${boutonCreux}`}
                  style={styleCreux}
                >
                  <Picto nom="document" />
                  Importer un fichier
                </button>
              </div>
            )}
            {ceQuiEstLu}
          </>
        )}

        {listeDesDevis && (
          <>
            {/* **Un seul bouton plein à la fois** (planche soignée du 26 octobre
                2026) : tant qu'Atlas lit, puis tant que sa lecture attend une
                réponse, les gestes de photo s'effacent devant « Ajouter ces
                prix ». */}
            {!lectureEnCours && !lu && (
              <>
                {/* Un nom pour le document : c'est lui qui le range de A à Z et le fait trouver. */}
                <input
                  value={nomDevis}
                  onChange={(e) => setNomDevis(e.target.value)}
                  placeholder={facture ? "Nom de la facture, chantier ou client" : "Nom du devis, chantier ou client"}
                  aria-label={facture ? "Nom de la facture" : "Nom du devis"}
                  autoComplete="off"
                  data-atlas={facture ? "nom-facture" : "nom-devis"}
                  className={`mt-3 block w-full ${caseSaisie}`}
                  style={styleCase}
                />
                <div className="mt-2.5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    disabled={enCours}
                    onClick={() => appareil.current?.click()}
                    data-atlas={facture ? "photo-facture" : "photo-devis"}
                    className={boutonPlein}
                    style={stylePlein}
                  >
                    <Picto nom="photo" />
                    {facture ? "Prendre une facture en photo" : "Prendre un devis en photo"}
                  </button>
                  <button
                    type="button"
                    disabled={enCours}
                    onClick={() => fichiers.current?.click()}
                    data-atlas={facture ? "fichier-facture" : "fichier-devis"}
                    className={`w-full ${boutonCreux}`}
                    style={styleCreux}
                  >
                    <Picto nom="document" />
                    PDF, photo ou Excel
                  </button>
                </div>
              </>
            )}

            {ceQuiEstLu}

            {tousRecus.length === 0 ? (
              <Rien>
                {facture ? "Aucune facture reçue" : "Aucun devis reçu"} de {societe.nom}.
              </Rien>
            ) : recus.length === 0 ? (
              saisie.trim() ? (
                vide(facture ? "Aucune facture" : "Aucun devis")
              ) : (
                <Rien>
                  {facture ? "Aucune facture reçue" : "Aucun devis reçu"} {enLettres(periode)}.
                </Rien>
              )
            ) : (
              <div className={plageListe} style={{ backgroundColor: colors.card }}>
                <EnBandes
                  lignes={recus}
                  saisie={saisie}
                  ligne={(d) => (
                    <>
                    <div className="flex min-h-[66px] items-center gap-3 py-2.5" data-atlas={facture ? "facture-recue" : "devis-recu"}>
                      {d.nature === "photo" ? (
                        <Image
                          src={`/reglages/fournisseurs/devis/${d.id}`}
                          alt=""
                          width={44}
                          height={44}
                          unoptimized
                          className="h-11 w-11 flex-none rounded-[6px] object-cover"
                        />
                      ) : (
                        <PastilleIcone>
                          <Picto nom="document" taille={22} />
                        </PastilleIcone>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block text-[17.5px] leading-[1.3]" style={{ fontFamily: font.display, color: colors.ink }}>
                          <Surligne texte={d.nom} saisie={saisie} />
                        </span>
                        <small className="mt-0.5 block text-[14px] leading-[1.35]" style={{ color: colors.inkSoft }}>
                          {recuEnMots({ ...d, genre: facture ? "facture" : "devis" })}
                        </small>
                        {retraitsDevis.refuses[d.id] && (
                          <small role="alert" className="mt-1 block text-[13.5px] font-semibold leading-[1.35]" style={{ color: colors.alert }}>
                            {retraitsDevis.refuses[d.id]}
                          </small>
                        )}
                      </span>
                      <span className="flex flex-none flex-col items-end">
                      {/* **Une photo ou un PDF s'ouvrent dans la visionneuse**
                          (sa capture du 16 décembre 2026) : la photo restait
                          sous la liste, dans un cadre de 340 px qu'on ne
                          pouvait pas agrandir, et le PDF partait dans un
                          onglet du navigateur. Un tableur se télécharge. */}
                      {d.nature !== "tableur" ? (
                        <Link
                          href={visionneuseDuDocumentRecu({ id: d.id, genre: facture ? "facture" : "devis", nom: d.nom, societe: societe.nom })}
                          data-atlas="voir-le-document"
                          className="flex min-h-[44px] flex-none items-center pl-2 text-[15.5px] font-semibold"
                          style={{ color: colors.or }}
                        >
                          Voir
                        </Link>
                      ) : (
                        // Un tableur ne se peint pas : il se range, par la
                        // feuille de partage. Un lien vers lui ouvrait Safari,
                        // sans retour à l'appli (sa règle du 24 décembre 2026).
                        <BoutonTelechargerDocument
                          fichier={`/reglages/fournisseurs/devis/${d.id}`}
                          nom={d.fichierNom || d.nom || "tableur"}
                          dataAtlas="telecharger-le-tableur"
                          className="flex min-h-[44px] flex-none items-center pl-2 text-[15.5px] font-semibold"
                          style={{ color: colors.or }}
                        >
                          {/* Le mot dit le geste : il se range, il ne s'ouvre pas (sa réponse du 24 décembre 2026). */}
                          Télécharger
                        </BoutonTelechargerDocument>
                      )}
                      {d.seRetire && (
                        <BoutonRetirer
                          quoi={`le devis « ${d.nom} »`}
                          disabled={hausseEnCours}
                          onClick={() => retraitsDevis.retirer(d.id, `le devis « ${d.nom} »`)}
                          repere="retirer-le-devis"
                        />
                      )}
                      </span>
                    </div>
                    {facture && d.totauxATaper && (
                      <button type="button" onClick={() => setATaper(d)} className={`mb-2.5 w-full ${boutonCreux}`} style={styleCreux} data-atlas="taper-les-totaux">
                        Taper les totaux
                      </button>
                    )}
                    </>
                  )}
                />
              </div>
            )}
            {tiroirDesDevis}
          </>
        )}

        {partie === "demandes" &&
          (societe.demandes.length === 0 ? (
            <Rien>
              Aucune demande envoyée à {societe.nom}. Les listes que vous lui envoyez depuis un devis ou le plan d’arrosage s’enregistrent ici, avec leur date.
            </Rien>
          ) : demandes.length === 0 ? (
            saisie.trim() ? (
              vide("Aucune demande")
            ) : (
              <Rien>Aucune demande envoyée {enLettres(periode)}.</Rien>
            )
          ) : (
            <div className={plageListe} style={{ backgroundColor: colors.card }}>
              <EnBandes
                lignes={demandes}
                saisie={saisie}
                ligne={(d) => (
                  <div className="flex min-h-[66px] items-center gap-3 py-2.5" data-atlas="demande-envoyee">
                    <PastilleIcone>
                      <Picto nom="envoyer" taille={22} />
                    </PastilleIcone>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17.5px] leading-[1.3]" style={{ fontFamily: font.display, color: colors.ink }}>
                        <Surligne texte={d.nom} saisie={saisie} />
                      </span>
                      <small className="mt-0.5 block text-[14px] leading-[1.35]" style={{ color: colors.inkSoft }}>
                        Envoyée le {d.envoyeeLe}, {d.lignes} ligne{d.lignes > 1 ? "s" : ""}
                      </small>
                    </span>
                  </div>
                )}
              />
            </div>
          ))}

        {partie !== "prix" && tiroirDesPrix}
        {partie !== "prix" && tiroirDeLaHausse}
        {!listeDesDevis && tiroirDesDevis}

        {refus && (
          <p className="mx-[2px] mt-3 text-[14px] font-semibold leading-[1.4]" style={{ color: colors.alert }} data-atlas="refus-fiche">
            {refus}
          </p>
        )}
      </div>
    </BottomSheet>
    {/* Les feuilles de la partie « Prix » (sa planche du 27 décembre 2026),
        par-dessus la fiche comme la feuille d'un achat. */}
    <BottomSheet open={importOuvert} onBackdropClick={() => setImportOuvert(false)}>
      <div data-atlas="feuille-importer">
        <p className="mb-4 text-[26px] leading-tight" style={{ fontFamily: font.display, color: colors.ink }}>
          Importer un fichier
        </p>
        <div className="flex flex-col gap-2.5">
          {(
            [
              { mot: "Prendre une photo", picto: "photo", champ: appareil, repere: "importer-photo" },
              { mot: "Photothèque", picto: "images", champ: photos, repere: "importer-phototheque" },
              { mot: "PDF", picto: "document", champ: documents, repere: "importer-pdf" },
            ] as const
          ).map((porte) => (
            <button
              key={porte.repere}
              type="button"
              onClick={() => {
                setImportOuvert(false);
                porte.champ.current?.click();
              }}
              data-atlas={porte.repere}
              className={`w-full ${boutonCreux}`}
              style={styleCreux}
            >
              <Picto nom={porte.picto} />
              {porte.mot}
            </button>
          ))}
        </div>
        <AnnulerLaFeuille onClick={() => setImportOuvert(false)} />
      </div>
    </BottomSheet>
    {aChanger && (
      <FeuilleDuTaux
        key={aChanger.id}
        ouverte
        titre={aChanger.nom}
        sousTitre={`Son prix hors taxes, par ${aChanger.unite}`}
        signe="€"
        nomDeLaCase="Son prix hors taxes"
        valeurInitiale={aChanger.prixHt}
        raccourcis={[]}
        lire={lireUnPrix}
        bouton={() => "Enregistrer"}
        repere="feuille-du-prix"
        tva={{ initiale: aChanger.tauxTva, ttc: aChanger.prixTtc, pastilles: TAUX_D_ACHAT, enMots: pastilleDeTva, ceQuIlPaiera: ceQuIlPaieraEnMots }}
        onValider={(nouveau, _mot, tva, ttc) => {
          const p = aChanger;
          setAChanger(null);
          demarrer(async () => {
            await viderLesTiroirs();
            apres(await changerPrixAction(p.id, prixEnvoye(nouveau, ttc), tva));
          });
        }}
        onFermer={() => setAChanger(null)}
      />
    )}
    <BottomSheet open={choisis !== null} onBackdropClick={() => setChoisis(null)}>
      {choisis && (
        <div data-atlas="feuille-choisir">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[26px] leading-tight" style={{ fontFamily: font.display, color: colors.ink }}>
              Choisir
            </p>
            <p className="text-[14.5px]" style={{ color: colors.inkSoft }} data-atlas="compte-choisis">
              {choisis.length === 0 ? "Aucun prix choisi" : nombreAccorde(choisis.length, "prix choisi", "prix choisis")}
            </p>
          </div>
          <div className="mt-3">
            {prix.map((p, i) => {
              const pris = choisis.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={pris}
                  onClick={() => setChoisis(pris ? choisis.filter((id) => id !== p.id) : [...choisis, p.id])}
                  data-atlas="prix-a-choisir"
                  className="relative flex min-h-[56px] w-full items-center gap-3 py-2.5 text-left"
                >
                  {i > 0 && <Filet depuis={34} />}
                  <CocheRonde pris={pris} />
                  <span className="min-w-0 flex-1 text-[17px] leading-[1.3]" style={{ fontFamily: font.display, color: colors.ink }}>
                    {p.nom}
                  </span>
                  <span className="flex-none whitespace-nowrap text-[16px] font-bold" style={{ color: colors.ink, fontVariantNumeric: "tabular-nums lining-nums" }}>
                    {enEuros(p.prixHt)}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={choisis.length === 0}
            onClick={() => {
              retirerLesPrix(prix.filter((p) => choisis.includes(p.id)));
              setChoisis(null);
            }}
            data-atlas="retirer-les-choisis"
            className="mt-4 flex min-h-[52px] w-full items-center justify-center rounded-full px-5 text-[17px] font-semibold disabled:opacity-50"
            style={{ color: colors.alert, boxShadow: `inset 0 0 0 1.5px ${voile(colors.alert, 0.55)}` }}
          >
            {choisis.length === 0 ? "Choisissez des prix" : choisis.length === 1 ? "Retirer ce prix" : `Retirer les ${choisis.length} prix`}
          </button>
          <AnnulerLaFeuille onClick={() => setChoisis(null)} />
        </div>
      )}
    </BottomSheet>
    <FeuilleDuTaux
      ouverte={hausseOuverte}
      titre="Augmenter les prix"
      nomDeLaCase="Hausse à poser, en pourcentage de chaque prix"
      valeurInitiale={HAUSSES_PROPOSEES[0]}
      raccourcis={HAUSSES_PROPOSEES}
      lire={lireUneHausse}
      apercu={(taux) => apercuDeLaHausse(prix, taux)}
      bouton={(taux) => (prix.length === 1 ? `Augmenter ce prix de ${tauxLisible(taux)} %` : `Augmenter les ${prix.length} prix de ${tauxLisible(taux)} %`)}
      repere="feuille-hausse"
      onValider={(taux) => {
        const ids = prix.map((p) => p.id);
        setHausseOuverte(false);
        demarrer(async () => {
          await viderLesTiroirs();
          const cle = `hausse ${Date.now()}`;
          setHaussesPosees((cur) => ({ ...cur, [cle]: { taux, ids } }));
          augmentations.retirer(cle, `la hausse de ${tauxLisible(taux)} %`, { taux, ids, societeId: societe.id });
        });
      }}
      onFermer={() => setHausseOuverte(false)}
    />
    {etiquette && (
      <FeuilleDeLEtiquette
        key={nomDeLEtiquette(etiquette.lue)}
        lue={etiquette.lue}
        chez={null}
        tvaInitiale={tvaDesEtiquettes}
        onAjouter={(p, tva, suivante) => ajouterLEtiquette(etiquette, p, tva, suivante)}
        onFermer={() => setEtiquette(null)}
      />
    )}
    {/* Hors de la fiche, par-dessus elle : la feuille d'un achat, réduite aux
        totaux de la facture (son choix du 22 décembre 2026). */}
    {aTaper && (
      <FeuilleAchat
        key={aTaper.id}
        ouverte
        onFermer={() => setATaper(null)}
        depart={{ photoCle: null, photoNetteCle: null, lu: null, lecture: null, refus: null }}
        aujourdHui={aTaper.jour}
        facture={{ id: aTaper.id, fournisseur: societe.nom, nom: aTaper.nom, nature: natureDeLaRubrique(rubrique) }}
        onEnregistre={() => setATaper(null)}
      />
    )}
    </>
  );
}

/**
 * La feuille d'une étiquette lue : son prix hors taxes à taper (choix A), ou
 * son prix public à toucher, ramené à sa TVA (« Il faut la A », 29 décembre
 * 2026), sa TVA à toucher, puis la suivante ou terminer. La case dit « € HT »
 * (*« faut aussi que la case le dise explicitement que c'est HT »*). La même
 * sur la fiche d'un fournisseur et depuis la liste, où elle dit chez qui
 * (`chez`).
 */
function FeuilleDeLEtiquette({
  lue,
  chez,
  tvaInitiale,
  onAjouter,
  onFermer,
}: {
  lue: EtiquetteLue;
  chez: string | null;
  tvaInitiale: string | null;
  onAjouter: (prix: PrixDeLaFeuille, tva: string | null, suivante: boolean) => void;
  onFermer: () => void;
}) {
  return (
    <FeuilleDuTaux
      ouverte
      surtitre={chez === null ? undefined : `Chez ${chez}`}
      titre={lue.designation}
      sousTitre={detailDeLEtiquette(lue)}
      signe="€ HT"
      nomDeLaCase={`Votre prix hors taxes, par ${UNITE_D_UNE_ETIQUETTE}`}
      valeurInitiale=""
      raccourcis={[]}
      lire={lireUnPrix}
      prixAPrendre={lue.prixPublicTtc ? { ttc: lue.prixPublicTtc, mot: `Sur l’étiquette : ${enEuros(lue.prixPublicTtc)} TTC, prix public.` } : undefined}
      bouton={() => "Ajouter, étiquette suivante"}
      autre={{ bouton: "Ajouter et terminer", repere: "etiquette-terminer", onValider: (p, tva, ttc) => onAjouter(prixEnvoye(p, ttc), tva, false) }}
      repere="feuille-etiquette"
      tva={{ initiale: tvaInitiale, ttc: null, pastilles: TAUX_D_ACHAT, enMots: pastilleDeTva, ceQuIlPaiera: ceQuIlPaieraEnMots }}
      onValider={(p, _mot, tva, ttc) => onAjouter(prixEnvoye(p, ttc), tva, true)}
      onFermer={onFermer}
    />
  );
}

/**
 * Une étiquette déposée depuis la liste : chez quel fournisseur entre-t-elle ?
 * Sa planche du 28 décembre 2026 (`appli/soignee/tva-du-prix-d-achat.html`,
 * « Une étiquette depuis la liste ») : ses fournisseurs, ou un nouveau, dont
 * le nom se tape. **Rien ne se crée ici** : un nouveau fournisseur naît avec
 * son premier prix (`ajouterLEtiquetteAction`).
 */
function ChezQuelFournisseur({
  lue,
  siennes,
  onChoisir,
  onFermer,
}: {
  lue: EtiquetteLue;
  siennes: readonly SocieteProposee[];
  onChoisir: (chez: { id: string; nom: string } | { nouveau: string }) => void;
  onFermer: () => void;
}) {
  const [nouveau, setNouveau] = useState<string | null>(null);
  const idNom = useId();
  return (
    <BottomSheet open onBackdropClick={onFermer}>
      <div data-atlas="chez-quel-fournisseur">
        <div className="mt-1 flex items-center gap-3">
          <h2 className="min-w-0 flex-1 text-[26px] leading-[1.15]" style={{ fontFamily: font.display, color: colors.ink }}>
            Chez quel fournisseur ?
          </h2>
          <button type="button" onClick={onFermer} className="min-h-[44px] flex-none text-[16px] font-semibold" style={{ color: colors.rust }}>
            Fermer
          </button>
        </div>
        <p className="mt-1 text-[14.5px]" style={{ color: colors.inkSoft }} data-atlas="etiquette-lue-en-mots">
          {etiquetteLueEnMots(lue)}
        </p>
        <div className="mt-3 overflow-hidden rounded-[6px] px-4" style={{ backgroundColor: colors.card }}>
          {siennes.map((x, i) => (
            <button
              key={x.id}
              type="button"
              onClick={() => onChoisir({ id: x.id, nom: x.nom })}
              data-atlas="chez-ce-fournisseur"
              className="block min-h-[52px] w-full py-3 text-left text-[17.5px]"
              style={{ fontFamily: font.display, color: colors.ink, borderTop: i > 0 ? `1px solid ${colors.lineSoft}` : undefined }}
            >
              {x.nom}
            </button>
          ))}
          {nouveau === null ? (
            <button
              type="button"
              onClick={() => setNouveau("")}
              data-atlas="un-nouveau-fournisseur"
              className="block min-h-[52px] w-full py-3 text-left text-[17.5px] font-semibold"
              style={{ color: colors.orTexte, borderTop: siennes.length > 0 ? `1px solid ${colors.lineSoft}` : undefined }}
            >
              Un nouveau fournisseur
            </button>
          ) : (
            <div style={{ borderTop: siennes.length > 0 ? `1px solid ${colors.lineSoft}` : undefined }}>
              <LigneReglage libelle="Son nom" htmlFor={idNom}>
                <input
                  id={idNom}
                  type="text"
                  autoComplete="off"
                  autoFocus
                  value={nouveau}
                  onChange={(e) => setNouveau(e.target.value)}
                  aria-label="Son nom"
                  data-atlas="nom-du-nouveau-fournisseur"
                  style={styleValeurReglage}
                />
              </LigneReglage>
            </div>
          )}
        </div>
        {nouveau !== null && (
          <button
            type="button"
            disabled={nouveau.trim() === ""}
            onClick={() => onChoisir({ nouveau })}
            data-atlas="chez-le-nouveau"
            className={`mt-3 ${boutonPlein}`}
            style={stylePlein}
          >
            Continuer
          </button>
        )}
      </div>
    </BottomSheet>
  );
}

/**
 * Ce qu'Atlas a lu sur le devis, **rien n'est enregistré avant son appui**,
 * comme `ImportTarifs.tsx`. Chaque ligne se décoche d'un rond doré ; une hausse
 * se dit en rouge, l'ancien prix barré dessous, pour un devis comme pour une
 * facture : l'un et l'autre remplacent le prix qu'ils changent
 * (`prendreLesLignes`, 16 décembre 2026).
 */
function LuSurLeDevis({
  lu,
  connus,
  facture,
  enCours,
  cocher,
  prendre,
  laisser,
  libellePrendre,
  libelleLaisser,
  prendreSansPrix = false,
  enPlus,
}: {
  lu: { lignes: LigneDevisLue[]; ecartees: number; totalHt: string | null; totalTtc: string | null; gardees: boolean[] };
  /**
   * Ses prix chez cette société : l'ancien montré barré, la hausse en couleur.
   * `null` pour une société qui n'existe pas encore : rien à confronter.
   */
  connus: { prix: PrixConnu[]; rubrique: RubriqueAchat } | null;
  /** Une facture montre son total. */
  facture: boolean;
  enCours: boolean;
  cocher: (i: number) => void;
  prendre: () => void;
  laisser: () => void;
  /** Le devis déposé depuis la liste (planche du 19 novembre 2026) : « Créer et ajouter ces 3 prix ». */
  libellePrendre?: (n: number) => string;
  libelleLaisser?: string;
  /** Créer la société ou garder le devis reste possible sans aucun prix coché. */
  prendreSansPrix?: boolean;
  /** Entre le bouton plein et « Laisser » : « Le ranger chez un autre fournisseur ». */
  enPlus?: React.ReactNode;
}) {
  const n = lu.gardees.filter(Boolean).length;
  const ecartees = ecarteesEnMots(lu.ecartees, lu.lignes.length);
  return (
    <div className="mt-3 rounded-[6px] px-4 pb-3 pt-1" style={{ backgroundColor: colors.card }} data-atlas="lu-sur-le-devis">
      {lu.lignes.map((l, i) => {
        const r = connus ? rapprocherDuPrix(l, connus.prix) : null;
        const detail = connus && r ? detailDeLaLigneLue(l.reference, r, connus.rubrique) : l.reference ? `réf. ${l.reference}` : null;
        const hausse = r?.etat === "plus cher";
        const tvaLue = tvaQuiDemeure(l.tauxTva, r && r.etat !== "nouveau" ? r.ancien.tauxTva : null);
        return (
          <button
            key={i}
            type="button"
            aria-pressed={lu.gardees[i]}
            onClick={() => cocher(i)}
            className="relative flex min-h-[62px] w-full items-center gap-3 py-2.5 text-left"
          >
            {i > 0 && <Filet depuis={34} />}
            <CocheRonde pris={lu.gardees[i]} />
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] leading-[1.3]" style={{ fontFamily: font.display, color: colors.ink }}>
                {l.designation}
              </span>
              {detail && (
                <small
                  className="mt-0.5 block text-[13.5px]"
                  style={hausse ? { color: colors.carteRougeTexte, fontWeight: 600 } : { color: colors.inkSoft }}
                >
                  {detail}
                </small>
              )}
            </span>
            <span
              className="flex-none whitespace-nowrap text-right text-[16px] font-bold"
              style={{ color: hausse ? colors.carteRougeTexte : colors.ink, fontVariantNumeric: "tabular-nums lining-nums" }}
            >
              {enEuros(l.prixHt)} par {l.unite}
              {/* La TVA que l'appui écrira : celle du devis, sinon celle du prix qu'il remplace. */}
              <small
                className="block text-[13.5px] font-semibold"
                style={{ color: tvaLue === null ? colors.orTexte : colors.inkSoft }}
                data-atlas="tva-lue"
              >
                {tvaDuPrixEnMots({ prixHt: l.prixHt, tauxTva: tvaLue, prixTtc: null })}
              </small>
              {r && (r.etat === "plus cher" || r.etat === "moins cher") && (
                <s className="block text-[13.5px] font-normal" style={{ color: colors.inkSoft }}>
                  {enEuros(r.ancien.prixHt)}
                </s>
              )}
            </span>
          </button>
        );
      })}
      {ecartees !== null && (
        <p className="relative mt-1 pt-2 text-[14px] font-semibold" style={{ color: colors.carteAmbreTexte }} data-atlas="lignes-ecartees">
          <Filet />
          {ecartees}
        </p>
      )}
      {facture && (lu.totalHt || lu.totalTtc) && (
        <p
          className="relative mt-2 flex flex-wrap justify-between gap-x-3 gap-y-0.5 pt-2.5 text-[14.5px]"
          style={{ color: colors.inkSoft, fontVariantNumeric: "tabular-nums" }}
          data-atlas="total-facture"
        >
          <Filet />
          <span>Total de la facture</span>
          <span className="ml-auto whitespace-nowrap text-right font-semibold" style={{ color: colors.ink }}>
            {[lu.totalHt && `${enEuros(lu.totalHt)} HT`, lu.totalTtc && `${enEuros(lu.totalTtc)} TTC`].filter(Boolean).join(", ")}
          </span>
        </p>
      )}
      {/* « Ajouter ces 3 prix » et non plus « Mettre 3 prix dans « Mes prix » » :
          la partie de la fiche s'appelle Prix, et « Mes prix » est l'écran des
          grilles de vente, sous Tarifs & catalogue (planche du 26 octobre 2026). */}
      <button
        type="button"
        disabled={enCours || (n === 0 && !prendreSansPrix)}
        onClick={prendre}
        data-atlas="prendre-les-prix"
        className={`mt-3 ${boutonPlein}`}
        style={stylePlein}
      >
        <Picto nom="coche" />
        {libellePrendre ? libellePrendre(n) : n > 1 ? `Ajouter ces ${n} prix` : n === 1 ? "Ajouter ce prix" : "Aucun prix coché"}
      </button>
      {enPlus}
      <button
        type="button"
        onClick={laisser}
        className="flex min-h-[48px] w-full items-center justify-center text-[16px] font-semibold"
        style={{ color: colors.inkSoft }}
        data-atlas="laisser-le-devis"
      >
        {libelleLaisser ?? (facture ? "Garder la facture sans les prix" : "Laisser")}
      </button>
    </div>
  );
}

type ResultatDeLecture = { lecture: LectureDuDevis; emetteur: EmetteurLu | null; reconnue: SocieteProposee | null; siennes: SocieteProposee[] };

/**
 * Le devis déposé depuis la liste, lu : sa planche du 19 novembre 2026
 * (`appli/fournisseur-depuis-son-devis.html`). Un fournisseur qu'il n'a pas
 * encore : « Nouveau fournisseur », sa fiche préremplie de ce qui a été lu, à
 * relire. Un fournisseur qu'il a déjà : son nom, « Reconnu sur le devis », et
 * le mail ou le téléphone qui lui manquaient. **Rien n'est gardé avant son
 * appui** : « Ne rien créer » ne laisse ni société, ni fichier.
 */
function RangerLeDevisLu({
  fichier,
  resultat,
  rubrique,
  prixDe,
  onFermer,
  onRange,
}: {
  fichier: File;
  resultat: ResultatDeLecture;
  rubrique: RubriqueAchat;
  /** Les prix d'une société qu'il a déjà : un devis rangé chez elle remplace ceux qu'il change. */
  prixDe: (societeId: string) => PrixConnu[];
  onFermer: () => void;
  onRange: (societeId: string) => void;
}) {
  const [enCours, demarrer] = useTransition();
  const { emetteur, siennes } = resultat;
  const propose = prixAProposer(resultat.lecture);
  const lu = propose.propose ? propose.devis : null;
  const [choisie, setChoisie] = useState<SocieteProposee | null>(resultat.reconnue);
  const [parCause, setParCause] = useState(resultat.reconnue !== null);
  const [autres, setAutres] = useState(false);
  const [nom, setNom] = useState(emetteur?.nom ?? "");
  const [email, setEmail] = useState(emetteur?.email ?? "");
  const [telephone, setTelephone] = useState(emetteur?.telephone ?? "");
  const [gardees, setGardees] = useState<boolean[]>(lu?.lignes.map(() => true) ?? []);
  const [refus, setRefus] = useState<string | null>(null);
  const idNom = useId();
  const idMail = useId();
  const idTel = useId();
  const nouveau = choisie === null;
  const quoi = rubrique === "fournisseur" ? "fournisseur" : "partenaire";
  // Chez un fournisseur déjà là, seul ce qui lui MANQUE et a été lu se propose.
  const mailEnPlus = !nouveau && choisie.email === null && emetteur?.email ? emetteur.email : null;
  const telEnPlus = !nouveau && choisie.telephone === null && emetteur?.telephone ? emetteur.telephone : null;

  const ranger = () => {
    const donnees = new FormData();
    donnees.set("fichier", fichier);
    donnees.set("rubrique", rubrique);
    if (choisie) {
      donnees.set("societeId", choisie.id);
      donnees.set("email", mailEnPlus ?? "");
      donnees.set("telephone", telEnPlus ?? "");
    } else {
      donnees.set("nom", nom);
      donnees.set("email", email);
      donnees.set("telephone", telephone);
    }
    donnees.set("lignes", JSON.stringify(lu?.lignes.filter((_, i) => gardees[i]) ?? []));
    demarrer(async () => {
      const r = await rangerLeDevisLuAction(donnees);
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      onRange(r.societeId);
    });
  };

  const ligne = (libelle: string, id: string, valeur: string, changer: (v: string) => void, type: "text" | "email" | "tel", atlas: string, sous?: string) => (
    <LigneReglage libelle={libelle} htmlFor={id}>
      <input
        id={id}
        type={type}
        inputMode={type === "text" ? "text" : type}
        autoComplete="off"
        value={valeur}
        onChange={(e) => changer(e.target.value)}
        aria-label={libelle}
        data-atlas={atlas}
        // Ce qui est lu pour compléter sa fiche se relit ici, et se corrige
        // ensuite sur sa fiche, comme le reste de son contact.
        readOnly={Boolean(sous)}
        style={styleValeurReglage}
      />
      {sous && (
        <small className="mt-0.5 block text-[13.5px] font-semibold leading-[1.35]" style={{ color: colors.or }}>
          {sous}
        </small>
      )}
    </LigneReglage>
  );

  const ailleurs = (
    <button
      type="button"
      onClick={() => setAutres(true)}
      className="flex min-h-[48px] w-full items-center justify-center text-[16px] font-semibold"
      style={{ color: colors.inkSoft }}
      data-atlas="ranger-ailleurs"
    >
      Le ranger chez un autre {quoi}
    </button>
  );
  const n = gardees.filter(Boolean).length;
  const ces = n > 1 ? `ces ${n} prix` : "ce prix";

  return (
    <BottomSheet open onBackdropClick={onFermer}>
      <div data-atlas="devis-lu-sans-societe" className="min-h-[60svh]">
        <div className="mt-1 flex items-center gap-3">
          <h2 className="min-w-0 flex-1 text-[26px] leading-[1.15]" style={{ fontFamily: font.display, color: colors.ink }}>
            {nouveau ? `Nouveau ${quoi}` : choisie.nom}
          </h2>
          <button type="button" onClick={onFermer} className="min-h-[44px] flex-none text-[16px] font-semibold" style={{ color: colors.rust }}>
            Fermer
          </button>
        </div>
        {!nouveau && parCause && (
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 text-[14.5px] font-semibold leading-[1.4]" style={{ color: colors.or }}>
              Reconnu sur le devis.
            </p>
            <button
              type="button"
              onClick={() => {
                setChoisie(null);
                setParCause(false);
              }}
              className="min-h-[44px] flex-none text-[15px] font-semibold"
              style={{ color: colors.inkSoft }}
              data-atlas="pas-lui"
            >
              Ce n’est pas lui
            </button>
          </div>
        )}

        {autres ? (
          <div className="mt-3 overflow-hidden rounded-[6px] px-4" style={{ backgroundColor: colors.card }} data-atlas="autres-societes">
            {siennes.length === 0 ? (
              <p className="py-4 text-[15px]" style={{ color: colors.inkSoft }}>
                Aucun autre {quoi} pour l’instant.
              </p>
            ) : (
              siennes.map((x, i) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => {
                    setChoisie(x);
                    setParCause(false);
                    setAutres(false);
                  }}
                  className="block min-h-[52px] w-full py-3 text-left text-[17.5px]"
                  style={{ fontFamily: font.display, color: colors.ink, borderTop: i > 0 ? `1px solid ${colors.lineSoft}` : undefined }}
                >
                  {x.nom}
                </button>
              ))
            )}
          </div>
        ) : (
          <>
            {(nouveau || mailEnPlus || telEnPlus) && (
              <div className="mt-2.5 overflow-hidden rounded-[6px] px-4" style={{ backgroundColor: colors.card }}>
                {nouveau && ligne("Nom", idNom, nom, setNom, "text", "nom-lu")}
                {nouveau && ligne("Adresse mail", idMail, email, setEmail, "email", "mail-lu")}
                {nouveau && ligne("Téléphone", idTel, telephone, setTelephone, "tel", "telephone-lu")}
                {mailEnPlus && ligne("Adresse mail", idMail, mailEnPlus, () => undefined, "email", "mail-lu", "Lu sur le devis")}
                {telEnPlus && ligne("Téléphone", idTel, telEnPlus, () => undefined, "tel", "telephone-lu", "Lu sur le devis")}
              </div>
            )}

            {lu ? (
              <LuSurLeDevis
                lu={{ ...lu, gardees }}
                connus={choisie ? { prix: prixDe(choisie.id), rubrique } : null}
                facture={false}
                enCours={enCours}
                cocher={(i) => setGardees(gardees.map((g, k) => (k === i ? !g : g)))}
                prendre={ranger}
                laisser={onFermer}
                prendreSansPrix
                libellePrendre={() =>
                  nouveau ? (n > 0 ? `Créer et ajouter ${ces}` : "Créer sans les prix") : n > 0 ? `Ajouter ${ces}` : "Garder le devis sans les prix"
                }
                libelleLaisser={nouveau ? "Ne rien créer" : "Laisser"}
                enPlus={ailleurs}
              />
            ) : (
              <>
                <p className="mx-[2px] mt-3 text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }} data-atlas="lu-sans-prix">
                  {!propose.propose && propose.pourquoi} Le devis sera gardé : tapez les prix dans sa fiche.
                </p>
                <button type="button" disabled={enCours} onClick={ranger} data-atlas="prendre-les-prix" className={`mt-3 ${boutonPlein}`} style={stylePlein}>
                  <Picto nom="coche" />
                  {nouveau ? `Créer le ${quoi}` : "Garder le devis"}
                </button>
                {ailleurs}
                <button
                  type="button"
                  onClick={onFermer}
                  className="flex min-h-[48px] w-full items-center justify-center text-[16px] font-semibold"
                  style={{ color: colors.inkSoft }}
                  data-atlas="laisser-le-devis"
                >
                  {nouveau ? "Ne rien créer" : "Laisser"}
                </button>
              </>
            )}
          </>
        )}

        {refus && (
          <p role="alert" className="mx-[2px] mt-3 text-[14px] font-semibold leading-[1.4]" style={{ color: colors.alert }} data-atlas="refus-devis-lu">
            {refus}
          </p>
        )}
      </div>
    </BottomSheet>
  );
}
