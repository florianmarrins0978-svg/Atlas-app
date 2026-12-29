import Decimal from "decimal.js";
import { enEuros } from "./euros";
import { porteUnMontant, repartirAuProrata, tauxLisible, type CategoriePiece } from "./tva-par-taux";
import type { PartFigee, TvaDeLAcompte } from "./exigibilite-tva";
import { enListe } from "./en-liste";

/**
 * COMMENT UN RÈGLEMENT SE PARTAGE ENTRE LES TAUX DE SA PIÈCE.
 *
 * **Sa décision du 27 décembre 2026**, sur la planche
 * `appli/soignee/tva-acomptes-a-part.html` : *« Une facture à deux taux je
 * choisis la D / Et pour les accompte je veux que tu fasse aussi la D »*, puis
 * *« Oui code la D avec le réglage »*. Son idée de la veille : *« si on fait un
 * accompte a 20 et a la fin l'ensemble de la facture on régule »*.
 *
 * **Deux méthodes, un réglage** (`CLAUDE.md` § 3 : une règle qui dépend de la
 * situation devient un réglage) :
 *   • `proportion`, le défaut : un règlement paie un peu de chaque taux, à
 *     proportion de ce que la pièce porte à chacun. C'est la méthode des autres
 *     logiciels et du guide de la facture électronique
 *     (`docs/lot-planche-tva-acomptes-a-part.md`, « La méthode, vérifiée »).
 *   • `taux_haut`, la sienne : les règlements, dans l'ordre où l'argent entre,
 *     paient d'abord la part au taux le plus haut, puis la suivante. Aucun texte
 *     ne tranche le partage entre taux ; un acompte paie les travaux qu'il
 *     désigne (rescrit BOI-RES-TVA-000213), et celle-ci désigne d'office la part
 *     au taux le plus haut. Elle ne met jamais la TVA en retard. Sa comptable
 *     la valide avant qu'il la coche.
 *
 * **Le mot est écrit en base** (migration 0268) : il ne change pas.
 */
export type MethodeDesTaux = "proportion" | "taux_haut";

/**
 * La méthode qui partage les règlements d'une facture : celle figée à son
 * émission, **sauf quand l'un de ses acomptes a déjà payé d'abord le taux le
 * plus haut**. Ce qu'il a déclaré ne bouge plus (migration 0255) ; le reste,
 * partagé à proportion de toute la facture, ne retomberait plus sur ce
 * qu'elle imprime à chaque taux. Il ne peut que finir dans le même ordre.
 *
 * C'est le cas d'un artisan qui revient à la proportion (sa comptable refuse)
 * quand des acomptes sont déjà reçus sur des chantiers ouverts : le réglage
 * dit déjà que « les acomptes déjà reçus ne changent pas ».
 */
export function methodeDeLaFacture(aLEmission: MethodeDesTaux, acomptes: readonly MethodeDesTaux[]): MethodeDesTaux {
  return acomptes.includes("taux_haut") ? "taux_haut" : aLEmission;
}

/**
 * La méthode qu'un acompte a figée le jour reçu. Il ne porte le mot que figé
 * d'abord au taux le plus haut sur un devis à plusieurs taux
 * (`partsDeLAcompte`) : sans lui, il a été figé à proportion (un devis à un
 * seul taux, ou reçu avant ce réglage). **Corrigé, il garde la sienne** : le
 * réglage dit que les acomptes déjà reçus ne changent pas.
 */
export function methodeDeLAcompte(tva: Pick<TvaDeLAcompte, "methode">): MethodeDesTaux {
  return tva.methode === "taux_haut" ? "taux_haut" : "proportion";
}

/** Ce qui reste dû à un taux, en cours de partage. */
type Reste = { taux: string; ttc: Decimal; tva: Decimal };

