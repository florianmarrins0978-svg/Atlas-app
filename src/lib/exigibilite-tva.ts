import Decimal from "decimal.js";
import { montantRecuAEcrire } from "./acomptes-facture";
import type { CeQueLOnFacture } from "./cadre-de-facturation";
import { porteUnMontant, retirerLesAvoirs, ventilerParTaux, type CategoriePiece, type Repartition } from "./tva-par-taux";
import { partsDAbordLePlusHaut, pourquoiCesTaux, type MethodeDesTaux } from "./methode-des-taux";

/**
 * Quand la TVA d'une facture devient exigible — et ce qu'un paiement partiel
 * fait entrer au relevé.
 *
 * **Sa demande, le 14 août 2026 :** *« si demain un client décide de ne pas me
 * payer une facture… est-ce qu'il y a une possibilité pour que la facture rentre
 * au relevé de TVA seulement une fois que le client m'a payé ? »* Puis, plus
 * précisément : *« lorsque la facture part, au lieu qu'elle rentre directement
 * dans le relevé, elle arrive dans un endroit en attente, et lorsque j'ai reçu
 * le paiement, je clique sur valider et boum, elle va dans le relevé. »*
 *
 * **Il avait raison, et la loi va dans son sens.** Pour une prestation de
 * services, la TVA est exigible **à l'encaissement** (CGI art. 269-2-c). Le
 * régime des **débits** — celui qu'Atlas appliquait jusqu'ici — est une OPTION
 * qui se demande à l'administration. Les deux existent, d'où le réglage : voir
 * `docs/QUESTIONS.md` §20 et `docs/A-FAIRE.md` §12.
 *
 * **Ce fichier ne touche pas à la base et ne connaît aucune entreprise.** Ce
 * sont des règles pures, éprouvables sans serveur — et c'est voulu : elles
 * décident de ce qui part à l'administration, et une règle qu'on ne peut
 * éprouver qu'en montant une base ne se relit pas.
 */

/** Les deux régimes. Le mot est écrit en base : il ne change pas. */
export type Exigibilite = "encaissements" | "debits";

/**
 * Ce que la règle lit d'une entreprise : son réglage, tel qu'il l'a écrit, et
 * ce qu'elle facture (« Vous facturez »).
 */
export type RegimeDeLEntreprise = { reglage: Exigibilite; vousFacturez: CeQueLOnFacture | null };

/**
 * LE RÉGIME DE CE QUI EST FACTURÉ — sa réponse A du 27 décembre 2026
 * (`appli/soignee/tva-d-une-vente.html`).
 *
 * **Une vente de biens n'a pas de choix** : sa TVA est due à la livraison, que
 * la facture date, ou à l'encaissement d'un acompte s'il vient avant (CGI, art.
 * 269, 1-a et 2-a ; BOI-TVA-BASE-20-10). C'est exactement le calcul des débits
 * (`entreesDuReleve`) : la facture entre le mois où elle part, un acompte reçu
 * avant elle le mois où il est reçu. L'option pour les débits ne vaut que pour
 * des prestations (art. 269, 2-c).
 *
 * **Des prestations, ou les deux, suivent le réglage** : une facture « Les
 * deux » se compte comme des prestations (la planche, sous réserve de sa
 * comptable). Une facture d'avant la migration 0262 n'a pas de catégorie : elle
 * le suit aussi, comme avant.
 *
 * **Elle s'applique une fois, à chaque facture, sur le réglage écrit** :
 * jamais sur un régime qu'elle aurait déjà rendu. Une prestation partie avant
 * qu'il ne réponde « Des ventes de biens » attend encore son paiement, et le
 * mois déjà déclaré ne bouge pas. Sur ce qu'il facture, elle dit ce que
 * l'écran annonce quand aucune facture ne parle : qui ne vend que des biens n'a
 * plus de choix, et son relevé se lit comme aux débits.
 */
export function regimeDeCeQuiEstFacture(categorie: CeQueLOnFacture | null, reglage: Exigibilite): Exigibilite {
  return laLoiFixeLeRegime(categorie) ? "debits" : reglage;
}

/**
 * Parmi des factures qui attendent leur paiement, celles dont la TVA l'attend
 * aussi : aucune aux débits, ni une vente de biens, déjà au relevé.
 */
export function dontLaTvaAttend<F extends { categorie: CeQueLOnFacture | null }>(factures: readonly F[], reglage: Exigibilite): F[] {
  return factures.filter((f) => regimeDeCeQuiEstFacture(f.categorie, reglage) === "encaissements");
}

/**
 * Les régimes que des lignes portent, les encaissements d'abord ; sans ligne,
 * celui qu'on annonce. La phrase d'un relevé ou d'un registre dit ce qu'il
 * contient : chez qui fait les deux, une vente entre à sa facture à côté des
 * règlements.
 */
export function regimesPresents(regimes: readonly Exigibilite[], sansLigne: Exigibilite): Exigibilite[] {
  const vus = new Set(regimes);
  return vus.size === 0 ? [sansLigne] : (["encaissements", "debits"] as const).filter((r) => vus.has(r));
}

