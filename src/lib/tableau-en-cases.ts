import { nombreAccorde } from "./accord";
import { sansTva } from "./franchise-tva";
import { cadreEnMilliemes, objet, type CadreDeLaPage } from "./logo-de-la-photo";
import { LIBELLE_TOTAL_A_PAYER } from "./lignes-du-papier";
import { LARGEUR_PAGE, MARGE_PAGE, type Alignement } from "./places-du-papier";
import { normaliserPourRecherche } from "./recherche-client";
import { libelleReduction } from "./reduction-devis";
import type { DocumentHabille } from "./reglages-du-papier";

/**
 * LE TABLEAU EN CASES : la seconde forme du devis, à côté de la forme Cause.
 *
 * Sa planche validée le 27 décembre 2026 (`appli/soignee/reprendre-son-devis.html`,
 * « Faut pouvoir les supprimer les colonne si on veux ensuite oui tu peux coder
 * ça ») : quand le devis qu'il donne à l'appli est en cases, l'appli lui
 * propose son tableau à elle, **avec les colonnes lues sur le sien** :
 * intitulés tels qu'écrits, largeurs, et chacun rangé sous une donnée de
 * l'appli. Il réécrit un intitulé, choisit ce qu'une colonne montre, en retire,
 * en ajoute, tire les traits, règle les hauteurs, retire la case TVA par taux.
 *
 * **Quatre parties** : les cases du haut (numéro, date…), les lignes, la case
 * TVA par taux, les totaux. Chacune a ses colonnes et sa hauteur ; sa place
 * sur la page est celle de l'appli, sa largeur celle qu'il a lue, constante :
 * un trait tiré prend à la voisine ce qu'il donne à l'autre.
 *
 * **Une donnée se range par une règle, jamais par l'IA seule** (`rangerLIntitule`) :
 * un intitulé qui ne se range sous rien devient une case vide, jamais une
 * donnée devinée.
 *
 * **Ce qu'un devis doit porter ne se retire pas** (`obligatoires`), et la
 * page imprimée le porte toujours (`colonnesImprimees`) : la loi et ses
 * réglages (franchise, remise) décident de ce qui s'imprime, comme sur la
 * forme Cause.
 *
 * **La facture a le sien** (sa réponse du 28 décembre 2026 devant
 * `appli/soignee/la-facture-en-cases.html` : *« Pour la facture faut mettre à
 * la fois la A et la B »*) : le tableau du devis repris (`formeDeLaFacture`),
 * ou le sien, réglé à part ou lu sur sa photo. Les lignes et la case TVA sont
 * les mêmes ; ses cases et ses totaux disent ce qu'une facture porte
 * (l'échéance, la date des travaux, le net à payer).
 *
 * Les mesures sont en points de la page, comme `places-du-papier.ts`.
 */

export const PARTIES = ["cases", "lignes", "tva", "totaux"] as const;
export type Partie = (typeof PARTIES)[number];

/** Une donnée de l'appli : sa clé, ce que la feuille en dit, l'intitulé de l'appli. */
type Donnee = { cle: string; nom: string; titre: string };

/** Les lignes, les mêmes sur le devis et sur la facture. */
const DONNEES_DES_LIGNES: readonly Donnee[] = [
    { cle: "reference", nom: "La référence", titre: "Réf." },
    { cle: "designation", nom: "La désignation", titre: "Désignation" },
    { cle: "quantite", nom: "La quantité", titre: "Qté" },
    { cle: "unite", nom: "L’unité", titre: "Unité" },
    { cle: "pu", nom: "Le prix unitaire HT", titre: "P.U. HT" },
    { cle: "remise", nom: "La remise", titre: "Rem. %" },
    { cle: "montant", nom: "Le total HT", titre: "Total HT" },
    { cle: "tva", nom: "Le taux de TVA", titre: "TVA %" },
    { cle: "ttc", nom: "Le total TTC", titre: "Total TTC" },
];

const DONNEES_DE_LA_TVA: readonly Donnee[] = [
  { cle: "base", nom: "La base HT", titre: "Base HT" },
  { cle: "taux", nom: "Le taux", titre: "Taux" },
  { cle: "montant", nom: "La TVA", titre: "TVA" },
];

/** Les totaux que les deux portent, avant ce qui n'est qu'à l'un. */
const TOTAUX_DES_DEUX: readonly Donnee[] = [
  { cle: "ht", nom: "Le total HT", titre: "Total HT" },
  { cle: "remise", nom: "La remise", titre: "Remise" },
  { cle: "mo", nom: "Dont main d’œuvre HT", titre: "Dont main d’œuvre" },
  { cle: "tva", nom: "La TVA", titre: "TVA" },
  { cle: "ttc", nom: "Le total TTC", titre: "Total TTC" },
];

/**
 * Ce que chaque partie peut montrer, dans l'ordre de la feuille, sur le devis
 * et sur la facture. Le titre est celui que « Remettre » rend, et celui d'une
 * colonne ajoutée. Une clé dit la même chose partout où elle est.
 */
export const DONNEES: Readonly<Record<DocumentHabille, Readonly<Record<Partie, readonly Donnee[]>>>> = {
  devis: {
    cases: [
      { cle: "numero", nom: "Le numéro", titre: "Numéro" },
      { cle: "date", nom: "La date", titre: "Date" },
      { cle: "validite", nom: "La validité", titre: "Validité" },
      { cle: "debut", nom: "Le début des travaux", titre: "Début des travaux" },
      { cle: "duree", nom: "La durée estimée", titre: "Durée estimée" },
      { cle: "titre", nom: "Le titre du devis", titre: "Objet" },
    ],
    lignes: DONNEES_DES_LIGNES,
    tva: DONNEES_DE_LA_TVA,
    totaux: [...TOTAUX_DES_DEUX, { cle: "acompte", nom: "L’acompte demandé", titre: "Acompte" }],
  },
  facture: {
    cases: [
      { cle: "numero", nom: "Le numéro", titre: "Numéro" },
      { cle: "date", nom: "La date", titre: "Date" },
      { cle: "echeance", nom: "L’échéance", titre: "Échéance" },
      { cle: "travaux", nom: "La date des travaux", titre: "Date des travaux" },
      { cle: "devis", nom: "Le numéro du devis", titre: "Devis" },
      { cle: "operations", nom: "Ce que vous facturez", titre: "Opérations" },
      { cle: "titre", nom: "Le titre de la facture", titre: "Objet" },
    ],
    lignes: DONNEES_DES_LIGNES,
    tva: DONNEES_DE_LA_TVA,
    totaux: [
      ...TOTAUX_DES_DEUX,
      { cle: "acompte", nom: "Les acomptes reçus", titre: "Acompte" },
      { cle: "net", nom: "Le net à payer", titre: "Net à payer" },
    ],
  },
};