/**
 * Les parts de chaque montant, dans l'ordre où l'argent est entré, payées
 * d'abord au taux le plus haut.
 *
 * `restes` : ce que la pièce doit encore à chaque taux (sa base et sa TVA),
 * une fois retiré ce qui est déjà déclaré ; un taux peut y être négatif, quand
 * un acompte en a pris plus que la facture n'en porte. `solde` : le dernier
 * montant solde la pièce.
 *
 * **La TVA d'un morceau se lit sur ce qui reste à son taux** (TVA ÷ TTC qui
 * restent), pas sur le taux affiché : la pièce a arrondi la sienne à ses
 * lignes, et c'est elle qui doit retomber. **Le morceau qui finit un taux en
 * prend exactement la TVA**, et le montant qui solde la pièce prend exactement
 * ce qui reste à chaque taux, régularisation négative comprise : la TVA de
 * chaque taux retombe au centime sur celle de la pièce.
 *
 * Un montant qui dépasse ce qui reste (un avoir venu après des règlements) va,
 * pour ce qui dépasse, au taux le plus haut : la règle ne lève jamais, elle est
 * appelée depuis des actions serveur (`AGENTS.md`).
 */
export function partsDAbordLePlusHaut(restes: readonly CategoriePiece[], montants: readonly string[], solde: boolean): PartFigee[][] {
  const r: Reste[] = restes
    .map((c) => ({ taux: c.taux, ttc: new Decimal(c.ht).plus(c.tva), tva: new Decimal(c.tva) }))
    .sort((a, b) => new Decimal(b.taux).comparedTo(new Decimal(a.taux)));
  return montants.map((m, k) => {
    const parts = new Map<string, { ttc: Decimal; tva: Decimal }>();
    const prendre = (taux: string, ttc: Decimal, tva: Decimal) => {
      const p = parts.get(taux) ?? { ttc: new Decimal(0), tva: new Decimal(0) };
      parts.set(taux, { ttc: p.ttc.plus(ttc), tva: p.tva.plus(tva) });
    };
    if (solde && k === montants.length - 1) {
      for (const x of r.filter((y) => porteUnMontant(y.ttc, y.tva))) prendre(x.taux, x.ttc, x.tva);
      for (const x of r) {
        x.ttc = new Decimal(0);
        x.tva = new Decimal(0);
      }
    } else {
      let aPayer = new Decimal(m);
      for (const x of r) {
        if (aPayer.lessThanOrEqualTo(0)) break;
        if (x.ttc.lessThanOrEqualTo(0)) continue;
        const pris = Decimal.min(aPayer, x.ttc);
        const tva = pris.equals(x.ttc) ? x.tva : pris.times(x.tva).dividedBy(x.ttc).toDecimalPlaces(2);
        x.ttc = x.ttc.minus(pris);
        x.tva = x.tva.minus(tva);
        aPayer = aPayer.minus(pris);
        prendre(x.taux, pris, tva);
      }
      const [haut] = r;
      if (aPayer.greaterThan(0) && haut) {
        const tva = aPayer.times(haut.taux).dividedBy(new Decimal(100).plus(haut.taux)).toDecimalPlaces(2);
        haut.ttc = haut.ttc.minus(aPayer);
        haut.tva = haut.tva.minus(tva);
        prendre(haut.taux, aPayer, tva);
      }
    }
    return [...parts.entries()].map(([taux, p]) => ({ taux, ht: p.ttc.minus(p.tva).toFixed(2), tva: p.tva.toFixed(2) }));
  });
}

/** Les taux d'une liste, lus : « 20 % », « 20 % et 10 % ». */
const enMots = (taux: readonly string[]) => enListe(taux.map(tauxLisible));

const pareil = (a: string, b: string) => new Decimal(a).equals(new Decimal(b));

/**
 * POURQUOI CE RÈGLEMENT A CES TAUX, en une phrase : sa demande du 27 décembre
 * 2026, *« il faut expliquer pq il y a deux tva sur un paiement »*. La page
 * TVA collectée l'ouvre sous le règlement touché (l'écran montre, il
 * n'explique pas : la phrase ne vient qu'au geste). Les mots sont ceux de sa
 * planche (`appli/soignee/tva-acomptes-a-part.html`), sauf « La facture
 * finale le reprendra à 20 % » : la facture de Cause reprend un acompte en
 * TTC, sans taux (`facture-pdf.ts`), et la phrase mentirait.
 *
 * `categories` : ce que la pièce porte à chaque taux, la facture (avoirs
 * retirés) ou le devis d'un acompte ; `parts` : ce que ce règlement paie à
 * chaque taux. `null` : la pièce n'a qu'un taux, il n'y a rien à expliquer.
 * `qui` : un acompte reçu avant sa facture, ou un règlement de la facture ;
 * sans devis, un acompte a la facture pour pièce (migration 0274).
 */