/** Une vente de biens : aucun régime à choisir, Mon entreprise le dit sans le proposer. */
export function laLoiFixeLeRegime(categorie: CeQueLOnFacture | null): boolean {
  return categorie === "biens";
}

/**
 * Ce qu'un acompte reçu AVANT la facture a déclaré, taux par taux : sa base et
 * sa TVA, calculées le jour où il est noté sur le devis qui fait foi
 * (`partsDeLAcompte`), et figées sur sa ligne (migration 0255).
 */
export type PartFigee = { taux: string; ht: string; tva: string };

/** Ce que tout acompte fige, qu'il ait un devis ou non. */
type CeQuIlFige = {
  client: string | null;
  parts: PartFigee[];
  /**
   * Figée d'abord au taux le plus haut (migration 0268, `methode-des-taux.ts`),
   * avec ce que sa pièce portait à chaque taux ce jour-là : sa facture
   * d'acompte nomme la part qu'il paie, et la page TVA dit pourquoi. Absents :
   * un acompte figé à proportion, comme tous ceux d'avant ce réglage.
   * `devisParTaux` garde son nom, écrit en base (0268) : sans devis, c'est ce
   * que portait la facture en brouillon.
   */
  methode?: MethodeDesTaux;
  devisParTaux?: CategoriePiece[];
};

/**
 * Ce qui se fige sur la ligne d'un acompte reçu avant sa facture (migration
 * 0255) : ses parts, et la pièce que sa ligne du relevé nomme, avec son
 * client. La ligne reste la même après l'émission de la facture.
 *
 * **La pièce est son devis parti.** Sans devis, c'est sa facture d'acompte
 * (son « La A » du 28 décembre 2026, `appli/soignee/facture-d-acompte-pour-tous.html`) :
 * ses parts se calculent alors sur la facture en brouillon du chantier, et
 * seule la faire les fige. Un acompte sans devis qui a sa TVA a donc toujours
 * le numéro de sa facture d'acompte.
 */
export type TvaDeLAcompte = (CeQuIlFige & { devis: string }) | (CeQuIlFige & { devis: null; factureDAcompte: string });

/** Le numéro sous lequel l'acompte se déclare : son devis, ou sa facture d'acompte. */
export function pieceDeLAcompte(tva: TvaDeLAcompte): string {
  return tva.devis !== null ? tva.devis : tva.factureDAcompte;
}

/**
 * Comment les règlements d'une facture se partagent entre ses taux : la
 * méthode figée à son émission (migration 0268) et ce que la facture porte à
 * chaque taux, telle qu'émise (`categoriesDeLaFacture`). Lue par
 * `lireTauxDesFactures`, la même pour le relevé, le FEC et le dossier.
 */
export type TauxDeLaFacture = { methode: MethodeDesTaux; categories: readonly CategoriePiece[] };

/** Un règlement reçu : une date, un montant. Rien d'autre n'entre au calcul. */
export type Paiement = {
  /** Date civile `AAAA-MM-JJ` — c'est elle qui décide du trimestre. */
  date: string;
  /** Montant reçu, en euros TTC. */
  montant: string;
  /**
   * Un acompte reçu avant sa facture : la TVA qu'il a déclarée le jour où il
   * est entré (sa décision du 20 décembre 2026, *« Elle doit rentrer au relevé
   * de tva »*). Absent ou nul : un règlement de la facture, dont la part se
   * calcule sur elle.
   */
  figees?: readonly PartFigee[] | null;
};

/**
 * Un avoir fait sur la facture (migration 0101) : ce qu'il RETIRE, en positif,
 * et le jour où il a été émis.
 */
export type AvoirPourTva = {
  /** Le numéro de l'avoir : aux débits, c'est lui qui s'écrit au relevé. */
  numero: string;
  date: string;
  ht: string;
  tva: string;
  ttc: string;
  /** Ce qu'il retire à chaque taux (`categoriesDeLAvoir`) : un règlement se partage sur ce qui reste. */
  parTaux: readonly CategoriePiece[];
};

/**
 * Ce qu'une facture apporte au relevé : ses trois totaux, sa date, et les
 * avoirs qui la corrigent.
 *
 * **Les avoirs sont OBLIGATOIRES ici, pas facultatifs.** Un champ facultatif
 * laisserait un appelant les oublier, et l'écran réclamerait alors au client
 * une somme qu'un avoir a déjà annulée. Obligatoire, c'est le compilateur qui
 * trouve chaque endroit qui doit les lire.
 */
export type FacturePourTva = {
  dateEmission: string;
  totalHt: string;
  totalTva: string;
  totalTtc: string;
  avoirs: readonly AvoirPourTva[];
};

/**
 * Ce qui entre au relevé, ligne par ligne.
 *
 * Une facture produit **une** entrée aux débits (elle-même, à l'émission) et
 * **autant d'entrées que de règlements** aux encaissements.
 */
