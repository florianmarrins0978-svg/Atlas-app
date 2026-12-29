import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, ne, or, sql } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { chantiers, clients, entreprises, factures, facturesDAcompte, lignesFacture, paiementsFacture, reglementsRetires, virementsRecus } from "../db/schema";
import type { Ctx } from "./context";
import {
  etatPaiement,
  partsDesReglements,
  refusDuMontant,
  refusDuPaiement,
  resteDu,
  type EtatPaiement,
  type Exigibilite,
  type RegimeDeLEntreprise,
  type FacturePourTva,
  type Paiement,
  partsDeLAcompte,
  pieceDeLAcompte,
  type PartFigee,
  type TauxDeLaFacture,
  type TvaDeLAcompte,
} from "../../lib/exigibilite-tva";
import { methodeDeLAcompte, methodeDeLaFacture, type MethodeDesTaux } from "../../lib/methode-des-taux";
import { categoriesDeLaFacture, type CategoriePiece } from "../../lib/tva-par-taux";
import type { LigneRemisable } from "../../lib/reduction-devis";
import {
  lireLeMoyenTouche,
  refusDuMoyenTouche,
  montantRecuAEcrire,
  netAPayer,
  refusDeLAcompteNote,
  refusDuReglementRecu,
  type MoyenDePaiement,
  type MoyenPropose,
  type ReglementRecu,
} from "../../lib/acomptes-facture";
import { echeancierDevis, type LigneAcompte } from "../../lib/acomptes-devis";
import { montantDuProchainAcompte, rangDeLAcompteNote, surUneFacture } from "../../lib/acomptes-du-chantier";
import { enCentimes, montantANoter } from "../../lib/rapprochement-bancaire";
import { lireDevisQuiFaitFoi, lireLesDevisQuiFontFoi, lirePromesseDuDevis, lireTvaDuDevisQuiFaitFoi } from "./devis";
import {
  clientDeLaFactureDAcompte,
  offreLaFactureDAcompte,
  refusDeToucherUnAcompteFacture,
  rienDeSaPieceNeChange,
  veutSaFactureDAcompte,
} from "../../lib/facture-d-acompte";
import { totauxAvecReduction } from "../../lib/reduction-devis";
import { arretQuiRange, reglementSaisiLe } from "../../lib/pour-mon-comptable";
import { acompteFige, clientDuDossier } from "../../lib/dossier-du-comptable";
import { annulationDuReglement, ligneDuReglement, rentreAuDossierEnCours } from "../../lib/ecritures-correctives";
import { ligneDuVirement, lireLesArrets } from "./dossiers-comptables";
import { lireLesCorrections, noterUneAnnulation } from "./ecritures-correctives";
import { lePatronRectifieLeVirement, relierLeVirement } from "./rectifications";
import type { DbOrTx } from "../db/client";
import type { CiviliteClient } from "../../lib/civilite";
import { categorieDeLaFacture, type CeQueLOnFacture } from "../../lib/cadre-de-facturation";
import { avoirsDesFactures, type AvoirEnregistre } from "./avoirs";

/**
 * Les règlements reçus, et le régime de TVA de l'entreprise.
 *
 * **Sa demande du 14 août 2026 :** la facture émise attend dans un endroit à
 * part, et n'entre au relevé qu'une fois le paiement noté.
 *
 * **Ce fichier ne décide rien.** Le prorata d'un acompte, le refus d'un montant
 * trop grand, l'état d'une facture : tout vit dans `src/lib/exigibilite-tva.ts`,
 * en fonctions pures éprouvables sans base. Ici on lit et on écrit.
 *
 * **Tout passe par `withEntreprise`** — ce sont ses encaissements
 * (`CLAUDE.md` §3).
 */

export type PaiementEnregistre = Paiement & {
  id: string;
  moyen: MoyenDePaiement | null;
  /** Le numéro du chèque : le dossier du comptable l'écrit au libellé de son règlement. */
  numero: string | null;
  note: string | null;
  /** `reprise` : supposé par la migration 0045, et l'écran doit le dire. */
  origine: "saisi" | "reprise" | "banque";
  /**
   * Quand la comptabilité l'apprend (`reglementSaisiLe`) : noté, et sa facture
   * émise. Un paiement appris après un arrêt va au dossier suivant (`dansLeDossier`).
   */
  saisiLe: Date;
  /** Ce qu'un acompte reçu avant sa facture a figé (migration 0255) ; `null` : un règlement de la facture. */
  tvaDeLAcompte: TvaDeLAcompte | null;
  /** Le numéro de sa facture d'acompte (0256) : faite, l'acompte ne se retire plus. */
  factureDAcompte: string | null;
  /** Ses parts, telles que la règle de la TVA les lit (`partsDesReglements`). */
  figees: PartFigee[] | null;
};

/** Une facture qui attend son règlement, telle que l'écran la montre. */
export type FactureEnAttente = {
  id: string;
  numeroCommercial: string;
  dateEmission: string;
  /** L'instant de l'émission : faite après un arrêt, elle va au dossier suivant (`dansLeDossier`). */
  emiseLe: Date | null;
  /**
   * L'échéance IMPRIMÉE (`null` : aucun délai, due à réception). L'écran
   * « Que voulez-vous faire ? » la redit sous son titre (planche du
   * 2 novembre 2026, `appli/soignee/facture.html`).
   */
  dateEcheance: string | null;
  clientNom: string | null;
  chantierId: string;
  totalHt: string;
  totalTva: string;
  totalTtc: string;
  /** Les avoirs qui la corrigent : le reste dû et la TVA se comptent après eux. */
  avoirs: readonly AvoirEnregistre[];
  /**
   * Comment ses règlements se partagent entre ses taux : sa méthode figée à
   * l'émission, et ce qu'elle porte à chaque taux (`tauxDesFactures`). Le
   * relevé, l'écran d'attente et le dossier du comptable les lisent ici.
   */
  taux: TauxDeLaFacture;
  /**
   * **De quoi prévenir son client quand l'IBAN change** (8 septembre 2026).
   *
   * Ces six-là voyagent avec la facture plutôt que dans une seconde requête :
   * l'en-tête de ce fichier le dit déjà — « une seule lecture, une seule
   * vérité ». Deux lectures qui compteraient chacune de leur côté finiraient
   * par désigner deux listes de factures différentes sur le même écran.
   */
  entrepriseIban: string | null;
  entrepriseTitulaireCompte: string | null;
  /** L'IBAN dont ce client a déjà été prévenu, nu (migration 0078). */
  ibanSignale: string | null;
  entrepriseNom: string;
  clientTelephone: string | null;
  clientEmail: string | null;
  // **Le type de la colonne, pas `string`** : « Mme Vasseur » se compose avec
  // `avecCivilite` sous le titre de quatre écrans, et une chaîne quelconque
  // aurait demandé un transtypage à chacun d'eux.
  clientCivilite: CiviliteClient | null;
  /**
   * Ce que la facture porte, figé à son émission (`categorieDeLaFacture`,
   * migration 0262) : une vente compte sa TVA le mois de sa facture, quel que
   * soit le réglage (`regimeDeCeQuiEstFacture`). `null` : une facture d'avant.
   */
  categorie: CeQueLOnFacture | null;
  /** Ce qui reste à recevoir. */
  reste: string;
  etat: EtatPaiement;
  paiements: PaiementEnregistre[];
  /** Les règlements retirés, pour leur trace : aucun total ne les compte. */
  retires: ReglementRetire[];
};

/** Un règlement retiré : ce qu'il était, et quand il a été retiré. */
export type ReglementRetire = { id: string; date: string; montant: string; retireLe: Date };

/**
 * Son réglage, tel qu'il l'a écrit, et ce qu'il facture : les deux entrées de
 * `regimeDeCeQuiEstFacture`, qui les lit facture par facture (sa réponse A du
 * 27 décembre 2026). Aucun défaut deviné : la colonne porte le réglage, et une
 * entreprise que son propre contexte ne lit pas est une panne, pas un régime.
 */
export async function exigibiliteDe(ctx: Ctx): Promise<RegimeDeLEntreprise> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .select({ regime: entreprises.tvaExigibilite, ceQueVousFacturez: entreprises.ceQueVousFacturez })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId));
    if (!ligne) throw new Error(`L'entreprise ${ctx.entrepriseId} est introuvable : son régime de TVA ne se lit pas.`);
    return { reglage: ligne.regime, vousFacturez: ligne.ceQueVousFacturez ?? null };
  });
}

export async function reglerExigibilite(ctx: Ctx, regime: Exigibilite): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(entreprises)
      .set({ tvaExigibilite: regime, updatedAt: new Date() })
      .where(eq(entreprises.id, ctx.entrepriseId));
  });
}

/**
 * Son réglage « Un acompte ou un règlement paie » (migration 0268). La
 * colonne porte toujours une valeur, `proportion` tant qu'il n'a rien choisi.
 */
export async function methodeDesTauxDe(ctx: Ctx): Promise<MethodeDesTaux> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => methodeDesTauxDans(tx, ctx.entrepriseId));
}

/**
 * La même lecture, dans une transaction déjà ouverte : l'émission la fige,
 * l'acompte la suit. Comme le régime, aucun défaut deviné.
 */
export async function methodeDesTauxDans(tx: DbOrTx, entrepriseId: string): Promise<MethodeDesTaux> {
  const [ligne] = await tx.select({ methode: entreprises.methodeDesTaux }).from(entreprises).where(eq(entreprises.id, entrepriseId));
  if (!ligne) throw new Error(`L'entreprise ${entrepriseId} est introuvable : sa façon de partager les taux ne se lit pas.`);
  return ligne.methode;
}

/**
 * Le change pour ce qui vient : les factures déjà émises gardent la leur
 * (`factures.methodeDesTaux`), les acomptes déjà reçus ce qu'ils ont figé.
 */
export async function reglerMethodeDesTaux(ctx: Ctx, methode: MethodeDesTaux): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx.update(entreprises).set({ methodeDesTaux: methode, updatedAt: new Date() }).where(eq(entreprises.id, ctx.entrepriseId));
  });
}

/**
 * Comment les règlements de ces factures se partagent entre leurs taux : la
 * méthode figée à l'émission, ou celle de ses acomptes s'ils ont payé d'abord
 * le taux le plus haut (`methodeDeLaFacture`), et ce que chacune porte à
 * chaque taux, lu sur ses lignes comme son papier l'imprime
 * (`categoriesDeLaFacture`, remise comprise). **Une seule lecture** pour le
 * relevé, le FEC et le dossier : une seconde finirait par partager autrement.
 */
export async function tauxDesFactures(tx: DbOrTx, ids: readonly string[]): Promise<Map<string, TauxDeLaFacture>> {
  if (ids.length === 0) return new Map();
  const [pieces, lignes, acomptes] = await Promise.all([
    tx
      .select({ id: factures.id, methode: factures.methodeDesTaux, tauxTva: factures.tauxTva, reductionPourcent: factures.reductionPourcent })
      .from(factures)
      .where(inArray(factures.id, [...ids])),
    tx
      .select({ factureId: lignesFacture.factureId, montant: lignesFacture.montant, tauxTva: lignesFacture.tauxTva, supplement: lignesFacture.supplement })
      .from(lignesFacture)
      .where(inArray(lignesFacture.factureId, [...ids])),
    tx
      .select({ factureId: paiementsFacture.factureId, tva: paiementsFacture.tvaDeLAcompte })
      .from(paiementsFacture)
      .where(and(inArray(paiementsFacture.factureId, [...ids]), isNotNull(paiementsFacture.tvaDeLAcompte))),
  ]);
  const lignesPar = new Map<string, LigneRemisable[]>();
  for (const l of lignes) lignesPar.set(l.factureId, [...(lignesPar.get(l.factureId) ?? []), l]);
  const acomptesPar = new Map<string, MethodeDesTaux[]>();
  // La requête ne rend que des acomptes posés sur une facture : la garde ne
  // sert qu'au typage des deux colonnes, nullables en base.
  for (const { factureId, tva } of acomptes) if (factureId && tva) acomptesPar.set(factureId, [...(acomptesPar.get(factureId) ?? []), methodeDeLAcompte(tva)]);
  return new Map(
    pieces.map((f) => [
      f.id,
      {
        methode: methodeDeLaFacture(f.methode, acomptesPar.get(f.id) ?? []),
        categories: categoriesDeLaFacture(lignesPar.get(f.id) ?? [], f.tauxTva, f.reductionPourcent),
      },
    ])
  );
}

