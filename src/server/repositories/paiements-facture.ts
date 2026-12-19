import { and, asc, desc, eq, gte, lte, sql, type SQL } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { entreprises, factures, lignesFacture, paiementsFacture, reglementsRetires, virementsRecus } from "../db/schema";
import type { Ctx } from "./context";
import {
  etatPaiement,
  refusDuPaiement,
  resteDu,
  type EtatPaiement,
  type Exigibilite,
  type FacturePourTva,
  type Paiement,
} from "../../lib/exigibilite-tva";
import {
  MOYENS_PROPOSES,
  estUnMoyenDePaiement,
  netAPayer,
  refusDuReglementRecu,
  type MoyenDePaiement,
  type ReglementRecu,
} from "../../lib/acomptes-facture";
import { echeancierDevis } from "../../lib/acomptes-devis";
import { montantANoter } from "../../lib/rapprochement-bancaire";
import { lirePromesseDuDevis } from "./devis";
import { totauxAvecReduction } from "../../lib/reduction-devis";
import { montantLu } from "../../lib/import-tarifs";
import { reglementSaisiLe } from "../../lib/pour-mon-comptable";
import type { DbOrTx } from "../db/client";
import type { CiviliteClient } from "../../lib/civilite";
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
  /** Ce qui reste à recevoir. */
  reste: string;
  etat: EtatPaiement;
  paiements: PaiementEnregistre[];
  /** Les règlements retirés, pour leur trace : aucun total ne les compte. */
  retires: ReglementRetire[];
};

/** Un règlement retiré : ce qu'il était, et quand il a été retiré. */
export type ReglementRetire = { id: string; date: string; montant: string; retireLe: Date };

/** Le régime de l'entreprise. Aucun défaut deviné : la colonne le porte. */
export async function exigibiliteDe(ctx: Ctx): Promise<Exigibilite> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .select({ regime: entreprises.tvaExigibilite })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId));
    return (ligne?.regime ?? "encaissements") as Exigibilite;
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
      })
      .from(factures)
      .where(eq(factures.statut, "emise"))
      .orderBy(desc(factures.dateEmission), desc(factures.numeroCommercial)),
    tx.select().from(paiementsFacture).orderBy(asc(paiementsFacture.datePaiement)),
  ]);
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
  for (const p of regles) {
    const liste = parFacture.get(p.factureId) ?? [];
    liste.push({
      id: p.id,
      date: p.datePaiement,
      montant: p.montant,
      moyen: p.moyen,
      numero: p.numero,
      note: p.note,
      origine: p.origine,
      saisiLe: reglementSaisiLe(p.createdAt, emiseLe.get(p.factureId) ?? null),
    });
    parFacture.set(p.factureId, liste);
  }

  const avoirsParFacture = await avoirsDesFactures(tx, lignes.map((f) => f.id));

  return lignes.map((f) => {
    const paiements = parFacture.get(f.id) ?? [];
    const avoirs = avoirsParFacture.get(f.id) ?? [];
    const pourTva: FacturePourTva = { ...f, avoirs };
    return {
      ...f,
      avoirs,
      paiements,
      retires: retiresParFacture.get(f.id) ?? [],
      reste: resteDu(pourTva, paiements),
      etat: etatPaiement(pourTva, paiements),
    };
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
    moyen?: PaiementEnregistre["moyen"];
    /** Le numéro du chèque (planche `appli/il-ne-paiera-pas.html`) ; ignoré pour un autre moyen. */
    numero?: string | null;
    note?: string;
  }
): Promise<ResultatPaiement> {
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
  demande: Parameters<typeof noterPaiement>[2]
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

  // **Lu une fois, par la règle d'un montant tapé** (`montantLu`) : ce que le
  // refus juge est ce qui s'écrit, au centime. Illisible, il vaut "" et le
  // refus le dit avec ses mots.
  const montant = montantLu(String(demande.montant ?? "")) ?? "";
  const pourTva: FacturePourTva = {
    ...facture,
    avoirs: (await avoirsDesFactures(tx, [factureId])).get(factureId) ?? [],
  };
  const refus = refusDuPaiement(pourTva, dejaRegles, { date: demande.date, montant });
  if (refus) return { ok: false as const, raison: refus };
  if (demande.moyen != null && !estUnMoyenDePaiement(demande.moyen)) {
    return { ok: false as const, raison: "Ce moyen de paiement n'existe pas." };
  }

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
    moyen: demande.moyen ?? null,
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
  moyen?: MoyenDePaiement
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
export async function retirerPaiement(ctx: Ctx, paiementId: string): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => retirerPaiementDans(tx, ctx, paiementId));
}

