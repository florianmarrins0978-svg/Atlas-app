import type { MoyenDePaiement } from "./acomptes-facture";
import type { CeQueLOnFacture } from "./cadre-de-facturation";
import type { CompteDuPaiement } from "./achats-par-la-piece";
import { tvaDeLaFacture } from "./achat-tva";
import { CLES_COMPTA, estPaiementDeClient, FAMILLES, familleDe, tvaDe, type CleCompta } from "./categories-comptables";
import { nombreAccorde } from "./accord";
import { enEuros } from "./euros";
import type { Correction } from "./ecritures-correctives";
import { ecartDesAcomptes, estFige, partsDesReglements, regimeDeCeQuiEstFacture, type PartFigee, type TvaDeLAcompte } from "./exigibilite-tva";
import { methodeDeLAcompte, type MethodeDesTaux } from "./methode-des-taux";
import { jourNumerique } from "./jour";
import { connuALaFin, dansLeDossier, type FenetreDuDossier, type LigneDuDossier } from "./pour-mon-comptable";

/**
 * LE DOSSIER DU COMPTABLE EN TROIS FICHIERS : ce que le PDF, l'Excel et le FEC
 * se partagent. Ses choix du 24 novembre 2026
 * (`appli/soignee/comptable-trois-fichiers.html`).
 *
 * **Une seule règle pour les trois.** Le numéro d'une pièce, le hors taxe et la
 * TVA d'une ligne, le reste dû d'une facture : calculés deux fois, ils
 * finiraient par différer d'un fichier à l'autre, et le comptable ne saurait
 * plus lequel croire (`CLAUDE.md` §3).
 *
 * **Tout se compte en centimes entiers** : un arrondi par ligne, jamais une
 * somme de flottants qui perd un centime au total.
 */

export const enCentimes = (m: string | number | null | undefined): number => (m == null || m === "" ? 0 : Math.round(Number(m) * 100));

// ─── Le numéro de la pièce ───────────────────────────────────────────────────

/** « A 041 » : trois chiffres au moins, quatre passé mille pièces dans l'année. */
export function numeroDePiece(rang: number): string {
  return `A ${String(rang).padStart(3, "0")}`;
}

/**
 * Le numéro de chaque pièce, imprimé dans les trois fichiers (son choix 5).
 *
 * Une ligne payée par une facture de Cause porte le numéro de LA FACTURE : le
 * comptable la retrouve sous ce numéro dans le registre, l'Excel et le FEC.
 * Toutes les autres prennent « A », dans l'ordre du relevé, et **la suite
 * repart à A 001 chaque 1er janvier** : un dossier d'octobre commence à A 181
 * parce que l'année en a déjà rangé 180 (`dejaRangees`, compté par l'appelant
 * sur les lignes de l'année qui précèdent le dossier).
 *
 * Un dossier ne se réécrit jamais (`dossiers_comptables`, 0144) : un numéro
 * donné l'est pour toujours.
 */
export function numerosDesPieces(
  lignes: readonly { jour: string; factureEmise: string | null }[],
  dejaRangees: Readonly<Record<string, number>>
): string[] {
  const compte = new Map<string, number>();
  return lignes.map((l) => {
    if (l.factureEmise !== null) return l.factureEmise;
    const annee = l.jour.slice(0, 4);
    const n = (compte.get(annee) ?? dejaRangees[annee] ?? 0) + 1;
    compte.set(annee, n);
    return numeroDePiece(n);
  });
}

/** Une ligne qui prend un numéro « A » : tout ce qu'aucune facture de Cause ne paie. */
export const prendUnNumeroA = (l: { factureEmise: string | null }) => l.factureEmise === null;

// ─── Le hors taxe et la TVA d'une ligne ──────────────────────────────────────

/** Ce que la pièce dit de ses chiffres, en centimes. */
export type ChiffresDeLaPiece =
  /** `autoliquidee` : la TVA due sur la facture d'un sous-traitant, qui n'en porte aucune (migration 0203). */
  | { genre: "ticket"; tva: number | null; ttc: number | null; autoliquidee?: number }
  | { genre: "facture"; ht: number | null; ttc: number | null }
  /** Une pièce dont la TVA n'a pas été lue : une facture jointe sans ses totaux. */
  | { genre: "non-lue" }
  /** Pas de pièce chiffrée : un motif, un ticket perdu, le relevé lui-même. */
  | { genre: "aucune" };

export type MontantsDeLaLigne = { ht: number; tva: number; tvaNonLue: boolean; autoliquidee: number };

/**
 * Le hors taxe et la TVA déductible d'une ligne de banque.
 *
 * **Le TTC est celui de la BANQUE** : c'est ce qui est sorti du compte. Quand
 * la pièce porte un autre total (un écart accepté), sa TVA se ramène au
 * prorata du payé, sans quoi l'entreprise déduirait une TVA qu'elle n'a pas
 * payée.
 *
 * **Rien ne se devine** (`docs/AGENT.md` §3) : une pièce dont la TVA n'a pas
 * été lue rend zéro, ET le dit (`tvaNonLue`), pour que le comptable la lise
 * sur la pièce. Zéro sans le dire serait une déduction perdue en silence.
 *
 * Ne déduisent jamais : une entrée, une entreprise en franchise, une catégorie
 * sans TVA (assurances, salaires, emprunt…), un ticket perdu.
 */
export function montantsDeLaLigne(a: {
  cle: CleCompta;
  sens: "entree" | "sortie";
  ttc: number;
  franchise: boolean;
  perdu: boolean;
  piece: ChiffresDeLaPiece;
}): MontantsDeLaLigne {
  // **L'autoliquidée se compte même en franchise** : elle y est due, et ne s'y
  // déduit pas (le FEC le dit, `ecrituresDuDossier`). Ramenée au payé comme la TVA.
  const autoliquidee =
    a.sens === "sortie" && a.piece.genre === "ticket" && a.piece.autoliquidee
      ? a.piece.ttc && a.piece.ttc > 0 && a.piece.ttc !== a.ttc
        ? Math.round((a.piece.autoliquidee * a.ttc) / a.piece.ttc)
        : a.piece.autoliquidee
      : 0;
  return { ...montantsHorsAutoliquidation(a), autoliquidee };
}