/**
 * Toutes les factures émises, avec leurs règlements.
 *
 * Sert au relevé comme à l'écran d'attente : une seule lecture, une seule
 * vérité. Deux requêtes qui compteraient chacune de leur côté finiraient par
 * afficher deux totaux différents sur le même écran.
 */
export async function facturesAvecPaiements(ctx: Ctx): Promise<FactureEnAttente[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, lireFacturesAvecPaiements);
}

/**
 * La lecture elle-même, dans une transaction dont l'entreprise est DÉJÀ posée :
 * celle du patron (`facturesAvecPaiements`) ou celle de son comptable, qui lit
 * le dossier en cours (`dossierEnCoursDuClient`). Une seule lecture, donc un
 * seul compte des règlements.
 */
export async function lireFacturesAvecPaiements(tx: DbOrTx): Promise<FactureEnAttente[]> {
  const [lignes, regles] = await Promise.all([
    tx
      .select({
        id: factures.id,
        numeroCommercial: factures.numeroCommercial,
        dateEmission: factures.dateEmission,
        emiseLe: factures.emiseLe,
        dateEcheance: factures.dateEcheance,
        clientNom: factures.clientNom,
        chantierId: factures.chantierId,
        totalHt: factures.totalHt,
        totalTva: factures.totalTva,
        totalTtc: factures.totalTtc,
        // Ce qui permet de prévenir quand l'IBAN change — voir le type.
        entrepriseIban: factures.entrepriseIban,
        entrepriseTitulaireCompte: factures.entrepriseTitulaireCompte,
        ibanSignale: factures.ibanSignale,
        entrepriseNom: factures.entrepriseNom,
        clientTelephone: factures.clientTelephone,
        clientEmail: factures.clientEmail,
        clientCivilite: factures.clientCivilite,
        entrepriseCeQueVousFacturez: factures.entrepriseCeQueVousFacturez,
        categorieOperations: factures.categorieOperations,
      })
      .from(factures)
      .where(eq(factures.statut, "emise"))
      .orderBy(desc(factures.dateEmission), desc(factures.numeroCommercial)),
    tx.select().from(paiementsFacture).orderBy(asc(paiementsFacture.datePaiement)),
  ]);
  const facturesDesAcomptes = new Map(
    (await tx.select({ paiementId: facturesDAcompte.paiementId, numero: facturesDAcompte.numero }).from(facturesDAcompte)).map(
      (f) => [f.paiementId, f.numero]
    )
  );
  const retires = await tx
    .select({
      id: reglementsRetires.id,
      factureId: reglementsRetires.factureId,
      date: reglementsRetires.datePaiement,
      montant: reglementsRetires.montant,
      retireLe: reglementsRetires.retireLe,
    })
    .from(reglementsRetires)
    .orderBy(asc(reglementsRetires.datePaiement), asc(reglementsRetires.retireLe));
  const retiresParFacture = new Map<string, ReglementRetire[]>();
  for (const { factureId, ...r } of retires) {
    retiresParFacture.set(factureId, [...(retiresParFacture.get(factureId) ?? []), r]);
  }

  const emiseLe = new Map(lignes.map((f) => [f.id, f.emiseLe]));
  const parFacture = new Map<string, PaiementEnregistre[]>();
  for (const p of regles.filter(surUneFacture)) {
    const liste = parFacture.get(p.factureId) ?? [];
    liste.push({
      id: p.id,
      date: p.datePaiement,
      montant: p.montant,
      moyen: p.moyen,
      numero: p.numero,
      note: p.note,
      origine: p.origine,
      saisiLe: reglementSaisiLe(p.createdAt, emiseLe.get(p.factureId) ?? null, p.tvaDeLAcompte !== null),
      figees: p.tvaDeLAcompte === null ? null : p.tvaDeLAcompte.parts,
      tvaDeLAcompte: p.tvaDeLAcompte,
      factureDAcompte: facturesDesAcomptes.get(p.id) ?? null,
    });
    parFacture.set(p.factureId, liste);
  }

  const [avoirsParFacture, tauxPar] = await Promise.all([avoirsDesFactures(tx, lignes.map((f) => f.id)), tauxDesFactures(tx, lignes.map((f) => f.id))]);

  return lignes.map(({ entrepriseCeQueVousFacturez, categorieOperations, ...f }) => {
    const paiements = parFacture.get(f.id) ?? [];
    const avoirs = avoirsParFacture.get(f.id) ?? [];
    const pourTva: FacturePourTva = { ...f, avoirs };
    // Lue dans la même transaction que la facture : elle ne peut pas manquer.
    const taux = tauxPar.get(f.id);
    if (!taux) throw new Error(`La facture ${f.numeroCommercial} manque à la lecture de ses taux.`);
    return {
      ...f,
      categorie: categorieDeLaFacture(entrepriseCeQueVousFacturez, categorieOperations),
      avoirs,
      taux,
      paiements,
      retires: retiresParFacture.get(f.id) ?? [],
      reste: resteDu(pourTva, paiements),
      etat: etatPaiement(pourTva, paiements),
    };
  });
}

/**
 * Un acompte reçu dont la TVA est déjà due, mais que la facture n'a pas encore
 * repris : noté sur son chantier, ou posé sur une facture en brouillon. Il
 * entre au relevé au jour reçu, sur ce qu'il a figé (`entreeDeLAcompte`).
 */
export type AcompteAvantLaFacture = Paiement & {
  id: string;
  /** Le numéro sous lequel il se déclare : son devis, ou sa facture d'acompte sans devis (`pieceDeLAcompte`). */
  piece: string;
  client: string | null;
  figees: PartFigee[];
  /** Ce qu'il a figé, entier : sa méthode et le devis de ce jour-là disent pourquoi il a ces taux (`pourquoiDeLAcompte`). */
  tvaDeLAcompte: TvaDeLAcompte;
  moyen: MoyenDePaiement | null;
  numero: string | null;
  /** Il entre en comptabilité à sa saisie (`reglementSaisiLe`). */
  saisiLe: Date;
};

/**
 * Les acomptes dont la TVA est due avant l'émission de leur facture (migration
 * 0255). Ceux d'une facture émise sont lus avec elle (`lireFacturesAvecPaiements`) :
 * chaque acompte n'est compté qu'une fois, à l'un ou l'autre endroit.
 */
export async function lireAcomptesAvantLaFacture(tx: DbOrTx): Promise<AcompteAvantLaFacture[]> {
  const lus = await tx
    .select({
      id: paiementsFacture.id,
      date: paiementsFacture.datePaiement,
      montant: paiementsFacture.montant,
      moyen: paiementsFacture.moyen,
      numero: paiementsFacture.numero,
      createdAt: paiementsFacture.createdAt,
      tva: paiementsFacture.tvaDeLAcompte,
    })
    .from(paiementsFacture)
    .leftJoin(factures, eq(factures.id, paiementsFacture.factureId))
    .where(and(isNotNull(paiementsFacture.tvaDeLAcompte), or(isNull(paiementsFacture.factureId), ne(factures.statut, "emise"))))
    .orderBy(asc(paiementsFacture.datePaiement));
  return lus.flatMap((a) =>
    a.tva === null
      ? []
      : [{ id: a.id, date: a.date, montant: a.montant, moyen: a.moyen, numero: a.numero, saisiLe: reglementSaisiLe(a.createdAt, null, true), piece: pieceDeLAcompte(a.tva), client: a.tva.client, figees: a.tva.parts, tvaDeLAcompte: a.tva }]
  );
}

/**
 * Tout l'argent reçu des clients, en une transaction : les factures émises et
 * leurs règlements, et les acomptes que leur facture n'a pas encore repris.
 * Le relevé de TVA et la caisse du dossier lisent ici, la même chose.
 */
export async function lireFacturesEtAcomptes(tx: DbOrTx): Promise<{ factures: FactureEnAttente[]; acomptes: AcompteAvantLaFacture[] }> {
  return { factures: await lireFacturesAvecPaiements(tx), acomptes: await lireAcomptesAvantLaFacture(tx) };
}

/**
 * Les acomptes reçus dont la TVA attend la facture faute de devis
 * (`phraseDesAcomptesEnAttente`) : ni figée, ni reprise par une facture émise,
 * sur un chantier qui n'a pas de devis parti. Un acompte noté avant la
 * migration 0255 n'a rien de figé non plus, mais son chantier a son devis :
 * il attend la facture comme avant, et la phrase mentirait sur lui. Le solde
 * de « Facture acquittée » n'en est pas un : il se paie à l'émission.
 */
export async function acomptesSansTvaFigee(ctx: Ctx): Promise<number> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const enAttente = await tx
      .select({ chantierId: sql<string | null>`coalesce(${paiementsFacture.chantierId}, ${factures.chantierId})` })
      .from(paiementsFacture)
      .leftJoin(factures, eq(factures.id, paiementsFacture.factureId))
      .where(
        and(
          isNull(paiementsFacture.tvaDeLAcompte),
          eq(paiementsFacture.solde, false),
          or(isNull(paiementsFacture.factureId), ne(factures.statut, "emise"))
        )
      );
    const avecDevis = new Set((await lireLesDevisQuiFontFoi(tx)).map((d) => d.chantierId));
    return enAttente.filter((a) => a.chantierId === null || !avecDevis.has(a.chantierId)).length;
  });
}

/** Celles qui attendent encore quelque chose — l'écran « En attente ». */
export async function facturesEnAttente(ctx: Ctx): Promise<FactureEnAttente[]> {
  return (await facturesAvecPaiements(ctx)).filter((f) => f.etat !== "soldee");
}

export type ResultatPaiement = { ok: true; reste: string; etat: EtatPaiement } | { ok: false; raison: string };

/**
 * Note un règlement — ou dit pourquoi c'est impossible.
 *
 * **Le refus remonte jusqu'à l'écran**, avec sa phrase. Un montant plus grand
 * que ce qui reste dû ferait entrer au relevé plus de TVA que la facture n'en
 * porte, et c'est l'administration qui poserait la question des mois plus tard.
 */
export async function noterPaiement(
  ctx: Ctx,
  factureId: string,
  demande: {
    date: string;
    montant: string;
    /** Jamais absent : un règlement sans son moyen ne s'écrit pas (sa règle du 22 décembre 2026). */
    moyen: MoyenPropose;
    /** Le numéro du chèque (planche `appli/il-ne-paiera-pas.html`) ; ignoré pour un autre moyen. */
    numero?: string | null;
    note?: string;
  }
): Promise<ResultatPaiement> {
  const refusDuMoyen = refusDuMoyenTouche(demande.moyen);
  if (refusDuMoyen) return { ok: false, raison: refusDuMoyen };
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => noterPaiementDans(tx, ctx, factureId, demande));
}

