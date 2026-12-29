"use client";

import { useState } from "react";
import Image from "next/image";
import { colors, couleursDocument, font, voile } from "@/lib/design-tokens";
import { moisDuPatron } from "@/lib/jour";
import { encreSurFond, LOGO_HAUTEUR, LOGO_LARGEUR_MAX, typographieDe, type Allure } from "@/lib/allure-documents";
import {
  autreDuDocument,
  boite,
  estSousLesLignes,
  fondSurLaPage,
  HAUTEUR_PAGE,
  LARGEUR_PAGE,
  teteDuDocument,
  texteDuDocument,
  type LogoPose,
  type PlacesDuPapier,
  type TailleImage,
} from "@/lib/places-du-papier";
import type { DocumentHabille } from "@/lib/reglages-du-papier";
import { largeurDesColonnes, tableauImprime, type FormeEnCases, type PartieImprimee, type Situation } from "@/lib/tableau-en-cases";
import { teintesDuTon, type Ton } from "@/components/atlas/reglages/PlageTon";
import Picto from "@/components/atlas/reglages/Picto";
import { TexteDessine, useTextesALEcran } from "./texte-encadre";

/**
 * LES PIÈCES COMMUNES AUX QUATRE ÉCRANS DE « DEVIS & FACTURES ».
 *
 * **Elles vivaient dans `DocumentsClient.tsx`, qui portait les six blocs d'un
 * seul écran de 4 350 px.** Le 7 septembre 2026, le patron a tranché : *« on
 * coupe »* (`appli/couper-devis-et-factures.html`). L'écran est devenu un
 * sommaire de quatre lignes menant à quatre écrans courts, et ces pièces-là,
 * qui servent dans plusieurs écrans, se seraient recopiées d'un fichier à
 * l'autre. Deux copies d'un interrupteur, c'est un jour deux interrupteurs qui
 * ne se ressemblent plus (`CLAUDE.md` §3).
 *
 * **Redessinées d'après la planche des Réglages soignés** (26 octobre 2026,
 * `appli/soignee/reglages-documents.html`) : le libellé en serif, le chiffre en
 * grand avec son unité dorée, et ce qui part chez le client sur du papier.
 */

/**
 * LE PAPIER : ce que le client tient dans la main.
 *
 * **Il ne suit pas la charte, et c'est délibéré** (« Ce qui part chez le client
 * ne suit pas la charte », sa planche) : le message, ce que le devis dira, les
 * conditions générales et l'aperçu du devis se lisent sur le papier de ses
 * documents (`couleursDocument`), en Nuit comme en Origine. Un message dessiné
 * en crème sur fond noir serait un message que son client ne reçoit pas.
 */
export const ombrePapier = `0 1px 2px ${voile(couleursDocument.encre, 0.12)}, inset 0 0 0 1px ${voile(couleursDocument.encre, 0.06)}`;
export const stylePapier: React.CSSProperties = {
  backgroundColor: couleursDocument.papier,
  color: couleursDocument.encre,
  borderRadius: 10,
  boxShadow: ombrePapier,
};

/**
 * Le numéro d'exemple, montré sur l'écran du numéro et sur l'aperçu du devis.
 *
 * **L'année vient de l'HORLOGE, jamais d'un millésime écrit à la main** : c'est
 * exactement le défaut que le réglage du numéro a corrigé le 26 août 2026.
 */
export const EXEMPLE_NUMERO = {
  ...moisDuPatron(new Date()),
  numero: 12,
};

/**
 * Un réglage : son interrupteur, et ce qu'il déplie.
 *
 * **Toute la ligne bascule, pas seulement la piste** : 64 px sous le pouce, le
 * libellé compris (sa planche).
 *
 * **Éteint, rien ne se déplie.** Un champ sous un réglage coupé invite à le
 * remplir pour rien, arrêté sur la planche du plan des réglages.
 */