export type Colonne = {
  /** L'intitulé imprimé, tel qu'il l'a lu ou réécrit. */
  titre: string;
  /** La clé d'une donnée de sa partie, ou `null` : une case vide. */
  donnee: string | null;
  /** En points. */
  largeur: number;
};

export type PartieReglee = { hauteur: number; colonnes: Colonne[] };

export type FormeEnCases = {
  cases: PartieReglee;
  lignes: PartieReglee;
  /** Retirée, elle garde ses colonnes : « Remettre la case TVA » les rend. */
  tva: PartieReglee & { retiree: boolean };
  totaux: PartieReglee;
};

/** Ce qui, chez lui, décide de ce qu'un devis ou une facture doit porter et de ce qui s'imprime. */
export type Situation = {
  /** Le devis, ou la facture : leurs cases et leurs totaux ne sont pas les mêmes. */
  document: DocumentHabille;
  /** Franchise en base : ni TVA ni TTC nulle part (BOI-TVA-DECLA-40-10-20). */
  franchise: boolean;
  /** Aucune TVA due par lui : la franchise, ou l'autoliquidation. */
  sansTva: boolean;
  /** Le devis accorde une remise : elle se lit, sur les lignes et aux totaux. */
  remise: boolean;
  /** Le devis nomme sa main d'œuvre (migration 0090) : elle se lit aux totaux. */
  mainDoeuvre: boolean;
  /**
   * La facture dit ce qu'elle facture (`MOTS_DES_OPERATIONS`), qu'une facture
   * Cause écrit dans ses références : sa case est obligatoire, comme le numéro.
   * Une facture d'avant n'en a pas, et le devis jamais.
   */
  operations: boolean;
};

/**
 * Un devis, ou une facture, ordinaire de l'entreprise : sans remise, ni main
 * d'œuvre, ni autoliquidation, sous son régime de TVA. Ce que ses écrans de
 * réglage montrent et ce que la photo range ; la pièce, elle, imprime sa
 * situation à elle (`devis-pdf.ts`, `facture-pdf.ts`).
 */
export function situationOrdinaire(regimeTva: "assujettie" | "franchise" | null | undefined, document: DocumentHabille): Situation {
  const franchise = sansTva({ autoliquidation: false, regimeTva });
  // Une facture neuve dit toujours ce qu'elle facture : elle attend sa réponse
  // pour partir (`categorieDeLaFacture`).
  return { document, franchise, sansTva: franchise, remise: false, mainDoeuvre: false, operations: document === "facture" };
}

/**
 * La situation d'une pièce qui part, devis ou facture, par une seule règle :
 * sa TVA, la remise qu'elle accorde et la main d'œuvre qu'elle nomme.
 */
export function situationDeLaPiece(
  document: DocumentHabille,
  p: { franchise: boolean; sansTva: boolean; reductionPourcent: string | null; mainDoeuvre: boolean; operations: boolean }
): Situation {
  return {
    document,
    franchise: p.franchise,
    sansTva: p.sansTva,
    remise: libelleReduction(p.reductionPourcent) !== null,
    mainDoeuvre: p.mainDoeuvre,
    operations: document === "facture" && p.operations,
  };
}

/** Ce que les règles de la forme lisent de sa situation : ce qu'elle doit porter. */
type CeQuIlPorte = Pick<Situation, "sansTva" | "document" | "operations">;

/** Une colonne plus étroite ne tient plus un chiffre : celle de la planche. */
export const LARGEUR_MIN = 22;
/** Une colonne ajoutée prend au plus cette largeur à la plus large. */
export const LARGEUR_AJOUTEE = 56;
export const LARGEUR_UTILE = LARGEUR_PAGE - 2 * MARGE_PAGE;
/** Entre la case TVA, à gauche, et les totaux, à droite, sur la même bande. */
export const ECART_DES_PARTIES = 12;

/** Ses hauteurs, en points : celle de l'appli, et ce que le doigt peut en faire. */
export const HAUTEURS: Readonly<Record<Partie, { defaut: number; min: number; max: number }>> = {
  cases: { defaut: 20, min: 14, max: 40 },
  lignes: { defaut: 14, min: 10, max: 26 },
  tva: { defaut: 16, min: 12, max: 30 },
  totaux: { defaut: 24, min: 18, max: 44 },
};

/** Au-delà, les colonnes ne tiennent plus à leur largeur minimum, ou la page se lit mal. */
export const COLONNES_AU_PLUS: Readonly<Record<Partie, number>> = { cases: 6, lignes: 10, tva: 4, totaux: 6 };

/**
 * Ce qu'un devis ou une facture doit porter : la dernière colonne qui le
 * montre ne se retire pas, ne change pas de donnée, et la page imprimée
 * l'ajoute s'il manque. Le numéro et la date ; sur le devis, le début des
 * travaux (L111-1, ce que la forme Cause imprime toujours) ; le décompte de
 * chaque ligne en quantité et en prix, les totaux ; en franchise, ni TVA ni
 * TTC (sa A du 6 décembre 2026) ; sur la facture, le net à payer, que sa forme
 * Cause imprime toujours, et ce qu'elle facture quand elle le dit, que la forme
 * Cause écrit dans ses références (« Opérations »). L'échéance et la date des travaux, la forme Cause ne
 * les imprime que quand la facture les connaît : leur colonne se retire. La
 * case TVA par taux n'a rien d'obligatoire : la TVA est dans les totaux.
 */
export function obligatoires(partie: Partie, s: CeQuIlPorte): readonly string[] {
  switch (partie) {
    case "cases":
      return s.document === "devis" ? ["numero", "date", "debut"] : s.operations ? ["numero", "date", "operations"] : ["numero", "date"];
    case "lignes":
      return ["designation", "quantite", "pu", "montant"];
    case "tva":
      return [];
    case "totaux": {
      const totaux = s.sansTva ? ["ht", "ttc"] : ["ht", "tva", "ttc"];
      return s.document === "facture" ? [...totaux, "net"] : totaux;
    }
  }
}

/**
 * Ranger un intitulé lu sous une donnée de l'appli : la PREMIÈRE règle qui le
 * reconnaît gagne, d'où leur ordre (« Prix unitaire » avant « Unité »,
 * « Montant TTC » avant « Montant », « Prix total HT » au total et non au prix
 * unitaire, « Dont main d'œuvre HT » avant « HT »). Rien ne le reconnaît :
 * `null`, une case vide.
 */
const NUMERO: [RegExp, string] = [/\bnum|^n[°o]?\b|\bn°/, "numero"];
const DATE: [RegExp, string] = [/\bdate\b/, "date"];
const TITRE: [RegExp, string] = [/\bobjet\b|\btitre\b|\bchantier\b/, "titre"];