/**
 * Le cœur de `noterPaiement`, dans une transaction DÉJÀ ouverte.
 *
 * **Il existe pour le « oui » d'un virement** (`repositories/banque.ts`) : le
 * règlement et la réponse doivent s'écrire ensemble ou pas du tout. Deux
 * transactions laisseraient, au premier refus, un virement « confirmé » sans
 * paiement — ou un paiement noté que la carte propose encore. Il rend
 * l'identifiant du règlement, qui sert à l'annuler.
 */
export async function noterPaiementDans(
  tx: DbOrTx,
  ctx: Ctx,
  factureId: string,
  // L'avance immédiate n'a pas de tuile : l'Urssaf la verse, Cause la note.
  demande: Omit<Parameters<typeof noterPaiement>[2], "moyen"> & { moyen: MoyenDePaiement }
): Promise<ResultatPaiement & { paiementId?: string }> {
  const [facture] = await tx
    .select({
      id: factures.id,
      dateEmission: factures.dateEmission,
      totalHt: factures.totalHt,
      totalTva: factures.totalTva,
      totalTtc: factures.totalTtc,
      statut: factures.statut,
    })
    .from(factures)
    .where(eq(factures.id, factureId));

  // Une facture qu'on ne voit pas — celle d'une autre entreprise, ou un
  // identifiant inventé — ne rend rien : la RLS a déjà fait son travail.
  if (!facture) return { ok: false as const, raison: "Cette facture est introuvable." };
  if (facture.statut !== "emise") {
    return { ok: false as const, raison: "Cette facture n'est pas encore émise." };
  }

  const dejaRegles = (
    await tx.select().from(paiementsFacture).where(eq(paiementsFacture.factureId, factureId))
  ).map((p) => ({ date: p.datePaiement, montant: p.montant }));

  // **Lu une fois, par la règle d'un montant reçu** (`montantRecuAEcrire`) :
  // ce que le refus juge est ce qui s'écrit, au centime. La lecture muette
  // d'avant changeait « -50 » en "", et le refus disait la phrase d'une case
  // vide (sa réponse du 18 décembre 2026).
  const lu = montantRecuAEcrire(String(demande.montant ?? ""));
  if (!lu.ok) return { ok: false as const, raison: lu.raison };
  const montant = lu.montant;
  const pourTva = await pourLaTva(tx, facture);
  const refus = refusDuPaiement(pourTva, dejaRegles, { date: demande.date, montant });
  if (refus) return { ok: false as const, raison: refus };

  // **Le versement qui ne laisse plus rien à payer EST le solde** — sa demande
  // du 9 octobre 2026. Le décider ICI, d'après le reste dû, couvre les deux
  // portes de Terminés (« J'ai reçu le paiement » passe par cette fonction),
  // et le reste tapé à la main dans « J'ai reçu une partie ».
  const tous = [...dejaRegles, { date: demande.date, montant }];
  const etat = etatPaiement(pourTva, tous);

  const [note] = await tx.insert(paiementsFacture).values({
    entrepriseId: ctx.entrepriseId,
    factureId,
    datePaiement: demande.date,
    montant,
    moyen: demande.moyen,
    // Comme sur la facture en cours (`poserReglementRecu`) : seul un chèque a
    // un numéro, et un numéro vide n'en est pas un.
    numero: demande.moyen === "cheque" ? demande.numero?.trim() || null : null,
    note: demande.note?.trim() || null,
    origine: "saisi",
    solde: etat === "soldee",
  }).returning({ id: paiementsFacture.id });

  return {
    ok: true as const,
    reste: resteDu(pourTva, tous),
    etat,
    paiementId: note.id,
  };
}

/**
 * Le geste d'un doigt : « payée », pour le solde, aujourd'hui.
 *
 * **C'est la porte qu'il a décrite** : *« je retourne sur l'endroit en attente,
 * je clique sur valider, et boum. »* Elle ne remplace pas la saisie détaillée —
 * un acompte demande une date et un montant — mais elle couvre le cas courant
 * en un appui, et c'est celui-là qui se fait cinquante fois par an.
 */
export async function soldera(
  ctx: Ctx,
  factureId: string,
  aujourdHui: string,
  moyen: MoyenPropose
): Promise<ResultatPaiement> {
  const facture = (await facturesAvecPaiements(ctx)).find((f) => f.id === factureId);
  if (!facture) return { ok: false, raison: "Cette facture est introuvable." };
  if (facture.etat === "soldee") return { ok: false, raison: "Cette facture est déjà réglée." };

  // **La date d'émission plutôt qu'aujourd'hui si la facture est postérieure.**
  // Une facture datée de demain — cela arrive quand il la prépare d'avance — ne
  // peut pas avoir été encaissée hier : le règlement serait refusé, et le refus
  // parlerait d'une date qu'il n'a jamais saisie.
  const date = aujourdHui < facture.dateEmission ? facture.dateEmission : aujourdHui;
  return noterPaiement(ctx, factureId, { date, montant: facture.reste, moyen });
}

/**
 * Défait un règlement, en gardant sa trace.
 *
 * **Sans lui, une erreur de doigt serait définitive** : une facture marquée
 * payée par mégarde déclarerait une TVA non encaissée, et rien ne permettrait
 * de revenir dessus.
 *
 * **Il le supprimait pour de bon jusqu'au 26 septembre 2026** : un acompte de
 * juillet retiré en septembre faisait baisser un mois déjà déclaré, et plus
 * rien ne disait pourquoi. Sa planche (`appli/retirer-un-acompte.html`, « la
 * B ») : la ligne reste, barrée et datée. Le règlement DÉMÉNAGE dans
 * `reglements_retires` (migration 0103) : aucun total ne le compte plus, sans
 * qu'aucun calcul ait à le filtrer.
 */
export async function retirerPaiement(ctx: Ctx, paiementId: string): Promise<string | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => retirerPaiementDans(tx, ctx, paiementId));
}

/** Le numéro de la facture d'acompte de ce paiement, s'il en a une (migration 0256). */
async function factureDAcompteDe(tx: DbOrTx, paiementId: string): Promise<string | null> {
  const [f] = await tx.select({ numero: facturesDAcompte.numero }).from(facturesDAcompte).where(eq(facturesDAcompte.paiementId, paiementId)).limit(1);
  return f?.numero ?? null;
}

/**
 * Le cœur de `retirerPaiement`, dans une transaction déjà ouverte : l'annulation
 * d'un « oui », le rond d'un acompte décoché.
 *
 * **Sur un brouillon, ou noté sur son chantier, le règlement part sans
 * trace** : rien n'est encore au relevé, et c'est la règle de
 * `retirerReglementRecu` ; le journal des paiements garde son retrait. Sur
 * une facture émise, le retrait garde sa trace (la ligne barrée de Ma TVA).
 *
 * **Le virement qui l'avait apporté redevient une question**, quelle que soit
 * la facture, et c'est la base qui le fait en le supprimant, pour toutes les
 * portes (`reglement_parti_rend_son_virement`, migrations 0238 et 0252) : sans
 * quoi il resterait « confirmé » sur un règlement qui n'existe plus, la
 * banque ne reproposerait jamais l'acompte (`acomptesAttendus`), et « Remettre »
 * ferait compter deux fois le même argent à la banque.
 */
export async function retirerPaiementDans(tx: DbOrTx, ctx: Ctx, paiementId: string): Promise<string | null> {
  const [p] = await tx.select().from(paiementsFacture).where(eq(paiementsFacture.id, paiementId)).for("update");
  // Celui d'une autre entreprise est invisible ici : la RLS a déjà répondu.
  if (!p) return null;
  // Toutes les portes du retrait passent ici : la facture d'acompte le refuse
  // une fois, pour toutes (migration 0256).
  const facturee = refusDeToucherUnAcompteFacture(await factureDAcompteDe(tx, p.id));
  if (facturee) return facturee;
  const [f] =
    p.factureId === null
      ? []
      : await tx
          .select({
            id: factures.id,
            statut: factures.statut,
            emiseLe: factures.emiseLe,
            numero: factures.numeroCommercial,
            client: factures.clientNom,
            dateEmission: factures.dateEmission,
            totalHt: factures.totalHt,
            totalTva: factures.totalTva,
            totalTtc: factures.totalTtc,
          })
          .from(factures)
          .where(eq(factures.id, p.factureId))
          .limit(1);
  // Le virement dont la ligne l'apportait : la base le rend à sa question
  // en supprimant le règlement (0252), la trace le garde pour « Remettre ».
  const [v] = await tx
    .select({ id: virementsRecus.id, cle: virementsRecus.cle, reponduAt: virementsRecus.reponduAt })
    .from(virementsRecus)
    .where(eq(virementsRecus.paiementId, p.id));
  await lePatronRectifieLeVirement(tx, ctx, v ?? null, async () => {
    // **Un acompte dont la TVA est figée est en comptabilité dès sa saisie**,
    // facture émise ou non (migration 0255) : rangé par un dossier arrêté, il
    // s'annule au suivant, même noté sur le chantier ou sur un brouillon.
    if (f?.statut === "emise" || p.tvaDeLAcompte !== null) {
      await annulerApresLArretDans(tx, ctx, p, f?.statut === "emise" ? f : null, v ?? null);
    }
    if (p.factureId !== null && f && f.statut !== "brouillon") {
      // Le chantier où il avait été noté ne voyage pas : la trace d'un retrait
      // est celle d'un règlement de facture, et « Remettre » le rend à elle.
      const { chantierId: _noteAuChantier, ...reglement } = p;
      await tx.insert(reglementsRetires).values({ ...reglement, factureId: p.factureId, retirePar: ctx.utilisateurId, virementId: v?.id ?? null });
    }
    await tx.delete(paiementsFacture).where(eq(paiementsFacture.id, paiementId));
  });
  return null;
}

/**
 * **Écrit par un dossier arrêté, le règlement s'annule au dossier suivant**
 * (sa décision du 15 décembre 2026, migration 0252) : l'arrêté le garde, son
 * comptable l'a. Écrit par lui-même, ou par sa ligne de banque rangée, quand
 * la remise d'un acompte coché après coup range la ligne avant lui
 * (`annulationDuReglement`). L'annulation se note AVANT le retrait, tant qu'il
 * compte encore dans la TVA de sa facture, au compte où son argent se trouve
 * maintenant.
 */
