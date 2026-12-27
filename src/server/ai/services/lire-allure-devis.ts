import { getFournisseurLLM } from "../providers/llm/fabrique";
import type { Ctx } from "../../repositories/context";
import { getEntreprise, mettreAJourEntreprise } from "../../repositories/entreprises";
import { reglerUnDocument, sesReglages, type Changement } from "../../repositories/allures-documents";
import { allureAEcrire, avecLaForme, type DocumentHabille } from "@/lib/reglages-du-papier";
import {
  accentLisible,
  couleurNettoyee,
  fondClair,
  normaliserAllure,
  TYPOGRAPHIES,
} from "@/lib/allure-documents";
import { FAMILLES_MISE_EN_FORME } from "@/lib/mise-en-forme";
import { BORNES, type ConditionsLues } from "@/lib/conditions-documents";
import { EMAIL, TELEPHONE } from "@/lib/coordonnees-dictees";
import { FORMES_DE_SOCIETE } from "@/lib/civilite";
import { citeLaFranchise } from "@/lib/franchise-tva";
import { VOIES } from "@/lib/import-pieces";
import { moyenAccepteLu } from "@/lib/modalites-paiement";
import {
  avecLeFondDeLaPhoto,
  avecLesTextesDeLaPhoto,
  cadreEnMilliemes,
  cadresLus,
  objet,
  texteDeLaPhoto,
  type CadreDeLaPage,
  type CadreLu,
  type FondDeLaPhoto,
  type PageMontree,
} from "@/lib/logo-de-la-photo";
import { STYLE_DU_TEXTE_DU_JOUR, TEXTE_LONGUEUR_MAX, TEXTES_AU_PLUS, type PlaceDuTexte, type StyleDuTexte } from "@/lib/places-du-papier";
import { enCapitale } from "@/lib/capitale";
import {
  cadresDeLaLecture,
  formeLue,
  partiesDites,
  situationOrdinaire,
  tableauDeLaLecture,
  type ColonneLue,
  type Partie,
} from "@/lib/tableau-en-cases";
import { mesureDuTexte } from "../../pdf/document-commun";

/**
 * Lire l'ALLURE d'un devis photographié — pour que ses futurs documents lui
 * ressemblent sans qu'il ait à régler logo, police, couleur et conditions à la
 * main.
 *
 * **Sa demande du 25 août 2026 :** *« faut que l'utilisateur puisse prendre la
 * photo de son devis […] pareil pour sa facture »*, après *« on comprend rien,
 * trop compliqué pour modifier »* sur l'écran des documents. Dessiné d'abord
 * (`appli/photographier-mon-devis.html`), tranché ainsi : la photo reprend
 * l'ALLURE (couleurs, police) et les MENTIONS — jamais les lignes ni les prix.
 *
 * **Le logo, depuis le 16 décembre 2026** (sa planche
 * `appli/soignee/photo-reprend-le-logo.html`) : le modèle ne découpe pas une
 * image, il DÉSIGNE où est le logo, et le fond de page qui le reprend. Le
 * téléphone découpe ensuite l'encre autour de ce cadre (`logo-de-la-photo.ts`),
 * et rien ne remplace son logo sans son geste.
 *
 * **Ses phrases, depuis le 27 décembre 2026** (sa planche
 * `appli/soignee/reprendre-son-devis.html`, validée ce jour-là) : chaque
 * phrase que SON devis écrit en plus de ce que tout devis porte (un slogan,
 * une phrase en couleur sous les lignes, une formule de politesse) se pose à
 * sa place sur « Placer mon logo », dans sa couleur, et il la garde ou la
 * retire. Elle remplace le « pied » d'avant, qui n'en prenait qu'une, en bas,
 * et la recopiait dans ses notes.
 *
 * **Ce que la photo NE rend pas, et pourquoi c'est dit et non caché :**
 *   · **une police hors de la liste.** Le modèle choisit la plus proche PARMI
 *     les familles que le PDF sait embarquer (dix-sept depuis le 16 décembre
 *     2026), et seulement elles. Il n'en nommait jamais aucune tant qu'on lui
 *     demandait la certitude (100 réponses sur 100, le banc du 16 décembre) ;
 *     choisir dans une liste fermée, il sait. Ce qu'il voit, il le voit sur
 *     l'aperçu tout de suite, et la change d'un doigt.
 *
 * ## Ce qui est éprouvable ici, et ce qui ne l'est pas
 *
 * `lireReponseAllure` est une fonction PURE : elle prend le texte du modèle et
 * en tire des couleurs, une police et des conditions — ou refuse. Éprouvée sans
 * clé ni réseau (`scripts/test-lecture-allure-devis.ts`), là où vivent les
 * pièges : une couleur mal écrite, une police inventée, un acompte à 300 %.
 *
 * L'appel lui-même a été joué chez OpenAI le 22 décembre 2026, jamais chez
 * Anthropic.
 */

/** Une phrase lue sur la page : ses mots, où elle est, et ce qui se voit de son style. */
export type PhraseLue = {
  valeur: string;
  cadre: CadreDeLaPage;
  /** `#rrggbb`, ou `null` : l'encre du jour. */
  couleur: string | null;
  /** La clef d'une famille connue, ou `null` : celle du document. */
  famille: string | null;
  gras: boolean;
  italique: boolean;
  centree: boolean;
};

