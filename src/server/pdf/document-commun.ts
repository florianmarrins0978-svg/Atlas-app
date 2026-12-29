import { adressesDuDocument } from "../../lib/adresses";
import { phraseDuCheque } from "@/lib/modalites-paiement";
import { ligneAttendSonPrix } from "../../lib/preparation-devis";
import {
  PDFDocument,
  PDFFont,
  PDFPage,
  StandardFonts,
  concatTransformationMatrix,
  degrees,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  RGB,
} from "pdf-lib";
import Decimal from "decimal.js";
import { couleursDocument } from "@/lib/design-tokens";
import {
  encreSurFond,
  estLAllureParDefaut,
  normaliserAllure,
  taillePourLogo,
  typographieDe,
  type Allure,
} from "@/lib/allure-documents";
import fontkit from "@cantoo/fontkit";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { logger } from "@/server/logger";
import { dessinerImage, embarquerImage, type ImageDuPdf } from "./image-du-pdf";
import { avecCivilite, type CiviliteClient } from "@/lib/civilite";
import { lignesChorus } from "@/lib/facture-publique";
import {
  libelleReduction,
  recoitLaRemise,
  TITRE_TRAVAUX_SUPPLEMENTAIRES,
} from "@/lib/reduction-devis";
import type { PositionMentionsLegales } from "@/lib/mentions-legales";
import { enTeteDuDocument } from "@/lib/en-tete-document";
import { lignesMentionsObligatoires } from "@/lib/mentions-obligatoires";
import { LIBELLE_TOTAL_TTC, libelleDeLaTva, lignesDuPapier, quantiteLisible, tauxCourt } from "@/lib/lignes-du-papier";
import { uniteDeLaLigne } from "@/lib/unite-de-ligne";
import { alignementDeLaDonnee, bordsDesColonnes, type Partie, type PartieImprimee, type TableauImprime } from "@/lib/tableau-en-cases";
import { protegerContreModification } from "./proteger-pdf";
import { sansAnnotations } from "./attestation-deposee";
import { annoncerLaLongueurDesPolices, POLICES_ARCHIVABLES } from "./polices-embarquees";
import { pourLePapier } from "@/lib/texte-pdf";
import { familleDe, formeDuLibelle, SURLIGNEUR } from "@/lib/mise-en-forme";
import { descriptionEnLignes, type Graisses, type LignePosee, type PolicesDeLaDescription } from "./description-en-lignes";
import {
  autreDuDocument,
  boite,
  estSousLesLignes,
  fondDuDocument,
  fondSurLaPage,
  HAUTEUR_PAGE,
  LARGEUR_PAGE,
  MARGE_PAGE,
  placeDesServices,
  regleDeLEnTete,
  HAUT_DU_PIED_DE_PAGE,
  sousLeTotal,
  teteDuDocument,
  texteDuDocument,
  type Alignement,
  type Bloc,
  type GenreDePage,
  type Mesure,
  type PlaceDuFond,
  type PlaceDuTexte,
  type PlacesDuPapier,
  type StyleDuTexte,
  type TailleImage,
} from "@/lib/places-du-papier";
import { composerLeTexte, enChemin, EPAISSEUR_SOULIGNE, surLaPage, type Point, type TexteCompose } from "@/lib/texte-de-la-page";

// Le moteur commun des pièces que le client reçoit : devis et facture.
//
// **Pourquoi un moteur, et non deux fichiers jumeaux.** Le modèle d'Arborea
// donne au devis et à la facture la même mise en page — en-tête, titre centré,
// colonnes émetteur/client, tableau réglé, totaux, notes, modalités, pied.
// Les copier aurait produit deux implémentations qui finissent toujours par
// diverger (`CLAUDE.md` §3), et l'écart se serait vu sur le seul document que
// le client garde.
//
// Ce qui distingue les deux pièces passe par `OptionsDocument` : le titre, les
// références d'en-tête, la mention légale, le cadre de signature, et la ligne
// qui rappelle le devis d'origine sur une facture. Tout le reste est commun.