function montantsHorsAutoliquidation(a: Parameters<typeof montantsDeLaLigne>[0]): Omit<MontantsDeLaLigne, "autoliquidee"> {
  const sans = { ht: a.ttc, tva: 0, tvaNonLue: false };
  if (a.sens === "entree" || a.franchise || a.perdu || tvaDe(a.cle) === null) return sans;
  const borne = (t: number) => Math.max(0, Math.min(a.ttc, t));
  const auPaye = (tva: number, ttcPiece: number | null) => (ttcPiece && ttcPiece > 0 && ttcPiece !== a.ttc ? Math.round((tva * a.ttc) / ttcPiece) : tva);
  switch (a.piece.genre) {
    case "ticket": {
      if (a.piece.tva === null) return { ...sans, tvaNonLue: true };
      const tva = borne(auPaye(a.piece.tva, a.piece.ttc));
      return { ht: a.ttc - tva, tva, tvaNonLue: false };
    }
    case "facture": {
      const tvaDeLaPiece = tvaDeLaFacture(a.piece);
      if (tvaDeLaPiece === null) return { ...sans, tvaNonLue: true };
      const tva = borne(auPaye(tvaDeLaPiece, a.piece.ttc));
      return { ht: a.ttc - tva, tva, tvaNonLue: false };
    }
    case "non-lue":
      return { ...sans, tvaNonLue: true };
    case "aucune":
      return sans;
  }
}

/** Le compte de la TVA d'une ligne : celle d'un matériel qui s'amortit se range à part. */
export function cleDeLaTva(cle: CleCompta): "tvaDeductible" | "tvaImmobilisations" | null {
  const t = tvaDe(cle);
  return t === "immobilisation" ? "tvaImmobilisations" : t === "deductible" ? "tvaDeductible" : null;
}

// ─── L'ordre du dossier ──────────────────────────────────────────────────────

/**
 * L'ordre des catégories dans les trois fichiers : celui du réglage, famille
 * par famille. Les paiements des clients suivent le registre des ventes ; les
 * autres entrées viennent après les dépenses.
 */
export function ordreDesCategories(): CleCompta[] {
  const rang = (c: CleCompta) => (estPaiementDeClient(c) ? -1 : FAMILLES.indexOf(familleDe(c)));
  return [...CLES_COMPTA].sort((a, b) => rang(a) - rang(b) || CLES_COMPTA.indexOf(a) - CLES_COMPTA.indexOf(b));
}

// ─── Le registre des ventes ──────────────────────────────────────────────────

/** Ce qu'une facture porte à un taux, en centimes. */
export type PartDeTaux = { taux: string; ht: number; tva: number };

/** Une facture émise, telle que le dossier la lit : ses taux, ses avoirs, ses règlements. */
export type FactureDuDossier = {
  numero: string;
  date: string;
  client: string;
  chantier: string | null;
  parTaux: PartDeTaux[];
  /** Comment ses règlements se partagent entre ses taux, figé à son émission (migration 0268). */
  methode: MethodeDesTaux;
  ht: number;
  tva: number;
  ttc: number;
  /**
   * Ce qu'elle porte, figé à son émission (`categorieDeLaFacture`) : la TVA
   * d'une vente est due à sa facture, quel que soit le réglage
   * (`regimeDeCeQuiEstFacture`). `null` : une facture d'avant la migration 0262.
   */
  categorie: CeQueLOnFacture | null;
  /**
   * Quand elle a été émise, avoirs et règlements quand ils ont été saisis :
   * c'est ce qui range une saisie faite après un arrêt dans le dossier suivant
   * (`dansLeDossier`). `null` : une facture d'avant les horodatages, que sa
   * date seule range.
   */
  emiseLe: Date | null;
  avoirs: { numero: string; date: string; saisiLe: Date | null; parTaux: PartDeTaux[]; ht: number; tva: number; ttc: number }[];
  /**
   * Tous ses règlements, banque ou non : un chèque déposé, des espèces.
   * `figees` : un acompte reçu avant elle, dont la TVA est entrée au relevé le
   * jour reçu (migration 0255) ; `null` : un règlement de la facture.
   * `methodeFigee` : comment cet acompte s'est figé entre les taux
   * (`methodeDeLAcompte`), ce que ses parts seules ne disent pas ; `null` avec
   * `figees`.
   */
  paiements: { id: string; date: string; saisiLe: Date | null; montant: number; moyen: MoyenDePaiement | null; numero: string | null; figees: readonly PartFigee[] | null; methodeFigee: MethodeDesTaux | null }[];
};

/**
 * Ce qu'un acompte reçu avant sa facture a déclaré, en centimes : sa base,
 * qui attend au compte des acomptes (4191) que la facture la reprenne, et sa
 * TVA, due le jour reçu. Le reste du montant, c'est sa TVA.
 */
export type AcompteFige = { ht: number; tva: number };

export function acompteFige(figees: readonly PartFigee[] | null): AcompteFige | null {
  if (!figees || figees.length === 0) return null;
  return { ht: figees.reduce((s, x) => s + enCentimes(x.ht), 0), tva: figees.reduce((s, x) => s + enCentimes(x.tva), 0) };
}

/**
 * La facture de Cause qu'un règlement paie, et la TVA que CE règlement rend
 * due aux encaissements, en centimes. Elle vient de la règle de l'écran TVA
 * (`partsDesReglements`) : la comptable reçoit au centime la TVA que le patron
 * déclare, reliquat du dernier acompte compris.
 *
 * `paiement` : le règlement noté lui-même, son moyen et son montant. `null` :
 * il a été retiré de la facture, et la ligne de la banque paie seule.
 *
 * `dAbordLePlusHaut` : il a payé d'abord la part au taux le plus haut, puis la
 * suivante, ce que le registre dit (`phraseDeLaMethode`). Un acompte figé
 * ainsi le jour reçu ; un règlement que la règle de l'écran TVA partage ainsi
 * (`partsDesReglements`), sauf s'il paie seul toute la facture : il en paie
 * alors chaque part, comme à proportion.
 */