/** Ce que la lecture rend : chaque champ peut être `null` — non trouvé se dit. */
export type AllureLue = {
  /** Le fond de page, `#rrggbb`, ou `null`. */
  fond: string | null;
  /** L'accent (intertitres, filets), `#rrggbb`, ou `null`. */
  accent: string | null;
  /** La clef d'une des typographies connues, ou `null` si non reconnue. */
  typographie: string | null;
  /** Les mentions / conditions lues — mêmes champs que la saisie à la main. */
  conditions: ConditionsLues;
  /**
   * Ce que la lecture n'a pas su faire, en français, pour l'écran.
   *
   * **Une liste, et la phrase se compose à l'écriture** (`reprendreAllureLue`,
   * 17 décembre 2026) : ce que l'accent devient dépend du fond qui
   * s'imprimera, et seule l'écriture le connaît (le sien, quand la photo n'en
   * donne pas).
   */
  reserves: readonly string[];
  /** Les mêmes, pour les seules mentions : une photo de facture ne les reprend pas, et n'en dit rien. */
  reservesDesMentions: readonly string[];
  /** Où est le logo de l'entreprise sur la page, ou `null` : pas de logo, une case vide, rien de lisible. */
  logo: CadreDeLaPage | null;
  /**
   * Où est le fond de page, s'il reprend le dessin du logo ; « aucun » quand
   * la page n'en a pas ; `null` sinon. Un fond qui porte un AUTRE dessin ne se
   * reprend pas : rien ne le découpe (`FondDeLaPhoto`).
   */
  fondDeLaPage: FondDeLaPhoto;
  /** Ses phrases, de la plus haute à la plus basse ; aucune : `[]`. */
  phrases: readonly PhraseLue[];
  /**
   * Son devis en cases, partie par partie, ses intitulés tels qu'écrits et
   * leurs largeurs en points ; `null` : pas un tableau (sa planche du
   * 27 décembre 2026, « l'outil comprend que c'est un devis sous format
   * tableau »).
   */
  tableau: Partial<Record<Partie, readonly ColonneLue[]>> | null;
  /**
   * Où est chaque partie de son tableau sur la page, pour l'encadrer comme
   * l'étape « Lu » de sa planche ; une partie sans cadre lisible n'en a pas.
   */
  cadresDuTableau: Partial<Record<Partie, CadreDeLaPage>>;
};

export type ResultatAllure =
  | { ok: true; allure: AllureLue }
  | { ok: false; raison: string };

/**
 * Les familles que la photo peut poser, telles que le modèle les lit : leur nom,
 * et la police de Word dont elles sont la jumelle. Tirées de `TYPOGRAPHIES`,
 * jamais d'une liste à part.
 */
const PROPOSABLES = FAMILLES_MISE_EN_FORME.filter((f) => TYPOGRAPHIES.some((t) => t.clef === f.cle));

