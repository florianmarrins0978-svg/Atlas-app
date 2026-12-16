import { getFournisseurLLM } from "../providers/llm/fabrique";
import { couleurNettoyee, TYPOGRAPHIES } from "@/lib/allure-documents";
import { FAMILLES_MISE_EN_FORME } from "@/lib/mise-en-forme";
import { BORNES, type ConditionsLues } from "@/lib/conditions-documents";
import { moyenAccepteDepuisLecture } from "@/lib/modalites-paiement";
import { cadreDeLaPage, type CadreDeLaPage } from "@/lib/logo-de-la-photo";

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
 * **L'appel au fournisseur de vision, lui, n'est PAS éprouvé ici** : aucune clé
 * dans cet environnement. Il se prouve sur le banc du patron, avec un vrai
 * devis — comme la dictée. Tant que ce n'est pas fait, ça reste « non vérifié »
 * (`AGENTS.md`).
 */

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
  /** Où est le logo de l'entreprise sur la page, ou `null` : pas de logo, une case vide, rien de lisible. */
  logo: CadreDeLaPage | null;
  /**
   * Où est le fond de page, s'il reprend le dessin du logo ; `null` sinon. Un
   * fond qui porte un AUTRE dessin ne se reprend pas : rien ne le découpe.
   */
  fondDeLaPage: CadreDeLaPage | null;
  /** Ce que la lecture n'a pas su faire, en français, pour l'écran. */
  reserve: string | null;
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
- conditions (objet) : { "validite_jours": number|null, "acompte_pourcent": number|null, "delai_paiement_jours": number|null, "moyens_paiement": string[]|null, "penalites": true|false|null, "pied": string|null }.
  "moyens_paiement" = les moyens acceptés, chacun pris dans cette liste et nulle part ailleurs : "virement", "cheque", "especes", "carte". Jamais un numéro de compte.
  "pied" = la formule de politesse en bas de page, telle qu'écrite, SEULEMENT si elle ne porte aucune coordonnée ni mention légale : ni nom d'entreprise, ni SIRET, ni RCS, ni adresse, ni téléphone, ni e-mail, ni site, ni IBAN, ni BIC, ni numéro de TVA, ni assurance, ni validité, ni paiement, ni pénalités, ni signature, ni « bon pour accord », ni numéro de page. Sinon null.
- logo (objet) : { "etat": "logo"|"emplacement"|"aucun", "cadre": [g,h,d,b]|null }.
  "logo" : l'entreprise qui émet le document a un vrai logo dessiné (un dessin, un symbole, ou son nom écrit en lettrage graphique). "cadre" serre le logo entier, dessin et lettrage compris, sans rien d'autre.
  "emplacement" : il n'y a qu'une case à remplir (« Votre logo ici », « Logo », « Ajouter votre logo », un cadre vide). "cadre" vaut null.
  "aucun" : pas de logo. Le nom de l'entreprise écrit en texte ordinaire n'est pas un logo. Le logo d'un logiciel ou d'un site qui fournit le modèle (« modèle fourni par… ») n'est pas celui de l'entreprise : "aucun".
- fond_de_page (objet) : { "present": true|false, "cadre": [g,h,d,b]|null, "meme_dessin_que_logo": true|false|null }. "present" = true seulement s'il y a une IMAGE pâle (un dessin en filigrane) derrière le texte ou le tableau. Une simple couleur de page n'est pas une image de fond.
Règles ABSOLUES :
- Tu ne DEVINES jamais. Un champ que tu ne lis pas clairement vaut null.
- Tu ne rends NI les lignes, NI les prix, NI le nom du client : seulement l'allure et les conditions.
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
 * Ce qu'un bas de page LU sur une photo devient sur ses devis.
 *
 * **L'identité et le compte n'ont qu'une source : ses réglages.** Mesuré le
 * 16 décembre 2026 (`docs/essais-photo-reprend-le-logo.md`, §5) : malgré la
 * consigne d'alors, le modèle recopiait le bas de page du document, c'est-à-dire
 * le SIRET, l'adresse, le RCS ou l'IBAN de l'entreprise photographiée, 8 fois
 * sur 25. Le texte part tel quel sur chaque devis (`lignesConditionsDevis`) :
 * son client y aurait lu l'identité d'un autre, ou même la sienne figée au jour
 * de la photo, à côté de celle que Cause imprime depuis Réglages. La consigne
 * le demande désormais, et ceci le TIENT, parce qu'un modèle ne s'engage pas.
 *
 * Le doute refuse : un bas de page perdu se retape en dix secondes, un SIRET
 * d'un autre sur un devis signé ne se rattrape pas.
 */
const IDENTITE_OU_MENTION: readonly RegExp[] = [
  /\b(?:siret|siren|rcs|r\.c\.s|capital|ape|naf|iban|bic|swift|rib|tva|t\.v\.a|cgi|sarl|sas|sasu|eurl)\b/i,
  /d[ée]cennale|assurance|assureur|immatricul|dispens[ée]|domicili|bancaire|banque|g[ée]rant|directeur|t[ée]l[ée]phone|\bt[ée]l\b|\bfax\b|\bmobile\b/i,
  /@|\bwww\.|https?:\/\/|\.(?:fr|com|net|org|eu)\b/i,
  // un SIREN, ou le début d'un SIRET
  /\b\d{3}\s?\d{3}\s?\d{3}\b/,
  // un numéro de TVA ou un IBAN français
  /\bFR\s?\d{2}[\s\d]{8,}/i,
  // un téléphone
  /(?:\+33\s?|\b0)[1-9](?:[\s.-]?\d{2}){4}\b/,
  // un code postal suivi d'une ville
  /\b\d{5}\s+\p{Lu}/u,
  // un numéro et une voie
  /\b\d{1,4}\s*(?:bis|ter)?,?\s+(?:rue|avenue|av\.|boulevard|bd|chemin|all[ée]e|place|impasse|route|quai|cours|lotissement|lieu-dit)\b/i,
  // la mention de franchise : elle vient de son régime de TVA, jamais d'une photo
  /\b293\s?b\b/i,
];

