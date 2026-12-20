/**
 * L'ALLURE DE SES DOCUMENTS — la typographie, le fond, l'accent, le logo.
 *
 * **Sa demande du 23 août 2026 :** *« il faudrait que l'utilisateur puisse avoir
 * un endroit dédié à la modification de son devis. S'il veut rajouter son logo,
 * changer la typographie, changer le fond de page. »*
 *
 * **Ses quatre décisions, devant la planche `appli/allure-de-mes-devis.html` :**
 *
 *   1. le réglage vit dans « Devis & factures » (sa réponse **B**) ;
 *   2. il porte sur **le devis et la facture SEULEMENT**. La feuille de chantier
 *      et le compte rendu d'entretien gardent l'allure d'aujourd'hui — l'une est
 *      interne, l'autre est une page web, et il n'a demandé ni l'une ni l'autre ;
 *   3. **une dizaine de typographies**, et il les a validées à l'œil ;
 *   4. le fond de page **modifiable** — n'importe quelle couleur —, et
 *      *« les réglages actuels doivent être par défaut »*.
 *
 * **Fonction pure, dans `src/lib/`**, et ce n'est pas un rangement : la même
 * règle sert l'écran des réglages, le rendu du PDF et la revalidation au
 * serveur. Trois implémentations d'un même choix finiraient par diverger, et
 * c'est le client qui recevrait le document mal peint (`CLAUDE.md` §3).
 */

import { contraste, detacher } from "./chartes";
import { couleursDocument } from "./design-tokens";
import { orientationDuJpeg } from "./exif";

/** Une typographie proposée, et le fichier que le PDF embarque. */
export type Typographie = {
  /** L'identifiant écrit en base. Ne change jamais : un réglage l'a peut-être posé. */
  clef: string;
  /** Ce qu'il lit à l'écran. */
  nom: string;
  /** La ligne grise dessous — à quoi elle ressemble, en deux mots. */
  dit: string;
  /**
   * La pile CSS pour l'écran. `null` : celle de l'appareil (le défaut).
   *
   * Elle nomme la famille EN PREMIER, puis un repli du même genre : une police
   * qui n'a pas fini de charger ne doit pas faire sauter la mise en page vers
   * une linéale quand il a choisi des empattements.
   */
  pileCss: string | null;
  /**
   * Le nom de la famille, seul — celui que `@font-face` déclare à l'écran.
   *
   * **Il est écrit à part plutôt que découpé dans `pileCss`.** Une pile s'écrit
   * avec des guillemets quand le nom porte une espace : la découper marcherait
   * pour « Inter » et pas pour « Work Sans », et l'écran retomberait en
   * silence sur la police de l'appareil — ce qui est exactement le mensonge
   * qu'on cherche à éviter.
   */
  famille: string | null;
  /**
   * Les deux fichiers embarqués dans le PDF, dans `src/server/pdf/polices/`.
   * `null` : Times et Helvetica, servies par le format lui-même.
   */
  fichiers: { normal: string; gras: string } | null;
};

/**
 * LES SIX, dans l'ordre où il les voit.
 *
 * **La première est celle d'aujourd'hui**, et c'est la valeur par défaut : sa
 * règle du 23 août. Elle n'embarque rien — c'est ce que ses devis portent
 * depuis toujours, et un réglage neuf ne doit pas changer l'allure de ses
 * documents tant qu'il n'y a pas touché.
 *
 * **Les cinq autres existent en fichier**, et c'est la condition pour figurer
 * ici : une police que le PDF ne pourrait pas embarquer ferait un écran qui
 * ment — il la choisirait, et son client recevrait autre chose.
 *
 * ═══ ELLES ÉTAIENT DIX — 7 septembre 2026, et c'est lui qui l'a demandé ═══
 *
 * *« Pour la typographie tu peux en enlever ou en changer si tu estimes que
 * certaines sont moches et ne servent à rien. »* Quatre sont parties, chacune
 * pour une raison qui se voit sur un devis :
 *
 *   Source Sans, Work Sans  à la taille d'un devis, on ne les distingue pas
 *                           d'Inter — trois linéales neutres, c'est deux de trop
 *   Libre Baskerville       très large : le même devis prend une page de plus
 *   Playfair Display        ses déliés sont des cheveux ; à 9 px dans un
 *                           tableau, imprimés ou faxés, ils disparaissent
 *
 * **Les six qui restent ne se ressemblent pas** : la sienne, une neutre, une
 * ronde, une étroite qui tient plus de lignes, et deux à empattements. Un choix
 * où deux entrées font la même chose n'est pas un choix — c'est une hésitation
 * de plus, sur un écran fait pour des patrons qui n'aiment pas leur téléphone.
 */
