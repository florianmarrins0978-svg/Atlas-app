import Decimal from "decimal.js";
import { tauxDeLaLigne, totauxAvecReduction, type LigneRemisable } from "@/lib/reduction-devis";
import { LIBELLE_TOTAL_A_PAYER, LIBELLE_TOTAL_TTC, libelleDeLaTva } from "@/lib/lignes-du-papier";
import { enEuros } from "@/lib/euros";

/**
 * La TVA d'un relevé, découpée par taux, pour qu'elle se vérifie à la calculette.
 *
 * **Sa demande du 25 septembre 2026**, planche
 * `appli/tva-collectee-a-la-calculette.html` : *« il faudrait savoir c'est une
 * TVA à combien »*. Chaque ligne de la page dit son taux ; à 20 %, le montant
 * ÷ 6 redonne la TVA, à 10 %, ÷ 11.
 *
 * **Le piège, et il était dans le dépôt.** Le relevé portait un seul taux par
 * facture, `tauxDeLaFacture` : TVA ÷ HT de la facture entière. Sur une facture
 * qui mêle 10 % et 20 % (migration 0073), il rend une moyenne, 17,18 % par
 * exemple, qui n'est pas un taux et ne se vérifie pas. Le taux vrai vit sur
 * chaque ligne de la pièce : une facture mixte donne donc une part par taux.
 *
 * **Rien ici ne décide de la TVA due.** Les montants d'une entrée du relevé
 * sortent d'`entreesDuReleve`, et ce fichier ne fait que les RÉPARTIR : la
 * somme des parts retombe au centime sur l'entrée, toujours. Une répartition
 * qui changerait un total ferait deux relevés pour une seule période.
 */

/** Ce qu'une pièce porte à un taux : sa base et sa TVA. */
export type CategoriePiece = { taux: string; ht: string; tva: string };

/** Une part d'une ligne du relevé. `taux` nul : la pièce ne le dit pas. */
export type PartDuTaux = { taux: string | null; tva: string; ttc: string };

/**
 * Comment une ligne du relevé se répartit entre les taux de sa pièce.
 *
 * `parts` : ce qu'elle compte à chaque taux, exactement (un acompte, ce qu'il
 * a figé ; un règlement payé d'abord au taux le plus haut ; l'émission, ce
 * qui reste une fois les acomptes déclarés). `poids` : ce qui la répartit au
 * prorata, à la pièce (un règlement à proportion, un avoir). Elle sort
 * d'`entreesDuReleve`, qui seule sait ce que la ligne compte.
 */
export type Repartition = { parts: readonly CategoriePiece[] } | { poids: readonly CategoriePiece[] };

/**
 * Les catégories d'une facture, telles que son papier les imprime.
 *
 * **Le même calcul que l'émission** (`totauxAvecReduction`), remise comprise :
 * une seconde façon de ventiler finirait par donner une autre TVA que celle
 * écrite sur la facture (`CLAUDE.md` §3).
 */
export function categoriesDeLaFacture(
  lignes: readonly LigneRemisable[],
  tauxDuDocument: string,
  reductionPourcent: string | null
): CategoriePiece[] {
  return totauxAvecReduction(lignes, tauxDuDocument, reductionPourcent).parTaux.map((c) => ({
    taux: c.taux,
    ht: c.baseHt,
    tva: c.tva,
  }));
}

/**
 * Les catégories d'un avoir, lues sur ses lignes enregistrées.
 *
 * Un avoir partiel ne porte qu'un taux (`calculerAvoir` refuse de partager une
 * somme entre deux) ; un avoir total reprend toutes les lignes de la facture.
 * Sa TVA se répartit alors au prorata de la TVA de chaque base, et le centime
 * d'arrondi va à la plus grosse : la somme retombe sur ce que l'avoir retire.
 */
export function categoriesDeLAvoir(avoir: {
  totalTva: string;
  lignes: readonly { totalHt: string; tauxTva: string }[];
}): CategoriePiece[] {
  const ht = new Map<string, Decimal>();
  for (const l of avoir.lignes) {
    const taux = tauxDeLaLigne(l, l.tauxTva);
    ht.set(taux, (ht.get(taux) ?? new Decimal(0)).plus(new Decimal(l.totalHt)));
  }
  const taux = [...ht.keys()];
  const poids = taux.map((t) => ht.get(t)!.times(new Decimal(t)));
  const tva = repartirAuProrata(new Decimal(avoir.totalTva), poids);
  return taux.map((t, i) => ({ taux: t, ht: ht.get(t)!.toFixed(2), tva: tva[i]!.toFixed(2) }));
}