export function Reglage({
  nom,
  dit,
  allume,
  onBascule,
  children,
}: {
  nom: string;
  dit: string;
  allume: boolean;
  onBascule: (v: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="relative">
      {/* Le filet se pose au-dessus de chaque réglage ; le paquet rogne le premier. */}
      <span aria-hidden className="absolute inset-x-0 -top-px h-px" style={{ backgroundColor: colors.line }} />
      <button
        type="button"
        role="switch"
        aria-checked={allume}
        onClick={() => onBascule(!allume)}
        className="flex min-h-[64px] w-full items-center gap-[14px] py-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[18px] leading-[1.25]" style={{ fontFamily: font.display, color: colors.ink }}>
            {nom}
          </span>
          <span className="mt-0.5 block text-[14px] leading-[1.4]" style={{ color: colors.inkSoft }}>
            {dit}
          </span>
        </span>
        {/* 52 × 32 : la piste tient la cible de 44 px avec la hauteur de sa
            ligne, et reste sous le pouce sans écraser le libellé. Allumée, elle
            prend le vert des boutons, celui de la boîte des planches soignées
            qu'il a regardée le 26 octobre 2026 ; sur Nuit et Sylve ce vert est
            clair, et la pastille sombre (`card`) s'y lit. */}
        <span
          aria-hidden="true"
          className="relative h-8 w-[52px] flex-none rounded-full transition-colors"
          style={{ backgroundColor: allume ? colors.plein : voile(colors.ink, 0.18) }}
        >
          <span
            className="absolute top-[3px] h-[26px] w-[26px] rounded-full transition-all"
            style={{ left: allume ? 23 : 3, backgroundColor: colors.card }}
          />
        </span>
      </button>
      {allume && children && <div className="pb-4">{children}</div>}
    </div>
  );
}

/** Un nombre en grand et son unité dorée, sur une plage crème. */
export function Chiffre({
  valeur,
  unite,
  apres,
  bornes,
  onEcrire,
  onFini,
}: {
  valeur: number | null;
  unite: string;
  apres: string;
  bornes: { min: number; max: number };
  onEcrire: (n: number) => void;
  onFini: (n: number) => void;
}) {
  return (
    <label
      className="flex min-h-[56px] items-center gap-2.5 rounded-[10px] px-3.5 focus-within:shadow-[inset_0_0_0_2px_var(--atlas-or,#B98B47)]"
      style={{ backgroundColor: colors.cream }}
    >
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={`${unite === "%" ? "Pourcentage" : "Nombre de jours"}, entre ${bornes.min} et ${bornes.max}`}
        value={valeur ?? ""}
        onChange={(e) => onEcrire(Number(e.target.value.replace(/\D/g, "")) || 0)}
        onBlur={(e) => onFini(Number(e.target.value.replace(/\D/g, "")) || 0)}
        className="w-[3.4ch] border-0 bg-transparent p-0 outline-none"
        style={{
          fontFamily: font.display,
          fontSize: 24,
          lineHeight: 1,
          color: colors.ink,
          fontVariantNumeric: "tabular-nums lining-nums",
        }}
      />
      <span style={{ fontFamily: font.display, fontSize: 20, lineHeight: 1, color: colors.or }}>{unite}</span>
      {/* **Aucun montant ici.** Un « soit 1 044 € » se contredirait au premier
          chiffre changé, vu sur la planche le 13 août, jamais par un test. */}
      <span className="ml-auto text-right text-[14.5px] leading-[1.3]" style={{ color: colors.inkSoft }}>
        {apres}
      </span>
    </label>
  );
}

/**
 * Un texte libre, sur plusieurs lignes.
 *
 * **Il n'a plus de forme courte depuis le 18 septembre 2026** : la seule case
 * d'une ligne, les moyens de paiement, est devenue trois choix
 * (`MOYENS_ACCEPTES`), et une branche que plus rien n'emprunte ne reste pas
 * (`CLAUDE.md` §4 quinquies).
 *
 * `papier` : le texte part tel quel chez le client (les conditions générales),
 * il s'écrit donc sur son papier.
 */
export function Libre({
  valeur,
  exemple,
  lignes = 2,
  aria,
  papier = false,
  onEcrire,
  onFini,
}: {
  valeur: string;
  exemple: string;
  /** Hauteur du champ, en lignes. Deux pour un texte de pied ; bien plus pour des conditions générales. */
  lignes?: number;
  /** Le nom du champ pour qui ne le voit pas. Sans lui, celui du réglage historique. */
  aria?: string;
  papier?: boolean;
  onEcrire: (t: string) => void;
  onFini: (t: string) => void;
}) {
  return (
    <textarea
      value={valeur}
      placeholder={exemple}
      rows={lignes}
      aria-label={aria ?? "Texte ajouté en bas de chaque document"}
      onChange={(e) => onEcrire(e.target.value)}
      onBlur={(e) => onFini(e.target.value)}
      className="block w-full resize-none rounded-[10px] border-0 px-4 py-3.5 outline-none focus:shadow-[inset_0_0_0_2px_var(--atlas-or,#B98B47)]"
      // 16 px, jamais moins : en dessous, iOS agrandit la page à la mise au point.
      style={
        papier
          ? { ...stylePapier, fontSize: 16, lineHeight: 1.55 }
          : { backgroundColor: colors.cream, color: colors.ink, fontSize: 16, lineHeight: 1.5 }
      }
    />
  );
}

/**
 * L'état d'une chose, un point ET un mot, jamais la couleur seule (la boîte
 * des planches soignées). Sans ton, il est neutre : « Le vôtre ».
 */
export function Etat({ ton, children, dataAtlas }: { ton?: Ton; children: React.ReactNode; dataAtlas?: string }) {
  // L'or n'est pas une plage teintée ici mais un liseré : un chiffre à retenir
  // se cerne, il ne se remplit pas (`.etat[data-ton="or"]` de la boîte).
  const style: React.CSSProperties =
    ton === "or"
      ? { color: colors.or, boxShadow: `inset 0 0 0 1px ${voile(colors.or, 0.6)}` }
      : ton
        ? { backgroundColor: teintesDuTon(ton).fond, color: teintesDuTon(ton).texte }
        : { backgroundColor: voile(colors.ink, 0.06), color: colors.inkSoft };
  return (
    <span
      data-atlas={dataAtlas}
      className="inline-flex min-h-[28px] items-center gap-[7px] whitespace-nowrap rounded-full px-[11px] text-[13.5px] font-semibold leading-none"
      style={style}
    >
      <span aria-hidden className="h-[7px] w-[7px] flex-none rounded-full" style={{ backgroundColor: "currentColor" }} />
      {children}
    </span>
  );
}

/**
 * « Enregistré au fur et à mesure. », la coche verte devant : le numéro
 * s'enregistre seul, sans bouton, et il doit le lire.
 */
export function Enregistre({ enCours }: { enCours: boolean }) {
  return (
    <p className="mx-6 mt-[18px] flex items-center gap-2 text-[14.5px]" style={{ color: colors.inkSoft }}>
      <span style={{ color: colors.carteVertTexte }}>
        <Picto nom="coche" taille={18} epaisseur={2.2} />
      </span>
      {enCours ? "Enregistrement…" : "Enregistré au fur et à mesure."}
    </p>
  );
}

/**
 * L'allure de la page, en petit, sans un seul chiffre calculé.
 *
 * **L'encre vient de `encreSurFond`, la MÊME fonction que le PDF.** L'écrire
 * une seconde fois ici donnerait, tôt ou tard, un aperçu lisible et un devis
 * qui ne l'est pas, et c'est le devis que le client reçoit (`CLAUDE.md` §3).
 *
 * **Le titre à gauche, le numéro à droite, comme le PDF** (`document-commun.ts`,
 * sa planche du 14 septembre 2026). L'aperçu centrait « DEVIS » depuis le
 * 23 août : il montrait une mise en page que le document n'a plus.
 *
 * **Ses textes et le fond de page y sont** (sa planche du 8 décembre 2026) :
 * chaque texte à l'échelle du premier logo, comme les autres logos, ceux du
 * haut dans l'en-tête et ceux d'en bas sous le total (sa demande du
 * 26 décembre : la phrase sous les lignes) ; le fond derrière tout, à la part
 * de la page qu'il occupe sur le papier.
 */
export function Feuille({
  document,
  allure,
  logos,
  places,
  fond: fondCle,
  nom,
  numero,
  forme,
  situation,
}: {
  /** Le devis ou la facture : son titre. */
  document: DocumentHabille;
  allure: Allure;
  /** Ses logos, le sien d'abord. */
  logos: LogoPose[];
  /** Où il a placé ses logos, son texte et son fond (« Placer mon logo »), ou `null` : la page du jour. */
  places: PlacesDuPapier | null;
  /** L'image propre du fond de page, ou `null` : il porte son logo. */
  fond: string | null;
  nom: string;
  /** Le numéro d'exemple, au format qu'il a choisi. */
  numero: string;
  /** Sa pièce en cases (sa planche du 27 décembre 2026), ou `null` : la forme Cause. */
  forme: FormeEnCases | null;
  /** Ce que ses pièces ordinaires imprimeront de ce tableau : sous son régime de TVA. */
  situation: Situation;
}) {
  const { encre, encreDouce } = encreSurFond(allure.fond);
  const typo = typographieDe(allure.typographie);
  // La taille de chaque logo se lit sur l'image même, comme le PDF la lit ;
  // rangée par clé de stockage, une image changée se remesure.
  const [tailles, setTailles] = useState<Record<string, TailleImage>>({});
  const mesurer = (cle: string) => (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth: largeur, naturalHeight: hauteur } = e.currentTarget;
    setTailles((avant) => ({ ...avant, [cle]: { largeur, hauteur } }));
  };
  const premier = logos[0] ?? null;
  const taillePremier = premier ? tailles[premier.cle] : undefined;
  // Le repère des autres et du texte : le premier logo ; sans aucun logo, la
  // place du jour d'un logo carré, qui ne prend aucune hauteur.
  const tete = taillePremier ? teteDuDocument(places, taillePremier.largeur, taillePremier.hauteur) : premier ? null : teteDuDocument(null, 1, 1);
  const apercu = tete ? apercuDuLogo(tete) : null;
  const sienVisible = !!premier && places?.tete?.visible !== false;
  // Les autres, ceux que les places allument : le PDF ne pose qu'eux.
  const autres = logos.slice(1).flatMap((l) => {
    const place = l.id ? places?.autres?.[l.id] : undefined;
    return place?.visible ? [{ ...l, place }] : [];
  });
  const poses = autres.map((l) => {
    const taille = tailles[l.cle];
    const r = taille && tete && apercu ? autreDuDocument(l.place, taille.largeur, taille.hauteur) : null;
    return { ...l, pose: r && tete && apercu ? apercuDUnAutre(r, tete, apercu, sienVisible) : null };
  });
  // Ses textes, mesurés dans la police même du PDF ; vide, le papier ne pose
  // pas un texte. Ceux du haut se posent comme un autre logo ; ceux d'en bas,
  // à l'échelle du premier logo, sous le total.
  const textes = places?.textes ?? [];
  const ecrits = useTextesALEcran(textes, typo.fichiers);
  const surLePapier = textes.flatMap((style, i) => {
    const ecrit = ecrits?.[i];
    const pose = ecrit && !ecrit.vide ? texteDuDocument(style, ecrit.compose.mesure) : null;
    return pose && ecrit ? [{ style, ecrit, pose, enBas: estSousLesLignes(boite(pose)) }] : [];
  });
  const textesDuHaut = surLePapier.flatMap((x) =>
    !x.enBas && tete && apercu ? [{ ...x, apercu: apercuDUnAutre({ ...x.pose, intensite: 1, visible: true }, tete, apercu, sienVisible) }] : []
  );
  const echelle = tete && apercu ? apercu.hauteur / tete.h : null;
  const textesDuBas = surLePapier.filter((x) => x.enBas);
  // Le fond porte l'image qu'il lui a donnée, sinon son logo. La feuille est
  // la première page du document : il y est si « Sur le devis », ou « Sur la
  // facture », est allumé, la même règle que le papier.
  const fond = places?.fond && fondSurLaPage(places.fond, "document") ? places.fond : null;
  const sien = logos.find((l) => l.id === null);
  const srcDuFond = fondCle ? `/api/fichiers/${fondCle}` : sien ? `/api/fichiers/${sien.cle}` : null;
  // Le nom passe sous le plus bas de tous.
  const dessous = Math.max(6, ...poses.map((p) => p.pose?.dessous ?? 0), ...textesDuHaut.map((x) => x.apercu.dessous));
  return (
    <div
      data-atlas="allure-feuille"
      aria-label="L'allure de la page"
      // `relative` : les autres logos se posent par rapport à la feuille.
      // `overflow-hidden` : un logo poussé au bord ne déborde pas l'aperçu.
      className="relative overflow-hidden rounded-[8px] px-4 pb-3.5 pt-4"
      style={{
        backgroundColor: allure.fond,
        color: encre,
        fontFamily: typo.pileCss ?? undefined,
        boxShadow: ombrePapier,
        // Le fond passe sous tout ce qui s'écrit, sans passer sous la feuille.
        isolation: "isolate",
      }}
    >
      {fond && srcDuFond && (
        <Image
          src={srcDuFond}
          alt=""
          width={LOGO_LARGEUR_MAX}
          height={LOGO_HAUTEUR}
          unoptimized
          data-atlas="allure-feuille-fond"
          className="pointer-events-none absolute max-w-none"
          style={{
            zIndex: -1,
            width: `${(fond.w / LARGEUR_PAGE) * 100}%`,
            height: "auto",
            left: `${(fond.x / LARGEUR_PAGE) * 100}%`,
            top: `${(fond.t / HAUTEUR_PAGE) * 100}%`,
            opacity: fond.intensite,
            transform: fond.a ? `rotate(${fond.a}deg)` : undefined,
          }}
        />
      )}
      {/* `unoptimized` : le logo vient de sa route de fichiers, derrière sa
          session ; l'optimiseur d'images de Next ne la traverserait pas.
          Caché dans « Placer mon logo », il ne garde aucune place, comme sur
          le PDF ; il reste seulement le repère des autres, sans hauteur. */}
      {premier && (sienVisible || autres.length > 0 || textesDuHaut.length > 0) && (
        <Image
          src={`/api/fichiers/${premier.cle}`}
          alt=""
          width={LOGO_LARGEUR_MAX}
          height={LOGO_HAUTEUR}
          unoptimized
          onLoad={mesurer(premier.cle)}
          className="mb-1.5 block h-[30px] w-auto object-contain"
          style={
            apercu
              ? {
                  ...apercu.style,
                  marginBottom: dessous,
                  ...(sienVisible ? {} : { height: 0, visibility: "hidden" as const }),
                }
              : undefined
          }
        />
      )}
      {poses.map((l) => (
        <Image
          key={l.cle}
          src={`/api/fichiers/${l.cle}`}
          alt=""
          width={LOGO_LARGEUR_MAX}
          height={LOGO_HAUTEUR}
          unoptimized
          onLoad={mesurer(l.cle)}
          className="pointer-events-none absolute max-w-none object-contain"
          // Mesuré d'abord, posé ensuite : sans sa taille, il ne se montre pas.
          style={l.pose ? l.pose.style : { visibility: "hidden", left: 0, top: 0 }}
        />
      ))}
      {/* Sans logo, ses textes gardent leur place au-dessus du nom. */}
      {!premier && textesDuHaut.length > 0 && <div aria-hidden style={{ height: dessous }} />}
      {textesDuHaut.map((x, i) => (
        <div
          key={i}
          data-atlas={i === 0 ? "allure-feuille-texte" : `allure-feuille-texte-${i + 1}`}
          className="pointer-events-none absolute"
          style={x.apercu.style}
        >
          <TexteDessine style={x.style} ecrit={x.ecrit} />
        </div>
      ))}
      {forme ? (
        <TableauEnMiniature forme={forme} situation={situation} encre={encre} nom={nom} />
      ) : (
        <>
          <p className="text-[19px] leading-[1.15]">{nom || "Votre entreprise"}</p>
          {/* Les coordonnées et le numéro s'écrivent à l'encre, comme sur le papier
              (`teintesDe` : `coordonnees` et `etiquette` valent l'encre depuis le
              17 septembre 2026, §378) : en encre douce, la miniature annonçait un
              gris que le devis n'a pas (§728). L'encre douce reste aux filets. */}
          <p className="mt-[3px] text-[13px]" style={{ color: encre }}>
            Adresse, SIRET, téléphone
          </p>
          <div className="mb-[9px] mt-2.5 h-[1.5px]" style={{ backgroundColor: encre }} />
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-[15px] tracking-[0.2em]">{TITRE_DE_LA_PIECE[document]}</span>
            <span className="text-[13px]" style={{ color: encre, fontVariantNumeric: "tabular-nums" }}>
              n° {numero}
            </span>
          </p>
          <p className="mb-1 mt-[9px] text-[13px] font-bold tracking-[0.1em]" style={{ color: allure.accent }}>
            CLIENT et LIEU DES TRAVAUX
          </p>
          {["Taille de haie", "Évacuation des déchets"].map((l) => (
            <div
              key={l}
              className="flex items-center justify-between py-1 text-[13.5px]"
              style={{ boxShadow: `inset 0 -1px 0 ${voile(encreDouce, 0.45)}` }}
            >
              <span>{l}</span>
              {/* Un trait, pas un montant : l'aperçu ne porte aucun prix. Il tient
                  la place d'un montant, que le papier écrit à l'encre. */}
              <span aria-hidden className="block h-[2px] w-[14px]" style={{ backgroundColor: encre }} />
            </div>
          ))}
          {/* **Le total reste à l'ENCRE, et c'est ce que le PDF fait.** Il a été
              dessiné en accent sur la planche du 7 septembre 2026, à tort : la
              fabrique (`document-commun.ts`) ne colore que les intitulés de parties
              et la remise. Un aperçu qui colore ce que le document ne colore pas
              est un aperçu qui ment. */}
          <p className="mt-2 text-right text-[14px]" style={{ color: encre }}>
            Total TTC
          </p>
        </>
      )}
      {/* Ses textes sous les lignes : à la même part de la largeur que sur le
          papier, centrés s'il les a centrés. */}
      {echelle !== null &&
        textesDuBas.map((x, i) => {
          const largeur = x.pose.w * echelle;
          const part = LARGEUR_PAGE - x.pose.w > 0.5 ? Math.min(Math.max(x.pose.x / (LARGEUR_PAGE - x.pose.w), 0), 1) : 0.5;
          return (
            <div
              key={i}
              data-atlas={i === 0 ? "allure-feuille-texte-bas" : `allure-feuille-texte-bas-${i + 1}`}
              className="pointer-events-none relative mt-2.5"
              style={{
                width: largeur,
                height: x.pose.h * echelle,
                marginLeft: `max(0px, calc((100% - ${largeur}px) * ${part}))`,
                transform: x.pose.a ? `rotate(${x.pose.a}deg)` : undefined,
              }}
            >
              <TexteDessine style={x.style} ecrit={x.ecrit} />
            </div>
          );
        })}
    </div>
  );
}

