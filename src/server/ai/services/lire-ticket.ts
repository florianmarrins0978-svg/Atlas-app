import { getFournisseurLLM } from "../providers/llm/fabrique";
import type { ImagePourLecture, ResultatLLM } from "../providers/llm/interface";
import { METIER_ATLAS_COURT } from "../../../lib/metier-atlas";
import { estNatureAchat, tvaDepuisTtc, type NatureAchat } from "@/lib/achat-tva";
import { jourIso } from "@/lib/jour";
import { TAUX_TVA_MAXIMAL } from "@/lib/reduction-devis";
import { lignesImprimees, montantImprime, type LigneImprimee } from "@/lib/ticket-imprime";
import { enCapitale } from "@/lib/capitale";
import { lireObjetJson } from "@/lib/json-du-modele";

/**
 * Lire un ticket de caisse photographié.
 *
 * *Sa demande du 12 août 2026 : « on passe les tickets gazoil devant, il les
 * scanne et les intègre automatiquement ».* Retenu sur maquette
 * (`docs/maquettes/37`), et **jamais « automatiquement » au sens de « sans
 * lui »** : ce que la lecture rend est une PROPOSITION, que l'écran montre et
 * qu'il confirme. Un ticket thermique pâlit, se froisse et sort du fond d'une
 * poche ; la lecture se trompera. Un chiffre faux entré tout seul coûte plus
 * cher que pas de chiffre du tout.
 *
 * ## Ce qui est éprouvable ici, et ce qui ne l'est pas
 *
 * `lireReponseTicket` est une fonction pure : elle prend le texte rendu par le
 * modèle et en tire des champs, ou refuse. Elle est éprouvée sans clé et sans
 * réseau (`scripts/test-lecture-ticket.ts`) — c'est là que vivent les vrais
 * pièges : un modèle qui répond en prose, qui entoure son objet de balises, qui
 * invente un montant négatif, ou qui rend une TVA supérieure au total.
 *
 * L'appel lui-même, plafond compris, se joue contre un serveur qui coupe comme
 * un vrai (`scripts/test-appel-fournisseurs-ia.ts`). Il a été joué le
 * 22 décembre 2026 chez OpenAI avec son ticket de gazole, lu en entier ; chez
 * Anthropic, « pas vérifié » d'ici, faute de clé.
 */

/**
 * **DEUX LECTURES, et le total ne dépend jamais des lignes.**
 *
 * Une seule réponse portait les deux, et sa longueur suivait celle du ticket :
 * coupée ou trop lente, elle emportait le total avec elle (le ticket de gazole
 * du 22 décembre 2026). L'en-tête tient toujours dans la même place, quel que
 * soit le ticket ; les lignes se lisent morceau par morceau, en même temps
 * (`morceaux-a-lire.ts`), et leur nombre ne rallonge plus rien.
 */
const PLACE_DE_LENTETE = 500;

/**
 * La place d'un morceau recopié : environ 27 jetons par ligne d'un ticket
 * (mesuré chez OpenAI), 45 pour celle d'une facture, une page dense comprise.
 */
const PLACE_DES_LIGNES = 4096;

export type TicketLu = {
  fournisseur: string | null;
  /** « AAAA-MM-JJ », ou `null` si la date n'était pas lisible. */
  date: string | null;
  totalTtc: number | null;
  tauxTva: number | null;
  tvaDeductible: number | null;
  /** Ce qu'est l'achat, PROPOSÉ : la puce arrive cochée, il la change d'un
   *  doigt. `null` si la lecture ne sait pas ; aucune puce n'est alors
   *  cochée à sa place. */
  nature: NatureAchat | null;
  /**
   * Chaque ligne imprimée, recopiée dans l'ordre (lot 5 de « Pour mon
   * comptable ») : la pièce réécrite du dossier est le ticket ENTIER, pas un
   * résumé. `null` quand la lecture ne les a pas rendues.
   */
  lignes: LigneImprimee[] | null;
  /**
   * La facture porte la mention « Autoliquidation » (sa planche du 30 novembre
   * 2026) : c'est elle qui fait foi (BOI-TVA-DECLA-10-10-20 § 536), et
   * l'interrupteur de la feuille arrive allumé.
   */
  autoliquidation: boolean;
  /** Ce que la lecture n'a pas su faire, dit en français au patron. */
  reserve: string | null;
};

