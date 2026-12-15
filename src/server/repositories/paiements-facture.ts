import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { entreprises, factures, lignesFacture, paiementsFacture, reglementsRetires, virementsRecus } from "../db/schema";
import type { Ctx } from "./context";
import {
  etatPaiement,
  partsDesReglements,
  refusDuPaiement,
  resteDu,
  type EtatPaiement,
  type Exigibilite,
  type FacturePourTva,
  type Paiement,
} from "../../lib/exigibilite-tva";
import { estUnMoyenDePaiement, netAPayer, refusDuReglementRecu, type MoyenDePaiement, type ReglementRecu } from "../../lib/acomptes-facture";
import { totauxAvecReduction } from "../../lib/reduction-devis";
import { reglementSaisiLe } from "../../lib/pour-mon-comptable";
import { enCentimes } from "../../lib/dossier-du-comptable";
import { attendSaFacture } from "../../lib/ecritures-correctives";
import { dossierQuiRange } from "./dossiers-comptables";
import { LIGNE_ARRETEE, ligneDuVirementDans } from "./pour-mon-comptable";
import { lireLesCorrections, noterUneCorrection } from "./ecritures-correctives";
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

  const montant = String(demande.montant ?? "")
    .replace(/[\s  ]/g, "")
    .replace("€", "")
    .replace(",", ".");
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
    montant: Number(montant).toFixed(2),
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
 * Le cœur de `retirerPaiement`, dans une transaction déjà ouverte : la croix
 * de Ma TVA, et « Annuler » sur un virement.
 *
 * **Rangé par un dossier arrêté, il s'annule au dossier suivant** (sa décision
 * du 15 décembre 2026, migration 0237) : l'arrêté le garde, son comptable l'a.
 * La correction se note AVANT le retrait, tant que le règlement compte encore
 * dans la TVA de sa facture.
 *
 * **Un règlement venu d'un virement libère son virement** : il redevient une
 * question. Retiré sans cela, le virement disait encore « Noté sur une
 * facture » pour une facture que plus rien ne payait, et ne pouvait plus être
 * donné à celle qu'il paie vraiment.
 */
export async function retirerPaiementDans(tx: DbOrTx, ctx: Ctx, paiementId: string): Promise<void> {
  const [p] = await tx.select().from(paiementsFacture).where(eq(paiementsFacture.id, paiementId)).for("update");
  // Celui d'une autre entreprise est invisible ici : la RLS a déjà répondu.
  if (!p) return;
  const [v] = await tx.select().from(virementsRecus).where(eq(virementsRecus.paiementId, p.id)).for("update");
  if (v) await delierLeVirementDans(tx, ctx, v);
  else if (p.moyen === "especes") await annulerLesEspecesDans(tx, ctx, p);
  await tx.insert(reglementsRetires).values({ ...p, retirePar: ctx.utilisateurId, virementId: v?.id ?? null });
  await tx.delete(paiementsFacture).where(eq(paiementsFacture.id, paiementId));
}

/** Ce qu'une correction imprime de la facture, et si un dossier peut l'avoir lue. */
async function factureCorrigee(tx: DbOrTx, factureId: string) {
  const [f] = await tx
    .select({ numero: factures.numeroCommercial, client: factures.clientNom, statut: factures.statut, emiseLe: factures.emiseLe })
    .from(factures)
    .where(eq(factures.id, factureId));
  return f ? { ...f, client: f.client ?? "Client sans nom" } : null;
}

/**
 * La TVA que ce règlement rend due aux encaissements, en centimes : la règle
 * de l'écran TVA (`partsDesReglements`), celle que le FEC a écrite, sur les
 * règlements de sa facture dans l'ordre où le FEC les lit.
 */
async function tvaDueDuReglementDans(tx: DbOrTx, factureId: string, paiementId: string): Promise<number> {
  const [f] = await tx
    .select({ dateEmission: factures.dateEmission, totalHt: factures.totalHt, totalTva: factures.totalTva, totalTtc: factures.totalTtc })
    .from(factures)
    .where(eq(factures.id, factureId));
  if (!f) return 0;
  const regles = await tx.select().from(paiementsFacture).where(eq(paiementsFacture.factureId, factureId)).orderBy(asc(paiementsFacture.datePaiement));
  const pourTva: FacturePourTva = { ...f, avoirs: (await avoirsDesFactures(tx, [factureId])).get(factureId) ?? [] };
  const part = partsDesReglements(
    pourTva,
    regles.map((r) => ({ id: r.id, date: r.datePaiement, montant: r.montant }))
  ).find((r) => r.reglement.id === paiementId);
  return part ? enCentimes(part.tva) : 0;
}