const REGLES_DES_LIGNES: readonly [RegExp, string][] = [
    [/^ref\b|\breference\b|\bcode article\b/, "reference"],
    [/\bdesign|\blibelle|\bdescription\b|\bprestation/, "designation"],
    [/^qt|\bquantit/, "quantite"],
    [/\bremise\b|^rem\b/, "remise"],
    [/\bttc\b/, "ttc"],
    [/\bmontant\b|\btotal\b|^ht$/, "montant"],
    [/^px\b|\bprix\b|^p u\b|\bunitaire\b/, "pu"],
    [/^unit|^u$/, "unite"],
    [/\btva\b|\btaux\b/, "tva"],
];

const REGLES_DE_LA_TVA: readonly [RegExp, string][] = [
  [/\bbase\b|\bht\b/, "base"],
  [/\btaux\b|%/, "taux"],
  [/\btva\b|\bmontant\b/, "montant"],
];

const REGLES: Readonly<Record<DocumentHabille, Readonly<Record<Partie, readonly [RegExp, string][]>>>> = {
  devis: {
    cases: [
      [/\bvalid|\bexpir/, "validite"],
      [/\bdebut\b/, "debut"],
      [/\bduree\b|\bdelai\b/, "duree"],
      NUMERO,
      DATE,
      TITRE,
    ],
    lignes: REGLES_DES_LIGNES,
    tva: REGLES_DE_LA_TVA,
    totaux: [
      [/\bacompte/, "acompte"],
      [/\bremise\b/, "remise"],
      [/\bmain\b/, "mo"],
      [/\bttc\b|\bnet\b|\ba payer\b/, "ttc"],
      [/\btva\b/, "tva"],
      [/\bht\b|\btotal\b/, "ht"],
    ],
  },
  // « Date d'échéance » et « Date des travaux » avant « Date », « Devis n° »
  // avant « N° » ; « Net à payer » et « Reste dû » au net, que la facture
  // seule porte. « Date de l'opération » dit le jour où elle a été faite, la
  // date des travaux : avant « Opérations », qui dit ce qu'elle facture.
  facture: {
    cases: [
      [/\becheance\b|\bpayable\b|\bexigib/, "echeance"],
      [/\btravaux\b|\bintervention\b|\bexecution\b|\brealis|\bdate (de l |des )operations?\b/, "travaux"],
      [/\bdevis\b/, "devis"],
      [/\boperations?\b/, "operations"],
      NUMERO,
      DATE,
      TITRE,
    ],
    lignes: REGLES_DES_LIGNES,
    tva: REGLES_DE_LA_TVA,
    totaux: [
      [/\bacompte|\bdeja (regle|verse|paye)|\bverse/, "acompte"],
      [/\bnet\b|\ba payer\b|\breste\b|\bsolde\b/, "net"],
      [/\bremise\b/, "remise"],
      [/\bmain\b/, "mo"],
      [/\bttc\b/, "ttc"],
      [/\btva\b/, "tva"],
      [/\bht\b|\btotal\b/, "ht"],
    ],
  },
};

/**
 * Ce qui parle d'un autre que le devis ou la facture : « N° client », « Numéro
 * de TVA », « Réf. commande » ne sont ni son numéro ni sa référence. Jamais une
 * donnée devinée (en tête) : la case reste vide, et il la règle.
 */
// La normalisation garde « ° » : « N° TVA » se lit « n° tva ».
const D_UN_AUTRE = /\bclient|\bsiret\b|\bsiren\b|\btva intra|\bnumero (de )?tva\b|\bn[°o]?\s*tva\b|\bcommande\b/;

export function rangerLIntitule(partie: Partie, titre: string, document: DocumentHabille): string | null {
  const mots = normaliserPourRecherche(titre);
  if (!mots) return null;
  if (partie === "cases" && D_UN_AUTRE.test(mots)) return null;
  return REGLES[document][partie].find(([regle]) => regle.test(mots))?.[1] ?? null;
}

const estUneDonnee = (partie: Partie, cle: unknown, document: DocumentHabille): cle is string =>
  DONNEES[document][partie].some((d) => d.cle === cle);

/** L'intitulé de l'appli pour une donnée, ou `null` : une case vide n'en a pas. */
export const titreDeLAppli = (partie: Partie, donnee: string | null, document: DocumentHabille): string | null =>
  DONNEES[document][partie].find((d) => d.cle === donnee)?.titre ?? null;

export const largeurDesColonnes = (p: Pick<PartieReglee, "colonnes">) => p.colonnes.reduce((s, c) => s + c.largeur, 0);
const indexDeLaPlusLarge = (colonnes: readonly Colonne[]) =>
  colonnes.reduce((iMax, c, i) => (c.largeur > colonnes[iMax].largeur ? i : iMax), 0);
const arrondi = (v: number) => Math.round(v * 100) / 100;

/**
 * Ramène des colonnes à une largeur totale, chacune gardant sa part ; celles
 * qui tomberaient sous le minimum s'y arrêtent, et les autres se partagent le
 * reste selon leur part. Déjà à la largeur, rien ne bouge : une forme relue
 * est celle qu'il a laissée. Ce que les arrondis laissent va à la plus large :
 * la somme tombe juste, au centième.
 */
function aLaLargeur(colonnes: readonly Colonne[], totale: number): Colonne[] {
  const n = colonnes.length;
  if (n === 0) return [];
  const somme = colonnes.reduce((s, c) => s + Math.max(c.largeur, 0), 0);
  const lues = colonnes.map((c) => (somme > 0 ? Math.max(c.largeur, 0) : 1));
  const auMinimum = new Set<number>();
  let largeurs = lues;
  // Une colonne de plus au minimum à chaque tour, au plus une fois chacune.
  for (let tour = 0; tour <= n; tour++) {
    const libres = lues.reduce((s, l, i) => (auMinimum.has(i) ? s : s + l), 0);
    const aPartager = totale - auMinimum.size * LARGEUR_MIN;
    largeurs = lues.map((l, i) => (auMinimum.has(i) ? LARGEUR_MIN : libres > 0 ? (l * aPartager) / libres : aPartager / (n - auMinimum.size)));
    const sous = largeurs.findIndex((l, i) => !auMinimum.has(i) && l < LARGEUR_MIN - 1e-9);
    if (sous < 0 || auMinimum.size === n - 1) break;
    auMinimum.add(sous);
  }
  const ramenees = colonnes.map((c, i) => ({ ...c, largeur: arrondi(largeurs[i]) }));
  const ecart = arrondi(totale - largeurDesColonnes({ colonnes: ramenees }));
  const i = indexDeLaPlusLarge(ramenees);
  ramenees[i] = { ...ramenees[i], largeur: arrondi(ramenees[i].largeur + ecart) };
  return ramenees;
}