export type ReglementDeFacture = {
  numero: string;
  client: string;
  tvaDue: number;
  dAbordLePlusHaut: boolean;
  paiement: { moyen: MoyenDePaiement | null; montant: number; cle: CleDuMoyen } | null;
  /** Ce que porte la facture (`FactureDuDossier`) ; `null` pour un acompte qu'aucune facture n'a repris, dont la TVA est due le jour reçu sous les deux régimes. */
  categorie: CeQueLOnFacture | null;
};

export const centimesEnTexte = (centimes: number) => (centimes / 100).toFixed(2);

/** Le client tel que le dossier l'écrit : son nom, ou ce qui dit qu'il n'en a pas. Son compte auxiliaire en dépend. */
export function clientDuDossier(nom: string | null): string {
  return nom ?? "Client sans nom";
}

/**
 * La TVA que chaque règlement de la facture rend due, et comment il s'est
 * partagé entre ses taux, par règlement. Tous ses règlements y entrent, ceux
 * d'autres dossiers aussi : c'est de leur ordre que dépend le reliquat du
 * dernier, comme à l'écran TVA.
 */
function partageParReglement(f: FactureDuDossier): Map<string, Pick<ReglementDeFacture, "tvaDue" | "dAbordLePlusHaut">> {
  const { facture, reglements, taux } = commeALEcranTva(f);
  const parts = partsDesReglements(facture, reglements, taux);
  const methodeFigee = new Map(f.paiements.map((p) => [p.id, p.methodeFigee]));
  return new Map(
    parts.map((r) => {
      // Un acompte garde la méthode du jour reçu ; `partsDesReglements` rend ses parts figées, quelle qu'elle soit.
      const dAbordLePlusHaut = estFige(r.reglement) ? methodeFigee.get(r.reglement.id) === "taux_haut" : r.parts !== null && !(parts.length === 1 && r.solde);
      return [r.reglement.id, { tvaDue: enCentimes(r.tva), dAbordLePlusHaut }];
    })
  );
}

/** La facture et ses règlements dans les mots de l'écran TVA, en euros : ses règles s'y appliquent telles quelles. */
function commeALEcranTva(f: FactureDuDossier) {
  const enEurosParTaux = (parts: readonly PartDeTaux[]) => parts.map((t) => ({ taux: t.taux, ht: centimesEnTexte(t.ht), tva: centimesEnTexte(t.tva) }));
  return {
    facture: {
      dateEmission: f.date,
      totalHt: centimesEnTexte(f.ht),
      totalTva: centimesEnTexte(f.tva),
      totalTtc: centimesEnTexte(f.ttc),
      avoirs: f.avoirs.map((a) => ({ numero: a.numero, date: a.date, ht: centimesEnTexte(a.ht), tva: centimesEnTexte(a.tva), ttc: centimesEnTexte(a.ttc), parTaux: enEurosParTaux(a.parTaux) })),
    },
    reglements: f.paiements.map((p) => ({ id: p.id, date: p.date, montant: centimesEnTexte(p.montant), figees: p.figees })),
    taux: { methode: f.methode, categories: enEurosParTaux(f.parTaux) },
  };
}

/**
 * Aux encaissements, la TVA qu'une facture soldée par ses SEULS acomptes rend
 * due à son émission, en centimes : l'écart entre le devis et elle, que l'écran
 * TVA déclare ce jour-là (`ecartDesAcomptes`). Zéro sinon.
 */
function tvaDueALEmission(f: FactureDuDossier): number {
  const { facture, reglements } = commeALEcranTva(f);
  const ecart = ecartDesAcomptes(facture, reglements);
  return ecart ? enCentimes(ecart.tva) : 0;
}

/**
 * Ce qu'un règlement paie : la facture, et la TVA que CE règlement rend due.
 * Pour une ligne de la banque, c'est le règlement que son « oui » a noté,
 * jamais le montant viré : un client qui vire 1 000 € sur 900 € dus n'a payé
 * que 900 € de prix, les 100 € restent à son crédit.
 *
 * Sans règlement (`paiementId` nul : il a été retiré de la facture), ou sur une
 * facture qu'un avoir a ramenée à zéro, l'écran TVA ne compte rien pour lui :
 * le FEC non plus. `retire` : celui qu'une ligne d'un dossier arrêté remettait,
 * et qui n'est plus sur la facture ; la ligne l'a remis, et l'arrêté l'a écrit.
 */
export function reglementDe(f: FactureDuDossier, paiementId: string | null, retire: { montant: number; moyen: MoyenDePaiement | null } | null = null): ReglementDeFacture {
  const note = paiementId === null ? undefined : f.paiements.find((x) => x.id === paiementId);
  const p = note ?? retire;
  // Retiré, ou sur une facture qu'un avoir a ramenée à zéro, la règle ne lui partage rien.
  const partage = (note ? partageParReglement(f).get(note.id) : undefined) ?? { tvaDue: 0, dAbordLePlusHaut: false };
  return { numero: f.numero, client: f.client, ...partage, paiement: p ? { moyen: p.moyen, montant: p.montant, cle: cleDuMoyen(p.moyen) } : null, categorie: f.categorie };
}

// ─── Les paiements notés ─────────────────────────────────────────────────────