async function annulerApresLArretDans(
  tx: DbOrTx,
  ctx: Ctx,
  p: typeof paiementsFacture.$inferSelect,
  f: (FactureLue & { emiseLe: Date | null; numero: string; client: string | null }) | null,
  v: { id: string; cle: string; reponduAt: Date | null } | null
): Promise<void> {
  const arrets = await lireLesArrets(tx);
  const saisiLe = reglementSaisiLe(p.createdAt, f?.emiseLe ?? null, p.tvaDeLAcompte !== null);
  const ligne = v ? await ligneDuVirement(tx, v.cle) : null;
  const laLigne = ligneDuReglement(
    v && ligne ? { arret: arretQuiRange(arrets, ligne.jour, ligne.createdAt), virementId: v.id, relieeLe: v.reponduAt } : null,
    await lireLesCorrections(tx)
  );
  const a = annulationDuReglement(arretQuiRange(arrets, p.datePaiement, saisiLe), p.moyen, laLigne);
  if (!a) return;
  const commun = { reglementId: p.id, moyen: p.moyen, numero: p.numero, compte: a.compte, reprise: a.reprise, montant: p.montant, jourDOrigine: p.datePaiement, saisieDOrigine: saisiLe, virementId: v?.id ?? null };
  // **L'acompte que la facture n'a pas repris dans un dossier arrêté sort du
  // 4191** : sa base et sa TVA, telles qu'il les avait figées. Repris (sa
  // facture est dans un dossier arrêté), il est au 411 comme un règlement, et
  // s'annule comme lui.
  const reprisParLaFacture = f !== null && arretQuiRange(arrets, f.dateEmission, f.emiseLe) !== null;
  if (p.tvaDeLAcompte !== null && !reprisParLaFacture) {
    const fige = acompteFige(p.tvaDeLAcompte.parts);
    await noterUneAnnulation(tx, ctx, {
      ...commun,
      // Un brouillon peut encore disparaître : seule une facture émise se nomme.
      factureId: f === null ? null : f.id,
      factureNumero: pieceDeLAcompte(p.tvaDeLAcompte),
      client: clientDuDossier(p.tvaDeLAcompte.client),
      // Une remise reprise n'avait rendu aucune TVA due : seul l'acompte le fait.
      tva: a.reprise === null && fige ? (fige.tva / 100).toFixed(2) : "0.00",
      acompteHt: a.reprise === null && fige ? (fige.ht / 100).toFixed(2) : null,
    });
    return;
  }
  if (f === null) throw new Error(`L'acompte ${p.id} n'a ni TVA figée ni facture émise : rien ne l'a rangé.`);
  await noterUneAnnulation(tx, ctx, {
    ...commun,
    factureId: f.id,
    factureNumero: f.numero,
    client: clientDuDossier(f.client),
    // Une remise reprise n'avait rendu aucune TVA due : seul le règlement le fait.
    tva: a.reprise === null ? await tvaDueDuReglement(tx, f, p.id) : "0.00",
    acompteHt: null,
  });
}

/**
 * La TVA que ce règlement rend due aux encaissements, telle que l'écran TVA et
 * le FEC la comptent (`partsDesReglements`) : parmi les règlements de sa
 * facture, avoirs déduits.
 */
async function tvaDueDuReglement(tx: DbOrTx, f: FactureLue, paiementId: string): Promise<string> {
  const [regles, tauxPar] = await Promise.all([tx.select().from(paiementsFacture).where(eq(paiementsFacture.factureId, f.id)), tauxDesFactures(tx, [f.id])]);
  const taux = tauxPar.get(f.id);
  if (!taux) throw new Error(`La facture ${f.id} manque à la lecture de ses taux.`);
  const parts = partsDesReglements(
    await pourLaTva(tx, f),
    regles.map((r) => ({ id: r.id, date: r.datePaiement, montant: r.montant, figees: r.tvaDeLAcompte === null ? null : r.tvaDeLAcompte.parts })),
    taux
  );
  // Une facture qu'un avoir a ramenée à zéro ne rend aucune TVA due.
  if (parts.length === 0) return "0.00";
  const part = parts.find((r) => r.reglement.id === paiementId);
  if (!part) throw new Error(`Le règlement ${paiementId} manque à sa facture : son annulation se note avant son retrait.`);
  return part.tva;
}

/** Une facture lue pour sa TVA : ses totaux, avant les avoirs. */
type FactureLue = Omit<FacturePourTva, "avoirs"> & { id: string };

/** La facture telle que sa TVA se compte : ses totaux, et les avoirs qui les réduisent. */
async function pourLaTva<F extends FactureLue>(tx: DbOrTx, f: F): Promise<F & FacturePourTva> {
  return { ...f, avoirs: (await avoirsDesFactures(tx, [f.id])).get(f.id) ?? [] };
}

/**
 * Remet un règlement retiré, tel qu'il était, au même mois.
 *
 * **La borne du montant de la saisie** (`refusDuMontant`) : entre le retrait et
 * le retour, la facture a pu être soldée autrement, et remettre l'acompte la
 * ferait payer deux fois. Refusé, le règlement reste dans sa trace.
 *
 * **Sa ligne de banque le repaie**, si son virement attend encore son
 * règlement (`virementQuiApportait`). Donné depuis à une autre facture, ou
 * écarté, le règlement reste retiré : le remettre ferait entrer deux fois le
 * même argent. Remis à la main, il est relié (`rattache`) : défaire la
 * réponse de la ligne le laissera noté.
 *
 * **Rangé par un dossier arrêté qui ne le porte plus, il entre au dossier en
 * cours** (`rentreAuDossierEnCours`) : le suivant l'a annulé, ou l'arrêté l'a
 * manqué parce qu'il était retiré ce jour-là. Ce qui manque au comptable se
 * saisit maintenant. Sinon il garde l'heure de sa première saisie.
 */
export async function remettrePaiement(ctx: Ctx, reglementId: string): Promise<ResultatPaiement> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [r] = await tx.select().from(reglementsRetires).where(eq(reglementsRetires.id, reglementId)).for("update");
    if (!r) return { ok: false as const, raison: "Ce règlement est introuvable." };
    const v = await virementQuiApportait(tx, r);
    if (v && v.etat !== "nouveau" && !(v.etat === "confirme" && v.paiementId === null)) {
      return { ok: false as const, raison: "La ligne de banque qui l'apportait a reçu une autre réponse depuis. Le règlement reste retiré." };
    }

    const [facture] = await tx
      .select({
        id: factures.id,
        dateEmission: factures.dateEmission,
        emiseLe: factures.emiseLe,
        totalHt: factures.totalHt,
        totalTva: factures.totalTva,
        totalTtc: factures.totalTtc,
      })
      .from(factures)
      .where(eq(factures.id, r.factureId));
    if (!facture) return { ok: false as const, raison: "Cette facture est introuvable." };

    const dejaRegles = (
      await tx.select().from(paiementsFacture).where(eq(paiementsFacture.factureId, r.factureId))
    ).map((p) => ({ date: p.datePaiement, montant: p.montant }));
    const pourTva = await pourLaTva(tx, facture);
    const refus = refusDuMontant(pourTva, dejaRegles, r.montant);
    if (refus) return { ok: false as const, raison: refus };

    const saisiLe = reglementSaisiLe(r.createdAt, facture.emiseLe, r.tvaDeLAcompte !== null);
    const rentre = rentreAuDossierEnCours(
      arretQuiRange(await lireLesArrets(tx), r.datePaiement, saisiLe),
      { reglementId: r.id, retireLe: r.retireLe, saisiLe },
      await lireLesCorrections(tx)
    );
    await tx.insert(paiementsFacture).values({
      id: r.id,
      entrepriseId: r.entrepriseId,
      factureId: r.factureId,
      datePaiement: r.datePaiement,
      montant: r.montant,
      moyen: r.moyen,
      note: r.note,
      numero: r.numero,
      libelle: r.libelle,
      solde: r.solde,
      origine: r.origine,
      acompteRang: r.acompteRang,
      tvaDeLAcompte: r.tvaDeLAcompte,
      // Sans heure donnée, la base pose la sienne : celle de la remise.
      ...(rentre ? {} : { createdAt: r.createdAt }),
    });
    await tx.delete(reglementsRetires).where(eq(reglementsRetires.id, reglementId));
    if (v) {
      await relierLeVirement(tx, ctx, v, { factureId: r.factureId, paiementId: r.id, rattache: true });
    }

    const tous = [...dejaRegles, { date: r.datePaiement, montant: r.montant }];
    return { ok: true as const, reste: resteDu(pourTva, tous), etat: etatPaiement(pourTva, tous) };
  });
}

/**
 * Le virement dont la ligne apportait ce règlement retiré. Sa trace le nomme
 * depuis la migration 0252 ; avant elle, le retrait d'un règlement de facture
 * émise laissait son virement « confirmé » sur elle, sans règlement (0238) :
 * c'est alors un de ceux du même montant. Plusieurs se valent pour la facture,
 * et rien ne dit lequel apportait ce retrait : le plus ancien, pour que chaque
 * remise en relie un et qu'aucun ne paie une seconde fois. Un virement disparu
 * (l'entreprise effacée) laisse la remise se faire sans lui.
 */
async function virementQuiApportait(tx: DbOrTx, r: typeof reglementsRetires.$inferSelect): Promise<typeof virementsRecus.$inferSelect | null> {
  if (r.virementId !== null) {
    const [v] = await tx.select().from(virementsRecus).where(eq(virementsRecus.id, r.virementId)).for("update");
    return v ?? null;
  }
  const [reste] = await tx
    .select()
    .from(virementsRecus)
    .where(and(eq(virementsRecus.factureId, r.factureId), eq(virementsRecus.etat, "confirme"), isNull(virementsRecus.paiementId), eq(virementsRecus.montant, r.montant)))
    .orderBy(asc(virementsRecus.jour), asc(virementsRecus.cle))
    .limit(1)
    .for("update");
  return reste ?? null;
}

/**
 * Les règlements retirés dont la date tombe dans la période : ils ne comptent
 * plus au relevé, mais le relevé les MONTRE, barrés. Sans eux, un mois déjà
 * déclaré qui baisse ne dirait pas pourquoi (sa planche du 26 septembre 2026).
 */
export async function reglementsRetiresDeLaPeriode(
  ctx: Ctx,
  debut: string,
  fin: string
): Promise<(ReglementRetire & { factureId: string; numeroCommercial: string; clientNom: string | null; categorie: CeQueLOnFacture | null })[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lus = await tx
      .select({
        id: reglementsRetires.id,
        factureId: reglementsRetires.factureId,
        numeroCommercial: factures.numeroCommercial,
        clientNom: factures.clientNom,
        date: reglementsRetires.datePaiement,
        montant: reglementsRetires.montant,
        retireLe: reglementsRetires.retireLe,
        ceQueVousFacturez: factures.entrepriseCeQueVousFacturez,
        categorieOperations: factures.categorieOperations,
      })
      .from(reglementsRetires)
      .innerJoin(factures, eq(factures.id, reglementsRetires.factureId))
      .where(and(gte(reglementsRetires.datePaiement, debut), lte(reglementsRetires.datePaiement, fin)))
      .orderBy(desc(reglementsRetires.datePaiement));
    // Sa catégorie : le règlement retiré d'une vente n'a jamais fait le relevé (`dontLaTvaAttend`).
    return lus.map(({ ceQueVousFacturez, categorieOperations, ...r }) => ({ ...r, categorie: categorieDeLaFacture(ceQueVousFacturez, categorieOperations) }));
  });
}

/** Combien de factures attendent, et depuis combien de temps la plus ancienne. */
export async function compterEnAttente(ctx: Ctx): Promise<{ nombre: number; plusAncienne: string | null }> {
  const enAttente = await facturesEnAttente(ctx);
  return {
    nombre: enAttente.length,
    plusAncienne: enAttente.reduce<string | null>(
      (min, f) => (min === null || f.dateEmission < min ? f.dateEmission : min),
      null
    ),
  };
}

/** Réservé aux suites : compter sans passer par l'écran. */
export async function compterPaiements(ctx: Ctx, factureId: string): Promise<number> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [r] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(paiementsFacture)
      .where(and(eq(paiementsFacture.factureId, factureId)));
    return r?.n ?? 0;
  });
}

// ─── LES ACOMPTES REÇUS, SUR LA FACTURE EN BROUILLON — sa planche du
// 14 septembre 2026 ─────────────────────────────────────────────────────────
//
// *« Chaque montant perçu avant la fin du chantier est un acompte. »* Ils se
// saisissent sur la facture avant qu'elle parte, et le papier les déduit :
// « Acompte 30 % − 522,23 € », puis « Net à payer ». Ce sont les mêmes lignes
// que « Noter un règlement » sur une facture émise — la même table, donc le
// même relevé de TVA à la date où l'argent est tombé —, avec deux choses de
// plus : le numéro du chèque, et la marque du solde posé par l'interrupteur
// « Facture acquittée ».
//
// **Un acompte reçu AVANT la date de la facture est normal ici.** C'est
// l'acompte à la signature. La règle « un règlement ne précède pas sa
// facture » (`refusDuPaiement`) vaut pour une facture ÉMISE, dont la date
// fait foi ; un brouillon n'en a pas encore. La règle des brouillons vit dans
// `refusDuReglementRecu` (`src/lib/acomptes-facture.ts`).