/** Les largeurs que la page tient : les lignes d'un bord à l'autre ; ailleurs, la lue, bornée. */
function tenirSurLaPage(f: FormeEnCases): FormeEnCases {
  // Jamais moins que ses colonnes au minimum : le plafond de colonnes les fait
  // toujours tenir dans la page (`COLONNES_AU_PLUS`).
  const auMoins = (p: PartieReglee) => Math.max(largeurDesColonnes(p), p.colonnes.length * LARGEUR_MIN);
  const cases = Math.min(auMoins(f.cases), LARGEUR_UTILE);
  const tva = auMoins(f.tva);
  const totaux = auMoins(f.totaux);
  // La case TVA et les totaux partagent leur bande, retirée ou non : la remettre
  // ne doit pas faire déborder les totaux.
  const echelle = Math.min(1, (LARGEUR_UTILE - ECART_DES_PARTIES) / (tva + totaux));
  return {
    cases: { ...f.cases, colonnes: aLaLargeur(f.cases.colonnes, cases) },
    lignes: { ...f.lignes, colonnes: aLaLargeur(f.lignes.colonnes, LARGEUR_UTILE) },
    tva: { ...f.tva, colonnes: aLaLargeur(f.tva.colonnes, Math.max(tva * echelle, f.tva.colonnes.length * LARGEUR_MIN)) },
    totaux: { ...f.totaux, colonnes: aLaLargeur(f.totaux.colonnes, Math.max(totaux * echelle, f.totaux.colonnes.length * LARGEUR_MIN)) },
  };
}

const LIGNES_DE_L_APPLI: readonly [string, number][] = [["designation", 220.88], ["quantite", 40], ["unite", 40], ["pu", 62], ["montant", 62], ["tva", 44], ["ttc", 64]];
const TVA_DE_L_APPLI: readonly [string, number][] = [["base", 70], ["taux", 46], ["montant", 64]];

/**
 * Les colonnes de l'appli, pour une partie que la lecture n'a pas trouvée. Sur
 * la facture, ce que sa forme Cause écrit en haut (l'échéance, la date des
 * travaux, le devis, ce qu'elle facture) et le net à payer aux totaux ; la
 * page les ramène à ce qu'elle tient (`formeDeLAppli`).
 */
const COLONNES_DE_L_APPLI: Readonly<Record<DocumentHabille, Readonly<Record<Partie, readonly [string, number][]>>>> = {
  devis: {
    cases: [["numero", 80], ["date", 64], ["validite", 64], ["debut", 132]],
    lignes: LIGNES_DE_L_APPLI,
    tva: TVA_DE_L_APPLI,
    totaux: [["ht", 80], ["tva", 70], ["ttc", 90]],
  },
  facture: {
    cases: [["numero", 80], ["date", 64], ["echeance", 64], ["travaux", 90], ["devis", 80], ["operations", 110]],
    lignes: LIGNES_DE_L_APPLI,
    tva: TVA_DE_L_APPLI,
    totaux: [["ht", 72], ["tva", 62], ["ttc", 80], ["acompte", 64], ["net", 80]],
  },
};

export function partieDeLAppli(partie: Partie, document: DocumentHabille): PartieReglee {
  return {
    hauteur: HAUTEURS[partie].defaut,
    colonnes: COLONNES_DE_L_APPLI[document][partie].map(([donnee, largeur]) => ({ titre: titreDeLAppli(partie, donnee, document)!, donnee, largeur })),
  };
}

/**
 * Le tableau de l'appli, tout prêt (sa demande du 27 décembre 2026 : « que
 * nous on ait un tableau déjà prêt ») : ce qu'il règle quand il n'a pas de
 * devis en cases à reprendre. Sans TVA à lui, ni ses colonnes ni sa case : il
 * ne règle pas ce que son devis n'imprimera pas.
 */
export const formeDeLAppli = (s: Situation): FormeEnCases =>
  tenirSurLaPage({
    cases: partieDeLAppli("cases", s.document),
    lignes: sansLesDonnees(partieDeLAppli("lignes", s.document), donneesInterdites(s).lignes),
    tva: { ...partieDeLAppli("tva", s.document), retiree: s.sansTva },
    totaux: sansLesDonnees(partieDeLAppli("totaux", s.document), donneesInterdites(s).totaux),
  });

/**
 * LA FACTURE « COMME LE DEVIS » (sa A du 28 décembre 2026) : le tableau du
 * devis, colonnes, intitulés et mesures, aux cases d'une facture. Ce que le
 * devis seul porte prend ce que la facture porte à sa place : la validité
 * devient l'échéance, le début des travaux leur date, chacun à l'intitulé de
 * l'appli (son intitulé du devis dirait autre chose sur une facture) ; la durée
 * estimée, qu'une facture n'a pas, laisse une case vide, sans intitulé : sous
 * « Durée », une case vide se lirait comme un oubli. Le reste ne bouge pas :
 * ce qu'une facture doit porter en plus (le net à payer), sa page l'ajoute
 * selon sa situation (`tableauImprime`), et son tableau à elle aussi, quand il
 * part de celui-ci (`avecCeQuIlDoitPorter`). Sans tableau au devis : la forme
 * Cause.
 */
const DU_DEVIS_A_LA_FACTURE: Readonly<Record<string, string | null>> = { validite: "echeance", debut: "travaux", duree: null };

export function formeDeLaFacture(devis: FormeEnCases | null): FormeEnCases | null {
  if (!devis) return null;
  return {
    ...devis,
    cases: {
      ...devis.cases,
      colonnes: devis.cases.colonnes.map((c) => {
        if (c.donnee === null || !(c.donnee in DU_DEVIS_A_LA_FACTURE)) return c;
        const donnee = DU_DEVIS_A_LA_FACTURE[c.donnee];
        return { ...c, donnee, titre: donnee ? titreDeLAppli("cases", donnee, "facture")! : "" };
      }),
    },
  };
}

/**
 * La largeur qu'une partie peut prendre sur la page : les lignes et les cases,
 * d'un bord à l'autre ; la case TVA et les totaux, leur bande à deux, retirée
 * ou non (la remettre ne doit pas faire déborder les totaux).
 */
function placeDeLaPartie(f: Pick<FormeEnCases, "tva" | "totaux">, partie: Partie): number {
  if (partie === "tva") return LARGEUR_UTILE - ECART_DES_PARTIES - largeurDesColonnes(f.totaux);
  if (partie === "totaux") return LARGEUR_UTILE - ECART_DES_PARTIES - largeurDesColonnes(f.tva);
  return LARGEUR_UTILE;
}

