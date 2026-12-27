"use client";

import { Fragment, useCallback, useEffect, useRef, useState, useTransition, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import Interrupteur from "@/components/atlas/Interrupteur";
import { logoPret } from "@/components/atlas/logo-pret";
import { ACCEPT_LOGO, taillePourLogo } from "@/lib/allure-documents";
import { colors, voile } from "@/lib/design-tokens";
import {
  aimanterAngle,
  aimanterFond,
  aimanterTete,
  aimanterTexte,
  boite,
  boiteDuTexte,
  bornerFond,
  bornerTete,
  bornerTexte,
  coinVisible,
  commeAujourdhui,
  curseurDeLOpacite,
  dansLImage,
  fondDuJour,
  grandirFond,
  grandirTete,
  grandirTexte,
  HAUT_DU_PIED_DE_PAGE,
  HAUTEUR_PAGE,
  LARGEUR_PAGE,
  MARGE_PAGE,
  opaciteDuCurseur,
  pagesDuFond,
  placeDesServices,
  placeDuJour,
  lignesDesTextes,
  placesAEcrire,
  regleDeLEnTete,
  remettreUnTexte,
  restylerTexte,
  estSousLesLignes,
  sousLeTotal,
  STYLE_DU_TEXTE_DU_JOUR,
  supprimerUnTexte,
  TEXTES_AU_PLUS,
  texteDuDocument,
  texteNeuf,
  tourner,
  type Alignement,
  type Bloc,
  type Gamme,
  type GenreDePage,
  type Guides,
  type LogoPose,
  type Mesure,
  type PlaceDuFond,
  type PlaceDuLogo,
  type PlaceDuTexte,
  type PlacesDuPapier,
  type StyleDuTexte,
  type TailleImage,
  type TexteSupprime,
} from "@/lib/places-du-papier";
import { motDeValider, type AlluresMontrees, type DocumentHabille } from "@/lib/reglages-du-papier";
import BarreEnregistrer from "@/components/atlas/BarreEnregistrer";
import RailDeChoix from "@/components/atlas/RailDeChoix";
import { changerFondAction, fondSurMonLogoAction, placerLogoAction, validerLesAlluresAction, type EtatDesAllures } from "../../actions";
import {
  composerALEcran,
  fichierDuTexte,
  pileDuFichier,
  quandPret,
  TexteDessine,
  useFichiersPrets,
  useTextesALEcran,
  type FichiersDuDocument,
} from "../../texte-encadre";
import OutilsDuTexte from "./OutilsDuTexte";

/**
 * « PLACER MON LOGO » — sa planche du 8 décembre 2026 (`appli/logo-a-sa-place.html`),
 * codée le 9 : les logos (lot 1), le fond de page (lot 2), le texte encadré (lot 3).
 *
 * *« Le logo, je veux pouvoir le mettre où je veux, le grossir, le tourner »* :
 * il glisse ce qu'il a choisi sur la vraie première page de son devis, tire
 * son coin pour l'agrandir, le tourne à deux doigts, et le pâlit au curseur.
 * Ce que les logos et le texte touchent dans l'en-tête passe dessous, **par la
 * règle même du PDF** (`regleDeLEnTete`) : l'écran déplace des morceaux de la
 * page que la fabrique a composée, il ne redessine rien. Le fond, lui, passe
 * derrière tout et ne pousse rien.
 *
 * **La page vient du serveur** (`/api/reglages/papier-a-placer`) : son vrai
 * devis, ou sa vraie facture, le dernier envoyé, sinon son dernier brouillon, jamais un exemple ;
 * sans logo, sans fond ni texte, et les deux blocs de l'en-tête tels que la
 * fabrique les a mesurés.
 * pdf.js la peint ici sur une toile transparente, coupée en quatre morceaux
 * posés sur le fond de son allure : deux morceaux qui se chevauchent ne se
 * cachent pas.
 *
 * **Il garde au fur et à mesure**, à la fin de chaque geste, un brouillon que
 * « Valider » applique (`reglages-du-papier.ts`) ; la page du jour s'écrit
 * `null`, comme l'allure par défaut.
 */

/** Le doigt qui bouge de moins que ça n'a pas glissé : il a choisi. */
const SEUIL_DU_GLISSER = 6;
/** La toile : trois pixels par point, nette sur un téléphone. */
const DEFINITION = 3;
/**
 * Ce que le doigt parcourt, en pixels, pour aller du texte droit à l'arc le
 * plus fort ; près du droit, l'arc s'y aimante (la planche).
 */
const COURSE_DE_L_ARC = 140;
const AIMANT_DE_L_ARC = 4;

/** Le sien, parmi ses logos : celui sans ligne dans `logos_documents`. */
const SIEN = "sien";
/**
 * Ce que le doigt peut prendre en plus des logos (dont les clés sont des
 * identifiants) : chaque texte, par son rang (`texte:0`), et le fond. `TEXTE`
 * seul est l'option du rail, qui mène au texte choisi.
 */
const TEXTE = "texte";
const FOND = "fond";
const cleDuTexte = (i: number) => `${TEXTE}:${i}`;
/** Le rang du texte que désigne `quoi`, ou -1 : ce n'est pas un texte. */
const rangDuTexte = (quoi: string) => (quoi.startsWith(`${TEXTE}:`) ? Number(quoi.slice(TEXTE.length + 1)) : -1);

type Morceau = { url: string };
type Papier = {
  gauche: Morceau;
  droite: Morceau;
  corps: Morceau;
  pied: Morceau;
  /** `ensemble` : le devis en cases, dont « DEVIS » et le client descendent d'un même pas. */
  enTete: { gauche: Bloc; droite: Bloc; trait: number; ensemble?: true };
  fond: string;
  /** Le logo des services à la personne que son devis porte : il suit les siens. */
  services: { url: string; largeur: number; hauteur: number } | null;
  /** Le bas du pied qui suit son total, sur la première page (`PapierAPlacer`), ou `null`. */
  basDuPied: number | null;
};

/** La boîte que le doigt prend : celle d'un logo, du texte ou du fond, droite et son angle. */
type Forme = { x: number; t: number; w: number; h: number; a: number };

/**
 * Ce que le doigt sait faire de ce qu'il tient, quoi que ce soit : chacun se
 * borne, s'aimante et grandit selon sa propre règle (`places-du-papier.ts`).
 * Pris au premier doigt, depuis la place de ce moment-là.
 */
type Maniere = {
  forme: Forme;
  rapport: number;
  glisser: (dx: number, dy: number, seuil: number) => Guides;
  grandir: (voulue: number, pince: boolean, angle: number) => void;
  tourner: (angle: number) => void;
};

type Geste =
  | { sorte: "glisser"; m: Maniere; x: number; y: number; glisse: boolean; touche: string | null }
  | { sorte: "coin"; m: Maniere; x: number; y: number }
  | { sorte: "pincer"; m: Maniere; ecart: number; angle: number }
  | { sorte: "arquer"; x: number; y: number; a0: number; glisse: boolean; touche: string | null };

/** Les morceaux de la page, coupés aux places de la trace. */
function couper(toile: HTMLCanvasElement, x0: number, t0: number, x1: number, t1: number): Morceau {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round((x1 - x0) * DEFINITION));
  c.height = Math.max(1, Math.round((t1 - t0) * DEFINITION));
  c.getContext("2d")?.drawImage(toile, x0 * DEFINITION, t0 * DEFINITION, c.width, c.height, 0, 0, c.width, c.height);
  return { url: c.toDataURL("image/png") };
}

async function chargerLePapier(quoi: DocumentHabille): Promise<Papier | { refus: string }> {
  const reponse = await fetch(`/api/reglages/papier-a-placer?document=${quoi}`, { credentials: "same-origin", cache: "no-store" });
  if (!reponse.ok) return { refus: `La page ne s'ouvre pas (réponse ${reponse.status}).` };
  const lu = (await reponse.json()) as
    | { aucun: true }
    | {
        pdf: string;
        enTete: Papier["enTete"];
        fond: string;
        services: { image: string; largeur: number; hauteur: number } | null;
        basDuPied: number | null;
      };
  // Sans aucun papier, pas de page : un exemple serait un client inventé.
  if ("aucun" in lu) {
    return {
      refus:
        quoi === "facture"
          ? "Faites d'abord une facture : le logo se place sur la vôtre."
          : "Faites d'abord un devis : le logo se place sur le vôtre.",
    };
  }
  const { pdf, enTete, fond, services, basDuPied } = lu;
  const octets = Uint8Array.from(atob(pdf), (c) => c.charCodeAt(0));
  const pdfjs = await import("pdfjs-dist/webpack.mjs");
  const document_ = await pdfjs.getDocument({ data: octets }).promise;
  const page = await document_.getPage(1);
  const vue = page.getViewport({ scale: DEFINITION });
  const toile = document.createElement("canvas");
  toile.width = Math.ceil(vue.width);
  toile.height = Math.ceil(vue.height);
  // **Le contexte se donne, il ne se laisse pas créer** : sur la toile seule,
  // pdf.js 5 ouvre un contexte OPAQUE (`alpha: false`), et le fond transparent
  // demandé devient noir. C'est la page noire que son patron a vue le
  // 9 décembre 2026 en agrandissant le logo. Transparente, elle laisse l'écran
  // peindre le fond sous les morceaux.
  const contexte = toile.getContext("2d");
  if (!contexte) return { refus: "Ce téléphone n'a pas pu peindre la page." };
  await page.render({ canvas: toile, canvasContext: contexte, viewport: vue, background: "rgba(0,0,0,0)" }).promise;
  const coupe = enTete.trait - 3;
  const colonne = enTete.droite.x0 - 4;
  return {
    gauche: couper(toile, 0, 0, colonne, coupe),
    droite: couper(toile, colonne, 0, LARGEUR_PAGE, coupe),
    corps: couper(toile, 0, coupe, LARGEUR_PAGE, HAUT_DU_PIED_DE_PAGE),
    pied: couper(toile, 0, HAUT_DU_PIED_DE_PAGE, LARGEUR_PAGE, HAUTEUR_PAGE),
    enTete,
    fond,
    services: services && { url: services.image, largeur: services.largeur, hauteur: services.hauteur },
    basDuPied,
  };
}