/**
 * UN PAIEMENT NOTÉ ENTRE PARTOUT, et une seule fois. Sa règle du 15 décembre
 * 2026 : *« on ne peut pas avoir des documents qui ne se remplissent pas si on
 * en remplit certains à la main, ils doivent tous se suivre »* (planche
 * `appli/soignee/un-paiement-note-va-partout.html`).
 *
 * Le règlement noté sur la facture est LA preuve qu'un client a payé, qu'il
 * vienne de sa main ou du « oui » d'une ligne de la banque. Il entre au compte
 * de son moyen, au jour où il est reçu, et la TVA qu'il rend due passe avec
 * lui. La ligne de la banque qui l'apporte plus tard ne le recompte pas : elle
 * fait seulement passer l'argent de ce compte à la banque.
 *
 * | Le moyen | Le compte où il entre |
 * |---|---|
 * | virement, avance immédiate | la banque (512) : il y est déjà |
 * | chèque | chèques à encaisser (5112), jusqu'à sa remise ; le PCG le prévoit |
 * | carte | cartes à encaisser (5115), jusqu'au versement ; d'usage, hors du PCG |
 * | espèces | la caisse (530), jusqu'au dépôt |
 * | autre, ou non dit | à classer (471) : rien ne se devine (`docs/AGENT.md` §3) |
 *
 * La TVA d'un chèque est due le jour où il est remis au patron, pas le jour de
 * son encaissement (BOI-TVA-BASE-20-20 § 40) : c'est la date du règlement noté.
 */
export type CleDuMoyen = "banque" | "chequesAEncaisser" | "cartesAEncaisser" | "caisse" | "aClasser";
export function cleDuMoyen(moyen: MoyenDePaiement | null): CleDuMoyen {
  switch (moyen) {
    case "virement":
    case "avance_immediate":
      return "banque";
    case "cheque":
      return "chequesAEncaisser";
    case "carte":
      return "cartesAEncaisser";
    case "especes":
      return "caisse";
    case "autre":
    case null:
      return "aClasser";
  }
}

/**
 * Un règlement noté pendant le dossier : son jour, son montant, son moyen, ce
 * qu'il paie, et le compte par lequel il entre (`cle`) : celui de son moyen,
 * sauf quand sa ligne de banque, rangée, a déjà écrit sa part
 * (`entreeDuReglement`, `entreParSaLigne`).
 */
export type ReglementDuDossier = {
  id: string;
  jour: string;
  montant: number;
  moyen: MoyenDePaiement | null;
  numero: string | null;
  cle: CleDuMoyen;
  /**
   * Ce qu'il paie. Un acompte d'avant la facture porte le numéro de son devis,
   * tant que la facture ne l'a pas repris.
   */
  facture: ReglementDeFacture;
  /** Un acompte reçu avant sa facture : il entre au 4191, sa TVA due le jour même. `null` : un règlement de facture. */
  acompte: AcompteFige | null;
};

/** Les règlements du dossier, toutes factures et tous moyens confondus, par jour. */
export function reglementsDuDossier(factures: readonly FactureDuDossier[], fenetre: FenetreDuDossier): ReglementDuDossier[] {
  return factures
    .flatMap((f) =>
      f.paiements
        .filter((p) => dansLeDossier(fenetre, p.date, p.saisiLe))
        .map((p) => ({ id: p.id, jour: p.date, montant: p.montant, moyen: p.moyen, numero: p.numero, cle: cleDuMoyen(p.moyen), facture: reglementDe(f, p.id), acompte: acompteFige(p.figees) }))
    )
    .sort((a, b) => a.jour.localeCompare(b.jour) || a.facture.numero.localeCompare(b.facture.numero) || a.id.localeCompare(b.id));
}

/**
 * Les règlements du dossier, et les acomptes que leur facture n'a pas encore
 * repris (migration 0255) : ils sont en comptabilité dès leur saisie, au 4191,
 * sous le numéro de leur devis, ou de leur facture d'acompte sans devis (0274).
 * Chacun n'est lu qu'à un endroit : repris par
 * une facture émise, il est parmi ses règlements.
 */
export function reglementsEtAcomptesDuDossier(
  factures: readonly FactureDuDossier[],
  acomptes: readonly {
    id: string;
    date: string;
    saisiLe: Date;
    montant: number;
    moyen: MoyenDePaiement | null;
    numero: string | null;
    /** Le numéro sous lequel il se déclare : son devis, ou sans devis sa facture d'acompte (`pieceDeLAcompte`). */
    piece: string;
    client: string | null;
    figees: readonly PartFigee[];
    tvaDeLAcompte: Pick<TvaDeLAcompte, "methode">;
  }[],
  fenetre: FenetreDuDossier
): ReglementDuDossier[] {
  const avantLaFacture = acomptes
    .filter((a) => dansLeDossier(fenetre, a.date, a.saisiLe))
    .map((a): ReglementDuDossier => {
      const fige = acompteFige(a.figees);
      return {
        id: a.id,
        jour: a.date,
        montant: a.montant,
        moyen: a.moyen,
        numero: a.numero,
        cle: cleDuMoyen(a.moyen),
        facture: reglementDeLAcompte(a, { tvaDue: fige === null ? 0 : fige.tva, dAbordLePlusHaut: methodeDeLAcompte(a.tvaDeLAcompte) === "taux_haut" }),
        acompte: fige,
      };
    });
  return [...reglementsDuDossier(factures, fenetre), ...avantLaFacture].sort(
    (a, b) => a.jour.localeCompare(b.jour) || a.facture.numero.localeCompare(b.facture.numero) || a.id.localeCompare(b.id)
  );
}

/**
 * Ce qu'un acompte ou un règlement de la méthode « d'abord le taux le plus
 * haut » paie en premier, dit une fois : la phrase du registre (le PDF) et la
 * ligne de la facture d'acompte (l'Excel, `feuillesDuDossier`) le disent avec
 * les mêmes mots.
 */
export const D_ABORD_LE_PLUS_HAUT = "d'abord la part au taux le plus haut";