/**
 * Une colonne ajoutée à droite. La partie s'élargit pour elle tant que la page
 * lui laisse de la place (`permise`) ; le reste se prend à la plus large. Les
 * lignes, déjà d'un bord à l'autre, le prennent tout : une case ajoutée aux
 * totaux n'écrase plus le total HT quand la bande a de la place.
 * `null` : plus de place.
 */
function avecUneColonne(p: PartieReglee, colonne: Omit<Colonne, "largeur">, partie: Partie, permise: number): PartieReglee | null {
  if (p.colonnes.length === 0 || p.colonnes.length >= COLONNES_AU_PLUS[partie]) return null;
  const libre = Math.max(0, Math.min(LARGEUR_AJOUTEE, permise - largeurDesColonnes(p)));
  const i = indexDeLaPlusLarge(p.colonnes);
  const prise = Math.max(0, Math.min(LARGEUR_AJOUTEE - libre, p.colonnes[i].largeur - LARGEUR_MIN));
  const largeur = arrondi(libre + prise);
  if (largeur < LARGEUR_MIN) return null;
  const colonnes = p.colonnes.map((c, j) => (j === i ? { ...c, largeur: arrondi(c.largeur - prise) } : c));
  return { ...p, colonnes: [...colonnes, { ...colonne, largeur }] };
}

/** Sans elle, sa largeur va à la plus large qui reste. */
function sansLaColonne(p: PartieReglee, i: number): PartieReglee {
  const reste = p.colonnes.filter((_, j) => j !== i);
  if (reste.length === 0) return { ...p, colonnes: [] };
  const k = indexDeLaPlusLarge(reste);
  return { ...p, colonnes: reste.map((c, j) => (j === k ? { ...c, largeur: arrondi(c.largeur + p.colonnes[i].largeur) } : c)) };
}

/**
 * Ce qu'il manque d'obligatoire s'ajoute, à l'intitulé de l'appli. Sans place
 * pour l'ajouter, c'est la colonne vide la plus large qui le prend, puis la
 * plus large de toutes : ce qu'un devis doit porter passe avant une case vide.
 */
function avecLesObligatoires(p: PartieReglee, partie: Partie, s: CeQuIlPorte, permise: number): PartieReglee {
  let r = p;
  for (const donnee of obligatoires(partie, s)) {
    if (r.colonnes.some((c) => c.donnee === donnee)) continue;
    const colonne = { titre: titreDeLAppli(partie, donnee, s.document)!, donnee };
    const ajoutee = avecUneColonne(r, colonne, partie, permise);
    if (ajoutee) {
      r = ajoutee;
      continue;
    }
    const libres = r.colonnes.map((c, i) => [c, i] as const).filter(([c]) => !c.donnee || !obligatoires(partie, s).includes(c.donnee));
    const vides = libres.filter(([c]) => !c.donnee);
    const prises = vides.length > 0 ? vides : libres;
    if (prises.length === 0) continue;
    const [, i] = prises.reduce((a, b) => (b[0].largeur > a[0].largeur ? b : a));
    r = { ...r, colonnes: r.colonnes.map((c, j) => (j === i ? { ...c, ...colonne } : c)) };
  }
  return r;
}

function lirePartie(partie: Partie, brut: unknown, document: DocumentHabille): PartieReglee | null {
  const { hauteur, colonnes } = objet(brut);
  const lues = (Array.isArray(colonnes) ? colonnes : []).flatMap((c): Colonne[] => {
    const { titre, donnee, largeur } = objet(c);
    if (typeof titre !== "string" || typeof largeur !== "number" || !Number.isFinite(largeur) || largeur <= 0) return [];
    if (donnee !== null && !estUneDonnee(partie, donnee, document)) return [];
    return [{ titre: titre.slice(0, 40), donnee, largeur }];
  });
  if (lues.length === 0) return null;
  const { min, max, defaut } = HAUTEURS[partie];
  return {
    hauteur: typeof hauteur === "number" && Number.isFinite(hauteur) ? Math.min(max, Math.max(min, hauteur)) : defaut,
    colonnes: lues.slice(0, COLONNES_AU_PLUS[partie]),
  };
}

/**
 * La forme relue de la base : rien n'est cru sur parole. Sans lignes lisibles,
 * ce n'est plus un tableau : `null`, la forme Cause. Une autre partie abîmée
 * reprend celle de l'appli ; une colonne abîmée part seule. Les largeurs sont
 * ramenées à ce que la page tient. Relue pour le document qui la porte : une
 * donnée que lui ne connaît pas n'est pas venue de son écran.
 */
export function lireForme(brut: unknown, document: DocumentHabille): FormeEnCases | null {
  const r = objet(brut);
  const lignes = lirePartie("lignes", r.lignes, document);
  if (!lignes) return null;
  const tva = lirePartie("tva", r.tva, document);
  return tenirSurLaPage({
    cases: lirePartie("cases", r.cases, document) ?? partieDeLAppli("cases", document),
    lignes,
    tva: { ...(tva ?? partieDeLAppli("tva", document)), retiree: tva ? objet(r.tva).retiree === true : true },
    totaux: lirePartie("totaux", r.totaux, document) ?? partieDeLAppli("totaux", document),
  });
}

/** Une colonne telle que la lecture la rend : son intitulé écrit et sa largeur, en points. */
export type ColonneLue = { titre: string; largeur: number };

/**
 * La forme que la lecture propose : ses colonnes lues, rangées, aux largeurs
 * lues ; ce qui manque d'obligatoire s'ajoute. Sans lignes, la page n'est pas
 * un tableau : `null`, et seul « Garder la forme Cause » se propose. Une case
 * TVA que la page n'a pas est celle de l'appli, retirée.
 */
export function formeLue(lue: Partial<Record<Partie, readonly ColonneLue[]>>, s: CeQuIlPorte): FormeEnCases | null {
  const partieLue = (partie: Partie): PartieReglee | null => {
    const colonnes = (lue[partie] ?? [])
      .map((c) => ({ titre: c.titre.trim().slice(0, 40), largeur: c.largeur }))
      .filter((c) => c.titre && Number.isFinite(c.largeur) && c.largeur > 0)
      .slice(0, COLONNES_AU_PLUS[partie])
      .map((c) => ({ ...c, donnee: rangerLIntitule(partie, c.titre, s.document) }));
    return colonnes.length ? { hauteur: HAUTEURS[partie].defaut, colonnes } : null;
  };
  const lignes = partieLue("lignes");
  if (!lignes || lignes.colonnes.length < 2) return null;
  const tva = partieLue("tva");
  return avecCeQuIlDoitPorter(
    tenirSurLaPage({
      cases: partieLue("cases") ?? partieDeLAppli("cases", s.document),
      lignes,
      tva: { ...(tva ?? partieDeLAppli("tva", s.document)), retiree: !tva },
      totaux: partieLue("totaux") ?? partieDeLAppli("totaux", s.document),
    }),
    s
  );
}