/**
 * `factureDAcompteId` : de quoi ouvrir sa facture d'acompte depuis la facture
 * des travaux (0256) ; `factureDAcompteAFaire` : « La faire » s'offre sous lui
 * (`offreLaFactureDAcompte`), comme au planning.
 */
export type ReglementEnregistre = ReglementRecu & { id: string; factureDAcompteId: string | null; factureDAcompteAFaire: boolean };

/**
 * ─── LE TOTAL D'UN BROUILLON SE CALCULE, IL NE SE LIT PAS ──────────────────
 *
 * **Sa panne du 22 septembre 2026 :** *« je peux pas mettre de règlement reçu
 * non plus »*, capture à l'appui — « Il ne reste que 0,00 € à recevoir sur
 * cette facture » écrit sous un Total TTC de 552,52 €.
 *
 * Une facture née SANS devis pose ses trois colonnes de totaux à « 0.00 », et
 * c'est délibéré : elles ne font pas foi, tout se recalcule depuis les lignes
 * à chaque affichage comme à l'émission (`creerFactureSansDevis`). L'écran
 * montrait donc le vrai total pendant que ce garde-ci lisait la COLONNE :
 * zéro euro à recevoir, le moindre acompte refusé, et « Facture acquittée »
 * qui ne posait aucun solde — le doigt sur l'interrupteur ne faisait rien.
 *
 * **C'est `totauxAvecReduction` qui décide**, celle de l'écran et du PDF : une
 * seconde addition ici aurait divergé au premier ajustement (`CLAUDE.md` §3).
 * Une facture ÉMISE, elle, garde la colonne — figée au moment de l'émission,
 * c'est le chiffre que le client a reçu, et ses lignes ne bougent plus.
 */
export async function factureEnBrouillon(tx: DbOrTx, factureId: string) {
  const [f] = await tx
    .select({
      id: factures.id,
      statut: factures.statut,
      chantierId: factures.chantierId,
      tauxTva: factures.tauxTva,
      reductionPourcent: factures.reductionPourcent,
      clientNom: factures.clientNom,
    })
    .from(factures)
    .where(eq(factures.id, factureId))
    .limit(1);
  if (!f) return { ok: false as const, raison: "Cette facture est introuvable." };
  if (f.statut !== "brouillon") {
    return { ok: false as const, raison: "La facture est déjà arrêtée : ses règlements se notent depuis Terminés." };
  }
  const lignes = await tx
    .select({ montant: lignesFacture.montant, tauxTva: lignesFacture.tauxTva, supplement: lignesFacture.supplement })
    .from(lignesFacture)
    .where(eq(lignesFacture.factureId, factureId));
  const totaux = totauxAvecReduction(lignes, f.tauxTva, f.reductionPourcent);
  return {
    ok: true as const,
    facture: {
      id: f.id,
      statut: f.statut,
      chantierId: f.chantierId,
      totalTtc: totaux.totalTtc,
      clientNom: f.clientNom,
      // Ce qu'elle porte à chaque taux, comme son papier : la facture d'acompte
      // faite sans devis s'y calcule (`acompteDeSaFactureDAcompte`).
      parTaux: categoriesDeLaFacture(lignes, f.tauxTva, f.reductionPourcent),
    },
  };
}

/** Les règlements d'une facture, dans l'ordre où ils sont tombés : la seule lecture, pour l'écran, le papier et l'exemplaire acquitté. */
export async function lireReglements(tx: DbOrTx, factureId: string): Promise<ReglementEnregistre[]> {
  // Sa facture d'acompte, quand elle a été faite (migration 0256) : la
  // facture des travaux la nomme (`nomSurLaFacture`).
  const rows = await tx
    .select({ p: paiementsFacture, factureDAcompte: facturesDAcompte.numero, factureDAcompteId: facturesDAcompte.id })
    .from(paiementsFacture)
    .leftJoin(facturesDAcompte, eq(facturesDAcompte.paiementId, paiementsFacture.id))
    .where(eq(paiementsFacture.factureId, factureId))
    .orderBy(asc(paiementsFacture.datePaiement), asc(paiementsFacture.createdAt));
  const [laFacture] = await tx
    .select({ statut: factures.statut, numero: factures.numeroCommercial, nom: clients.nom, civilite: clients.civilite })
    .from(factures)
    .innerJoin(chantiers, eq(chantiers.id, factures.chantierId))
    .leftJoin(clients, eq(clients.id, chantiers.clientId))
    .where(eq(factures.id, factureId))
    .limit(1);
  const travauxPartis = laFacture?.statut === "emise" ? laFacture.numero : null;
  return rows.map(({ p, factureDAcompte, factureDAcompteId }) => ({
    id: p.id,
    date: p.datePaiement,
    montant: p.montant,
    moyen: p.moyen,
    numero: p.numero,
    solde: p.solde,
    libelle: p.libelle,
    acompteRang: p.acompteRang,
    factureDAcompte,
    factureDAcompteId,
    factureDAcompteAFaire:
      laFacture
        ? offreLaFactureDAcompte({
            client: clientDeLaFactureDAcompte(p.tvaDeLAcompte, { nom: laFacture.nom, civilite: laFacture.civilite }),
            tvaFigee: p.tvaDeLAcompte !== null,
            deja: factureDAcompte,
            travauxPartis,
          })
        : false,
  }));
}

/** Les règlements reçus d'une facture, dans l'ordre où ils sont tombés. */
export async function reglementsRecus(ctx: Ctx, factureId: string): Promise<ReglementEnregistre[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireReglements(tx, factureId));
}

export type SaisieReglement = {
  date: string;
  montant: string;
  moyen: MoyenDePaiement | null;
  numero: string | null;
  /**
   * Ce qu'il écrit à la place du nom proposé (migration 0098). Vide ou absent :
   * la colonne repasse à `null`, donc au nom déduit — effacer le mot rend la
   * proposition, jamais une case vide sur la facture.
   */
  libelle?: string | null;
};

/** Vide vaut `null` : une case effacée rend le nom déduit, pas un blanc. */
function libellePropre(libelle: string | null | undefined): string | null {
  return libelle?.trim() || null;
}

/** Pose un acompte reçu sur une facture en brouillon. Le refus revient en valeur, avec ses mots. */
export async function poserReglementRecu(
  ctx: Ctx,
  factureId: string,
  saisie: SaisieReglement
): Promise<{ ok: true; reglements: ReglementEnregistre[] } | { ok: false; raison: string }> {
  const refusDuMoyen = refusDuMoyenTouche(saisie.moyen);
  if (refusDuMoyen) return { ok: false, raison: refusDuMoyen };
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    const pose = await poserSurLeBrouillon(tx, ctx, garde.facture, saisie, { acompteRang: null, origine: "saisi" });
    if (!pose.ok) return pose;
    return { ok: true as const, reglements: await lireReglements(tx, factureId) };
  });
}

/** Ce qu'un règlement posé sur un brouillon est, au delà de ce qui se tape. */
type LienDuReglement = {
  /** L'acompte du devis qu'il est (`acompteRang`), `null` pour un autre règlement. */
  acompteRang: number | null;
  origine: "saisi" | "banque";
  note?: string | null;
};

/**
 * LA TVA D'UN ACOMPTE AU JOUR OÙ IL EST REÇU, avant l'émission de sa facture
 * (migration 0255) : calculée sur le devis qui fait foi de son chantier
 * (`partsDeLAcompte`), écrite sur sa ligne à chaque note et à chaque
 * correction de son montant. Toutes les portes d'avant l'émission passent par
 * elle : la note du chantier, le règlement posé sur un brouillon, le « oui »
 * de la banque, et leurs corrections. `null` : aucun devis n'est parti, aucun
 * taux n'est connu ; l'acompte entre au relevé à l'émission.
 */
async function tvaAuJourRecu(
  tx: DbOrTx,
  entrepriseId: string,
  chantierId: string,
  montant: string,
  /**
   * L'acompte qu'on corrige : il ne se retire pas de lui-même, et **garde la
   * méthode qu'il a figée** (`methodeDeLAcompte`) ; le réglage du jour ne sert
   * qu'à celui qui n'en a figé aucune. `null` : un acompte neuf.
   */
  corrige: { id: string; tva: TvaDeLAcompte | null } | null
): Promise<TvaDeLAcompte | null> {
  const piece = await lireTvaDuDevisQuiFaitFoi(tx, chantierId);
  if (!piece) return null;
  const fige = await partsAuJourRecu(tx, entrepriseId, chantierId, montant, piece, (tva) => tva.devis === piece.numero, corrige);
  return fige ? { devis: piece.numero, client: piece.client, ...fige } : null;
}

/**
 * Ses parts sur sa pièce, par le réglage du jour (ou la méthode qu'il a
 * figée, corrigé) : le devis qui fait foi, ou sans devis la facture en
 * brouillon (`acompteDeSaFactureDAcompte`). `deLaMemePiece` : les autres
 * acomptes figés sur cette pièce, qui en ont déjà pris leur part.
 */
async function partsAuJourRecu(
  tx: DbOrTx,
  entrepriseId: string,
  chantierId: string,
  montant: string,
  piece: { totalTtc: string; parTaux: readonly CategoriePiece[] },
  deLaMemePiece: (tva: TvaDeLAcompte) => boolean,
  corrige: { id: string; tva: TvaDeLAcompte | null } | null
) {
  const [methode, deja] = await Promise.all([
    corrige?.tva ? methodeDeLAcompte(corrige.tva) : methodeDesTauxDans(tx, entrepriseId),
    acomptesFigesDuChantier(tx, chantierId),
  ]);
  // Ce que les autres acomptes de la même pièce ont figé : payés d'abord au
  // taux le plus haut, ils en ont déjà pris leur part.
  const autres = deja.filter((a) => a.id !== corrige?.id && deLaMemePiece(a.tva)).map((a) => a.tva.parts);
  return partsDeLAcompte(montant, piece, methode, autres);
}

/** Les acomptes du chantier dont la TVA est figée : notés sur lui, ou posés sur sa facture en brouillon. */
async function acomptesFigesDuChantier(tx: DbOrTx, chantierId: string): Promise<{ id: string; tva: TvaDeLAcompte }[]> {
  const lus = await tx
    .select({ id: paiementsFacture.id, tva: paiementsFacture.tvaDeLAcompte })
    .from(paiementsFacture)
    .leftJoin(factures, eq(factures.id, paiementsFacture.factureId))
    .where(and(isNotNull(paiementsFacture.tvaDeLAcompte), or(eq(paiementsFacture.chantierId, chantierId), eq(factures.chantierId, chantierId))));
  return lus.flatMap((a) => (a.tva === null ? [] : [{ id: a.id, tva: a.tva }]));
}

/**
 * **Un acompte qu'un dossier arrêté a rangé ne se corrige plus en place** : sa
 * TVA est déclarée et le comptable a son écriture. Le retirer l'annule au
 * dossier suivant (`annulerApresLArretDans`), puis il se note de nouveau.
 */
async function refusDeCorrigerUnAcompteRange(tx: DbOrTx, p: typeof paiementsFacture.$inferSelect): Promise<string | null> {
  if (p.tvaDeLAcompte === null) return null;
  const arret = arretQuiRange(await lireLesArrets(tx), p.datePaiement, reglementSaisiLe(p.createdAt, null, true));
  return arret === null ? null : "Cet acompte est dans un dossier arrêté : retirez-le, puis notez-le de nouveau.";
}

