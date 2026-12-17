import { getFournisseurLLM } from "../providers/llm/fabrique";
import type { Ctx } from "../../repositories/context";
import { getEntreprise, mettreAJourEntreprise } from "../../repositories/entreprises";
import {
  accentLisible,
  couleurNettoyee,
  fondClair,
  normaliserAllure,
  TYPOGRAPHIES,
  type Allure,
} from "@/lib/allure-documents";
import { BORNES, type ConditionsLues } from "@/lib/conditions-documents";
import { EMAIL, TELEPHONE } from "@/lib/coordonnees-dictees";
import { FORMES_DE_SOCIETE } from "@/lib/civilite";
import { citeLaFranchise } from "@/lib/franchise-tva";
import { VOIES } from "@/lib/import-pieces";
import { moyenAccepteLu } from "@/lib/modalites-paiement";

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
 * **Ce que la photo NE rend pas, et pourquoi c'est dit et non caché :**
 *   · **le logo.** Le modèle décrit une image, il ne la découpe pas : on ne
 *     peut pas en tirer un fichier PNG propre. Le logo reste posé à la main.
 *   · **une police non reconnue.** On ne pose une typographie que si le modèle
 *     nomme une famille que le PDF sait embarquer (les cinq de la liste). « Une
 *     serif quelconque » n'est pas une source : la deviner poserait une police
 *     qui n'est pas la sienne, et il ne le verrait qu'à l'impression.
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
  /**
   * Ce que la lecture n'a pas su faire, en français, pour l'écran.
   *
   * **Une liste, et la phrase se compose à l'écriture** (`reprendreAllureLue`,
   * 17 décembre 2026) : ce que l'accent devient dépend du fond qui
   * s'imprimera, et seule l'écriture le connaît (le sien, quand la photo n'en
   * donne pas).
   */
  reserves: readonly string[];
};

export type ResultatAllure =
  | { ok: true; allure: AllureLue }
  | { ok: false; raison: string };

const SYSTEME = `Tu regardes un devis ou une facture d'artisan français, en photo ou en PDF, et tu en décris l'ALLURE, pas le contenu.
Tu réponds UNIQUEMENT par un objet JSON, sans phrase avant ni après, sans balises de code.
Champs attendus :
- fond (string|null) : la couleur de fond de la page, au format "#rrggbb". Le blanc pur vaut "#ffffff".
- accent (string|null) : la couleur des intertitres, filets ou de l'en-tête, au format "#rrggbb".
- police (objet) : { "empattements": true|false|null, "nom": string|null }. "empattements" = true si le texte a des serifs (empattements), false si c'est une linéale. "nom" = le nom de la famille SEULEMENT si tu la reconnais avec certitude, sinon null.
- conditions (objet) : { "validite_jours": number|null, "acompte_pourcent": number|null, "delai_paiement_jours": number|null, "moyens_paiement": string|null, "penalites": true|false|null, "pied": string|null }. "pied" = la mention de bas de page ou la formule de politesse, telle qu'écrite.
Règles ABSOLUES :
- Tu ne DEVINES jamais. Un champ que tu ne lis pas clairement vaut null.
- Tu ne rends NI les lignes, NI les prix, NI le nom du client : seulement l'allure et les conditions.
- "pied" ne porte JAMAIS l'identité de l'entreprise (SIRET, RCS, capital, adresse, téléphone, e-mail) ni une mention de TVA. "moyens_paiement" ne porte JAMAIS d'IBAN, de BIC ni de numéro de compte.
- Les couleurs sont en hexadécimal "#rrggbb". Les pourcentages et durées sont des nombres.`;

const CONSIGNE = "Décris l'allure de ce document et rends l'objet JSON demandé.";

/**
 * Rapproche ce que le modèle dit de la police d'une des typographies connues.
 *
 * **On ne pose une typographie que sur un NOM reconnu.** La liste ne porte que
 * des polices que le PDF sait embarquer ; en désigner une « au genre » (serif
 * ou linéale) reviendrait à choisir sa police à sa place. Non reconnue → `null`,
 * et l'écran le dit : il la choisira à la main.
 */