/**
 * Le cœur de `retirerPaiement`, dans une transaction déjà ouverte : l'annulation
 * d'un « oui », le rond d'un acompte décoché.
 *
 * **Sur un brouillon, le règlement part sans trace** : rien n'est encore au
 * relevé, et c'est la règle de `retirerReglementRecu`. Le virement qui l'avait
 * apporté redevient une question : sans quoi il resterait « confirmé » sur un
 * règlement qui n'existe plus, et la banque ne reproposerait jamais l'acompte
 * (`acomptesAttendus`). Sur une facture émise, le retrait garde sa trace (la
 * ligne barrée de Ma TVA).
 */
export async function retirerPaiementDans(tx: DbOrTx, ctx: Ctx, paiementId: string): Promise<void> {
  const [p] = await tx.select().from(paiementsFacture).where(eq(paiementsFacture.id, paiementId));
  // Celui d'une autre entreprise est invisible ici : la RLS a déjà répondu.
  if (!p) return;
  const [f] = await tx.select({ statut: factures.statut }).from(factures).where(eq(factures.id, p.factureId)).limit(1);
  if (f?.statut === "brouillon") {
    // AVANT la suppression : elle met `paiement_id` à NULL, et le virement ne se retrouverait plus.
    await virementRedevientQuestion(tx, eq(virementsRecus.paiementId, paiementId));
  } else {
    await tx.insert(reglementsRetires).values({ ...p, retirePar: ctx.utilisateurId });
  }
  await tx.delete(paiementsFacture).where(eq(paiementsFacture.id, paiementId));
}

/**
 * Le virement redevient une question : sa réponse s'efface, et la carte
 * revient sur l'accueil. Une seule écriture pour « Annuler » (`defaireReponse`),
 * l'acompte décoché, et l'acompte que la facture née ne peut pas recevoir.
 */
export async function virementRedevientQuestion(tx: DbOrTx, quels: SQL | undefined): Promise<void> {
  await tx
    .update(virementsRecus)
    .set({ etat: "nouveau", factureId: null, paiementId: null, acompteDevisId: null, rattache: false, reponduAt: null })
    .where(quels);
}

/**
 * Remet un règlement retiré, tel qu'il était, au même mois.
 *
 * **La même borne que la saisie** (`refusDuPaiement`) : entre le retrait et le
 * retour, la facture a pu être soldée autrement, et remettre l'acompte la
 * ferait payer deux fois. Refusé, le règlement reste dans sa trace.
 */
export async function remettrePaiement(ctx: Ctx, reglementId: string): Promise<ResultatPaiement> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [r] = await tx.select().from(reglementsRetires).where(eq(reglementsRetires.id, reglementId));
    if (!r) return { ok: false as const, raison: "Ce règlement est introuvable." };

    const [facture] = await tx
      .select({
        id: factures.id,
        dateEmission: factures.dateEmission,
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
    const pourTva: FacturePourTva = {
      ...facture,
      avoirs: (await avoirsDesFactures(tx, [r.factureId])).get(r.factureId) ?? [],
    };
    const refus = refusDuPaiement(pourTva, dejaRegles, { date: r.datePaiement, montant: r.montant });
    if (refus) return { ok: false as const, raison: refus };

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
      createdAt: r.createdAt,
    });
    await tx.delete(reglementsRetires).where(eq(reglementsRetires.id, reglementId));

    const tous = [...dejaRegles, { date: r.datePaiement, montant: r.montant }];
    return { ok: true as const, reste: resteDu(pourTva, tous), etat: etatPaiement(pourTva, tous) };
  });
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
): Promise<(ReglementRetire & { factureId: string; numeroCommercial: string; clientNom: string | null })[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({
        id: reglementsRetires.id,
        factureId: reglementsRetires.factureId,
        numeroCommercial: factures.numeroCommercial,
        clientNom: factures.clientNom,
        date: reglementsRetires.datePaiement,
        montant: reglementsRetires.montant,
        retireLe: reglementsRetires.retireLe,
      })
      .from(reglementsRetires)
      .innerJoin(factures, eq(factures.id, reglementsRetires.factureId))
      .where(and(gte(reglementsRetires.datePaiement, debut), lte(reglementsRetires.datePaiement, fin)))
      .orderBy(desc(reglementsRetires.datePaiement))
  );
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