export const TYPOGRAPHIES: readonly Typographie[] = [
  {
    clef: "systeme",
    nom: "Celle d'aujourd'hui",
    dit: "Celle de l'appareil",
    pileCss: null,
    famille: null,
    fichiers: null,
  },
  {
    clef: "inter",
    nom: "Inter",
    dit: "Linéale, neutre",
    pileCss: 'Inter, ui-sans-serif, system-ui, sans-serif',
    famille: "Inter",
    fichiers: { normal: "inter-400.ttf", gras: "inter-700.ttf" },
  },
  {
    clef: "lato",
    nom: "Lato",
    dit: "Linéale, ronde",
    pileCss: 'Lato, ui-sans-serif, system-ui, sans-serif',
    famille: "Lato",
    fichiers: { normal: "lato-400.ttf", gras: "lato-700.ttf" },
  },
  {
    clef: "archivo-narrow",
    nom: "Archivo Narrow",
    dit: "Étroite, tient plus de lignes",
    pileCss: '"Archivo Narrow", ui-sans-serif, system-ui, sans-serif',
    famille: "Archivo Narrow",
    fichiers: { normal: "archivo-narrow-400.ttf", gras: "archivo-narrow-700.ttf" },
  },
  {
    clef: "eb-garamond",
    nom: "EB Garamond",
    dit: "Empattements, classique",
    pileCss: '"EB Garamond", ui-serif, Georgia, serif',
    famille: "EB Garamond",
    fichiers: { normal: "eb-garamond-400.ttf", gras: "eb-garamond-700.ttf" },
  },
  {
    clef: "merriweather",
    nom: "Merriweather",
    dit: "Empattements, solide",
    pileCss: 'Merriweather, ui-serif, Georgia, serif',
    famille: "Merriweather",
    fichiers: { normal: "merriweather-400.ttf", gras: "merriweather-700.ttf" },
  },
];

/**
 * SES RÉGLAGES D'AUJOURD'HUI — la valeur par défaut, mot pour mot sa règle.
 *
 * Le crème et l'or sont ceux de ses documents depuis toujours
 * (`design-tokens.ts`), la typographie est celle de l'appareil. Un réglage neuf
 * qui changerait l'allure de ses devis sans qu'il l'ait demandé serait un
 * défaut, pas une fonctionnalité.
 */
export const ALLURE_PAR_DEFAUT = {
  typographie: "systeme",
  // **Repris de `couleursDocument`, jamais retapé.** La première version
  // écrivait « #ece9e1 » ici — une teinte lue sur la maquette, que ses
  // documents n'ont jamais portée. Un réglage neuf, ouvert et refermé sans
  // rien changer, aurait donc repeint tous ses devis. C'est exactement la
  // valeur « provisoire » qui survit et devient un mensonge (`CLAUDE.md`
  // §4 bis). Trouvée par `test-allure-pdf.ts`, en comparant deux devis octet
  // pour octet.
  fond: couleursDocument.papier.toLowerCase(),
  accent: couleursDocument.accent.toLowerCase(),
} as const;

export type Allure = {
  typographie: string;
  fond: string;
  accent: string;
};

/**
 * Une teinte proposée d'un doigt, le nom qu'on lit au-dessus du nuancier, et
 * celui que le sommaire glisse dans sa phrase quand le nom entier y serait
 * trop long. Sans `court`, le sommaire prend le nom.
 */