export type EntreeReleve<P extends Paiement = Paiement> = {
  /** La date qui décide de la période. */
  date: string;
  ht: string;
  tva: string;
  ttc: string;
  /**
   * D'où vient cette entrée — pour que l'écran puisse le dire. `acompte` : un
   * acompte reçu avant la facture, déclaré au jour reçu, sur le devis.
   */
  motif: "emission" | "paiement" | "avoir" | "acompte";
  /** Le numéro de l'avoir, sur une entrée d'avoir : la pièce qui la justifie. */
  numeroAvoir?: string;
  /** L'acompte lui-même, sur une entrée d'acompte : le devis qui le justifie est sur lui. */
  acompte?: P;
  repartition: Repartition;
  /**
   * Pourquoi un règlement de la facture a ces taux (`pourquoiCesTaux`) ;
   * `null` sur une pièce à un seul taux. Un acompte a la sienne dans ce qu'il a
   * figé (`pourquoiDeLAcompte`).
   */
  pourquoi?: string | null;
};

/**
 * Un montant, lu sans jamais lever.
 *
 * **`new Decimal("zéro")` lève une exception**, il ne rend pas `NaN`. Toutes
 * ces fonctions sont appelées depuis des actions serveur : une exception y
 * devient un identifiant opaque chez le patron, jamais une phrase
 * (`AGENTS.md`). Ce qui n'est pas un nombre vaut donc zéro, et c'est
 * `refusDuPaiement` — lui seul — qui a le droit d'en faire un refus lisible.
 */
function d(x: string): Decimal {
  try {
    const v = new Decimal(String(x ?? "").replace(",", ".") || "0");
    return v.isFinite() ? v : new Decimal(0);
  } catch {
    return new Decimal(0);
  }
}

/**
 * Ce que la facture vaut une fois ses avoirs retirés : ce que le client doit
 * vraiment. C'est sur CE total que se comptent le reste dû, le solde, et la
 * part de TVA de chaque encaissement.
 */
export function apresAvoirs(
  facture: Pick<FacturePourTva, "totalHt" | "totalTva" | "totalTtc"> & { avoirs: readonly Pick<AvoirPourTva, "ht" | "tva" | "ttc">[] }
): { totalHt: string; totalTva: string; totalTtc: string } {
  let ht = d(facture.totalHt);
  let tva = d(facture.totalTva);
  let ttc = d(facture.totalTtc);
  for (const a of facture.avoirs) {
    ht = ht.minus(d(a.ht));
    tva = tva.minus(d(a.tva));
    ttc = ttc.minus(d(a.ttc));
  }
  return { totalHt: ht.toFixed(2), totalTva: tva.toFixed(2), totalTtc: ttc.toFixed(2) };
}

/** La somme reçue sur une facture, tous règlements confondus. */
export function totalRegle(paiements: readonly Paiement[]): string {
  return paiements.reduce((acc, p) => acc.plus(d(p.montant)), new Decimal(0)).toFixed(2);
}

/**
 * Ce qui reste dû, jamais négatif.
 *
 * Un trop-perçu ne devient pas une dette d'Atlas envers le client : il se
 * signale au moment de la saisie (`refusDuPaiement`), et le reste dû s'arrête à
 * zéro. Rendre un nombre négatif ferait apparaître « −40,00 € à recevoir » sur
 * un écran, ce qui ne veut rien dire pour un artisan.
 */
export function resteDu(facture: FacturePourTva, paiements: readonly Paiement[]): string {
  const reste = d(apresAvoirs(facture).totalTtc).minus(d(totalRegle(paiements)));
  return reste.isNegative() ? "0.00" : reste.toFixed(2);
}

export type EtatPaiement = "en_attente" | "partielle" | "soldee";

/**
 * Où en est une facture.
 *
 * **Le seuil du solde est au centime**, et pas « à peu près » : une facture
 * réglée à 1 439,99 € sur 1 440,00 € n'est pas soldée, et la dernière TVA ne
 * doit pas entrer au relevé pour un centime manquant. C'est ce centime-là qui
 * fera l'objet d'un avoir ou d'une relance — pas une décision d'arrondi prise
 * par une application.
 */
export function etatPaiement(facture: FacturePourTva, paiements: readonly Paiement[]): EtatPaiement {
  // **Une facture à zéro n'attend aucun encaissement.** Sans cette ligne, elle
  // reste « en attente » pour toujours : le relevé n'en veut pas —
  // `entreesDuReleve` la refuse déjà quelques lignes plus bas —, et « Payée »
  // ne peut pas la solder, un règlement de 0 € étant refusé à juste titre.
  // Elle occupait donc l'écran d'attente avec un bouton qui ne pouvait
  // qu'échouer, et gonflait le compte de factures en retard.
  // Un avoir total la ramène à zéro : elle n'attend plus rien non plus.
  const du = d(apresAvoirs(facture).totalTtc);
  if (du.lessThanOrEqualTo(0)) return "soldee";
  const regle = d(totalRegle(paiements));
  if (regle.lessThanOrEqualTo(0)) return "en_attente";
  return regle.greaterThanOrEqualTo(du) ? "soldee" : "partielle";
}