export const SYSTEME = `Tu regardes un devis ou une facture d'artisan français, en photo ou en PDF, et tu en décris l'ALLURE, pas le contenu.
Tu réponds UNIQUEMENT par un objet JSON, sans phrase avant ni après, sans balises de code.
Les positions sont des cadres [gauche, haut, droite, bas] en MILLIÈMES de l'image entière, ou de la première page pour un PDF : 0 est le bord gauche ou le bord haut, 1000 le bord droit ou le bord bas.
Champs attendus :
- fond (string|null) : la couleur de fond de la page, au format "#rrggbb". Le blanc pur vaut "#ffffff".
- accent (string|null) : la couleur des intertitres, filets ou de l'en-tête, au format "#rrggbb".
- police (objet) : { "empattements": true|false|null, "nom": string|null }. "empattements" = true si le texte a des serifs (empattements), false si c'est une linéale. "nom" = parmi cette liste et nulle part ailleurs, la famille qui RESSEMBLE le plus au texte courant du document, écrite exactement comme ici : ${PROPOSABLES.map((f) => (f.comme ? `${f.nom} (comme ${f.comme})` : f.nom)).join(", ")}. null seulement si le document n'a pas de texte lisible.
- conditions (objet) : { "validite_jours": number|null, "acompte_pourcent": number|null, "delai_paiement_jours": number|null, "moyens_paiement": string[]|null, "penalites": true|false|null }.
  "moyens_paiement" = les moyens acceptés, chacun pris dans cette liste et nulle part ailleurs : "virement", "cheque", "especes", "carte". Jamais un numéro de compte.
- phrases (liste) : chaque phrase que CE document écrit en plus de ce que tout devis porte, là où il l'écrit, de la plus haute à la plus basse : un slogan, une phrase en couleur sous les lignes, une formule de politesse. Au plus ${TEXTES_AU_PLUS}. Aucune : [].
  Chacune : { "texte": string, "cadre": [g,h,d,b], "couleur": "#rrggbb"|null, "police": string|null, "gras": true|false, "italique": true|false, "centree": true|false }. "texte" tel qu'écrit, ses retours à la ligne compris. "cadre" serre la phrase entière. "police" parmi la même liste que plus haut. "centree" = true si elle est centrée sur la page.
  Une phrase n'est JAMAIS : le nom, l'adresse ou les coordonnées d'une entreprise ou du client, un SIRET, un RCS, un IBAN, un BIC, un numéro ou une mention de TVA, une assurance, le titre ou le numéro du document, une date, une ligne du devis, un prix, un total, un intitulé de colonne, la validité, l'acompte, le paiement, les pénalités, la signature, « bon pour accord », un numéro de page.
- logo (objet) : { "etat": "logo"|"emplacement"|"aucun", "cadre": [g,h,d,b]|null }.
  "logo" : l'entreprise qui émet le document a un vrai logo dessiné (un dessin, un symbole, ou son nom écrit en lettrage graphique). "cadre" serre le logo entier, dessin et lettrage compris, sans rien d'autre.
  "emplacement" : il n'y a qu'une case à remplir (« Votre logo ici », « Logo », « Ajouter votre logo », un cadre vide). "cadre" vaut null.
  "aucun" : pas de logo. Le nom de l'entreprise écrit en texte ordinaire n'est pas un logo. Le logo d'un logiciel ou d'un site qui fournit le modèle (« modèle fourni par… ») n'est pas celui de l'entreprise : "aucun".
- fond_de_page (objet) : { "present": true|false, "cadre": [g,h,d,b]|null, "meme_dessin_que_logo": true|false|null }. "present" = true seulement s'il y a une IMAGE pâle (un dessin en filigrane) derrière le texte ou le tableau. Une simple couleur de page n'est pas une image de fond.
- tableau (objet|null) : null si le document n'est pas un tableau en cases, avec des colonnes tracées. Sinon { "cases": [colonne]|null, "lignes": [colonne], "tva": [colonne]|null, "totaux": [colonne]|null, "cadres": { "cases": [g,h,d,b]|null, "lignes": [g,h,d,b]|null, "tva": [g,h,d,b]|null, "totaux": [g,h,d,b]|null } }.
  "cases" = les cases du haut (numéro, date, référence, code client), "lignes" = les colonnes du tableau des lignes, "tva" = le petit tableau de la TVA par taux s'il y en a un, "totaux" = les cases des totaux. Chacune de gauche à droite.
  Chaque colonne : { "titre": string, "largeur": number }. "titre" = l'intitulé tel qu'écrit, jamais ce que la case contient. "largeur" = sa largeur en millièmes de la largeur de la page.
  "cadres" = le cadre qui serre chaque partie entière, intitulés et dernière rangée compris ; null pour une partie que la page n'a pas.
Règles ABSOLUES :
- Tu ne DEVINES jamais. Un champ que tu ne lis pas clairement vaut null.
- Tu ne rends NI les lignes, NI les prix, NI le nom du client : seulement l'allure, les intitulés du tableau et les conditions.
- "phrases" ne portent JAMAIS l'identité de l'entreprise (SIRET, RCS, capital, adresse, téléphone, e-mail) ni une mention de TVA. "moyens_paiement" ne porte JAMAIS d'IBAN, de BIC ni de numéro de compte.
- Les couleurs sont en hexadécimal "#rrggbb". Les pourcentages et durées sont des nombres.`;

const CONSIGNE = "Décris l'allure de ce document et rends l'objet JSON demandé.";

/**
 * Rapproche ce que le modèle dit de la police d'une des typographies connues.
 *
 * **Le nom exact d'abord, sur toute la liste, puis le partiel.** « Arial »
 * contient le début d'« Arial Narrow » : chercher l'un et l'autre dans l'ordre
 * de la liste rendait l'étroite pour une Arial, et repeignait son devis plus
 * serré que le sien. Un nom de Word mène à sa jumelle (`comme`), puisque c'est
 * ce que la consigne lui montre et ce qu'un modèle désobéissant rendrait.
 *
 * Hors de la liste, `null` : la réserve le dit, et il choisit à la main.
 */
export function typographieDepuisNom(nom: string | null): string | null {
  if (!nom) return null;
  const propre = nom.toLowerCase().replace(/\s+/g, " ").trim();
  if (propre === "") return null;
  const sansEspace = propre.replace(/\s+/g, "");
  const noms = PROPOSABLES.flatMap((f) => [f.nom, f.comme].filter((n): n is string => !!n).map((n) => ({ cle: f.cle, n: n.toLowerCase() })));
  const exact = noms.find(({ n }) => n === propre || n.replace(/\s+/g, "") === sansEspace);
  if (exact) return exact.cle;
  // « Garamond » pour « EB Garamond », « Calibri Light » pour « Calibri ».
  const partiel = noms.find(({ n }) => propre.length >= 4 && (n.includes(propre) || propre.includes(n)));
  return partiel?.cle ?? null;
}

/**
 * CE QUI APPARTIENT À L'ENTREPRISE PHOTOGRAPHIÉE NE SE REPREND PAS.
 *
 * Mesuré le 16 décembre 2026 sur 25 vrais documents, deux modèles
 * (`docs/essais-photo-reprend-le-logo.md` §5) : 8 bas de page rendaient le
 * SIRET, l'adresse ou le RCS du document, 5 « moyens de paiement » un IBAN,
 * dont un complet avec son BIC. L'action de la photo les écrit dans SES
 * réglages sans autre étape : ses devis portaient l'identité d'un autre, et ses
 * clients auraient payé sur le compte d'un autre. La consigne le demande au
 * modèle ; ces règles le garantissent, parce qu'un modèle ne garantit rien.
 */
