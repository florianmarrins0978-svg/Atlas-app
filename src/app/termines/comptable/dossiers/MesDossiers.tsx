"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { colors, font } from "@/lib/design-tokens";
import { ACCEPT_PHOTOS } from "@/lib/exif";
import { adressePourLeClient } from "@/lib/adresse-du-client";
import { adresseDeLaVisionneuse } from "@/lib/visionneuse-pdf";
import BoutonTelechargerDocument from "@/components/atlas/BoutonTelechargerDocument";
import VisionneusePhoto from "@/components/atlas/VisionneusePhoto";
import { ajouterBilanAction, envoyerAuComptableAction, retirerBilanAction } from "../actions";
import type { CarteDuComptable } from "@/lib/cartes-du-comptable";
import CarteARegarder from "../CarteARegarder";
import CorrigeParMonComptable from "./CorrigeParMonComptable";
import type { ARegarder, Facture } from "../a-regarder";
import Icone from "@/components/atlas/IconeTrait";

export type DossierAffiche = {
  id: string;
  nom: string;
  annee: number;
  detail: string;
  /** « 774 Ko, 60 lignes » : ce que dit sa ligne de fichier. */
  fichier: string;
  /** Son Excel et son FEC d'import, rangés avec le PDF (ses choix du 24 novembre 2026). */
  autres: { forme: "excel" | "fec"; nom: string; quoi: string }[];
  /** Le jour de son effacement, quand il approche (trois mois). */
  echeance: string | null;
  bilans: { id: string; nature: "photo" | "pdf"; nom: string; ajoute: string }[];
  /** Où en est son comptable (rien tant qu'aucun lien n'est parti), et ce qu'il a rejeté. */
  verification: { texte: string | null; rejets: ARegarder[] };
  /** La dernière attestation que le comptable a signée, et si elle vaut encore. */
  attestation: { id: string; ton: "vert" | "ambre" | "rouge"; detail: string; perimee: boolean } | null;
  /** Son renvoi à corriger : la demande tant qu'un rejet reste, puis de quoi le prévenir. */
  retour: { etat: "demande"; titre: string; message: string | null; texte: string } | { etat: "corrige"; mailto: string } | null;
};

const TEINTE_DU_TON = {
  vert: { fond: colors.carteVertFond, texte: colors.carteVertTexte },
  ambre: { fond: colors.carteAmbreFond, texte: colors.carteAmbreTexte },
  rouge: { fond: colors.carteRougeFond, texte: colors.carteRougeTexte },
} as const;

const creux = "inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full px-5 text-[16px] font-medium disabled:opacity-60";
const styleCreux = { boxShadow: `inset 0 0 0 1.5px ${colors.line}`, backgroundColor: colors.card, color: colors.ink };
const texte = "min-h-[46px] w-full px-2.5 text-center text-[16px] font-medium disabled:opacity-60";
/** Les trois gestes d'un dossier : de vrais boutons, l'icône sur le mot (planche du 25 octobre). */
const geste = "flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-[22px] px-1.5 py-2 text-center text-[14px] font-semibold leading-[1.2] disabled:opacity-60";

/**
 * Le PDF d'un dossier : regardé dans la visionneuse d'Atlas (avec sa flèche),
 * gardé par `BoutonTelechargerDocument` — les deux seules portes vers un PDF
 * (`test-tous-les-pdf.ts`). Un lien posé à la main s'ouvrait sur iPhone au
 * lieu de se ranger.
 */
const pdfDuDossier = (id: string) => `/termines/comptable/dossiers/${id}/pdf`;

const CLE_DES_VUES = "atlas-echeances-vues";
const AUCUNE: string[] = [];
const abonnesAuxVues = new Set<() => void>();
let vuesEnMemoire: string[] | undefined;

function sAbonnerAuxVues(prevenir: () => void): () => void {
  abonnesAuxVues.add(prevenir);
  return () => {
    abonnesAuxVues.delete(prevenir);
  };
}