/**
 * Ce qu'un règlement peut se voir refuser, et pourquoi. `null` = accepté.
 *
 * **Le refus est une réponse** (`docs/AGENT.md` §3). Accepter un montant qui
 * dépasse ce qui reste dû ferait entrer au relevé plus de TVA que la facture
 * n'en porte — et c'est l'administration qui poserait la question, des mois
 * plus tard.
 */
export function refusDuPaiement(
  facture: FacturePourTva,
  dejaRegles: readonly Paiement[],
  neuf: Paiement
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(neuf.date)) {
    return "La date du règlement manque, ou n'est pas une date.";
  }
  // **Un règlement antérieur à la facture n'existe pas.** Un acompte encaissé
  // avant l'émission est un acompte sur DEVIS : il porte sa propre TVA, et le
  // ranger ici le daterait du mauvais trimestre.
  const montant = refusDuMontant(facture, dejaRegles, neuf.montant);
  if (montant) return montant;
  if (neuf.date < facture.dateEmission) {
    return `Ce règlement est daté d'avant la facture (émise le ${facture.dateEmission}).`;
  }
  return null;
}

/**
 * Ce qu'un montant reçu peut se voir refuser sur la facture : illisible, ou
 * plus grand que ce qui reste dû. Seul refus d'un règlement qu'on REMET : sa
 * date a été acceptée le jour où il est entré (un acompte posé sur le
 * brouillon est daté d'avant l'émission, et c'est juste), seul ce qui a été
 * réglé depuis peut l'empêcher de revenir.
 */
export function refusDuMontant(facture: FacturePourTva, dejaRegles: readonly Paiement[], montantRecu: string): string | null {
  // **Lu par la règle d'un montant reçu** (`montantRecuAEcrire`), celle avec
  // laquelle le dépôt l'écrit : ce refus lisait « 1,005 » 1,01 € quand le
  // dépôt écrivait 1,00 €, et laissait passer « 1e3 » ou « 0x10 » (vague 2 des
  // doublons, 17 décembre 2026). Illisible, nul ou négatif, il se refuse avec
  // sa phrase, et le refus reste une VALEUR DE RETOUR (`AGENTS.md`).
  const lu = montantRecuAEcrire(String(montantRecu ?? ""));
  if (!lu.ok) return lu.raison;
  const reste = d(resteDu(facture, dejaRegles));
  if (new Decimal(lu.montant).greaterThan(reste)) {
    return `Il ne reste que ${reste.toFixed(2)} € à recevoir sur cette facture.`;
  }
  return null;
}

/**
 * Ce qu'une facture apporte au relevé, selon le régime.
 *
 * **Aux encaissements, la TVA d'un acompte se compte AU PRORATA du TTC.** Un
 * acompte de 500 € sur une facture de 1 440 € TTC dont 240 € de TVA apporte
 * 500 × 240 / 1 440 = 83,33 € de TVA — et non 240 €, ni zéro. C'est la règle
 * comptable, et c'est aussi la seule qui ne fasse pas dépendre la déclaration
 * de l'ordre dans lequel le client paie.
 *
 * **Le règlement qui SOLDE reçoit le reliquat.** Trois acomptes arrondis
 * chacun de son côté perdraient un ou deux centimes en route ; ces centimes-là
 * ne se retrouvent nulle part, et la somme des lignes du relevé ne tomberait
 * plus sur le total de la facture. Le dernier règlement porte donc l'écart.
 */
