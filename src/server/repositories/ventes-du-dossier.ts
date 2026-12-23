import { and, eq, inArray } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { avoirs, chantiers, factures, facturesDAcompte, lignesFacture } from "../db/schema";
import { categoriesDeLAvoir, categoriesDeLaFacture, type CategoriePiece } from "@/lib/tva-par-taux";
import { clientDuDossier, enCentimes, reglementsEtAcomptesDuDossier, type FactureDuDossier, type MouvementDeCaisse, type PartDeTaux, type ReglementDuDossier } from "@/lib/dossier-du-comptable";
import { avantLeDossier, dansLeDossier, type FenetreDuDossier } from "@/lib/pour-mon-comptable";
import type { LigneRemisable } from "@/lib/reduction-devis";
import { lireAcomptesAvantLaFacture, lireFacturesAvecPaiements, lireFacturesEtAcomptes } from "./paiements-facture";
import type { DbOrTx } from "../db/client";
import type { GenreDeVente } from "@/lib/acces-comptable";
import type { VenteDuZip } from "@/lib/zip-du-dossier";
import type { Ctx } from "./context";

/**
 * Les factures que le registre des ventes du dossier lit : celles du dossier,
 * celles qu'un client a payées pendant, celles qu'un avoir du dossier
 * corrige, et celles que paie une ligne de la banque du dossier. « Du
 * dossier » se lit dans `dansLeDossier`, saisies tardives comprises.
 *
 * **La TVA par taux est celle de l'émission** (`categoriesDeLaFacture`, remise
 * comprise), la même que le relevé de TVA : une seconde façon de ventiler
 * finirait par imprimer dans le dossier une autre TVA que sur la facture.
 *
 * Tout passe par `withEntreprise` : la RLS ne laisse voir que ses factures.
 */
export async function facturesDuDossier(ctx: Ctx, fenetre: FenetreDuDossier, numerosPayes: readonly string[]): Promise<FactureDuDossier[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireFacturesDuDossier(tx, fenetre, numerosPayes));
}

/**
 * La lecture elle-même, dans une transaction dont l'entreprise est DÉJÀ posée :
 * le dossier qu'il arrête, et celui que son comptable regarde en cours
 * (`dossierEnCoursDuClient`). Les mêmes ventes des deux côtés.
 */
export async function lireFacturesDuDossier(tx: DbOrTx, fenetre: FenetreDuDossier, numerosPayes: readonly string[]): Promise<FactureDuDossier[]> {
  const dedans = (jour: string, saisiLe: Date | null) => dansLeDossier(fenetre, jour, saisiLe);
  const toutes = await lireFacturesAvecPaiements(tx);
  const utiles = toutes.filter(
    (f) =>
      dedans(f.dateEmission, f.emiseLe) ||
      f.paiements.some((p) => dedans(p.date, p.saisiLe)) ||
      f.avoirs.some((a) => dedans(a.date, a.saisiLe)) ||
      numerosPayes.includes(f.numeroCommercial)
  );
  if (utiles.length === 0) return [];
  const ids = utiles.map((f) => f.id);

  const [pieces, lignes, avoirsLus] = await Promise.all([
    tx
      .select({ id: factures.id, tauxTva: factures.tauxTva, reductionPourcent: factures.reductionPourcent, chantier: chantiers.nom })
      .from(factures)
      .leftJoin(chantiers, eq(chantiers.id, factures.chantierId))
      .where(inArray(factures.id, ids)),
    tx
      .select({ factureId: lignesFacture.factureId, montant: lignesFacture.montant, tauxTva: lignesFacture.tauxTva, supplement: lignesFacture.supplement })
      .from(lignesFacture)
      .where(inArray(lignesFacture.factureId, ids)),
    tx.select({ factureId: avoirs.factureId, numero: avoirs.numero, totalTva: avoirs.totalTva, lignes: avoirs.lignes }).from(avoirs).where(inArray(avoirs.factureId, ids)),
  ]);
  const lignesPar = new Map<string, LigneRemisable[]>();
  for (const l of lignes) lignesPar.set(l.factureId, [...(lignesPar.get(l.factureId) ?? []), l]);
  const piecePar = new Map(pieces.map((p) => [p.id, p]));
  const partsDeLAvoir = new Map(avoirsLus.map((a) => [a.numero, categoriesDeLAvoir(a)]));
  const enParts = (c: readonly CategoriePiece[]): PartDeTaux[] => c.map((x) => ({ taux: x.taux, ht: enCentimes(x.ht), tva: enCentimes(x.tva) }));

  return utiles.map((f): FactureDuDossier => {
    const piece = piecePar.get(f.id);
    return {
      numero: f.numeroCommercial,
      date: f.dateEmission,
      emiseLe: f.emiseLe,
      client: clientDuDossier(f.clientNom),
      chantier: piece?.chantier ?? null,
      parTaux: piece ? enParts(categoriesDeLaFacture(lignesPar.get(f.id) ?? [], piece.tauxTva, piece.reductionPourcent)) : [],
      ht: enCentimes(f.totalHt),
      tva: enCentimes(f.totalTva),
      ttc: enCentimes(f.totalTtc),
      avoirs: f.avoirs.map((a) => ({ numero: a.numero, date: a.date, saisiLe: a.saisiLe, parTaux: enParts(partsDeLAvoir.get(a.numero) ?? []), ht: enCentimes(a.ht), tva: enCentimes(a.tva), ttc: enCentimes(a.ttc) })),
      // Le moyen dit par quel compte le paiement entre (`cleDuMoyen`).
      paiements: f.paiements.map((p) => ({ id: p.id, date: p.date, saisiLe: p.saisiLe, montant: enCentimes(p.montant), moyen: p.moyen, numero: p.numero, figees: p.figees })),
    };
  });
}