export type ReglementEnregistre = ReglementRecu & { id: string };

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
      tauxTva: factures.tauxTva,
      reductionPourcent: factures.reductionPourcent,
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
  return { ok: true as const, facture: { id: f.id, statut: f.statut, totalTtc: totaux.totalTtc } };
}

/** Les règlements d'une facture, dans l'ordre où ils sont tombés : la seule lecture, pour l'écran, le papier et l'exemplaire acquitté. */
export async function lireReglements(tx: DbOrTx, factureId: string): Promise<ReglementEnregistre[]> {
  const rows = await tx
    .select()
    .from(paiementsFacture)
    .where(eq(paiementsFacture.factureId, factureId))
    .orderBy(asc(paiementsFacture.datePaiement), asc(paiementsFacture.createdAt));
  return rows.map((p) => ({
    id: p.id,
    date: p.datePaiement,
    montant: p.montant,
    moyen: p.moyen,
    numero: p.numero,
    solde: p.solde,
    libelle: p.libelle,
    acompteRang: p.acompteRang,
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
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    const pose = await poserSurLeBrouillon(tx, ctx, factureId, garde.facture.totalTtc, saisie, { acompteRang: null, origine: "saisi" });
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
 * LA pose d'un règlement sur une facture en brouillon, dans une transaction
 * déjà ouverte et gardée (`factureEnBrouillon`) : « Règlement reçu », l'acompte
 * coché et le « oui » d'un virement passent tous par elle. La règle du montant
 * (`refusDuReglementRecu`) ne s'écrit donc qu'une fois.
 */
async function poserSurLeBrouillon(
  tx: DbOrTx,
  ctx: Ctx,
  factureId: string,
  totalTtc: string,
  saisie: SaisieReglement,
  lien: LienDuReglement
): Promise<{ ok: true; id: string } | { ok: false; raison: string }> {
  const deja = await lireReglements(tx, factureId);
  const montant = montantLu(String(saisie.montant ?? "")) ?? "";
  const refus = refusDuReglementRecu(totalTtc, deja, { date: saisie.date, montant });
  if (refus) return { ok: false as const, raison: refus };
  const [pose] = await tx
    .insert(paiementsFacture)
    .values({
      entrepriseId: ctx.entrepriseId,
      factureId,
      datePaiement: saisie.date,
      montant,
      moyen: saisie.moyen,
      numero: saisie.moyen === "cheque" ? saisie.numero?.trim() || null : null,
      libelle: libellePropre(saisie.libelle),
      origine: lien.origine,
      acompteRang: lien.acompteRang,
      note: lien.note ?? null,
    })
    .returning({ id: paiementsFacture.id });
  return { ok: true as const, id: pose.id };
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
  if (!MOYENS_PROPOSES.some((m) => m === moyen)) return { ok: false, raison: "Choisissez comment le client a payé." };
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
  const promesse = await lirePromesseDuDevis(tx, f.devisId);
  const ligne = echeancierDevis(promesse.acomptes, promesse.totalTtc).lignes.find((l) => l.rang === rang);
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
    factureId,
    garde.facture.totalTtc,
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
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // Verrouillée le temps d'écrire : deux corrections parties ensemble passent
    // l'une après l'autre, et la seconde lit ce que la première a écrit.
    const [p] = await tx.select().from(paiementsFacture).where(eq(paiementsFacture.id, reglementId)).limit(1).for("update");
    if (!p) return { ok: false as const, raison: "Ce règlement est introuvable." };
    const garde = await factureEnBrouillon(tx, p.factureId);
    if (!garde.ok) return garde;
    const saisie: SaisieReglement = {
      date: correction.date === undefined ? p.datePaiement : correction.date,
      montant: correction.montant === undefined ? p.montant : correction.montant,
      moyen: correction.moyen === undefined ? p.moyen : correction.moyen,
      numero: correction.numero === undefined ? p.numero : correction.numero,
      libelle: correction.libelle === undefined ? p.libelle : correction.libelle,
    };
    const autres = (await lireReglements(tx, p.factureId)).filter((g) => g.id !== reglementId);
    const montant = montantLu(String(saisie.montant ?? "")) ?? "";
    const refus = refusDuReglementRecu(garde.facture.totalTtc, autres, { date: saisie.date, montant });
    if (refus) return { ok: false as const, raison: refus };
    await tx
      .update(paiementsFacture)
      .set({
        datePaiement: saisie.date,
        montant,
        moyen: saisie.moyen,
        numero: saisie.moyen === "cheque" ? saisie.numero?.trim() || null : null,
        libelle: libellePropre(saisie.libelle),
      })
      .where(eq(paiementsFacture.id, reglementId));
    return { ok: true as const, reglements: await lireReglements(tx, p.factureId) };
  });
}

/** Retire un acompte reçu d'une facture en brouillon. */
export async function retirerReglementRecu(
  ctx: Ctx,
  reglementId: string
): Promise<{ ok: true; reglements: ReglementEnregistre[] } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [p] = await tx.select().from(paiementsFacture).where(eq(paiementsFacture.id, reglementId)).limit(1);
    if (!p) return { ok: false as const, raison: "Ce règlement est introuvable." };
    const garde = await factureEnBrouillon(tx, p.factureId);
    if (!garde.ok) return garde;
    await retirerPaiementDans(tx, ctx, reglementId);
    return { ok: true as const, reglements: await lireReglements(tx, p.factureId) };
  });
}