/**
 * Ce qui reste à chaque taux une fois les avoirs retirés.
 *
 * Aux encaissements, un règlement se compte au prorata de la facture APRÈS ses
 * avoirs (`apresAvoirs`) : ses parts doivent l'être aussi, sinon un avoir sur
 * la ligne à 10 % laisserait croire que le client paie encore du 10 %.
 */
export function retirerLesAvoirs(
  facture: readonly CategoriePiece[],
  avoirs: readonly (readonly CategoriePiece[])[]
): CategoriePiece[] {
  const net = new Map(facture.map((c) => [c.taux, { ht: new Decimal(c.ht), tva: new Decimal(c.tva) }]));
  for (const avoir of avoirs) {
    for (const c of avoir) {
      const n = net.get(c.taux) ?? { ht: new Decimal(0), tva: new Decimal(0) };
      net.set(c.taux, { ht: n.ht.minus(new Decimal(c.ht)), tva: n.tva.minus(new Decimal(c.tva)) });
    }
  }
  return [...net.entries()]
    .filter(([, n]) => n.ht.plus(n.tva).greaterThan(0))
    .map(([taux, n]) => ({ taux, ht: n.ht.toFixed(2), tva: n.tva.toFixed(2) }));
}

/** Ce qu'il faut d'une ligne du relevé pour la ranger sous sa pièce. */
export type LigneDUnePiece = {
  factureId: string | null;
  numeroCommercial: string;
  motif?: "emission" | "paiement" | "avoir" | "acompte";
  dateEmission: string;
  totalTva: string;
  totalTtc: string;
  repartition: Repartition;
};

/** Une pièce de la page « TVA collectée » : ses lignes du relevé, additionnées, et leurs parts par taux. */
export type PieceRegroupee<L> = {
  /** Ce qui la distingue des autres pièces du relevé : la clé de sa rangée à l'écran. */
  cle: string;
  lignes: [L, ...L[]];
  /** Le premier et le dernier jour de ses lignes, pour « du 21/12 au 23/12 ». */
  premierJour: string;
  dernierJour: string;
  totalTva: string;
  totalTtc: string;
  parts: PartDuTaux[];
};

/**
 * **UNE LIGNE PAR FACTURE**, sa planche A du 26 décembre 2026
 * (`appli/soignee/tva-collectee-par-facture.html`) : *« c'est hyper brouillon
 * [...] il y a des TVA qui sont liés à des acomptes »*. Le relevé fait une
 * ligne par règlement, et la page en faisait une par règlement ET par taux :
 * une facture payée en trois fois revenait trois fois.
 *
 * **Ce qu'est une pièce** : la facture, pour ses règlements (ou son émission,
 * aux débits) ; l'avoir, sous son numéro ; l'acompte reçu avant la facture,
 * sous le devis qui le justifie. Chacune reste la pièce qu'un contrôle
 * demanderait. L'ordre est celui du relevé : la pièce du dernier règlement en
 * tête (sa règle du 22 septembre 2026).
 *
 * **Chaque ligne dit elle-même comment elle se répartit** (`repartition`,
 * sortie d'`entreesDuReleve`) : la page ne relit pas les lignes de la facture
 * pour le deviner, et ne peut donc pas dire un autre partage que celui que la
 * règle a compté (`partsDesLignes`). Le relevé, lui, ne bouge pas : ses lignes
 * et son total sont ceux de Ma TVA.
 */
export function regrouperParPiece<L extends LigneDUnePiece>(lignes: readonly L[]): PieceRegroupee<L>[] {
  // Une pièce naît de sa première ligne : elle n'est jamais vide.
  const pieces = new Map<string, [L, ...L[]]>();
  for (const l of lignes) {
    const cle = l.motif === "avoir" || l.motif === "acompte" ? `${l.motif}|${l.numeroCommercial}` : `facture|${l.factureId}`;
    const piece = pieces.get(cle);
    if (piece) piece.push(l);
    else pieces.set(cle, [l]);
  }
  return [...pieces.entries()].map(([cle, siennes]) => {
    const jours = siennes.map((l) => l.dateEmission).sort();
    return {
      cle,
      lignes: siennes,
      premierJour: jours[0]!,
      dernierJour: jours[jours.length - 1]!,
      totalTva: totalDesLignes(siennes, "totalTva").toFixed(2),
      totalTtc: totalDesLignes(siennes, "totalTtc").toFixed(2),
      parts: partsDesLignes(siennes),
    };
  });
}