/**
 * Ce que le registre des ventes dit de la méthode des taux, sous la phrase qui
 * dit quand la TVA est due ; `null` : il n'en dit rien. **Sa réponse « A » du
 * 27 décembre 2026**, sur la planche `appli/soignee/dossier-dit-la-methode.html` :
 * sans elle, sa comptable verrait un acompte tout à 20 % sans savoir pourquoi.
 *
 * Seulement quand une pièce DU registre a payé d'abord le taux le plus haut
 * (`dAbordLePlusHaut`) : un acompte, reçu dans le dossier ou nommé par sa
 * facture d'acompte, faite dans le dossier ; aux encaissements, un règlement.
 * Aux débits, la TVA d'une facture est due à son émission : son règlement ne
 * partage rien, et la phrase ne parle que des acomptes. À proportion, à un
 * seul taux, le dossier se tait.
 *
 * **Chaque facture sous le régime de ce qu'elle porte** (`regimeDeCeQuiEstFacture`,
 * sa réponse A du 27 décembre 2026) : la TVA d'une vente de biens est due à sa
 * facture, même chez qui reverse aux encaissements, et son règlement ne
 * partage rien non plus. Chez qui ne vend que des biens, la phrase ne promet
 * donc pas un règlement qui partage.
 */
export function phraseDeLaMethode(o: {
  /** Son réglage, tel qu'écrit. */
  exigibilite: "encaissements" | "debits";
  /** Ce qu'il facture (« Vous facturez ») ; `null` : pas encore dit. */
  vousFacturez: CeQueLOnFacture | null;
  franchise: boolean;
  reglements: readonly Pick<ReglementDuDossier, "acompte" | "facture">[];
  facturesDAcompte: readonly Pick<FactureDAcompteDuDossier, "dAbordLePlusHaut">[];
}): string | null {
  if (o.franchise) return null;
  const unAcompte = o.reglements.some((r) => r.acompte !== null && r.facture.dAbordLePlusHaut) || o.facturesDAcompte.some((f) => f.dAbordLePlusHaut);
  const auPaiement = (c: CeQueLOnFacture | null) => regimeDeCeQuiEstFacture(c, o.exigibilite) === "encaissements";
  const unReglement = o.reglements.some((r) => r.acompte === null && r.facture.dAbordLePlusHaut && auPaiement(r.facture.categorie));
  if (unReglement || (unAcompte && auPaiement(o.vousFacturez))) return `Un acompte ou un règlement paie ${D_ABORD_LE_PLUS_HAUT}, puis la suivante.`;
  if (unAcompte) return `Un acompte paie ${D_ABORD_LE_PLUS_HAUT}, puis la suivante.`;
  return null;
}

/**
 * Ce que paie un acompte reçu avant sa facture : son devis, ou sans devis sa
 * facture d'acompte (`pieceDeLAcompte`), tant que la facture ne l'a pas
 * repris. Le même pour le règlement noté et pour la ligne de la banque qui
 * l'apporte : la ligne n'en fait que la remise (`montantRemis`).
 */
export function reglementDeLAcompte(
  a: { piece: string; client: string | null; montant: number; moyen: MoyenDePaiement | null },
  partage: Pick<ReglementDeFacture, "tvaDue" | "dAbordLePlusHaut">
): ReglementDeFacture {
  return { numero: a.piece, client: clientDuDossier(a.client), ...partage, paiement: { moyen: a.moyen, montant: a.montant, cle: cleDuMoyen(a.moyen) }, categorie: null };
}

/** Un règlement compté parmi les entrées d'un relevé, comme une ligne : il est sa propre pièce. */
export function reglementEnLigne(r: Pick<ReglementDuDossier, "jour" | "montant">): LigneDuDossier {
  return { jour: r.jour, montant: centimesEnTexte(r.montant), sens: "entree", categorie: "recu", aJustifier: false, ticketPerdu: false };
}

/**
 * Ce qu'une ligne de la banque payée par un client apporte AU-DELÀ du
 * règlement qu'elle remet, en centimes : tout, quand aucun règlement n'est
 * noté (il a été retiré de la facture) ; le trop versé sinon (un client qui
 * vire 1 000 € sur 900 € dus). C'est ce qui reste au crédit du client.
 */
export function surplusDeLaLigne(l: Pick<LigneComptable, "cle" | "ttc" | "facture">): number {
  if (!estPaiementDeClient(l.cle)) return 0;
  const p = l.facture?.paiement;
  return p ? l.ttc - p.montant : l.ttc;
}

/**
 * L'ENCAISSÉ DU DOSSIER, en centimes : ce que ses clients ont payé pendant
 * lui. Chaque règlement noté, par la banque, en caisse, par chèque ou par
 * carte, plus ce qu'une ligne de la banque apporte au-delà. C'est exactement
 * ce que le FEC porte au crédit des clients, hors avoirs.
 *
 * Moins les règlements d'un dossier arrêté annulés dans celui-ci (sa réponse du
 * 22 décembre 2026) : sans cela, deux dossiers additionnés compteraient ce que
 * le client n'a pas payé. Il peut donc passer sous zéro. Une remise reprise
 * (`reprise`) n'en retire rien : rien n'avait été compté au client.
 */
export function encaisseDuDossier(reglements: readonly ReglementDuDossier[], lignes: readonly Pick<LigneComptable, "cle" | "ttc" | "facture">[], annulations: readonly Pick<Correction, "montant" | "reprise">[]): number {
  const annule = annulations.filter((a) => a.reprise === null).reduce((s, a) => s + a.montant, 0);
  return reglements.reduce((s, r) => s + r.montant, 0) + lignes.reduce((s, l) => s + surplusDeLaLigne(l), 0) - annule;
}

/** Un mouvement de la caisse : son jour, et son montant en centimes, positif. */
export type MouvementDeCaisse = { jour: string; montant: number };