const COORDONNEES: RegExp[] = [
  /\b(?:siret|siren|rcs|r\.c\.s|capital|ape|naf|tva\s+intra\w*|iban|bic|swift|rib)\b/i,
  /\bn°\s*(?:de\s+)?tva\b/i,
  // Relevés dans les cent réponses du banc du 16 décembre 2026
  // (`docs/lot-photo-reprend-le-logo.md` §4) : un site, l'assurance d'un
  // autre, ses coordonnées bancaires ou son dirigeant, sans aucun numéro.
  /\bwww\.|https?:\/\/|\.(?:fr|com|net|org|eu)\b/i,
  /d[ée]cennale|assurance|assureur|immatricul|dispens[ée]|domicili|bancaire|banque|g[ée]rant|directeur|t[ée]l[ée]phone|\bt[ée]l\b|\bfax\b|\bmobile\b/i,
  // Un SIREN, seul ou en tête d'un SIRET.
  /\b\d{3}\s?\d{3}\s?\d{3}\b/,
  // Un IBAN, groupé par quatre ou d'un bloc ; puis dix chiffres et plus, même
  // espacés : un numéro de compte, et aucune formule de politesse n'en a.
  /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,}/,
  /\d(?:[\s.-]?\d){9,}/,
  // Le téléphone et l'e-mail se reconnaissent comme dans une dictée : une
  // seule règle pour les deux (`coordonnees-dictees.ts`).
  TELEPHONE,
  EMAIL,
  // Un numéro suivi d'une voie, par la liste des voies de l'import des pièces
  // (`import-pieces.ts`). **Pas de `\b` après la voie** : « av. » finit sur un
  // point, et « 12 av. Foch » passait.
  new RegExp(
    `\\b\\d{1,4}\\s*(?:bis|ter)?,?\\s+(?:${VOIES.map((v) => v.replace(/\./g, "\\.")).join("|")})(?=[\\s,]|$)`,
    "i"
  ),
  // Un code postal suivi d'une majuscule. `communeDeLAdresse` ne sert pas
  // ici : faite pour un champ d'adresse, elle rend le dernier morceau après
  // une virgule, et « Merci, à bientôt » y aurait une commune.
  /\b\d{5}\s+[A-ZÀ-Ý]/,
  // Une forme de société (`civilite.ts`), en CAPITALES seulement : dans une
  // phrase, « sa » et « ei » en minuscules sont des mots ordinaires.
  new RegExp(`\\b(?:${FORMES_DE_SOCIETE.map((f) => f.toUpperCase()).join("|")})\\b`),
];
/**
 * Ce que son devis imprime déjà à sa place : le numéro de page, l'encadré de
 * signature, le cachet. Le modèle le prend pour un bas de page ; le banc du 16
 * décembre en a rendu seul (« Page 1/2 », « 1/2 », « Cachet de l'entreprise »)
 * et au milieu d'autre chose (« Devis D202402-2 | Page 1/1 », « A Mention Nom
 * Signature »).
 *
 * **Une seule liste, deux usages.** Une phrase qui ne dit QUE cela tombe sans
 * bruit : rien n'est perdu. Une phrase qui le dit parmi d'autres mots tombe
 * aussi (« Page 1/2 » posé sur la page mentirait), mais elle se dit en
 * réserve : « Merci de votre confiance. Page 1/2 » perdrait sinon sa première
 * phrase en silence, et chaque perte se dit.
 */
const DEJA_IMPRIME = String.raw`page\s*\d+(?:\s*(?:\/|sur)\s*\d+)?|signature(?:\s+du\s+client)?|sign[ée]e?s?|bon\s+pour\s+accord|lu\s+et\s+approuv[ée]e?|cachet(?:\s+de\s+l['’]entreprise)?|pour\s+l['’]entreprise`;
// Un « 1/2 » seul est un numéro de page ; au milieu d'une phrase, c'est une
// demi-journée ou une date : il ne compte que seul.
const SANS_CONTENU = new RegExp(String.raw`^(?:(?:${DEJA_IMPRIME}|\d+\s*\/\s*\d+)\s*[.:|,]?\s*)+$`, "iu");
// Le début d'un mot, accents compris : `\b` ne connaît que l'ASCII, et
// « désignée » y commencerait par « signée ».
const PARLE_DE_CE_QUI_EST_IMPRIME = new RegExp(String.raw`(?<!\p{L})(?:${DEJA_IMPRIME})`, "iu");

const porte = (texte: string, motifs: RegExp[]) => motifs.some((m) => m.test(texte));