export function entreesDuReleve<P extends Paiement>(
  facture: FacturePourTva,
  paiements: readonly P[],
  regime: Exigibilite,
  taux: TauxDeLaFacture
): EntreeReleve<P>[] {
  if (regime === "debits") {
    // **Un acompte reçu avant la facture est déjà déclaré**, au jour où il est
    // entré (CGI art. 269-2-a et c : l'encaissement d'un acompte rend la TVA
    // exigible, même aux débits). L'émission ne déclare que le reste.
    const acomptes = paiements.filter(estFige);
    const deja = sommeDesParts(acomptes);
    return [
      ...acomptes.map((p) => entreeDeLAcompte(p)),
      {
        date: facture.dateEmission,
        ht: d(facture.totalHt).minus(deja.ht).toFixed(2),
        tva: d(facture.totalTva).minus(deja.tva).toFixed(2),
        ttc: d(facture.totalTtc).minus(deja.ttc).toFixed(2),
        motif: "emission" as const,
        repartition: ceQueLEmissionDeclare(facture, taux, acomptes),
      },
      // **Aux débits, l'avoir se déclare le jour où il est émis, en négatif.**
      // Réduire l'entrée de la facture réécrirait une période déjà déclarée ; la
      // TVA se régularise dans la période de l'avoir (CGI art. 272).
      ...facture.avoirs.map((a) => ({
        date: a.date,
        ht: d(a.ht).negated().toFixed(2),
        tva: d(a.tva).negated().toFixed(2),
        ttc: d(a.ttc).negated().toFixed(2),
        motif: "avoir" as const,
        numeroAvoir: a.numero,
        repartition: { poids: a.parTaux },
      })),
    ];
  }

  const net = netParTaux(facture, taux);
  // À proportion, un règlement se répartit sur ce que la facture vaut après
  // ses avoirs, comme avant ce réglage : les montants déjà déclarés ne
  // bougent pas d'un centime.
  const poids = retirerLesAvoirs(taux.categories, facture.avoirs.map((a) => a.parTaux));
  const entrees: EntreeReleve<P>[] = partsDesReglements(facture, paiements, taux).map(({ reglement, ht, tva, parts, solde }) =>
    estFige(reglement)
      ? entreeDeLAcompte(reglement)
      : {
          date: reglement.date,
          ht,
          tva,
          ttc: d(reglement.montant).toFixed(2),
          motif: "paiement" as const,
          repartition: parts ? { parts } : { poids },
          pourquoi: pourquoiCesTaux({
            methode: parts ? "taux_haut" : "proportion",
            piece: "facture",
            qui: "reglement",
            categories: parts ? net : poids,
            parts: parts ? parts.map((x) => ({ taux: x.taux, ttc: d(x.ht).plus(d(x.tva)).toFixed(2) })) : [],
            solde,
          }),
        }
  );
  // Soldée par ses seuls acomptes, la facture déclare à son émission l'écart
  // entre le devis et elle : le centime d'arrondi, ou un avenant.
  const ecart = ecartDesAcomptes(facture, paiements);
  if (ecart) {
    entrees.push({
      date: facture.dateEmission,
      ht: ecart.ht,
      tva: ecart.tva,
      ttc: d(ecart.ht).plus(d(ecart.tva)).toFixed(2),
      motif: "emission",
      repartition: ceQueLEmissionDeclare(facture, taux, paiements),
    });
  }
  return entrees;
}

/**
 * Ce que la facture porte à chaque taux, avoirs retirés, ses totaux répartis
 * entre ses catégories (`ventilerParTaux`) : la somme retombe au centime sur
 * ce qu'elle vaut, même quand ses lignes ne portent pas sa TVA (une facture en
 * franchise, autoliquidée). Vide : la facture n'a pas de taux lisible.
 */
function netParTaux(facture: FacturePourTva, taux: TauxDeLaFacture): CategoriePiece[] {
  const n = apresAvoirs(facture);
  return enCategories(ventilerParTaux({ tva: n.totalTva, ttc: n.totalTtc }, retirerLesAvoirs(taux.categories, facture.avoirs.map((a) => a.parTaux))));
}

function enCategories(parts: readonly { taux: string | null; tva: string; ttc: string }[]): CategoriePiece[] {
  return parts.flatMap((p) => (p.taux === null ? [] : [{ taux: p.taux, ht: d(p.ttc).minus(d(p.tva)).toFixed(2), tva: p.tva }]));
}

/**
 * Ce qui reste à chaque taux, une fois retiré ce que les acomptes ont figé.
 * Un taux peut y devenir négatif : un acompte en a pris plus que la pièce n'en
 * porte. Rien n'est filtré ici ; c'est à qui lit de savoir le dire.
 */
function moinsLesParts(categories: readonly CategoriePiece[], acomptes: readonly Paiement[]): CategoriePiece[] {
  const reste = new Map(categories.map((c) => [d(c.taux).toFixed(2), { taux: c.taux, ht: d(c.ht), tva: d(c.tva) }]));
  for (const x of acomptes.flatMap((p) => p.figees ?? [])) {
    const cle = d(x.taux).toFixed(2);
    const r = reste.get(cle) ?? { taux: x.taux, ht: new Decimal(0), tva: new Decimal(0) };
    reste.set(cle, { taux: r.taux, ht: r.ht.minus(d(x.ht)), tva: r.tva.minus(d(x.tva)) });
  }
  return [...reste.values()].map((r) => ({ taux: r.taux, ht: r.ht.toFixed(2), tva: r.tva.toFixed(2) }));
}

/**
 * Ce que l'émission déclare à chaque taux : la facture telle qu'émise (sans
 * ses avoirs, qui ont leur propre entrée), moins ce que ses acomptes ont
 * déjà déclaré. Exact, régularisation négative comprise : un acompte payé
 * d'abord au taux le plus haut a pris plus de ce taux qu'une proportion.
 */
function ceQueLEmissionDeclare(facture: FacturePourTva, taux: TauxDeLaFacture, paiements: readonly Paiement[]): Repartition {
  const telleQuEmise = enCategories(ventilerParTaux({ tva: facture.totalTva, ttc: facture.totalTtc }, taux.categories));
  if (telleQuEmise.length === 0) return { poids: [] };
  return { parts: moinsLesParts(telleQuEmise, paiements.filter(estFige)).filter((c) => porteUnMontant(c.ht, c.tva)) };
}

/** Un acompte reçu avant sa facture, dont la TVA est figée. */
export function estFige(p: Paiement): boolean {
  return !!p.figees && p.figees.length > 0;
}