/**
 * LA pose d'un règlement sur une facture en brouillon, dans une transaction
 * déjà ouverte et gardée (`factureEnBrouillon`) : « Règlement reçu », l'acompte
 * coché et le « oui » d'un virement passent tous par elle. La règle du montant
 * (`refusDuReglementRecu`) ne s'écrit donc qu'une fois.
 */
async function poserSurLeBrouillon(
  tx: DbOrTx,
  ctx: Ctx,
  facture: { id: string; chantierId: string; totalTtc: string },
  saisie: SaisieReglement,
  lien: LienDuReglement
): Promise<{ ok: true; id: string } | { ok: false; raison: string }> {
  const lu = await montantAPoserSurLeBrouillon(tx, facture, saisie);
  if (!lu.ok) return lu;
  const pose = await insererSurLeBrouillon(tx, ctx, facture, saisie, lu.montant, lien, await tvaAuJourRecu(tx, ctx.entrepriseId, facture.chantierId, lu.montant, null));
  return { ok: true as const, id: pose.id };
}

/** Le montant tapé, lu et borné par ce qui reste à recevoir (`refusDuReglementRecu`) : la règle ne s'écrit qu'ici. */
async function montantAPoserSurLeBrouillon(
  tx: DbOrTx,
  facture: { id: string; totalTtc: string },
  saisie: Pick<SaisieReglement, "date" | "montant">
): Promise<{ ok: true; montant: string } | { ok: false; raison: string }> {
  const lu = montantRecuAEcrire(String(saisie.montant ?? ""));
  if (!lu.ok) return { ok: false as const, raison: lu.raison };
  const refus = refusDuReglementRecu(facture.totalTtc, await lireReglements(tx, facture.id), { date: saisie.date, montant: lu.montant });
  return refus ? { ok: false as const, raison: refus } : { ok: true as const, montant: lu.montant };
}

/** La ligne du règlement, son montant déjà lu et borné, sa TVA déjà calculée. */
export async function insererSurLeBrouillon(
  tx: DbOrTx,
  ctx: Ctx,
  facture: { id: string },
  saisie: SaisieReglement,
  montant: string,
  lien: LienDuReglement,
  tvaDeLAcompte: TvaDeLAcompte | null
): Promise<typeof paiementsFacture.$inferSelect> {
  const [pose] = await tx
    .insert(paiementsFacture)
    .values({
      entrepriseId: ctx.entrepriseId,
      factureId: facture.id,
      datePaiement: saisie.date,
      montant,
      moyen: saisie.moyen,
      numero: saisie.moyen === "cheque" ? saisie.numero?.trim() || null : null,
      libelle: libellePropre(saisie.libelle),
      origine: lien.origine,
      acompteRang: lien.acompteRang,
      note: lien.note ?? null,
      tvaDeLAcompte,
    })
    .returning();
  return pose!;
}

/**
 * L'ACOMPTE DE « FACTURE D'ACOMPTE », SUR LA FACTURE — son « La A » du
 * 28 décembre 2026 (`appli/soignee/facture-d-acompte-pour-tous.html`) : ce
 * qu'il reçoit aujourd'hui, et sa TVA, avant que rien ne s'écrive.
 *
 * **La TVA se calcule sur le devis parti**, comme celle de tout acompte
 * (`tvaAuJourRecu`). **Sans devis, sur la facture en brouillon** : ses lignes
 * portent leurs taux, son papier les imprime, et la facture d'acompte les
 * reprend, par le même réglage des taux (`partsAuJourRecu`). Il manque alors encore le numéro de la facture
 * d'acompte, sous lequel l'acompte se déclare : l'appelant l'y pose une fois
 * pris (`noterLAcompteEtFaireSaFacture`).
 */
type TvaAFiger = Extract<TvaDeLAcompte, { devis: string }> | Omit<Extract<TvaDeLAcompte, { devis: null }>, "factureDAcompte">;

export async function acompteDeSaFactureDAcompte(
  tx: DbOrTx,
  entrepriseId: string,
  factureId: string,
  saisie: Pick<SaisieReglement, "date" | "montant">
): Promise<{ ok: true; facture: { id: string; chantierId: string; totalTtc: string }; montant: string; tva: TvaAFiger } | { ok: false; raison: string }> {
  const garde = await factureEnBrouillon(tx, factureId);
  if (!garde.ok) return garde;
  const lu = await montantAPoserSurLeBrouillon(tx, garde.facture, saisie);
  if (!lu.ok) return lu;
  const surLeDevis = await tvaAuJourRecu(tx, entrepriseId, garde.facture.chantierId, lu.montant, null);
  if (surLeDevis) return { ok: true as const, facture: garde.facture, montant: lu.montant, tva: surLeDevis };
  const fige = await partsAuJourRecu(tx, entrepriseId, garde.facture.chantierId, lu.montant, garde.facture, (tva) => tva.devis === null, null);
  if (!fige) return { ok: false as const, raison: "La facture ne vaut encore rien : ajoutez ses lignes." };
  return { ok: true as const, facture: garde.facture, montant: lu.montant, tva: { devis: null, client: garde.facture.clientNom, ...fige } };
}

/**
 * ─── COCHER L'ACOMPTE DU DEVIS — sa demande du 17 décembre 2026 ────────────
 *
 * *« il faudrait que l'acompte soit décoché par défaut ! mais facilement
 * recochable »*. Le rond d'un acompte décoché (`acomptesACocher`) le note
 * reçu : ce que le devis prévoyait à ce rang, sur SON total, au jour dit, avec
 * le moyen qu'il a TOUCHÉ (rien n'est supposé : le relevé de TVA le lit).
 * Le montant se calcule ici, jamais sur ce que l'écran envoie.
 *
 * La facture est verrouillée le temps d'écrire : deux appuis partis ensemble
 * n'en cochent qu'un (et la base refuserait le second,
 * `paiements_facture_acompte_unique`).
 */
export async function cocherAcompte(
  ctx: Ctx,
  factureId: string,
  rang: number,
  moyen: MoyenDePaiement,
  aujourdHui: string
): Promise<{ ok: true; reglements: ReglementEnregistre[] } | { ok: false; raison: string }> {
  const refusDuMoyen = refusDuMoyenTouche(moyen);
  if (refusDuMoyen) return { ok: false, raison: refusDuMoyen };
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const coche = await cocherAcompteDans(tx, ctx, factureId, rang, { date: aujourdHui, moyen, origine: "saisi" });
    if (!coche.ok) return coche;
    return { ok: true as const, reglements: await lireReglements(tx, factureId) };
  });
}

/**
 * Le cœur de `cocherAcompte`, dans une transaction déjà ouverte : le « oui »
 * d'un virement reconnu comme l'acompte du devis le coche par la même porte
 * (`repositories/banque.ts`). `montant` : ce que la banque a apporté, jamais
 * plus que l'acompte ; absent, ce que le devis prévoyait.
 */
export async function cocherAcompteDans(
  tx: DbOrTx,
  ctx: Ctx,
  factureId: string,
  rang: number,
  recu: { date: string; moyen: MoyenDePaiement; origine: "saisi" | "banque"; montant?: string; note?: string }
): Promise<{ ok: true; id: string } | { ok: false; raison: string }> {
  const [f] = await tx.select({ devisId: factures.devisId }).from(factures).where(eq(factures.id, factureId)).limit(1).for("update");
  if (!f) return { ok: false as const, raison: "Cette facture est introuvable." };
  const garde = await factureEnBrouillon(tx, factureId);
  if (!garde.ok) return garde;
  const ligne = (await acomptesDuDevis(tx, f.devisId)).find((l) => l.rang === rang);
  if (!ligne) return { ok: false as const, raison: "Le devis de cette facture ne prévoit pas cet acompte." };
  if ((await lireReglements(tx, factureId)).some((g) => g.acompteRang === rang)) {
    return { ok: false as const, raison: "Cet acompte est déjà coché." };
  }
  // Un virement plus grand que l'acompte n'en note que l'acompte : le surplus
  // reste à régler avec le client, comme sur une facture (`montantANoter`).
  const centimes = recu.montant === undefined ? null : montantANoter({ montant: recu.montant }, { reste: ligne.montant });
  if (recu.montant !== undefined && centimes === null) return { ok: false as const, raison: "Ce montant est illisible." };
  return poserSurLeBrouillon(
    tx,
    ctx,
    garde.facture,
    { date: recu.date, montant: centimes === null ? ligne.montant : (centimes / 100).toFixed(2), moyen: recu.moyen, numero: null },
    { acompteRang: rang, origine: recu.origine, note: recu.note }
  );
}

/**
 * Ce qu'il corrige sur un acompte reçu : seulement les champs qu'il a changés.
 * Le reste se lit sur la ligne en base, pas sur ce que l'écran avait reçu : vu
 * le 22 novembre 2026, chaque champ renvoyait la ligne entière telle que l'écran
 * l'avait reçue, et le moyen, la date et le montant changés d'affilée n'en
 * gardaient qu'un, sans un mot (« Virement » revenait à « Chèque »).
 */
export type CorrectionReglement = Partial<SaisieReglement>;

/** Corrige un acompte reçu : sa date, son moyen, son numéro, son montant, son nom. */
export async function majReglementRecu(
  ctx: Ctx,
  reglementId: string,
  correction: CorrectionReglement
): Promise<{ ok: true; reglements: ReglementEnregistre[] } | { ok: false; raison: string }> {
  // Il corrige une case à la fois : le moyen ne se contrôle que s'il est dans la correction.
  const refusDuMoyen = "moyen" in correction ? refusDuMoyenTouche(correction.moyen) : null;
  if (refusDuMoyen) return { ok: false, raison: refusDuMoyen };
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // Verrouillée le temps d'écrire : deux corrections parties ensemble passent
    // l'une après l'autre, et la seconde lit ce que la première a écrit.
    const [p] = await tx.select().from(paiementsFacture).where(eq(paiementsFacture.id, reglementId)).limit(1).for("update");
    if (!p) return { ok: false as const, raison: "Ce règlement est introuvable." };
    if (p.factureId === null) return { ok: false as const, raison: AU_CHANTIER };
    const garde = await factureEnBrouillon(tx, p.factureId);
    if (!garde.ok) return garde;
    const range = await refusDeCorrigerUnAcompteRange(tx, p);
    if (range) return { ok: false as const, raison: range };
    // Facturé, l'acompte garde son montant, son jour et son moyen ; son nom et
    // le numéro de son chèque se changent, et sa TVA reste celle que sa
    // facture d'acompte porte.
    const factureDAcompte = await factureDAcompteDe(tx, p.id);
    const facturee = rienDeSaPieceNeChange(correction) ? null : refusDeToucherUnAcompteFacture(factureDAcompte);
    if (facturee) return { ok: false as const, raison: facturee };
    const saisie = saisieCorrigee(p, correction);
    const autres = (await lireReglements(tx, p.factureId)).filter((g) => g.id !== reglementId);
    const lu = montantRecuAEcrire(String(saisie.montant ?? ""));
    if (!lu.ok) return { ok: false as const, raison: lu.raison };
    const montant = lu.montant;
    const refus = refusDuReglementRecu(garde.facture.totalTtc, autres, { date: saisie.date, montant }) ?? (await refusDuMontantApporte(tx, p, montant));
    if (refus) return { ok: false as const, raison: refus };
    await tx
      .update(paiementsFacture)
      .set({
        datePaiement: saisie.date,
        montant,
        moyen: saisie.moyen,
        numero: saisie.moyen === "cheque" ? saisie.numero?.trim() || null : null,
        libelle: libellePropre(saisie.libelle),
        // Le solde de « Facture acquittée » se paie à l'émission : sa part se
        // calcule sur la facture, comme celle d'un règlement de facture émise.
        tvaDeLAcompte: p.solde ? null : factureDAcompte ? p.tvaDeLAcompte : await tvaAuJourRecu(tx, ctx.entrepriseId, garde.facture.chantierId, montant, { id: reglementId, tva: p.tvaDeLAcompte }),
      })
      .where(eq(paiementsFacture.id, reglementId));
    return { ok: true as const, reglements: await lireReglements(tx, p.factureId) };
  });
}