function vuesDuTelephone(): string[] {
  if (vuesEnMemoire === undefined) {
    try {
      const lu: unknown = JSON.parse(window.localStorage.getItem(CLE_DES_VUES) ?? "[]");
      vuesEnMemoire = Array.isArray(lu) ? lu.filter((x): x is string => typeof x === "string") : AUCUNE;
    } catch {
      // Stockage refusé ou illisible : la carte reste, c'est le côté sûr.
      vuesEnMemoire = AUCUNE;
    }
  }
  return vuesEnMemoire;
}

function vu(id: string) {
  vuesEnMemoire = [...vuesDuTelephone(), id];
  try {
    window.localStorage.setItem(CLE_DES_VUES, JSON.stringify(vuesEnMemoire));
  } catch {
    // Sans stockage, la carte reviendra à la prochaine ouverture : c'est le côté sûr.
    vuesEnMemoire = [...vuesEnMemoire];
  }
  for (const prevenir of abonnesAuxVues) prevenir();
}

/**
 * La liste des dossiers rangés, le menu Année, le bilan du comptable, et la
 * carte qui prévient avant l'effacement. « J'ai compris » ne la range que sur
 * ce téléphone : c'est une commodité, l'échéance, elle, reste écrite sur le
 * dossier.
 */
export default function MesDossiers({ dossiers, factures, corriges }: { dossiers: DossierAffiche[]; factures: Facture[]; corriges: CarteDuComptable[] }) {
  const annees = [...new Set(dossiers.map((d) => d.annee))];
  const [annee, setAnnee] = useState<number | null>(annees[0] ?? null);
  // Le serveur ne connaît pas ce téléphone : il rend la carte, et
  // `useSyncExternalStore` relit le stockage après l'hydratation (comme le tri
  // de `ListeTermines`).
  const vues = useSyncExternalStore(sAbonnerAuxVues, vuesDuTelephone, () => AUCUNE);

  const aPrevenir = dossiers.filter((d) => d.echeance && !vues.includes(d.id));
  // L'année se change comme le mois de Terminés : deux flèches d'or autour
  // d'elle (sa demande du 25 octobre 2026, « changer l'année pour aller voir
  // les bilans »). Les années vont de la plus récente à la plus ancienne.
  const rang = annee === null ? -1 : annees.indexOf(annee);
  const plusVieille = rang >= 0 ? annees[rang + 1] : undefined;
  const plusRecente = rang > 0 ? annees[rang - 1] : undefined;
  const deLAnnee = dossiers.filter((d) => d.annee === annee);
  const bilans = deLAnnee.filter((d) => d.bilans.length > 0).length;

  return (
    <>
      {aPrevenir.map((d) => (
        <article key={d.id} className="mx-6 mt-5 rounded-[18px] px-[18px] py-4" style={{ backgroundColor: colors.carteAmbreFond }} data-atlas="echeance-dossier">
          <p className="flex items-center gap-2 text-[14px] font-semibold" style={{ color: colors.carteAmbreTexte }}>
            <i className="inline-block h-[7px] w-[7px] rounded-full" style={{ backgroundColor: "currentColor" }} />
            Dix ans sont passés
          </p>
          <p className="mt-1.5 text-[18px] leading-[1.35]" style={{ fontFamily: font.display, color: colors.ink }}>
            {d.nom} et son bilan seront effacés le {d.echeance}.
          </p>
          <div className="mt-3.5 flex flex-col gap-0.5">
            <BoutonTelechargerDocument fichier={pdfDuDossier(d.id)} nom={`Dossier justifié, ${d.nom}.pdf`} className={creux} style={{ ...styleCreux, backgroundColor: "transparent" }}>
              <Icone nom="telecharger" taille={21} />
              Télécharger
            </BoutonTelechargerDocument>
            <button type="button" onClick={() => vu(d.id)} className={texte} style={{ color: colors.inkSoft }}>
              J’ai compris
            </button>
          </div>
        </article>
      ))}

      <CorrigeParMonComptable cartes={corriges} />

      {dossiers.length === 0 ? (
        <p className="mx-6 mt-6 text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }}>
          Aucun dossier rangé pour l’instant. Il se range quand vous l’arrêtez, depuis le dossier en cours.{" "}
          <Link href="/termines/comptable" className="font-medium" style={{ color: colors.rust }}>
            Y aller
          </Link>
        </p>
      ) : (
        <>
          <h2 className="mx-6 mt-7 text-[13px] font-semibold uppercase tracking-[0.14em]" style={{ color: colors.inkSoft, fontFamily: font.body }}>
            Rangés
          </h2>
          <div className="mx-6 mt-3 flex items-center justify-between gap-2 rounded-[18px] p-1.5" style={{ backgroundColor: colors.card }} data-atlas="choix-annee">
            <button type="button" disabled={plusVieille === undefined} onClick={() => plusVieille !== undefined && setAnnee(plusVieille)} aria-label="Année d’avant" className="flex h-14 w-14 flex-none items-center justify-center rounded-full disabled:opacity-30" style={{ color: colors.or }} data-atlas="annee-d-avant">
              <Icone nom="retour" taille={26} epaisseur={2} />
            </button>
            <span className="text-[32px] leading-none tabular-nums" style={{ fontFamily: font.display }} data-atlas="annee-choisie">
              {annee}
            </span>
            <button type="button" disabled={plusRecente === undefined} onClick={() => plusRecente !== undefined && setAnnee(plusRecente)} aria-label="Année d’après" className="flex h-14 w-14 flex-none items-center justify-center rounded-full disabled:opacity-30" style={{ color: colors.or }} data-atlas="annee-d-apres">
              <Icone nom="suivant" taille={26} epaisseur={2} />
            </button>
          </div>
          <p className="mx-6 mt-2.5 text-center text-[15px]" style={{ color: colors.inkSoft }}>
            {deLAnnee.length > 1 ? `${deLAnnee.length} dossiers` : "1 dossier"},{" "}
            {bilans === 0 ? "aucun bilan du comptable" : deLAnnee.length === 1 ? "son bilan du comptable" : bilans > 1 ? `${bilans} bilans du comptable` : "1 bilan du comptable"}
          </p>
          <ul className="mx-6" data-atlas="dossiers-ranges">
            {deLAnnee.map((d, i) => (
              <Dossier key={d.id} d={d} factures={factures} premier={i === 0} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Dossier({ d, factures, premier }: { d: DossierAffiche; factures: Facture[]; premier: boolean }) {
  const [enCours, demarrer] = useTransition();
  const [ajout, setAjout] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);
  const [lien, setLien] = useState<string | null>(null);
  const [photoDuBilan, setPhotoDuBilan] = useState<string | null>(null);
  const [copie, setCopie] = useState(false);

  function envoyer() {
    setRefus(null);
    demarrer(async () => {
      const r = await envoyerAuComptableAction(d.id);
      if (!r.ok) setRefus(r.raison);
      else setLien(adressePourLeClient(window.location.origin) + r.chemin);
    });
  }

  async function copier(texte: string) {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(true);
    } catch {
      // Le presse-papiers refusé (page non sécurisée) : le lien reste affiché,
      // il se sélectionne à la main.
      setCopie(false);
    }
  }
  const photo = useRef<HTMLInputElement>(null);
  const pdf = useRef<HTMLInputElement>(null);

  function deposer(fichier: File | undefined) {
    if (!fichier) return;
    setRefus(null);
    demarrer(async () => {
      const fd = new FormData();
      fd.set("dossierId", d.id);
      fd.set("fichier", fichier);
      const r = await ajouterBilanAction(fd);
      if (!r.ok) setRefus(r.raison);
      else setAjout(false);
    });
  }

  function retirer(id: string) {
    setRefus(null);
    demarrer(async () => {
      const r = await retirerBilanAction(id);
      if (!r.ok) setRefus(r.raison);
    });
  }

  return (
    <li className="pb-5 pt-[18px]" style={premier ? undefined : { boxShadow: `inset 0 1px 0 ${colors.line}` }} data-atlas="dossier-range">
      <p className="text-[20px] leading-[1.25]" style={{ fontFamily: font.display }}>
        {d.nom}
      </p>
      <p className={`mt-1.5 text-[14.5px] leading-[1.45] ${d.echeance ? "font-semibold" : ""}`} style={{ color: d.echeance ? colors.alert : colors.inkSoft }}>
        {d.echeance ? `Sera effacé le ${d.echeance}` : d.detail}
      </p>

      {photoDuBilan && <VisionneusePhoto photos={[photoDuBilan]} rang={0} onRang={() => {}} onFermer={() => setPhotoDuBilan(null)} />}

      {d.bilans.map((b) => (
        <div key={b.id} className="mt-3 flex items-center gap-3 rounded-[14px] py-1 pl-4 pr-2" style={{ backgroundColor: colors.card }} data-atlas="bilan-range">
          <span className="min-w-0 flex-1 py-2 text-[14px]" style={{ color: colors.inkSoft }}>
            <b className="block text-[15px] font-semibold" style={{ color: colors.ink }}>
              Bilan du comptable
            </b>
            Ajouté le {b.ajoute}
          </span>
          {b.nature === "pdf" ? (
            <Link href={adresseDeLaVisionneuse(`/termines/comptable/bilans/${b.id}/pdf`, { surtitre: "Bilan du comptable", titre: d.nom })} className="flex min-h-[44px] items-center px-2 text-[15px] font-medium" style={{ color: colors.ink }} data-atlas="ouvrir-bilan">
              Ouvrir
            </Link>
          ) : (
            // La photo en grand, dans l'appli : ouverte dans Safari, elle
            // n'avait pas de retour (sa règle du 24 décembre 2026).
            <button type="button" onClick={() => setPhotoDuBilan(`/termines/comptable/bilans/${b.id}/photo`)} className="flex min-h-[44px] items-center px-2 text-[15px] font-medium" style={{ color: colors.ink }} data-atlas="ouvrir-bilan">
              Ouvrir
            </button>
          )}
          <button type="button" disabled={enCours} onClick={() => retirer(b.id)} className="min-h-[44px] px-2 text-[15px] font-medium" style={{ color: colors.inkSoft }}>
            Retirer
          </button>
        </div>
      ))}

      {ajout ? (
        <div className="mt-3 flex flex-col gap-2">
          <button type="button" disabled={enCours} onClick={() => photo.current?.click()} className={creux} style={styleCreux}>
            <Icone nom="photo" taille={21} />
            Photographier les pages
          </button>
          <button type="button" disabled={enCours} onClick={() => pdf.current?.click()} className={creux} style={styleCreux}>
            <Icone nom="document" taille={21} />
            Choisir le PDF reçu
          </button>
          <button type="button" disabled={enCours} onClick={() => setAjout(false)} className={texte} style={{ color: colors.inkSoft }}>
            Annuler
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setAjout(true)} className={`mt-3 ${creux}`} style={styleCreux} data-atlas="ajouter-bilan">
          <Icone nom="plus" taille={21} />
          Ajouter le bilan du comptable
        </button>
      )}

      {d.verification.texte && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[14px] font-semibold" style={{ backgroundColor: colors.carteVertFond, color: colors.carteVertTexte }} data-atlas="verification-du-comptable">
          <i className="inline-block h-[7px] w-[7px] rounded-full" style={{ backgroundColor: "currentColor" }} />
          {d.verification.texte}
        </p>
      )}

      {/* L'attestation sous le compte du comptable : la seule ligne que sa
          planche du 27 octobre ajoute. Le reste garde sa place (sa règle du
          11 septembre : on change le texte, jamais la place). */}
      {d.attestation && (
        <div className="mt-2.5 flex items-center gap-3 rounded-[14px] py-1 pl-3 pr-2" style={{ backgroundColor: colors.card }} data-atlas="attestation-du-comptable">
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl" style={{ backgroundColor: TEINTE_DU_TON[d.attestation.ton].fond, color: TEINTE_DU_TON[d.attestation.ton].texte }}>
            <Icone nom="document" taille={21} />
          </span>
          <span className="min-w-0 flex-1 py-2 text-[14px]" style={{ color: colors.inkSoft }}>
            <b className="block text-[15px] font-semibold" style={{ color: colors.ink }}>
              Attestation du comptable
            </b>
            {d.attestation.detail}
            {d.attestation.perimee && (
              <span className="block font-semibold" style={{ color: colors.carteAmbreTexte }}>
                Le dossier a changé depuis.
              </span>
            )}
          </span>
          <Link href={adresseDeLaVisionneuse(`/termines/comptable/attestations/${d.attestation.id}/pdf`, { surtitre: "Attestation du comptable", titre: d.nom })} className="flex min-h-[44px] items-center px-2 text-[15px] font-medium" style={{ color: colors.ink }} data-atlas="ouvrir-attestation">
            Ouvrir
          </Link>
        </div>
      )}

      {/* Le renvoi à corriger, sous le compte du comptable comme l'attestation
          (sa planche du 27 octobre 2026). C'est connecté : ce qu'il corrige
          ici repasse sur le lien du comptable ; seul le prévenir se fait. */}
      {d.retour?.etat === "demande" && (
        <div className="mt-2.5 rounded-[14px] px-4 pb-3.5 pt-3" style={{ backgroundColor: colors.carteAmbreFond }} data-atlas="correction-demandee">
          <p className="flex items-center gap-2 text-[14.5px] font-bold" style={{ color: colors.carteAmbreTexte }}>
            <i className="inline-block h-[7px] w-[7px] rounded-full" style={{ backgroundColor: "currentColor" }} />
            {d.retour.titre}
          </p>
          {d.retour.message && (
            <p className="mt-1.5 text-[17px] italic leading-[1.4]" style={{ fontFamily: font.display, color: colors.ink }}>
              «&nbsp;{d.retour.message}&nbsp;»
            </p>
          )}
          <p className="mt-1 text-[14px]" style={{ color: colors.inkSoft }}>
            {d.retour.texte}
          </p>
        </div>
      )}
      {d.retour?.etat === "corrige" && (
        <div className="mt-2.5 rounded-[18px] px-5 pb-[18px] pt-3.5" style={{ backgroundColor: colors.carteVertFond }} data-atlas="tout-corrige">
          <p className="flex items-center gap-2 text-[15px] font-bold" style={{ color: colors.carteVertTexte }}>
            <i className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: "currentColor" }} />
            Tout est corrigé
          </p>
          <p className="mt-1.5 text-[15px] leading-[1.45]" style={{ color: colors.ink }}>
            Vos corrections sont déjà sur son lien.
          </p>
          <a href={d.retour.mailto} className="atlas-plein mt-3.5 inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-full px-5 text-[16px] font-medium" style={{ backgroundColor: colors.plein, color: colors.card }} data-atlas="prevenir-mon-comptable">
            <Icone nom="email" taille={21} />
            Prévenir mon comptable
          </a>
        </div>
      )}

      {/* Le fichier se MONTRE : son nom, sa taille, et un appui l'ouvre (sa remarque du
          27 octobre 2026 : « je ne sais pas où est le dossier »). */}
      <Link
        href={adresseDeLaVisionneuse(pdfDuDossier(d.id), { surtitre: "Dossier justifié", titre: d.nom })}
        className="mt-3.5 flex min-h-[72px] items-center gap-3.5 rounded-[18px] px-3.5 py-3"
        style={styleCreux}
        data-atlas="ouvrir-dossier"
      >
        <span className="flex h-[56px] w-[46px] flex-none items-end justify-center rounded-[8px] pb-1.5 text-[11px] font-bold tracking-[0.06em]" style={{ backgroundColor: colors.card, boxShadow: `inset 0 0 0 1px ${colors.line}`, color: colors.alert }} aria-hidden="true">
          PDF
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold leading-[1.3] [overflow-wrap:anywhere]">{`Dossier justifié, ${d.nom}.pdf`}</span>
          <span className="mt-0.5 block text-[14px]" style={{ color: colors.inkSoft }}>
            {d.fichier}
          </span>
        </span>
        <span style={{ color: colors.chevron }}>
          <Icone nom="suivant" taille={20} epaisseur={2} />
        </span>
      </Link>

      {/* L'Excel et le FEC sous le PDF, chacun sa ligne de fichier : ils ne se
          regardent pas dans la visionneuse, un appui les range. */}
      {d.autres.map((f) => (
        <BoutonTelechargerDocument
          key={f.forme}
          fichier={`/termines/comptable/dossiers/${d.id}/${f.forme}`}
          nom={f.nom}
          className="mt-2 flex min-h-[72px] w-full items-center gap-3.5 rounded-[18px] px-3.5 py-3 text-left"
          style={styleCreux}
          dataAtlas={`telecharger-${f.forme}`}
        >
          <span
            className="flex h-[56px] w-[46px] flex-none items-end justify-center rounded-[8px] pb-1.5 text-[11px] font-bold tracking-[0.06em]"
            style={{ backgroundColor: colors.card, boxShadow: `inset 0 0 0 1px ${colors.line}`, color: f.forme === "excel" ? colors.carteVertTexte : colors.ink }}
            aria-hidden="true"
          >
            {f.forme === "excel" ? "XLSX" : "FEC"}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold leading-[1.3] [overflow-wrap:anywhere]">{f.nom}</span>
            <span className="mt-0.5 block text-[14px]" style={{ color: colors.inkSoft }}>
              {f.quoi}
            </span>
          </span>
          <span style={{ color: colors.or }}>
            <Icone nom="telecharger" taille={20} />
          </span>
        </BoutonTelechargerDocument>
      ))}

      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <BoutonTelechargerDocument fichier={pdfDuDossier(d.id)} nom={`Dossier justifié, ${d.nom}.pdf`} className={geste} style={styleCreux} dataAtlas="telecharger-dossier">
          <span style={{ color: colors.or }}>
            <Icone nom="telecharger" taille={22} />
          </span>
          Télécharger
        </BoutonTelechargerDocument>
        <button type="button" disabled={enCours} onClick={envoyer} className={geste} style={styleCreux} data-atlas="envoyer-au-comptable">
          <span style={{ color: colors.or }}>
            <Icone nom="envoyer" taille={22} />
          </span>
          Envoyer au comptable
        </button>
      </div>

      {/* Le lien sans sa longue adresse : elle ne se lit pas, elle se transmet.
          Elle reste dans le courriel, le presse-papiers et « Voir la page ». */}
      {lien && (
        <div className="mt-3 rounded-[18px] px-[18px] py-4" style={{ backgroundColor: colors.card }} data-atlas="lien-du-comptable" data-lien={lien}>
          <p className="text-[15px] leading-[1.45]" style={{ color: colors.ink }}>
            Le lien privé de votre comptable est prêt. Il marche un an.
          </p>
          <div className="mt-3.5 flex flex-col gap-0.5">
            <a
              href={`mailto:?subject=${encodeURIComponent(`Dossier justifié, ${d.nom.toLowerCase()}`)}&body=${encodeURIComponent(`Bonjour,\n\nVoici mon dossier justifié, à vérifier ligne par ligne :\n${lien}\n\nBonne journée`)}`}
              className="atlas-plein inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-full px-5 text-[16px] font-medium"
              style={{ backgroundColor: colors.plein, color: colors.card }}
              data-atlas="envoyer-par-email"
            >
              <Icone nom="email" taille={21} />
              Envoyer par e-mail
            </a>
            <button type="button" onClick={() => copier(lien)} className={texte} style={{ color: colors.inkSoft }} data-atlas="copier-lien">
              {copie ? "Lien copié" : "Copier le lien"}
            </button>
            <a href={`${lien}?apercu=1`} className={`flex items-center justify-center ${texte}`} style={{ color: colors.inkSoft }} data-atlas="voir-la-page-du-comptable">
              Voir la page qu’il ouvre
            </a>
          </div>
        </div>
      )}

      {d.verification.rejets.length > 0 && (
        <div className="mt-3 flex flex-col gap-2.5" data-atlas="rejets-du-comptable">
          {d.verification.rejets.map((a) => (
            <CarteARegarder key={a.id} a={a} factures={factures} />
          ))}
        </div>
      )}

      <input ref={photo} type="file" accept={ACCEPT_PHOTOS} className="hidden" onChange={(e) => deposer(e.target.files?.[0])} data-atlas="photo-bilan" />
      <input ref={pdf} type="file" accept="application/pdf" className="hidden" onChange={(e) => deposer(e.target.files?.[0])} data-atlas="fichier-bilan" />
      {refus && (
        <p role="alert" className="mt-2 rounded-lg px-3 py-2 text-[13px]" style={{ backgroundColor: colors.carteRougeFond, color: colors.carteRougeTexte }}>
          {refus}
        </p>
      )}
    </li>
  );
}
