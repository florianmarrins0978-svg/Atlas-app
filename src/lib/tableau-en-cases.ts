import { sansTva } from "./franchise-tva";
import { cadreEnMilliemes, objet, type CadreDeLaPage } from "./logo-de-la-photo";
import { LIBELLE_TOTAL_A_PAYER } from "./lignes-du-papier";
import { LARGEUR_PAGE, MARGE_PAGE, type Alignement } from "./places-du-papier";
import { normaliserPourRecherche } from "./recherche-client";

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
 * Les mesures sont en points de la page, comme `places-du-papier.ts`.
 */

export const PARTIES = ["cases", "lignes", "tva", "totaux"] as const;
export type Partie = (typeof PARTIES)[number];

/** Une donnée de l'appli : sa clé, ce que la feuille en dit, l'intitulé de l'appli. */
type Donnee = { cle: string; nom: string; titre: string };

/**
 * Ce que chaque partie peut montrer, dans l'ordre de la feuille. Le titre est
 * celui que « Remettre » rend, et celui d'une colonne ajoutée.
 */
export const DONNEES: Readonly<Record<Partie, readonly Donnee[]>> = {
  cases: [
    { cle: "numero", nom: "Le numéro", titre: "Numéro" },
    { cle: "date", nom: "La date", titre: "Date" },
    { cle: "validite", nom: "La validité", titre: "Validité" },
    { cle: "debut", nom: "Le début des travaux", titre: "Début des travaux" },
    { cle: "duree", nom: "La durée estimée", titre: "Durée estimée" },
    { cle: "titre", nom: "Le titre du devis", titre: "Objet" },
  ],
  lignes: [
    { cle: "reference", nom: "La référence", titre: "Réf." },
    { cle: "designation", nom: "La désignation", titre: "Désignation" },
    { cle: "quantite", nom: "La quantité", titre: "Qté" },
    { cle: "unite", nom: "L’unité", titre: "Unité" },
    { cle: "pu", nom: "Le prix unitaire HT", titre: "P.U. HT" },
    { cle: "remise", nom: "La remise", titre: "Rem. %" },
    { cle: "montant", nom: "Le total HT", titre: "Total HT" },
    { cle: "tva", nom: "Le taux de TVA", titre: "TVA %" },
    { cle: "ttc", nom: "Le total TTC", titre: "Total TTC" },
  ],
  tva: [
    { cle: "base", nom: "La base HT", titre: "Base HT" },
    { cle: "taux", nom: "Le taux", titre: "Taux" },
    { cle: "montant", nom: "La TVA", titre: "TVA" },
  ],
  totaux: [
    { cle: "ht", nom: "Le total HT", titre: "Total HT" },
    { cle: "remise", nom: "La remise", titre: "Remise" },
    { cle: "mo", nom: "Dont main d’œuvre HT", titre: "Dont main d’œuvre" },
    { cle: "tva", nom: "La TVA", titre: "TVA" },
    { cle: "ttc", nom: "Le total TTC", titre: "Total TTC" },
    { cle: "acompte", nom: "L’acompte", titre: "Acompte" },
  ],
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

/** Ce qui, chez lui, décide de ce qu'un devis doit porter et de ce qui s'imprime. */
export type Situation = {
  /** Franchise en base : ni TVA ni TTC nulle part (BOI-TVA-DECLA-40-10-20). */
  franchise: boolean;
  /** Aucune TVA due par lui : la franchise, ou l'autoliquidation. */
  sansTva: boolean;
  /** Le devis accorde une remise : elle se lit, sur les lignes et aux totaux. */
  remise: boolean;
  /** Le devis nomme sa main d'œuvre (migration 0090) : elle se lit aux totaux. */
  mainDoeuvre: boolean;
};

/**
 * Un devis ordinaire de l'entreprise : sans remise, ni main d'œuvre, ni
 * autoliquidation, sous son régime de TVA. Ce que ses écrans de réglage
 * montrent et ce que la photo range ; le devis, lui, imprime sa situation à
 * lui (`devis-pdf.ts`).
 */
export function situationOrdinaire(regimeTva: "assujettie" | "franchise" | null | undefined): Situation {
  const franchise = sansTva({ autoliquidation: false, regimeTva });
  return { franchise, sansTva: franchise, remise: false, mainDoeuvre: false };
}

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
 * Ce qu'un devis doit porter : la dernière colonne qui le montre ne se retire
 * pas, ne change pas de donnée, et la page imprimée l'ajoute s'il manque.
 * Le numéro, la date et le début des travaux (L111-1, ce que la forme Cause
 * imprime toujours), le décompte de chaque ligne en quantité et en prix, les
 * totaux ; en franchise, ni TVA ni TTC (sa A du 6 décembre 2026). La case TVA
 * par taux n'a rien d'obligatoire : la TVA est dans les totaux.
 */
export function obligatoires(partie: Partie, s: Pick<Situation, "sansTva">): readonly string[] {
  switch (partie) {
    case "cases":
      return ["numero", "date", "debut"];
    case "lignes":
      return ["designation", "quantite", "pu", "montant"];
    case "tva":
      return [];
    case "totaux":
      return s.sansTva ? ["ht", "ttc"] : ["ht", "tva", "ttc"];
  }
}

/**
 * Ranger un intitulé lu sous une donnée de l'appli : la PREMIÈRE règle qui le
 * reconnaît gagne, d'où leur ordre (« Prix unitaire » avant « Unité »,
 * « Montant TTC » avant « Montant », « Prix total HT » au total et non au prix
 * unitaire, « Dont main d'œuvre HT » avant « HT »). Rien ne le reconnaît :
 * `null`, une case vide.
 */
const REGLES: Readonly<Record<Partie, readonly [RegExp, string][]>> = {
  cases: [
    [/\bvalid|\bexpir/, "validite"],
    [/\bdebut\b/, "debut"],
    [/\bduree\b|\bdelai\b/, "duree"],
    [/\bnum|^n[°o]?\b|\bn°/, "numero"],
    [/\bdate\b/, "date"],
    [/\bobjet\b|\btitre\b|\bchantier\b/, "titre"],
  ],
  lignes: [
    [/^ref\b|\breference\b|\bcode article\b/, "reference"],
    [/\bdesign|\blibelle|\bdescription\b|\bprestation/, "designation"],
    [/^qt|\bquantit/, "quantite"],
    [/\bremise\b|^rem\b/, "remise"],
    [/\bttc\b/, "ttc"],
    [/\bmontant\b|\btotal\b|^ht$/, "montant"],
    [/^px\b|\bprix\b|^p u\b|\bunitaire\b/, "pu"],
    [/^unit|^u$/, "unite"],
    [/\btva\b|\btaux\b/, "tva"],
  ],
  tva: [
    [/\bbase\b|\bht\b/, "base"],
    [/\btaux\b|%/, "taux"],
    [/\btva\b|\bmontant\b/, "montant"],
  ],
  totaux: [
    [/\bacompte/, "acompte"],
    [/\bremise\b/, "remise"],
    [/\bmain\b/, "mo"],
    [/\bttc\b|\bnet\b|\ba payer\b/, "ttc"],
    [/\btva\b/, "tva"],
    [/\bht\b|\btotal\b/, "ht"],
  ],
};

/**
 * Ce qui parle d'un autre que le devis : « N° client », « Numéro de TVA »,
 * « Réf. commande » ne sont ni son numéro ni sa référence. Jamais une donnée
 * devinée (en tête) : la case reste vide, et il la règle.
 */
// La normalisation garde « ° » : « N° TVA » se lit « n° tva ».
const D_UN_AUTRE = /\bclient|\bsiret\b|\bsiren\b|\btva intra|\bnumero (de )?tva\b|\bn[°o]?\s*tva\b|\bcommande\b/;

export function rangerLIntitule(partie: Partie, titre: string): string | null {
  const mots = normaliserPourRecherche(titre);
  if (!mots) return null;
  if (partie === "cases" && D_UN_AUTRE.test(mots)) return null;
  return REGLES[partie].find(([regle]) => regle.test(mots))?.[1] ?? null;
}

const estUneDonnee = (partie: Partie, cle: unknown): cle is string => DONNEES[partie].some((d) => d.cle === cle);

/** L'intitulé de l'appli pour une donnée, ou `null` : une case vide n'en a pas. */
export const titreDeLAppli = (partie: Partie, donnee: string | null): string | null =>
  DONNEES[partie].find((d) => d.cle === donnee)?.titre ?? null;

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

/** Les colonnes de l'appli, pour une partie que la lecture n'a pas trouvée. */
const COLONNES_DE_L_APPLI: Readonly<Record<Partie, readonly [string, number][]>> = {
  cases: [["numero", 80], ["date", 64], ["validite", 64], ["debut", 132]],
  lignes: [["designation", 220.88], ["quantite", 40], ["unite", 40], ["pu", 62], ["montant", 62], ["tva", 44], ["ttc", 64]],
  tva: [["base", 70], ["taux", 46], ["montant", 64]],
  totaux: [["ht", 80], ["tva", 70], ["ttc", 90]],
};

export function partieDeLAppli(partie: Partie): PartieReglee {
  return {
    hauteur: HAUTEURS[partie].defaut,
    colonnes: COLONNES_DE_L_APPLI[partie].map(([donnee, largeur]) => ({ titre: titreDeLAppli(partie, donnee)!, donnee, largeur })),
  };
}

/**
 * Le tableau de l'appli, tout prêt (sa demande du 27 décembre 2026 : « que
 * nous on ait un tableau déjà prêt ») : ce qu'il règle quand il n'a pas de
 * devis en cases à reprendre. Sans TVA à lui, ni ses colonnes ni sa case : il
 * ne règle pas ce que son devis n'imprimera pas.
 */
export const formeDeLAppli = (s: Situation): FormeEnCases => ({
  cases: partieDeLAppli("cases"),
  lignes: sansLesDonnees(partieDeLAppli("lignes"), donneesInterdites(s).lignes),
  tva: { ...partieDeLAppli("tva"), retiree: s.sansTva },
  totaux: sansLesDonnees(partieDeLAppli("totaux"), donneesInterdites(s).totaux),
});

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
function avecLesObligatoires(p: PartieReglee, partie: Partie, s: Pick<Situation, "sansTva">, permise: number): PartieReglee {
  let r = p;
  for (const donnee of obligatoires(partie, s)) {
    if (r.colonnes.some((c) => c.donnee === donnee)) continue;
    const colonne = { titre: titreDeLAppli(partie, donnee)!, donnee };
    const ajoutee = avecUneColonne(r, colonne, partie, permise);
    if (ajoutee) {
      r = ajoutee;
      continue;
    }
    const vides = r.colonnes.map((c, i) => [c, i] as const).filter(([c]) => !c.donnee || !obligatoires(partie, s).includes(c.donnee));
    if (vides.length === 0) continue;
    const [, i] = vides.reduce((a, b) => (b[0].largeur > a[0].largeur ? b : a));
    r = { ...r, colonnes: r.colonnes.map((c, j) => (j === i ? { ...c, ...colonne } : c)) };
  }
  return r;
}

function lirePartie(partie: Partie, brut: unknown): PartieReglee | null {
  const { hauteur, colonnes } = objet(brut);
  const lues = (Array.isArray(colonnes) ? colonnes : []).flatMap((c): Colonne[] => {
    const { titre, donnee, largeur } = objet(c);
    if (typeof titre !== "string" || typeof largeur !== "number" || !Number.isFinite(largeur) || largeur <= 0) return [];
    if (donnee !== null && !estUneDonnee(partie, donnee)) return [];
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
 * ramenées à ce que la page tient.
 */
export function lireForme(brut: unknown): FormeEnCases | null {
  const r = objet(brut);
  const lignes = lirePartie("lignes", r.lignes);
  if (!lignes) return null;
  const tva = lirePartie("tva", r.tva);
  return tenirSurLaPage({
    cases: lirePartie("cases", r.cases) ?? partieDeLAppli("cases"),
    lignes,
    tva: { ...(tva ?? partieDeLAppli("tva")), retiree: tva ? objet(r.tva).retiree === true : true },
    totaux: lirePartie("totaux", r.totaux) ?? partieDeLAppli("totaux"),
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
export function formeLue(lue: Partial<Record<Partie, readonly ColonneLue[]>>, s: Pick<Situation, "sansTva">): FormeEnCases | null {
  const partieLue = (partie: Partie): PartieReglee | null => {
    const colonnes = (lue[partie] ?? [])
      .map((c) => ({ titre: c.titre.trim().slice(0, 40), largeur: c.largeur }))
      .filter((c) => c.titre && Number.isFinite(c.largeur) && c.largeur > 0)
      .slice(0, COLONNES_AU_PLUS[partie])
      .map((c) => ({ ...c, donnee: rangerLIntitule(partie, c.titre) }));
    return colonnes.length ? { hauteur: HAUTEURS[partie].defaut, colonnes } : null;
  };
  const lignes = partieLue("lignes");
  if (!lignes || lignes.colonnes.length < 2) return null;
  const tva = partieLue("tva");
  const bornee = tenirSurLaPage({
    cases: partieLue("cases") ?? partieDeLAppli("cases"),
    lignes,
    tva: { ...(tva ?? partieDeLAppli("tva")), retiree: !tva },
    totaux: partieLue("totaux") ?? partieDeLAppli("totaux"),
  });
  return {
    cases: avecLesObligatoires(bornee.cases, "cases", s, placeDeLaPartie(bornee, "cases")),
    lignes: avecLesObligatoires(bornee.lignes, "lignes", s, placeDeLaPartie(bornee, "lignes")),
    tva: bornee.tva,
    totaux: avecLesObligatoires(bornee.totaux, "totaux", s, placeDeLaPartie(bornee, "totaux")),
  };
}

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

export const REFUS_OBLIGATOIRE = "Obligatoire sur un devis : elle reste.";
export const REFUS_DERNIERE = "La dernière reste.";
export const REFUS_DERNIERE_TVA = "Pour l’enlever, retirez la case TVA.";
export const REFUS_PLUS_DE_PLACE = "Plus de place : rétrécissez une colonne.";

const avecLaPartie = (f: FormeEnCases, partie: Partie, p: PartieReglee): FormeEnCases =>
  partie === "tva" ? { ...f, tva: { ...f.tva, ...p } } : { ...f, [partie]: p };

const derniereObligatoire = (f: FormeEnCases, partie: Partie, i: number, s: Pick<Situation, "sansTva">) => {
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
export function remettreLeTitre(f: FormeEnCases, partie: Partie, i: number): FormeEnCases {
  const titre = titreDeLAppli(partie, f[partie].colonnes[i]?.donnee ?? null);
  return titre ? reecrire(f, partie, i, titre) : f;
}

/** « Ce qu'elle montre » : une donnée de sa partie, ou `null`, une case vide. */
export function montrerLaDonnee(f: FormeEnCases, partie: Partie, i: number, donnee: string | null, s: Pick<Situation, "sansTva">): Geste {
  if (!colonneValide(f, partie, i) || (donnee !== null && !estUneDonnee(partie, donnee))) return { forme: f };
  if (f[partie].colonnes[i].donnee === donnee) return { forme: f };
  if (derniereObligatoire(f, partie, i, s)) return { refus: REFUS_OBLIGATOIRE };
  const p = f[partie];
  return { forme: avecLaPartie(f, partie, { ...p, colonnes: p.colonnes.map((c, j) => (j === i ? { ...c, donnee } : c)) }) };
}

/** « Retirer la colonne » : sa largeur va à la plus large. */
export function retirerLaColonne(f: FormeEnCases, partie: Partie, i: number, s: Pick<Situation, "sansTva">): Geste {
  if (!colonneValide(f, partie, i)) return { forme: f };
  if (derniereObligatoire(f, partie, i, s)) return { refus: REFUS_OBLIGATOIRE };
  if (f[partie].colonnes.length < 2) return { refus: partie === "tva" ? REFUS_DERNIERE_TVA : REFUS_DERNIERE };
  return { forme: avecLaPartie(f, partie, sansLaColonne(f[partie], i)) };
}

/**
 * « Ajouter une colonne » : à droite, la première donnée qu'aucune ne montre,
 * à son intitulé ; toutes montrées, une case vide. Elle prend sa largeur à la
 * plus large.
 */
export function ajouterUneColonne(f: FormeEnCases, partie: Partie): Geste {
  const p = f[partie];
  const libre = DONNEES[partie].find((d) => !p.colonnes.some((c) => c.donnee === d.cle));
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
function avecLaDonnee(p: PartieReglee, partie: Partie, donnee: string, avant: string, permise: number): PartieReglee {
  if (p.colonnes.some((c) => c.donnee === donnee)) return p;
  const ajoutee = avecUneColonne(p, { titre: titreDeLAppli(partie, donnee)!, donnee }, partie, permise);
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
 * - ce qu'un devis doit porter et qui manquerait s'ajoute.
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
  if (s.remise) lignes = avecLaDonnee(lignes, "lignes", "remise", "montant", toute);
  lignes = avecLesObligatoires(lignes, "lignes", s, toute);

  const bande = placeDeLaPartie(f, "totaux");
  let totaux = sansLesDonnees(f.totaux, totauxInterdits);
  if (s.remise) totaux = avecLaDonnee(totaux, "totaux", "remise", "ht", bande);
  if (s.mainDoeuvre) totaux = avecLaDonnee(totaux, "totaux", "mo", "tva", bande);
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

const compte = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

/**
 * Le nom d'une partie lue, tel que l'étape « Lu » de sa planche l'écrit sur son
 * cadre : « 3 cases », « 6 colonnes », « TVA par taux », « 5 totaux ». Compté
 * sur SON devis (sa demande : « que l'outil comprenne […] que c'est un devis
 * sous format tableau ») : ce que l'appli y ajoute ensuite n'a pas été lu.
 */
export function nomDeLaPartieLue(partie: Partie, lues: number): string {
  if (partie === "cases") return compte(lues, "case", "cases");
  if (partie === "lignes") return compte(lues, "colonne", "colonnes");
  if (partie === "tva") return "TVA par taux";
  return compte(lues, "total", "totaux");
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