export type TeinteProposee = { teinte: string; nom: string; court?: string };

/**
 * LES RACCOURCIS DU NUANCIER, NOMMÉS — le premier est toujours le défaut.
 *
 * **Ils vivaient dans l'écran, en tableaux recopiés à la main.** Depuis la
 * planche des Réglages soignés (26 octobre 2026), le nom de la teinte prise
 * s'écrit au-dessus du nuancier, et le sommaire de « Devis & factures » le
 * redit (« Votre logo, le doré ») : deux lecteurs du même nom, donc une seule
 * liste. **La première vient du défaut, jamais d'un hexa retapé**, sans quoi le
 * raccourci « aujourd'hui » finirait par désigner une couleur que ses documents
 * ne portent plus.
 */
export const TEINTES_FOND: readonly TeinteProposee[] = [
  { teinte: ALLURE_PAR_DEFAUT.fond, nom: "Celui d'aujourd'hui" },
  { teinte: "#ffffff", nom: "Blanc" },
  { teinte: "#ece9e1", nom: "Crème" },
  { teinte: "#e8e8e6", nom: "Gris clair" },
];

/**
 * **Le doré EST le défaut de ses documents** (`couleursDocument.accent`). Sa
 * remarque du 7 septembre 2026, *« il manque le doré »*, visait une planche qui
 * l'avait perdu en recopiant les pastilles à la main.
 */
export const TEINTES_ACCENT: readonly TeinteProposee[] = [
  { teinte: ALLURE_PAR_DEFAUT.accent, nom: "Celui d'aujourd'hui, le doré", court: "le doré" },
  { teinte: "#2f3b2f", nom: "Vert pin" },
  { teinte: "#6e2433", nom: "Bordeaux" },
  { teinte: "#1c1c1a", nom: "Noir" },
];

/**
 * LE PLUS FAIBLE CONTRASTE QUE CAUSE PROPOSE LUI-MÊME entre un accent et un fond.
 *
 * **Il se calcule sur les raccourcis, il ne se choisit pas** (17 décembre
 * 2026). La paire la plus faible est le doré d'aujourd'hui sur le gris clair,
 * vers 2,5 pour 1 : un seuil plus haut, les 3 pour 1 de la norme pour un gros
 * titre, foncerait le doré qu'il a gardé sur son propre papier (2,9) ; un
 * seuil plus bas laisserait passer pire que tout ce que l'écran lui offre.
 */
export const CONTRASTE_ACCENT_MINIMAL = Math.min(
  ...TEINTES_FOND.flatMap((f) => TEINTES_ACCENT.map((a) => contraste(a.teinte, f.teinte)))
);

/** La teinte parmi ses raccourcis, ou `null` : il l'a prise au nuancier libre. */
export function teinteProposee(teintes: readonly TeinteProposee[], teinte: string): TeinteProposee | null {
  const voulue = couleurNettoyee(teinte);
  return teintes.find((t) => t.teinte === voulue) ?? null;
}

/**
 * CE QUE DEVIENT UNE POLICE RETIRÉE — la plus proche, jamais le défaut.
 *
 * **Sans cette table, retirer quatre polices le 7 septembre 2026 aurait
 * repeint des documents en silence.** Une entreprise réglée sur « Playfair
 * Display » serait retombée sur `TYPOGRAPHIES[0]` — la police de l'appareil —,
 * c'est-à-dire sur une allure qu'elle n'a pas choisie, sans un mot nulle part.
 * Le plus proche parent conserve l'intention : une serif reste une serif.
 *
 * **Elle ne s'efface pas quand plus personne ne l'emploie** : les factures
 * portent leur allure FIGÉE (migration 0074), et une facture de l'an dernier
 * peut encore nommer Playfair dans dix ans.
 */
const TYPOGRAPHIE_REMPLACEE: Record<string, string> = {
  "source-sans": "inter",
  "work-sans": "inter",
  "libre-baskerville": "merriweather",
  playfair: "eb-garamond",
};