/**
 * Une ligne de la banque apporte ce règlement : son montant est celui de la
 * ligne, que le « oui » exige pour les relier (`confirmerAcompte`). Le changer
 * ferait justifier au relevé une somme par une autre ; le jour et le moyen,
 * eux, se corrigent. La facture et le chantier la partagent.
 */
async function refusDuMontantApporte(tx: DbOrTx, p: { id: string; montant: string }, montant: string): Promise<string | null> {
  if (enCentimes(montant) === enCentimes(p.montant)) return null;
  const [apporte] = await tx.select({ id: virementsRecus.id }).from(virementsRecus).where(eq(virementsRecus.paiementId, p.id)).limit(1);
  return apporte ? "La banque a apporté cet acompte : son montant est celui de sa ligne." : null;
}

/**
 * La correction relue sur la ligne en base : seuls les champs qu'il a changés
 * remplacent les siens. La facture et le chantier la partagent.
 */
function saisieCorrigee(p: typeof paiementsFacture.$inferSelect, correction: CorrectionReglement): SaisieReglement {
  return {
    date: correction.date === undefined ? p.datePaiement : correction.date,
    montant: correction.montant === undefined ? p.montant : correction.montant,
    moyen: correction.moyen === undefined ? p.moyen : correction.moyen,
    numero: correction.numero === undefined ? p.numero : correction.numero,
    libelle: correction.libelle === undefined ? p.libelle : correction.libelle,
  };
}

/** Le refus d'un geste de la facture sur un acompte qui n'y est pas encore. */
const AU_CHANTIER = "Cet acompte est noté sur son chantier : il se corrige depuis le planning.";

/** Retire un acompte reçu d'une facture en brouillon. */
export async function retirerReglementRecu(
  ctx: Ctx,
  reglementId: string
): Promise<{ ok: true; reglements: ReglementEnregistre[] } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [p] = await tx.select().from(paiementsFacture).where(eq(paiementsFacture.id, reglementId)).limit(1);
    if (!p) return { ok: false as const, raison: "Ce règlement est introuvable." };
    if (p.factureId === null) return { ok: false as const, raison: AU_CHANTIER };
    const garde = await factureEnBrouillon(tx, p.factureId);
    if (!garde.ok) return garde;
    const refus = await retirerPaiementDans(tx, ctx, reglementId);
    if (refus) return { ok: false as const, raison: refus };
    return { ok: true as const, reglements: await lireReglements(tx, p.factureId) };
  });
}

/**
 * ─── LES ACOMPTES NOTÉS AU FIL DU CHANTIER — sa demande du 19 décembre 2026 ──
 *
 * *« Si c'est un chantier qui dure sur 6 mois, il faut pouvoir noter tous les
 * acomptes. Il y en aura peut-être 5 ou 6. Il faut les noter au fur et à
 * mesure. »* Au planning, la feuille du chantier porte « Les acomptes » ; un
 * acompte s'y note avant que la facture existe, sans limite de nombre.
 *
 * **C'est un règlement, dans la même table** (migration 0238) : il entre au
 * journal inaltérable des paiements dès qu'il est noté, et la facture, en
 * naissant, se pose sur la même ligne (`porterLesAcomptesNotes`).
 *
 * **Tant que la facture n'existe pas.** Née, ses règlements se tiennent sur
 * elle, au seul endroit où se calcule ce qui reste à payer : la liste du
 * chantier ne note plus rien, et ne corrige plus rien.
 */
export type AcompteNote = {
  id: string;
  date: string;
  montant: string;
  moyen: MoyenDePaiement | null;
  /** Sa facture d'acompte, faite (migration 0256). */
  factureDAcompte: { id: string; numero: string } | null;
  /** « La faire » s'offre sous lui (`offreLaFactureDAcompte`). */
  aFaire: boolean;
};

export type AcomptesDuChantier = {
  /** Ses acomptes notés, à leur date. */
  notes: AcompteNote[];
  /** Le montant que « Noter un acompte » écrit d'avance : le prochain acompte du devis (`montantDuProchainAcompte`). */
  prochain: string | null;
  /** Faux dès que sa facture existe. */
  ouverts: boolean;
  /** Son client en veut une facture d'acompte : professionnel ou public (`veutSaFactureDAcompte`). */
  facturesDAcompte: boolean;
};

export type ResultatAcomptesDuChantier = { ok: true; acomptes: AcomptesDuChantier } | { ok: false; raison: string };

/** Ce qu'un devis annonce : ses acomptes, montant par montant. Sans devis, aucun. */
async function acomptesDuDevis(tx: DbOrTx, devisId: string | null): Promise<LigneAcompte[]> {
  const promesse = await lirePromesseDuDevis(tx, devisId);
  return echeancierDevis(promesse.acomptes, promesse.totalTtc).lignes;
}

/**
 * Avant la facture, l'acompte se reconnaît sur le devis qui fait foi, et ne
 * dépasse pas son total. Sans devis parti, ni acompte ni total.
 */
async function promesseDuDevisQuiFaitFoi(tx: DbOrTx, chantierId: string): Promise<{ lignes: LigneAcompte[]; totalDuDevis: string | null }> {
  const [d] = await lireDevisQuiFaitFoi(tx, chantierId);
  const promesse = await lirePromesseDuDevis(tx, d?.id ?? null);
  return { lignes: echeancierDevis(promesse.acomptes, promesse.totalTtc).lignes, totalDuDevis: d ? promesse.totalTtc : null };
}

/**
 * Ce qu'une note du chantier regarde, lu une fois : les autres notes (`sauf`
 * celle qu'on corrige), les acomptes qu'elles ont déjà pris, et le devis qui
 * fait foi : ses acomptes, et son total, qu'elles ne dépassent pas (sa réponse
 * du 20 décembre 2026, *« les accompte ne doivent pas dépasser le devis ! »*).
 * Sans devis parti, ni acompte ni total : rien à quoi comparer.
 */
async function ceQueLaNoteRegarde(tx: DbOrTx, chantierId: string, sauf: string | null) {
  const autres = (await notesDuChantier(tx, chantierId)).filter((n) => n.id !== sauf);
  return {
    autres,
    pris: new Set(autres.flatMap((n) => (n.acompteRang === null ? [] : [n.acompteRang]))),
    ...(await promesseDuDevisQuiFaitFoi(tx, chantierId)),
  };
}

function notesDuChantier(tx: DbOrTx, chantierId: string) {
  return tx
    .select()
    .from(paiementsFacture)
    .where(eq(paiementsFacture.chantierId, chantierId))
    .orderBy(asc(paiementsFacture.datePaiement), asc(paiementsFacture.createdAt));
}

async function lireAcomptesDuChantier(tx: DbOrTx, chantierId: string): Promise<AcomptesDuChantier> {
  const [facture] = await tx.select({ id: factures.id }).from(factures).where(eq(factures.chantierId, chantierId)).limit(1);
  const regard = await ceQueLaNoteRegarde(tx, chantierId, null);
  const faites = new Map(
    regard.autres.length === 0
      ? []
      : (
          await tx
            .select({ paiementId: facturesDAcompte.paiementId, id: facturesDAcompte.id, numero: facturesDAcompte.numero })
            .from(facturesDAcompte)
            .where(inArray(facturesDAcompte.paiementId, regard.autres.map((n) => n.id)))
        ).map(({ paiementId, ...f }) => [paiementId, f])
  );
  const [client] = await tx
    .select({ nom: clients.nom, civilite: clients.civilite })
    .from(chantiers)
    .innerJoin(clients, eq(clients.id, chantiers.clientId))
    .where(eq(chantiers.id, chantierId))
    .limit(1);
  return {
    notes: regard.autres.map((n) => {
      const faite = faites.get(n.id) ?? null;
      return {
        id: n.id,
        date: n.datePaiement,
        montant: n.montant,
        moyen: n.moyen,
        factureDAcompte: faite,
        aFaire: client
          ? offreLaFactureDAcompte({
              client: clientDeLaFactureDAcompte(n.tvaDeLAcompte, client),
              tvaFigee: n.tvaDeLAcompte !== null,
              deja: faite?.numero ?? null,
              travauxPartis: null,
            })
          : false,
      };
    }),
    prochain: facture ? null : montantDuProchainAcompte(regard.lignes, regard.pris, regard.totalDuDevis, regard.autres),
    ouverts: !facture,
    facturesDAcompte: client ? veutSaFactureDAcompte(client) : false,
  };
}

export async function acomptesDuChantier(ctx: Ctx, chantierId: string): Promise<AcomptesDuChantier> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireAcomptesDuChantier(tx, chantierId));
}

/**
 * Le chantier verrouillé le temps d'écrire, et sans facture : deux notes
 * parties ensemble ne prennent jamais le même acompte du devis.
 */
async function chantierSansFacture(tx: DbOrTx, chantierId: string): Promise<{ ok: true } | { ok: false; raison: string }> {
  const [c] = await tx.select({ id: chantiers.id }).from(chantiers).where(eq(chantiers.id, chantierId)).for("update");
  if (!c) return { ok: false as const, raison: "Ce chantier est introuvable." };
  const [f] = await tx.select({ id: factures.id }).from(factures).where(eq(factures.chantierId, chantierId)).limit(1);
  if (f) return { ok: false as const, raison: "La facture de ce chantier existe : les acomptes se notent sur elle." };
  return { ok: true as const };
}

/**
 * LA note d'un acompte sur un chantier encore sans facture : « Noter un
 * acompte » et le « oui » de la banque passent tous deux par elle (un seul
 * chemin avant la facture). L'acompte du devis qu'il est se lit sur son
 * montant (`rangDeLAcompteNote`), quelle que soit la porte, et il ne dépasse
 * pas le devis (`refusDeLAcompteNote`), sur une seule lecture
 * (`ceQueLaNoteRegarde`).
 */
async function noterSurLeChantier(
  tx: DbOrTx,
  ctx: Ctx,
  chantierId: string,
  saisie: { date: string; montant: string; moyen: MoyenDePaiement },
  lien: Pick<LienDuReglement, "origine" | "note">
): Promise<{ ok: true; id: string } | { ok: false; raison: string }> {
  const garde = await chantierSansFacture(tx, chantierId);
  if (!garde.ok) return garde;
  const lu = montantRecuAEcrire(saisie.montant);
  if (!lu.ok) return { ok: false as const, raison: lu.raison };
  const montant = lu.montant;
  const regard = await ceQueLaNoteRegarde(tx, chantierId, null);
  const refus = refusDeLAcompteNote(regard.totalDuDevis, regard.autres, { date: saisie.date, montant });
  if (refus) return { ok: false as const, raison: refus };
  const [note] = await tx
    .insert(paiementsFacture)
    .values({
      entrepriseId: ctx.entrepriseId,
      chantierId,
      datePaiement: saisie.date,
      montant,
      moyen: saisie.moyen,
      origine: lien.origine,
      note: lien.note ?? null,
      acompteRang: rangDeLAcompteNote(montant, regard.lignes, regard.pris),
      tvaDeLAcompte: await tvaAuJourRecu(tx, ctx.entrepriseId, chantierId, montant, null),
    })
    .returning({ id: paiementsFacture.id });
  return { ok: true as const, id: note.id };
}