function sommeDesParts(acomptes: readonly Paiement[]): { ht: Decimal; tva: Decimal; ttc: Decimal } {
  let ht = new Decimal(0);
  let tva = new Decimal(0);
  let ttc = new Decimal(0);
  for (const p of acomptes) {
    for (const x of p.figees ?? []) {
      ht = ht.plus(d(x.ht));
      tva = tva.plus(d(x.tva));
    }
    ttc = ttc.plus(d(p.montant));
  }
  return { ht, tva, ttc };
}

/** L'entrée d'un acompte au relevé : ce qu'il a déclaré le jour où il est entré. */
export function entreeDeLAcompte<P extends Paiement>(p: P): EntreeReleve<P> {
  const s = sommeDesParts([p]);
  return { date: p.date, ht: s.ht.toFixed(2), tva: s.tva.toFixed(2), ttc: d(p.montant).toFixed(2), motif: "acompte", acompte: p, repartition: { parts: p.figees ?? [] } };
}

/**
 * Pourquoi un acompte a ces taux, lu sur ce qu'il a figé : d'abord au taux le
 * plus haut, sur ce que sa pièce portait ce jour-là ; sinon à proportion de
 * ses propres parts, qui sont celles de sa pièce. `null` : un seul taux. Sa
 * pièce : son devis, ou sans devis la facture où il est posé (migration 0274).
 */
export function pourquoiDeLAcompte(tva: TvaDeLAcompte): string | null {
  const parts = tva.parts.map((x) => ({ taux: x.taux, ttc: d(x.ht).plus(d(x.tva)).toFixed(2) }));
  const piece = tva.devis === null ? ("facture" as const) : ("devis" as const);
  // Un acompte ne solde pas sa pièce : la facture le fera.
  if (tva.methode === "taux_haut" && tva.devisParTaux) return pourquoiCesTaux({ methode: "taux_haut", piece, qui: "acompte", categories: tva.devisParTaux, parts, solde: false });
  return pourquoiCesTaux({ methode: "proportion", piece, qui: "acompte", categories: tva.parts, parts, solde: false });
}

/**
 * LA PART DE TVA D'UN ACOMPTE, le jour où il est reçu — sa décision du
 * 20 décembre 2026 : *« Elle doit rentrer au relevé de tva et son justificatif
 * c'est l'acompte »*.
 *
 * **Sur le devis qui fait foi, au prorata du TTC** : sa TVA est la part du
 * montant que la TVA pèse dans le devis, puis montant et TVA se répartissent
 * entre ses taux par la règle de la page par taux (`ventilerParTaux`), qui fait
 * retomber chacun au centime. Sa base, c'est le reste.
 *
 * **D'abord au taux le plus haut**, sous ce réglage et sur un devis à
 * plusieurs taux (sa décision du 27 décembre 2026) : sur ce que le devis porte
 * encore à chaque taux, une fois retiré ce que les autres acomptes du même
 * devis ont figé. Il garde alors sa méthode et ce que le devis portait ce
 * jour-là : sa facture d'acompte nomme la part qu'il paie
 * (`lignesDeLaFactureDAcompte`), et la page TVA dit pourquoi
 * (`pourquoiDeLAcompte`). Un devis à un seul taux n'a rien à partager : il
 * prend le chemin de toujours.
 *
 * `null` : la pièce ne vaut rien, ou le montant ne se lit pas. Sans devis, il
 * n'y a pas de taux, et rien ne se devine (`docs/AGENT.md` §3) : l'acompte
 * attend sa facture, sauf quand le patron fait sa facture d'acompte. La pièce
 * est alors la facture en brouillon, dont les lignes portent leurs taux.
 */
export function partsDeLAcompte(
  montantTtc: string,
  piece: { totalTtc: string; parTaux: readonly CategoriePiece[] },
  methode: MethodeDesTaux,
  /** Ce que les autres acomptes du même devis ont déjà figé : d'abord au taux le plus haut, ils en ont pris leur part. */
  autres: readonly (readonly PartFigee[])[]
): Pick<TvaDeLAcompte, "parts" | "methode" | "devisParTaux"> | null {
  const ttc = d(piece.totalTtc);
  const montant = d(montantTtc);
  if (ttc.lessThanOrEqualTo(0) || montant.lessThanOrEqualTo(0)) return null;
  const utiles = piece.parTaux.filter((c) => d(c.ht).plus(d(c.tva)).greaterThan(0));
  if (methode === "taux_haut" && utiles.length >= 2) {
    const restes = moinsLesParts(utiles, autres.map((figees) => ({ date: "", montant: "0", figees })));
    const [parts] = partsDAbordLePlusHaut(restes, [montant.toFixed(2)], false);
    return { parts: parts!.filter((p) => porteUnMontant(p.ht, p.tva)), methode, devisParTaux: utiles.map((c) => ({ taux: c.taux, ht: c.ht, tva: c.tva })) };
  }
  const tvaDuDevis = piece.parTaux.reduce((s, c) => s.plus(d(c.tva)), new Decimal(0));
  const tva = montant.times(tvaDuDevis).dividedBy(ttc).toDecimalPlaces(2);
  const parts = ventilerParTaux({ tva: tva.toFixed(2), ttc: montant.toFixed(2) }, piece.parTaux);
  if (parts.some((p) => p.taux === null)) return null;
  return { parts: parts.map((p) => ({ taux: p.taux!, ht: d(p.ttc).minus(d(p.tva)).toFixed(2), tva: p.tva })) };
}