/** Pourquoi une phrase lue ne se pose pas : pour une, puis pour plusieurs. */
const REFUS_D_UNE_PHRASE = {
  coordonnees: ["elle portait les coordonnées d’une entreprise", "elles portaient les coordonnées d’une entreprise"],
  imprime: [
    "elle redisait la signature ou le numéro de page, que vos devis impriment déjà",
    "elles redisaient la signature ou le numéro de page, que vos devis impriment déjà",
  ],
  longue: [`elle passait ${TEXTE_LONGUEUR_MAX} caractères`, `elles passaient ${TEXTE_LONGUEUR_MAX} caractères`],
  sansCadre: ["on ne voyait pas où elle était", "on ne voyait pas où elles étaient"],
  deTrop: [`${TEXTES_AU_PLUS} au plus sur la page`, `${TEXTES_AU_PLUS} au plus sur la page`],
  pagePleine: [`vos textes occupent déjà la page, ${TEXTES_AU_PLUS} au plus`, `vos textes occupent déjà la page, ${TEXTES_AU_PLUS} au plus`],
} as const;

/** Une phrase posée ailleurs que sur la photo : glissée par les bornes de la page (`texteDeLaPhoto`). */
const deplacees = (n: number) =>
  n > 1
    ? `${n} phrases ont changé de place (vos documents écrivent déjà à la leur), à glisser sur « Placer mon logo »`
    : "une phrase a changé de place (vos documents écrivent déjà à la sienne), à glisser sur « Placer mon logo »";
type RefusDUnePhrase = keyof typeof REFUS_D_UNE_PHRASE | "franchise";

/**
 * Pourquoi une phrase lue ne se pose pas, ou `null` : elle se pose. Les
 * coordonnées d'un autre et la franchise ne passent jamais (`COORDONNEES`) ;
 * une phrase plus longue que le texte posé n'en tient pas
 * (`TEXTE_LONGUEUR_MAX`), et la couper en changerait le sens.
 */
function refusDUnePhrase(valeur: string): RefusDUnePhrase | null {
  // La franchise se dit par SON réglage de TVA, jamais par une photo.
  if (citeLaFranchise(valeur)) return "franchise";
  if (porte(valeur, COORDONNEES)) return "coordonnees";
  if (PARLE_DE_CE_QUI_EST_IMPRIME.test(valeur)) return "imprime";
  if (valeur.length > TEXTE_LONGUEUR_MAX) return "longue";
  return null;
}

/** « une phrase n’est pas reprise (…) », ou « 2 phrases ne sont pas reprises (…) » ; la TVA se dit d'une phrase à elle. */
function reserveDesPhrases(refus: RefusDUnePhrase, n: number): string {
  if (refus === "franchise") return "la mention de TVA n’est pas reprise (elle suit vos réglages de TVA)";
  const [une, plusieurs] = REFUS_D_UNE_PHRASE[refus];
  return n > 1 ? `${n} phrases ne sont pas reprises (${plusieurs})` : `une phrase n’est pas reprise (${une})`;
}

/**
 * Le texte du modèle, transformé en allure — ou refusé.
 *
 * **Ne réutilise que ce qui est VALIDE.** Une couleur mal écrite ne devient pas
 * une couleur au hasard : elle vaut `null`, et le champ d'avant restera. Un
 * acompte hors bornes tombe. Chaque perte se dit en réserve.
 */