/** Note un acompte reçu sur un chantier dont la facture n'existe pas encore. */
export async function noterAcompteDuChantier(
  ctx: Ctx,
  chantierId: string,
  saisie: { date: string; montant: string; moyen: MoyenDePaiement }
): Promise<ResultatAcomptesDuChantier> {
  const refusDuMoyen = refusDuMoyenTouche(saisie.moyen);
  if (refusDuMoyen) return { ok: false, raison: refusDuMoyen };
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const note = await noterSurLeChantier(tx, ctx, chantierId, saisie, { origine: "saisi" });
    if (!note.ok) return note;
    return { ok: true as const, acomptes: await lireAcomptesDuChantier(tx, chantierId) };
  });
}

/**
 * Le « oui » d'une ligne de la banque reconnue comme l'acompte du devis,
 * avant la facture (`confirmerAcompte`), dans une transaction où le chantier
 * est déjà verrouillé : noté sur son chantier, par la même porte que « Noter
 * un acompte ». Comme `cocherAcompteDans` après elle, une ligne plus grande
 * que l'acompte n'en note que l'acompte (`montantANoter`), et un acompte déjà
 * reçu ne se reçoit pas deux fois.
 */
export async function noterAcompteDuDevisDans(
  tx: DbOrTx,
  ctx: Ctx,
  chantierId: string,
  rang: number,
  recu: { date: string; moyen: MoyenDePaiement; montant: string; note: string }
): Promise<{ ok: true; id: string } | { ok: false; raison: string }> {
  const ligne = (await promesseDuDevisQuiFaitFoi(tx, chantierId)).lignes.find((l) => l.rang === rang);
  if (!ligne) return { ok: false as const, raison: "Le devis de ce chantier ne prévoit pas cet acompte." };
  if ((await notesDuChantier(tx, chantierId)).some((n) => n.acompteRang === rang)) {
    return { ok: false as const, raison: "Cet acompte est déjà reçu." };
  }
  const centimes = montantANoter({ montant: recu.montant }, { reste: ligne.montant });
  if (centimes === null) return { ok: false as const, raison: "Ce montant est illisible." };
  return noterSurLeChantier(
    tx,
    ctx,
    chantierId,
    { date: recu.date, montant: (centimes / 100).toFixed(2), moyen: recu.moyen },
    { origine: "banque", note: recu.note }
  );
}

/** L'acompte noté, verrouillé, sur son chantier encore sans facture. */
async function acompteNoteModifiable(tx: DbOrTx, paiementId: string) {
  const [p] = await tx.select().from(paiementsFacture).where(eq(paiementsFacture.id, paiementId)).limit(1).for("update");
  if (!p || p.chantierId === null) return { ok: false as const, raison: "Cet acompte est introuvable." };
  if (p.factureId !== null) return { ok: false as const, raison: "Cet acompte est sur la facture : il se corrige sur elle." };
  const garde = await chantierSansFacture(tx, p.chantierId);
  if (!garde.ok) return garde;
  return { ok: true as const, p, chantierId: p.chantierId };
}

/** Corrige un acompte noté : son jour, son montant, son moyen. */
export async function corrigerAcompteDuChantier(
  ctx: Ctx,
  paiementId: string,
  correction: CorrectionReglement
): Promise<ResultatAcomptesDuChantier> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lu = await acompteNoteModifiable(tx, paiementId);
    if (!lu.ok) return lu;
    const range = await refusDeCorrigerUnAcompteRange(tx, lu.p);
    if (range) return { ok: false as const, raison: range };
    const facturee = refusDeToucherUnAcompteFacture(await factureDAcompteDe(tx, lu.p.id));
    if (facturee) return { ok: false as const, raison: facturee };
    const saisie = saisieCorrigee(lu.p, correction);
    const refusDuMoyen = refusDuMoyenTouche(saisie.moyen);
    if (refusDuMoyen) return { ok: false as const, raison: refusDuMoyen };
    const montantSaisi = montantRecuAEcrire(String(saisie.montant ?? ""));
    if (!montantSaisi.ok) return { ok: false as const, raison: montantSaisi.raison };
    const montant = montantSaisi.montant;
    const regard = await ceQueLaNoteRegarde(tx, lu.chantierId, paiementId);
    const refus =
      refusDeLAcompteNote(regard.totalDuDevis, regard.autres, { date: saisie.date, montant }) ??
      (await refusDuMontantApporte(tx, lu.p, montant));
    if (refus) return { ok: false as const, raison: refus };
    await tx
      .update(paiementsFacture)
      .set({
        datePaiement: saisie.date,
        montant,
        moyen: saisie.moyen,
        acompteRang: rangDeLAcompteNote(montant, regard.lignes, regard.pris),
        tvaDeLAcompte: await tvaAuJourRecu(tx, ctx.entrepriseId, lu.chantierId, montant, { id: paiementId, tva: lu.p.tvaDeLAcompte }),
      })
      .where(eq(paiementsFacture.id, paiementId));
    return { ok: true as const, acomptes: await lireAcomptesDuChantier(tx, lu.chantierId) };
  });
}

/** Retire un acompte noté : le journal des paiements garde son retrait. */
export async function retirerAcompteDuChantier(ctx: Ctx, paiementId: string): Promise<ResultatAcomptesDuChantier> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lu = await acompteNoteModifiable(tx, paiementId);
    if (!lu.ok) return lu;
    const refus = await retirerPaiementDans(tx, ctx, paiementId);
    if (refus) return { ok: false as const, raison: refus };
    return { ok: true as const, acomptes: await lireAcomptesDuChantier(tx, lu.chantierId) };
  });
}

/**
 * La facture naît : les acomptes notés sur son chantier deviennent ses
 * règlements, dans la transaction qui la pose (`poserLaFactureBrouillon`).
 * La même ligne reçoit sa facture : le journal y écrit « modifie », rien ne
 * se recopie.
 *
 * **L'acompte du devis qu'il est se relit sur le devis de LA FACTURE**, pas
 * sur celui du jour où il a été noté : un devis renvoyé entre-temps change
 * ses montants, et un chèque de 360 € coché « Acompte 30 % » d'un devis qui
 * en demande désormais 400 dirait reçu ce qui ne l'est pas. Même règle
 * qu'à la note (`rangDeLAcompteNote`), dans l'ordre où l'argent est entré.
 */
export async function porterLesAcomptesNotes(
  tx: DbOrTx,
  facture: { id: string; devisId: string | null },
  chantierId: string
): Promise<void> {
  const notes = await tx
    .select({ id: paiementsFacture.id, montant: paiementsFacture.montant })
    .from(paiementsFacture)
    .where(and(eq(paiementsFacture.chantierId, chantierId), isNull(paiementsFacture.factureId)))
    .orderBy(asc(paiementsFacture.datePaiement), asc(paiementsFacture.createdAt))
    .for("update");
  if (notes.length === 0) return;
  const acomptes = await acomptesDuDevis(tx, facture.devisId);
  const pris = new Set<number>();
  for (const n of notes) {
    const rang = rangDeLAcompteNote(n.montant, acomptes, pris);
    if (rang !== null) pris.add(rang);
    await tx.update(paiementsFacture).set({ factureId: facture.id, acompteRang: rang }).where(eq(paiementsFacture.id, n.id));
  }
  // La ligne de la banque qui a apporté un acompte noté suit sa facture : le
  // dossier du comptable la tient désormais pour justifiée par elle.
  await tx
    .update(virementsRecus)
    .set({ factureId: facture.id })
    .where(
      inArray(
        virementsRecus.paiementId,
        notes.map((n) => n.id)
      )
    );
}

/**
 * « Facture acquittée » : allumé, ce qui reste est compté reçu à la date du
 * jour, avec le moyen qu'il a TOUCHÉ ; éteint, les soldes repartent. Les
 * acomptes saisis à la main ne bougent pas. Un solde n'est posé que s'il
 * reste quelque chose à recevoir.
 *
 * **Sur une facture déjà partie aussi** — sa demande du 23 octobre 2026
 * (`appli/facture-acquittee.html`) : l'assurance du client veut la facture
 * acquittée, et c'est sur la facture qu'il la cherche. Elle est alors au
 * relevé de TVA : le solde passe par `soldera`, la même porte que Terminés,
 * et l'éteindre retire ce solde en gardant sa trace (`retirerPaiement`).
 * Avant l'envoi, le moyen se touche aussi (20 décembre 2026) : rien n'est
 * supposé, le PDF l'imprime.
 */
export async function basculerAcquittee(
  ctx: Ctx,
  factureId: string,
  allumee: boolean,
  aujourdHui: string,
  moyen?: MoyenDePaiement
): Promise<{ ok: true; reglements: ReglementEnregistre[] } | { ok: false; raison: string }> {
  // **Allumer note un solde, et son moyen se touche, partie ou non** (sa
  // réponse du 20 décembre 2026, « met les 4 tuiles ici aussi ») : le PDF
  // l'imprime dans « Montants versés », le relevé le lit. `touche` est nul
  // pour éteindre, et seulement pour éteindre.
  let touche: MoyenPropose | null = null;
  if (allumee) {
    const lu = lireLeMoyenTouche(moyen);
    if (!lu.ok) return lu;
    touche = lu.moyen;
  }
  const statut = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [f] = await tx.select({ statut: factures.statut }).from(factures).where(eq(factures.id, factureId)).limit(1);
    return f?.statut ?? null;
  });
  if (statut === "emise") return basculerAcquitteeEmise(ctx, factureId, touche, aujourdHui);
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    if (touche === null) {
      // Par la porte de tout retrait : le virement qui apportait le solde
      // redevient une question, au lieu de rester confirmé sur rien.
      const soldes = await tx
        .select({ id: paiementsFacture.id })
        .from(paiementsFacture)
        .where(and(eq(paiementsFacture.factureId, factureId), eq(paiementsFacture.solde, true)));
      for (const solde of soldes) {
        const refus = await retirerPaiementDans(tx, ctx, solde.id);
        if (refus) return { ok: false as const, raison: refus };
      }
      return { ok: true as const, reglements: await lireReglements(tx, factureId) };
    }
    // Ce qui reste, solde déjà noté compris, comme `soldera` après l'envoi : un
    // brouillon soldé dont une ligne a monté s'éteint, et la tuile touchée pour
    // le rallumer note la différence (revue du 20 décembre 2026 ; la garde
    // « pas de second solde » jetait sa réponse sans un mot).
    const deja = await lireReglements(tx, factureId);
    const reste = netAPayer(garde.facture.totalTtc, deja);
    if (Number(reste) > 0) {
      await tx.insert(paiementsFacture).values({
        entrepriseId: ctx.entrepriseId,
        factureId,
        datePaiement: aujourdHui,
        montant: reste,
        moyen: touche,
        solde: true,
        origine: "saisi",
      });
    }
    return { ok: true as const, reglements: await lireReglements(tx, factureId) };
  });
}

async function basculerAcquitteeEmise(
  ctx: Ctx,
  factureId: string,
  touche: MoyenPropose | null,
  aujourdHui: string
): Promise<{ ok: true; reglements: ReglementEnregistre[] } | { ok: false; raison: string }> {
  const relire = () => withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireReglements(tx, factureId));
  if (touche !== null) {
    const r = await soldera(ctx, factureId, aujourdHui, touche);
    if (!r.ok) return r;
    return { ok: true, reglements: await relire() };
  }
  for (const g of await relire()) {
    if (!g.solde) continue;
    const refus = await retirerPaiement(ctx, g.id);
    if (refus) return { ok: false, raison: refus };
  }
  return { ok: true, reglements: await relire() };
}