function couleurHexa(hexa: string): RGB {
  const n = parseInt(hexa.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

// Les teintes du document viennent de `couleursDocument`, et non de `colors` :
// l'application a repris la charte d'Arborea (vert pin) tandis que le devis et
// la facture gardent la terre cuite. Les tenir au même endroit rendait le devis
// solidaire d'un changement d'écran — c'est exactement ce qui vient d'arriver,
// et c'est le contrôle des couleurs qui l'a arrêté.
// **Les trois gris ont disparu le 17 septembre 2026** — étiquettes de colonnes,
// coordonnées, mentions légales : *« mets toutes les écritures en noir, rien en
// gris »*. Ils ne sont pas « mis à l'encre » ici, ils sont retirés : une valeur
// que plus rien ne lit se recopie un jour par erreur (`CLAUDE.md` §4 quinquies).
// Ce qui décide de la teinte d'une écriture vit désormais dans `teintesDe`,
// et là seulement.
const PALETTE = {
  encre: couleursDocument.encre,
  titrePartie: couleursDocument.accent, // « CLIENT », « LIEU DES TRAVAUX »
  traitClair: "#e2ded3", // --paper-warm — un filet, pas une écriture
  papier: couleursDocument.papier, // le devis n'est pas sur du blanc
} as const;

/**
 * LES TEINTES D'UN DOCUMENT — calculées, plus constantes.
 *
 * **Sa demande du 23 août 2026 :** le fond de page et la couleur d'accent se
 * règlent, *« les réglages actuels doivent être par défaut »*. Elles étaient
 * sept constantes de module ; elles descendent maintenant sur le contexte,
 * parce qu'un document n'a plus la même allure qu'un autre.
 *
 * **L'ENCRE SUIT LE FOND, elle ne se choisit pas** (`encreSurFond`) : il peut
 * mettre n'importe quelle couleur, et un fond sombre avec une encre noire
 * donnerait un devis illisible dont il ne s'apercevrait qu'à l'impression, chez
 * son client. Un second réglage pour l'encre ne ferait que déplacer le piège.
 *
 * **Une constante de module aurait été pire qu'un désordre** : partagée entre
 * deux requêtes servies en même temps, elle aurait peint le devis de l'un aux
 * couleurs de l'autre.
 */
type Teintes = {
  encre: RGB;
  etiquette: RGB;
  titrePartie: RGB;
  coordonnees: RGB;
  traitClair: RGB;
  legal: RGB;
  papier: RGB;
  /**
   * Le fond, en clair — pour la trace.
   *
   * **La trace disait « #ece9e1 » pendant que la page se peignait en vert**,
   * parce qu'elle recopiait la palette d'origine au lieu de lire la teinte
   * retenue. Un contrôle d'apparence y aurait lu le crème sur un document
   * sombre : c'est exactement le genre de vert qui ne prouve rien.
   */
  papierEcrit: string;
};

function teintesDe(brut: Allure | null | undefined): Teintes {
  // **Rien n'est cru sur parole ICI NON PLUS.** Le dépôt normalise à l'écriture,
  // mais une ligne posée par une version d'avant, ou par une main dans la base,
  // arriverait telle quelle : « bleu roi » comme couleur de fond faisait sortir
  // un devis à la couleur littérale. Trouvé par `test-allure-pdf.ts`.
  const allure = brut ? normaliserAllure(brut) : null;
  // Sans allure réglée — ou réglée sur le défaut — ce sont EXACTEMENT les
  // couleurs d'avant : le document d'un patron qui n'a rien touché ne doit pas
  // changer d'un pixel.
  //
  // **Le second cas n'est pas une optimisation.** Les teintes calculées ne
  // retombent pas d'elles-mêmes sur les six constantes d'origine — l'encre
  // douce, le trait clair et la mention légale y ont chacune leur valeur. Sans
  // cette porte, ouvrir le réglage et le refermer sans rien changer aurait
  // suffi à faire dériver son devis.
  if (!allure || estLAllureParDefaut(allure)) {
    return {
      encre: couleurHexa(PALETTE.encre),
      // **TOUT CE QUI S'ÉCRIT EST EN ENCRE — sa demande du 17 septembre 2026 :**
      // *« mets toutes les écritures en noir, rien en gris »*. Les en-têtes de
      // colonnes, les coordonnées et les mentions légales passaient en gris
      // doux ; sur un papier imprimé, puis photographié, ce gris se lit mal.
      // Les trois teintes restent NOMMÉES — elles disent ce qu'elles habillent,
      // et le jour où il veut de nouveau une nuance, elle se repose ici, en un
      // endroit. Le trait clair, lui, n'est pas une écriture : il reste dilué,
      // sans quoi le tableau se referme sur des filets noirs.
      etiquette: couleurHexa(PALETTE.encre),
      titrePartie: couleurHexa(PALETTE.titrePartie),
      coordonnees: couleurHexa(PALETTE.encre),
      traitClair: couleurHexa(PALETTE.traitClair),
      legal: couleurHexa(PALETTE.encre),
      papier: couleurHexa(PALETTE.papier),
      papierEcrit: PALETTE.papier,
    };
  }
  const { encre, encreDouce } = encreSurFond(allure.fond);
  return {
    encre: couleurHexa(encre),
    // Comme ci-dessus : ce qui s'écrit prend l'encre, quelle que soit l'allure
    // choisie — sur un fond sombre comme sur le crème.
    etiquette: couleurHexa(encre),
    // L'accent tient les titres de parties et le trait sous le titre : c'est
    // là qu'il se voit, et c'est ce que la planche lui a montré.
    titrePartie: couleurHexa(allure.accent),
    coordonnees: couleurHexa(encre),
    // Le trait clair est l'encre très diluée : le calculer plutôt que de le
    // fixer évite un filet noir sur un fond sombre.
    traitClair: couleurHexa(encreDouce),
    legal: couleurHexa(encre),
    papier: couleurHexa(allure.fond),
    papierEcrit: allure.fond,
  };
}

/**
 * A4, et la marge de `@page{margin:1.1cm}` du modèle. Ces mesures vivent avec
 * la règle des places du papier (`places-du-papier.ts`) : l'écran « Placer mon
 * logo » compte sur la même page que celle-ci.
 */
const LARGEUR = LARGEUR_PAGE;
const HAUTEUR = HAUTEUR_PAGE;
const MARGE = MARGE_PAGE;
const DROITE = LARGEUR - MARGE;

/**
 * Le bas du contenu sur une page : juste au-dessus du numéro de page.
 *
 * **Plus de réserve pour le pied sur chaque page — sa planche du 3 novembre
 * 2026, codée le 4** (`appli/soignee/devis-mise-en-page.html`). L'ancien
 * plancher gardait vides les 114 points du bas de CHAQUE page pour la mention
 * et le cadre de signature, qui ne se dessinent que sur la dernière : son devis
 * de 4 lignes laissait ses modalités seules en page 2, sous un grand vide, pour
 * 15,5 points. Le pied prend désormais sa place là où il se pose, et nulle part
 * ailleurs (`poserLePied`).
 */
const PLANCHER = MARGE + 14;

/** Le numéro de page, au bas de la page, sur la marge. */
const TAILLE_DU_NUMERO = 7.5;
/**
 * Ses coordonnées descendent un point sous le plus petit corps du papier
 * (`TEXTE_TAILLE_MIN`) : à 6 points, l'en-tête chargé d'une société prend
 * trois lignes, qui montent dans la place des textes qu'il pose.
 */
const TAILLE_MIN_DU_BAS_DE_PAGE = 5;

/**
 * La ligne de ses coordonnées au bas de la page du devis en cases : le milieu,
 * moins la place du numéro de page de chaque côté (« Page 12 / 12 »).
 */
const LARGEUR_DU_BAS_DE_PAGE = LARGEUR - 2 * MARGE - 2 * 56;

/**
 * Le pied se pose SOUS la dernière ligne écrite, à cette distance de son trait :
 * sa demande du 4 novembre 2026, *« que ce soit presque collé »*. Ancré au bas
 * de la page, il laissait un trou sous l'IBAN dès 20 lignes. 22,4 points, c'est
 * l'écart qu'il avait sur son devis de 4 lignes, celui qu'il a montré en modèle.
 */
const ECART_SOUS_LE_CONTENU = 22.4;

/** Un espace : la hauteur d'une ligne d'un seul libellé (11 + 19 points), blanche. */
const ESPACE_D_UNE_LIGNE = 30;

/** Le pied ne descend pas plus bas : le numéro de page vit dessous. */
const BAS_DU_PIED = MARGE + 9;

/** Le modèle écrit ses montants avec `toLocaleString('fr-FR', …)` : « 1 400,00 € ». */
const SYMBOLES: Record<string, string> = { EUR: "€" };

function formatMontant(v: string, devise: string): string {
  const [entiere, decimales] = new Decimal(v).toFixed(2).split(".");
  const signe = entiere.startsWith("-") ? "-" : "";
  const chiffres = signe ? entiere.slice(1) : entiere;
  // Espace insécable (U+00A0) et non fine (U+202F) comme séparateur : la fine
  // n'existe pas dans l'encodage WinAnsi des polices standard d'un PDF, et
  // pdf-lib l'écrirait « ? » au milieu du montant (il refusait la ligne entière
  // avant sa reprise, `ARCHITECTURE.md` §725).
  const groupe = chiffres.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  return `${signe}${groupe},${decimales}\u00a0${SYMBOLES[devise] ?? devise}`;
}

/**
 * **Le seul texte qui touche le papier.** Rien n'est écrit sans être passé
 * par là : c'est ce qui empêchait un caractère de bloquer un envoi, et ce qui
 * l'empêche, depuis la reprise de pdf-lib (`ARCHITECTURE.md` §725), de sortir
 * « ? » à la place de sa lettre. Deux mesures y échappent encore, celle
 * d'`ecrireCentre` et celle de la phrase de la signature (`TODO.md`).
 *
 * Le 7 septembre 2026, un devis juste refusait de partir sur
 * « WinAnsi cannot encode … » — le signe de diamètre —, et c'était la
 * TROISIÈME fois qu'un caractère arrêtait tout. `src/lib/texte-pdf.ts` dit
 * pourquoi la réparation vit là, et pas une rustine de plus au cas par cas.
 *
 * **Mesurer se trompe autant qu'écrire** : `widthOfTextAtSize` encode lui
 * aussi, et mesure le « ? » au lieu de la lettre.
 * D'où l'assainissement AVANT toute mesure — `ecrireADroite` et
 * `ecrireEspaceADroite` calculent leur retrait sur le texte, et poser le
 * garde seulement au moment d'écrire n'aurait rien empêché.
 */
function surLePapier(contenu: string): string {
  const { texte, retraits } = pourLePapier(contenu);
  if (retraits.length > 0) {
    // **Le document part quand même, et c'est le choix.** Un devis bloqué
    // coûte un chantier ; un signe manquant se voit et se corrige. Mais il ne
    // part pas en silence : sans cette trace, un mot amputé sur le devis d'un
    // client ne s'apprendrait jamais.
    logger.warn("Caractères retirés d'un document : la police du PDF ne sait pas les écrire", {
      pointsDeCode: retraits.map((r) => r.pointDeCode),
      apercu: texte.slice(0, 80),
    });
  }
  return texte;
}

/**
 * Un mot plus large que `largeur`, en bouts qui y tiennent. Entier, une adresse
 * ou un trait de séparation sortait de sa colonne et couvrait la quantité et
 * les prix (8 décembre 2026).
 */
function enBouts(mot: string, police: PDFFont, taille: number, largeur: number): string[] {
  if (police.widthOfTextAtSize(mot, taille) <= largeur) return [mot];
  const bouts: string[] = [];
  let bout = "";
  for (const lettre of mot) {
    if (bout && police.widthOfTextAtSize(bout + lettre, taille) > largeur) {
      bouts.push(bout);
      bout = lettre;
    } else {
      bout += lettre;
    }
  }
  bouts.push(bout);
  return bouts;
}

/** Découpe un texte pour qu'aucune ligne ne dépasse `largeur`. */
function enLignes(texte: string, police: PDFFont, taille: number, largeur: number): string[] {
  const lignes: string[] = [];
  for (const paragraphe of surLePapier(texte).split("\n")) {
    let courante = "";
    for (const mot of paragraphe.split(/\s+/).flatMap((m) => enBouts(m, police, taille, largeur))) {
      const essai = courante ? `${courante} ${mot}` : mot;
      if (police.widthOfTextAtSize(essai, taille) > largeur && courante) {
        lignes.push(courante);
        courante = mot;
      } else {
        courante = essai;
      }
    }
    lignes.push(courante);
  }
  return lignes;
}

// ─── Ce que le document dépose sur le papier ────────────────────────────────
//
// Chaque geste est consigné au passage. Sans cela, rien de la mise en page
// n'est vérifiable : un PDF ne se relit pas, et un texte espacé lettre à lettre
// ne se retrouve même pas dans le flux. C'est cette trace que les tests
// interrogent — pour savoir qu'une mention est bien là, et surtout qu'aucune
// ligne n'est descendue sur le cadre de signature.

export type TexteTrace = {
  contenu: string;
  x: number;
  y: number;
  taille: number;
  page: number;
  /** En hexadécimal, pour qu'un contrôle puisse constater une teinte qui dérive. */
  couleur: string;
  /**
   * Vrai quand le texte est écrit en gras (13 septembre 2026). Sans ce témoin,
   * un contrôle qui prétendrait vérifier « les conditions en gras » mesurerait
   * zéro (`CLAUDE.md` §5) : la trace ne disait rien de la police.
   */
  gras: boolean;
};
export type TraitTrace = { y: number; de: number; a: number; epaisseur: number; page: number };
/** Une image posée : son coin bas gauche avant rotation, sa taille, son angle et sa visibilité s'ils changent. */
export type ImageTrace = { x: number; y: number; largeur: number; hauteur: number; angle?: number; opacite?: number };
/**
 * `suite` : la place d'une ligne plus haute que ce que sa page tenait, sur
 * une page d'après la sienne. Elle ne commence pas là : un saut « devant »
 * elle se pose avant son premier morceau.
 */
export type ElementTrace = { cle: string; page: number; haut: number; bas: number; suite?: true };
/** Les espaces posés devant un élément : combien, et la place blanche qu'ils prennent. */
export type EspaceTrace = { cle: string; n: number; page: number; haut: number; bas: number };
export type CadreTrace = { x: number; y: number; largeur: number; hauteur: number; page: number };
export type TraceDocument = {
  pages: number;
  textes: TexteTrace[];
  traits: TraitTrace[];
  cadres: CadreTrace[];
  /** Le fond posé, une entrée par page — une page restée blanche se verrait. */
  fonds: { page: number; couleur: string }[];
  /**
   * Le logo, quand il y en a un : sa place et sa taille en points.
   *
   * **Sans cette trace, aucun contrôle ne peut rien dire du logo.** Une image
   * ne laisse pas de texte : un devis qui l'aurait perdue, ou qui l'écraserait
   * sur les coordonnées, passerait toutes les suites au vert.
   */
  logos: ImageTrace[];
  /**
   * Le fond de page (migration 0227), une entrée par page où il est posé :
   * il doit être sur CHAQUE page, et une page qui l'aurait perdu se verrait.
   */
  imagesDeFond: (ImageTrace & { page: number })[];
  /**
   * Les deux blocs de l'en-tête tels que la règle les a mesurés, et son trait,
   * en points depuis le HAUT de la page. L'écran « Placer mon logo » les lit
   * pour déplacer les morceaux de la vraie page avec la même règle que celle-ci
   * (`regleDeLEnTete`) : il ne remesure rien.
   */
  enTete: { gauche: Bloc; droite: Bloc; trait: number; ensemble?: true } | null;
  /**
   * La signature du client posée dans le cadre : une image ne laisse pas de
   * texte, et sans sa place aucun contrôle ne saurait dire qu'elle est DANS le
   * cadre plutôt qu'à côté.
   */
  signatures: { page: number; x: number; y: number; largeur: number; hauteur: number }[];
  /**
   * Où chaque élément du corps est tombé : chaque ligne (`ligne:<id>`, ou
   * `ligne-<rang>` sans identifiant), les totaux, les notes, les modalités.
   * C'est ce que l'aperçu du devis lit pour savoir quelle ligne il a touchée :
   * la règle de mise en page reste ICI, l'écran ne la refait pas.
   */
  elements: ElementTrace[];
  /** Les espaces vraiment posés : l'aperçu y pose leur puce, pour les retirer. */
  espaces: EspaceTrace[];
  /** Le surligné d'une description : un fond ne laisse pas de texte. */
  surlignes: CadreTrace[];
  /** Le pied posé : sa page, son haut (cadre de signature compris), son bas. */
  pied: { page: number; haut: number; bas: number } | null;
  /**
   * LE DEVIS EN CASES : le cadre de chaque partie tel qu'il est tombé, un par
   * page pour les lignes. Un trait ne laisse pas de texte : sans cette trace,
   * aucun contrôle ne saurait qu'un montant est DANS sa case. Absent sur la
   * forme Cause. `exemple` : ce que sa première rangée porte dans la colonne,
   * tel qu'imprimé (« Votre tableau » le montre sous l'intitulé, sa planche).
   */
  parties?: {
    partie: Partie;
    page: number;
    x: number;
    y: number;
    largeur: number;
    hauteur: number;
    colonnes: { donnee: string | null; x: number; largeur: number; exemple: string }[];
  }[];
};

type Contexte = {
  pdfDoc: PDFDocument;
  page: PDFPage;
  numeroPage: number;
  sans: PDFFont;
  sansGras: PDFFont;
  serif: PDFFont;
  serifGras: PDFFont;
  /** Le titre qu'il donne au document, en italique — la serif quand sa typographie n'en a pas. */
  serifItalique: PDFFont;
  /** Les couleurs de CE document — son allure, ou celle d'avant. */
  teintes: Teintes;
  trace: TraceDocument;
  /** La page sans son fond peint : voir `OptionsDocument.sansPapier`. */
  sansPapier: boolean;
  /** Le fond de page, posé sous tout le reste des pages où il va ; `null` sans fond. */
  fond: (PlaceDuFond & { h: number; image: ImageDuPdf }) | null;
  /**
   * Le genre de la page en cours : `document` jusqu'à la première annexe. Il
   * vit ici, et non en paramètre de `pageSuivante`, parce qu'une annexe de
   * deux pages ouvre sa seconde par `place`, qui ignore tout de l'annexe.
   */
  genre: GenreDePage;
  /**
   * Ses coordonnées au bas de chaque page du devis en cases, comme son devis
   * de fournisseur et sa planche du 27 décembre 2026 ; `null` dans la forme
   * Cause, qui les écrit en tête.
   */
  basDePage: Cellule | null;
};

/** Une image à sa place sur la page, en points depuis le HAUT, comme l'écran la voit. */
type PlaceSurLaPage = { x: number; t: number; w: number; h: number; a: number; intensite: number };
type Style = {
  taille?: number;
  police?: PDFFont;
  couleur?: RGB;
  /** Penché comme le fait le navigateur : aucune police n'a son italique ici. */
  italique?: boolean;
  /** Le gras d'une famille de la mise en forme, que `police` seule ne dit pas. */
  gras?: boolean;
};

/** La pente de l'italique, celle que Chrome et Safari donnent à une police qui n'en a pas. */
const PENTE_ITALIQUE = degrees(14);

/** Retrouve le nom hexadécimal d'une couleur posée, pour la consigner. */
function enHexa(couleur: RGB): string {
  const octet = (v: number) => Math.round(v * 255).toString(16).padStart(2, "0");
  return `#${octet(couleur.red)}${octet(couleur.green)}${octet(couleur.blue)}`;
}

/** Pose l'encre, sans rien consigner — les fonctions publiques s'en chargent. */
function poser(ctx: Contexte, contenu: string, x: number, y: number, style: Style) {
  ctx.page.drawText(contenu, {
    x,
    y,
    size: style.taille ?? 9.5,
    font: style.police ?? ctx.sans,
    color: style.couleur ?? ctx.teintes.encre,
    ...(style.italique ? { ySkew: PENTE_ITALIQUE } : {}),
  });
}

function ecrire(ctx: Contexte, contenu: string, x: number, y: number, style: Style = {}) {
  contenu = surLePapier(contenu);
  poser(ctx, contenu, x, y, style);
  ctx.trace.textes.push({
    contenu,
    x,
    y,
    taille: style.taille ?? 9.5,
    page: ctx.numeroPage,
    couleur: enHexa(style.couleur ?? ctx.teintes.encre),
    gras: style.gras ?? (style.police === ctx.sansGras || style.police === ctx.serifGras),
  });
}

/** Texte calé sur son bord droit — colonnes de chiffres et bloc de totaux. */
function ecrireADroite(ctx: Contexte, contenu: string, droite: number, y: number, style: Style = {}) {
  contenu = surLePapier(contenu);
  const police = style.police ?? ctx.sans;
  const taille = style.taille ?? 9.5;
  ecrire(ctx, contenu, droite - police.widthOfTextAtSize(contenu, taille), y, style);
}

function trait(ctx: Contexte, y: number, epaisseur: number, couleur: RGB, de = MARGE, a = DROITE) {
  ctx.page.drawLine({ start: { x: de, y }, end: { x: a, y }, thickness: epaisseur, color: couleur });
  ctx.trace.traits.push({ y, de, a, epaisseur, page: ctx.numeroPage });
}

// ─── La description d'une ligne, avec sa mise en forme ──────────────────────
//
// Sa variante A du 8 décembre 2026 (`src/lib/mise-en-forme.ts`). Le découpage
// vit dans `description-en-lignes.ts` ; ici, l'encre.

/** Une ligne de description sans forme : un morceau, 9 points, comme avant. */
function ligneSimple(ctx: Contexte, texte: string): LignePosee {
  const style = { police: ctx.sans, taille: 9, couleur: null, gras: false, italique: false, souligne: false, barre: false, surligne: false };
  return { morceaux: [{ texte, style, largeur: 0 }], hauteur: 11, taille: 9, retrait: 0, marque: null };
}

/** Le surligneur fondu dans le papier : une Factur-X n'a pas droit à la transparence. */
function teinteDuSurligneur(papier: RGB): RGB {
  const or = couleurHexa(SURLIGNEUR.hexa);
  const a = SURLIGNEUR.opacite;
  return rgb(papier.red * (1 - a) + or.red * a, papier.green * (1 - a) + or.green * a, papier.blue * (1 - a) + or.blue * a);
}

/** Pose une ligne de description, sa ligne de base en `y`. */
function poserLaLigne(ctx: Contexte, ligne: LignePosee, gauche: number, y: number) {
  if (ligne.marque) {
    const m = ligne.marque;
    ecrire(ctx, m.texte, gauche + 1, y, { taille: m.style.taille, police: m.style.police, ...(m.style.couleur ? { couleur: couleurHexa(m.style.couleur) } : {}) });
  }
  let x = gauche + ligne.retrait;
  for (const m of ligne.morceaux) {
    const { style } = m;
    const encre = style.couleur ? couleurHexa(style.couleur) : ctx.teintes.encre;
    if (style.surligne) {
      const cadre = { x, y: y - style.taille * 0.24, largeur: m.largeur, hauteur: style.taille * 1.08, page: ctx.numeroPage };
      ctx.page.drawRectangle({ x: cadre.x, y: cadre.y, width: cadre.largeur, height: cadre.hauteur, color: teinteDuSurligneur(ctx.teintes.papier) });
      ctx.trace.surlignes.push(cadre);
    }
    // Une ligne sans forme s'écrit exactement comme avant : `{ taille: 9 }`.
    const forme: Style = { taille: style.taille };
    if (style.police !== ctx.sans) forme.police = style.police;
    if (style.couleur) forme.couleur = encre;
    if (style.italique) forme.italique = true;
    if (style.gras) forme.gras = true;
    ecrire(ctx, m.texte, x, y, forme);
    const epaisseur = Math.max(0.5, style.taille * 0.06);
    if (style.souligne) trait(ctx, y - style.taille * 0.13, epaisseur, encre, x, x + m.largeur);
    if (style.barre) trait(ctx, y + style.taille * 0.27, epaisseur, encre, x, x + m.largeur);
    x += m.largeur;
  }
}

/**
 * Les familles qu'emploient les descriptions de CE document, et elles seules :
 * un devis en Carlito embarque Carlito, pas les dix-neuf.
 *
 * **Un fichier qui manque ne bloque pas le devis** (la règle de `policesDu`) :
 * ses morceaux s'écrivent dans la police du document, et c'est journalisé.
 */
async function policesDesFormes(
  pdfDoc: PDFDocument,
  lignes: readonly LigneDocument[],
  document: { sans: PDFFont; sansGras: PDFFont }
): Promise<PolicesDeLaDescription> {
  const cles = new Set<string>();
  for (const l of lignes) {
    const forme = formeDuLibelle(l.libelle, l.miseEnForme);
    for (const b of forme?.blocs ?? []) for (const x of b.bouts) if (x.police) cles.add(x.police);
  }
  const dossier = path.join(process.cwd(), "src/server/pdf/polices");
  const familles = new Map<string, Graisses>();
  for (const cle of cles) {
    const famille = familleDe(cle)!;
    try {
      const [normal, gras] = await Promise.all(
        [400, 700].map(async (g) => pdfDoc.embedFont(await readFile(path.join(dossier, `${famille.fichier}-${g}.ttf`)), { subset: false }))
      );
      familles.set(cle, { normal, gras });
    } catch (err) {
      logger.error("Police d'une description introuvable, écrite dans celle du document", {
        police: cle,
        erreur: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return { document: { normal: document.sans, gras: document.sansGras }, familles };
}

// ─── Petites capitales espacées ─────────────────────────────────────────────
//
// Le modèle espace les lettres de tous ses intertitres (`letter-spacing:0.08em`
// à `0.1em`) et de son titre. pdf-lib ne sait pas le faire : `drawText` n'a pas
// d'option d'approche. On écrit donc lettre par lettre. Sans cela les petites
// capitales se tassent et le document perd exactement ce qui le rendait
// reconnaissable — c'est ce que le patron voyait au premier coup d'œil.

/** Approche du modèle : une fraction du corps, comme un `em` en CSS. */
const APPROCHE_ETIQUETTE = 0.09;
const APPROCHE_TITRE = 0.06;

function largeurEspacee(contenu: string, police: PDFFont, taille: number, approche: number): number {
  const lettres = [...contenu];
  return (
    police.widthOfTextAtSize(contenu, taille) + taille * approche * Math.max(lettres.length - 1, 0)
  );
}

function ecrireEspace(
  ctx: Contexte,
  contenu: string,
  x: number,
  y: number,
  approche: number,
  style: Style = {}
) {
  contenu = surLePapier(contenu);
  const police = style.police ?? ctx.sans;
  const taille = style.taille ?? 9.5;
  let curseur = x;
  for (const lettre of contenu) {
    poser(ctx, lettre, curseur, y, style);
    curseur += police.widthOfTextAtSize(lettre, taille) + taille * approche;
  }
  // Consigné d'un bloc, et non lettre par lettre : c'est la mention qu'on veut
  // pouvoir retrouver, pas les vingt caractères qui la composent.
  ctx.trace.textes.push({
    contenu,
    x,
    y,
    taille,
    page: ctx.numeroPage,
    couleur: enHexa(style.couleur ?? ctx.teintes.encre),
    gras: police === ctx.sansGras || police === ctx.serifGras,
  });
}

/** Même chose, calée sur le bord droit — en-têtes des colonnes de chiffres. */
function ecrireEspaceADroite(
  ctx: Contexte,
  contenu: string,
  droite: number,
  y: number,
  approche: number,
  style: Style = {}
) {
  contenu = surLePapier(contenu);
  const police = style.police ?? ctx.sans;
  const taille = style.taille ?? 9.5;
  // La dernière lettre ne porte pas d'approche à sa droite : la mesure la
  // retire déjà, sinon la colonne paraîtrait décalée d'un cheveu vers la gauche.
  ecrireEspace(ctx, contenu, droite - largeurEspacee(contenu, police, taille, approche), y, approche, style);
}

/**
 * Le papier crème du modèle, posé avant tout le reste.
 *
 * Le patron ne voit pas son devis sur du blanc. À l'impression, un navigateur
 * ne sort les fonds que si on le lui demande — un PDF, lui, les sort toujours :
 * cette teinte partira donc sur sa feuille. C'est le prix du « exactement le
 * même », et il est assumé ici plutôt que découvert à la première cartouche.
 */
function poserPapier(ctx: Contexte) {
  if (ctx.sansPapier) return;
  ctx.page.drawRectangle({ x: 0, y: 0, width: LARGEUR, height: HAUTEUR, color: ctx.teintes.papier });
  ctx.trace.fonds.push({ page: ctx.numeroPage, couleur: ctx.teintes.papierEcrit });
}

/** L'ordonnée où reprend le contenu d'une page ouverte en cours de route. */
const Y_PAGE_SUIVANTE = HAUTEUR - MARGE - 20;
/** Ce que prennent, en haut d'une page, l'en-tête des colonnes et le titre des suppléments. */
const HAUTEUR_EN_TETE_TABLEAU = 26;
const HAUTEUR_TITRE_BLOC = 15;

/** Ouvre une page de plus et rend l'ordonnée où reprendre le contenu. */
function pageSuivante(ctx: Contexte): number {
  ctx.page = ctx.pdfDoc.addPage([LARGEUR, HAUTEUR]);
  ctx.numeroPage += 1;
  ctx.trace.pages = ctx.numeroPage;
  poserPapier(ctx);
  poserLeFond(ctx);
  poserLeBasDePage(ctx);
  return Y_PAGE_SUIVANTE;
}

// ─── Ce que toute pièce porte, et ce qui la distingue ───────────────────────

export type LigneDocument = {
  /**
   * L'identifiant de la ligne, quand elle en a un : c'est lui qu'un saut de
   * page désigne (`ligne:<id>`), pour qu'il suive sa ligne quand d'autres
   * s'ajoutent au-dessus.
   */
  id?: string | null;
  libelle: string;
  quantite: string;
  prixUnitaire: string;
  montant: string;
  /** L'unité de la quantité — « ml », « m² », « souche » (migration 0070). */
  unite?: string | null;
  /**
   * Le travail est identifié, son prix ne l'est pas (migration 0070).
   *
   * **Un devis portant une telle ligne ne peut pas être envoyé** — le contrôle
   * vit dans `envoyerDevis`. Elle n'apparaît donc que sur l'aperçu, celui qu'il
   * relit avant de décider, et il faut qu'elle y dise « à chiffrer » plutôt que
   * « 0,00 € » : un zéro se lit « gratuit ».
   */
  aChiffrer?: boolean | null;
  /**
   * Le taux de sa catégorie de TVA (migration 0073).
   *
   * Absent ou nul : la ligne suit `tauxTva` du document — c'est le cas de tous
   * les documents émis avant, qui sortent identiques à eux-mêmes.
   */
  tauxTva?: string | null;
  /**
   * Un TRAVAIL SUPPLÉMENTAIRE, ajouté après le devis (migration 0082).
   *
   * **Ce champ manquait, et c'est ce qui rendait le bloc invisible.** Le titre
   * « TRAVAUX SUPPLÉMENTAIRES » est écrit plus bas depuis le 9 septembre 2026,
   * et `lignesParBloc` sait déjà séparer — mais les lignes qui lui arrivaient
   * ne portaient pas la colonne : `Boolean(undefined)` vaut `false`, donc tout
   * retombait dans le premier bloc, **sans une erreur nulle part**. Le patron
   * l'a vu le lendemain sur sa propre facture : *« j'ai rajouté un TS mais ça
   * n'apparaît nulle part, le client pense que j'ai rajouté une ligne »*.
   *
   * Absent ou nul : la ligne vient du devis — c'est le cas de tous les
   * documents d'avant, et d'un devis, qui n'a qu'un bloc par construction.
   */
  supplement?: boolean | null;
  /**
   * La mise en forme de la description (migration 0204), telle que la base la
   * garde. Elle ne s'applique que si son texte redonne `libelle`
   * (`formeDuLibelle`) : sinon la description s'écrit en texte simple.
   */
  miseEnForme?: unknown;
  /** La référence de l'article (migrations 0277 et 0278) : seule la pièce en cases l'imprime, dans sa colonne. */
  reference?: string | null;
};

export type DonneesDocument = {
  entrepriseNom: string;
  entrepriseAdresse?: string | null;
  entrepriseSiret?: string | null;
  /**
   * La mention du répertoire des métiers, telle qu'il l'a écrite (migration
   * 0128) : « RM 33 ». Vide : rien ne s'imprime.
   */
  entrepriseNumeroRm?: string | null;
  /**
   * Le numéro de TVA intracommunautaire, figé sur la facture (migration 0117).
   * Obligatoire sur la facture d'un assujetti (CGI, ann. II, art. 242 nonies A,
   * I-4°) ; absent du devis, que la loi n'y oblige pas. Vide : rien ne
   * s'imprime.
   */
  entrepriseNumeroTva?: string | null;
  entrepriseTelephone?: string | null;
  entrepriseEmail?: string | null;
  entrepriseIban?: string | null;
  /**
   * DEUX MENTIONS QUE SEULE LA FACTURE PORTE — sa demande du 8 septembre 2026.
   *
   * `consignePaiement` : *« une phrase bien écrite pour dire que pour nous
   * régler il faut impérativement mettre le numéro de facture dans le
   * libellé »*. `ordreDuCheque` : à qui le chèque est libellé.
   *
   * **Absentes sur un DEVIS, et le document ne change donc pas d'un octet.** Un
   * devis ne se règle pas : lui imprimer « indiquez le numéro dans le libellé »
   * ferait payer un document qui n'est pas dû. Les deux phrases elles-mêmes
   * viennent de `src/lib/modalites-paiement.ts` — la page du client les compose
   * à partir des mêmes fonctions, sinon les deux pièces du même envoi finiraient
   * par ne plus dire la même chose (`CLAUDE.md` §3).
   */
  consignePaiement?: string | null;
  ordreDuCheque?: string | null;
  /**
   * Les trois mentions légales, et leur emplacement (migration 0072). Absentes
   * sur un document d'avant la migration : rien de plus ne s'imprime.
   */
  entrepriseFormeJuridique?: string | null;
  entrepriseCapitalSocial?: string | null;
  entrepriseVilleRcs?: string | null;
  /**
   * LA DÉCENNALE ET LE MÉDIATEUR (migration 0094), figés sur le document.
   *
   * Écrits sous la mention légale, au pied — sur le devis comme sur la facture,
   * par une SEULE fonction : deux façons de composer le même engagement
   * finiraient par ne plus dire la même chose au client (`CLAUDE.md` §3).
   * Absents ou vides : rien ne s'imprime, jamais une phrase à trou.
   */
  entrepriseAssureurDecennale?: string | null;
  /** Ses coordonnées (loi 96-603, art. 22-2), migration 0121. */
  entrepriseAdresseAssureurDecennale?: string | null;
  entrepriseContratDecennale?: string | null;
  entrepriseCouvertureDecennale?: string | null;
  entrepriseMediateurNom?: string | null;
  entrepriseMediateurCoordonnees?: string | null;
  entrepriseMentionsLegalesPosition?: PositionMentionsLegales | null;
  clientNom?: string | null;
  /** Recopiée sur le document au moment où il est établi (migration 0038). */
  clientCivilite?: CiviliteClient | null;
  clientAdresse?: string | null;
  clientTelephone?: string | null;
  /** Le numéro de TVA du donneur d'ordre, en sous-traitance (migration 0118). */
  clientNumeroTva?: string | null;
  /** Le SIRET d'une entreprise cliente (migration 0119). */
  clientSiret?: string | null;
  /** Pour Chorus Pro, sous le SIRET d'un client public (migration 0137). */
  clientNumeroEngagement?: string | null;
  clientCodeService?: string | null;
  adresseChantier?: string | null;
  /**
   * **Aucun chantier** : la facture d'abonnement de Cause (sa réponse du
   * 28 décembre 2026). Sans lui, la colonne recopiait l'adresse du client sous
   * « Lieu des travaux », la règle d'un artisan qui travaille chez son client.
   */
  sansLieuDesTravaux?: boolean;
  conditionsPaiement?: string | null;
  devise: string;
  tauxTva: string;
  /** **Déjà net de la réduction** — voir `src/lib/reduction-devis.ts`. */
  totalHt: string;
  totalTva: string;
  totalTtc: string;
  /**
   * Le prix accordé au client, s'il y en a un.
   *
   * *Arrangement B, choisi par le patron le 16 août 2026 :* « sous le total et
   * prix accordé au client ». Le prix plein s'écrit d'abord, la remise dessous,
   * puis le net — d'où le besoin des DEUX : le pourcentage pour la phrase, le
   * montant pour la colonne de droite.
   *
   * Absents : le bloc de totaux est exactement celui d'avant le 16 août. Les
   * milliers de devis déjà émis ne changent pas d'un pixel.
   */
  reductionPourcent?: string | null;
  reductionMontant?: string | null;
  lignes: LigneDocument[];
};

/**
 * SON LOGO, embarqué — ou rien, et le document sort quand même.
 *
 * **Une image refusée ne doit pas empêcher un devis de partir.** Un fichier
 * renommé en `.png` mais qui n'en est pas un, un JPEG progressif que `pdf-lib`
 * ne sait pas lire : dans tous ces cas le document se compose sans logo, et
 * l'incident se journalise. L'inverse — lever — priverait son client du devis
 * pour une question d'apparence.
 *
 * Le refus utile, celui qu'il peut corriger, se fait bien plus haut : au moment
 * où il choisit l'image (`refusDuLogo`).
 */
async function imageDuLogo(
  pdfDoc: PDFDocument,
  logo: LogoDocument | null | undefined
): Promise<ImageDuPdf | null> {
  if (!logo) return null;
  try {
    return await embarquerImage(pdfDoc, logo.octets, logo.mime);
  } catch (err) {
    logger.error("Logo illisible, document composé sans lui", {
      mime: logo.mime,
      erreur: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

/**
 * La taille d'un logo en pixels, LUE PAR LE MÊME LECTEUR QUE LE PDF, ou `null`
 * s'il ne la lit pas. Un logo ajouté se pose à côté du dernier, un logo changé
 * garde sa hauteur (`places-du-papier.ts`) : les deux calculs se font sur la
 * taille que le devis donnera à l'image. C'est la taille VUE : une photo de
 * téléphone couchée par son étiquette se mesure debout, comme l'écran et le
 * papier la montrent (`image-du-pdf.ts`).
 */
export async function tailleDuLogo(logo: LogoDocument): Promise<TailleImage | null> {
  // Le refus se rend en valeur : c'est l'appelant qui sait le dire (« cette
  // image ne s'ouvre pas »), pas un journal qui parlerait d'un document.
  const image = await embarquerImage(await PDFDocument.create(), logo.octets, logo.mime).catch(() => null);
  return image && image.largeur > 0 && image.hauteur > 0 ? { largeur: image.largeur, hauteur: image.hauteur } : null;
}

/**
 * Pose un logo à sa place : (x, t) son coin haut gauche compté depuis le HAUT
 * de la page, comme l'écran le voit, tourné de `a` degrés autour de son
 * centre et pâli à `intensite`.
 *
 * **Droit et plein, il se pose exactement comme avant ce lot** : ni rotation
 * ni opacité dans le flux, pour que le devis de celui qui n'a rien placé ne
 * change pas d'un octet.
 *
 * `pdf-lib` tourne une image autour de son coin bas gauche, dans le sens
 * inverse des aiguilles ; l'écran la tourne autour de son centre, dans le
 * sens des aiguilles (le haut de la page y est en haut). Le coin se recalcule
 * donc pour que le centre reste où il l'a mis.
 */
function poserLogo(ctx: Contexte, image: ImageDuPdf, p: PlaceSurLaPage) {
  ctx.trace.logos.push(poserImage(ctx, image, p));
}

/**
 * LE FOND DE PAGE (sa planche du 8 décembre 2026, lot 2) : la même image, à la
 * même place, sur chaque page où il va (sa planche du 16 décembre : le
 * document, ses conditions générales, son formulaire de rétractation), juste
 * après le papier et sous tout le reste. Il ne pousse jamais l'en-tête : il
 * est derrière.
 */
function poserLeFond(ctx: Contexte) {
  if (!ctx.fond || !fondSurLaPage(ctx.fond, ctx.genre)) return;
  ctx.trace.imagesDeFond.push({ ...poserImage(ctx, ctx.fond.image, ctx.fond), page: ctx.numeroPage });
}

/** La page porte ses coordonnées : celles du devis en cases, pas ses annexes. */
const porteSesCoordonnees = (ctx: Contexte) => ctx.basDePage !== null && ctx.genre === "document";

/**
 * Ses coordonnées au bas de la page, centrées, sur la ligne du numéro de page,
 * qui passe à droite (`numeroterLesPages`) : sous `HAUT_DU_PIED_DE_PAGE`, où
 * aucun texte qu'il pose ne descend. Les annexes ne les portent pas : ce sont
 * ses conditions, au dos du devis.
 */
function poserLeBasDePage(ctx: Contexte) {
  const c = ctx.basDePage;
  if (!c || !porteSesCoordonnees(ctx)) return;
  c.lignes.forEach((l, i) =>
    ecrire(ctx, l, (LARGEUR - c.police.widthOfTextAtSize(surLePapier(l), c.taille)) / 2, MARGE + (c.lignes.length - 1 - i) * interligneEnCase(c), {
      taille: c.taille,
      police: c.police,
      couleur: ctx.teintes.coordonnees,
    })
  );
}

/** Le haut de ses coordonnées au bas de la page : le contenu s'arrête au-dessus. */
const hautDuBasDePage = (c: Cellule) => MARGE + (c.lignes.length - 1) * interligneEnCase(c) + c.taille;

/** Pose une image à sa place, tournée autour de son centre et pâlie ; rend ce qu'elle a posé. */
function poserImage(ctx: Contexte, image: ImageDuPdf, p: PlaceSurLaPage): ImageTrace {
  const y = HAUTEUR - p.t - p.h;
  let coin = { x: p.x, y };
  if (p.a) {
    const theta = (-p.a * Math.PI) / 180;
    const cx = p.x + p.w / 2;
    const cy = y + p.h / 2;
    coin = {
      x: cx - ((p.w / 2) * Math.cos(theta) - (p.h / 2) * Math.sin(theta)),
      y: cy - ((p.w / 2) * Math.sin(theta) + (p.h / 2) * Math.cos(theta)),
    };
  }
  dessinerImage(ctx.page, image, {
    ...coin,
    largeur: p.w,
    hauteur: p.h,
    angle: -p.a,
    ...(p.intensite < 1 ? { opacite: p.intensite } : {}),
  });
  return {
    x: p.x,
    y,
    largeur: p.w,
    hauteur: p.h,
    ...(p.a ? { angle: p.a } : {}),
    ...(p.intensite < 1 ? { opacite: p.intensite } : {}),
  };
}

// ─── Le texte encadré (sa planche du 8 décembre 2026, lot 3) ────────────────
//
// La composition vit dans `src/lib/texte-de-la-page.ts`, la même que l'écran
// « Placer mon logo » : chaque lettre y reçoit sa place et son angle, droit ou
// arqué. Ici, l'encre. La seule chose qui diffère de l'écran est la mesure
// d'une lettre, lue par `fontkit` dans le même fichier de police.

type TexteAPoser = { place: PlaceDuTexte & { w: number; h: number }; compose: TexteCompose; police: PDFFont };

/** Le dossier des polices embarquées : celles de l'allure et de la mise en forme. */
const DOSSIER_DES_POLICES = path.join(process.cwd(), "src/server/pdf/polices");

/**
 * Ce que le papier écrit d'un texte posé : ligne par ligne, puisque le retour
 * à la ligne n'est pas une lettre que la police écrit, et `surLePapier` le
 * retirerait.
 */
const valeurSurLePapier = (valeur: string) => valeur.split("\n").map(surLePapier).join("\n");

/**
 * Un texte prêt à poser, ou `null` : éteint, vide, ou vidé par ce que la police
 * ne sait pas écrire. La police ne s'embarque qu'une fois ces portes passées.
 */
async function texteAPoser(
  ctx: Contexte,
  place: PlaceDuTexte,
  description: PolicesDeLaDescription
): Promise<TexteAPoser | null> {
  if (!place.visible || !place.valeur.trim()) return null;
  const valeur = valeurSurLePapier(place.valeur);
  if (!valeur.trim()) return null;
  const police = await policeDuTexte(ctx.pdfDoc, ctx, place, description.familles);
  const compose = composerLeTexte(valeur, place, (c) => police.widthOfTextAtSize(c, 1));
  const posee = texteDuDocument({ ...place, valeur }, compose.mesure);
  return posee ? { place: posee, compose, police } : null;
}

/**
 * La police du texte, dans sa graisse : celle du document quand il n'en a pas
 * choisi, sinon le fichier de la famille, déjà embarqué si une description
 * l'emploie. **Un fichier qui manque ne bloque pas le devis** (la règle de
 * `policesDesFormes`) : le texte s'écrit dans la police du document, et le
 * journal le dit.
 */
async function policeDuTexte(
  pdfDoc: PDFDocument,
  duDocument: { sans: PDFFont; sansGras: PDFFont },
  style: Pick<StyleDuTexte, "famille" | "gras">,
  familles: PolicesDeLaDescription["familles"]
): Promise<PDFFont> {
  const parDefaut = style.gras ? duDocument.sansGras : duDocument.sans;
  const famille = familleDe(style.famille);
  if (!famille) return parDefaut;
  const deja = familles.get(famille.cle);
  if (deja) return style.gras ? deja.gras : deja.normal;
  try {
    const octets = await readFile(path.join(DOSSIER_DES_POLICES, `${famille.fichier}-${style.gras ? 700 : 400}.ttf`));
    // `subset: false` : le découpeur du fontkit perd des caractères en silence (`policesDu`).
    return await pdfDoc.embedFont(octets, { subset: false });
  } catch (err) {
    logger.error("Police d'un texte posé introuvable, écrit dans celle du document", {
      police: famille.cle,
      erreur: err instanceof Error ? err.message : String(err),
    });
    return parDefaut;
  }
}

/**
 * LA MESURE D'UN TEXTE, AVANT TOUT DOCUMENT : la lecture d'une photo de devis
 * pose ses phrases à la taille que le papier leur donnera
 * (`texteDeLaPhoto`). Mêmes polices que le document de cette allure, même
 * composition : la boîte mesurée ici est celle que le devis posera.
 */
export async function mesureDuTexte(style: StyleDuTexte, allure: Allure | null): Promise<Mesure> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const police = await policeDuTexte(pdfDoc, await policesDu(pdfDoc, allure), style, new Map());
  return composerLeTexte(valeurSurLePapier(style.valeur), style, (c) => police.widthOfTextAtSize(c, 1)).mesure;
}

/**
 * Pose le texte sur la page courante (la première pour ceux du haut, celle du
 * total pour ceux du bas) : le surligné d'abord (sous les lettres), puis
 * chaque lettre, puis le souligné.
 *
 * **Chaque lettre se pose dans son propre repère** (`concatTransformationMatrix`),
 * tourné de son angle sur l'arc plus celui de la boîte. Le `rotate` de
 * `pdf-lib`, combiné au `ySkew` de l'italique, additionne les deux dans une
 * seule matrice approchée qui écrase la lettre dès qu'elle tourne ; ici, la
 * pente s'applique dans le repère déjà tourné, comme à l'écran.
 */
function poserLeTexte(ctx: Contexte, t: TexteAPoser) {
  const r = t.place;
  const u = t.compose.mesure;
  const encre = couleurHexa(r.couleur);
  const surLaFeuille = (points: Point[]) => points.map((p) => surLaPage(r, u, p));
  for (const ligne of t.compose.lignes) {
    if (!ligne.fond) continue;
    ctx.page.drawSvgPath(enChemin(surLaFeuille(ligne.fond), true), {
      x: 0,
      y: HAUTEUR,
      color: couleurHexa(SURLIGNEUR.hexa),
      opacity: SURLIGNEUR.opacite,
    });
  }
  for (const ligne of t.compose.lignes) {
    for (const lettre of ligne.lettres) {
      if (!lettre.c.trim()) continue;
      const o = surLaPage(r, u, lettre);
      // L'écran tourne dans le sens des aiguilles, le PDF dans l'autre.
      const theta = -((lettre.angle * 180) / Math.PI + r.a) * (Math.PI / 180);
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      ctx.page.pushOperators(pushGraphicsState(), concatTransformationMatrix(cos, sin, -sin, cos, o.x, HAUTEUR - o.y));
      ctx.page.drawText(lettre.c, {
        x: 0,
        y: 0,
        size: r.taille,
        font: t.police,
        color: encre,
        ...(r.italique ? { ySkew: PENTE_ITALIQUE } : {}),
      });
      ctx.page.pushOperators(popGraphicsState());
    }
    if (ligne.sous) {
      ctx.page.drawSvgPath(enChemin(surLaFeuille(ligne.sous), false), {
        x: 0,
        y: HAUTEUR,
        borderColor: encre,
        borderWidth: Math.max(0.5, EPAISSEUR_SOULIGNE * r.taille),
      });
    }
    // Une entrée par ligne écrite, à sa première lettre : c'est la ligne
    // qu'une suite veut retrouver, pas ses lettres une à une.
    const premiere = ligne.lettres.find((l) => l.c.trim());
    if (!premiere) continue;
    const o = surLaPage(r, u, premiere);
    ctx.trace.textes.push({
      contenu: ligne.lettres.map((l) => l.c).join(""),
      x: o.x,
      y: HAUTEUR - o.y,
      taille: r.taille,
      page: ctx.numeroPage,
      couleur: enHexa(encre),
      gras: r.gras,
    });
  }
}

/**
 * LES QUATRE POLICES DU DOCUMENT — celles d'avant, ou la sienne.
 *
 * **Un PDF n'a que deux polices nativement** : Times et Helvetica, celles du
 * format. C'est tout ce que ses devis portaient jusqu'au 23 août 2026, et c'est
 * ce que rend cette fabrique tant qu'il n'a rien choisi.
 *
 * **Une typographie choisie remplace les QUATRE**, linéale comme serif. Le
 * document distingue les deux par l'usage — la serif pour les titres de partie,
 * la linéale pour les intitulés de colonnes —, mais mêler la sienne à Times
 * ferait un document à deux mains, ce qui est pire que pas de choix du tout.
 *
 * **LES FICHIERS SONT DÉJÀ RÉDUITS, ET LE PDF LES EMBARQUE ENTIERS.** C'est
 * l'inverse de ce qu'on écrit d'ordinaire, et ça a été payé : le fontkit que
 * `pdf-lib` emploie découpe la police quand on lui passe `subset: true`, et
 * **son découpeur ment**. Sur EB Garamond, un devis complet ne sortait plus que
 * « e e e Roc e e » — pas d'erreur, pas de journal : les caractères ne
 * s'imprimaient simplement pas. Un devis muet part quand même chez le client.
 * Celui de la reprise (`@cantoo/fontkit`, `ARCHITECTURE.md` §725) ment encore :
 * sur Arvo, la phrase s'arrête au milieu.
 *
 * Les fichiers de `polices/` ont donc été réduits une fois pour toutes au
 * latin dont ses documents ont besoin (`polices/LISEZ-MOI.md` donne la
 * commande). Ils pèsent 16 à 30 ko chacun, deux par document — et rien ne les
 * retouche à l'exécution. `scripts/test-polices-documents.ts` monte la garde.
 */
async function policesDu(
  pdfDoc: PDFDocument,
  allure: Allure | null | undefined,
  archivable = false
): Promise<{ sans: PDFFont; sansGras: PDFFont; serif: PDFFont; serifGras: PDFFont; serifItalique: PDFFont }> {
  // Même prudence que pour les teintes : une clef écrite par une version d'avant
  // ne doit pas empêcher le document de sortir.
  const choisie = allure ? typographieDe(normaliserAllure(allure).typographie) : null;
  // **Une pièce archivable n'a pas le droit aux polices du format** : Times et
  // Helvetica ne sont pas embarquées, et la norme PDF/A exige que tout ce qui
  // s'écrit le soit (`ARCHITECTURE.md` §555). Leurs jumelles Liberation ont les
  // mêmes chasses, lettre pour lettre : la page se compose au point près.
  if (!choisie?.fichiers && archivable) return policesArchivables(pdfDoc);
  if (!choisie?.fichiers) {
    return {
      sans: await pdfDoc.embedFont(StandardFonts.Helvetica),
      sansGras: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
      serif: await pdfDoc.embedFont(StandardFonts.TimesRoman),
      serifGras: await pdfDoc.embedFont(StandardFonts.TimesRomanBold),
      serifItalique: await pdfDoc.embedFont(StandardFonts.TimesRomanItalic),
    };
  }

  const dossier = path.join(process.cwd(), "src/server/pdf/polices");
  try {
    const [normal, gras] = await Promise.all([
      readFile(path.join(dossier, choisie.fichiers.normal)),
      readFile(path.join(dossier, choisie.fichiers.gras)),
    ]);
    const [police, policeGrasse] = await Promise.all([
      // `subset: false` : voir plus haut — le découpeur du fontkit perd des
      // caractères en silence, et Archivo Narrow le fait carrément tomber.
      pdfDoc.embedFont(normal, { subset: false }),
      pdfDoc.embedFont(gras, { subset: false }),
    ]);
    return { sans: police, sansGras: policeGrasse, serif: police, serifGras: policeGrasse, serifItalique: police };
  } catch (err) {
    // **Un fichier manquant ne doit pas empêcher son devis de sortir.** Il
    // partirait sans document chez son client, pour un choix d'apparence. On
    // retombe sur les polices du format, et l'on journalise — sans quoi
    // personne ne saurait jamais pourquoi son devis a repris son ancienne
    // allure (`AGENTS.md` : un défaut muet se rend d'abord bavard).
    logger.error("Typographie du document introuvable, retour aux polices du format", {
      typographie: choisie.clef,
      erreur: err instanceof Error ? err.message : String(err),
    });
    if (archivable) return policesArchivables(pdfDoc);
    return {
      sans: await pdfDoc.embedFont(StandardFonts.Helvetica),
      sansGras: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
      serif: await pdfDoc.embedFont(StandardFonts.TimesRoman),
      serifGras: await pdfDoc.embedFont(StandardFonts.TimesRomanBold),
      serifItalique: await pdfDoc.embedFont(StandardFonts.TimesRomanItalic),
    };
  }
}

/**
 * Les jumelles embarquées de Times et Helvetica, pour une pièce archivable.
 *
 * **Pas de repli ici** : sans elles, la pièce ne serait pas une Factur-X, et
 * l'appelant le sait (`fabriquerFactureX` garde alors le PDF ordinaire).
 */
async function policesArchivables(
  pdfDoc: PDFDocument
): Promise<{ sans: PDFFont; sansGras: PDFFont; serif: PDFFont; serifGras: PDFFont; serifItalique: PDFFont }> {
  const dossier = path.join(process.cwd(), "src/server/pdf/polices");
  const lire = (fichier: string) => readFile(path.join(dossier, fichier));
  const [sans, sansGras, serif, serifGras, serifItalique] = await Promise.all(
    [
      POLICES_ARCHIVABLES.sans,
      POLICES_ARCHIVABLES.sansGras,
      POLICES_ARCHIVABLES.serif,
      POLICES_ARCHIVABLES.serifGras,
      POLICES_ARCHIVABLES.serifItalique,
    ].map(async (f) => pdfDoc.embedFont(await lire(f), { subset: false }))
  );
  return { sans, sansGras, serif, serifGras, serifItalique };
}

/**
 * Le logo tel qu'un document l'embarque : ses octets, et son format.
 *
 * **PNG ou JPEG, et rien d'autre** — ce sont les deux seuls que `pdf-lib` sait
 * embarquer. Le refus se fait bien plus haut, au moment où il choisit l'image
 * (`refusDuLogo`), pour qu'il puisse encore en prendre une autre.
 */
export type LogoDocument = { octets: Uint8Array; mime: string };

/**
 * Une annexe du devis, après le bon pour accord. Son `genre` dit lequel des
 * interrupteurs du fond la commande (sa planche du 16 décembre 2026) : une
 * annexe sans genre ne se compilerait pas, et c'est voulu, une annexe neuve
 * doit dire si le fond y va.
 */
export type AnnexeDocument = {
  genre: Exclude<GenreDePage, "document">;
  titre: string;
  paragraphes: string[];
};

/**
 * L'attestation d'assurance décennale, déjà lue : un PDF dont on recopie les
 * pages, ou une photo JPEG ou PNG posée sur une page (`src/lib/attestation-decennale.ts`).
 */
export type AttestationDocument = { octets: Uint8Array; mime: string };

/**
 * Ce que la case « Services à la personne » met sur la pièce : le logo, s'il
 * est déposé, et la mention, toujours (`mentionSurLePapier`).
 */
export type ServicesALaPersonneDocument = { logo: LogoDocument | null; mention: string };

/**
 * LE DEVIS ET LA FACTURE EN CASES (sa planche validée du 27 décembre 2026,
 * `appli/soignee/reprendre-son-devis.html`, et sa A et B du 28 pour la
 * facture) : la page que la règle imprime (`tableauImprime`, sa situation
 * comprise), et ce que montrent les cases que la règle des lignes ne connaît
 * pas. Ce module ne décide de rien : il dessine.
 */
export type PageEnCases = {
  tableau: TableauImprime;
  /** La valeur des cases du haut, par donnée (`numero`, `date`…) ; sans valeur, la case reste vide. */
  cases: Readonly<Partial<Record<string, string>>>;
  /**
   * Les totaux que les lignes ne donnent pas, en montant, par donnée : la main
   * d'œuvre nommée (`mo`), l'acompte demandé ou les acomptes reçus
   * (`acompte`), le net à payer de la facture (`net`). Sans valeur, la case
   * reste vide.
   */
  totaux: Readonly<Partial<Record<string, string>>>;
};

// ─── Le devis en cases : une case, ses intitulés, ses valeurs ───────────────

/** Le blanc entre le trait d'une case et ce qu'elle porte (la planche : 4 points). */
const DANS_LA_CASE = 4;
/** Plus petit, un chiffre ou un intitulé ne se lit plus : il passe à la ligne. */
const TAILLE_MIN_EN_CASE = 6;
/** La rangée des intitulés : 16 points aux cases, à la TVA et aux totaux, 22 aux lignes (la planche). */
const HAUTEUR_DES_INTITULES = 16;
const HAUTEUR_DES_INTITULES_DES_LIGNES = 22;
const EPAISSEUR_DES_CASES = 0.8;
/** Le client, à droite de « DEVIS » : la largeur du cadre de signature et de son blanc (la planche). */
const LARGEUR_DU_CLIENT_EN_CASES = 200;

type Cellule = { lignes: string[]; taille: number; police: PDFFont };

/**
 * Un texte dans sa case, sans jamais rien couper : ce qui `rapetisse` (un
 * chiffre, un intitulé) perd d'abord de sa taille jusqu'à `tient` (une seule
 * ligne, sauf mention contraire) ou jusqu'à `tailleMin`, puis passe à la
 * ligne ; un mot passe à la ligne. Un montant tronqué se lirait faux.
 */
function dansLaCase(
  contenu: string,
  police: PDFFont,
  taille: number,
  largeur: number,
  rapetisse: boolean,
  tient: (c: Cellule) => boolean = (c) => c.lignes.length <= 1,
  tailleMin = TAILLE_MIN_EN_CASE
): Cellule {
  if (!contenu) return { lignes: [], taille, police };
  const enCellule = (t: number): Cellule => ({
    lignes: police.widthOfTextAtSize(surLePapier(contenu), t) <= largeur ? [contenu] : enLignes(contenu, police, t, largeur),
    taille: t,
    police,
  });
  let c = enCellule(taille);
  while (rapetisse && c.taille > tailleMin && !tient(c)) c = enCellule(Math.max(tailleMin, c.taille - 0.5));
  return c;
}

const interligneEnCase = (c: Cellule) => c.taille * 1.25;
const hauteurDeLaCellule = (c: Cellule) => c.lignes.length * interligneEnCase(c);

/** Écrit une cellule dans sa colonne, sa première ligne de base en `yBase`. */
function ecrireLaCellule(ctx: Contexte, c: Cellule, x: number, largeur: number, yBase: number, alignement: Alignement) {
  c.lignes.forEach((l, i) => {
    const w = c.police.widthOfTextAtSize(surLePapier(l), c.taille);
    const gauche =
      alignement === "gauche" ? x + DANS_LA_CASE : alignement === "droite" ? x + largeur - DANS_LA_CASE - w : x + (largeur - w) / 2;
    ecrire(ctx, l, gauche, yBase - i * interligneEnCase(c), { taille: c.taille, police: c.police });
  });
}

/** Une cellule au milieu de sa rangée, de haut en bas : sa première ligne de base. */
const baseAuMilieu = (c: Cellule, haut: number, hauteur: number) => haut - (hauteur - hauteurDeLaCellule(c)) / 2 - c.taille * 0.95;

/** Les intitulés d'une partie, en gras, rapetissés pour tenir (la planche les coupait : ici, rien ne se coupe). */
function intitulesEnCases(ctx: Contexte, p: PartieImprimee, hauteurMin: number): { cellules: Cellule[]; hauteur: number } {
  const cellules = p.colonnes.map((c) => dansLaCase(c.titre, ctx.sansGras, 7.4, c.largeur - 2 * DANS_LA_CASE, true));
  return { cellules, hauteur: Math.max(hauteurMin, ...cellules.map((c) => hauteurDeLaCellule(c) + 6)) };
}

/** Un trait de case sur la page qui le porte : un cadre peut se fermer sur la page qu'on vient de quitter. */
function filet(ctx: Contexte, page: PDFPage, x0: number, y0: number, x1: number, y1: number) {
  page.drawLine({ start: { x: x0, y: y0 }, end: { x: x1, y: y1 }, thickness: EPAISSEUR_DES_CASES, color: ctx.teintes.encre });
}

/** Ce qu'une cellule porte, ses lignes remises bout à bout. */
const texteDeLaCellule = (c: Cellule | null) => (c ? c.lignes.join(" ") : "");

/** Le cadre d'une partie, ses traits verticaux à chaque bord de colonne, et sa trace avec sa première rangée. */
function cadreEnCases(
  ctx: Contexte,
  page: PDFPage,
  numero: number,
  nom: Partie,
  p: PartieImprimee,
  haut: number,
  bas: number,
  exemples: readonly string[]
) {
  const bords = bordsDesColonnes(p);
  filet(ctx, page, p.x, haut, p.x + p.largeur, haut);
  filet(ctx, page, p.x, bas, p.x + p.largeur, bas);
  for (const x of bords) filet(ctx, page, x, haut, x, bas);
  (ctx.trace.parties ??= []).push({
    partie: nom,
    page: numero,
    x: p.x,
    y: bas,
    largeur: p.largeur,
    hauteur: haut - bas,
    colonnes: p.colonnes.map((c, i) => ({ donnee: c.donnee, x: bords[i], largeur: c.largeur, exemple: exemples[i] })),
  });
}

/**
 * Une partie en cases entière (les cases du haut, la case TVA, les totaux) :
 * ses intitulés, puis chaque rangée aussi haute que sa plus haute cellule, et
 * jamais moins que la hauteur qu’il a réglée. `hauteur` est la sienne, sans
 * rien poser ; `poser` la dessine depuis `haut` et rend son bas.
 */
function grilleEnCases(ctx: Contexte, nom: Partie, p: PartieImprimee, rangees: Cellule[][]) {
  const tete = intitulesEnCases(ctx, p, HAUTEUR_DES_INTITULES);
  const hauteurs = rangees.map((r) => Math.max(p.hauteur, ...r.map((c) => hauteurDeLaCellule(c) + 6)));
  const hauteur = tete.hauteur + hauteurs.reduce((a, h) => a + h, 0);
  const poser = (haut: number): number => {
    const bords = bordsDesColonnes(p);
    tete.cellules.forEach((c, i) => ecrireLaCellule(ctx, c, bords[i], p.colonnes[i].largeur, baseAuMilieu(c, haut, tete.hauteur), "centre"));
    let yRangee = haut - tete.hauteur;
    rangees.forEach((r, k) => {
      filet(ctx, ctx.page, p.x, yRangee, p.x + p.largeur, yRangee);
      r.forEach((c, i) =>
        ecrireLaCellule(ctx, c, bords[i], p.colonnes[i].largeur, baseAuMilieu(c, yRangee, hauteurs[k]), alignementDeLaDonnee(nom, p.colonnes[i].donnee))
      );
      yRangee -= hauteurs[k];
    });
    cadreEnCases(ctx, ctx.page, ctx.numeroPage, nom, p, haut, yRangee, rangees[0].map(texteDeLaCellule));
    return yRangee;
  };
  return { hauteur, poser };
}

/**
 * Ce que le client lit de lui-même, dans l'ordre : son nom, puis son adresse,
 * son téléphone et ce qu'un professionnel ou un acheteur public y ajoute. Les
 * deux formes du devis l'écrivent : une seule liste.
 */
function lignesDuClient(data: DonneesDocument, adresseClient: string | null): { nom: string | null; suite: string[] } {
  return {
    // **Le papier nomme le client comme l'écran et le message.** Une seule
    // règle (`src/lib/civilite.ts`) : recopiée ici, elle aurait fini par dire
    // « Mme Roux » à l'écran et « Mr. Roux » sur le PDF qu'elle garde.
    nom: avecCivilite(data.clientNom, data.clientCivilite) || null,
    suite: [
      adresseClient,
      data.clientTelephone,
      data.clientSiret ? `SIRET ${data.clientSiret}` : null,
      // Là où le SIRET s'imprime déjà (22 octobre 2026) : Chorus Pro les lit
      // ensemble, et une ligne vide ne s'imprime pas (`lignesChorus`).
      ...lignesChorus({ numeroEngagement: data.clientNumeroEngagement ?? null, codeService: data.clientCodeService ?? null }),
      data.clientNumeroTva ? `TVA intracommunautaire ${data.clientNumeroTva}` : null,
    ].filter((l): l is string => !!l),
  };
}

export type OptionsDocument = {
  /** « DEVIS », « FACTURE », le même pour un brouillon (`ARCHITECTURE.md` §695). */
  titre: string;
  /**
   * L'allure réglée par le patron — typographie, fond, accent.
   *
   * **Absente : le document d'avant, au pixel près.** C'est ce que reçoit la
   * feuille de chantier et le compte rendu d'entretien, que sa décision du
   * 23 août 2026 laisse délibérément hors du réglage.
   */
  allure?: Allure | null;
  /**
   * Son logo, déjà lu — les octets et leur format.
   *
   * **Ce module ne va PAS le chercher lui-même.** Un composeur de document qui
   * saurait lire dans le stockage deviendrait impossible à éprouver sans
   * compartiment ; c'est le dépôt qui lit, et qui décide quoi faire d'un logo
   * introuvable.
   */
  logo?: LogoDocument | null;
  /**
   * L'attestation décennale, jointe en dernières pages — son choix A du
   * 5 octobre 2026 : à tous les devis et factures dès qu'elle est déposée
   * (C. ass. L243-2). Lue par le dépôt, comme le logo.
   */
  attestation?: AttestationDocument | null;
  /**
   * LES SERVICES À LA PERSONNE (migration 0178), quand la case est retenue :
   * leur logo en tête, à droite du sien (R7232-19), et la mention du crédit
   * d'impôt au pied, sous la décennale. Lus et décidés par le dépôt
   * (`papierServicesALaPersonne`) ; ce module écrit. Absents : rien ne change.
   */
  servicesALaPersonne?: ServicesALaPersonneDocument | null;
  /**
   * LE LOGO À SA PLACE (migration 0222) : où il l'a glissé, sa taille, son
   * angle, sa visibilité. Absent : la place d'aujourd'hui, au point près.
   * Suit le logo partout où il va.
   */
  places?: PlacesDuPapier | null;
  /**
   * LES LOGOS EN PLUS (migration 0222), lus par le dépôt dans l'ordre où il
   * les a ajoutés, sous l'identifiant de leur ligne. Seuls ceux que `places`
   * allume se posent : une facture émise porte ceux de son envoi, et un logo
   * ajouté depuis n'y entre pas.
   */
  autresLogos?: { id: string; logo: LogoDocument | null }[];
  /**
   * L'IMAGE PROPRE DU FOND DE PAGE (migration 0227), quand il lui en a donné
   * une. Le fond ne la porte que si sa place le dit (`places.fond.autre`) ;
   * sinon il porte son logo. Le nom évite `fond`, qui est déjà la couleur du
   * papier dans l'allure.
   */
  imageDuFond?: LogoDocument | null;
  /**
   * La page SANS son fond peint, pour l'écran « Placer mon logo » seul : il
   * découpe la vraie page en morceaux qu'il déplace sur le fond qu'il peint
   * lui-même. Peints, deux morceaux qui se chevauchent se cacheraient l'un
   * l'autre. Aucun document qui part ne s'en sert.
   */
  sansPapier?: boolean;
  /** Le bloc de références en haut à droite : libellé et valeur. */
  references: [string, string][];
  /** Intertitre du bloc de notes — le devis y met aussi ses conditions. */
  titreNotes: string;
  /**
   * L'en-tête de la colonne des lignes. « DESCRIPTION » par défaut — mais une
   * fiche de chantier liste ce qui a été fait, pas ce qui est proposé.
   */
  enTeteLignes?: string;
  /**
   * Des blocs de texte supplémentaires — `[intertitre, contenu]` —, écrits
   * avant celui des notes.
   *
   * **Pourquoi ils existent.** La fiche de chantier a besoin de deux blocs de
   * plus que le devis : le matériel employé et le compte des photos. Le premier
   * réflexe avait été de les entasser dans le `rappel` de l'en-tête, séparés par
   * des retours à la ligne — mais ce champ s'écrit d'un seul trait : les trois
   * lignes se seraient imprimées bout à bout, ou `pdf-lib` aurait refusé le
   * saut de ligne. Un mécanisme nommé vaut mieux qu'un champ détourné.
   *
   * Le devis et la facture n'en passent aucun, et rien ne change pour eux.
   */
  blocsTexte?: [string, string][];
  /** Mention légale du pied. Elle diffère du tout au tout entre les deux pièces. */
  mentionLegale: (data: DonneesDocument) => string;
  /**
   * Les sauts de page qu'il a posés, devant ce qu'ils désignent : `ligne:<id>`
   * pour une ligne, `totaux`, `notes`, `modalites` (sa planche du 3 novembre
   * 2026, « Nouvelle page ici »). Un saut se pose DEVANT un élément, jamais à
   * une hauteur : des lignes ajoutées au-dessus ne le déplacent pas. Une clé
   * qui ne désigne plus rien ne fait rien. Absents : la mise en page seule.
   */
  sauts?: readonly string[];
  /**
   * Les espaces qu'il a posés devant un élément, et combien d'affilée : sa
   * réponse du 4 novembre 2026 (« dans la 1 oui la B », « d'affilée »). Chaque
   * espace est la hauteur d'une ligne d'un seul libellé, blanche. La page n'en
   * prend que ce qu'elle tient : un espace ne fait jamais changer l'élément de
   * page (ce serait un saut qu'il n'a pas posé), et en haut d'une page il ne
   * laisse rien. Un saut posé devant le même élément l'emporte.
   */
  espaces?: Readonly<Record<string, number>>;
  /** Le devis se signe, la facture se règle. */
  cadreSignature: boolean;
  /**
   * Ce qui s'écrit sous le cadre. Absente : « Bon pour accord, signature du
   * client », celle du devis. `null` : rien, la phrase de la signature suffit
   * (le retour d'intervention, qui ne vaut pas accord).
   */
  legendeCadre?: string | null;
  /**
   * LA SIGNATURE DU CLIENT, POSÉE DANS LE CADRE — ses planches du 17 novembre
   * 2026 : le trait tracé au doigt (PNG, règle de `signature-au-doigt.ts`) et
   * la phrase qui dit qui a signé et quand, sous la légende. Absente : le cadre
   * reste vide, comme le papier qu'on signe à la main. Sans cadre, ignorée.
   */
  signature?: { png: Uint8Array; phrase: string } | null;
  /**
   * Des lignes SOUS le « Total TTC » — libellé et montant, la dernière en gras.
   *
   * **Pour l'échéancier du devis** (12 septembre 2026) : chaque acompte avec ce
   * qui tombe ce jour-là, puis « Reste à régler après acompte » et le montant.
   * C'est le devis qui les compose (`devis-pdf.ts`) par la règle commune ; ce
   * module ne calcule rien, il écrit. Absentes, ou sans chiffrage : rien, et la
   * feuille sort comme avant.
   */

  /**
   * Le numéro du document, écrit à droite du titre : « n° D2026-000014 » — sa
   * planche du 14 septembre 2026. Les références du haut, elles, ne le portent
   * plus.
   */
  numero?: string | null;
  /** Le titre qu'il a donné, en italique sous DEVIS ou FACTURE. Vide : rien. */
  titreLibre?: string | null;
  /**
   * Sous le Total TTC. `doux` : l'acompte, à l'encre en plus petit (le gris
   * est parti le 17 septembre 2026, §378) ; `grand` : le reste à régler ou le
   * net à payer, dans la fonte du Total TTC, montant en gras.
   */
  apresTotal?: { libelle: string; montant: string; style?: "doux" | "grand" }[];
  /**
   * Le mot du total, quand ce n'est pas celui d'une facture : « Total avoir
   * TTC » sur un avoir (sa demande du 24 septembre 2026). Absent : « Total TTC ».
   */
  libelleTotalTtc?: string;
  /**
   * Aucune ligne de TVA, ni ses bases : une facture en sous-traitance
   * (autoliquidation) ne porte pas de TVA, et « TVA 0 % » sous le total se
   * lirait comme une TVA à zéro, pas comme une TVA due par l'autre.
   */
  sansTva?: boolean;
  /**
   * Ni colonne « TVA % » ni « TOTAL TTC » : une pièce en franchise ne fait
   * apparaître aucune TVA (BOFiP, BOI-TVA-DECLA-40-10-20, § 53), et un taux à
   * zéro laisserait croire à un taux là où la loi veut sa phrase. Le prix hors
   * taxe EST le prix à payer : « P.U. HT » et « TOTAL HT » restent, à la
   * place des deux colonnes parties (sa A du 6 décembre 2026,
   * `docs/franchise-tva-ce-que-dit-la-loi.md`).
   */
  sansColonnesDeTva?: boolean;
  /** « Acquittée le 21/09/2026 » — encadré d'or sous le net, quand tout est reçu. */
  tampon?: string | null;
  /** Des lignes d'information sous les notes, en petit : la main d'œuvre TTC. */
  informations?: string[];
  /**
   * Des lignes juste SOUS le « Total HT » — libellé et montant — qui ne
   * changent rien aux totaux : « dont main d'œuvre HT » (13 septembre 2026,
   * migration 0090). Nommer, pas compter. Absentes ou sans chiffrage : rien.
   */
  sousLeTotalHt?: { libelle: string; montant: string }[];
  /**
   * Les conditions réglées, écrites EN GRAS sous les notes qu'il a tapées —
   * sa demande du 12 septembre 2026. Son texte (`conditionsPaiement`) reste en
   * maigre ; ce qui engage et se calcule est en gras. Le bloc s'ouvre dès que
   * l'un des deux existe.
   */
  notesEnGras?: string[];
  /**
   * Les annexes après le bon pour accord : ses conditions générales de vente
   * et de règlement (13 septembre 2026), puis le formulaire de rétractation
   * (3 octobre 2026). Chacune ouvre une page neuve : le devis se lit et se
   * signe sur ses pages, le reste se lit derrière, comme au dos d'un devis
   * papier, et le formulaire se détache seul. Vide : rien.
   */
  annexes?: readonly AnnexeDocument[];
  /**
   * Le document ne porte AUCUN chiffre : ni colonnes de prix, ni totaux, ni TVA.
   *
   * **Pour la fiche de chantier**, demandée par le patron le 20 août 2026. Elle
   * dit ce qui a été fait, pas ce que ça coûte — le client l'a déjà su par le
   * devis, et le saura par la facture.
   *
   * **Pourquoi une option plutôt qu'un troisième moteur.** Devis, facture et
   * fiche partagent tout le reste : le papier, l'en-tête de l'entreprise, le
   * bloc émetteur/client, les notes, le pied, la pagination. Les recopier
   * produirait deux mises en page qui divergent — et c'est le client qui verrait
   * la différence entre les feuilles qu'un même artisan lui envoie
   * (`CLAUDE.md` §3).
   *
   * **Absente, rien ne change.** Chaque `if` posé pour elle est additif, et une
   * empreinte de la trace du devis et de la facture le prouve au centième de
   * point (`scripts/test-fiche-chantier-pdf.ts`).
   */
  sansChiffrage?: boolean;
  /**
   * Un mot posé en travers de chaque page, pâle, à la couleur des titres de
   * parties : « EXEMPLE » sur la facture d'exemple des Réglages (sa planche du
   * 26 septembre 2026, `appli/apercu-du-document.html`). Il se voit d'un coup
   * d'œil, même imprimé, même photographié : cette feuille ne doit jamais
   * pouvoir passer pour une vraie facture. Absent : rien ne change.
   */
  filigrane?: string | null;
  /**
   * La pièce sera une Factur-X (`facture-x-pdf.ts`, `ARCHITECTURE.md` §555) :
   * toutes ses polices embarquées, **aucun verrou** (la norme PDF/A interdit
   * le chiffrement), et l'attestation décennale gardée à part, pour être
   * jointe comme fichier plutôt que recopiée en pages qu'Atlas n'a pas
   * écrites. Absente : rien ne change.
   */
  archivable?: boolean;
  /**
   * LE DEVIS EN CASES : « DEVIS » et le client sur une bande, ses cases, ses
   * lignes dans leur cadre, la case TVA par taux et les totaux en cases ; ses
   * coordonnées passent au bas de chaque page. Absent : la forme Cause, au point près
   * (`scripts/test-fiche-chantier-pdf.ts`).
   */
  enCases?: PageEnCases | null;
};


/**
 * Compose le document, et le recompose UNE fois si la fin tombe mal.
 *
 * **Deux défauts que la première composition ne peut pas voir d'avance** (sa
 * planche du 3 novembre 2026) : le pied qui ne tient plus sous les modalités,
 * et les modalités parties seules en haut d'une page, leurs notes restées sur
 * la page d'avant. Dans les deux cas, les notes passent avec les modalités :
 * un saut de plus, posé par la même porte que les siens (`sauts`), et la
 * composition recommence. Mesurer la fin avant de l'écrire aurait demandé de
 * recopier la hauteur de chaque bloc à côté de son dessin : deux règles pour
 * une seule mise en page (`CLAUDE.md` §3).
 */
export async function composerDocument(
  donnees: DonneesDocument,
  options: OptionsDocument
): Promise<{ pdf: Uint8Array; trace: TraceDocument }> {
  const siens = options.sauts ?? [];
  const premiere = await composerUneFois(donnees, options, new Set(siens));
  const saut = sautQuiManque(premiere.trace, premiere.piedDeborde, new Set(siens));
  if (!saut) return { pdf: premiere.pdf, trace: premiere.trace };
  const seconde = await composerUneFois(donnees, options, new Set([...siens, saut]));
  return { pdf: seconde.pdf, trace: seconde.trace };
}

/**
 * Le saut à ajouter pour que la fin tombe bien, ou `null`.
 *
 * Les notes accompagnent les modalités : jamais l'IBAN seul au-dessus de la
 * signature. Si les notes n'existent pas, ou qu'il a lui-même coupé avant les
 * modalités, c'est le dernier bloc qui passe, seul.
 */
export function sautQuiManque(trace: TraceDocument, piedDeborde: boolean, siens: ReadonlySet<string>): string | null {
  const ou = (cle: string) => trace.elements.find((e) => e.cle === cle);
  const notes = ou("notes");
  const modalites = ou("modalites");
  const pageDuPied = trace.pied?.page ?? null;
  // Les modalités en haut de la page du pied, leurs notes restées avant.
  const seules =
    !!notes &&
    !!modalites &&
    !siens.has("modalites") &&
    modalites.page === pageDuPied &&
    notes.page < modalites.page &&
    trace.elements.filter((e) => e.page === modalites.page)[0]?.cle === "modalites";
  if (seules && !siens.has("notes")) return "notes";
  if (!piedDeborde) return null;
  if (notes && modalites && notes.page === modalites.page && !siens.has("modalites") && !siens.has("notes")) return "notes";
  const dernier = trace.elements.at(-1);
  if (!dernier || siens.has(dernier.cle)) return null;
  return dernier.cle;
}

async function composerUneFois(
  donnees: DonneesDocument,
  options: OptionsDocument,
  sauts: ReadonlySet<string>
): Promise<{ pdf: Uint8Array; trace: TraceDocument; piedDeborde: boolean }> {
  // **L'en-tête se compose UNE fois, ici, par la fonction que l'écran lit
  // aussi** (`enTeteDuDocument`, 26 octobre 2026) : « Sur vos papiers », dans
  // Mon entreprise, dessine ces mêmes lignes dans le même ordre.
  //
  // **Le nom de l'émetteur en sort** : l'en-tête, la mention du pied et l'ordre
  // du chèque le lisent tous. Un entrepreneur individuel y reçoit « EI »
  // (R526-27, choix 4A du 3 octobre 2026), sur le devis, la facture et l'avoir
  // à la fois.
  const enTete = enTeteDuDocument({
    nom: donnees.entrepriseNom,
    formeJuridique: donnees.entrepriseFormeJuridique,
    capitalSocial: donnees.entrepriseCapitalSocial,
    villeRcs: donnees.entrepriseVilleRcs,
    siret: donnees.entrepriseSiret,
    numeroRm: donnees.entrepriseNumeroRm,
    adresse: donnees.entrepriseAdresse,
    telephone: donnees.entrepriseTelephone,
    email: donnees.entrepriseEmail,
    numeroTva: donnees.entrepriseNumeroTva,
    position: donnees.entrepriseMentionsLegalesPosition,
  });
  const data: DonneesDocument = { ...donnees, entrepriseNom: enTete.nom };
  const pdfDoc = await PDFDocument.create();
  // **`registerFontkit` inconditionnellement**, même sans typographie choisie :
  // l'oublier ne se verrait qu'au premier document d'un patron qui en a réglé
  // une, c'est-à-dire chez lui et pas ici.
  pdfDoc.registerFontkit(fontkit);
  const polices = await policesDu(pdfDoc, options.allure, options.archivable);
  const policesDescription = await policesDesFormes(pdfDoc, data.lignes, polices);
  // Son nom en tête : la forme Cause l'écrit à part, en grand, et ses lignes ne le portent pas.
  // Le plus grand corps, 8 points au plus, qui tient sous la place qu'aucun
  // texte posé n'atteint (`HAUT_DU_PIED_DE_PAGE`) : deux lignes à 8 points
  // pour un artisan, 5 points pour l'en-tête chargé d'une société (forme,
  // capital, RCS, RM, TVA), trois lignes au delà de 360 caractères environ.
  // Au delà de 545, une quatrième ligne monte dans la place des textes posés :
  // ses champs n'ont pas de longueur bornée, et rien ne se coupe (`TODO.md`).
  const basDePage = options.enCases
    ? dansLaCase(
        [data.entrepriseNom, ...enTete.lignes.map((l) => l.texte)].join(", "),
        polices.sansGras,
        8,
        LARGEUR_DU_BAS_DE_PAGE,
        true,
        (c) => hautDuBasDePage(c) <= HAUTEUR - HAUT_DU_PIED_DE_PAGE,
        TAILLE_MIN_DU_BAS_DE_PAGE
      )
    : null;
  // Le contenu s'arrête au-dessus de ses coordonnées, à l'écart qu'il garde
  // au-dessus du numéro de page ; le pied, de même. Les pages qui ne les
  // portent pas (`porteSesCoordonnees`) gardent le plancher de toujours.
  const plancherSousSesCoordonnees = basDePage ? Math.max(PLANCHER, hautDuBasDePage(basDePage) + PLANCHER - MARGE - TAILLE_DU_NUMERO) : PLANCHER;
  const basPermisDuPied = BAS_DU_PIED + plancherSousSesCoordonnees - PLANCHER;
  const ctx: Contexte = {
    pdfDoc,
    page: pdfDoc.addPage([LARGEUR, HAUTEUR]),
    numeroPage: 1,
    ...polices,
    teintes: teintesDe(options.allure),
    trace: { pages: 1, textes: [], traits: [], cadres: [], fonds: [], logos: [], imagesDeFond: [], enTete: null, signatures: [], elements: [], espaces: [], surlignes: [], pied: null },
    sansPapier: options.sansPapier === true,
    fond: null,
    genre: "document",
    basDePage,
  };
  const plancher = () => (porteSesCoordonnees(ctx) ? plancherSousSesCoordonnees : PLANCHER);
  poserPapier(ctx);

  /** La ligne de départ de l'en-tête, avant que le logo ne pousse le nom. */
  const yEnTete = HAUTEUR - MARGE - 22;
  let y = yEnTete;

  /**
   * Vrai tant que rien n'est écrit sous l'en-tête d'une page neuve : un saut
   * posé là ne ferait qu'ouvrir une page blanche.
   */
  let enHautDePage = false;

  /** Descend de `hauteur`, en changeant de page si le bas est atteint. */
  const place = (hauteur: number): void => {
    if (y - hauteur < plancher()) {
      y = pageSuivante(ctx);
      enHautDePage = true;
    }
  };

  /** Le saut qu'il a posé devant `cle` : une page neuve, sauf en haut d'une page. */
  const sauterSiDemande = (cle: string): boolean => {
    if (!sauts.has(cle) || enHautDePage) return false;
    y = pageSuivante(ctx);
    enHautDePage = true;
    return true;
  };

  /**
   * Les espaces qu'il a posés devant `cle`, autant que la page en tient avant
   * que l'élément (`hauteur`, celle que sa règle de page vérifie) ne doive
   * passer à la suivante.
   */
  const espaces = options.espaces ?? {};
  const espacerSiDemande = (cle: string, hauteur: number): void => {
    const demandes = Math.floor(espaces[cle] ?? 0);
    if (demandes < 1 || enHautDePage || sauts.has(cle)) return;
    const tiennent = Math.floor((y - hauteur - plancher()) / ESPACE_D_UNE_LIGNE);
    const n = Math.min(demandes, Math.max(0, tiennent));
    if (n < 1) return;
    ctx.trace.espaces.push({ cle, n, page: ctx.numeroPage, haut: y + 11, bas: y - n * ESPACE_D_UNE_LIGNE + 11 });
    y -= n * ESPACE_D_UNE_LIGNE;
  };

  /** Ce que l'aperçu lira : la place d'un élément, à 11 points au-dessus de sa ligne de base. */
  const consigner = (cle: string, yDebut: number, suite = false) => {
    ctx.trace.elements.push({ cle, page: ctx.numeroPage, haut: yDebut + 11, bas: y + 11, ...(suite ? { suite: true as const } : {}) });
    enHautDePage = false;
  };

  // ─── Le logo à sa place, et l'en-tête qui s'écarte ──────────────────────
  // **Sa planche du 8 décembre 2026, codée le 9** (`appli/logo-a-sa-place.html`) :
  // le logo se glisse, grandit, tourne et pâlit. La règle vit dans
  // `places-du-papier.ts`, que l'écran « Placer mon logo » joue aussi : un
  // bloc que le logo touche passe dessous, celui qu'il ne touche pas reste en
  // haut, et le trait passe sous le plus bas.
  //
  // **Rien de réglé, c'est l'en-tête d'avant, au point près** : le logo du
  // jour touche le nom, qui descend sous lui de dix points, et laisse les
  // références dans leur colonne. Un numéro de devis illisible coûte plus cher
  // qu'un en-tête d'un centimètre plus haut.
  //
  // **Le logo des services à la personne suit le sien** (migration 0178,
  // R7232-19) : à sa droite, au même haut, comme avant (`placeDesServices`).
  //
  // **Et ses logos en plus** (sa demande du 9 décembre) se posent comme le
  // sien, chacun à sa place, par-dessus le précédent ; ils poussent l'en-tête
  // par la même règle, et celui des services suit le groupe.
  const references = options.references;
  // Une valeur qui ne tient pas à côté de son libellé passe dessous : la même
  // mesure pour poser les références et pour savoir jusqu'où elles descendent.
  const referenceSurDeuxLignes = (libelle: string, valeur: string) =>
    ctx.sansGras.widthOfTextAtSize(libelle, 8.5) + 8 + ctx.sans.widthOfTextAtSize(valeur, 9) > 175;
  const largeurEcrite = (texte: string, taille: number) => ctx.sans.widthOfTextAtSize(surLePapier(texte), taille);
  // Les deux blocs, en points depuis le haut, tels que les boucles ci-dessous
  // les écrivent sans logo : le nom (22 points) et une ligne de 11 par
  // coordonnée à gauche ; les références, 17 points chacune, à droite.
  //
  // **Le devis en cases a sa bande** (sa planche du 27 décembre 2026) :
  // « DEVIS » à gauche et le client à droite, qui descendent ensemble sous
  // ses logos (`regleDeLEnTete`, `ensemble`) ; ses coordonnées passent au bas
  // de chaque page (`poserLeBasDePage`), et le lieu des travaux sous le client
  // quand il est ailleurs.
  const enCases = options.enCases ?? null;
  const adresses = adressesDuDocument(data);
  const leClient = lignesDuClient(data, adresses.adresseClient);
  // Son titre sous « DEVIS », quand aucune de ses cases ne le montre : il l'a écrit, il ne se perd pas.
  const titreSousDevis =
    enCases && options.titreLibre?.trim() && !enCases.tableau.cases.colonnes.some((c) => c.donnee === "titre")
      ? options.titreLibre.trim()
      : null;
  const hautEnCases = enCases
    ? (() => {
        const lignes: { texte: string; t: number; style: Style; espace?: true }[] = [];
        let t = 9;
        const poserLe = (textes: string[], style: Style) => {
          for (const texte of textes) {
            lignes.push({ texte, t, style });
            t += 12;
          }
        };
        if (leClient.nom) poserLe(enLignes(leClient.nom, ctx.sansGras, 9, LARGEUR_DU_CLIENT_EN_CASES), { taille: 9, police: ctx.sansGras });
        poserLe(leClient.suite.flatMap((l) => enLignes(l, ctx.sans, 9, LARGEUR_DU_CLIENT_EN_CASES)), { taille: 9 });
        if (adresses.chantierSepare) {
          t += 4;
          lignes.push({ texte: "LIEU DES TRAVAUX", t, style: { taille: 7.5, police: ctx.sansGras, couleur: ctx.teintes.titrePartie }, espace: true });
          t += 13;
          poserLe(enLignes(adresses.chantierSepare, ctx.sans, 9, LARGEUR_DU_CLIENT_EN_CASES), { taille: 9 });
        }
        const largeurDuTitre = Math.max(
          ctx.sansGras.widthOfTextAtSize(surLePapier(options.titre), 22),
          titreSousDevis ? ctx.serifItalique.widthOfTextAtSize(surLePapier(titreSousDevis), 10.5) : 0
        );
        return {
          lignes,
          gauche: { x0: MARGE, x1: MARGE + largeurDuTitre, t0: MARGE, t1: MARGE + (titreSousDevis ? 46 : 28) },
          droite: { x0: DROITE - LARGEUR_DU_CLIENT_EN_CASES, x1: DROITE, t0: MARGE, t1: MARGE + (lignes.length ? t - 7 : 0) },
        };
      })()
    : null;
  const gauche: Bloc = hautEnCases?.gauche ?? {
    x0: MARGE,
    x1: MARGE + Math.max(largeurEcrite(data.entrepriseNom, 22), ...enTete.lignes.map((l) => largeurEcrite(l.texte, 8.5))),
    t0: MARGE,
    t1: MARGE + 22 + 15 + 11 * enTete.lignes.length,
  };
  const droite: Bloc = hautEnCases?.droite ?? {
    x0: DROITE - 175,
    x1: DROITE,
    t0: MARGE + 13,
    t1: references.reduce((t, [libelle, valeur]) => t + (referenceSurDeuxLignes(libelle, valeur) ? 12 : 0) + 17, MARGE + 22),
  };

  // ─── Le fond de page : sous tout, sur les pages où il va ────────────────
  // **Rien ne s'embarque sans une page qui le porte** : le document de celui
  // qui n'en a pas, ou qui l'a retiré de toutes les pages de CE document (une
  // facture, quand il ne le veut que sur ses conditions), sort exactement
  // comme sans fond, octet pour octet. Quand le fond porte son logo, l'image
  // s'embarque une fois et sert aux deux.
  const placeDuFond = options.places?.fond;
  const genresDuDocument: GenreDePage[] = ["document", ...(options.annexes ?? []).map((a) => a.genre)];
  let imageSienne: ImageDuPdf | null | undefined;
  if (placeDuFond && genresDuDocument.some((g) => fondSurLaPage(placeDuFond, g))) {
    const image = placeDuFond.autre
      ? await imageDuLogo(pdfDoc, options.imageDuFond)
      : (imageSienne = await imageDuLogo(pdfDoc, options.logo));
    const fond = image && fondDuDocument(placeDuFond, image.largeur, image.hauteur);
    if (image && fond) {
      ctx.fond = { image, ...fond };
      poserLeFond(ctx);
    }
  }
  poserLeBasDePage(ctx);

  if (imageSienne === undefined) imageSienne = await imageDuLogo(pdfDoc, options.logo);
  const imageServices = await imageDuLogo(pdfDoc, options.servicesALaPersonne?.logo);
  const tete =
    imageSienne && (options.places?.tete?.visible ?? true)
      ? teteDuDocument(options.places, imageSienne.largeur, imageSienne.hauteur)
      : null;
  const poses: { image: ImageDuPdf; x: number; t: number; w: number; h: number; a: number; intensite: number }[] = [];
  if (imageSienne && tete) poses.push({ image: imageSienne, ...tete });
  for (const { id, logo } of options.autresLogos ?? []) {
    const image = await imageDuLogo(pdfDoc, logo);
    const place = image && autreDuDocument(options.places?.autres?.[id], image.largeur, image.hauteur);
    if (image && place) poses.push({ image, ...place });
  }
  if (imageServices) {
    const taille = taillePourLogo(imageServices.largeur, imageServices.hauteur);
    poses.push({ image: imageServices, ...placeDesServices(poses.map(boite), taille), intensite: 1 });
  }
  for (const p of poses) poserLogo(ctx, p.image, p);

  // ─── Ses textes : au-dessus des logos. En haut, ils poussent l'en-tête ──
  // comme eux ; sous les lignes, ils se posent sous le total, une fois le
  // pied placé (plus bas). Vides ou éteints, rien ne s'embarque ni ne bouge.
  const textes: TexteAPoser[] = [];
  for (const place of options.places?.textes ?? []) {
    const t = await texteAPoser(ctx, place, policesDescription);
    if (t) textes.push(t);
  }
  const textesDuBas = textes.filter((t) => estSousLesLignes(boite(t.place)));
  const textesDuHaut = textes.filter((t) => !textesDuBas.includes(t));
  for (const t of textesDuHaut) poserLeTexte(ctx, t);
  const regle = regleDeLEnTete([...poses.map(boite), ...textesDuHaut.map((t) => boite(t.place))], gauche, droite, enCases !== null);

  if (enCases && hautEnCases) {
    // ─── Le devis en cases : la bande, puis ses cases du haut ─────────────
    const yHaut = HAUTEUR - MARGE - regle.dG;
    ecrire(ctx, options.titre, MARGE, yHaut - 20, { taille: 22, police: ctx.sansGras });
    if (titreSousDevis) ecrire(ctx, titreSousDevis, MARGE, yHaut - 40, { taille: 10.5, police: ctx.serifItalique, couleur: ctx.teintes.coordonnees });
    const xClient = DROITE - LARGEUR_DU_CLIENT_EN_CASES;
    for (const l of hautEnCases.lignes) {
      if (l.espace) ecrireEspace(ctx, l.texte, xClient, yHaut - l.t, APPROCHE_ETIQUETTE, l.style);
      else ecrire(ctx, l.texte, xClient, yHaut - l.t, l.style);
    }
    // Comme l'en-tête d'aujourd'hui : le corps passe huit points sous le plus
    // bas de la bande et des logos, et l'écran « Placer » coupe la page là.
    y = Math.min(HAUTEUR - (gauche.t1 + regle.dG), HAUTEUR - (droite.t1 + regle.dD), regle.basDesPoses === null ? Infinity : HAUTEUR - regle.basDesPoses) - 8;
    ctx.trace.enTete = { gauche, droite, trait: HAUTEUR - y, ensemble: true };
    const lesCases = enCases.tableau.cases;
    const cases = grilleEnCases(ctx, "cases", lesCases, [
      lesCases.colonnes.map((c) => dansLaCase((c.donnee && enCases.cases[c.donnee]) || "", ctx.sansGras, 8.5, c.largeur - 2 * DANS_LA_CASE, false)),
    ]);
    // Le haut du cadre des lignes, douze points sous les cases.
    y = cases.poser(y - 4) - 12;
  } else {
    // ─── En-tête : l'entreprise à gauche, les références à droite ───────────
    // Chacun descend de ce que la règle lui donne ; sans logo, rien.
    y = yEnTete - regle.dG;
    ecrire(ctx, data.entrepriseNom, MARGE, y, { taille: 22, police: ctx.sans });

    // **Une ligne par information** (sa demande du 25 août 2026), les mentions
    // d'une société à la place qu'il a choisie : l'ordre vit dans
    // `enTeteDuDocument`, et nulle part ailleurs.
    let yCoord = y - 15;
    for (const ligne of enTete.lignes) {
      ecrire(ctx, ligne.texte, MARGE, yCoord, { taille: 8.5, couleur: ctx.teintes.coordonnees });
      yCoord -= 11;
    }

    let yRef = yEnTete - regle.dD;
    for (const [libelle, valeur] of references) {
      ecrire(ctx, libelle, DROITE - 175, yRef, { taille: 8.5, police: ctx.sansGras, couleur: ctx.teintes.etiquette });
      // **Une valeur qui ne tient pas à côté de son libellé passe dessous**,
      // calée à droite. « Début des travaux » et « sous 30 jours après
      // l'accord » (3 octobre 2026) se chevauchaient : la colonne ne mesurait
      // rien, et toute référence longue l'aurait refait.
      if (referenceSurDeuxLignes(libelle, valeur)) yRef -= 12;
      ecrireADroite(ctx, valeur, DROITE, yRef, { taille: 9 });
      trait(ctx, yRef - 4, 0.5, ctx.teintes.traitClair, DROITE - 105, DROITE);
      yRef -= 17;
    }

    // Le trait passe sous le plus bas des deux blocs, et sous un logo posé plus
    // bas qu'eux sans les toucher.
    y = Math.min(yCoord, yRef, regle.basDesPoses === null ? Infinity : HAUTEUR - regle.basDesPoses) - 8;
    trait(ctx, y, 1.6, ctx.teintes.encre);
    ctx.trace.enTete = { gauche, droite, trait: HAUTEUR - y };
    y -= 30;

    // ─── Titre à gauche, numéro à droite — sa planche du 14 septembre 2026 ──
    const titre = options.titre;
    ecrireEspace(ctx, titre, MARGE, y, APPROCHE_TITRE, { taille: 17, police: ctx.serif });
    if (options.numero) {
      ecrireADroite(ctx, `n° ${options.numero}`, DROITE, y, { taille: 11, police: ctx.serif, couleur: ctx.teintes.coordonnees });
    }
    y -= 12;
    trait(ctx, y, 0.6, ctx.teintes.traitClair);
    y -= 18;
    // Son titre — « Aménagement du jardin » —, s'il en a donné un. Jamais d'office.
    if (options.titreLibre?.trim()) {
      ecrire(ctx, options.titreLibre.trim(), MARGE, y, { taille: 10.5, police: ctx.serifItalique, couleur: ctx.teintes.coordonnees });
      y -= 18;
    }


    // ─── Le client, seul ────────────────────────────────────────────────────
    // Le client occupe la moitié gauche : au-delà, une adresse longue viendrait
    // courir sous les références du devis, qui tiennent le quart droit.
    const largeurColonne = (DROITE - MARGE) / 2 - 10;

    // Ces deux-là sont des `h3` dans le modèle : ils prennent donc la serif, là
    // où les en-têtes de colonnes et les intertitres restent en linéale.
    // **Le PDF n'a jamais chargé Playfair ni Inter** — il embarque Times et
    // Helvetica, les polices standard du format. C'est ce qui l'a mis d'accord
    // tout seul avec l'écran le 10 août 2026, quand l'application est passée aux
    // polices de l'appareil.
    // **L'ÉMETTEUR N'APPARAÎT PLUS DEUX FOIS.** Sa question du 25 août 2026 :
    // *« pourquoi il y a deux fois l'émetteur sur l'aperçu ? »*. Il avait raison,
    // et ce n'était pas une convention : l'en-tête porte déjà le nom, l'adresse et
    // le SIRET, et le bloc du bas les réécrivait mot pour mot, dix centimètres
    // plus bas. Rien ne l'exigeait — les mentions obligatoires doivent figurer,
    // pas figurer deux fois.
    //
    // **Le client passe donc à gauche**, seul de sa rangée : une colonne
    // « CLIENT » restée à droite avec un vide en face se serait lue comme un
    // bloc oublié à l'impression.
    // **Deux colonnes, comme sur sa planche** : le client, et le lieu des
    // travaux — celui du chantier, ou l'adresse du client quand c'est chez lui.
    // Les étiquettes sont en linéale, en or : c'est ce qu'on LIT.
    const etiquettePartie: Style = { taille: 7.5, police: ctx.sansGras, couleur: ctx.teintes.titrePartie };
    const xLieu = MARGE + largeurColonne + 20;
    ecrireEspace(ctx, "CLIENT", MARGE, y, APPROCHE_ETIQUETTE, etiquettePartie);
    if (!data.sansLieuDesTravaux) ecrireEspace(ctx, "LIEU DES TRAVAUX", xLieu, y, APPROCHE_ETIQUETTE, etiquettePartie);
    y -= 15;

    const client = [leClient.nom, ...leClient.suite]
      .filter((l): l is string => !!l)
      .flatMap((l) => enLignes(l, ctx.sans, 9, largeurColonne));
    const lieu = (data.sansLieuDesTravaux ? [] : [data.adresseChantier?.trim() || adresses.adresseClient])
      .filter((l): l is string => !!l)
      .flatMap((l) => enLignes(l, ctx.sans, 9, largeurColonne));

    client.forEach((l, i) => ecrire(ctx, l, MARGE, y - i * 12, { taille: 9 }));
    lieu.forEach((l, i) => ecrire(ctx, l, xLieu, y - i * 12, { taille: 9 }));
    y -= Math.max(client.length, lieu.length) * 12 + 22;
  }

  // ─── Tableau des lignes — Désignation · Qté · Unité · P.U. HT · Rem. % ·
  //     Total HT · TVA % · Total TTC, sa planche du 14 septembre 2026 ───────
  //
  // **Le taux se lit SUR la ligne, et les bases par taux se lisent dessous.**
  // Le tableau coupé en « TVA 20 % / TVA 10 % » avec un sous-total chacun
  // (migration 0073) a vécu : c'est ce qu'il a fait retirer. Ce qui reste
  // groupé, c'est le bloc des TRAVAUX SUPPLÉMENTAIRES (9 septembre 2026) — une
  // facture en deux blocs, ce qu'il avait accepté puis ce qui s'est ajouté.
  //
  // **« Rem. % » n'existe que lorsqu'il accorde une remise** — sa capture du
  // 15 septembre 2026, une facture sans remise sous une colonne vide : *« elle
  // apparaît seulement lorsque l'utilisateur choisit de faire une remise »*.
  // Sans elle, les colonnes de gauche se resserrent d'autant vers la droite :
  // une colonne vide n'est pas neutre, le client y cherche ce qu'on lui aurait
  // retiré.
  const remiseCourte = data.reductionPourcent && new Decimal(data.reductionPourcent).greaterThan(0)
    ? tauxCourt(data.reductionPourcent)
    : "";
  const placeDeLaRemise = remiseCourte ? 0 : 24;

  // Le net et le TTC de chaque ligne viennent de la règle commune : les
  // centimes tombent juste, la colonne fait exactement la base du taux.
  const papier = lignesDuPapier(data.lignes, data.tauxTva, data.reductionPourcent ?? null);

  // **Chaque colonne se place d'après ce qu'elle porte — sa capture du
  // 30 novembre 2026**, « jour/homme » imprimé par dessus « 400,00 € ». Les
  // places fixes étaient calées sur « u » et un prix à trois chiffres. Elles
  // restent la place par défaut ; une colonne ne glisse vers la gauche que si
  // son contenu, MESURÉ dans la police du document, toucherait sa voisine de
  // droite. Un devis ordinaire s'imprime donc au point près comme avant.
  const GOUTTIERE = 4;
  const tailleLigne = 9;
  // Sans chiffrage (fiche de chantier), aucune colonne ne s'imprime : rien à
  // mesurer, et une quantité vide n'y est pas une erreur.
  const largeurDe = (textes: () => string[], police: PDFFont = ctx.sans) =>
    options.sansChiffrage
      ? 0
      : Math.max(0, ...textes().map((t) => police.widthOfTextAtSize(surLePapier(t), tailleLigne)));
  const largeurEnTete = (contenu: string) =>
    largeurEspacee(surLePapier(contenu), ctx.sansGras, 7, APPROCHE_ETIQUETTE);
  const chiffrees = papier.lignes.filter(
    (p) => !ligneAttendSonPrix({ libelle: p.ligne.libelle, montant: p.ligne.montant, aChiffrer: p.ligne.aChiffrer })
  );
  const attendSonPrix = chiffrees.length < papier.lignes.length;

  // L'en-tête et les lignes sont deux rangées distinctes : chacune se mesure
  // seule. Les confondre ferait glisser « Unité » parce que son en-tête est
  // plus large que le prix des LIGNES, qui ne sont pas sur la même rangée.
  let bordLignes = Infinity;
  let bordEnTete = Infinity;
  const placer = (defaut: number, centre: boolean, lignes: number, enTete: number) => {
    const part = (largeur: number) => (centre ? largeur / 2 : largeur);
    const x = Math.min(
      defaut,
      bordLignes - GOUTTIERE - (centre ? lignes / 2 : 0),
      bordEnTete - GOUTTIERE - (centre ? enTete / 2 : 0)
    );
    bordLignes = x - part(lignes);
    bordEnTete = x - part(enTete);
    return x;
  };
  // Sans les colonnes de TVA, le reste glisse de leur largeur vers la droite :
  // « TOTAL HT » prend la place de « TOTAL TTC », au bord du papier.
  const colonnesDeTva = !options.sansColonnesDeTva;
  const decalage = colonnesDeTva ? 0 : 92;
  const xTtc = colonnesDeTva
    ? placer(
        DROITE,
        false,
        largeurDe(() => chiffrees.map((p) => formatMontant(p.ttc, data.devise)), ctx.sansGras),
        largeurEnTete("TOTAL TTC")
      )
    : DROITE;
  const xTaux = colonnesDeTva
    ? placer(DROITE - 74, true, largeurDe(() => chiffrees.map((p) => tauxCourt(p.taux))), largeurEnTete("TVA %")) // centre de « TVA % »
    : DROITE;
  const xNet = placer(
    DROITE - 92 + decalage,
    false,
    Math.max(
      largeurDe(() => chiffrees.map((p) => formatMontant(p.net, data.devise))),
      attendSonPrix ? largeurDe(() => ["à chiffrer"], ctx.sansGras) : 0
    ),
    largeurEnTete("TOTAL HT")
  );
  const xRem = remiseCourte
    ? placer(DROITE - 150 + decalage, true, largeurDe(() => [remiseCourte]), largeurEnTete("REM. %")) // centre de « Rem. % »
    : 0;
  const xPrix = placer(
    DROITE - 170 + placeDeLaRemise + decalage,
    false,
    largeurDe(() => chiffrees.map((p) => formatMontant(p.ligne.prixUnitaire, data.devise))),
    largeurEnTete("P.U. HT")
  );
  const xUnite = placer(
    DROITE - 226 + placeDeLaRemise + decalage,
    true,
    largeurDe(() => papier.lignes.map((p) => uniteDeLaLigne(p.ligne.unite))),
    largeurEnTete("UNITÉ")
  ); // centre de « Unité »
  const xQte = placer(
    DROITE - 254 + placeDeLaRemise + decalage,
    false,
    largeurDe(() => papier.lignes.map((p) => quantiteLisible(p.ligne.quantite))),
    largeurEnTete("QTÉ")
  );
  const largeurLibelleChiffree = Math.min(xQte - 34, bordLignes - GOUTTIERE) - MARGE;

  const ecrireCentre = (contenu: string, centre: number, yy: number, style: Style) => {
    const police = style.police ?? ctx.sans;
    const largeur = police.widthOfTextAtSize(contenu, style.taille ?? 9);
    ecrire(ctx, contenu, centre - largeur / 2, yy, style);
  };
  const ecrireEspaceCentre = (contenu: string, centre: number, yy: number, style: Style) => {
    const largeur = largeurEspacee(contenu, style.police ?? ctx.sans, style.taille ?? 7.5, APPROCHE_ETIQUETTE);
    ecrireEspace(ctx, contenu, centre - largeur / 2, yy, APPROCHE_ETIQUETTE, style);
  };

  // **La ligne d'en-tête ENTIÈRE, en gras et en encre — sa demande du
  // 17 septembre 2026** : *« toute la ligne désignation jusqu'à total ttc, tu
  // la mets en gras, et mets toutes les écritures en noir, rien en gris »*.
  // « Total TTC » avait déjà son style à lui ; les sept autres colonnes le
  // rejoignent, et il n'y a donc plus qu'un style pour la ligne.
  const enTeteColonne: Style = { taille: 7, police: ctx.sansGras, couleur: ctx.teintes.encre };
  const enTeteCause = () => {
    ecrireEspace(ctx, options.enTeteLignes ?? "DÉSIGNATION", MARGE, y, APPROCHE_ETIQUETTE, enTeteColonne);
    if (!options.sansChiffrage) {
      ecrireEspaceADroite(ctx, "QTÉ", xQte, y, APPROCHE_ETIQUETTE, enTeteColonne);
      ecrireEspaceCentre("UNITÉ", xUnite, y, enTeteColonne);
      ecrireEspaceADroite(ctx, "P.U. HT", xPrix, y, APPROCHE_ETIQUETTE, enTeteColonne);
      if (remiseCourte) ecrireEspaceCentre("REM. %", xRem, y, enTeteColonne);
      ecrireEspaceADroite(ctx, "TOTAL HT", xNet, y, APPROCHE_ETIQUETTE, enTeteColonne);
      if (colonnesDeTva) {
        ecrireEspaceCentre("TVA %", xTaux, y, enTeteColonne);
        ecrireEspaceADroite(ctx, "TOTAL TTC", xTtc, y, APPROCHE_ETIQUETTE, enTeteColonne);
      }
    }
    trait(ctx, y - 9, 1.2, ctx.teintes.encre);
    y -= HAUTEUR_EN_TETE_TABLEAU;
  };

  // ─── Le devis en cases : les lignes dans leur cadre ─────────────────────
  // Les intitulés qu'il a écrits, puis chaque ligne dans sa rangée, sans trait
  // entre deux lignes (sa planche). Le cadre d'une page se ferme quand le
  // tableau reprend en haut de la suivante, et sous la dernière ligne : ses
  // traits verticaux vont du haut des intitulés au bas de la dernière rangée.
  const L = enCases?.tableau.lignes ?? null;
  const bordsL = L ? bordsDesColonnes(L) : [];
  const iDesignation = L ? L.colonnes.findIndex((c) => c.donnee === "designation") : -1;
  const xDuLibelle = L ? bordsL[iDesignation] + DANS_LA_CASE : MARGE;
  const teteL = L ? intitulesEnCases(ctx, L, HAUTEUR_DES_INTITULES_DES_LIGNES) : null;
  let cadreOuvert: { page: PDFPage; numero: number; haut: number; bas: number } | null = null;
  const fermerLeCadre = () => {
    if (L && cadreOuvert) cadreEnCases(ctx, cadreOuvert.page, cadreOuvert.numero, "lignes", L, cadreOuvert.haut, cadreOuvert.bas, exemplesDesLignes);
    cadreOuvert = null;
  };
  const marquerLeBas = (bas: number) => {
    if (cadreOuvert) cadreOuvert.bas = Math.min(cadreOuvert.bas, bas);
  };
  const enTeteTableau = () => {
    if (!L || !teteL) return enTeteCause();
    fermerLeCadre();
    const haut = y;
    teteL.cellules.forEach((c, i) => ecrireLaCellule(ctx, c, bordsL[i], L.colonnes[i].largeur, baseAuMilieu(c, haut, teteL.hauteur), "centre"));
    filet(ctx, ctx.page, L.x, haut - teteL.hauteur, L.x + L.largeur, haut - teteL.hauteur);
    cadreOuvert = { page: ctx.page, numero: ctx.numeroPage, haut, bas: haut - teteL.hauteur };
    // La première ligne, sa base à dix points sous le haut de sa rangée.
    y = haut - teteL.hauteur - 10;
  };
  const hauteurDeLEnTete = teteL ? teteL.hauteur + 10 : HAUTEUR_EN_TETE_TABLEAU;
  /** Ce que porte chaque autre colonne d'une ligne ; `null` à la désignation, que la description écrit. */
  const valeursDeLaLigne = (p: (typeof papier.lignes)[number]): (Cellule | null)[] =>
    (L?.colonnes ?? []).map((c) => {
      const ligne = p.ligne;
      const attend = ligneAttendSonPrix({ libelle: ligne.libelle, montant: ligne.montant, aChiffrer: ligne.aChiffrer });
      const largeur = c.largeur - 2 * DANS_LA_CASE;
      const chiffre = (texte: string, police: PDFFont = ctx.sans) => dansLaCase(texte, police, 9, largeur, true);
      switch (c.donnee) {
        case "designation":
          return null;
        case "reference":
          return dansLaCase(ligne.reference ?? "", ctx.sans, 9, largeur, false);
        case "quantite":
          return chiffre(quantiteLisible(ligne.quantite));
        case "unite":
          return dansLaCase(uniteDeLaLigne(ligne.unite), ctx.sans, 9, largeur, false);
        // Une ligne à chiffrer n'a ni prix ni taux : « à chiffrer » au total HT, comme la forme Cause.
        case "pu":
          return chiffre(attend ? "" : formatMontant(ligne.prixUnitaire, data.devise));
        case "remise":
          return chiffre(!attend && remiseCourte && recoitLaRemise(ligne) ? remiseCourte : "");
        case "montant":
          return attend ? chiffre("à chiffrer", ctx.sansGras) : chiffre(formatMontant(p.net, data.devise));
        case "tva":
          return chiffre(attend ? "" : tauxCourt(p.taux));
        case "ttc":
          return chiffre(attend ? "" : formatMontant(p.ttc, data.devise), ctx.sansGras);
        default:
          return dansLaCase("", ctx.sans, 9, largeur, false);
      }
    });
  const blocs = [
    { supplement: false, lignes: papier.lignes.filter((p) => !p.ligne.supplement) },
    { supplement: true, lignes: papier.lignes.filter((p) => Boolean(p.ligne.supplement)) },
  ].filter((b) => b.lignes.length > 0);
  // La première ligne posée, telle que son cadre la porte : la désignation est son libellé.
  const premiere = blocs.length > 0 ? blocs[0].lignes[0] : null;
  const exemplesDesLignes = premiere
    ? valeursDeLaLigne(premiere).map((c, i) => (L?.colonnes[i].donnee === "designation" ? premiere.ligne.libelle : texteDeLaCellule(c)))
    : (L?.colonnes ?? []).map(() => "");
  enTeteTableau();

  if (data.lignes.length === 0) {
    // Un tableau vide sans un mot laisse croire à un document tronqué.
    ecrire(ctx, "Aucune ligne pour l'instant.", xDuLibelle, y, { taille: 9, couleur: ctx.teintes.etiquette });
    if (L) {
      const bas = Math.min(y + 10 - L.hauteur, y - 5);
      marquerLeBas(bas);
      y = bas - 10;
    } else {
      y -= 14;
      trait(ctx, y, 0.7, ctx.teintes.traitClair);
      y -= 12;
    }
  }

  const montrerBlocs = blocs.length > 1 && !options.sansChiffrage;
  let rangDeLaLigne = 0;
  /** La page de la dernière ligne posée : une ligne qui en change ouvre le tableau de sa page. */
  let pageDeLaLignePrecedente = 0;

  for (const bloc of blocs) {
    // Le titre du bloc des suppléments se REDESSINE à chaque nouvelle page :
    // ses dernières lignes ne doivent jamais se retrouver orphelines.
    const titreBloc = (suite: boolean) => {
      if (!montrerBlocs || !bloc.supplement) return;
      ecrireEspace(ctx, `${TITRE_TRAVAUX_SUPPLEMENTAIRES}${suite ? " (suite)" : ""}`, MARGE, y, APPROCHE_ETIQUETTE, {
        taille: 7.5,
        police: ctx.sansGras,
        couleur: ctx.teintes.titrePartie,
      });
      y -= HAUTEUR_TITRE_BLOC;
    };
    if (montrerBlocs && bloc.supplement) {
      if (y - 34 < plancher()) {
        y = pageSuivante(ctx);
        enHautDePage = true;
        enTeteTableau();
      }
      titreBloc(false);
    }

    for (const p of bloc.lignes) {
      const ligne = p.ligne;
      const cle = ligne.id ? `ligne:${ligne.id}` : `ligne-${rangDeLaLigne}`;
      rangDeLaLigne += 1;
      // Sans colonnes de prix, le libellé dispose de toute la feuille.
      const largeurLibelle = options.sansChiffrage
        ? DROITE - MARGE
        : L
          ? L.colonnes[iDesignation].largeur - 2 * DANS_LA_CASE
          : largeurLibelleChiffree;
      const forme = formeDuLibelle(ligne.libelle, ligne.miseEnForme);
      const lignesLibelle: LignePosee[] = forme
        ? descriptionEnLignes(forme, policesDescription, largeurLibelle, surLePapier)
        : enLignes(ligne.libelle, ctx.sans, 9, largeurLibelle).map((texte) => ligneSimple(ctx, texte));
      const hauteurDuTexte = lignesLibelle.reduce((h, l) => h + l.hauteur, 0);
      // Dans le cadre, la rangée est aussi haute que sa plus haute colonne
      // (une référence sur deux lignes), et jamais moins que la sienne.
      const valeurs = L ? valeursDeLaLigne(p) : [];
      const hauteurDesValeurs = Math.max(0, ...valeurs.map((c) => (c ? hauteurDeLaCellule(c) : 0)));
      const hauteurLigne = L ? Math.max(L.hauteur, hauteurDuTexte + 5, hauteurDesValeurs + 4) - 10 : hauteurDuTexte + 19;
      const tableauDeLaPage = () => {
        y = pageSuivante(ctx);
        enHautDePage = true;
        enTeteTableau();
        titreBloc(true);
      };
      // Une ligne qui ne tient plus en bas de page passe entière à la
      // suivante, en-tête de colonnes redessiné pour qu'on sache encore ce
      // qu'on lit, quand elle y tiendrait. Plus haute qu'une page, elle se
      // coupe de toute façon : passer ne laisserait qu'un blanc, ou un
      // tableau vide si elle ouvre celui de sa page. Elle ne passe alors que
      // si son premier texte n'a plus la place.
      const placeDUnePageNeuve =
        Y_PAGE_SUIVANTE - hauteurDeLEnTete - (montrerBlocs && bloc.supplement ? HAUTEUR_TITRE_BLOC : 0) - plancher();
      const entiereAilleurs = hauteurLigne <= placeDUnePageNeuve && pageDeLaLignePrecedente === ctx.numeroPage;
      if (sauterSiDemande(cle)) {
        enTeteTableau();
        titreBloc(true);
      } else {
        espacerSiDemande(cle, hauteurLigne);
        if (y - hauteurLigne < plancher() && (entiereAilleurs || y - Math.max(30, hauteurDesValeurs) < plancher())) tableauDeLaPage();
      }
      const yDebutLigne = y;
      // Les montants se posent en face du premier mot, sur sa page, et après
      // ses textes : une ligne qui tient sur sa page s'écrit au point près
      // comme avant (`test-fiche-chantier-pdf.ts`). Sur la ligne de base du
      // premier mot : plus grand que 9 points, il descend, et eux avec lui.
      const yMontants = yDebutLigne - (lignesLibelle[0].hauteur - 11);
      const poserLesMontants = () => {
        if (!options.sansChiffrage && L) {
          valeurs.forEach(
            (c, i) => c && ecrireLaCellule(ctx, c, bordsL[i], L.colonnes[i].largeur, yMontants, alignementDeLaDonnee("lignes", L.colonnes[i].donnee))
          );
        } else if (!options.sansChiffrage) {
          // « 3 », jamais « 3.00 » ; l'unité dans SA colonne, centrée — et « u »
          // quand il n'en a posé aucune (sa demande du 15 septembre 2026).
          ecrireADroite(ctx, quantiteLisible(ligne.quantite), xQte, yMontants, { taille: 9 });
          ecrireCentre(uniteDeLaLigne(ligne.unite), xUnite, yMontants, { taille: 9 });
          // **« À chiffrer » ne se lit plus sur le seul drapeau** — sa capture du
          // 31 août 2026 : ce qui est imprimé fait toujours le total imprimé.
          if (ligneAttendSonPrix({ libelle: ligne.libelle, montant: ligne.montant, aChiffrer: ligne.aChiffrer })) {
            // Ni prix, ni total : il n'y en a pas. Écrire « 0,00 € » serait
            // annoncer un travail gratuit (26 août 2026).
            ecrireADroite(ctx, "à chiffrer", xNet, yMontants, { taille: 9, police: ctx.sansGras });
          } else {
            ecrireADroite(ctx, formatMontant(ligne.prixUnitaire, data.devise), xPrix, yMontants, { taille: 9 });
            // Un travail ajouté sur la facture n'a pas reçu la remise du devis.
            if (remiseCourte && recoitLaRemise(ligne)) ecrireCentre(remiseCourte, xRem, yMontants, { taille: 9 });
            ecrireADroite(ctx, formatMontant(p.net, data.devise), xNet, yMontants, { taille: 9 });
            if (colonnesDeTva) {
              ecrireCentre(tauxCourt(p.taux), xTaux, yMontants, { taille: 9 });
              ecrireADroite(ctx, formatMontant(p.ttc, data.devise), xTtc, yMontants, { taille: 9, police: ctx.sansGras });
            }
          }
        }
      };
      // **La description n'a pas de limite** (sa demande du 8 décembre 2026 :
      // « des patrons vont tout écrire dans une seule case »). Plus haute que
      // ce que la page tient, elle continue sur la suivante ; elle sortait
      // sinon du bas de la feuille, et sa fin était perdue. Le trait ne se
      // pose qu'à sa fin : une ligne sans trait en bas de page continue.
      let yDuMorceau = yDebutLigne;
      let suite = false;
      lignesLibelle.forEach((ligneDePapier, i) => {
        // Sous le dernier texte, la place de son trait ; sous les autres, de
        // quoi ne pas toucher le numéro de page.
        const dessous = i === lignesLibelle.length - 1 ? 30 : 8;
        const plusBas = ligneDePapier.hauteur - 11;
        if (i > 0 && y - plusBas - dessous < plancher()) {
          if (!suite) poserLesMontants();
          consigner(cle, yDuMorceau, suite);
          tableauDeLaPage();
          yDuMorceau = y;
          suite = true;
        }
        poserLaLigne(ctx, ligneDePapier, xDuLibelle, y - plusBas);
        y -= ligneDePapier.hauteur;
        marquerLeBas(y + 5);
      });
      if (!suite) poserLesMontants();
      if (L) {
        // La rangée descend sous son texte et sous ses valeurs, posées sur sa
        // première page ; jamais moins haute que la hauteur qu'il a réglée.
        const bas = Math.min(yDuMorceau + 10 - L.hauteur, y + 5, suite ? Infinity : yMontants - hauteurDesValeurs + 6);
        marquerLeBas(bas);
        y = bas - 10;
      } else {
        y -= 7;
        trait(ctx, y, 0.7, ctx.teintes.traitClair);
        y -= 12;
      }
      consigner(cle, yDuMorceau, suite);
      pageDeLaLignePrecedente = ctx.numeroPage;
    }
  }

  fermerLeCadre();

  // ─── Totaux, calés à droite ─────────────────────────────────────────────
  // Le bloc entier tient sur une seule page : un « Total TTC » séparé de son
  // « Total HT » par un saut de page se lit de travers.
  //
  // **Sauté en entier sur une fiche de chantier.** Écrire « Total TTC : 0,00 € »
  // sur un compte rendu de travaux ferait croire à un travail fait pour rien —
  // c'est la même règle que la fiche client, où un montant absent s'écrit « — »
  // et jamais « 0 € » (`CLAUDE.md` §4).
  if (!options.sansChiffrage) {
  const libelleRemise = libelleReduction(data.reductionPourcent ?? null);
  const avecRemise = libelleRemise !== null && data.reductionMontant != null;

  // **UNE LIGNE DE TVA PAR TAUX, ET LES BASES DESSOUS À GAUCHE** — sa demande
  // du 1er septembre, puis sa planche du 14. La ventilation se DEMANDE à la
  // règle commune : c'est elle qui répartit la remise au prorata et place le
  // centime résiduel (`CLAUDE.md` §3).
  const parTaux = options.sansTva ? [] : papier.parTaux;

  const gaucheTotaux = DROITE - 220;
  // Sous le total, un libellé se plie entre la gauche des totaux et son
  // montant, comme une description dans sa colonne (8 décembre 2026) : le mot
  // d'un quatrième acompte, jusqu'à 60 caractères (20 décembre 2026), ou ce
  // qu'il écrit à un règlement passaient sous le montant, puis hors de la page.
  const styleDoux: Style = { taille: 9, couleur: ctx.teintes.etiquette };
  const apresTotal = (options.apresTotal ?? []).map((ligne) => {
    if (ligne.style === "grand") return { ...ligne, plie: [ligne.libelle] };
    const largeurDuMontant = ctx.sans.widthOfTextAtSize(surLePapier(formatMontant(ligne.montant, data.devise)), 9);
    return { ...ligne, plie: enLignes(ligne.libelle, ctx.sans, 9, DROITE - largeurDuMontant - 12 - gaucheTotaux) };
  });
  const sousLeTotalHt = options.sousLeTotalHt ?? [];
  // Sous le total : les acomptes en plus petit, puis le reste à régler, sous
  // les deux formes du devis.
  const ecrireApresTotal = () => {
    for (const ligne of apresTotal) {
      if (ligne.style === "grand") {
        y -= 4;
        ecrire(ctx, ligne.libelle, gaucheTotaux, y, { taille: 13, police: ctx.serif });
        ecrireADroite(ctx, formatMontant(ligne.montant, data.devise), DROITE, y, { taille: 13, police: ctx.serifGras });
        y -= 18;
      } else {
        const [premier, ...suite] = ligne.plie;
        ecrire(ctx, premier, gaucheTotaux, y, styleDoux);
        ecrireADroite(ctx, formatMontant(ligne.montant, data.devise), DROITE, y, styleDoux);
        suite.forEach((morceau, i) => ecrire(ctx, morceau, gaucheTotaux, y - (i + 1) * 11, styleDoux));
        y -= 16 + suite.length * 11;
      }
    }
  };
  const hauteurApresTotal = apresTotal.reduce((acc, l) => acc + (l.style === "grand" ? 22 : 16 + (l.plie.length - 1) * 11), 0);
  // Le tampon : « Acquittée le … », encadré d'or, comme un tampon posé, sous
  // les totaux de l'une ou l'autre forme.
  const poserLeTampon = () => {
    if (!options.tampon) return;
    const texte = options.tampon.toUpperCase();
    const largeur = largeurEspacee(texte, ctx.sansGras, 7.5, 0.16) + 20;
    ctx.page.drawRectangle({
      x: DROITE - largeur,
      y: y - 6,
      width: largeur,
      height: 18,
      borderColor: ctx.teintes.titrePartie,
      borderWidth: 1,
    });
    ctx.trace.cadres.push({ x: DROITE - largeur, y: y - 6, largeur, hauteur: 18, page: ctx.numeroPage });
    ecrireEspace(ctx, texte, DROITE - largeur + 10, y, 0.16, { taille: 7.5, police: ctx.sansGras, couleur: ctx.teintes.titrePartie });
    y -= 26;
  };
  if (enCases) {
    // ─── Le devis en cases : la case TVA par taux à gauche, les totaux à
    //     droite, sur une bande (sa planche) ─────────────────────────────
    // « Total HT » est la somme des lignes, déjà nettes de la remise : la
    // remise se lit avant lui, comme « Rem. % » avant le total de chaque ligne.
    const valeurDuTotal = (donnee: string | null): string => {
      switch (donnee) {
        case "ht":
          return formatMontant(data.totalHt, data.devise);
        case "remise":
          return avecRemise ? `- ${formatMontant(data.reductionMontant!, data.devise)}` : "";
        case "tva":
          return formatMontant(data.totalTva, data.devise);
        case "ttc":
          return formatMontant(data.totalTtc, data.devise);
        default: {
          const montant = donnee === null ? undefined : enCases.totaux[donnee];
          return montant ? formatMontant(montant, data.devise) : "";
        }
      }
    };
    const valeurDeLaTva = (donnee: string | null, c: (typeof parTaux)[number]): string =>
      donnee === "base"
        ? formatMontant(c.baseHt, data.devise)
        : donnee === "taux"
          ? `${tauxCourt(c.taux)} %`
          : donnee === "montant"
            ? formatMontant(c.tva, data.devise)
            : "";
    const lesTotaux = enCases.tableau.totaux;
    const laTva = enCases.tableau.tva;
    const totaux = grilleEnCases(ctx, "totaux", lesTotaux, [
      lesTotaux.colonnes.map((c) => dansLaCase(valeurDuTotal(c.donnee), ctx.sansGras, 9, c.largeur - 2 * DANS_LA_CASE, true)),
    ]);
    const tva =
      laTva && parTaux.length
        ? grilleEnCases(
            ctx,
            "tva",
            laTva,
            parTaux.map((categorie) =>
              laTva.colonnes.map((c) => dansLaCase(valeurDeLaTva(c.donnee, categorie), ctx.sans, 8, c.largeur - 2 * DANS_LA_CASE, true))
            )
          )
        : null;
    const hauteurDesTotaux =
      2 + Math.max(totaux.hauteur, tva?.hauteur ?? 0) + (apresTotal.length ? 16 + hauteurApresTotal : 22) + (options.tampon ? 26 : 0);
    sauterSiDemande("totaux");
    espacerSiDemande("totaux", hauteurDesTotaux);
    place(hauteurDesTotaux);
    const yDebutTotaux = y;
    const bas = Math.min(totaux.poser(y - 2), tva ? tva.poser(y - 2) : Infinity);
    if (apresTotal.length) {
      y = bas - 16;
      ecrireApresTotal();
      y -= 6;
    } else {
      y = bas - 22;
    }
    poserLeTampon();
    consigner("totaux", yDebutTotaux);
  } else {
    const hauteurBloc =
      (avecRemise ? 74 + 32 : 74) +
      (parTaux.length - 1) * 16 +
      sousLeTotalHt.length * 16 +
      hauteurApresTotal +
      (options.tampon ? 26 : 0);
    sauterSiDemande("totaux");
    espacerSiDemande("totaux", hauteurBloc);
    place(hauteurBloc);
    const yDebutTotaux = y;
    y -= 6;
    const yHautTotaux = y;

    // La ligne « Total HT », brute ou nette : c'est le premier total écrit, en
    // gras — sa planche.
    const ecrireSousLeTotalHt = () => {
      for (const ligne of sousLeTotalHt) {
        ecrire(ctx, ligne.libelle, gaucheTotaux, y, { taille: 9, couleur: ctx.teintes.etiquette });
        ecrireADroite(ctx, formatMontant(ligne.montant, data.devise), DROITE, y, { taille: 9, couleur: ctx.teintes.etiquette });
        y -= 16;
      }
    };

    if (avecRemise) {
      // **Le prix plein d'abord**, puis ce qui a été consenti, puis le net.
      const brut = new Decimal(data.totalHt).plus(new Decimal(data.reductionMontant!)).toFixed(2);
      ecrire(ctx, "Total HT", gaucheTotaux, y, { taille: 9.5, police: ctx.sansGras });
      ecrireADroite(ctx, formatMontant(brut, data.devise), DROITE, y, { taille: 9.5, police: ctx.sansGras });
      y -= 16;
      ecrireSousLeTotalHt();

      // La remise en or : ce qui est consenti se LIT.
      ecrire(ctx, libelleRemise!, gaucheTotaux, y, { taille: 9.5, couleur: ctx.teintes.titrePartie });
      // **Le trait d'union, jamais le « moins » typographique (U+2212)** : WinAnsi
      // ne le connaît pas, et la remise sortirait « ? » (avant la reprise de
      // pdf-lib, `ARCHITECTURE.md` §725, c'était TOUT le devis qui ne se générait plus).
      ecrireADroite(ctx, `- ${formatMontant(data.reductionMontant!, data.devise)}`, DROITE, y, { taille: 9.5, couleur: ctx.teintes.titrePartie });
      y -= 16;

      ecrire(ctx, "Total HT après remise", gaucheTotaux, y, { taille: 9.5, police: ctx.sansGras });
      ecrireADroite(ctx, formatMontant(data.totalHt, data.devise), DROITE, y, { taille: 9.5, police: ctx.sansGras });
      y -= 16;
    } else {
      ecrire(ctx, "Total HT", gaucheTotaux, y, { taille: 9.5, police: ctx.sansGras });
      ecrireADroite(ctx, formatMontant(data.totalHt, data.devise), DROITE, y, { taille: 9.5, police: ctx.sansGras });
      y -= 16;
      ecrireSousLeTotalHt();
    }

    // « TVA 20 % », sans parenthèses — sa planche.
    for (const categorie of parTaux) {
      ecrire(ctx, libelleDeLaTva(categorie.taux), gaucheTotaux, y, { taille: 9.5 });
      ecrireADroite(ctx, formatMontant(categorie.tva, data.devise), DROITE, y, { taille: 9.5 });
      y -= 16;
    }
    y += 2;

    trait(ctx, y, 1.6, ctx.teintes.encre, gaucheTotaux, DROITE);
    y -= 22;

    ecrire(ctx, options.libelleTotalTtc ?? LIBELLE_TOTAL_TTC, gaucheTotaux, y, { taille: 14, police: ctx.serifGras });
    ecrireADroite(ctx, formatMontant(data.totalTtc, data.devise), DROITE, y, {
      taille: 14,
      police: ctx.serifGras,
    });

    // Sous le total : les acomptes en plus petit, à l'encre comme tout le papier
    // (§378), puis le reste à régler ou le net à payer dans la fonte du Total
    // TTC — sa planche du 14 septembre 2026.
    if (apresTotal.length) {
      y -= 20;
      ecrireApresTotal();
      y -= 6;
    } else {
      y -= 22;
    }

    poserLeTampon();
    const yBasTotaux = y;

    // ─── Les bases par taux, à gauche du bloc — BASE HT · TAUX · TVA ────────
    // Le client refait le calcul de SA TVA sans additionner les lignes lui-même.
    if (parTaux.length > 0) {
      const droiteBases = MARGE + 170;
      const enTeteBase: Style = { taille: 7, police: ctx.sansGras, couleur: ctx.teintes.etiquette };
      let yb = yHautTotaux;
      ecrireEspace(ctx, "BASE HT", MARGE, yb, APPROCHE_ETIQUETTE, enTeteBase);
      ecrireEspaceCentre("TAUX", MARGE + 100, yb, enTeteBase);
      ecrireEspaceADroite(ctx, "TVA", droiteBases, yb, APPROCHE_ETIQUETTE, enTeteBase);
      yb -= 6;
      trait(ctx, yb, 0.8, ctx.teintes.encre, MARGE, droiteBases);
      yb -= 13;
      for (const categorie of parTaux) {
        ecrire(ctx, formatMontant(categorie.baseHt, data.devise), MARGE, yb, { taille: 8.5 });
        ecrireCentre(`${tauxCourt(categorie.taux)} %`, MARGE + 100, yb, { taille: 8.5 });
        ecrireADroite(ctx, formatMontant(categorie.tva, data.devise), droiteBases, yb, { taille: 8.5 });
        yb -= 5;
        trait(ctx, yb, 0.5, ctx.teintes.traitClair, MARGE, droiteBases);
        yb -= 12;
      }
    }
    y = yBasTotaux;
    consigner("totaux", yDebutTotaux);
  }
  }

  // ─── Conditions et modalités de paiement ────────────────────────────────
  const etiquetteBloc: Style = { taille: 7.5, police: ctx.sansGras, couleur: ctx.teintes.etiquette };

  // Les blocs supplémentaires — matériel, photos — passent avant les notes :
  // ils décrivent le chantier, là où les notes commentent.
  for (const [rangDuBloc, [intertitre, contenu]] of (options.blocsTexte ?? []).entries()) {
    const lignesBloc = enLignes(contenu, ctx.sans, 9, DROITE - MARGE);
    place(14 + lignesBloc.length * 12);
    const yDebutBloc = y;
    ecrireEspace(ctx, intertitre, MARGE, y, APPROCHE_ETIQUETTE, etiquetteBloc);
    y -= 14;
    for (const l of lignesBloc) {
      ecrire(ctx, l, MARGE, y, { taille: 9 });
      y -= 12;
    }
    y -= 12;
    consigner(`bloc-${rangDuBloc}`, yDebutBloc);
  }

  // Ses notes en maigre, puis les conditions réglées en gras (13 septembre
  // 2026) : deux voix, un seul bloc. Le gras est replié avec SA police, sinon
  // une ligne mesurée en maigre déborde une fois écrite en gras.
  const notesEnGras = options.notesEnGras ?? [];
  if (data.conditionsPaiement || notesEnGras.length) {
    const lignesNotes = data.conditionsPaiement ? enLignes(data.conditionsPaiement, ctx.sans, 9, DROITE - MARGE) : [];
    const lignesGras = notesEnGras.flatMap((phrase) => enLignes(phrase, ctx.sansGras, 9, DROITE - MARGE));
    const hauteurNotes = 14 + (lignesNotes.length + lignesGras.length) * 12;
    sauterSiDemande("notes");
    espacerSiDemande("notes", hauteurNotes);
    place(hauteurNotes);
    const yDebutNotes = y;
    ecrireEspace(ctx, options.titreNotes, MARGE, y, APPROCHE_ETIQUETTE, etiquetteBloc);
    y -= 14;
    for (const l of lignesNotes) {
      ecrire(ctx, l, MARGE, y, { taille: 9 });
      y -= 12;
    }
    for (const l of lignesGras) {
      ecrire(ctx, l, MARGE, y, { taille: 9, police: ctx.sansGras });
      y -= 12;
    }
    y -= 12;
    consigner("notes", yDebutNotes);
  }

  // Les informations — « Pour information, montant de la main d'œuvre TTC :
  // 513,00 € » — en petit, sous les notes : elles renseignent, elles
  // n'engagent pas.
  for (const [rangInfo, info] of (options.informations ?? []).entries()) {
    const lignesInfo = enLignes(info, ctx.sans, 8, DROITE - MARGE);
    place(lignesInfo.length * 11 + 4);
    const yDebutInfo = y;
    for (const l of lignesInfo) {
      ecrire(ctx, l, MARGE, y, { taille: 8, couleur: ctx.teintes.coordonnees });
      y -= 11;
    }
    y -= 4;
    consigner(`information-${rangInfo}`, yDebutInfo);
  }

  // Les modalités de paiement suivent le chiffrage : sur une fiche de chantier,
  // un IBAN sans montant invite à payer une somme que personne n'a écrite.
  //
  // **Le bloc s'affiche aussi sans IBAN dès qu'il y a une consigne**, et c'est
  // voulu : sur une facture, dire à qui libeller le chèque et quoi écrire dans
  // le libellé vaut même quand l'artisan n'a pas rempli ses coordonnées
  // bancaires. Sur un devis, ni l'un ni l'autre n'est fourni — le document ne
  // bouge pas d'un octet.
  const aDesModalites = data.entrepriseIban || data.consignePaiement || data.ordreDuCheque;
  if (aDesModalites && !options.sansChiffrage) {
    // La consigne du libellé fait deux à trois lignes ; les mesurer plutôt que
    // de réserver 38 px en dur, sinon elle déborderait sur le pied de page.
    const lignesConsigne = data.consignePaiement
      ? enLignes(data.consignePaiement, ctx.sans, 9, DROITE - MARGE)
      : [];
    // **38 quand il n'y a que l'IBAN : ce que le bloc prend vraiment**
    // (l'intertitre, puis deux lignes). La formule d'à côté le surestime de
    // 12 points, et `place()` décide d'un saut de page sur ce chiffre : c'est
    // exactement ces points-là qui envoyaient ses modalités seules en page 2
    // (sa capture du 3 novembre 2026).
    const hauteurBloc =
      data.consignePaiement || data.ordreDuCheque
        ? 26 + (data.entrepriseIban ? 24 : 0) + lignesConsigne.length * 12 + (data.ordreDuCheque ? 12 : 0)
        : 38;
    sauterSiDemande("modalites");
    espacerSiDemande("modalites", hauteurBloc);
    place(hauteurBloc);
    const yDebutModalites = y;
    ecrireEspace(ctx, "MODALITÉS DE PAIEMENT", MARGE, y, APPROCHE_ETIQUETTE, etiquetteBloc);
    y -= 14;
    if (data.entrepriseIban) {
      ecrire(ctx, "Paiement par virement bancaire", MARGE, y, { taille: 9 });
      y -= 12;
      ecrire(ctx, `IBAN : ${data.entrepriseIban}`, MARGE, y, { taille: 9 });
      y -= 12;
    }
    for (const l of lignesConsigne) {
      ecrire(ctx, l, MARGE, y, { taille: 9 });
      y -= 12;
    }
    if (data.ordreDuCheque) {
      ecrire(ctx, phraseDuCheque(data.ordreDuCheque), MARGE, y, { taille: 9 });
      y -= 12;
    }
    consigner("modalites", yDebutModalites);
  }

  // ─── Pied : mention légale à gauche, cadre de signature à droite ────────
  // Mot pour mot la mention du modèle du patron : c'est celle qu'il a déjà
  // envoyée à ses clients, et Atlas ne doit pas en dire autre chose.
  // **La décennale et le médiateur s'ajoutent ICI, et nulle part ailleurs**
  // (migration 0094) : le devis et la facture traversent tous deux ce pied, et
  // les composer chacun de son côté aurait fini par en donner deux versions.
  // Chaque mention prend sa propre ligne : collées à la phrase des pénalités,
  // elles s'y perdraient — or elles se cherchent du regard.
  const paragraphes = [
    options.mentionLegale(data),
    ...lignesMentionsObligatoires({
      assureurDecennale: data.entrepriseAssureurDecennale,
      adresseAssureurDecennale: data.entrepriseAdresseAssureurDecennale,
      contratDecennale: data.entrepriseContratDecennale,
      couvertureDecennale: data.entrepriseCouvertureDecennale,
      mediateurNom: data.entrepriseMediateurNom,
      mediateurCoordonnees: data.entrepriseMediateurCoordonnees,
    }),
    // La mention du crédit d'impôt, sous la décennale (migration 0178) : le
    // même pied pour le devis et la facture, une ligne à elle.
    ...(options.servicesALaPersonne ? [options.servicesALaPersonne.mention] : []),
  ];
  const lignesDuPied = paragraphes.flatMap((p) => enLignes(p, ctx.sans, 7.8, 290));

  // **Le pied SUIT la dernière ligne écrite**, à `ECART_SOUS_LE_CONTENU` de
  // son trait : sa demande du 4 novembre 2026, *« que ce soit presque
  // collé »*. Il était ancré au bas de la dernière page, pour que le cadre de
  // signature se cherche toujours au même endroit ; à 20 lignes, cela laissait
  // un trou sous l'IBAN, et c'est ce trou qu'il a vu. S'il ne tient plus
  // au-dessus du numéro de page, `composerDocument` recommence avec un saut
  // (`sautQuiManque`) : rien ne se dessine jamais par-dessus le numéro.
  // Le contenu, c'est ce qui est écrit au-dessus du plancher : ses coordonnées
  // au bas de la page du devis en cases sont dessous, et le pied ne les suit pas.
  const ecritSurLaPage = ctx.trace.textes.filter((t) => t.page === ctx.numeroPage && t.y >= plancher()).map((t) => t.y);
  const derniereLigne = ecritSurLaPage.length ? Math.min(...ecritSurLaPage) : y;
  // **Un filet déjà tiré sous la dernière ligne EST le trait du pied** : sa
  // capture du 7 décembre 2026, sur la feuille de chantier, *« on voit 2
  // traits »*. Sans totaux, rien ne sépare la dernière ligne du tableau du
  // pied, et le filet de la ligne tombait à quatre points de celui du pied. Le
  // pied se pose alors sous ce filet, à la distance de son propre trait.
  const filetSousLeContenu = ctx.trace.traits
    .filter((t) => t.page === ctx.numeroPage && t.y < derniereLigne && t.de === MARGE && t.a === DROITE)
    .reduce<number | null>((bas, t) => (bas === null || t.y < bas ? t.y : bas), null);
  const yPied = (filetSousLeContenu ?? derniereLigne - ECART_SOUS_LE_CONTENU) - 22;
  const signature = options.cadreSignature ? (options.signature ?? null) : null;
  // La légende tient une ligne sous le cadre, la phrase de la signature une de
  // plus : le pied qui déborde se juge sur ce qui s'écrit vraiment.
  const basDuCadre = yPied - 38 - (signature && options.legendeCadre !== null ? 10 : 0);
  const basDuBlocDuPied = Math.min(
    yPied - (lignesDuPied.length - 1) * 10,
    options.cadreSignature ? basDuCadre : Number.POSITIVE_INFINITY
  );
  const basDuPied = basDuBlocDuPied - 3;
  // Ses textes sous les lignes descendent sous le total s'il le faut
  // (`sousLeTotal`) : s'ils n'y tiennent plus au-dessus du numéro de page, le
  // pied déborde, et la recomposition les emmène avec lui à la page suivante.
  const sousLePied = sousLeTotal(textesDuBas.map((t) => boite(t.place)), HAUTEUR - basDuPied);
  const piedDeborde = basDuPied < basPermisDuPied || !sousLePied.tiennent;
  ctx.trace.pied = { page: ctx.numeroPage, haut: yPied + (options.cadreSignature ? 26 : 22), bas: basDuPied };
  if (filetSousLeContenu === null) trait(ctx, yPied + 22, 0.7, ctx.teintes.traitClair);
  lignesDuPied.forEach((l, i) =>
    ecrire(ctx, l, MARGE, yPied - i * 10, { taille: 7.8, couleur: ctx.teintes.legal })
  );

  // Le cadre de signature n'appartient qu'au devis : une facture ne se signe
  // pas, elle se règle. En mettre un inviterait le client à un geste qui n'a
  // aucune valeur, et à croire qu'il lui reste quelque chose à accepter.
  if (options.cadreSignature) {
    const largeurSignature = 180;
    const gaucheSignature = DROITE - largeurSignature;
    ctx.page.drawRectangle({
      x: gaucheSignature,
      y: yPied - 24,
      width: largeurSignature,
      height: 50,
      borderColor: ctx.teintes.traitClair,
      borderWidth: 1,
      borderDashArray: [3, 3],
    });
    ctx.trace.cadres.push({
      x: gaucheSignature,
      y: yPied - 24,
      largeur: largeurSignature,
      hauteur: 50,
      page: ctx.numeroPage,
    });
    const sousLeCadre = [
      ...(options.legendeCadre === null ? [] : [{ texte: options.legendeCadre ?? "Bon pour accord, signature du client", couleur: ctx.teintes.etiquette }]),
      ...(signature ? [{ texte: signature.phrase, couleur: ctx.teintes.legal }] : []),
    ];
    sousLeCadre.forEach(({ texte, couleur }, i) =>
      ecrire(
        ctx,
        texte,
        gaucheSignature + (largeurSignature - ctx.sans.widthOfTextAtSize(texte, 7.8)) / 2,
        yPied - 38 - i * 10,
        { taille: 7.8, couleur }
      )
    );
    if (signature) {
      // Le trait garde ses proportions et tient dans le cadre, à quatre points
      // du bord : déformé, ce ne serait plus sa signature.
      const image = await embarquerImage(ctx.pdfDoc, signature.png, "image/png");
      const echelle = Math.min((largeurSignature - 8) / image.largeur, (50 - 8) / image.hauteur);
      const largeur = image.largeur * echelle;
      const hauteur = image.hauteur * echelle;
      const x = gaucheSignature + (largeurSignature - largeur) / 2;
      const yImage = yPied - 24 + (50 - hauteur) / 2;
      dessinerImage(ctx.page, image, { x, y: yImage, largeur, hauteur });
      ctx.trace.signatures.push({ page: ctx.numeroPage, x, y: yImage, largeur, hauteur });
    }
  }

  // ─── Ses textes sous les lignes, sous le total, sur sa page ─────────────
  // Posés une fois le pied placé : le pied se cale sous la dernière ligne
  // écrite de sa page (`ecritSurLaPage`), et un texte du bas posé avant lui
  // l'aurait attiré tout en bas.
  for (const t of textesDuBas) poserLeTexte(ctx, { ...t, place: { ...t.place, t: t.place.t + sousLePied.decalage } });

  // ─── L'annexe : ses conditions générales, après le bon pour accord ─────────
  // Toujours une page neuve, même s'il restait de la place : le client signe la
  // dernière page du devis, et lit les conditions derrière — comme le dos d'un
  // devis papier. En petit, comme ce genre de texte, et replié par `place` :
  // onze articles font une page, parfois deux.
  for (const annexe of options.annexes ?? []) {
    ctx.genre = annexe.genre;
    y = pageSuivante(ctx);
    ecrireEspace(ctx, annexe.titre, MARGE, y, APPROCHE_ETIQUETTE, etiquetteBloc);
    y -= 18;
    for (const paragraphe of annexe.paragraphes) {
      for (const l of enLignes(paragraphe, ctx.sans, 8.5, DROITE - MARGE)) {
        place(11);
        ecrire(ctx, l, MARGE, y, { taille: 8.5 });
        y -= 11;
      }
      y -= 7;
    }
  }

  // ─── Pagination, seulement s'il y a plusieurs pages ──────────────────────
  // Le modèle n'en porte pas — il tient sur un écran. Un devis papier de deux
  // feuilles, lui, peut en perdre une sans que personne ne s'en aperçoive.
  if (ctx.trace.pages > 1) {
    const pages = ctx.pdfDoc.getPages();
    pages.forEach((page, i) => {
      const numero = `Page ${i + 1} / ${pages.length}`;
      const largeurNumero = ctx.sans.widthOfTextAtSize(numero, TAILLE_DU_NUMERO);
      // Ses coordonnées tiennent le milieu de la ligne : le numéro passe à droite.
      const xNumero = ctx.basDePage ? DROITE - largeurNumero : (LARGEUR - largeurNumero) / 2;
      page.drawText(numero, {
        x: xNumero,
        y: MARGE,
        size: TAILLE_DU_NUMERO,
        font: ctx.sans,
        color: ctx.teintes.legal,
      });
      ctx.trace.textes.push({
        contenu: numero,
        x: xNumero,
        y: MARGE,
        taille: TAILLE_DU_NUMERO,
        page: i + 1,
        // La teinte POSÉE, jamais celle de la palette : c'est la faute que
        // l'en-tête de ce fichier raconte (« la trace disait #ece9e1 pendant
        // que la page se peignait en vert »), et les mentions sont passées à
        // l'encre le 17 septembre 2026.
        couleur: enHexa(ctx.teintes.legal),
        gras: false,
      });
    });
  }

  if (options.filigrane) {
    const mot = options.filigrane;
    const taille = 96;
    const largeurMot = ctx.sans.widthOfTextAtSize(mot, taille);
    // Centré sur la page, à 35° : la diagonale traverse le tableau et les
    // totaux, là où l'œil lit un montant.
    const angle = (35 * Math.PI) / 180;
    const x = LARGEUR / 2 - (Math.cos(angle) * largeurMot) / 2;
    const yMot = HAUTEUR / 2 - (Math.sin(angle) * largeurMot) / 2;
    ctx.pdfDoc.getPages().forEach((page, i) => {
      page.drawText(mot, {
        x,
        y: yMot,
        size: taille,
        font: ctx.sans,
        color: ctx.teintes.titrePartie,
        opacity: 0.12,
        rotate: degrees(35),
      });
      ctx.trace.textes.push({
        contenu: mot,
        x,
        y: yMot,
        taille,
        page: i + 1,
        couleur: enHexa(ctx.teintes.titrePartie),
        gras: false,
      });
    });
  }

  // **La typographie embarquée doit dire la longueur de son programme**, sans
  // quoi un lecteur strict ne charge pas la police et rend une page blanche —
  // ce que le patron a eu trois fois sous les yeux (`polices-embarquees.ts`).
  // `flush` matérialise les polices dans le contexte ; l'entrée se pose donc
  // ici, entre la composition et le scellé.
  // **Après la numérotation** : « Page 2 / 2 » compte le devis, et
  // l'attestation le suit comme l'annexe qu'elle est, telle que l'assureur l'a
  // émise. **Avant le scellé** : elle part protégée avec le reste.
  if (options.attestation && !options.archivable) await joindreLAttestation(pdfDoc, options.attestation);

  await pdfDoc.flush();
  annoncerLaLongueurDesPolices(pdfDoc.context);

  // **Tout ce qui sort d'ici part protégé contre la retouche.** Le devis, la
  // facture, la feuille de chantier : un seul endroit, parce qu'un document
  // oublié ne se verrait pas — c'est chez le client qu'on l'apprendrait, comme
  // le 31 août 2026 (`src/server/pdf/proteger-pdf.ts`).
  const octets = await pdfDoc.save();
  return { pdf: options.archivable ? octets : await protegerContreModification(octets), trace: ctx.trace, piedDeborde };
}

/**
 * Les pages de l'attestation, à la suite du document.
 *
 * Un PDF se recopie page pour page, tel que l'assureur l'a émis. Une photo se
 * pose sur une page A4, entière et à proportion gardée : réduite, jamais
 * agrandie au-delà de la page, pour qu'elle se lise sans se déformer.
 */
async function joindreLAttestation(pdfDoc: PDFDocument, attestation: AttestationDocument): Promise<void> {
  if (attestation.mime === "application/pdf") {
    const source = await PDFDocument.load(attestation.octets, { updateMetadata: false });
    const pages = await pdfDoc.copyPages(source, source.getPageIndices());
    pages.forEach((p) => {
      sansAnnotations(p);
      pdfDoc.addPage(p);
    });
    return;
  }
  const image = await embarquerImage(pdfDoc, attestation.octets, attestation.mime);
  const page = pdfDoc.addPage([LARGEUR, HAUTEUR]);
  const echelle = Math.min((LARGEUR - 2 * MARGE) / image.largeur, (HAUTEUR - 2 * MARGE) / image.hauteur, 1);
  const largeur = image.largeur * echelle;
  const hauteur = image.hauteur * echelle;
  dessinerImage(page, image, { x: (LARGEUR - largeur) / 2, y: (HAUTEUR - hauteur) / 2, largeur, hauteur });
}

/**
 * Le bas du contenu (au-dessus du numéro de page), la marge et la page, pour que
 * les contrôles parlent des mêmes chiffres. Le pied, lui, se lit dans la trace
 * (`trace.pied`) : il suit le contenu et n'a plus de place fixe.
 */
export const PIED_DOCUMENT = { plancher: PLANCHER, marge: MARGE, hauteurPage: HAUTEUR };

/** La palette des pièces, exposée pour qu'un contrôle la constate. */
export const PALETTE_DOCUMENT = PALETTE;