/** Des espèces retirées que la caisse d'un dossier arrêté a reçues : le dossier suivant les rend. */
async function annulerLesEspecesDans(tx: DbOrTx, ctx: Ctx, p: typeof paiementsFacture.$inferSelect): Promise<void> {
  const f = await factureCorrigee(tx, p.factureId);
  // Une facture encore en brouillon n'est dans aucun dossier : rien n'a été rangé.
  if (!f || f.statut !== "emise") return;
  const saisieLe = reglementSaisiLe(p.createdAt, f.emiseLe);
  if ((await dossierQuiRange(tx, p.datePaiement, saisieLe)) === null) return;
  await noterUneCorrection(tx, ctx, {
    genre: "especes-annulees",
    factureId: p.factureId,
    facture: f.numero,
    client: f.client,
    montant: p.montant,
    tva: await tvaDueDuReglementDans(tx, p.factureId, p.id),
    jourDOrigine: p.datePaiement,
    saisieDOrigine: saisieLe,
    cleVirement: null,
  });
}

/**
 * Le virement redevient une question. Si sa ligne est dans un dossier arrêté,
 * le dossier suivant le retire du client pour le compte d'attente, avec la
 * TVA que son règlement rendait due. À appeler AVANT de retirer ce règlement.
 */
export async function delierLeVirementDans(tx: DbOrTx, ctx: Ctx, v: typeof virementsRecus.$inferSelect): Promise<void> {
  if (v.etat === "confirme" && v.factureId) {
    const ligne = await ligneDuVirementDans(tx, v.cle);
    const f = ligne?.figee ? await factureCorrigee(tx, v.factureId) : null;
    if (ligne && f) {
      await noterUneCorrection(tx, ctx, {
        genre: "virement-retire",
        factureId: v.factureId,
        facture: f.numero,
        client: f.client,
        montant: ligne.montant,
        tva: v.paiementId ? await tvaDueDuReglementDans(tx, v.factureId, v.paiementId) : 0,
        jourDOrigine: ligne.jour,
        saisieDOrigine: ligne.saisieLe,
        cleVirement: v.cle,
      });
    }
  }
  await tx.update(virementsRecus).set({ etat: "nouveau", factureId: null, paiementId: null, reponduAt: null }).where(eq(virementsRecus.id, v.id));
}

/**
 * Peut-on dire de ce virement qu'il paie une facture ? Sa ligne figée par un
 * dossier arrêté, seulement s'il a été mis au compte d'attente et n'en est pas
 * ressorti (`attendSaFacture`) : l'arrêté l'a rangé autrement sinon.
 */
export async function refusDuVirementFige(tx: DbOrTx, v: typeof virementsRecus.$inferSelect): Promise<string | null> {
  const ligne = await ligneDuVirementDans(tx, v.cle);
  if (!ligne?.figee) return null;
  return attendSaFacture(await lireLesCorrections(tx), v.cle) ? null : LIGNE_ARRETEE;
}

/**
 * Le virement paie cette facture, par ce règlement. Sa ligne figée, il sort du
 * compte d'attente pour elle au dossier suivant (`refusDuVirementFige` a déjà
 * dit oui), avec la TVA que ce règlement rend due.
 */
export async function noterLeVirementDans(tx: DbOrTx, ctx: Ctx, v: typeof virementsRecus.$inferSelect, factureId: string, paiementId: string | null): Promise<void> {
  await tx.update(virementsRecus).set({ etat: "confirme", factureId, paiementId, reponduAt: new Date() }).where(eq(virementsRecus.id, v.id));
  const ligne = await ligneDuVirementDans(tx, v.cle);
  const f = ligne?.figee ? await factureCorrigee(tx, factureId) : null;
  if (!ligne || !f) return;
  await noterUneCorrection(tx, ctx, {
    genre: "virement-note",
    factureId,
    facture: f.numero,
    client: f.client,
    montant: ligne.montant,
    tva: paiementId ? await tvaDueDuReglementDans(tx, factureId, paiementId) : 0,
    jourDOrigine: ligne.jour,
    saisieDOrigine: ligne.saisieLe,
    cleVirement: v.cle,
  });
}