export function typographieDepuisNom(nom: string | null): string | null {
  if (!nom) return null;
  const propre = nom.toLowerCase().replace(/\s+/g, " ").trim();
  if (propre === "") return null;
  const sansEspace = propre.replace(/\s+/g, "");
  for (const t of TYPOGRAPHIES) {
    if (t.clef === "systeme" || !t.famille) continue;
    const famille = t.famille.toLowerCase();
    if (famille === propre || famille.replace(/\s+/g, "") === sansEspace) return t.clef;
    // « Playfair » pour « Playfair Display », « Garamond » pour « EB Garamond ».
    if (propre.length >= 4 && (famille.includes(propre) || propre.includes(famille))) return t.clef;
  }
  return null;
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
/** Ce que le modèle prend pour un bas de page et qui n'en est pas un. */
const SANS_CONTENU =
  /^(?:page\s*\d+(?:\s*(?:\/|sur)\s*\d+)?|signature(?:\s+du\s+client)?|bon\s+pour\s+accord|lu\s+et\s+approuvé)\s*[.:]?$/i;

const porte = (texte: string, motifs: RegExp[]) => motifs.some((m) => m.test(texte));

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

  const police = (brut.police ?? {}) as Record<string, unknown>;
  const typographie = typographieDepuisNom(chaine(police.nom));
  if (typographie === null) {
    // Reconnue ou non, on le dit : sa police est peut-être hors de la liste des
    // neuf, et alors elle reste à choisir à la main plutôt qu'approchée.
    // **Cinq depuis le 7 septembre 2026**, et le compte se dit : quatre
    // familles ont été retirées à sa demande, et un devis photographié en
    // Playfair tombe maintenant ici. On le DIT plutôt que d’approcher : lui
    // poser la plus ressemblante repeindrait ses documents sur une photo.
    reserves.push("la police n’a pas été reconnue parmi les cinq disponibles, à choisir à la main");
  }

  const c = (brut.conditions ?? {}) as Record<string, unknown>;

  // **L'un des trois choix, ou rien** (sa décision du 18 septembre 2026,
  // `modalites-paiement.ts`) : un IBAN n'est aucun des trois mots, et ne
  // passe donc jamais.
  const moyensEcrits = chaine(c.moyens_paiement);
  const moyensPaiement = moyensEcrits === null ? null : moyenAccepteLu(moyensEcrits);
  if (moyensEcrits !== null && moyensPaiement === null) {
    reserves.push("les moyens de paiement sont à choisir à la main");
  }
  let textePied = chaine(c.pied);
  if (textePied !== null && SANS_CONTENU.test(textePied)) {
    // Rien de perdu : « Page 1 » n'était pas une mention.
    textePied = null;
  } else if (textePied !== null && citeLaFranchise(textePied)) {
    // La franchise se dit par SON réglage de TVA, jamais par une photo.
    textePied = null;
    reserves.push("la mention de TVA n’est pas reprise (elle suit vos réglages de TVA)");
  } else if (textePied !== null && porte(textePied, COORDONNEES)) {
    textePied = null;
    reserves.push("le bas de page n’est pas repris (il portait les coordonnées d’une entreprise)");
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
    textePied,
  };

  // **Le logo se dit toujours**, parce qu'on ne sait pas le reprendre d'une
  // photo : il reste à poser à la main, et il ne faut pas le lui laisser croire.
  reserves.push("le logo n’est pas repris d’une photo, ajoutez-le à la main");

  return {
    ok: true,
    allure: {
      fond,
      accent,
      typographie,
      conditions,
      reserves,
    },
  };
}

/**
 * Photographier, lire l'allure, proposer.
 *
 * **Sans fournisseur de vision, on refuse proprement** — l'écran retombe sur le
 * réglage à la main, qui reste dessous. Un fournisseur peut ne pas porter
 * `lireImage` : c'est un état prévu, pas une panne.
 */