/**
 * « Facture acquittée » : allumé, le solde est compté reçu à la date du jour ;
 * éteint, ce solde-là repart. Les acomptes saisis à la main ne bougent pas.
 * Un solde n'est posé que s'il reste quelque chose à recevoir.
 *
 * **Sur une facture déjà partie aussi** — sa demande du 23 octobre 2026
 * (`appli/facture-acquittee.html`) : l'assurance du client veut la facture
 * acquittée, et c'est sur la facture qu'il la cherche. Elle est alors au
 * relevé de TVA : le solde passe par `soldera`, la même porte que Terminés,
 * avec le moyen qu'il a TOUCHÉ (rien n'est supposé, le relevé le lit), et
 * l'éteindre retire ce solde en gardant sa trace (`retirerPaiement`).
 */
export async function basculerAcquittee(
  ctx: Ctx,
  factureId: string,
  allumee: boolean,
  aujourdHui: string,
  moyen?: MoyenDePaiement
): Promise<{ ok: true; reglements: ReglementEnregistre[] } | { ok: false; raison: string }> {
  const statut = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [f] = await tx.select({ statut: factures.statut }).from(factures).where(eq(factures.id, factureId)).limit(1);
    return f?.statut ?? null;
  });
  if (statut === "emise") return basculerAcquitteeEmise(ctx, factureId, allumee, aujourdHui, moyen);
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    if (!allumee) {
      // Par la porte de tout retrait : le virement qui apportait le solde
      // redevient une question, au lieu de rester confirmé sur rien.
      const soldes = await tx
        .select({ id: paiementsFacture.id })
        .from(paiementsFacture)
        .where(and(eq(paiementsFacture.factureId, factureId), eq(paiementsFacture.solde, true)));
      for (const solde of soldes) await retirerPaiementDans(tx, ctx, solde.id);
      return { ok: true as const, reglements: await lireReglements(tx, factureId) };
    }
    const deja = await lireReglements(tx, factureId);
    const reste = netAPayer(garde.facture.totalTtc, deja);
    if (Number(reste) > 0 && !deja.some((g) => g.solde)) {
      await tx.insert(paiementsFacture).values({
        entrepriseId: ctx.entrepriseId,
        factureId,
        datePaiement: aujourdHui,
        montant: reste,
        moyen: "virement",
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
  allumee: boolean,
  aujourdHui: string,
  moyen: MoyenDePaiement | undefined
): Promise<{ ok: true; reglements: ReglementEnregistre[] } | { ok: false; raison: string }> {
  const relire = () => withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireReglements(tx, factureId));
  if (allumee) {
    if (!moyen || !estUnMoyenDePaiement(moyen)) return { ok: false, raison: "Choisissez comment le client a payé." };
    const r = await soldera(ctx, factureId, aujourdHui, moyen);
    if (!r.ok) return r;
    return { ok: true, reglements: await relire() };
  }
  for (const g of await relire()) if (g.solde) await retirerPaiement(ctx, g.id);
  return { ok: true, reglements: await relire() };
}