/**
 * Ce que son devis imprime DÉJÀ, à sa place et d'après ses réglages : le
 * numéro de page, l'encadré « Bon pour accord », la validité, le délai de
 * paiement, les pénalités, les conditions générales. Recopié en bas de page, il
 * se lirait deux fois, et parfois en se contredisant (30 jours en bas, 60 au
 * dessus). Ces lignes partent sans réserve : rien de ce qu'il attendait n'est
 * perdu, la photo en a lu ce qui compte dans ses propres champs.
 */
const DEJA_SUR_LE_DEVIS =
  /\bpage\s*\d|^\s*\d+\s*\/\s*\d+\s*$|signature|\bsign[ée]|bon pour accord|lu et approuv|cachet|pour l['’]entreprise|valable|validit[ée]|r[èe]glement|payable|pay[ée]e?s?\b|paiement|p[ée]nalit|indemnit|int[ée]r[êe]ts? de retard|conditions g[ée]n[ée]rales|r[ée]serve de propri[ée]t[ée]/i;

export function piedReprenable(pied: string | null): { pied: string | null; refuse: boolean } {
  if (pied === null || DEJA_SUR_LE_DEVIS.test(pied)) return { pied: null, refuse: false };
  if (IDENTITE_OU_MENTION.some((motif) => motif.test(pied))) return { pied: null, refuse: true };
  return { pied, refuse: false };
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

  const fond = couleurNettoyee(chaine(brut.fond));
  const accent = couleurNettoyee(chaine(brut.accent));
  if (fond === null && accent === null) reserves.push("les couleurs n’ont pas pu être lues");

  const police = (brut.police ?? {}) as Record<string, unknown>;
  const typographie = typographieDepuisNom(chaine(police.nom));
  if (typographie === null) {
    // Le modèle a rendu un nom hors de la liste, ou rien : on le DIT, et la
    // sienne reste.
    reserves.push("la police n’a pas été reconnue, à choisir à la main");
  }

  const c = (brut.conditions ?? {}) as Record<string, unknown>;
  const pied = piedReprenable(chaine(c.pied));
  const validiteJours = dansBornes(nombre(c.validite_jours), BORNES.validiteJours);
  const acompteBrut = dansBornes(nombre(c.acompte_pourcent), BORNES.acomptePourcent);
  const delaiPaiementJours = dansBornes(nombre(c.delai_paiement_jours), BORNES.delaiPaiementJours);
  const conditions: ConditionsLues = {
    validiteJours,
    // L'acompte se garde en chaîne, comme la saisie à la main (un « 30 » lu
    // devient « 30 »), pour passer par la même validation que l'écran.
    acomptePourcent: acompteBrut === null ? null : String(acompteBrut),
    delaiPaiementJours,
    // Un choix de SA liste, jamais le texte lu : c'est là que passait l'IBAN.
    moyensPaiement: moyenAccepteDepuisLecture(c.moyens_paiement),
    rappelerPenalites: booleen(c.penalites),
    textePied: pied.pied,
  };
  if (pied.refuse) {
    reserves.push("le bas de page n’est pas repris : coordonnées et mentions légales viennent de vos réglages");
  }

  // **Le logo et son fond : un cadre en millièmes, relu comme ce que l'écran
  // renverra.** Seul un vrai logo en a un ; une case « Votre logo ici » n'en a
  // pas (le banc : gpt-4o l'a prise une fois pour un logo sur l'image brute,
  // jamais sur la page redressée). Le fond ne se reprend que s'il porte le
  // MÊME dessin : c'est le logo découpé qui s'y posera.
  const enMilliemes = (v: unknown) => (Array.isArray(v) ? cadreDeLaPage(v.map((n) => (typeof n === "number" ? n / 1000 : n))) : null);
  const l = (brut.logo ?? {}) as Record<string, unknown>;
  const logo = l.etat === "logo" ? enMilliemes(l.cadre) : null;
  const f = (brut.fond_de_page ?? {}) as Record<string, unknown>;
  const fondDeLaPage = logo && f.present === true && f.meme_dessin_que_logo === true ? enMilliemes(f.cadre) : null;

  // Une phrase, qui commence comme une phrase (la planche).
  const reserve = reserves.join(", ");
  return {
    ok: true,
    allure: {
      fond,
      accent,
      typographie,
      conditions,
      logo,
      fondDeLaPage,
      reserve: reserve === "" ? null : `${reserve.charAt(0).toUpperCase()}${reserve.slice(1)}.`,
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
 * **1 024 jetons, et non les 512 d'un ticket** : la réponse porte désormais le
 * logo et le fond en plus des couleurs et des mentions, et un plafond trop bas
 * la couperait au milieu du JSON, qui ne se relirait plus (`OptionsVision`).
 */
export async function lireAllureDevis(base64: string, mimeType: string): Promise<ResultatAllure> {
  const fournisseur = getFournisseurLLM();
  if (!fournisseur.lireImages) {
    return { ok: false, raison: "La lecture automatique n’est pas disponible ici." };
  }
  const r = await fournisseur.lireImages(SYSTEME, CONSIGNE, [{ base64, mimeType }], { maxTokens: 1024 });
  if (!r.succes) {
    return { ok: false, raison: r.erreur.message };
  }
  return lireReponseAllure(r.texte);
}