export async function lireAllureDevis(base64: string, mimeType: string): Promise<ResultatAllure> {
  const fournisseur = getFournisseurLLM();
  if (!fournisseur.lireImage) {
    return { ok: false, raison: "La lecture automatique n’est pas disponible ici." };
  }
  const r = await fournisseur.lireImage(SYSTEME, CONSIGNE, { base64, mimeType });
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
 * **L'écriture se déclare dans l'action, pas ici** : `declarerLEcriture` ne
 * vit que dans les fichiers d'action, sans quoi un rendu qui l'appellerait
 * lèverait (`scripts/test-ecritures-declarees.ts`).
 */
export async function reprendreAllureLue(
  ctx: Ctx,
  lue: AllureLue
): Promise<{ repris: string[]; reserve: string | null; allure: Allure }> {
  // **On fusionne : le lu prime, l'existant comble.** Un champ non lu (`null`)
  // ne doit pas écraser ce qu'il avait posé.
  const e = await getEntreprise(ctx);
  const actuelle = normaliserAllure({
    typographie: e?.docTypographie ?? undefined,
    fond: e?.docFond ?? undefined,
    accent: e?.docAccent ?? undefined,
  });
  const fond = lue.fond ?? actuelle.fond;
  const accentVoulu = lue.accent ?? actuelle.accent;
  // **L'accent se mesure contre le fond qui s'imprimera** : celui de la photo,
  // ou le sien quand elle n'en donne pas. Une photo qui n'a lu aucune couleur
  // ne touche pas à la paire qu'il a choisie au nuancier.
  const couleursLues = lue.fond !== null || lue.accent !== null;
  const accent = couleursLues ? accentLisible(accentVoulu, fond) : accentVoulu;
  const allure: Allure = {
    typographie: lue.typographie ?? actuelle.typographie,
    fond,
    accent,
  };

  // **Ce que la photo n'a pas lu (`null`) ne s'ENVOIE pas**, et c'est le dépôt
  // qui garde le reste tel quel (`normaliserConditions`, 14 septembre 2026).
  // L'action de la photo renvoyait les six réglages relus autour de ceux de la
  // photo — et n'avait pas appris la clef née le 13 (0090) : ses conditions
  // générales repartaient à « effacé », plus rien ne s'imprimait au dos du
  // devis. Une relecture ici ne peut que retomber dans cet oubli.
  const cl = lue.conditions;
  const conditions: ConditionsLues = {
    ...(cl.validiteJours !== null ? { validiteJours: cl.validiteJours } : {}),
    ...(cl.acomptePourcent !== null ? { acomptePourcent: cl.acomptePourcent } : {}),
    ...(cl.delaiPaiementJours !== null ? { delaiPaiementJours: cl.delaiPaiementJours } : {}),
    ...(cl.moyensPaiement !== null ? { moyensPaiement: cl.moyensPaiement } : {}),
    ...(cl.rappelerPenalites !== null ? { rappelerPenalites: cl.rappelerPenalites } : {}),
    ...(cl.textePied !== null ? { textePied: cl.textePied } : {}),
  };

  await mettreAJourEntreprise(ctx, { allure, conditions });

  // **On relit la base, jamais ce qu'on vient de demander.** Une couleur mal
  // formée y est retombée sur le défaut, et l'écran doit montrer ce qui
  // s'imprimera, comme les autres actions de l'écran de l'allure
  // (`src/app/reglages/documents/actions.ts`).
  const apres = await getEntreprise(ctx);
  const allureRelue = normaliserAllure({
    typographie: apres?.docTypographie ?? undefined,
    fond: apres?.docFond ?? undefined,
    accent: apres?.docAccent ?? undefined,
  });
  // Ce qui a réellement été repris — pour que l'écran le montre, et ne
  // laisse pas croire qu'il a pris ce que la photo n'a pas vu.
  const repris: string[] = [];
  // Ce qui a été lu, et lui seul : « vos couleurs » quand seul l'accent est
  // pris (le papier ne l'est pas) lui ferait chercher un fond qui n'a pas bougé.
  if (lue.fond !== null && lue.accent !== null) repris.push("vos couleurs");
  else if (lue.fond !== null) repris.push("votre fond de page");
  else if (lue.accent !== null) repris.push("votre couleur d’accent");
  if (lue.typographie !== null) repris.push("votre police");
  const aDesConditions =
    cl.validiteJours !== null ||
    cl.acomptePourcent !== null ||
    cl.delaiPaiementJours !== null ||
    cl.moyensPaiement !== null ||
    cl.rappelerPenalites !== null ||
    cl.textePied !== null;
  if (aDesConditions) repris.push("vos mentions");

  // Les mentions relues ne repartent pas vers l'écran : celui de l'allure ne
  // les montre plus depuis le découpage du 7 septembre, et un retour que
  // personne ne lit finit par mentir — celui-ci ignorait déjà les conditions
  // générales.
  // Les couleurs d'abord, dans l'ordre où la lecture dit le reste.
  const reserves = [
    ...(accent !== accentVoulu ? ["la couleur d’accent est ajustée pour rester lisible"] : []),
    ...lue.reserves,
  ];
  return { repris, reserve: reserves.length === 0 ? null : `${reserves.join(", ")}.`, allure: allureRelue };
}