/** Le haut et les côtés de la feuille (`pt-4`, `px-4`). */
const BORD_FEUILLE = 16;

/**
 * Le logo de l'aperçu, à sa place (sa planche du 8 décembre 2026). L'aperçu
 * reste collé en haut de l'écran : un logo grandi ne doit pas lui prendre la
 * page, donc sa hauteur se borne. Il se pose dans la largeur de la feuille à
 * la même part que dans celle du papier ; l'angle et la visibilité sont les
 * siens.
 */
function apercuDuLogo(tete: ReturnType<typeof teteDuDocument>) {
  const hauteur = Math.min(Math.max(tete.h * 0.88, 14), 64);
  const largeur = (hauteur * tete.w) / tete.h;
  const part = LARGEUR_PAGE - tete.w > 0.5 ? Math.min(Math.max(tete.x / (LARGEUR_PAGE - tete.w), 0), 1) : 0.5;
  const style: React.CSSProperties = {
    height: hauteur,
    width: largeur,
    marginLeft: `max(0px, calc((100% - ${largeur}px) * ${part}))`,
    transform: tete.a ? `rotate(${tete.a}deg)` : undefined,
    opacity: tete.intensite,
  };
  return { hauteur, largeur, part, style };
}

/**
 * Un autre logo de l'aperçu : **son écart au premier, à l'échelle du
 * premier**, comme la planche. À la part de la place libre, deux logos voisins
 * sur la page se chevauchaient dans l'aperçu. `dessous` dit ce qu'il faut
 * laisser sous le premier pour que le nom passe sous lui.
 */