/** Une boîte en points, posée à l'échelle `k` de la page affichée. */
function aLEchelle(x: number, t: number, w: number | null, h: number | null, k: number): CSSProperties {
  return {
    position: "absolute",
    left: x * k,
    top: t * k,
    ...(w === null ? {} : { width: w * k }),
    ...(h === null ? {} : { height: h * k }),
  };
}

const cleDe = (l: LogoPose) => l.id ?? SIEN;
const borne = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);

/** La taille d'une image, lue comme le PDF la lit, ou `null` si elle ne s'ouvre pas. */
function tailleDeLImage(src: string): Promise<TailleImage | null> {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () =>
      resolve(im.naturalWidth > 0 && im.naturalHeight > 0 ? { largeur: im.naturalWidth, hauteur: im.naturalHeight } : null);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

/**
 * Leurs places au départ : celles enregistrées, bornées à l'image
 * d'aujourd'hui ; sinon celle du jour pour le sien, et éteinte pour un autre
 * (sans place, le PDF ne le pose pas). Une image qui ne s'ouvre pas ici garde
 * sa place telle quelle : l'écran ne la montre pas, il ne l'efface pas.
 */
function posesDeDepart(
  logos: LogoPose[],
  places: PlacesDuPapier | null,
  tailles: Record<string, TailleImage>
): Record<string, PlaceDuLogo> {
  const poses: Record<string, PlaceDuLogo> = {};
  for (const l of logos) {
    const c = cleDe(l);
    const t = tailles[c];
    const enregistree = l.id === null ? places?.tete : places?.autres?.[l.id];
    if (!t) {
      if (enregistree) poses[c] = enregistree;
    } else if (enregistree) poses[c] = bornerTete(enregistree, t.largeur / t.hauteur);
    else poses[c] = { ...placeDuJour(t.largeur, t.hauteur), visible: l.id === null };
  }
  return poses;
}

/** Ce que l'écran tient, dans la forme que la base garde. */
function versLesPlaces(
  poses: Record<string, PlaceDuLogo>,
  fond: PlaceDuFond | null,
  textes: PlaceDuTexte[],
  supprimes: TexteSupprime[]
): PlacesDuPapier | null {
  const { [SIEN]: tete, ...autres } = poses;
  const places: PlacesDuPapier = {
    ...(tete ? { tete } : {}),
    ...(Object.keys(autres).length > 0 ? { autres } : {}),
    ...(fond ? { fond } : {}),
    ...(textes.length > 0 ? { textes } : {}),
    ...(supprimes.length > 0 ? { supprimes } : {}),
  };
  return Object.keys(places).length > 0 ? places : null;
}

/**
 * Les pages où va le fond, dans l'ordre de sa planche du 16 décembre 2026
 * (`appli/soignee/fond-sur-quelles-pages.html`). « Notes et conditions » : les
 * conditions générales, en annexe ; le bloc des notes vit sur la page du devis
 * et suit son interrupteur.
 */
const PAGES_DU_FOND: Record<DocumentHabille, readonly [GenreDePage, string][]> = {
  devis: [
    ["document", "Sur le devis"],
    ["conditions", "Sur les conditions générales"],
    ["retractation", "Sur le formulaire de rétractation"],
  ],
  // Les conditions et la rétractation partent avec le devis, jamais avec la facture.
  facture: [["document", "Sur la facture"]],
};

/** Le premier allumé, dans l'ordre de la planche : ses logos, ses textes, le fond. */
function premierAllume(logos: string[], textes: PlaceDuTexte[] | undefined, fond: boolean): string | null {
  const texte = (textes ?? []).findIndex((t) => t.visible);
  return logos[0] ?? (texte >= 0 ? cleDuTexte(texte) : fond ? FOND : null);
}

/** Le curseur de visibilité d'un logo ou du fond, celui de la planche. */
function Curseur({ repere, nom, intensite, gamme, poser }: { repere: string; nom: string; intensite: number; gamme: Gamme; poser: (o: number) => void }) {
  return (
    <div className="flex flex-col pb-1.5 pt-3" style={{ boxShadow: `inset 0 1px 0 ${colors.lineSoft}` }}>
      <span aria-hidden className="text-[16px]">
        Visibilité
      </span>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={curseurDeLOpacite(intensite, gamme)}
        data-atlas={repere}
        aria-label={`Visibilité du ${nom}`}
        aria-valuetext={`${Math.round(intensite * 100)} %`}
        className="placer-curseur"
        style={{ "--rempli": `${curseurDeLOpacite(intensite, gamme)}%` } as CSSProperties}
        onChange={(e) => poser(opaciteDuCurseur(Number(e.target.value), gamme))}
      />
    </div>
  );
}

export default function PlacerClient({
  document,
  aValiderInitial,
  logos,
  placesInitiales,
  fondInitial,
  typographie,
}: {
  /** Le devis ou la facture : l'écran ne place que sur celui-là. */
  document: DocumentHabille;
  /** Les documents qui attendent déjà « Valider » en arrivant. */
  aValiderInitial: AlluresMontrees["aValider"];
  /** Ses logos, le sien d'abord. */
  logos: LogoPose[];
  placesInitiales: PlacesDuPapier | null;
  /** L'image propre du fond, ou `null` : il porte son logo. */
  fondInitial: string | null;
  /** Les fichiers de la typographie de ses documents : le texte « du document » s'écrit dedans. */
  typographie: FichiersDuDocument;
}) {
  const [papier, setPapier] = useState<Papier | { refus: string } | null>(null);
  // La taille de chaque logo, lue sur l'image même : c'est elle qui donne la
  // place du jour, comme dans le PDF. Rangées par logo (`cleDe`).
  const [tailles, setTailles] = useState<Record<string, TailleImage>>({});
  // Sans logo, il n'y a rien à lire : les places existent tout de suite.
  const [poses, setPoses] = useState<Record<string, PlaceDuLogo> | null>(logos.length === 0 ? {} : null);
  const [fond, setFond] = useState<PlaceDuFond | null>(placesInitiales?.fond ?? null);
  const [textes, setTextes] = useState<PlaceDuTexte[]>(placesInitiales?.textes ?? []);
  /** Ceux qu'il a supprimés : leur ligne barrée garde « Remettre » jusqu'à « Valider » (`TexteSupprime`). */
  const [supprimes, setSupprimes] = useState<TexteSupprime[]>(placesInitiales?.supprimes ?? []);
  const [fondCle, setFondCle] = useState<string | null>(fondInitial);
  /** La taille de l'image du fond, rangée avec l'adresse qui l'a donnée. */
  const [tailleDuFond, setTailleDuFond] = useState<{ src: string; taille: TailleImage | null } | null>(null);
  /** Ce que le doigt déplace : un logo, un texte ou le fond (sa planche). */
  const [choisi, setChoisi] = useState<string>(
    () => premierAllume([], placesInitiales?.textes, !!placesInitiales?.fond?.visible) ?? SIEN
  );
  /** Le dernier texte pris : l'option « Le texte » du rail y ramène. */
  const [texteRetenu, setTexteRetenu] = useState(() => Math.max(0, rangDuTexte(choisi)));
  /** « Arquer » enfoncé : le doigt sur la page courbe le texte au lieu de le déplacer. */
  const [arquer, setArquer] = useState(false);
  const [k, setK] = useState(0);
  const [guides, setGuides] = useState<Guides>({});
  /** Ce que la pastille au-dessus de la boîte dit, le temps du geste. */
  const [pastille, setPastille] = useState<"angle" | "arc" | null>(null);
  const [aideVue, setAideVue] = useState(true);
  const [refus, setRefus] = useState<string | null>(null);
  // Le refus d'une image du fond s'écrit sous « Changer », là où il vient de
  // toucher ; au bas de l'écran, il ne le voyait pas (14 décembre 2026).
  const [refusDuFond, setRefusDuFond] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const [validation, demarrerLaValidation] = useTransition();
  const [aValider, setAValider] = useState(aValiderInitial);
  const [echec, setEchec] = useState<string | null>(null);
  /** La place pas encore partie (la pause de 300 ms) : « Valider » l'envoie d'abord. */
  const enAttente = useRef<(() => Promise<EtatDesAllures>) | null>(null);

  const pageRef = useRef<HTMLDivElement | null>(null);
  const choixDuFond = useRef<HTMLInputElement | null>(null);
  const doigts = useRef(new Map<number, { x: number; y: number }>());
  const geste = useRef<Geste | null>(null);
  /** Les logos dont les places ont été prises, pour qu'une page relue ne les reprenne pas. */
  const logosLus = useRef<string | null>(null);
  /** Vrai dès qu'il a touché à quelque chose : l'ouverture n'enregistre rien. */
  const touche = useRef(false);
  const [gesteEnCours, setGesteEnCours] = useState(false);

  const sien = logos.find((l) => l.id === null) ?? null;
  // Le fond porte l'image qu'il lui a donnée, sinon son logo : c'est la base
  // qui le dit (`placesGardees`), pas l'écran.
  const srcDuFond = fondCle ? `/api/fichiers/${fondCle}` : sien ? `/api/fichiers/${sien.cle}` : null;
  const tailleFond = tailleDuFond && tailleDuFond.src === srcDuFond ? tailleDuFond.taille : null;
  const rapportFond = tailleFond ? tailleFond.largeur / tailleFond.hauteur : null;

  // Ses textes se mesurent lettre par lettre, dans la police même du PDF : ils
  // se recomposent quand elle arrive. Celle d'un texte neuf se charge d'avance.
  useFichiersPrets([fichierDuTexte(STYLE_DU_TEXTE_DU_JOUR, typographie)]);
  const ecrits = useTextesALEcran(textes, typographie);
  const mesureDe = (style: StyleDuTexte) => composerALEcran(style, typographie).compose.mesure;

  const rapportDe = (c: string) => {
    const t = tailles[c];
    return t ? t.largeur / t.hauteur : 1;
  };
  // Ceux que l'écran sait montrer, dans leur ordre ; leur rang est celui de
  // « Mon logo », même quand une image ne s'ouvre pas ici.
  const montres = logos.flatMap((l, rang) => (tailles[cleDe(l)] && poses?.[cleDe(l)] ? [{ ...l, c: cleDe(l), rang }] : []));
  const logosAllumes = montres.filter((l) => poses?.[l.c]?.visible);
  const plusieurs = logos.length > 1;
  // ── Ce que la page montre ────────────────────────────────────────────────
  const pret = papier && !("refus" in papier) ? papier : null;
  const posees = logosAllumes.map((l) => {
    const p = poses![l.c];
    return { ...l, posee: { ...p, h: p.w / rapportDe(l.c) } };
  });
  // Ses textes, comme sur le papier : écrits, ceux du haut poussent l'en-tête,
  // ceux d'en bas se posent sous le total ; vide, un texte ne se pose pas.
  const boitesDuPapier = textes.flatMap((t, i) => {
    const ecrit = ecrits?.[i];
    const pose = ecrit && !ecrit.vide ? texteDuDocument(t, ecrit.compose.mesure) : null;
    return pose ? [boite(pose)] : [];
  });
  // Le logo des services suit les siens, et pousse l'en-tête avec eux : la
  // place et l'ordre de `document-commun.ts`.
  const services = pret?.services
    ? placeDesServices(
        posees.map((l) => boite(l.posee)),
        taillePourLogo(pret.services.largeur, pret.services.hauteur)
      )
    : null;
  const regle = pret
    ? regleDeLEnTete(
        [...posees.map((l) => boite(l.posee)), ...(services ? [services] : []), ...boitesDuPapier.filter((b) => !estSousLesLignes(b))],
        pret.enTete.gauche,
        pret.enTete.droite,
        pret.enTete.ensemble === true
      )
    : null;
  const coupe = pret ? pret.enTete.trait - 3 : 0;
  const colonne = pret ? pret.enTete.droite.x0 - 4 : 0;
  const dCorps = pret && regle ? regle.bas + 8 - pret.enTete.trait : 0;
  const hautDuCorps = coupe + dCorps;
  // Le bas du pied qui suit le total, à l'écran, l'en-tête poussé compris :
  // ses textes du bas se posent sous lui, comme sur le papier. Quand le total tombe sur une autre
  // page, l'écran n'a pas cette page : ils restent où il les a mis.
  const basDuPied = pret?.basDuPied == null ? null : pret.basDuPied + dCorps;
  const decalageDuBas = basDuPied === null ? 0 : sousLeTotal(boitesDuPapier, basDuPied).decalage;
  /** Un texte posé par le doigt, sous le total s'il est en bas : ce que l'écran montre est ce qu'il garde. */
  const sousLeTotalDuTexte = (v: PlaceDuTexte, u: Mesure): PlaceDuTexte => {
    const pose = basDuPied === null ? null : texteDuDocument(v, u);
    const d = pose && basDuPied !== null ? sousLeTotal([boite(pose)], basDuPied).decalage : 0;
    return d ? { ...v, t: v.t + d } : v;
  };
  /** Un texte où la page le montre : ceux d'en bas descendent ensemble sous le total. */
  const aLaPage = (v: PlaceDuTexte, u: Mesure): PlaceDuTexte => {
    const pose = decalageDuBas ? texteDuDocument(v, u) : null;
    return pose && estSousLesLignes(boite(pose)) ? { ...v, t: v.t + decalageDuBas } : v;
  };
  const formesDesTextes: (Forme | null)[] = textes.map((t, i) => {
    const ecrit = ecrits?.[i];
    return t.visible && ecrit ? boiteDuTexte(aLaPage(t, ecrit.compose.mesure), ecrit.compose.mesure) : null;
  });
  const textesAllumes = textes.flatMap((_, i) => (formesDesTextes[i] ? [cleDuTexte(i)] : []));
  const fondForme: Forme | null = fond?.visible && rapportFond ? { ...fond, h: fond.w / rapportFond } : null;
  /** Ce qui est sur la page, dans l'ordre de la planche : ses logos, ses textes, le fond. */
  const allumes = [...logosAllumes.map((l) => l.c), ...textesAllumes, ...(fondForme ? [FOND] : [])];
  /** Le rang du texte choisi, ou -1. */
  const rangChoisi = rangDuTexte(choisi);
  const texteChoisi = rangChoisi >= 0 ? (textes[rangChoisi] ?? null) : null;
  const arquerActif = arquer && !!texteChoisi?.visible;
  const nomDe = (quoi: string) => {
    if (rangDuTexte(quoi) >= 0) return textes.length > 1 ? `le texte ${rangDuTexte(quoi) + 1}` : "le texte";
    if (quoi === FOND) return "le fond";
    const rang = logos.findIndex((l) => cleDe(l) === quoi);
    return plusieurs ? `le logo ${Math.max(0, rang) + 1}` : "le logo";
  };

  useEffect(() => {
    let abandonne = false;
    chargerLePapier(document)
      .then((p) => !abandonne && setPapier(p))
      .catch(() => !abandonne && setPapier({ refus: "La page ne s'ouvre pas. Rechargez l'écran." }));
    return () => {
      abandonne = true;
    };
  }, [document]);

  useEffect(() => {
    if (logos.length === 0) return;
    // **Une page relue ne reprend rien** (9 décembre 2026). Chaque
    // enregistrement fait relire L'allure, et Next relit alors aussi cette
    // page : ses logos et ses places reviennent en objets neufs. Les reprendre
    // remettait les logos à leur place de départ, ce qui enregistrait de
    // nouveau, sans fin, et ramenait le doigt sur le premier logo (« Arquer »
    // se lâchait sous ses yeux). Seuls d'autres logos se relisent.
    const signature = logos.map((l) => `${cleDe(l)}:${l.cle}`).join(" ");
    if (signature === logosLus.current) return;
    let abandonne = false;
    Promise.all(logos.map(async (l) => [cleDe(l), await tailleDeLImage(`/api/fichiers/${l.cle}`)] as const)).then(
      (lues) => {
        if (abandonne) return;
        logosLus.current = signature;
        const t: Record<string, TailleImage> = {};
        for (const [c, taille] of lues) if (taille) t[c] = taille;
        const depart = posesDeDepart(logos, placesInitiales, t);
        setTailles(t);
        setPoses(depart);
        // Le doigt prend d'abord le premier posé sur la page.
        const allumesAuDepart = logos.map(cleDe).filter((c) => t[c] && depart[c]?.visible);
        setChoisi(premierAllume(allumesAuDepart, placesInitiales?.textes, !!placesInitiales?.fond?.visible) ?? SIEN);
      }
    );
    return () => {
      abandonne = true;
    };
  }, [logos, placesInitiales]);

  useEffect(() => {
    if (!srcDuFond) return;
    let abandonne = false;
    tailleDeLImage(srcDuFond).then((taille) => !abandonne && setTailleDuFond({ src: srcDuFond, taille }));
    return () => {
      abandonne = true;
    };
  }, [srcDuFond]);

  // L'échelle suit la largeur affichée : une rotation du téléphone ne laisse
  // pas une page étroite.
  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const mesurer = () => setK(el.clientWidth / LARGEUR_PAGE);
    mesurer();
    const o = new ResizeObserver(mesurer);
    o.observe(el);
    return () => o.disconnect();
  }, []);

  // **La taille du sien dit si la page est celle d'aujourd'hui** (`placesAEcrire`) ;
  // illisible ici, la place du sien part telle quelle.
  const tailleDuSien = tailles[SIEN] ?? null;
  const suivre = useCallback((r: EtatDesAllures) => {
    setRefus(r.ok ? null : r.raison);
    if (r.ok) setAValider(r.aValider);
    return r.ok;
  }, []);

  // Au fur et à mesure : à la fin d'un geste, d'un clic, d'un cran du curseur,
  // d'une pause dans ce qu'il écrit.
  useEffect(() => {
    if (!poses || gesteEnCours || !touche.current) return;
    const envoyer = () => placerLogoAction(document, placesAEcrire(versLesPlaces(poses, fond, textes, supprimes), tailleDuSien));
    enAttente.current = envoyer;
    const minuterie = window.setTimeout(() => {
      // « Valider » l'a déjà emportée.
      if (enAttente.current !== envoyer) return;
      enAttente.current = null;
      demarrer(async () => void suivre(await envoyer()));
    }, 300);
    return () => window.clearTimeout(minuterie);
  }, [document, poses, fond, textes, supprimes, gesteEnCours, tailleDuSien, suivre]);

  const valider = () => {
    setEchec(null);
    const envoyer = enAttente.current;
    enAttente.current = null;
    demarrerLaValidation(async () => {
      if (envoyer && !suivre(await envoyer())) return;
      const r = await validerLesAlluresAction();
      if (!r.ok) {
        setEchec(r.raison);
        return;
      }
      setAValider(r.aValider);
      // Validé, ce qu'il avait supprimé est parti pour de bon : l'écran reprend
      // ce que la base garde, sans quoi le geste suivant le renverrait.
      setSupprimes(r.reglages[document].places?.supprimes ?? []);
    });
  };

  const poserLogo = (c: string, v: PlaceDuLogo) => {
    touche.current = true;
    setPoses((avant) => (avant ? { ...avant, [c]: v } : avant));
  };
  const poserFond = (v: PlaceDuFond) => {
    touche.current = true;
    setFond(v);
  };
  const poserTexte = (i: number, v: PlaceDuTexte) => {
    touche.current = true;
    setTextes((avant) => avant.map((t, j) => (j === i ? v : t)));
  };

  /**
   * Un autre choix relâche « Arquer » : l'arc n'appartient qu'au texte qu'il
   * courbait. L'option « Le texte » du rail mène au dernier texte pris.
   */
  const choisir = (quoi: string) => {
    const voulu = quoi === TEXTE ? cleDuTexte(textes[texteRetenu]?.visible ? texteRetenu : Math.max(0, textes.findIndex((t) => t.visible))) : quoi;
    if (voulu !== choisi) setArquer(false);
    setChoisi(voulu);
    if (rangDuTexte(voulu) >= 0) setTexteRetenu(rangDuTexte(voulu));
  };

  /** Allumé, il est pris sous le doigt ; éteint, le doigt passe à ce qui reste. */
  const apresLaBascule = (quoi: string, visible: boolean) => {
    if (visible) choisir(quoi);
    else if (choisi === quoi) choisir(allumes.find((q) => q !== quoi) ?? quoi);
  };

  const basculerLogo = (c: string, visible: boolean) => {
    const p = poses?.[c];
    if (!p) return;
    poserLogo(c, { ...p, visible });
    apresLaBascule(c, visible);
  };

  /**
   * **Ce qui change l'écrit garde son ancre** (`restylerTexte`) : le bord qu'il
   * suit, ou le milieu pour l'arc. Mesuré des deux côtés dans la même police.
   */
  const restyler = (i: number, change: Partial<StyleDuTexte>, ancrage?: Alignement | "milieu") => {
    touche.current = true;
    setTextes((avant) =>
      avant.map((r0, j) => {
        if (j !== i) return r0;
        const r1 = { ...r0, ...change };
        return restylerTexte(r0, mesureDe(r0), r1, mesureDe(r1), ancrage ?? r0.aligne);
      })
    );
  };

  /**
   * Ce qu'il change aux outils. Une autre police se mesure UNE FOIS ARRIVÉE :
   * mesurée sur celle de secours, la boîte sauterait quand elle arrive.
   */
  const ecrire = (i: number, change: Partial<StyleDuTexte>) => {
    choisir(cleDuTexte(i));
    const texte = textes[i];
    if (!texte) return;
    const fichier = fichierDuTexte({ ...texte, ...change }, typographie);
    if (fichier === fichierDuTexte(texte, typographie)) restyler(i, change);
    else void quandPret(fichier).then(() => restyler(i, change));
  };

  /** Garder ou retirer : la ligne reste, pour le remettre (sa règle : *« pouvoir faire marche arrière à chaque fois »*). */
  const basculerTexte = (i: number, visible: boolean) => {
    const texte = textes[i];
    if (!texte) return;
    poserTexte(i, { ...texte, visible });
    if (!visible && rangChoisi === i) setArquer(false);
    apresLaBascule(cleDuTexte(i), visible);
  };

  /**
   * « Supprimer le texte », allumé ou éteint : il quitte la page et ses six
   * places, sa ligne reste barrée avec « Remettre » (`supprimerUnTexte`). Les
   * textes d'après changent de rang : le doigt passe à un logo ou au fond.
   */
  const supprimerTexte = (i: number) => {
    const apres = supprimerUnTexte({ textes, supprimes }, i);
    touche.current = true;
    setArquer(false);
    setTextes(apres.textes);
    setSupprimes(apres.supprimes);
    setTexteRetenu(0);
    setChoisi(allumes.find((q) => rangDuTexte(q) < 0) ?? SIEN);
  };

  /** « Remettre » : il revient à sa ligne, tel qu'il était, pris sous le doigt (`remettreUnTexte`). */
  const remettreTexte = (j: number) => {
    const apres = remettreUnTexte({ textes, supprimes }, j);
    if (!apres) return;
    touche.current = true;
    setTextes(apres.textes);
    setSupprimes(apres.supprimes);
    choisir(cleDuTexte(apres.rang));
  };

  /** Sa première place : à droite du premier logo posé, à mi-hauteur de lui, sous les textes déjà posés. */
  const ajouterTexte = () => {
    if (textes.length >= TEXTES_AU_PLUS) return;
    const premier = logosAllumes[0];
    const p = premier ? poses?.[premier.c] : null;
    const boiteDuPremier = premier && p ? boite({ ...p, h: p.w / rapportDe(premier.c) }) : null;
    const neuf = { ...texteNeuf(STYLE_DU_TEXTE_DU_JOUR, mesureDe(STYLE_DU_TEXTE_DU_JOUR), boiteDuPremier, textes.length), visible: true };
    touche.current = true;
    setTextes((avant) => [...avant, neuf]);
    choisir(cleDuTexte(textes.length));
  };

  const basculerFond = (visible: boolean) => {
    setRefusDuFond(null);
    if (fond) poserFond({ ...fond, visible });
    else if (visible) poserFond(fondDuJour(rapportFond ?? 1, !!fondCle));
    apresLaBascule(FOND, visible);
  };

  /** Les gestes sur l'image du fond rendent le fond relu en base, et son image. */
  const suivreLeFond = (r: EtatDesAllures) => {
    if (!r.ok) {
      setRefusDuFond(r.raison);
      return;
    }
    setRefusDuFond(null);
    setAValider(r.aValider);
    setFondCle(r.reglages[document].fond);
    setFond(r.reglages[document].places?.fond ?? null);
    choisir(FOND);
  };

  /** Revenir au devis d'aujourd'hui éteint le reste, sans rien retirer ni effacer ce qu'il a écrit. */
  const remettre = () => {
    if (!poses) return;
    touche.current = true;
    const neuves: Record<string, PlaceDuLogo> = {};
    for (const [c, p] of Object.entries(poses)) {
      neuves[c] = c === SIEN && tailleDuSien ? placeDuJour(tailleDuSien.largeur, tailleDuSien.hauteur) : { ...p, visible: c === SIEN };
    }
    setPoses(neuves);
    setTextes((avant) => avant.map((t) => ({ ...t, visible: false })));
    if (fond) setFond({ ...fond, visible: false });
    choisir(SIEN);
    setAideVue(true);
  };

  // ── Les gestes : glisser, tirer le coin, pincer à deux doigts, ou arquer ──
  const pointDeLaPage = (ev: { clientX: number; clientY: number }) => {
    const p = pageRef.current!.getBoundingClientRect();
    return { x: (ev.clientX - p.left) / k, y: (ev.clientY - p.top) / k };
  };

  /** Ce que le doigt sait faire de ce qui est sur la page, depuis sa place de maintenant. */
  const maniere = (quoi: string): Maniere | null => {
    const i = rangDuTexte(quoi);
    if (i >= 0) {
      const sien = textes[i];
      const forme = formesDesTextes[i];
      const ecrit = ecrits?.[i];
      if (!sien || !forme || !ecrit) return null;
      const u = ecrit.compose.mesure;
      // Le doigt part d'où la page le montre, et ce qu'il pose s'y garde.
      const r0 = aLaPage(sien, u);
      return {
        forme,
        rapport: u.w / u.h,
        glisser: (dx, dy, seuil) => {
          const a = aimanterTexte(bornerTexte({ ...r0, x: r0.x + dx, t: r0.t + dy }, u), u, seuil);
          poserTexte(i, sousLeTotalDuTexte(bornerTexte(a.place, u), u));
          return a.guides;
        },
        grandir: (voulue, pince, angle) => poserTexte(i, sousLeTotalDuTexte(grandirTexte({ ...r0, a: angle }, u, voulue, pince), u)),
        tourner: (angle) => poserTexte(i, sousLeTotalDuTexte(bornerTexte({ ...r0, a: angle }, u), u)),
      };
    }
    if (quoi === FOND) {
      if (!fond || !fondForme || !rapportFond) return null;
      const r0 = fond;
      const rapport = rapportFond;
      return {
        forme: fondForme,
        rapport,
        glisser: (dx, dy, seuil) => {
          const a = aimanterFond(bornerFond({ ...r0, x: r0.x + dx, t: r0.t + dy }, rapport), rapport, seuil);
          poserFond(bornerFond(a.place, rapport));
          return a.guides;
        },
        grandir: (voulue, pince, angle) => poserFond(grandirFond({ ...r0, a: angle }, voulue, rapport, pince)),
        tourner: (angle) => poserFond(bornerFond({ ...r0, a: angle }, rapport)),
      };
    }
    const r0 = poses?.[quoi];
    if (!r0?.visible || !tailles[quoi]) return null;
    const rapport = rapportDe(quoi);
    return {
      forme: { ...r0, h: r0.w / rapport },
      rapport,
      glisser: (dx, dy, seuil) => {
        const a = aimanterTete(bornerTete({ ...r0, x: r0.x + dx, t: r0.t + dy }, rapport), rapport, seuil);
        poserLogo(quoi, bornerTete(a.place, rapport));
        return a.guides;
      },
      grandir: (voulue, pince, angle) => poserLogo(quoi, grandirTete({ ...r0, a: angle }, voulue, rapport, pince)),
      tourner: (angle) => poserLogo(quoi, bornerTete({ ...r0, a: angle }, rapport)),
    };
  };

  /**
   * Ce qui est sous le doigt : ses textes, du dernier posé au premier, puis
   * les logos de même (ils sont dessus), ce que le doigt couvre vraiment avant
   * ce qu'il frôle, puis le fond. Un logo ou un texte se touchent sur 44
   * pixels au moins ; le fond, qui est dessous, seulement là où il est.
   */
  const sousLeDoigt = (x: number, y: number): string | null => {
    const dessus: { quoi: string; r: Forme }[] = [
      ...textes.flatMap((_, i) => {
        const r = formesDesTextes[i];
        return r ? [{ quoi: cleDuTexte(i), r }] : [];
      }).reverse(),
      ...[...logosAllumes].reverse().map((l) => {
        const p = poses![l.c];
        return { quoi: l.c, r: { ...p, h: p.w / rapportDe(l.c) } };
      }),
    ];
    for (const { quoi, r } of dessus) if (dansLImage(r, x, y, 0)) return quoi;
    for (const { quoi, r } of dessus) if (dansLImage(r, x, y, Math.max(12, (44 - Math.min(r.w, r.h) * k) / 2) / k)) return quoi;
    if (fondForme && dansLImage(fondForme, x, y, 0)) return FOND;
    return null;
  };

  /** En arquant, un doigt ou deux : c'est leur milieu qui monte ou descend. */
  const milieuDesDoigts = () => {
    const ds = [...doigts.current.values()];
    return { x: ds.reduce((s, d) => s + d.x, 0) / ds.length, y: ds.reduce((s, d) => s + d.y, 0) / ds.length };
  };
  /** Un doigt se pose ou se lève en arquant : l'arc repart de là où il en est. */
  const repartirDeLArc = (g: Extract<Geste, { sorte: "arquer" }>) => {
    const m = milieuDesDoigts();
    g.x = m.x;
    g.y = m.y;
    g.a0 = texteChoisi?.arc ?? 0;
  };

  const surLaPage = (ev: PointerEvent<HTMLDivElement>) => {
    if (!k) return;
    doigts.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const g = geste.current;
    if (arquerActif && g?.sorte === "arquer") {
      repartirDeLArc(g);
      g.glisse = true;
    } else if (arquerActif && texteChoisi && doigts.current.size === 1) {
      const { x, y } = pointDeLaPage(ev);
      geste.current = { sorte: "arquer", x: ev.clientX, y: ev.clientY, a0: texteChoisi.arc, glisse: false, touche: sousLeDoigt(x, y) };
    } else {
      const m = maniere(choisi);
      if (!m) {
        doigts.current.delete(ev.pointerId);
        return;
      }
      if (doigts.current.size === 2) {
        const [a, b] = [...doigts.current.values()];
        geste.current = { sorte: "pincer", m, ecart: Math.hypot(a.x - b.x, a.y - b.y), angle: Math.atan2(b.y - a.y, b.x - a.x) };
        setPastille("angle");
      } else if (doigts.current.size === 1) {
        // La poignée ne se prend pas elle-même : c'est la géométrie qui dit si
        // le doigt est SUR ce qu'il tient (glisser) ou à son coin (grandir).
        // Sur un logo de vingt pixels, une poignée qui se prenait seule
        // avalait tout le logo.
        const { x, y } = pointDeLaPage(ev);
        const f = m.forme;
        const coin = coinVisible(f, 10 / k);
        const auCoin = Math.hypot(x - coin.x, y - coin.y) * k;
        const dessus = dansLImage(f, x, y, 0);
        if (auCoin < (dessus ? Math.min(14, (Math.min(f.w, f.h) * k) / 3) : 24)) {
          geste.current = { sorte: "coin", m, x: ev.clientX, y: ev.clientY };
        } else {
          // Un doigt qui glisse déplace ce qui est choisi, d'où qu'il parte ;
          // un appui sans glisser choisit ce qu'il touche.
          geste.current = { sorte: "glisser", m, x: ev.clientX, y: ev.clientY, glisse: false, touche: sousLeDoigt(x, y) };
        }
      } else return;
    }
    pageRef.current?.setPointerCapture(ev.pointerId);
    ev.preventDefault();
    setAideVue(false);
    setGesteEnCours(true);
  };

  const bouger = (ev: PointerEvent<HTMLDivElement>) => {
    if (!doigts.current.has(ev.pointerId)) return;
    doigts.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const g = geste.current;
    if (!g || !k) return;
    if (g.sorte === "arquer") {
      // Le doigt qui monte bombe le texte ; qui descend, le creuse.
      const m = milieuDesDoigts();
      if (!g.glisse && Math.hypot(m.x - g.x, m.y - g.y) < SEUIL_DU_GLISSER) return;
      g.glisse = true;
      setPastille("arc");
      let v = Math.round(borne(g.a0 - ((m.y - g.y) * 100) / COURSE_DE_L_ARC, -100, 100));
      if (Math.abs(v) <= AIMANT_DE_L_ARC) v = 0;
      if (texteChoisi && v !== texteChoisi.arc) restyler(rangChoisi, { arc: v }, "milieu");
    } else if (g.sorte === "pincer" && doigts.current.size >= 2) {
      const [a, b] = [...doigts.current.values()];
      // Les deux doigts qui pivotent le font tourner d'autant.
      const tour = ((Math.atan2(b.y - a.y, b.x - a.x) - g.angle) * 180) / Math.PI;
      g.m.grandir((g.m.forme.w * Math.hypot(a.x - b.x, a.y - b.y)) / g.ecart, true, aimanterAngle(g.m.forme.a + tour));
      setGuides({});
    } else if (g.sorte === "coin") {
      // Le doigt lu dans le repère de ce qu'il tient, tourné.
      const f = g.m.forme;
      const d = tourner((ev.clientX - g.x) / k, (ev.clientY - g.y) / k, -f.a);
      const centre = Math.abs(f.x + f.w / 2 - LARGEUR_PAGE / 2) < 0.5;
      g.m.grandir(f.w + (d.x + d.y * g.m.rapport) / (centre ? 1 : 2), false, f.a);
      setGuides({});
    } else if (g.sorte === "glisser") {
      if (!g.glisse && Math.hypot(ev.clientX - g.x, ev.clientY - g.y) < SEUIL_DU_GLISSER) return;
      g.glisse = true;
      setGuides(g.m.glisser((ev.clientX - g.x) / k, (ev.clientY - g.y) / k, 8 / k));
    }
  };

  const lacher = (ev: PointerEvent<HTMLDivElement>) => {
    doigts.current.delete(ev.pointerId);
    const g = geste.current;
    // Un appui qui n'a pas glissé : ce qu'il touchait devient le choisi.
    if (ev.type === "pointerup" && (g?.sorte === "glisser" || g?.sorte === "arquer") && !g.glisse && g.touche) choisir(g.touche);
    // Un des deux doigts se lève en arquant : l'arc repart du doigt qui reste.
    if (g?.sorte === "arquer" && doigts.current.size > 0) {
      repartirDeLArc(g);
      return;
    }
    if (doigts.current.size === 0 || g?.sorte === "pincer") {
      // **« Arquer » se relâche avec le doigt** (sa demande du 14 décembre
      // 2026). Resté enfoncé, son bouton sous la page et hors de sa vue, il
      // faisait courber le texte au doigt suivant : il croyait qu'on ne
      // pouvait ni le déplacer, ni le grossir. Un appui sans glisser ne le
      // relâche pas : l'arc n'est pas encore fait.
      if (g?.sorte === "arquer" && g.glisse) setArquer(false);
      geste.current = null;
      doigts.current.clear();
      setGuides({});
      setPastille(null);
      setGesteEnCours(false);
    }
  };

  // Au clavier : les flèches déplacent, plus et moins font grandir, les
  // crochets font tourner de cinq degrés ; « Arquer » enfoncé, les flèches
  // haut et bas courbent le texte.
  const auClavier = (quoi: string, ev: KeyboardEvent<HTMLDivElement>) => {
    const m = maniere(quoi);
    if (!m) return;
    const pas = ev.shiftKey ? 10 : 2;
    const fleches: Record<string, [number, number]> = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] };
    if (arquerActif && quoi === choisi && texteChoisi && (ev.key === "ArrowUp" || ev.key === "ArrowDown")) {
      restyler(rangChoisi, { arc: borne(texteChoisi.arc + (ev.key === "ArrowUp" ? 5 : -5), -100, 100) }, "milieu");
    } else if (fleches[ev.key]) m.glisser(fleches[ev.key][0], fleches[ev.key][1], 0);
    else if (ev.key === "+" || ev.key === "=") m.grandir(m.forme.w * 1.06, false, m.forme.a);
    else if (ev.key === "-") m.grandir(m.forme.w / 1.06, false, m.forme.a);
    else if (ev.key === "[" || ev.key === "]") m.tourner(aimanterAngle(m.forme.a + (ev.key === "]" ? 5 : -5)));
    else return;
    ev.preventDefault();
    setAideVue(false);
    choisir(quoi);
  };

  /**
   * « Arquer » : le bouton vit sous la page, le geste se fait dessus. Elle
   * remonte donc sous ses yeux, calée en haut (au milieu, l'aide qui dit le
   * geste passait sous la barre du bas), pour qu'il voie l'arc se faire (sa
   * remarque du 8 décembre au soir : *« on le fait sans pouvoir voir ce qui se
   * passe »*).
   */
  const basculerArquer = () => {
    const enfonce = !arquerActif;
    setArquer(enfonce);
    if (!enfonce) return;
    setAideVue(true);
    const doux = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    pageRef.current?.scrollIntoView({ behavior: doux ? "smooth" : "auto", block: "start" });
  };

  const formeDuChoisi =
    rangChoisi >= 0 ? (formesDesTextes[rangChoisi] ?? null) : choisi === FOND ? fondForme : (posees.find((l) => l.c === choisi)?.posee ?? null);
  const coin = formeDuChoisi && k && !arquerActif ? coinVisible(formeDuChoisi, 10 / k) : null;
  const boiteDeLaPastille = formeDuChoisi && pastille && k ? boite(formeDuChoisi) : null;
  const pastilleDessous = boiteDeLaPastille ? boiteDeLaPastille.t - 6 / k < 30 / k : false;
  const placesDeLEcran = poses ? versLesPlaces(poses, fond, textes, supprimes) : null;
  const remettable = poses
    ? !commeAujourdhui(
        tailleDuSien ? placesDeLEcran : placesDeLEcran && { ...placesDeLEcran, tete: undefined },
        tailleDuSien?.largeur ?? 1,
        tailleDuSien?.hauteur ?? 1
      )
    : false;
  // L'aide nomme ce que le doigt déplace ; rien sur la page, elle se tait :
  // les interrupteurs dessous disent quoi y mettre.
  const nomme = allumes.includes(choisi) ? choisi : allumes[0];
  const aide = arquerActif
    ? "Glissez vers le haut ou vers le bas pour arquer le texte."
    : nomme
      ? `Glissez ${nomDe(nomme)}. Tirez son coin pour l'agrandir. Tournez-le à deux doigts.`
      : "";

  const rang = (premier: boolean): CSSProperties | undefined => (premier ? undefined : { boxShadow: `inset 0 1px 0 ${colors.lineSoft}` });
  /** Le rail : ses logos, « Le texte » pour tous ses textes (les lignes dessous choisissent lequel), le fond. */
  const auRail = [...logosAllumes.map((l) => l.c), ...(textesAllumes.length > 0 ? [TEXTE] : []), ...(fondForme ? [FOND] : [])];

  return (
    <div className={aValider.length > 0 || validation ? "pb-40" : "pb-10"}>
      <style>{STYLE_DU_CURSEUR}</style>
      {/* Le rail de `ChoixCivilite` : il ne montre que ce qui est sur la page,
          dès qu'il y en a deux. À plusieurs, chaque logo par sa vignette (sa
          planche). */}
      {auRail.length >= 2 && (
        <RailDeChoix
          libelle="Ce que le doigt déplace"
          repere="placer-choix"
          className="mx-4 mb-2.5 mt-0.5"
          options={auRail.map((quoi) => {
            const logo = logosAllumes.find((l) => l.c === quoi);
            return {
              valeur: quoi,
              repere: `placer-choisir-${logo ? String(logo.rang + 1) : quoi}`,
              aria: logo && plusieurs ? `Logo ${logo.rang + 1}` : undefined,
              contenu:
                logo && plusieurs ? (
                  <img alt="" src={`/api/fichiers/${logo.cle}`} draggable={false} className="pointer-events-none mx-auto block h-[22px] w-auto max-w-[56px] object-contain" />
                ) : (
                  ({ [TEXTE]: "Le texte", [FOND]: "Le fond" }[quoi] ?? "Le logo")
                ),
            };
          })}
          valeur={rangChoisi >= 0 ? TEXTE : choisi}
          onChoix={choisir}
        />
      )}
      <div
        ref={pageRef}
        data-atlas="placer-page"
        role="group"
        aria-label={document === "facture" ? "La première page de votre facture" : "La première page de votre devis"}
        className="relative mx-4 mt-1.5 select-none overflow-hidden rounded-[2px]"
        style={{
          height: HAUTEUR_PAGE * k,
          backgroundColor: pret?.fond ?? colors.card,
          touchAction: "none",
          isolation: "isolate",
          scrollMarginTop: 8,
          WebkitUserSelect: "none",
          WebkitTouchCallout: "none",
          boxShadow: `0 1px 2px ${voile(colors.ink, 0.12)}, inset 0 0 0 1px ${voile(colors.ink, 0.06)}, 0 14px 30px -18px ${voile(colors.ink, 0.35)}`,
        }}
        onPointerDown={surLaPage}
        onPointerMove={bouger}
        onPointerUp={lacher}
        onPointerCancel={lacher}
      >
        {/* Le fond, derrière toute la page : c'est elle qui est dessus. */}
        {fondForme && srcDuFond && k > 0 && (
          <div
            data-atlas="placer-fond"
            tabIndex={0}
            role="button"
            aria-label="Le fond de page"
            onKeyDown={(ev) => auClavier(FOND, ev)}
            className="cursor-grab outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px]"
            style={{
              ...aLEchelle(fondForme.x, fondForme.t, fondForme.w, fondForme.h, k),
              transform: fondForme.a ? `rotate(${fondForme.a}deg)` : undefined,
              outlineColor: colors.or,
              touchAction: "none",
            }}
          >
            <img
              alt=""
              src={srcDuFond}
              draggable={false}
              className="pointer-events-none block h-full w-full object-contain"
              style={{ opacity: fond?.intensite }}
            />
          </div>
        )}

        {pret && regle && k > 0 && (
          <>
            {/* En <img> : des morceaux de toile en `data:`, que l'optimiseur de
                Next n'a pas à réécrire, et son logo derrière sa session. */}
            <img alt="" src={pret.gauche.url} draggable={false} className="pointer-events-none max-w-none" style={aLEchelle(0, regle.dG, colonne, coupe, k)} />
            <img alt="" src={pret.droite.url} draggable={false} className="pointer-events-none max-w-none" style={aLEchelle(colonne, regle.dD, LARGEUR_PAGE - colonne, coupe, k)} />
            {/* Au-delà du numéro de page, le corps passerait sur la page suivante. */}
            <div
              data-atlas="placer-corps"
              className="pointer-events-none overflow-hidden"
              style={aLEchelle(0, hautDuCorps, LARGEUR_PAGE, Math.max(0, HAUT_DU_PIED_DE_PAGE - 6 - hautDuCorps), k)}
            >
              <img alt="" src={pret.corps.url} draggable={false} className="block max-w-none" style={{ width: LARGEUR_PAGE * k, height: (HAUT_DU_PIED_DE_PAGE - coupe) * k }} />
            </div>
            <img alt="" src={pret.pied.url} draggable={false} className="pointer-events-none max-w-none" style={aLEchelle(0, HAUT_DU_PIED_DE_PAGE, LARGEUR_PAGE, HAUTEUR_PAGE - HAUT_DU_PIED_DE_PAGE, k)} />
          </>
        )}

        {/* Chacun au-dessus du précédent, comme sur le PDF. */}
        {k > 0 &&
          posees.map(({ c, cle, rang: r, posee }) => (
            <div
              key={c}
              data-atlas={r === 0 ? "placer-logo" : `placer-logo-${r + 1}`}
              tabIndex={0}
              role="button"
              aria-label={plusieurs ? `Le logo ${r + 1}` : "Le logo en tête de page"}
              onKeyDown={(ev) => auClavier(c, ev)}
              className="cursor-grab outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px]"
              style={{
                ...aLEchelle(posee.x, posee.t, posee.w, posee.h, k),
                transform: posee.a ? `rotate(${posee.a}deg)` : undefined,
                opacity: posee.intensite,
                outlineColor: colors.or,
                touchAction: "none",
              }}
            >
              <img alt="" src={`/api/fichiers/${cle}`} draggable={false} className="pointer-events-none block h-full w-full object-contain" />
            </div>
          ))}

        {/* Il ne se prend pas du doigt : il suit les siens. */}
        {pret?.services && services && k > 0 && (
          <img
            alt="Le logo des services à la personne"
            data-atlas="placer-logo-services"
            src={pret.services.url}
            draggable={false}
            className="pointer-events-none max-w-none"
            style={aLEchelle(services.x, services.t, services.w, services.h, k)}
          />
        )}

        {/* Ses textes, sur les logos : la boîte même que le PDF mesure. Vide, un
            texte montre « Votre texte », pâli, de quoi le prendre du doigt. */}
        {k > 0 &&
          textes.map((t, i) => {
            const forme = formesDesTextes[i];
            const ecrit = ecrits?.[i];
            if (!forme || !ecrit) return null;
            return (
              <div
                key={i}
                data-atlas={i === 0 ? "placer-texte" : `placer-texte-${i + 1}`}
                tabIndex={0}
                role="button"
                aria-label={textes.length > 1 ? `Le texte ${i + 1}` : "Le texte"}
                onKeyDown={(ev) => auClavier(cleDuTexte(i), ev)}
                className="cursor-grab outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px]"
                style={{
                  ...aLEchelle(forme.x, forme.t, forme.w, forme.h, k),
                  transform: forme.a ? `rotate(${forme.a}deg)` : undefined,
                  outlineColor: colors.or,
                  touchAction: "none",
                }}
              >
                <TexteDessine style={t} ecrit={ecrit} />
              </div>
            );
          })}

        {/* Les repères de l'aimant : le milieu de la page, ses deux marges, et
            le milieu de sa hauteur pour le fond. */}
        {k > 0 &&
          (
            [
              ["centre", LARGEUR_PAGE / 2],
              ["gauche", MARGE_PAGE],
              ["droite", LARGEUR_PAGE - MARGE_PAGE],
            ] as const
          ).map(([cle, x]) => (
            <div
              key={cle}
              aria-hidden
              className="pointer-events-none absolute bottom-0 top-0 w-px"
              style={{ left: x * k, backgroundColor: colors.or, opacity: guides[cle] ? 0.9 : 0, transition: "opacity 120ms ease" }}
            />
          ))}
        {k > 0 && (
          <div
            aria-hidden
            className="pointer-events-none absolute left-0 right-0 h-px"
            style={{ top: (HAUTEUR_PAGE / 2) * k, backgroundColor: colors.or, opacity: guides.milieu ? 0.9 : 0, transition: "opacity 120ms ease" }}
          />
        )}

        {formeDuChoisi && k > 0 && (
          <div
            aria-hidden
            data-atlas="placer-cadre"
            className="pointer-events-none rounded-[1px]"
            style={{
              ...aLEchelle(formeDuChoisi.x, formeDuChoisi.t, formeDuChoisi.w, formeDuChoisi.h, k),
              transform: formeDuChoisi.a ? `rotate(${formeDuChoisi.a}deg)` : undefined,
              boxShadow: `0 0 0 1.5px ${colors.or}`,
            }}
          />
        )}
        {coin && (
          <span
            aria-hidden
            data-atlas="placer-poignee"
            className="pointer-events-none absolute -ml-2 -mt-2 h-4 w-4 rounded-full"
            style={{
              left: coin.x * k,
              top: coin.y * k,
              backgroundColor: colors.card,
              boxShadow: `inset 0 0 0 2px ${colors.or}, 0 1px 3px ${voile(colors.ink, 0.25)}`,
            }}
          />
        )}
        {/* L'angle, ou l'arc, au-dessus de ce qu'il règle, le temps du geste :
            « 0° » et « Droit » disent qu'il est droit. Sans place au-dessus,
            il passe dessous. */}
        {boiteDeLaPastille && formeDuChoisi && (
          <span
            aria-live="polite"
            data-atlas="placer-angle"
            className="pointer-events-none absolute z-[2] whitespace-nowrap rounded-full px-[9px] py-[3px] text-[13px] font-semibold"
            style={{
              left: borne(boiteDeLaPastille.x + boiteDeLaPastille.w / 2, 24 / k, LARGEUR_PAGE - 24 / k) * k,
              top: (pastilleDessous ? boiteDeLaPastille.t + boiteDeLaPastille.h + 6 / k : boiteDeLaPastille.t - 6 / k) * k,
              transform: pastilleDessous ? "translate(-50%, 0)" : "translate(-50%, -100%)",
              backgroundColor: colors.ink,
              color: colors.card,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {pastille === "arc" ? (texteChoisi?.arc ? `${Math.abs(texteChoisi.arc)} %` : "Droit") : `${Math.round(formeDuChoisi.a)}°`}
          </span>
        )}
      </div>

      {papier && "refus" in papier && (
        <p role="alert" className="mx-6 mt-3 text-[14.5px]" style={{ color: colors.alert }}>
          {papier.refus}
        </p>
      )}

      <p
        data-atlas="placer-aide"
        className="mx-[22px] mt-3 min-h-5 text-[14px] leading-[1.45]"
        style={{ color: colors.inkSoft, opacity: aideVue ? 1 : 0, transition: "opacity 260ms ease" }}
      >
        {aide}
      </p>

      {poses && (
        <div className="mx-[22px] mt-3.5 rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }}>
          {montres.map(({ c, cle, rang: r }, i) => {
            const p = poses[c];
            const lieu = plusieurs ? `Le logo ${r + 1} en tête de page` : "Le logo en tête de page";
            return (
              <Fragment key={c}>
                <div className="flex min-h-[60px] items-center justify-between gap-3.5" style={rang(i === 0)}>
                  {/* À plusieurs, chaque logo se reconnaît à sa vignette. */}
                  {plusieurs && (
                    <span
                      aria-hidden
                      className="flex h-10 w-10 flex-none items-center justify-center overflow-hidden rounded-[8px]"
                      style={{ backgroundColor: colors.cream, boxShadow: `inset 0 0 0 1px ${colors.line}` }}
                    >
                      <img alt="" src={`/api/fichiers/${cle}`} className="h-full w-full object-contain" />
                    </span>
                  )}
                  <span className={`text-[16px] ${plusieurs ? "mr-auto" : ""}`}>{plusieurs ? `Logo ${r + 1}` : "En tête de page"}</span>
                  <Interrupteur
                    actif={p.visible}
                    libelle={lieu}
                    repere={r === 0 ? "logo-en-tete" : `logo-en-tete-${r + 1}`}
                    onChange={(visible) => basculerLogo(c, visible)}
                  />
                </div>
                {p.visible && (
                  <Curseur
                    repere={r === 0 ? "placer-visibilite" : `placer-visibilite-${r + 1}`}
                    nom={lieu.slice(3)}
                    intensite={p.intensite}
                    gamme="logo"
                    poser={(o) => poserLogo(c, { ...p, intensite: o })}
                  />
                )}
              </Fragment>
            );
          })}

          {/* Ses textes : une ligne chacun, ses mots dans leur police (la planche
              du 27 décembre 2026). Retiré, il garde sa ligne pour revenir ; le
              texte choisi porte « Arquer » et ses outils. */}
          {lignesDesTextes({ textes, supprimes }).map((ligne, n) => {
            const premiere = montres.length === 0 && n === 0;
            if ("supprime" in ligne) {
              const { texte: s } = supprimes[ligne.supprime];
              return (
                <div key={`supprime-${ligne.supprime}`} className="flex min-h-[60px] items-center gap-3.5" style={rang(premiere)}>
                  <span
                    data-atlas="placer-texte-supprime"
                    className="mr-auto min-w-0 truncate text-[16px]"
                    style={{
                      fontFamily: pileDuFichier(fichierDuTexte(s, typographie)),
                      fontStyle: s.italique ? "italic" : "normal",
                      color: s.couleur,
                      opacity: 0.45,
                      textDecoration: "line-through",
                    }}
                  >
                    {s.valeur.trim().split("\n")[0]}
                  </span>
                  {/* Six places prises, il attend qu'une se libère (`remettreUnTexte`). */}
                  {remettreUnTexte({ textes, supprimes }, ligne.supprime) && (
                    <button
                      type="button"
                      data-atlas="placer-texte-remettre"
                      onClick={() => remettreTexte(ligne.supprime)}
                      className="min-h-[44px] flex-none text-[16px] font-semibold"
                      style={{ color: colors.or }}
                    >
                      Remettre
                    </button>
                  )}
                </div>
              );
            }
            const i = ligne.texte;
            const t = textes[i];
            const cle = cleDuTexte(i);
            const pris = rangChoisi === i;
            const nom = textes.length > 1 ? `Le texte ${i + 1}` : "Le texte";
            return (
              <Fragment key={`texte-${i}`}>
                <div className="flex min-h-[60px] items-center gap-3.5" style={rang(premiere)}>
                  <button
                    type="button"
                    data-atlas={i === 0 ? "placer-texte-choisir" : `placer-texte-choisir-${i + 1}`}
                    aria-label={`Choisir ${nom.toLowerCase()}`}
                    aria-pressed={pris}
                    onClick={() => choisir(cle)}
                    className="mr-auto min-h-[44px] min-w-0 truncate text-left text-[16px]"
                    style={{
                      fontFamily: pileDuFichier(fichierDuTexte(t, typographie)),
                      fontStyle: t.italique ? "italic" : "normal",
                      color: t.couleur,
                      opacity: t.visible ? 1 : 0.45,
                      textDecoration: pris ? "underline" : "none",
                      textUnderlineOffset: 4,
                    }}
                  >
                    {t.valeur.trim().split("\n")[0] || "Votre texte"}
                  </button>
                  {t.visible && pris && (
                    <button
                      type="button"
                      data-atlas="placer-arquer"
                      aria-pressed={arquerActif}
                      onClick={basculerArquer}
                      className="placer-arquer inline-flex min-h-10 flex-none items-center gap-1.5 rounded-full py-0 pl-2.5 pr-3.5 text-[15px] font-semibold"
                    >
                      <svg viewBox="0 0 24 24" aria-hidden>
                        <path d="M4 17c2.5-6.5 13.5-6.5 16 0" />
                        <path d="M4 12.5c2.5-6.5 13.5-6.5 16 0" opacity={0.5} />
                      </svg>
                      Arquer
                    </button>
                  )}
                  <Interrupteur
                    actif={t.visible}
                    libelle={`Garder ${nom.toLowerCase()}`}
                    repere={i === 0 ? "placer-texte" : `placer-texte-${i + 1}`}
                    onChange={(visible) => basculerTexte(i, visible)}
                  />
                </div>
                {/* Choisi, il porte ses outils s'il est allumé, et « Supprimer le
                    texte » dans les deux cas (sa planche du 27 décembre 2026). */}
                {pris && (
                  <div className="flex flex-col gap-2 pb-3.5 pt-0.5">
                    {t.visible && (
                      <OutilsDuTexte
                        style={t}
                        document={typographie}
                        ecrire={(change) => ecrire(i, change)}
                        colorer={(couleur) => {
                          choisir(cle);
                          poserTexte(i, { ...t, couleur });
                        }}
                      />
                    )}
                    <button
                      type="button"
                      data-atlas="placer-texte-supprimer"
                      onClick={() => supprimerTexte(i)}
                      className="min-h-[44px] self-start text-[16px] font-semibold"
                      style={{ color: colors.alert }}
                    >
                      Supprimer le texte
                    </button>
                  </div>
                )}
              </Fragment>
            );
          })}
          {textes.length < TEXTES_AU_PLUS && (
            <div className="flex min-h-[60px] items-center" style={rang(montres.length === 0 && textes.length + supprimes.length === 0)}>
              <button
                type="button"
                data-atlas="placer-ajouter-texte"
                onClick={ajouterTexte}
                className="min-h-[44px] text-[16px] font-semibold"
                style={{ color: colors.or }}
              >
                Ajouter un texte
              </button>
            </div>
          )}

          {/* « En fond de page » : son logo, ou une image à lui, derrière tout. */}
          <div className="flex min-h-[60px] items-center justify-between gap-3.5" style={rang(false)}>
            <span className="text-[16px]">En fond de page</span>
            <Interrupteur actif={!!fond?.visible} libelle="Le fond de page" repere="placer-fond" onChange={basculerFond} />
          </div>
          {fond?.visible && (
            <>
              <div className="flex flex-wrap items-center gap-3 py-3" style={rang(false)}>
                <span
                  className="flex h-16 w-16 flex-none items-center justify-center overflow-hidden rounded-[10px]"
                  style={{ backgroundColor: colors.cream, boxShadow: `inset 0 0 0 1px ${colors.line}` }}
                >
                  {srcDuFond && <img alt="L'image du fond" src={srcDuFond} className="h-full w-full object-contain" />}
                </span>
                <span className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    data-atlas="placer-fond-changer"
                    aria-label="Changer l'image du fond"
                    disabled={enCours}
                    onClick={() => choixDuFond.current?.click()}
                    className="min-h-[44px] rounded-full px-4 text-[15px] font-semibold"
                    style={{ color: colors.or, boxShadow: `inset 0 0 0 1.5px ${voile(colors.or, 0.7)}` }}
                  >
                    {srcDuFond ? "Changer" : "Choisir une image"}
                  </button>
                  {fondCle && sien && (
                    <button
                      type="button"
                      data-atlas="placer-fond-mon-logo"
                      aria-label="Reprendre mon logo pour le fond"
                      disabled={enCours}
                      onClick={() => demarrer(async () => suivreLeFond(await fondSurMonLogoAction(document)))}
                      className="min-h-[44px] rounded-full px-3 text-[16px] font-semibold"
                      style={{ color: colors.ink }}
                    >
                      Mon logo
                    </button>
                  )}
                </span>
              </div>
              {refusDuFond && (
                <p role="alert" data-atlas="placer-fond-refus" className="pb-3 text-[14.5px] leading-[1.4]" style={{ color: colors.alert }}>
                  {refusDuFond}
                </p>
              )}
              <Curseur
                repere="placer-visibilite-fond"
                nom="fond de page"
                intensite={fond.intensite}
                gamme="fond"
                poser={(o) => poserFond({ ...fond, intensite: o })}
              />
              {PAGES_DU_FOND[document].map(([genre, mot]) => (
                <div key={genre} className="flex min-h-[60px] items-center justify-between gap-3.5" style={rang(false)}>
                  <span className="text-[16px]">{mot}</span>
                  <Interrupteur
                    actif={pagesDuFond(fond)[genre]}
                    libelle={mot}
                    repere={`placer-fond-${genre}`}
                    onChange={(oui) => poserFond({ ...fond, pages: { ...pagesDuFond(fond), [genre]: oui } })}
                  />
                </div>
              ))}
            </>
          )}
          <input
            ref={choixDuFond}
            type="file"
            accept={ACCEPT_LOGO}
            className="hidden"
            data-atlas="placer-fond-fichier"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              setRefusDuFond(null);
              demarrer(async () => {
                // Refusée ici par la même fonction que le logo (`logoPret`, qui
                // peint aussi un PDF en PNG) : la laisser partir pour se la voir
                // refuser après le téléversement le ferait attendre pour rien.
                const prete = await logoPret(f);
                if (!prete.ok) {
                  setRefusDuFond(prete.raison);
                  return;
                }
                const formulaire = new FormData();
                formulaire.append("fichier", prete.logo);
                formulaire.append("document", document);
                suivreLeFond(await changerFondAction(formulaire));
              });
            }}
          />
        </div>
      )}

      {remettable && (
        <div className="mx-[22px] mt-[18px]">
          <button
            type="button"
            data-atlas="placer-remettre"
            onClick={remettre}
            className="min-h-[52px] w-full rounded-full text-[16px] font-semibold"
            style={{ color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }}
          >
            Remettre le logo comme aujourd&apos;hui
          </button>
        </div>
      )}

      {refus && (
        <p role="alert" data-atlas="placer-refus" className="mx-6 mt-2.5 text-[14.5px] leading-[1.4]" style={{ color: colors.alert }}>
          {refus}
        </p>
      )}

      <BarreEnregistrer
        aEcrire={aValider.length > 0}
        enCours={validation}
        libelle={motDeValider(aValider)}
        echec={echec}
        onEnregistrer={valider}
      />
    </div>
  );
}