/**
 * Une forme qui devient la sienne, lue sur sa photo ou reprise d'un autre
 * document : ce que la pièce doit porter et qui lui manque s'ajoute, à
 * l'intitulé de l'appli, là où la page a de la place.
 */
export const avecCeQuIlDoitPorter = (f: FormeEnCases, s: CeQuIlPorte): FormeEnCases => ({
  cases: avecLesObligatoires(f.cases, "cases", s, placeDeLaPartie(f, "cases")),
  lignes: avecLesObligatoires(f.lignes, "lignes", s, placeDeLaPartie(f, "lignes")),
  tva: f.tva,
  totaux: avecLesObligatoires(f.totaux, "totaux", s, placeDeLaPartie(f, "totaux")),
});

/** Un intitulé n'est jamais un montant : une case lue à la place de son titre se jette. */
const UN_MONTANT = /€|\d[\d\s.]*[,.]\d{2}\b/;

/**
 * Le tableau tel que la lecture d'une photo le rend : chaque partie de gauche
 * à droite, ses intitulés et leurs largeurs en millièmes de la largeur de la
 * page, ramenés en points pour `formeLue`. Ce qui n'est pas un intitulé se
 * jette ; des lignes sans deux colonnes : ce n'est pas un tableau, `null`.
 */
export function tableauDeLaLecture(brut: unknown): Partial<Record<Partie, ColonneLue[]>> | null {
  const o = objet(brut);
  const lu: Partial<Record<Partie, ColonneLue[]>> = {};
  for (const partie of PARTIES) {
    const colonnes = (Array.isArray(o[partie]) ? o[partie] : []).flatMap((c: unknown): ColonneLue[] => {
      const { titre, largeur } = objet(c);
      if (typeof titre !== "string" || typeof largeur !== "number" || !Number.isFinite(largeur) || largeur <= 0 || largeur > 1000) return [];
      const t = titre.trim();
      return t && !UN_MONTANT.test(t) ? [{ titre: t.slice(0, 40), largeur: (largeur * LARGEUR_PAGE) / 1000 }] : [];
    });
    if (colonnes.length) lu[partie] = colonnes;
  }
  return (lu.lignes?.length ?? 0) >= 2 ? lu : null;
}

/**
 * Où chaque partie lue est sur sa page (`cadres`, en millièmes), pour
 * l'encadrer comme l'étape « Lu » de sa planche ; une partie que la lecture
 * n'a pas prise, ou un cadre illisible, n'en a pas.
 */
export function cadresDeLaLecture(brut: unknown, lu: Partial<Record<Partie, readonly ColonneLue[]>> | null): Partial<Record<Partie, CadreDeLaPage>> {
  const cadres = objet(objet(brut).cadres);
  const pris: Partial<Record<Partie, CadreDeLaPage>> = {};
  for (const partie of PARTIES) {
    const cadre = lu?.[partie] ? cadreEnMilliemes(cadres[partie]) : null;
    if (cadre) pris[partie] = cadre;
  }
  return pris;
}

// ─── Ses gestes ──────────────────────────────────────────────────────────

/** Un geste rend la forme changée, ou la phrase qui dit pourquoi non. */
export type Geste = { forme: FormeEnCases } | { refus: string };

export const REFUS_OBLIGATOIRE: Readonly<Record<DocumentHabille, string>> = {
  devis: "Obligatoire sur un devis : elle reste.",
  facture: "Obligatoire sur une facture : elle reste.",
};
export const REFUS_DERNIERE = "La dernière reste.";
export const REFUS_DERNIERE_TVA = "Pour l’enlever, retirez la case TVA.";
export const REFUS_PLUS_DE_PLACE = "Plus de place : rétrécissez une colonne.";

const avecLaPartie = (f: FormeEnCases, partie: Partie, p: PartieReglee): FormeEnCases =>
  partie === "tva" ? { ...f, tva: { ...f.tva, ...p } } : { ...f, [partie]: p };

const derniereObligatoire = (f: FormeEnCases, partie: Partie, i: number, s: CeQuIlPorte) => {
  const d = f[partie].colonnes[i]?.donnee;
  return !!d && obligatoires(partie, s).includes(d) && f[partie].colonnes.filter((c) => c.donnee === d).length === 1;
};

const colonneValide = (f: FormeEnCases, partie: Partie, i: number) => Number.isInteger(i) && i >= 0 && i < f[partie].colonnes.length;

/** L'intitulé tel qu'il l'écrit : la page le montre en même temps. */
export function reecrire(f: FormeEnCases, partie: Partie, i: number, titre: string): FormeEnCases {
  if (!colonneValide(f, partie, i)) return f;
  const p = f[partie];
  return avecLaPartie(f, partie, { ...p, colonnes: p.colonnes.map((c, j) => (j === i ? { ...c, titre: titre.slice(0, 40) } : c)) });
}

/** La feuille se ferme : un intitulé vidé ne s'imprime pas, celui d'avant revient. */
export function fermerLIntitule(f: FormeEnCases, partie: Partie, i: number, titreAvant: string): FormeEnCases {
  const c = f[partie].colonnes[i];
  if (!c) return f;
  return reecrire(f, partie, i, c.titre.trim() ? c.titre.trim() : titreAvant);
}

/** « Remettre » : l'intitulé de l'appli pour ce qu'elle montre. */
export function remettreLeTitre(f: FormeEnCases, partie: Partie, i: number, document: DocumentHabille): FormeEnCases {
  const titre = titreDeLAppli(partie, f[partie].colonnes[i]?.donnee ?? null, document);
  return titre ? reecrire(f, partie, i, titre) : f;
}

/** « Ce qu'elle montre » : une donnée de sa partie, ou `null`, une case vide. */
export function montrerLaDonnee(f: FormeEnCases, partie: Partie, i: number, donnee: string | null, s: CeQuIlPorte): Geste {
  if (!colonneValide(f, partie, i) || (donnee !== null && !estUneDonnee(partie, donnee, s.document))) return { forme: f };
  if (f[partie].colonnes[i].donnee === donnee) return { forme: f };
  if (derniereObligatoire(f, partie, i, s)) return { refus: REFUS_OBLIGATOIRE[s.document] };
  const p = f[partie];
  return { forme: avecLaPartie(f, partie, { ...p, colonnes: p.colonnes.map((c, j) => (j === i ? { ...c, donnee } : c)) }) };
}

/** « Retirer la colonne » : sa largeur va à la plus large. */
export function retirerLaColonne(f: FormeEnCases, partie: Partie, i: number, s: CeQuIlPorte): Geste {
  if (!colonneValide(f, partie, i)) return { forme: f };
  if (derniereObligatoire(f, partie, i, s)) return { refus: REFUS_OBLIGATOIRE[s.document] };
  if (f[partie].colonnes.length < 2) return { refus: partie === "tva" ? REFUS_DERNIERE_TVA : REFUS_DERNIERE };
  return { forme: avecLaPartie(f, partie, sansLaColonne(f[partie], i)) };
}