/**
 * Remet un règlement retiré, tel qu'il était, au même mois.
 *
 * **La même borne que la saisie** (`refusDuPaiement`) : entre le retrait et le
 * retour, la facture a pu être soldée autrement, et remettre l'acompte la
 * ferait payer deux fois. Refusé, le règlement reste dans sa trace.
 *
 * **Son virement le repaie**, s'il attend encore une réponse. Donné depuis à
 * une autre facture, ou dit sans facture, le règlement reste retiré : le
 * remettre ferait payer deux factures par le même argent.
 *
 * **Rangé par un dossier arrêté, il entre au dossier en cours** (le
 * 15 décembre 2026) : l'arrêté l'a reçu puis le suivant l'a annulé, ou il
 * l'a manqué parce qu'il était retiré ce jour-là. Dans les deux cas, ce qui
 * manque au comptable se saisit maintenant. Gardé à l'heure de sa première
 * saisie, il appartenait au dossier arrêté, et n'entrait plus nulle part.
 */
export async function remettrePaiement(ctx: Ctx, reglementId: string): Promise<ResultatPaiement> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [r] = await tx.select().from(reglementsRetires).where(eq(reglementsRetires.id, reglementId)).for("update");
    if (!r) return { ok: false as const, raison: "Ce règlement est introuvable." };
    const [v] = r.virementId ? await tx.select().from(virementsRecus).where(eq(virementsRecus.id, r.virementId)).for("update") : [];
    if (v && v.etat !== "nouveau") return { ok: false as const, raison: "Son virement a reçu une autre réponse depuis. Le règlement reste retiré." };
    const refusFige = v ? await refusDuVirementFige(tx, v) : null;
    if (refusFige) return { ok: false as const, raison: refusFige };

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

    const emise = await factureCorrigee(tx, r.factureId);
    const range = emise?.statut === "emise" && (await dossierQuiRange(tx, r.datePaiement, reglementSaisiLe(r.createdAt, emise.emiseLe))) !== null;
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
      // Sans heure donnée, la base pose la sienne : celle de la remise.
      ...(range ? {} : { createdAt: r.createdAt }),
    });
    await tx.delete(reglementsRetires).where(eq(reglementsRetires.id, reglementId));
    if (v) await noterLeVirementDans(tx, ctx, v, r.factureId, r.id);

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
async function factureEnBrouillon(tx: DbOrTx, factureId: string) {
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

function montantPropre(montant: string): string {
  return String(montant ?? "").replace(/[\s  ]/g, "").replace("€", "").replace(",", ".");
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
    const deja = await lireReglements(tx, factureId);
    const montant = montantPropre(saisie.montant);
    const refus = refusDuReglementRecu(garde.facture.totalTtc, deja, { date: saisie.date, montant });
    if (refus) return { ok: false as const, raison: refus };
    await tx.insert(paiementsFacture).values({
      entrepriseId: ctx.entrepriseId,
      factureId,
      datePaiement: saisie.date,
      montant: Number(montant).toFixed(2),
      moyen: saisie.moyen,
      numero: saisie.moyen === "cheque" ? saisie.numero?.trim() || null : null,
      libelle: libellePropre(saisie.libelle),
      origine: "saisi",
    });
    return { ok: true as const, reglements: await lireReglements(tx, factureId) };
  });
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
    const montant = montantPropre(saisie.montant);
    const refus = refusDuReglementRecu(garde.facture.totalTtc, autres, { date: saisie.date, montant });
    if (refus) return { ok: false as const, raison: refus };
    await tx
      .update(paiementsFacture)
      .set({
        datePaiement: saisie.date,
        montant: Number(montant).toFixed(2),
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
    await tx.delete(paiementsFacture).where(eq(paiementsFacture.id, reglementId));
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
      await tx
        .delete(paiementsFacture)
        .where(and(eq(paiementsFacture.factureId, factureId), eq(paiementsFacture.solde, true)));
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