export type ResultatLecture =
  | { ok: true; ticket: TicketLu }
  | { ok: false; raison: string };

const SYSTEME = `${METIER_ATLAS_COURT}

Tu lis ses tickets de caisse et ses factures d'achat. Quand tu en reçois plusieurs images, ce sont les morceaux d'UN SEUL papier, du haut en bas.
Tu réponds UNIQUEMENT par un objet JSON, sans phrase avant ni après, sans balises de code.`;

const CONSIGNE_DE_LENTETE = `Champs attendus : fournisseur (string|null), date_ecrite (string|null : la date recopiée EXACTEMENT comme elle est imprimée, par exemple "26/10/26"),
date (string|null au format AAAA-MM-JJ),
total_ttc (number|null), taux_tva (number|null, en pour-cent), tva (number|null),
nature (string|null) : "carburant", "materiel", "repas", "hotel", "transport" (train, taxi, avion) ou "autre",
autoliquidation (boolean) : true seulement si le document porte la mention « Autoliquidation » ou cite l'article 283-2 nonies du CGI, sinon false.
Règles :
- Tu ne DEVINES jamais. Un champ illisible vaut null.
- « tva » est le montant de TVA écrit sur le ticket. S'il n'y figure pas, rends null : ne le calcule pas.
- Quand le ticket porte plusieurs taux, « tva » est le total de leurs montants de TVA et « taux_tva » vaut null.
- Les montants sont en euros, en nombre décimal à point (12.34), sans symbole.`;

const CONSIGNE_DES_LIGNES = `Recopie ce papier : CHAQUE ligne imprimée, du haut en bas, sous cette forme exacte :
{"lignes": [{"g": "texte de gauche", "d": "ce qui est à droite, ou null"}]}
Une ligne imprimée, une seule entrée. Un tableau se lit rangée par rangée : « d » est la dernière colonne, « g » toutes celles d'avant, à la suite. Par exemple « REF12 | Vis inox | 2 | 4,50 | 9,00 » s'écrit {"g": "REF12 Vis inox 2 4,50", "d": "9,00"}.
Tu recopies EXACTEMENT ce qui est imprimé, montants compris, tels qu'écrits (« 1,66 EUR A ») : rien de regroupé, même deux lignes identiques, rien de corrigé, rien d'ajouté. Sans aucune ligne imprimée, rends un tableau vide.`;

/**
 * **Le jour de la lecture est dit au modèle.** Le 26 octobre 2026, un ticket
 * du jour a été rangé en « Octobre 2023 » : le modèle ne sait pas quel jour on
 * est, et devant une année sur deux chiffres ou absente, il complétait avec
 * celle de ses souvenirs.
 */
export function consigneDeLecture(aujourdHui: string): string {
  return `Nous sommes le ${aujourdHui}. Une année écrite sur deux chiffres (26) se lit 2026. Un ticket sans année est de l'année en cours, ou de la précédente si son jour et son mois tombent après aujourd'hui. Lis ce ticket et rends l'objet JSON demandé.\n${CONSIGNE_DE_LENTETE}`;
}

/**
 * La date IMPRIMÉE, lue par le code et non par le modèle.
 *
 * *Sa correction du 23 octobre 2026 : « il y a une date sur le ticket, utilise
 * celle-ci ! »*. Le modèle recopie ce qu'il voit ; c'est ici qu'on la lit, au
 * format français jour, mois, année. Une année sur deux chiffres est de ce
 * siècle. Une date qui n'existe pas (31/02) rend `null` : la corriger en
 * silence serait inventer.
 *
 * `undefined` : rien de reconnaissable, on se rabat sur la date du modèle.
 */