/**
 * « Ajouter une colonne » : à droite, la première donnée qu'aucune ne montre,
 * à son intitulé ; toutes montrées, une case vide. Elle prend sa largeur à la
 * plus large.
 */
export function ajouterUneColonne(f: FormeEnCases, partie: Partie, document: DocumentHabille): Geste {
  const p = f[partie];
  const libre = DONNEES[document][partie].find((d) => !p.colonnes.some((c) => c.donnee === d.cle));
  const ajoutee = avecUneColonne(
    p,
    libre ? { titre: libre.titre, donnee: libre.cle } : { titre: "Nouvelle", donnee: null },
    partie,
    placeDeLaPartie(f, partie)
  );
  return ajoutee ? { forme: avecLaPartie(f, partie, ajoutee) } : { refus: REFUS_PLUS_DE_PLACE };
}

/** Tirer le trait entre la colonne `i` et la suivante : l'une prend ce que l'autre cède. */
export function tirerLeTrait(f: FormeEnCases, partie: Partie, i: number, ecart: number): FormeEnCases {
  const p = f[partie];
  if (!colonneValide(f, partie, i) || i + 1 >= p.colonnes.length || !Number.isFinite(ecart)) return f;
  const a = p.colonnes[i].largeur;
  const b = p.colonnes[i + 1].largeur;
  const d = Math.max(LARGEUR_MIN - a, Math.min(b - LARGEUR_MIN, ecart));
  const nouvelle = arrondi(a + d);
  const colonnes = p.colonnes.map((c, j) => (j === i ? { ...c, largeur: nouvelle } : j === i + 1 ? { ...c, largeur: arrondi(a + b - nouvelle) } : c));
  return avecLaPartie(f, partie, { ...p, colonnes });
}

export function changerLaHauteur(f: FormeEnCases, partie: Partie, hauteur: number): FormeEnCases {
  if (!Number.isFinite(hauteur)) return f;
  const { min, max } = HAUTEURS[partie];
  return avecLaPartie(f, partie, { ...f[partie], hauteur: Math.round(Math.min(max, Math.max(min, hauteur))) });
}

/**
 * LA CASE « RÉF. » DE SES LIGNES (sa A du 28 décembre 2026 : *« seulement si
 * dans son devis il garde la forme tableau et que son tableau comporte une
 * ligne réf »*) : sa page est en cases et une colonne y montre la référence.
 * Sur la forme Cause, rien : elle n'imprime pas la référence, et la case ne
 * se montre pas pour rien.
 */
export const montreLaReference = (forme: FormeEnCases | null): boolean =>
  forme !== null && forme.lignes.colonnes.some((c) => c.donnee === "reference");

/** « Retirer la case TVA » / « Remettre la case TVA ». */
export const basculerLaTva = (f: FormeEnCases): FormeEnCases => ({ ...f, tva: { ...f.tva, retiree: !f.tva.retiree } });

// ─── Ce qui s'imprime ───────────────────────────────────────────────────

/** Une partie telle que la page la porte : ses colonnes, sa place, sa hauteur. */
export type PartieImprimee = { x: number; largeur: number; hauteur: number; colonnes: Colonne[] };
export type TableauImprime = { cases: PartieImprimee; lignes: PartieImprimee; tva: PartieImprimee | null; totaux: PartieImprimee };

/** Les colonnes d'une donnée que la loi ou sa situation interdit : leur largeur va à la plus large. */
function sansLesDonnees(p: PartieReglee, interdites: readonly string[]): PartieReglee {
  let r = p;
  for (let i = r.colonnes.length - 1; i >= 0; i--) {
    const d = r.colonnes[i].donnee;
    if (d && interdites.includes(d) && r.colonnes.length > 1) r = sansLaColonne(r, i);
  }
  return r;
}

/** Une donnée que la page doit montrer, posée devant `avant` s'il est là, sinon à droite. */
function avecLaDonnee(p: PartieReglee, partie: Partie, donnee: string, avant: string, permise: number, document: DocumentHabille): PartieReglee {
  if (p.colonnes.some((c) => c.donnee === donnee)) return p;
  const ajoutee = avecUneColonne(p, { titre: titreDeLAppli(partie, donnee, document)!, donnee }, partie, permise);
  if (!ajoutee) return p;
  const neuve = ajoutee.colonnes[ajoutee.colonnes.length - 1];
  const autres = ajoutee.colonnes.slice(0, -1);
  const k = autres.findIndex((c) => c.donnee === avant);
  return { ...ajoutee, colonnes: k < 0 ? ajoutee.colonnes : [...autres.slice(0, k), neuve, ...autres.slice(k)] };
}

/**
 * LA PAGE IMPRIMÉE : la forme qu'il a réglée, et ce que la loi et sa situation
 * y changent, comme la forme Cause le fait de ses colonnes :
 *
 * - en franchise, ni colonne de TVA ni de TTC, ni case TVA par taux, ni case
 *   de TVA aux totaux ; sans TVA due (autoliquidation aussi), ni case TVA par
 *   taux ni case de TVA aux totaux, et « TTC » ne se lit pas : « Total à
 *   payer » ;
 * - une remise accordée se lit sur les lignes et aux totaux, même s'il n'en a
 *   pas réglé la colonne (la « Rem. % » de la forme Cause, sa règle du
 *   15 septembre 2026) ; sans remise, sa colonne lue reste, vide (sa décision
 *   du 27 décembre : les colonnes lues sont gardées comme lues) ;
 * - sa main d'œuvre nommée se lit aux totaux de même ;
 * - ce qu'un devis ou une facture doit porter et qui manquerait s'ajoute.
 *
 * Les places : les cases et la case TVA à gauche, les totaux à droite, les
 * lignes d'un bord à l'autre.
 */
/** Ce que la loi ou sa situation interdit d'imprimer : en franchise, ni TVA ni TTC ; sans TVA due, pas de total de TVA. */
const donneesInterdites = (s: Situation) => ({ lignes: s.franchise ? ["tva", "ttc"] : [], totaux: s.sansTva ? ["tva"] : [] });