/**
 * LA CAISSE, JOUR APRÈS JOUR : ce qu'elle a à la fin, le premier jour où elle
 * passerait sous zéro, et ce que chaque achat payé en espèces y a pris.
 *
 * Le plan comptable le dit du compte 53 : « son solde est soit débiteur soit
 * nul » (ANC 2014-03, art. 1215-53, version 2026). Une caisse créditrice fait
 * écarter la comptabilité au contrôle (BOI-CF-IOR-10-20 § 90) : un dossier qui
 * en porterait une ne part pas.
 *
 * **Un achat payé en espèces ne la vide jamais au-delà de ce qu'elle a** : le
 * reste, le patron l'a payé de sa poche, et c'est un apport (sa décision du
 * 21 décembre 2026, `apport` : le compte de l'exploitant, ou son compte
 * courant d'associé). Sans espèces reçues notées, c'est tout l'achat. **Un
 * dépôt à la banque, lui, ne s'explique que par des espèces reçues** : s'il la
 * vide au-delà, le dossier se refuse, car en faire un apport cacherait des
 * ventes non notées.
 *
 * Le même jour, ce qui entre passe d'abord (reçues le matin, déposées le soir,
 * les espèces ne manquent pas), puis les dépôts, puis les achats : un dépôt
 * que la banque atteste passe avant un achat dont la caisse n'est qu'une
 * déduction. Un solde déjà sous zéro (un dépôt d'avant) le reste : un achat
 * n'y prend rien, et le refus le dit au premier mouvement.
 *
 * `apports` : un par achat, dans l'ordre donné, en centimes.
 */
export function marcheDeLaCaisse(
  avant: number,
  m: { recues: readonly MouvementDeCaisse[]; deposees: readonly MouvementDeCaisse[]; achats: readonly MouvementDeCaisse[] }
): { solde: number; manque: { jour: string; manque: number } | null; apports: number[] } {
  const pas = [
    ...m.recues.map((x) => ({ ...x, rang: 0, achat: -1 })),
    ...m.deposees.map((x) => ({ ...x, rang: 1, achat: -1 })),
    ...m.achats.map((x, i) => ({ ...x, rang: 2, achat: i })),
  ].sort((a, b) => a.jour.localeCompare(b.jour) || a.rang - b.rang);
  const apports = m.achats.map(() => 0);
  let solde = avant;
  let manque: { jour: string; manque: number } | null = null;
  for (const p of pas) {
    if (p.rang === 0) solde += p.montant;
    else if (p.rang === 1) solde -= p.montant;
    else {
      const pris = Math.min(Math.max(solde, 0), p.montant);
      apports[p.achat] = p.montant - pris;
      solde -= pris;
    }
    if (solde < 0 && !manque) manque = { jour: p.jour, manque: -solde };
  }
  return { solde, manque, apports };
}

/** La phrase qui refuse un dossier dont la caisse passerait sous zéro : le jour, ce qui manque, et quoi faire. */
export function refusDeLaCaisse(m: { jour: string; manque: number } | null): string | null {
  if (!m) return null;
  return `La caisse passerait sous zéro le ${jourNumerique(m.jour)} : il manque ${enEuros(m.manque / 100)} d'espèces reçues. Notez le paiement en espèces, ou rangez autrement le dépôt qui la vide.`;
}

/**
 * Une facture d'acompte (0256) : une facture numérotée dans la suite, dont le
 * montant attend au 4191 que la facture des travaux le reprenne. Montants en
 * centimes. `creeeLe` : ce qui la range dans un dossier (`dansLeDossier`).
 */
/** `dAbordLePlusHaut` : l'acompte qu'elle acquitte s'est figé d'abord au taux le plus haut (`methodeDeLAcompte`). */
export type FactureDAcompteDuDossier = {
  numero: string;
  date: string;
  creeeLe: Date;
  client: string;
  devis: string | null;
  travaux: string | null;
  paiementId: string;
  payeLe: string;
  parTaux: PartDeTaux[];
  ht: number;
  tva: number;
  ttc: number;
  dAbordLePlusHaut: boolean;
};

/**
 * La pièce de chaque acompte qui a sa facture d'acompte, par son règlement :
 * le FEC la prend pour pièce, le registre la nomme sous la facture des travaux.
 */
export function piecesDesAcomptes(toutes: readonly FactureDAcompteDuDossier[]): Map<string, { numero: string; date: string }> {
  return new Map(toutes.map((f) => [f.paiementId, { numero: f.numero, date: f.date }]));
}

/** Les factures d'acompte d'un dossier : faites dans sa fenêtre, ou après l'arrêt d'avant. */
export function facturesDAcompteDuDossier(toutes: readonly FactureDAcompteDuDossier[], fenetre: FenetreDuDossier): FactureDAcompteDuDossier[] {
  return toutes.filter((f) => dansLeDossier(fenetre, f.date, f.creeeLe)).sort((a, b) => a.numero.localeCompare(b.numero));
}

/**
 * Le registre et ses factures d'acompte, dans la suite des numéros : par jour,
 * puis par numéro (sa réponse A du 23 décembre 2026). Le PDF et l'Excel les
 * lisent dans cet ordre ; seul le registre se totalise.
 */
export function registreEnSuite(periode: readonly RangDuRegistre[], acomptes: readonly FactureDAcompteDuDossier[]): (RangDuRegistre | FactureDAcompteDuDossier)[] {
  return [...periode, ...acomptes].sort((a, b) => a.date.localeCompare(b.date) || a.numero.localeCompare(b.numero));
}

/**
 * Ce qu'un registre compte, en mots : « 2 factures, 1 facture d'acompte,
 * 1 avoir ». Le sommaire du PDF et la rangée Ventes de la comptable le disent
 * avec les mêmes mots ; un genre à zéro se tait.
 */
export function ventesEnMots(n: { factures: number; acomptes: number; avoirs?: number; annulations?: number }): string {
  return [
    nombreAccorde(n.factures, "facture", "factures"),
    nombreAccorde(n.acomptes, "facture d'acompte", "factures d'acompte"),
    nombreAccorde(n.avoirs ?? 0, "avoir", "avoirs"),
    nombreAccorde(n.annulations ?? 0, "annulation", "annulations"),
  ]
    .filter((_, i) => [n.factures, n.acomptes, n.avoirs ?? 0, n.annulations ?? 0][i]! > 0)
    .join(", ");
}