export function lireReponseAllure(texte: string): ResultatAllure {
  const debut = texte.indexOf("{");
  const fin = texte.lastIndexOf("}");
  if (debut === -1 || fin <= debut) {
    return { ok: false, raison: "La lecture n'a rien rendu d'exploitable." };
  }

  let brut: Record<string, unknown>;
  try {
    brut = JSON.parse(texte.slice(debut, fin + 1)) as Record<string, unknown>;
  } catch {
    return { ok: false, raison: "La lecture n'a rien rendu d'exploitable." };
  }

  const chaine = (v: unknown): string | null => {
    if (typeof v !== "string") return null;
    const p = v.trim();
    return p === "" || p.toLowerCase() === "null" ? null : p;
  };
  const nombre = (v: unknown): number | null => {
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v !== "string") return null;
    const p = v.replace(/[^\d,.-]/g, "").replace(",", ".");
    if (p === "" || p === "-" || p === ".") return null;
    const n = Number(p);
    return Number.isFinite(n) ? n : null;
  };
  const booleen = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
  const dansBornes = (n: number | null, b: { min: number; max: number }): number | null =>
    n !== null && n >= b.min && n <= b.max ? n : null;

  const reserves: string[] = [];
  const reservesDesMentions: string[] = [];

  const fondLu = couleurNettoyee(chaine(brut.fond));
  const accent = couleurNettoyee(chaine(brut.accent));
  if (fondLu === null && accent === null) reserves.push("les couleurs n’ont pas pu être lues");
  // **LE PAPIER N'EST PAS UN RÉGLAGE** (17 décembre 2026). Sur 7 photos de
  // papier BLANC, 5 se lisaient crème ou gris (`docs/essais-photo-reprend-le-
  // logo.md` §5) : la lumière teinte la feuille, et la photo repeignait tous
  // ses devis d'une couleur qu'il n'a pas choisie. La photo ne pose donc qu'un
  // fond SOMBRE, celui qui prend l'encre claire (`fondClair`). Un fond clair
  // teinté exprès n'est pas repris non plus, et c'est voulu : une feuille rose
  // pâle et une feuille blanche sous une lampe chaude ont la même couleur sur
  // une photo, et une seule des 26 pages essayées en portait un (indy). Il le
  // choisit au nuancier ; se tromper dans l'autre sens repeindrait tout.
  const fond = fondLu !== null && fondClair(fondLu) ? null : fondLu;

  const police = objet(brut.police);
  const typographie = typographieDepuisNom(chaine(police.nom));
  if (typographie === null) {
    // Le modèle a rendu un nom hors de la liste, ou rien : on le DIT, et la
    // sienne reste.
    reserves.push("la police n’a pas été reconnue, à choisir à la main");
  }

  const c = objet(brut.conditions);

  // **L'un des trois choix, ou rien** (sa décision du 18 septembre 2026,
  // `modalites-paiement.ts`) : un IBAN n'est aucun des trois mots, et ne
  // passe donc jamais.
  // La consigne demande une liste fermée depuis le 16 décembre 2026 ; un
  // modèle qui rend encore une phrase passe par la même règle.
  const moyensEcrits = chaine(
    Array.isArray(c.moyens_paiement) ? c.moyens_paiement.filter((m) => typeof m === "string").join(", ") : c.moyens_paiement
  );
  const moyensPaiement = moyensEcrits === null ? null : moyenAccepteLu(moyensEcrits);
  if (moyensEcrits !== null && moyensPaiement === null) {
    reservesDesMentions.push("les moyens de paiement sont à choisir à la main");
  }
  const validiteJours = dansBornes(nombre(c.validite_jours), BORNES.validiteJours);
  const acompteBrut = dansBornes(nombre(c.acompte_pourcent), BORNES.acomptePourcent);
  const delaiPaiementJours = dansBornes(nombre(c.delai_paiement_jours), BORNES.delaiPaiementJours);
  const conditions: ConditionsLues = {
    validiteJours,
    // L'acompte se garde en chaîne, comme la saisie à la main (un « 30 » lu
    // devient « 30 »), pour passer par la même validation que l'écran.
    acomptePourcent: acompteBrut === null ? null : String(acompteBrut),
    delaiPaiementJours,
    moyensPaiement,
    rappelerPenalites: booleen(c.penalites),
  };
  // **Le logo et son fond : un cadre en millièmes, relu comme ce que l'écran
  // renverra.** Seul un vrai logo en a un ; une case « Votre logo ici » n'en a
  // pas (le banc : gpt-4o l'a prise une fois pour un logo sur l'image brute,
  // jamais sur la page redressée). Le fond ne se reprend que s'il porte le
  // MÊME dessin : c'est le logo découpé qui s'y posera.
  const l = objet(brut.logo);
  const logo = l.etat === "logo" ? cadreEnMilliemes(l.cadre) : null;
  const f = objet(brut.fond_de_page);
  // « aucun » seulement quand il le dit : une réponse muette ne vaut pas une
  // page sans fond, et n'éteint pas le sien. Une page sans fond n'a besoin
  // d'aucun logo pour se dire.
  const fondDeLaPage: FondDeLaPhoto =
    f.present === false ? "aucun" : logo && f.present === true && f.meme_dessin_que_logo === true ? cadreEnMilliemes(f.cadre) : null;

  const tableau = tableauDeLaLecture(brut.tableau);
  const cadresDuTableau = cadresDeLaLecture(brut.tableau, tableau);

  // **Ses phrases, une à une** : chacune passe les mêmes portes, et chaque
  // perte se dit (une seule fois par raison, comptée). Une phrase sans cadre
  // lisible ne se pose pas au hasard.
  const phrases: PhraseLue[] = [];
  const refusees = new Map<RefusDUnePhrase, number>();
  const refuser = (refus: RefusDUnePhrase) => refusees.set(refus, (refusees.get(refus) ?? 0) + 1);
  for (const brute of Array.isArray(brut.phrases) ? brut.phrases : []) {
    const p = objet(brute);
    const valeur = chaine(p.texte);
    // Rien de perdu : « Page 1 » n'était pas une phrase.
    if (valeur === null || SANS_CONTENU.test(valeur)) continue;
    const refus = refusDUnePhrase(valeur);
    const cadre = cadreEnMilliemes(p.cadre);
    if (refus) refuser(refus);
    else if (!cadre) refuser("sansCadre");
    else if (phrases.length >= TEXTES_AU_PLUS) refuser("deTrop");
    else
      phrases.push({
        valeur,
        cadre,
        couleur: couleurNettoyee(chaine(p.couleur)),
        famille: typographieDepuisNom(chaine(p.police)),
        gras: p.gras === true,
        italique: p.italique === true,
        centree: p.centree === true,
      });
  }
  reserves.push(...[...refusees].map(([refus, n]) => reserveDesPhrases(refus, n)));

  return {
    ok: true,
    allure: {
      fond,
      accent,
      typographie,
      conditions,
      reserves,
      reservesDesMentions,
      logo,
      fondDeLaPage,
      phrases,
      tableau,
      cadresDuTableau,
    },
  };
}