/**
 * La typographie désignée, ou celle d'aujourd'hui si la clef ne dit rien.
 *
 * **Une clef retirée est traduite AVANT d'être cherchée**, jamais ignorée :
 * c'est ce qui fait que le PDF, l'écran et l'aperçu répondent tous les trois la
 * même chose sur un vieux réglage (`normaliserAllure` passe par ici).
 */
export function typographieDe(clef: string | null | undefined): Typographie {
  const voulue = typeof clef === "string" ? (TYPOGRAPHIE_REMPLACEE[clef] ?? clef) : clef;
  return TYPOGRAPHIES.find((t) => t.clef === voulue) ?? TYPOGRAPHIES[0];
}

/**
 * Une couleur écrite `#rrggbb`, en minuscules — ou `null`.
 *
 * **On NORMALISE plutôt que de refuser.** Un nuancier rend `#ECE9E1` sur un
 * navigateur et `#ece9e1` sur un autre ; refuser l'un des deux ferait un
 * réglage qui marche sur son téléphone et pas sur son ordinateur. Ce qui n'est
 * pas une couleur, en revanche, ne rentre pas : la valeur reste celle d'avant.
 */
export function couleurNettoyee(brut: string | null | undefined): string | null {
  if (typeof brut !== "string") return null;
  const t = brut.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(t)) return t;
  // `#abc` est une écriture valide en CSS, et un nuancier peut la rendre.
  if (/^#[0-9a-f]{3}$/.test(t)) return "#" + [...t.slice(1)].map((c) => c + c).join("");
  return null;
}

/**
 * L'allure retenue, quoi qu'on lui passe.
 *
 * **Rien n'est refusé bruyamment : ce qui ne tient pas retombe sur le défaut.**
 * Un document doit toujours pouvoir se peindre — un devis qui refuserait de
 * s'imprimer parce qu'une couleur est mal écrite serait pire que le devis
 * couleur crème d'avant.
 */
export function normaliserAllure(brut: Partial<Allure> | null | undefined): Allure {
  return {
    typographie: typographieDe(brut?.typographie).clef,
    fond: couleurNettoyee(brut?.fond) ?? ALLURE_PAR_DEFAUT.fond,
    accent: couleurNettoyee(brut?.accent) ?? ALLURE_PAR_DEFAUT.accent,
  };
}

/**
 * TROIS COLONNES → UNE ALLURE, OU RIEN.
 *
 * **Écrite une fois, appelée par les deux tables qui portent ces colonnes** :
 * `entreprises` (le réglage vivant, migration 0063) et `factures` (l'aspect figé à
 * l'envoi, migration 0074). La forme est la même ; ce que le `null` SIGNIFIE ne
 * l'est pas, et c'est l'appelant qui le sait :
 *
 *   sur l'entreprise → « il n'a rien réglé » : les documents suivent la charte
 *   sur la facture   → « antérieure à 0074 » : son aspect n'a jamais été relevé
 *
 * Deux lectures écrites séparément auraient fini par ne plus filtrer pareil, et
 * l'écart se serait vu chez le client (`CLAUDE.md` §3).
 */
export function allureDepuisColonnes(e: {
  typographie: string | null;
  fond: string | null;
  accent: string | null;
}): Allure | null {
  if (!e.typographie && !e.fond && !e.accent) return null;
  return normaliserAllure({
    typographie: e.typographie ?? undefined,
    fond: e.fond ?? undefined,
    accent: e.accent ?? undefined,
  });
}

/** Vrai quand l'allure est exactement celle d'aujourd'hui — donc rien à écrire. */
export function estLAllureParDefaut(a: Allure): boolean {
  return (
    a.typographie === ALLURE_PAR_DEFAUT.typographie &&
    a.fond === ALLURE_PAR_DEFAUT.fond &&
    a.accent === ALLURE_PAR_DEFAUT.accent
  );
}

// L'encre douce sert les mentions et les intitulés : elle doit rester lisible
// sur du papier, donc elle s'écarte peu de l'encre pleine.
const ENCRES_SUR_CLAIR = { encre: "#141414", encreDouce: "#4a4a44" } as const;
const ENCRES_SUR_SOMBRE = { encre: "#f5f3ee", encreDouce: "#cfccc4" } as const;