/**
 * Ce que la facture déclare encore à son émission quand ses SEULS acomptes la
 * paient : ses totaux, moins ce que les acomptes ont déclaré au jour reçu.
 * `null` : rien à déclarer (un règlement de la facture porte le reliquat, les
 * acomptes ne couvrent pas la facture, ou l'écart est nul).
 *
 * **Lu sur la facture telle qu'émise, sans ses avoirs** : l'écart se déclare
 * le jour de l'émission, et un avoir venu après ne doit pas réécrire ce mois,
 * peut-être déjà rangé chez le comptable. L'avoir garde sa propre règle.
 */
export function ecartDesAcomptes(facture: FacturePourTva, paiements: readonly Paiement[]): { ht: string; tva: string } | null {
  if (paiements.length === 0 || !paiements.every(estFige)) return null;
  const deja = sommeDesParts(paiements);
  if (deja.ttc.lessThan(d(facture.totalTtc))) return null;
  const ht = d(facture.totalHt).minus(deja.ht);
  const tva = d(facture.totalTva).minus(deja.tva);
  return ht.isZero() && tva.isZero() ? null : { ht: ht.toFixed(2), tva: tva.toFixed(2) };
}

/**
 * La part de HT et de TVA de chaque règlement, aux encaissements, chacune
 * rendue avec SON règlement : l'écran TVA en fait ses lignes, le FEC du
 * comptable la TVA qu'un virement ou des espèces rendent due. Une seule règle
 * pour les deux, sans quoi la comptable recevrait une autre TVA que celle que
 * le patron déclare (15 décembre 2026 : 166,68 € au FEC, 166,67 € à l'écran,
 * pour une facture payée en trois fois).
 *
 * **Seul ce qui est payé entre**, au prorata de ce que la facture vaut APRÈS
 * ses avoirs. Réserve connue, écrite dans TODO.md : un avoir émis APRÈS un
 * acompte, sur une ligne d'un autre taux que le reste, déplace la part de TVA
 * de cet acompte déjà déclaré.
 *
 * **D'abord au taux le plus haut**, quand la facture a été émise sous cette
 * méthode et porte plusieurs taux (`methode-des-taux.ts`) : `parts` dit alors
 * ce que le règlement paie à chaque taux. `null` : à proportion, la page par
 * taux le répartit à la pièce, d'un seul arrondi, comme avant ce réglage.
 * `solde` : le dernier règlement d'une facture soldée, qui prend ce qui reste.
 */
export function partsDesReglements<R extends Paiement>(
  facture: FacturePourTva,
  paiements: readonly R[],
  taux: TauxDeLaFacture
): { reglement: R; ht: string; tva: string; parts: readonly PartFigee[] | null; solde: boolean }[] {
  const net = apresAvoirs(facture);
  if (d(net.totalTtc).lessThanOrEqualTo(0)) return [];

  const ordonnesDAbord = [...paiements].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (taux.methode === "taux_haut") {
    const parTaux = netParTaux(facture, taux);
    const figes = paiements.filter(estFige);
    // **Les taux en jeu sont ceux de la facture et de ses acomptes**, pas ceux
    // qui restent à payer : quand les acomptes ont fini la part à 20 %, le
    // solde va tout entier à 10 %. Compter les restes le renvoyait à la
    // proportion de toute la facture (trouvé par `test-methode-des-taux-db.ts`).
    const enJeu = new Set(
      [...parTaux.filter((c) => porteUnMontant(c.ht, c.tva)), ...figes.flatMap((p) => p.figees!)].map((c) => d(c.taux).toFixed(2))
    );
    const restes = moinsLesParts(parTaux, figes);
    if (enJeu.size >= 2) {
      const libres = ordonnesDAbord.filter((p) => !estFige(p));
      const soldee = etatPaiement(facture, paiements) === "soldee";
      const partsLibres = partsDAbordLePlusHaut(restes, libres.map((p) => d(p.montant).toFixed(2)), soldee);
      return ordonnesDAbord.map((p) => {
        const parts = estFige(p) ? p.figees! : partsLibres[libres.indexOf(p)]!;
        const s = sommeDesParts([{ ...p, figees: parts }]);
        return { reglement: p, ht: s.ht.toFixed(2), tva: s.tva.toFixed(2), parts, solde: soldee && p === libres.at(-1) };
      });
    }
  }

  // **Un acompte reçu avant la facture garde ce qu'il a déclaré** : sa TVA est
  // entrée au relevé de son mois, et la recalculer sur la facture réécrirait
  // une période déjà déclarée. Les règlements de la facture se partagent ce
  // qu'il reste, au prorata de ce qu'il reste à payer.
  const acomptes = paiements.filter(estFige);
  const deja = sommeDesParts(acomptes);
  const resteHt = d(net.totalHt).minus(deja.ht);
  const resteTva = d(net.totalTva).minus(deja.tva);
  const resteTtc = d(net.totalTtc).minus(deja.ttc);

  // Dans l'ordre où l'argent est rentré : c'est l'ordre des périodes.
  const ordonnes = ordonnesDAbord;
  const solde = etatPaiement(facture, paiements) === "soldee";
  const dernierLibre = ordonnes.filter((p) => !estFige(p)).at(-1);

  let htCumule = new Decimal(0);
  let tvaCumulee = new Decimal(0);

  return ordonnes.map((p) => {
    if (estFige(p)) {
      const s = sommeDesParts([p]);
      return { reglement: p, ht: s.ht.toFixed(2), tva: s.tva.toFixed(2), parts: p.figees!, solde: false };
    }
    const montant = d(p.montant);
    const dernier = p === dernierLibre;
    const prorata = (x: Decimal) => (resteTtc.lessThanOrEqualTo(0) ? new Decimal(0) : montant.times(x).dividedBy(resteTtc));

    // Le dernier règlement d'une facture SOLDÉE ramène exactement aux totaux.
    const ht = dernier && solde ? resteHt.minus(htCumule) : prorata(resteHt);
    const tva = dernier && solde ? resteTva.minus(tvaCumulee) : prorata(resteTva);

    const htArrondi = ht.toDecimalPlaces(2);
    const tvaArrondie = tva.toDecimalPlaces(2);
    htCumule = htCumule.plus(htArrondi);
    tvaCumulee = tvaCumulee.plus(tvaArrondie);

    return { reglement: p, ht: htArrondi.toFixed(2), tva: tvaArrondie.toFixed(2), parts: null, solde: dernier && solde };
  });
}