/**
 * Photographier, lire l'allure, proposer.
 *
 * **Sans fournisseur de vision, on refuse proprement** — l'écran retombe sur le
 * réglage à la main, qui reste dessous. Un fournisseur peut ne pas porter
 * `lireImages` : c'est un état prévu, pas une panne.
 *
 * **2 048 jetons** : la réponse porte le logo, le fond et jusqu'à six phrases
 * en plus des couleurs et des mentions, et son tableau avec le cadre de chaque
 * partie. Sans les phrases, elle en a pris 164, mesurée le 22 décembre 2026 ;
 * la plus longue qu'elle puisse rendre (six phrases, quatre parties de huit
 * colonnes au plus, leurs quatre cadres) fait 3 500 caractères, soit 1 200
 * jetons à trois caractères le jeton, estimée le 27 décembre 2026 et pas
 * mesurée sur un vrai modèle. Une réponse coupée ne se lit plus du tout : la
 * marge ne coûte que si elle sert.
 */
export async function lireAllureDevis(base64: string, mimeType: string): Promise<ResultatAllure> {
  const fournisseur = getFournisseurLLM();
  if (!fournisseur.lireImages) {
    return { ok: false, raison: "La lecture automatique n’est pas disponible ici." };
  }
  const r = await fournisseur.lireImages(SYSTEME, CONSIGNE, [{ base64, mimeType }], { maxTokens: 2048 });
  if (!r.succes) {
    return { ok: false, raison: r.erreur.message };
  }
  return lireReponseAllure(r.texte);
}

/**
 * Poser dans ses réglages l'allure LUE sur un document, et dire ce qui a été
 * repris. C'est la moitié de « Photographier mon devis » qui touche la base :
 * elle vit ici, et non dans l'action, pour qu'une suite la joue contre une base
 * montée, telle que l'écran l'emploie (`scripts/test-allure-photo-db.ts`).
 *
 * **La photo ne règle que son document** : celle de la facture ne touche pas à
 * l'allure du devis, ni l'inverse. L'allure attend « Valider », comme un
 * réglage à la main.
 *
 * **Ses phrases se posent sur la page de ce document** (`texteDeLaPhoto`),
 * mesurées dans la police que le papier leur donnera, à côté des textes qu'il
 * a déjà : « Placer mon logo » les montre, et chacune se garde ou se retire.
 *
 * **Les mentions ne se reprennent que du devis** (sa réponse du 22 décembre
 * 2026) : elles sont celles de l'entreprise, communes aux deux papiers, et une
 * photo de facture changerait la validité ou l'acompte de ses devis. Elles
 * s'écrivent tout de suite : « Ce qui s'imprime » les montre et les corrige.
 *
 * **L'écriture se déclare dans l'action, pas ici** : `declarerLEcriture` ne
 * vit que dans les fichiers d'action, sans quoi un rendu qui l'appellerait
 * lèverait (`scripts/test-ecritures-declarees.ts`).
 */