const totalDesLignes = (ls: readonly { totalTva: string; totalTtc: string }[], k: "totalTva" | "totalTtc") =>
  ls.reduce((a, l) => a.plus(new Decimal(l[k])), new Decimal(0));

/** Le même taux écrit « 20 » ou « 20.00 » reste un seul taux. */
const cleDuTaux = (taux: string) => new Decimal(taux).toFixed(2);

/**
 * Une part qui porte quelque chose : un montant ou une TVA non nuls. Une part
 * à zéro ne s'écrit nulle part (ni au relevé, ni figée sur un acompte) ; une
 * part négative, la régularisation du solde, si.
 */
export const porteUnMontant = (...montants: readonly Decimal.Value[]) => montants.some((m) => !new Decimal(m).isZero());

/**
 * Ce que des lignes du relevé comptent à chaque taux, ensemble.
 *
 * Une ligne à `parts` y apporte les siennes, telles quelles : elles sont
 * exactes, et une régularisation négative à un taux reste négative. Le
 * montant qu'elle a reçu en plus de ses parts (un règlement venu avant un
 * avoir) va au taux le plus haut, sans TVA : l'argent reçu en trop n'en porte
 * pas, comme au relevé.
 *
 * Les lignes à `poids` se répartissent ENSEMBLE, d'un seul arrondi : chacune
 * apporte ce qu'elle compte à chaque taux, au prorata de ses poids et sans
 * arrondi, puis la somme se répartit d'un coup (`ventilerParTaux`).
 * Additionner des parts déjà arrondies laisserait un centime d'écart avec les
 * taux que la facture imprime, ceux que la visionneuse surligne ; additionner
 * les poids pèserait un petit règlement comme la facture entière.
 *
 * Une ligne sans taux lisible reste à part : elle se dit « non noté », elle
 * ne se fond pas dans les taux des autres.
 */
export function partsDesLignes(lignes: readonly LigneDUnePiece[]): PartDuTaux[] {
  const exactes = new Map<string, { taux: string; ttc: Decimal; tva: Decimal }>();
  const ajouter = (taux: string, ttc: Decimal, tva: Decimal) => {
    const e = exactes.get(cleDuTaux(taux)) ?? { taux, ttc: new Decimal(0), tva: new Decimal(0) };
    exactes.set(cleDuTaux(taux), { taux: e.taux, ttc: e.ttc.plus(ttc), tva: e.tva.plus(tva) });
  };
  const comptees = new Map<string, { taux: string; ht: Decimal; tva: Decimal }>();
  const nonNotees: PartDuTaux[] = [];
  const pesees: LigneDUnePiece[] = [];
  const sansTaux: LigneDUnePiece[] = [];
  for (const l of lignes) {
    if ("parts" in l.repartition) {
      const parts = l.repartition.parts.filter((c) => porteUnMontant(c.ht, c.tva));
      if (parts.length === 0) {
        if (porteUnMontant(l.totalTtc, l.totalTva)) sansTaux.push(l);
        continue;
      }
      for (const x of parts) ajouter(x.taux, new Decimal(x.ht).plus(new Decimal(x.tva)), new Decimal(x.tva));
      const enTrop = new Decimal(l.totalTtc).minus(parts.reduce((a, x) => a.plus(new Decimal(x.ht)).plus(new Decimal(x.tva)), new Decimal(0)));
      if (!enTrop.isZero()) {
        const haut = [...parts].sort((a, b) => new Decimal(b.taux).comparedTo(new Decimal(a.taux)))[0]!;
        ajouter(haut.taux, enTrop, new Decimal(0));
      }
      continue;
    }
    const poids = l.repartition.poids.filter((c) => new Decimal(c.ht).plus(new Decimal(c.tva)).greaterThan(0));
    if (poids.length === 0) {
      sansTaux.push(l);
      continue;
    }
    pesees.push(l);
    const poidsTtc = poids.reduce((a, c) => a.plus(new Decimal(c.ht)).plus(new Decimal(c.tva)), new Decimal(0));
    const poidsTva = poids.reduce((a, c) => a.plus(new Decimal(c.tva)), new Decimal(0));
    for (const c of poids) {
      const ttc = new Decimal(l.totalTtc).times(new Decimal(c.ht).plus(new Decimal(c.tva))).dividedBy(poidsTtc);
      const tva = poidsTva.isZero() ? new Decimal(0) : new Decimal(l.totalTva).times(new Decimal(c.tva)).dividedBy(poidsTva);
      const n = comptees.get(cleDuTaux(c.taux)) ?? { taux: c.taux, ht: new Decimal(0), tva: new Decimal(0) };
      comptees.set(cleDuTaux(c.taux), { taux: n.taux, ht: n.ht.plus(ttc.minus(tva)), tva: n.tva.plus(tva) });
    }
  }
  if (pesees.length > 0) {
    // Ce que les lignes ont compté à chaque taux, au plein de sa précision :
    // c'est le poids de la répartition, qui seule arrondit. Un poids se lit en
    // positif : un avoir compte en moins, et ses taux restent les siens.
    const signe = totalDesLignes(pesees, "totalTtc").isNegative() ? -1 : 1;
    const categories = [...comptees.values()].map((n) => ({ taux: n.taux, ht: n.ht.times(signe).toString(), tva: n.tva.times(signe).toString() }));
    for (const p of ventilerParTaux({ tva: totalDesLignes(pesees, "totalTva").toFixed(2), ttc: totalDesLignes(pesees, "totalTtc").toFixed(2) }, categories)) {
      if (p.taux === null) nonNotees.push(p);
      else ajouter(p.taux, new Decimal(p.ttc), new Decimal(p.tva));
    }
  }
  const avecTaux = [...exactes.values()]
    .sort((a, b) => new Decimal(b.taux).comparedTo(new Decimal(a.taux)))
    .map((e) => ({ taux: e.taux, tva: e.tva.toFixed(2), ttc: e.ttc.toFixed(2) }));
  // Un taux qu'une régularisation a ramené à zéro ne fait pas une rangée de
  // zéros, tant qu'un autre en reste.
  const nonNuls = avecTaux.filter((p) => porteUnMontant(p.ttc, p.tva));
  const parts: PartDuTaux[] = [...(nonNuls.length > 0 ? nonNuls : avecTaux.slice(0, 1)), ...nonNotees];
  if (sansTaux.length > 0) parts.push(...ventilerParTaux({ tva: totalDesLignes(sansTaux, "totalTva").toFixed(2), ttc: totalDesLignes(sansTaux, "totalTtc").toFixed(2) }, []));
  if (parts.length === 0) parts.push(...ventilerParTaux({ tva: totalDesLignes(lignes, "totalTva").toFixed(2), ttc: totalDesLignes(lignes, "totalTtc").toFixed(2) }, []));
  return parts;
}