/**
 * Ce qui attend son paiement, et la TVA qui attend avec.
 *
 * **C'est ce chiffre qui empêche l'oubli.** Une facture absente du relevé sans
 * un mot se lit comme un bogue de l'application ; annoncée, elle devient une
 * relance à faire. Aux débits, il vaut zéro : tout est déjà déclaré.
 */
export function enAttenteDeReglement(
  factures: readonly { facture: FacturePourTva; paiements: readonly Paiement[]; regime: Exigibilite; taux: TauxDeLaFacture }[]
): { nombre: number; ttc: string; tva: string } {
  let nombre = 0;
  let ttc = new Decimal(0);
  let tva = new Decimal(0);

  // **Le régime de chaque facture** (`regimeDeCeQuiEstFacture`) : aux débits,
  // une vente comprise, sa TVA est déjà au relevé, rien n'attend.
  for (const { facture, paiements, regime, taux } of factures) {
    if (regime === "debits") continue;
    if (etatPaiement(facture, paiements) === "soldee") continue;
    nombre++;
    const reste = d(resteDu(facture, paiements));
    ttc = ttc.plus(reste);
    // Ce que les acomptes ont déjà déclaré n'attend plus : le reste dû porte
    // la TVA qui reste, la même que ses règlements se partageront.
    const net = apresAvoirs(facture);
    const deja = sommeDesParts(paiements.filter(estFige));
    const total = d(net.totalTtc).minus(deja.ttc);
    if (total.lessThanOrEqualTo(0)) continue;
    // **Payée d'abord au taux le plus haut, la facture a déjà déclaré plus
    // qu'une proportion** : ce qui attend, c'est la TVA qu'elle porte moins ce
    // que ses règlements ont déclaré, celle que le dernier ramènera.
    const declares = partsDesReglements(facture, paiements, taux).filter((r) => r.parts !== null && !estFige(r.reglement));
    if (declares.length > 0) tva = tva.plus(d(net.totalTva).minus(deja.tva).minus(declares.reduce((s, r) => s.plus(d(r.tva)), new Decimal(0))));
    else tva = tva.plus(reste.times(d(net.totalTva).minus(deja.tva)).dividedBy(total));
  }

  return { nombre, ttc: ttc.toFixed(2), tva: tva.toDecimalPlaces(2).toFixed(2) };
}

/** Une entrée tombe-t-elle dans la période déclarée ? Bornes incluses. */
export function dansLaPeriode(entree: { date: string }, debut: string, fin: string): boolean {
  return entree.date >= debut && entree.date <= fin;
}

/**
 * Ce que Ma TVA dit des acomptes reçus dont la TVA attend la facture : notés
 * sans devis envoyé, aucun taux n'est connu, et rien ne se devine (son « Oui ça
 * me va » du 22 décembre 2026). `null` : aucun.
 */
export function phraseDesAcomptesEnAttente(nombre: number): string | null {
  if (nombre <= 0) return null;
  return nombre === 1 ? "1 acompte sans devis : sa TVA attend la facture." : `${nombre} acomptes sans devis : leur TVA attend la facture.`;
}