export function dateImprimee(ecrite: string): string | null | undefined {
  const m = ecrite.match(/(?<!\d)(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4}|\d{2})(?!\d)/);
  if (!m) return undefined;
  const jour = Number(m[1]);
  const mois = Number(m[2]);
  const annee = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const reel = new Date(Date.UTC(annee, mois - 1, jour));
  if (reel.getUTCFullYear() !== annee || reel.getUTCMonth() !== mois - 1 || reel.getUTCDate() !== jour) return null;
  return `${annee}-${String(mois).padStart(2, "0")}-${String(jour).padStart(2, "0")}`;
}

/**
 * Le plus ancien jour dont la TVA se récupère encore : le 1er janvier d'il y a
 * deux ans (CGI, annexe II, art. 208 : jusqu'au 31 décembre de la deuxième
 * année qui suit). Un ticket plus vieux qu'on scanne aujourd'hui est une
 * lecture fautive bien plus souvent qu'un vrai ticket, et il ne compterait pas.
 */
function premierJourRecuperable(aujourdHui: string): string {
  return `${Number(aujourdHui.slice(0, 4)) - 2}-01-01`;
}

/**
 * Ce qu'un morceau du ticket a donné : ses lignes ; des lignes `douteuses`,
 * trop petites dans l'image pour se garder ; `illisible` quand le modèle a
 * répondu sans pouvoir le recopier ; `panne` quand il n'a pas répondu.
 */
export type MorceauRecopie = unknown[] | { douteuses: unknown[] } | "illisible" | "panne";

/**
 * Le plus de lignes qu'une seule image rend lisibles. Mesuré le 22 décembre
 * 2026 sur la photo entière d'un ticket : quatre lignes sur cinq justes à 60,
 * une sur deux à 70, presque aucune à 90. Une bande en porte une trentaine
 * (`bandes-du-ticket.ts`), une page A4 dense une cinquantaine.
 */
const LIGNES_LISIBLES = 60;

/**
 * Les lignes qu'un morceau a rendues, telles quelles. C'est le TABLEAU qui se lit, pas son enveloppe : un modèle
 * le rend aussi bien seul que dans l'objet demandé (vu le 22 décembre 2026).
 */
export function lignesDuMorceau(reponse: string): MorceauRecopie {
  const tableau = reponse.slice(Math.max(0, reponse.indexOf("[")), reponse.lastIndexOf("]") + 1);
  const lu = lireObjetJson(`{"lignes":${tableau}}`) as { lignes: unknown } | null;
  return lu !== null && Array.isArray(lu.lignes) ? lu.lignes : "illisible";
}

const NE_SE_LIT_PAS = "Ce papier ne se lit pas avec certitude. Reprenez la photo de plus près, ou recopiez les montants.";

/**
 * Ce que le modèle a répondu, transformé en champs — ou refusé.
 *
 * **Quatre défenses, chacune contre un travers observé des modèles :**
 *
 *  1. *Il entoure son objet.* Balises de code, « Voici le résultat : », un mot
 *     d'excuse. On extrait donc le premier objet accoladé plutôt que d'exiger
 *     un JSON nu.
 *  2. *Il rend des chaînes là où on attend des nombres* — « 96,00 € ». On les
 *     accepte et on les convertit, plutôt que de jeter une lecture juste.
 *  3. *Il invente pour faire plaisir.* Une TVA supérieure au total, un montant
 *     négatif, une date de l'an 3000 : refusés, et le champ retombe à `null`.
 *     C'est la règle du dépôt — sans source fiable, on n'écrit pas.
 *
 *  4. *Il répond même quand il n'y voit rien.* Un ticket de 160 lignes pris de
 *     trop loin : 173,78 € rendus pour 4 039,51 € ; un autre, un magasin et un
 *     total entièrement inventés (mesuré le 22 décembre 2026). Le total et les
 *     lignes viennent de deux lectures, et l'une contrôle l'autre : un total
 *     écrit sur aucune ligne n'a pas de source, et rien ne se propose. Sur
 *     vingt-deux papiers remis droits, il y était toujours.
 */