export async function reprendreAllureLue(
  ctx: Ctx,
  document: DocumentHabille,
  lue: AllureLue,
  page: PageMontree | null
): Promise<{ repris: string[]; reserve: string | null; changement: Changement; cadres: CadreLu[] }> {
  // **On fusionne : le lu prime, l'existant comble.** Un champ non lu (`null`)
  // ne doit pas écraser ce qu'il avait posé.
  const actuelle = normaliserAllure((await sesReglages(ctx, document)).allure);
  const fond = lue.fond ?? actuelle.fond;
  const accentVoulu = lue.accent ?? actuelle.accent;
  // **L'accent se mesure contre le fond qui s'imprimera** : celui de la photo,
  // ou le sien quand elle n'en donne pas. Une photo qui n'a lu aucune couleur
  // ne touche pas à la paire qu'il a choisie au nuancier.
  const couleursLues = lue.fond !== null || lue.accent !== null;
  const accent = couleursLues ? accentLisible(accentVoulu, fond) : accentVoulu;
  const allure = allureAEcrire({ typographie: lue.typographie ?? actuelle.typographie, fond, accent });

  // **Ce que la photo n'a pas lu (`null`) ne s'ENVOIE pas**, et c'est le dépôt
  // qui garde le reste tel quel (`normaliserConditions`, 14 septembre 2026).
  // L'action de la photo renvoyait les six réglages relus autour de ceux de la
  // photo — et n'avait pas appris la clef née le 13 (0090) : ses conditions
  // générales repartaient à « effacé », plus rien ne s'imprimait au dos du
  // devis. Une relecture ici ne peut que retomber dans cet oubli.
  const conditions: ConditionsLues =
    document === "facture" ? {} : Object.fromEntries(Object.entries(lue.conditions).filter(([, v]) => v !== null));
  const aDesConditions = Object.keys(conditions).length > 0;
  if (aDesConditions) await mettreAJourEntreprise(ctx, { conditions });

  // Chaque phrase, mesurée dans la police que le papier lui donnera : la sienne
  // si la lecture l'a reconnue, sinon celle du document qu'il aura.
  const posees = await Promise.all(
    lue.phrases.map(async (p) => {
      const style: StyleDuTexte = {
        ...STYLE_DU_TEXTE_DU_JOUR,
        valeur: p.valeur,
        famille: p.famille ?? "",
        gras: p.gras,
        italique: p.italique,
        aligne: p.centree ? "centre" : "gauche",
        couleur: p.couleur ?? STYLE_DU_TEXTE_DU_JOUR.couleur,
      };
      return texteDeLaPhoto(style, p.cadre, await mesureDuTexte(style, allure));
    })
  );
  // Le bas de page qu'une photo d'avant le 27 décembre 2026 a rempli de sa
  // phrase : la poser aussi sur la page l'imprimerait deux fois.
  const entreprise = posees.length || lue.tableau ? await getEntreprise(ctx) : null;
  const sonBasDePage = posees.length ? entreprise?.textePiedDocuments : null;
  // **Son tableau devient la forme de son devis, en brouillon** : « Garder la
  // forme Cause » la retire, « Valider » l'imprime. La facture en cases n'est
  // pas dessinée : sa photo ne touche pas à la forme, et la réserve le dit.
  // Lue sous son régime de TVA : en franchise, aucune colonne de TVA ne s'y ajoute.
  const situation = situationOrdinaire(entreprise?.regimeTva);
  const tableauDuDevis = document === "devis" ? lue.tableau : null;
  const forme = tableauDuDevis ? formeLue(tableauDuDevis, situation) : null;
  let phrasesPosees = 0;
  let phrasesDeTrop: PlaceDuTexte[] = [];
  let fondEteint = false;
  const changement = await reglerUnDocument(ctx, document, (r) => {
    const avec = avecLesTextesDeLaPhoto(
      r.places,
      posees.map((p) => p.texte),
      sonBasDePage ? [sonBasDePage] : []
    );
    phrasesPosees = avec.ajoutes;
    phrasesDeTrop = avec.deTrop;
    const page = avecLeFondDeLaPhoto(avec.places, lue.fondDeLaPage);
    fondEteint = page.eteint;
    const lu = { ...r, allure, places: page.places };
    // Une photo sans tableau ne touche pas au sien, comme une photo sans
    // couleur ne touche pas à ses couleurs (`test-allure-photo-db.ts`).
    return forme ? avecLaForme(lu, forme) : lu;
  });
  if (!changement) throw new Error("L'allure lue sur la photo n'a pas été rangée.");

  // Ce qui a réellement été repris — pour que l'écran le montre, et ne
  // laisse pas croire qu'il a pris ce que la photo n'a pas vu.
  const repris: string[] = [];
  // Ce qui a été lu, et lui seul : « vos couleurs » quand seul l'accent est
  // pris (le papier ne l'est pas) lui ferait chercher un fond qui n'a pas bougé.
  if (lue.fond !== null && lue.accent !== null) repris.push("vos couleurs");
  // « couleur de fond » et non « fond de page » : à côté du logo pris d'une
  // photo, « le fond de page » est le logo en filigrane (`AllureClient.tsx`).
  else if (lue.fond !== null) repris.push("votre couleur de fond");
  else if (lue.accent !== null) repris.push("votre couleur d’accent");
  if (lue.typographie !== null) repris.push("votre police");
  if (aDesConditions) repris.push("vos mentions");
  if (phrasesPosees > 0) repris.push(phrasesPosees > 1 ? "vos phrases" : "votre phrase");
  if (fondEteint) repris.push("la page sans fond");
  // Chaque partie de son tableau se nomme une fois : sur son cadre, ou ici.
  const tableauDit = forme && tableauDuDevis ? partiesDites(tableauDuDevis, lue.cadresDuTableau, page !== null) : null;
  if (tableauDit) repris.push(tableauDit.repris);

  // Ce que la lecture a trouvé et que son papier garde, encadré sur la page
  // que son téléphone montre, comme l'étape « Lu » de sa planche : son logo,
  // ses phrases (pas celles que la page pleine refuse), et les parties du
  // tableau que son devis prend (la photo d'une facture n'en prend pas).
  const cadres = page
    ? cadresLus(
        [
          ...(lue.logo ? [{ nom: "Logo", cadre: lue.logo }] : []),
          ...lue.phrases.flatMap((p, i) => (phrasesDeTrop.includes(posees[i]!.texte) ? [] : [{ nom: "Phrase", cadre: p.cadre }])),
          ...(tableauDit ? tableauDit.encadrees : []),
        ],
        page
      )
    : [];

  // Les couleurs d'abord, dans l'ordre où la lecture dit le reste.
  const reserves = [
    ...(accent !== accentVoulu ? ["la couleur d’accent est ajustée pour rester lisible"] : []),
    ...lue.reserves,
    ...(phrasesDeTrop.length > 0 ? [reserveDesPhrases("pagePleine", phrasesDeTrop.length)] : []),
    ...(posees.some((p) => p.deplacee) ? [deplacees(posees.filter((p) => p.deplacee).length)] : []),
    ...(document === "devis" ? lue.reservesDesMentions : []),
    ...(document === "facture" && lue.tableau ? ["le tableau ne se reprend que sur le devis"] : []),
  ];
  // Une phrase, qui commence comme une phrase (la planche du 16 décembre) :
  // l'écran la met à la suite d'une autre.
  const phrase = reserves.join(", ");
  return { repris, reserve: phrase === "" ? null : `${enCapitale(phrase)}.`, changement, cadres };
}