/**
 * Ce que la facture ouverte depuis une pièce surligne (sa demande du
 * 26 décembre 2026 : *« ça ouvre du coup la facture avec la ligne surlignée de
 * ce qui correspond à l'encaissé et à la TVA »*).
 *
 * Chaque « TVA 20 % » de ses taux ; le « Total TTC » seulement quand la pièce
 * compte la facture entière (payée dans la période, ou émise aux débits sans
 * acompte avant elle). En partie, le total n'est pas ce qui compte : il ne se
 * surligne pas, et la note dit ce qui compte, sur quoi. `compte` est le mot
 * de la colonne et la période, « Encaissé en décembre » : la facture dit ce
 * que la page disait.
 */
export function surlignageDeLaPiece(
  piece: { totalTtc: string; parts: readonly PartDuTaux[] },
  ttcDeLaFacture: string,
  compte: string
): { libelles: string[]; note: string | null } {
  const entiere = new Decimal(piece.totalTtc).equals(new Decimal(ttcDeLaFacture));
  // Une part sans TVA n'a pas de rangée sur le papier : une facture
  // autoliquidée n'en imprime aucune (`sansTva`, `facture-pdf.ts`).
  const tva = piece.parts.flatMap((p) => (p.taux === null || new Decimal(p.tva).isZero() ? [] : [libelleDeLaTva(p.taux)]));
  // Le total porte l'un ou l'autre nom selon que le papier a une taxe ; il n'y
  // en a qu'un sur la feuille, et c'est lui que la visionneuse trouve.
  return entiere
    ? { libelles: [...tva, LIBELLE_TOTAL_TTC, LIBELLE_TOTAL_A_PAYER], note: null }
    : { libelles: tva, note: `${compte} : ${enEuros(piece.totalTtc)} sur ${enEuros(ttcDeLaFacture)}` };
}