export function tableauImprime(f: FormeEnCases, s: Situation): TableauImprime {
  const { lignes: lignesInterdites, totaux: totauxInterdits } = donneesInterdites(s);
  const toute = placeDeLaPartie(f, "lignes");
  let lignes = sansLesDonnees(f.lignes, lignesInterdites);
  if (s.remise) lignes = avecLaDonnee(lignes, "lignes", "remise", "montant", toute, s.document);
  lignes = avecLesObligatoires(lignes, "lignes", s, toute);

  const bande = placeDeLaPartie(f, "totaux");
  let totaux = sansLesDonnees(f.totaux, totauxInterdits);
  if (s.remise) totaux = avecLaDonnee(totaux, "totaux", "remise", "ht", bande, s.document);
  if (s.mainDoeuvre) totaux = avecLaDonnee(totaux, "totaux", "mo", "tva", bande, s.document);
  totaux = avecLesObligatoires(totaux, "totaux", s, bande);
  if (s.sansTva) {
    totaux = {
      ...totaux,
      colonnes: totaux.colonnes.map((c) => (c.donnee === "ttc" && /\bttc\b/.test(normaliserPourRecherche(c.titre)) ? { ...c, titre: LIBELLE_TOTAL_A_PAYER } : c)),
    };
  }
  const cases = avecLesObligatoires(f.cases, "cases", s, placeDeLaPartie(f, "cases"));
  const place = (p: PartieReglee, x: number): PartieImprimee => ({ x: arrondi(x), largeur: arrondi(largeurDesColonnes(p)), hauteur: p.hauteur, colonnes: p.colonnes });
  const avecTva = !f.tva.retiree && !s.sansTva;
  return {
    cases: place(cases, MARGE_PAGE),
    lignes: place(lignes, MARGE_PAGE),
    tva: avecTva ? place(f.tva, MARGE_PAGE) : null,
    totaux: place(totaux, LARGEUR_PAGE - MARGE_PAGE - largeurDesColonnes(totaux)),
  };
}

const A_DROITE = ["quantite", "pu", "montant", "ttc", "base"];
const AU_CENTRE = ["unite", "tva", "taux", "remise"];

/**
 * Où une donnée s'écrit dans sa case, comme sur la planche : les cases du haut
 * et les totaux au centre ; dans les lignes et la case TVA, les montants et la
 * quantité à droite, l'unité, le taux et la remise au centre, le reste à
 * gauche, une colonne qui ne montre rien comprise.
 */
export function alignementDeLaDonnee(partie: Partie, donnee: string | null): Alignement {
  if (partie === "cases" || partie === "totaux") return "centre";
  if (donnee !== null && A_DROITE.includes(donnee)) return "droite";
  if (donnee !== null && AU_CENTRE.includes(donnee)) return "centre";
  return "gauche";
}

/** Les bords gauches de chaque colonne, puis le bord droit de la dernière. */
export const bordsDesColonnes = (p: PartieImprimee): number[] =>
  p.colonnes.reduce((bords, c) => [...bords, arrondi(bords[bords.length - 1] + c.largeur)], [p.x]);

type Cadre = { x: number; y: number; largeur: number; hauteur: number };

/** La partie de la page sous le doigt (en points, le bas de page à zéro), ou `null`. */
export const partieSousLeDoigt = <P extends Cadre>(parties: readonly P[], x: number, y: number): P | null =>
  parties.find((p) => x >= p.x && x <= p.x + p.largeur && y >= p.y && y <= p.y + p.hauteur) ?? null;

/**
 * La colonne de sa forme sous le doigt posé sur la page (sa planche : les
 * intitulés « touchés dans la bande ou sur la page ») : celle qui montre la
 * même donnée ; une case vide, la même parmi les vides. `null` : une colonne
 * que la page ajoute seule (`tableauImprime`), qu'il ne règle pas.
 */
export function colonneSousLeDoigt(
  f: FormeEnCases,
  partie: Partie,
  imprimees: readonly { donnee: string | null; x: number; largeur: number }[],
  x: number
): number | null {
  const j = imprimees.findIndex((c) => x >= c.x && x <= c.x + c.largeur);
  if (j < 0) return null;
  const { donnee } = imprimees[j];
  if (donnee !== null) {
    const i = f[partie].colonnes.findIndex((c) => c.donnee === donnee);
    return i < 0 ? null : i;
  }
  const rang = imprimees.slice(0, j).filter((c) => c.donnee === null).length;
  const vides = f[partie].colonnes.flatMap((c, i) => (c.donnee === null ? [i] : []));
  return rang < vides.length ? vides[rang] : null;
}

/**
 * Ce que la page imprime dans une colonne de SA forme, l'exemple que « Votre
 * tableau » montre sous l'intitulé (sa planche) : la colonne imprimée qui
 * montre la même donnée. Une case vide, ou une donnée que la page n'imprime
 * pas, n'a rien à montrer.
 */
export function exempleDeLaColonne(colonne: { donnee: string | null }, imprimees: readonly { donnee: string | null; exemple: string }[]): string {
  if (colonne.donnee === null) return "";
  const imprimee = imprimees.find((c) => c.donnee === colonne.donnee);
  return imprimee ? imprimee.exemple : "";
}

/**
 * Le nom d'une partie lue, tel que l'étape « Lu » de sa planche l'écrit sur son
 * cadre : « 3 cases », « 6 colonnes », « TVA par taux », « 5 totaux ». Compté
 * sur SON devis (sa demande : « que l'outil comprenne […] que c'est un devis
 * sous format tableau ») : ce que l'appli y ajoute ensuite n'a pas été lu.
 */
export function nomDeLaPartieLue(partie: Partie, lues: number): string {
  if (partie === "cases") return nombreAccorde(lues, "case", "cases");
  if (partie === "lignes") return nombreAccorde(lues, "colonne", "colonnes");
  if (partie === "tva") return "TVA par taux";
  return nombreAccorde(lues, "total", "totaux");
}

/**
 * Ce qu'il a lu de son tableau se dit une fois : sur le cadre de chaque partie
 * quand son téléphone montre sa page, sinon entre les parenthèses de « votre
 * tableau ». Une lecture qui n'a pas rendu le cadre d'une partie, ou une page
 * que son téléphone n'a pas su peindre, ne lui cache pas ce qui a été compris.
 */
export function partiesDites(
  lu: Partial<Record<Partie, readonly ColonneLue[]>>,
  cadres: Partial<Record<Partie, CadreDeLaPage>>,
  pageMontree: boolean
): { repris: string; encadrees: { nom: string; cadre: CadreDeLaPage }[] } {
  const encadrees: { nom: string; cadre: CadreDeLaPage }[] = [];
  const sansCadre: string[] = [];
  for (const partie of PARTIES) {
    const colonnes = lu[partie];
    if (!colonnes) continue;
    const nom = nomDeLaPartieLue(partie, colonnes.length);
    const cadre = cadres[partie];
    if (pageMontree && cadre) encadrees.push({ nom, cadre });
    else sansCadre.push(nom);
  }
  return { repris: sansCadre.length ? `votre tableau (${sansCadre.join(", ")})` : "votre tableau", encadrees };
}