/**
 * LE CURSEUR DE LA VISIBILITÉ (sa demande du 8 décembre : *« un curseur qu'on
 * peut déplacer, plus on le déplace, plus c'est visible »*). Il prend le bouton
 * de l'interrupteur (sa pastille, son ombre) et son plein pour la part
 * remplie, pour se lire comme lui. **« Arquer »** est cerné d'or, plein d'or
 * une fois enfoncé (la planche). Les couleurs sont celles de la charte.
 */
const STYLE_DU_CURSEUR = `
.placer-curseur { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 44px; margin: 0; background: none;
  cursor: pointer; touch-action: pan-y; -webkit-tap-highlight-color: transparent; }
.placer-curseur::-webkit-slider-runnable-track { height: 6px; border-radius: 999px;
  background: linear-gradient(to right, ${colors.plein} var(--rempli), ${voile(colors.ink, 0.14)} var(--rempli)); }
.placer-curseur::-moz-range-track { height: 6px; border-radius: 999px; background: ${voile(colors.ink, 0.14)}; }
.placer-curseur::-moz-range-progress { height: 6px; border-radius: 999px; background: ${colors.plein}; }
.placer-curseur::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 28px; height: 28px; margin-top: -11px; border-radius: 999px;
  background: ${colors.card}; box-shadow: 0 0 0 1px ${voile(colors.ink, 0.1)}, 0 1px 3px ${voile(colors.ink, 0.25)}; }
.placer-curseur::-moz-range-thumb { width: 28px; height: 28px; border: 0; border-radius: 999px;
  background: ${colors.card}; box-shadow: 0 0 0 1px ${voile(colors.ink, 0.1)}, 0 1px 3px ${voile(colors.ink, 0.25)}; }
.placer-curseur:focus-visible { outline: 2px solid ${colors.or}; outline-offset: 2px; border-radius: 6px; }
.placer-arquer { color: ${colors.ink}; background: ${voile(colors.or, 0.14)}; box-shadow: inset 0 0 0 1.5px ${colors.or};
  -webkit-tap-highlight-color: transparent; transition: background-color .2s ease-out; }
.placer-arquer svg { width: 20px; height: 20px; fill: none; stroke: ${colors.or}; stroke-width: 1.8; stroke-linecap: round; }
.placer-arquer[aria-pressed="true"] { background: ${colors.or}; }
.placer-arquer[aria-pressed="true"] svg { stroke: currentColor; }
.placer-arquer:focus-visible { outline: 2px solid ${colors.or}; outline-offset: 2px; }
`;