/**
 * L'ENCRE SUIT LE FOND — elle ne se choisit pas.
 *
 * **Il peut mettre n'importe quelle couleur de fond**, c'est sa décision. Un
 * fond sombre avec une encre noire donnerait un devis illisible, et il ne s'en
 * apercevrait qu'à l'impression, chez son client. Lui offrir un second réglage
 * pour l'encre ne ferait que déplacer le piège d'un cran.
 */
export function encreSurFond(fond: string): Readonly<{ encre: string; encreDouce: string }> {
  return fondClair(fond) ? ENCRES_SUR_CLAIR : ENCRES_SUR_SOMBRE;
}

/**
 * Un fond CLAIR : celui où l'encre sombre se lit mieux que la claire.
 *
 * **Mesuré comme tout contraste de Cause** (`contraste`, les chartes), et non
 * plus par une luminosité pesée à part : celle-ci donnait l'encre claire sur un
 * vert vif (contraste 1,4) ou sur un gris moyen, un devis à moitié lisible. Le
 * 17 décembre 2026, une seule mesure pour trois usages : l'encre de ses
 * documents, le sens où l'accent d'une photo se corrige (`accentLisible`), et
 * le papier qu'une photo ne reprend pas (`lire-allure-devis.ts`).
 */
export function fondClair(fond: string): boolean {
  const c = couleurNettoyee(fond) ?? ALLURE_PAR_DEFAUT.fond;
  return contraste(ENCRES_SUR_CLAIR.encre, c) >= contraste(ENCRES_SUR_SOMBRE.encre, c);
}

/**
 * UN ACCENT QUI SE LIT SUR SON FOND — sa teinte gardée, sa clarté seule bougée.
 *
 * **L'accent est une couleur de TEXTE** : sur le devis, il écrit « CLIENT »,
 * « LIEU DES TRAVAUX », la remise, le tampon (`document-commun.ts`,
 * `titrePartie`). Sur 25 documents lus, 13 à 14 accents se perdaient sur leur
 * fond (`docs/essais-photo-reprend-le-logo.md` §5), et ces titres
 * disparaissaient du devis.
 *
 * Il se fonce sur un fond clair, s'éclaircit sur un sombre, par la règle qui
 * décale déjà les signaux des chartes sans changer leur teinte (`detacher`).
 * Un accent assez lisible sort intact, donc aucune paire que l'écran propose
 * ne bouge (`CONTRASTE_ACCENT_MINIMAL`).
 *
 * **Elle ne sert qu'à ce que la photo pose** : au nuancier, il voit l'aperçu
 * de ce qu'il choisit, et c'est sa décision.
 */
export function accentLisible(accent: string, fond: string): string {
  if (contraste(accent, fond) >= CONTRASTE_ACCENT_MINIMAL) return accent;
  return detacher(accent, [fond], CONTRASTE_ACCENT_MINIMAL, fondClair(fond) ? -1 : 1);
}

// **`enComposantes` RETIRÉE LE 5 SEPTEMBRE 2026 — audit de santé.**
//
// Elle disait « les composantes 0→1, ce qu'attend `pdf-lib` », et **le PDF ne
// l'a jamais appelée** : `git grep -w enComposantes` ne rendait que ce fichier.
// `src/server/pdf/document-commun.ts` fait la conversion lui-même, par
// décalages de bits, depuis toujours.
//
// **Ce qui restait n'était donc pas une aide, c'était une seconde source de
// vérité endormie** — celle qu'on aurait fini par brancher un jour, à côté de
// celle qui tourne. La règle du dépôt vaut aussi pour le code que personne
// n'appelle : une même chose écrite deux fois finit par diverger (`CLAUDE.md`
// §3). S'il faut un jour partager cette conversion, elle se prendra dans
// `document-commun.ts`, qui est celle qui a servi.