function apercuDUnAutre(
  r: NonNullable<ReturnType<typeof autreDuDocument>>,
  tete: ReturnType<typeof teteDuDocument>,
  premier: ReturnType<typeof apercuDuLogo>,
  sienVisible: boolean
): { style: React.CSSProperties; dessous: number } {
  const s = premier.hauteur / tete.h;
  const largeur = r.w * s;
  const hauteur = r.h * s;
  const haut = Math.max(0, BORD_FEUILLE + (r.t - tete.t) * s);
  // La gauche du premier, écrite comme sa marge (`apercuDuLogo`), puis l'écart.
  const gaucheDuPremier = `${BORD_FEUILLE}px + max(0px, (100% - ${2 * BORD_FEUILLE + premier.largeur}px) * ${premier.part})`;
  return {
    style: {
      left: `clamp(0px, calc(${gaucheDuPremier} + ${(r.x - tete.x) * s}px), calc(100% - ${largeur}px))`,
      top: haut,
      width: largeur,
      height: hauteur,
      transform: r.a ? `rotate(${r.a}deg)` : undefined,
      opacity: r.intensite,
    },
    dessous: haut + hauteur + 6 - BORD_FEUILLE - (sienVisible ? premier.hauteur : 0),
  };
}

/** Le titre que la pièce porte, en haut de sa page, comme le PDF. */
const TITRE_DE_LA_PIECE: Record<DocumentHabille, string> = { devis: "DEVIS", facture: "FACTURE" };