/**
 * Une ligne du relevé, découpée entre les taux de sa pièce.
 *
 * Le montant se répartit au prorata du TTC de chaque taux, la TVA au prorata
 * de la TVA de chaque taux ; chacun des deux retombe au centime sur l'entrée.
 * Une pièce à un seul taux rend une seule part, identique à l'entrée.
 *
 * **Sans catégorie lisible, le taux reste nul** : il se dit « non noté » à
 * l'écran, il ne se devine pas (`docs/AGENT.md` §3).
 */
export function ventilerParTaux(
  entree: { tva: string; ttc: string },
  categories: readonly CategoriePiece[]
): PartDuTaux[] {
  const utiles = categories.filter((c) => new Decimal(c.ht).plus(new Decimal(c.tva)).greaterThan(0));
  if (utiles.length === 0) return [{ taux: null, tva: new Decimal(entree.tva).toFixed(2), ttc: new Decimal(entree.ttc).toFixed(2) }];
  if (utiles.length === 1) {
    return [{ taux: utiles[0]!.taux, tva: new Decimal(entree.tva).toFixed(2), ttc: new Decimal(entree.ttc).toFixed(2) }];
  }
  const ttc = repartirAuProrata(
    new Decimal(entree.ttc),
    utiles.map((c) => new Decimal(c.ht).plus(new Decimal(c.tva)))
  );
  const tva = repartirAuProrata(
    new Decimal(entree.tva),
    utiles.map((c) => new Decimal(c.tva))
  );
  // Le plus fort taux en tête : c'est l'ordre du récapitulatif en bas de page.
  return utiles
    .map((c, i) => ({ taux: c.taux, tva: tva[i]!.toFixed(2), ttc: ttc[i]!.toFixed(2) }))
    .sort((a, b) => new Decimal(b.taux).comparedTo(new Decimal(a.taux)));
}

/** Une ligne du récapitulatif : un taux, ce qu'il pèse, et s'il manque un montant. */
export type RecapDuTaux = { taux: string | null; tva: string; ttc: string; montantManquant: boolean };

/**
 * Le récapitulatif par taux, du plus fort au plus faible, « sans taux » en
 * dernier. C'est aussi ce que la déclaration demande.
 *
 * `ttc` nul sur une part (un achat écrit à la main sans son montant) ne compte
 * pas pour zéro en silence : `montantManquant` le dit, et l'écran l'écrit.
 */
export function recapParTaux(parts: readonly { taux: string | null; tva: string; ttc: string | null }[]): RecapDuTaux[] {
  const groupes = new Map<string | null, { tva: Decimal; ttc: Decimal; manque: boolean }>();
  for (const p of parts) {
    const cle = p.taux === null ? null : new Decimal(p.taux).toFixed(2);
    const g = groupes.get(cle) ?? { tva: new Decimal(0), ttc: new Decimal(0), manque: false };
    g.tva = g.tva.plus(new Decimal(p.tva));
    if (p.ttc === null) g.manque = true;
    else g.ttc = g.ttc.plus(new Decimal(p.ttc));
    groupes.set(cle, g);
  }
  return [...groupes.entries()]
    .sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : new Decimal(b).comparedTo(new Decimal(a))))
    .map(([taux, g]) => ({ taux, tva: g.tva.toFixed(2), ttc: g.ttc.toFixed(2), montantManquant: g.manque }));
}

/** « 20.00 » devient « 20 % », « 5.50 » devient « 5,5 % ». */
export function tauxLisible(taux: string): string {
  return `${new Decimal(taux).toString().replace(".", ",")} %`;
}

/**
 * Un montant partagé au prorata de poids, arrondi au centime (ou à l'unité,
 * pour des pourcentages dits en mots), dont la somme retombe exactement sur le
 * montant : le reste va au plus gros poids, là où il pèse le moins (même règle
 * que la remise, `totauxAvecReduction`).
 */
export function repartirAuProrata(montant: Decimal, poids: readonly Decimal[], decimales = 2): Decimal[] {
  const total = poids.reduce((acc, p) => acc.plus(p), new Decimal(0));
  if (total.isZero()) return poids.map((_, i) => (i === 0 ? montant : new Decimal(0)));
  let plusGros = 0;
  poids.forEach((p, i) => {
    if (p.greaterThan(poids[plusGros]!)) plusGros = i;
  });
  const parts = poids.map((p) => montant.times(p).dividedBy(total).toDecimalPlaces(decimales));
  const ecart = montant.minus(parts.reduce((acc, p) => acc.plus(p), new Decimal(0)));
  parts[plusGros] = parts[plusGros]!.plus(ecart);
  return parts;
}