export function lireReponseTicket(entete: string, morceaux: MorceauRecopie[], aujourdHui: string): ResultatLecture {
  const brut = lireObjetJson(entete) as Record<string, unknown> | null;
  if (brut === null) return { ok: false, raison: "La lecture n'a rien rendu d'exploitable." };
  const recopiees = lignesImprimees(morceaux.flatMap((m) => (Array.isArray(m) ? m : typeof m === "object" ? m.douteuses : [])));
  if (recopiees === null && !morceaux.includes("panne")) return { ok: false, raison: NE_SE_LIT_PAS };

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

  const positif = (n: number | null): number | null => (n === null || n < 0 ? null : Math.round(n * 100) / 100);

  const fournisseur = chaine(brut.fournisseur);
  const ecrite = chaine(brut.date_ecrite);
  const imprimee = ecrite === null ? undefined : dateImprimee(ecrite);
  const dateBrute = imprimee === undefined ? chaine(brut.date) : imprimee;
  const dateBienFormee = dateBrute && /^\d{4}-\d{2}-\d{2}$/.test(dateBrute) ? dateBrute : null;
  // Une date doit avoir la forme ET être plausible : un ticket de demain
  // n'existe pas, et un ticket trop vieux pour sa TVA est une année mal lue
  // (« 2023 » pour un ticket du jour). Les deux rangeraient l'achat dans une
  // période que le patron ne consultera jamais.
  const date =
    dateBienFormee && dateBienFormee <= aujourdHui && dateBienFormee >= premierJourRecuperable(aujourdHui)
      ? dateBienFormee
      : null;

  const totalTtc = positif(nombre(brut.total_ttc));
  // Un morceau perdu portait peut-être le total : son absence ne prouve alors rien.
  const toutRecopie = !morceaux.some((m) => typeof m === "string");
  if (totalTtc !== null && toutRecopie && !montantImprime(recopiees ?? [], totalTtc)) return { ok: false, raison: NE_SE_LIT_PAS };
  const tauxBrut = positif(nombre(brut.taux_tva));
  // Un taux de TVA au-delà de la borne de toute case de taux
  // (`TAUX_TVA_MAXIMAL`) n'existe pas ; à 0 non plus, ce serait « pas de
  // TVA », ce que le montant dira mieux.
  const tauxTva = tauxBrut !== null && tauxBrut > 0 && tauxBrut <= TAUX_TVA_MAXIMAL ? tauxBrut : null;
  let tva = positif(nombre(brut.tva));

  const reserves: string[] = [];

  // **Une TVA plus grande que le total est une lecture fautive, pas un cas
  // rare.** La laisser passer ferait grossir le relevé d'un montant imaginaire.
  if (tva !== null && totalTtc !== null && tva > totalTtc) {
    tva = null;
    reserves.push("le montant de TVA lu dépassait le total");
  }

  // Le ticket ne l'affichait pas : on le calcule, et **on le dit**. Le patron
  // doit savoir que ce chiffre-là vient d'un calcul et non de son papier.
  if (tva === null && totalTtc !== null && tauxTva !== null) {
    tva = tvaDepuisTtc(totalTtc, tauxTva);
    if (tva !== null) reserves.push("la TVA n’était pas lisible : elle a été calculée depuis le total et le taux");
  }

  // Un total sans taux ni TVA : souvent un ticket qui n'en écrit aucune (son
  // ticket Uber Eats du 27 octobre 2026). Rien ne s'invente : la feuille
  // s'ouvre sans taux et le note sans TVA (`tvaDuTicket`), et la phrase le dit.
  // **La mention se lit aussi dans les lignes recopiées**, par le code : c'est
  // elle qui fait foi, et un modèle qui l'oublie ne doit pas éteindre
  // l'interrupteur. Le modèle seul ne suffit pas non plus à l'allumer : il
  // doit l'avoir vue écrite.
  // Un morceau perdu les emporte toutes : un ticket recopié à moitié passerait
  // pour le ticket entier dans le dossier.
  const perdues = !morceaux.every(Array.isArray);
  const lignes = perdues ? null : recopiees;
  const mention = /auto[\s-]?liquidation|283[\s-]*2[\s-]*nonies/i;
  const autoliquidation = brut.autoliquidation === true || (recopiees ?? []).some((l) => mention.test(`${l.gauche} ${l.droite ?? ""}`));
  // Une facture autoliquidée n'a pas de TVA, et c'est voulu : rien à en dire.
  if (autoliquidation) {
    // rien : la TVA due se calcule sur la feuille, au taux qu'il choisit.
  } else if (tva === null && totalTtc !== null && tauxTva === null) {
    reserves.push("aucun taux de TVA n’a été lu : sans TVA écrite, l’achat se note sans TVA");
  } else if (tva === null) reserves.push("le montant de TVA n’a pas pu être lu");
  if (perdues) reserves.push("ses lignes n’ont pas pu être recopiées");
  if (fournisseur === null) reserves.push("le nom du fournisseur n’a pas pu être lu");
  if (date === null) reserves.push(dateBienFormee ? "la date lue ne tenait pas debout" : "la date n’a pas pu être lue");

  return {
    ok: true,
    ticket: {
      fournisseur,
      date,
      totalTtc,
      tauxTva,
      tvaDeductible: tva,
      // Une nature hors de la liste est une invention : elle retombe à null,
      // et il choisit lui-même.
      nature: estNatureAchat(chaine(brut.nature)) ? (chaine(brut.nature) as NatureAchat) : null,
      lignes,
      autoliquidation,
      reserve: reserves.length === 0 ? null : `${enCapitale(reserves.join(", "))}. Vérifiez avant d’ajouter.`,
    },
  };
}