/**
 * Son devis ou sa facture en cases, en petit (sa planche du 27 décembre 2026) : la bande
 * « DEVIS » ou « FACTURE » et le client, ses cases, ses lignes, la case TVA et les totaux,
 * chaque intitulé à la largeur qu'il lui a donnée, et ses coordonnées qui
 * ferment la page, comme au bas de chaque page du PDF (`poserLeBasDePage`,
 * `document-commun.ts`). Aucun chiffre, comme le reste de la
 * miniature : un trait tient la place d'un montant.
 *
 * **Ce que la page imprime, par la règle même du PDF** (`tableauImprime`) : en
 * franchise, ni colonne de TVA ni case TVA, et ce qu'un devis doit porter y
 * est, comme sur le papier.
 */
function TableauEnMiniature({ forme, situation, encre, nom }: { forme: FormeEnCases; situation: Situation; encre: string; nom: string }) {
  const imprime = tableauImprime(forme, situation);
  const largeurDesLignes = largeurDesColonnes(imprime.lignes);
  const bande = (partie: PartieImprimee, repere: string, rangees: readonly (readonly string[])[]) => (
    <div
      data-atlas={repere}
      className="text-[7.5px] leading-[1.15]"
      style={{ width: `${Math.min(1, largeurDesColonnes(partie) / largeurDesLignes) * 100}%`, border: `1px solid ${encre}` }}
    >
      {[partie.colonnes.map((c) => c.titre), ...rangees].map((rangee, r) => (
        <div key={r} className="flex" style={{ borderTop: r > 0 ? `1px solid ${voile(encre, 0.35)}` : undefined, fontWeight: r === 0 ? 700 : 400 }}>
          {partie.colonnes.map((c, i) => (
            <span
              key={i}
              className="overflow-hidden px-[2px] py-[2px] text-center"
              style={{ width: `${(c.largeur / largeurDesColonnes(partie)) * 100}%`, borderLeft: i > 0 ? `1px solid ${encre}` : undefined, containerType: "inline-size" }}
            >
              <span style={{ fontSize: tenirDansLaCase(rangee[i]) }}>{rangee[i]}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
  // Comme sur le papier (`dansLaCase`) : un mot ne se coupe jamais, il rapetisse
  // jusqu'à tenir dans sa colonne, et la phrase passe à la ligne entre deux mots.
  // Un caractère prend environ 0,62 de sa taille en largeur.
  const tenirDansLaCase = (texte: string) =>
    `min(7.5px, calc((100cqi - 4px) / ${(Math.max(1, ...texte.split(/\s+/).map((m) => m.length)) * 0.62).toFixed(2)}))`;
  const traits = (p: PartieImprimee) => p.colonnes.map((c) => (c.donnee ? "–" : ""));
  const laLigne = (designation: string) => imprime.lignes.colonnes.map((c) => (c.donnee === "designation" ? designation : c.donnee ? "–" : ""));
  return (
    <div data-atlas="allure-feuille-tableau">
      <p className="flex items-start justify-between gap-3">
        <span className="text-[17px] font-bold">{TITRE_DE_LA_PIECE[situation.document]}</span>
        <span className="text-right text-[11px] leading-[1.25]" style={{ color: encre }}>
          <b>Le client</b>
          <br />
          Son adresse
        </span>
      </p>
      <div className="mt-2">{bande(imprime.cases, "allure-feuille-cases", [imprime.cases.colonnes.map(() => "")])}</div>
      <div className="mt-2">{bande(imprime.lignes, "allure-feuille-lignes", [laLigne("Taille de haie"), laLigne("Évacuation des déchets")])}</div>
      <div className="mt-2 flex items-start justify-between gap-2">
        {imprime.tva ? bande(imprime.tva, "allure-feuille-tva", [traits(imprime.tva)]) : <span />}
        {bande(imprime.totaux, "allure-feuille-totaux", [traits(imprime.totaux)])}
      </div>
      <p className="mt-2.5 text-center text-[9px] font-bold" style={{ color: encre }}>
        {nom || "Votre entreprise"}, adresse, SIRET, téléphone
      </p>
    </div>
  );
}