/**
 * Ce que la facture des travaux dit des factures d'acompte qu'elle reprend :
 * « Moins l'acompte F… ». Rien quand aucun de ses acomptes n'en a une (sa
 * réponse du 22 décembre 2026 : un acompte sans facture d'acompte se dit comme
 * avant). Le PDF et l'Excel l'impriment tels quels.
 */
export function moinsLesAcomptes(r: Pick<RangDuRegistre, "acomptes">, pieces: ReadonlyMap<string, { numero: string }>): string | null {
  const numeros = r.acomptes.flatMap((a) => pieces.get(a.paiementId)?.numero ?? []);
  if (numeros.length === 0) return null;
  return `${numeros.length === 1 ? "Moins l'acompte" : "Moins les acomptes"} ${numeros.join(", ")}`;
}

/** Une rangée du registre, ou une facture d'acompte : celle-ci porte son devis (`null` sans devis, 0274). */
export const estUneFactureDAcompte = (r: RangDuRegistre | FactureDAcompteDuDossier): r is FactureDAcompteDuDossier => "devis" in r;

/** Une rangée du registre : une facture, ou un avoir qui la corrige (en négatif). */
export type RangDuRegistre = {
  numero: string;
  genre: "facture" | "avoir";
  /** Pour un avoir : la facture qu'il corrige. */
  facture: string;
  date: string;
  client: string;
  chantier: string | null;
  /** Ce que porte la facture ; pour un avoir, celle qu'il corrige (`FactureDuDossier`). */
  categorie: CeQueLOnFacture | null;
  parTaux: PartDeTaux[];
  ht: number;
  tva: number;
  ttc: number;
  /**
   * Les acomptes reçus avant elle, que la facture reprend du 4191 au 411 le
   * jour de son émission (`acompteFige`, en centimes, avec leur montant). Vide
   * pour un avoir.
   */
  acomptes: (AcompteFige & { ttc: number; paiementId: string })[];
  /**
   * Aux encaissements, la TVA que l'émission rend due, en centimes : l'écart
   * qu'une facture soldée par ses seuls acomptes laisse en attente
   * (`tvaDueALEmission`). Zéro pour un avoir, et pour toute autre facture.
   */
  tvaDueALEmission: number;
  /** Le dernier règlement reçu au plus tard le dernier jour du dossier. */
  payeeLe: string | null;
  enPartie: boolean;
  reste: number;
};

/**
 * Ce que la facture doit encore à la fin du dossier : avoirs et règlements
 * datés au plus tard de son dernier jour, et saisis au plus tard à son arrêt.
 */
function etatAu(f: FactureDuDossier, fenetre: FenetreDuDossier): { payeeLe: string | null; reste: number } {
  const regles = f.paiements.filter((p) => connuALaFin(fenetre, p.date, p.saisiLe));
  const corrige = f.avoirs.filter((a) => connuALaFin(fenetre, a.date, a.saisiLe)).reduce((s, a) => s + a.ttc, 0);
  const paye = regles.reduce((s, p) => s + p.montant, 0);
  const payeeLe = regles.length > 0 ? regles.map((p) => p.date).sort().at(-1)! : null;
  return { payeeLe, reste: Math.max(0, f.ttc - corrige - paye) };
}

/** Ce que la facture doit encore à la fin du dossier, en centimes (`etatAu`). */
export const resteALaFin = (f: FactureDuDossier, fenetre: FenetreDuDossier): number => etatAu(f, fenetre).reste;

/**
 * Le registre des ventes du dossier (son choix 1) : chaque facture du dossier,
 * chaque avoir du dossier en négatif, puis les factures d'avant qu'un client a
 * payées pendant lui. « Du dossier » se lit dans `dansLeDossier` : une facture
 * faite après l'arrêt d'avant, datée d'un jour déjà arrêté, en est.
 */
export function registreDesVentes(factures: readonly FactureDuDossier[], fenetre: FenetreDuDossier): { periode: RangDuRegistre[]; avant: RangDuRegistre[] } {
  const periode: RangDuRegistre[] = [];
  const avant: RangDuRegistre[] = [];
  const dedans = (jour: string, saisiLe: Date | null) => dansLeDossier(fenetre, jour, saisiLe);
  for (const f of factures) {
    const etat = etatAu(f, fenetre);
    const commun = { facture: f.numero, client: f.client, chantier: f.chantier, categorie: f.categorie };
    const acomptes = f.paiements.flatMap((p) => {
      const a = acompteFige(p.figees);
      return a ? [{ ...a, ttc: p.montant, paiementId: p.id }] : [];
    });
    if (dedans(f.date, f.emiseLe)) {
      periode.push({ ...commun, numero: f.numero, genre: "facture", date: f.date, parTaux: f.parTaux, ht: f.ht, tva: f.tva, ttc: f.ttc, acomptes, tvaDueALEmission: tvaDueALEmission(f), payeeLe: etat.payeeLe, enPartie: etat.payeeLe !== null && etat.reste > 0, reste: etat.reste });
    } else if (f.date < fenetre.du && f.paiements.some((p) => dedans(p.date, p.saisiLe))) {
      const dernier = f.paiements.filter((p) => dedans(p.date, p.saisiLe)).map((p) => p.date).sort().at(-1)!;
      avant.push({ ...commun, numero: f.numero, genre: "facture", date: f.date, parTaux: f.parTaux, ht: f.ht, tva: f.tva, ttc: f.ttc, acomptes, tvaDueALEmission: tvaDueALEmission(f), payeeLe: dernier, enPartie: etat.reste > 0, reste: etat.reste });
    }
    for (const a of f.avoirs.filter((x) => dedans(x.date, x.saisiLe))) {
      periode.push({
        ...commun,
        numero: a.numero,
        genre: "avoir",
        date: a.date,
        parTaux: a.parTaux.map((t) => ({ taux: t.taux, ht: -t.ht, tva: -t.tva })),
        ht: -a.ht,
        tva: -a.tva,
        ttc: -a.ttc,
        acomptes: [],
        tvaDueALEmission: 0,
        payeeLe: null,
        enPartie: false,
        reste: 0,
      });
    }
  }
  const ordre = (a: RangDuRegistre, b: RangDuRegistre) => a.date.localeCompare(b.date) || a.numero.localeCompare(b.numero);
  return { periode: periode.sort(ordre), avant: avant.sort(ordre) };
}