/**
 * Photographier, lire, proposer.
 *
 * **Sans fournisseur de vision, on refuse proprement** — l'écran retombe alors
 * sur la saisie à la main, ce qui est un parcours entier et non une panne. Un
 * fournisseur peut ne pas porter `lireImages` : c'est un état prévu.
 */
export async function lireTicket(morceaux: ImagePourLecture[]): Promise<ResultatLecture> {
  const fournisseur = getFournisseurLLM();
  if (!fournisseur.lireImages) {
    return { ok: false, raison: "La lecture automatique n’est pas disponible ici." };
  }
  const lire = fournisseur.lireImages.bind(fournisseur);
  const aujourdHui = jourIso(new Date());
  const [entete, ...lignes] = await Promise.all([
    lire(SYSTEME, consigneDeLecture(aujourdHui), morceaux, { maxTokens: PLACE_DE_LENTETE }),
    ...morceaux.map((m) => lire(SYSTEME, CONSIGNE_DES_LIGNES, [m], { maxTokens: PLACE_DES_LIGNES })),
  ]);
  // Le message du fournisseur est repris tel quel : « clé refusée » et
  // « quota dépassé » ne se réparent pas de la même façon, et une seule
  // phrase pour les deux ferait chercher au mauvais endroit.
  if (!entete.succes) return { ok: false, raison: entete.erreur.message };
  return lireReponseTicket(entete.texte, morceaux.map((m, i) => ceQueRend(m, lignes[i]!)), aujourdHui);
}

/**
 * Ce que vaut la recopie d'un morceau. **Un PDF se lit toujours net** : sa page
 * coupée est une page trop longue, et le total lu reste bon. **Une image qui ne
 * se recopie pas jusqu'au bout est une image où le modèle invente** : 194 lignes
 * écrites sur un ticket qui en a 116, deux de justes (22 décembre 2026).
 */
function ceQueRend(m: ImagePourLecture, l: ResultatLLM): MorceauRecopie {
  const image = m.mimeType !== "application/pdf";
  if (!l.succes) return image && (l.erreur.type === "reponse_coupee" || l.erreur.type === "timeout") ? "illisible" : "panne";
  const lues = lignesDuMorceau(l.texte);
  return image && Array.isArray(lues) && lues.length > LIGNES_LISIBLES ? { douteuses: lues } : lues;
}