export function pourquoiCesTaux(o: {
  methode: MethodeDesTaux;
  piece: "facture" | "devis";
  qui: "acompte" | "reglement";
  categories: readonly CategoriePiece[];
  parts: readonly { taux: string | null; ttc: string }[];
  /** Le règlement solde la facture : il prend ce qui reste à chaque taux. */
  solde: boolean;
}): string | null {
  const dela = o.piece === "facture" ? "de la facture" : "du devis";
  const desTaux = o.categories
    .map((c) => ({ taux: c.taux, ttc: new Decimal(c.ht).plus(c.tva) }))
    .filter((c) => c.ttc.greaterThan(0))
    .sort((a, b) => new Decimal(b.taux).comparedTo(new Decimal(a.taux)));
  if (desTaux.length < 2) return null;
  if (o.methode === "proportion") {
    // Arrondis un à un, trois tiers feraient 99 % : les parts dites font 100.
    const pourcents = repartirAuProrata(new Decimal(100), desTaux.map((c) => c.ttc), 0);
    const parts = desTaux.map((c, i) => `${pourcents[i]!.toString()} % à ${tauxLisible(c.taux)}`);
    return `${o.qui === "acompte" ? "Un acompte" : "Un règlement"} paie ${o.piece === "facture" ? "toute la facture" : "tout le devis"}, à proportion de ses taux : ${parts.join(", ")}.`;
  }
  const siennes = o.parts
    .filter((p): p is { taux: string; ttc: string } => p.taux !== null && !new Decimal(p.ttc).isZero())
    .sort((a, b) => new Decimal(b.taux).comparedTo(new Decimal(a.taux)));
  if (siennes.length === 0) return null;
  // **Le règlement qui solde prend ce qui reste à chaque taux** : il finit
  // toutes les parts à la fois, il n'en « commence » aucune (trouvé par la
  // revue du lot). Il ramène aussi chaque taux à ce que la facture porte,
  // quand un acompte payé d'abord au taux le plus haut en avait pris plus.
  if ((o.solde && siennes.length > 1) || siennes.some((p) => new Decimal(p.ttc).isNegative())) return `Il solde la facture, taux par taux.`;
  const [haut] = desTaux;
  const laPart = (taux: string) => {
    const c = desTaux.find((x) => pareil(x.taux, taux));
    return `la part à ${tauxLisible(taux)} ${dela}${c ? ` (${enEuros(c.ttc.toFixed(2))})` : ""}`;
  };
  const premier = siennes[0]!.taux;
  if (siennes.length > 1) {
    const finis = siennes.slice(0, -1).map((p) => p.taux);
    const finit = finis.length === 1 ? laPart(finis[0]!) : `les parts à ${enMots(finis)} ${dela}`;
    return pareil(finis[0]!, haut!.taux) ? `Il finit ${finit}, payée en premier, puis commence la suivante.` : `Il finit ${finit}, puis commence la suivante.`;
  }
  if (pareil(premier, haut!.taux)) return `Il va à ${laPart(premier)}, payée en premier.`;
  const plusHauts = desTaux.filter((c) => new Decimal(c.taux).greaterThan(new Decimal(premier))).map((c) => c.taux);
  return plusHauts.length === 1
    ? `La part à ${tauxLisible(plusHauts[0]!)} ${dela} est déjà payée : il va à la part à ${tauxLisible(premier)}.`
    : `Les parts à ${enMots(plusHauts)} ${dela} sont déjà payées : il va à la part à ${tauxLisible(premier)}.`;
}