/** Les taux de la période, du plus petit au plus grand : les colonnes du registre et de l'onglet Ventes. */
export function tauxDuRegistre(rangs: readonly Pick<RangDuRegistre, "parTaux">[]): string[] {
  return [...new Set(rangs.flatMap((r) => r.parTaux.map((t) => t.taux)))].sort((a, b) => Number(a) - Number(b));
}

/** La TVA d'une rangée à un taux, zéro s'il n'y en a pas. */
export const tvaAuTaux = (r: Pick<RangDuRegistre, "parTaux">, taux: string) => r.parTaux.filter((t) => t.taux === taux).reduce((s, t) => s + t.tva, 0);

/** « 10 % », « 5,5 % » : le taux tel qu'il s'imprime. */
export function tauxEnMots(taux: string): string {
  return `${String(Number(taux)).replace(".", ",")} %`;
}

// ─── Les codes des tiers ─────────────────────────────────────────────────────

/**
 * Le code d'un client ou d'un fournisseur pour le compte auxiliaire du FEC :
 * ses lettres et chiffres, sans accent, en capitales. « Mairie de Cholet »
 * devient « MAIRIEDECHOLET ». Le même nom donne toujours le même code : un
 * client se retrouve d'un dossier à l'autre.
 */
export function codeDuTiers(nom: string | null): string {
  const c = (nom ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/œ/gi, "OE")
    .replace(/æ/gi, "AE")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 17);
  return c || "DIVERS";
}

// ─── Une ligne de banque, telle que les trois fichiers la lisent ─────────────

export type Justificatif = "ticket" | "facture" | "facture-hors-cause" | "facture-emise" | "acompte" | "motif" | "perdu";

export type LigneComptable = {
  /** Le numéro de sa pièce : « A 041 », ou celui de la facture de Cause qu'elle paie. */
  ref: string;
  jour: string;
  libelle: string;
  sens: "entree" | "sortie";
  /** En centimes, positifs : le sens dit de quel côté. */
  ttc: number;
  ht: number;
  tva: number;
  tvaNonLue: boolean;
  /** La TVA autoliquidée de la facture d'un sous-traitant, due au jour du paiement. */
  autoliquidee?: number;
  cle: CleCompta;
  compte: string;
  /** Le compte de sa TVA, quand elle en déduit. */
  compteTva: string | null;
  /** Le fournisseur, la société ou le client qu'elle nomme. */
  tiers: string | null;
  /** Le jour de la pièce : un achat se date de sa facture. */
  pieceDate: string | null;
  /** Une facture de fournisseur : elle passe au journal des achats, puis se paie en banque. */
  achat: boolean;
  /** La facture de Cause que la ligne paie, et la TVA que son règlement rend due. */
  facture: ReglementDeFacture | null;
  justificatif: Justificatif;
  /** Les mots du justificatif, pour l'onglet Achats : « Facture 2026-418 », « Par sa nature : un loyer ». */
  pieceEnMots: string;
  /**
   * Un achat qui entre par sa seule pièce, sans ligne de banque dans ce
   * dossier (sa règle du 20 décembre 2026, `achats-par-la-piece.ts`) : son
   * paiement sort du compte que dit « Payé par », ou de nulle part encore. Le
   * même, seul, quand il a touché « Je l'ai payée » dans un dossier d'après (`piecePayee`).
   * `apport` : la part d'un achat en espèces que la caisse n'avait pas, payée
   * de sa poche (`marcheDeLaCaisse`), en centimes ; 0 pour tout autre.
   */
  sansLigne?: { paiement: CompteDuPaiement | null; apport: number };
  /**
   * Le paiement d'un ticket écrit dans un autre dossier, par sa ligne de
   * banque ou par « Je l'ai payée » (`sansLigne`) : il solde le fournisseur. Une ligne
   * n'écrit rien si « Payé par » l'a déjà fait.
   */
  piecePayee?: { dejaEcrit: boolean };
};

/**
 * Le nom de la colonne qui dit d'où l'argent est sorti : « Paiement » dès
 * qu'un achat entre par sa seule pièce (sa règle du 20 décembre 2026), car
 * elle dit alors « Payé en espèces », pas une ligne de banque. Une seule règle
 * pour le PDF, l'Excel et l'écran de son comptable (son choix B du 22 décembre
 * 2026).
 */
export function colonneDuPaiement(unAchatParSaPiece: boolean): "Paiement" | "Ligne de banque" {
  return unAchatParSaPiece ? "Paiement" : "Ligne de banque";
}

/**
 * Ce que dit la ligne d'un achat dont une part est payée de sa poche (son
 * choix B du 21 décembre 2026, « Apport ») : le PDF et l'Excel disent la même
 * phrase, et le comptable ne la cherche pas dans un seul des deux.
 */
export function libelleAvecLApport(l: LigneComptable): string {
  if (!l.sansLigne || l.sansLigne.apport === 0) return l.libelle;
  return `${l.libelle}, dont un apport personnel de ${enEuros(l.sansLigne.apport / 100)}`;
}

/**
 * Une dépense du dossier : une sortie, sauf le paiement d'un achat écrit dans
 * un dossier d'avant, qui y a déjà compté. Les trois fichiers la lisent ici :
 * la recompter ferait payer deux fois le même ticket sur l'année.
 */
export const estUneDepense = (l: Pick<LigneComptable, "sens" | "piecePayee">): boolean => l.sens === "sortie" && !l.piecePayee;

/** Ce que la ligne met sur le compte de sa catégorie : rien, quand « Payé par » l'a déjà payée dans un dossier d'avant. */
export const ecritSurSonCompte = (l: Pick<LigneComptable, "piecePayee">): boolean => !l.piecePayee?.dejaEcrit;