/**
 * SON LOGO — ce qui est accepté, et pourquoi si peu.
 *
 * **Trois formats, pas plus.** `pdf-lib` ne sait embarquer qu'un PNG ou un
 * JPEG : un SVG, un HEIC de téléphone ou un WebP se choisiraient sans un mot à
 * l'écran, et c'est le devis parti chez le client qui n'aurait pas de logo.
 * Le refus se fait donc au moment de le poser, là où il peut encore en choisir
 * un autre.
 */
export const LOGOS_ACCEPTES = ["image/png", "image/jpeg"] as const;

/**
 * Ce que le choix du logo PROPOSE : les deux formats du devis, et le PDF, que
 * le téléphone convertit en PNG avant l'envoi (`logo-depuis-un-pdf.ts`). Le
 * serveur, lui, ne reçoit toujours que `LOGOS_ACCEPTES`.
 *
 * **Le PDF ouvre aussi « Fichiers » sur Android** (8 décembre 2026) : une
 * liste qui ne porte que des images n'y ouvrait que les photos, et un logo
 * téléchargé de NOVA ou reçu d'un imprimeur restait inatteignable.
 */
export const ACCEPT_LOGO = [...LOGOS_ACCEPTES, "application/pdf"].join(",");

/**
 * Un mégaoctet et demi. Un logo d'artisan pèse quelques dizaines de kilos ;
 * au-delà, c'est une photo prise au téléphone, et elle grossirait chaque devis
 * qu'il envoie — celui-là même que son client télécharge sur son forfait.
 */
export const LOGO_MAX_OCTETS = 1_500_000;

/**
 * UN LOGO COUCHÉ : une photo de téléphone dont les pixels sont rangés de côté,
 * avec le mot EXIF qui dit de la redresser. Le navigateur le lit, le lecteur
 * du PDF non : debout à l'écran, elle partait couchée sur chaque devis, en
 * tête comme en fond (trouvé le 16 décembre 2026, en éprouvant les sortes
 * d'images qu'un artisan choisit). Le téléphone la repeint debout avant de
 * l'envoyer (`logoPret`), et le serveur refuse d'en ranger une.
 */
export function logoCouche(octets: Uint8Array, mime: string): boolean {
  return mime === "image/jpeg" && orientationDuJpeg(octets) !== null;
}

/** Ce que le serveur répond à une photo arrivée couchée, par une autre porte que l'écran. */
export const REFUS_LOGO_COUCHE = "Cette photo se poserait couchée sur le devis. Choisissez-la de nouveau.";

/** Le refus à lui montrer, ou `null` si l'image convient. Dans ses mots. */
export function refusDuLogo(mime: string, octets: number): string | null {
  if (!(LOGOS_ACCEPTES as readonly string[]).includes(mime)) {
    return "Ce format d'image ne s'imprime pas sur un devis. Choisissez un PNG ou un JPEG.";
  }
  if (octets > LOGO_MAX_OCTETS) {
    return "Cette image est trop lourde pour un devis. Prenez-en une de moins de 1,5 Mo.";
  }
  if (octets === 0) return "Cette image est vide.";
  return null;
}

/**
 * LA PLACE DU LOGO, en points PDF — la même pour tous.
 *
 * **Une hauteur fixe, une largeur libre.** Un logo carré et un logo en bandeau
 * n'ont rien à voir : imposer une boîte carrée écraserait le second. On fixe
 * donc ce qui doit s'aligner — la hauteur, contre le nom de l'entreprise — et
 * la largeur suit, jusqu'à une limite au-delà de laquelle le logo mangerait les
 * références du devis, à droite.
 */
export const LOGO_HAUTEUR = 34;
export const LOGO_LARGEUR_MAX = 150;

/** La taille rendue, à proportion gardée. Jamais agrandi au-delà du fichier. */
export function taillePourLogo(largeur: number, hauteur: number): { largeur: number; hauteur: number } {
  if (largeur <= 0 || hauteur <= 0) return { largeur: 0, hauteur: 0 };
  const facteur = Math.min(LOGO_HAUTEUR / hauteur, LOGO_LARGEUR_MAX / largeur);
  return { largeur: largeur * facteur, hauteur: hauteur * facteur };
}