/**
 * Les espèces reçues AVANT le dossier, toutes factures confondues, chacune à
 * son jour et à sa saisie : la caisse d'avant lui se refait dossier par
 * dossier (`caisseAvant`), et c'est la saisie qui dit lequel l'a écrite.
 * Celles notées après l'arrêt d'avant sont du dossier (`avantLeDossier`).
 */
export async function especesRecuesAvant(ctx: Ctx, fenetre: FenetreDuDossier): Promise<(MouvementDeCaisse & { saisiLe: Date })[]> {
  // Les acomptes que leur facture n'a pas encore repris sont dans la caisse
  // dès leur saisie (migration 0255), comme le dossier qui les a écrits.
  const { factures, acomptes } = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, lireFacturesEtAcomptes);
  return [...factures.flatMap((f) => f.paiements), ...acomptes]
    .filter((p) => p.moyen === "especes" && avantLeDossier(fenetre, p.date, p.saisiLe))
    .map((p) => ({ jour: p.date, montant: enCentimes(p.montant), saisiLe: p.saisiLe }));
}

/**
 * Les règlements notés du dossier : ceux des factures lues, et les acomptes
 * que leur facture n'a pas encore repris (`reglementsEtAcomptesDuDossier`).
 * Le dossier qu'il arrête et le relevé sans banque lisent ici, la même liste.
 */
export async function lireReglementsDuDossier(tx: DbOrTx, factures: readonly FactureDuDossier[], fenetre: FenetreDuDossier): Promise<ReglementDuDossier[]> {
  const acomptes = (await lireAcomptesAvantLaFacture(tx)).map((a) => ({ ...a, montant: enCentimes(a.montant) }));
  return reglementsEtAcomptesDuDossier(factures, acomptes, fenetre);
}

export async function reglementsDuDossierLus(ctx: Ctx, factures: readonly FactureDuDossier[], fenetre: FenetreDuDossier): Promise<ReglementDuDossier[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireReglementsDuDossier(tx, factures, fenetre));
}

/**
 * La clé du PDF de chaque vente, lue par son numéro : une facture émise, une
 * facture d'acompte, ou un avoir. La même lecture pour une pièce ouverte et pour le .zip : une
 * vente ne se lit pas de deux façons selon la porte. `null` : la vente est au
 * dossier, son PDF n'a pas été rangé.
 */
export async function clesDesVentes(tx: DbOrTx, ventes: readonly { genre: GenreDeVente; numero: string }[]): Promise<VenteDuZip[]> {
  const numeros = (genre: GenreDeVente) => ventes.filter((v) => v.genre === genre).map((v) => v.numero);
  const [lesFactures, lesAvoirs, lesAcomptes] = await Promise.all([
    numeros("facture").length
      ? tx.select({ numero: factures.numeroCommercial, cle: factures.pdfStorageKey }).from(factures).where(and(inArray(factures.numeroCommercial, numeros("facture")), eq(factures.statut, "emise")))
      : [],
    numeros("avoir").length ? tx.select({ numero: avoirs.numero, cle: avoirs.pdfStorageKey }).from(avoirs).where(inArray(avoirs.numero, numeros("avoir"))) : [],
    numeros("acompte").length
      ? tx.select({ numero: facturesDAcompte.numero, cle: facturesDAcompte.pdfStorageKey }).from(facturesDAcompte).where(inArray(facturesDAcompte.numero, numeros("acompte")))
      : [],
  ]);
  const cle = {
    facture: new Map(lesFactures.map((f) => [f.numero, f.cle])),
    avoir: new Map(lesAvoirs.map((a) => [a.numero, a.cle])),
    acompte: new Map(lesAcomptes.map((a) => [a.numero, a.cle])),
  };
  return ventes.map((v) => ({ genre: v.genre, numero: v.numero, cle: cle[v.genre].get(v.numero) ?? null }));
}
