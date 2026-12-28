import { and, eq, inArray } from "drizzle-orm";
import { avoirs, chantiers, factures, facturesDAcompte } from "../db/schema";
import type { CategoriePiece } from "@/lib/tva-par-taux";
import { methodeDeLAcompte } from "@/lib/methode-des-taux";
import { clientDuDossier, enCentimes, reglementsEtAcomptesDuDossier, type FactureDuDossier, type MouvementDeCaisse, type PartDeTaux, type ReglementDuDossier } from "@/lib/dossier-du-comptable";
import { avantLeDossier, dansLeDossier, type FenetreDuDossier } from "@/lib/pour-mon-comptable";
import { lireAcomptesAvantLaFacture, lireFacturesAvecPaiements, lireFacturesEtAcomptes } from "./paiements-facture";
import type { DbOrTx } from "../db/client";
import type { GenreDeVente } from "@/lib/acces-comptable";
import type { VenteDuZip } from "@/lib/zip-du-dossier";

/**
 * Les factures que le registre des ventes du dossier lit : celles du dossier,
 * celles qu'un client a payées pendant, celles qu'un avoir du dossier
 * corrige, et celles que paie une ligne de la banque du dossier. « Du
 * dossier » se lit dans `dansLeDossier`, saisies tardives comprises.
 *
 * **La TVA par taux est celle de l'émission**, lue par la lecture des factures
 * elle-même (`tauxDesFactures`, `avoirsDesFactures`), la même que le relevé
 * de TVA : une seconde façon de ventiler finirait par imprimer dans le dossier
 * une autre TVA que sur la facture.
 *
 * Dans une transaction dont l'entreprise est DÉJÀ posée : le dossier qu'il arrête, et celui que son comptable regarde en cours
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

  const chantiersLus = await tx
    .select({ id: factures.id, chantier: chantiers.nom })
    .from(factures)
    .leftJoin(chantiers, eq(chantiers.id, factures.chantierId))
    .where(inArray(factures.id, ids));
  const chantierDe = new Map(chantiersLus.map((p) => [p.id, p.chantier]));
  const enParts = (c: readonly CategoriePiece[]): PartDeTaux[] => c.map((x) => ({ taux: x.taux, ht: enCentimes(x.ht), tva: enCentimes(x.tva) }));

  return utiles.map((f): FactureDuDossier => {
    return {
      numero: f.numeroCommercial,
      date: f.dateEmission,
      emiseLe: f.emiseLe,
      client: clientDuDossier(f.clientNom),
      chantier: chantierDe.get(f.id) ?? null,
      parTaux: enParts(f.taux.categories),
      methode: f.taux.methode,
      ht: enCentimes(f.totalHt),
      tva: enCentimes(f.totalTva),
      ttc: enCentimes(f.totalTtc),
      categorie: f.categorie,
      avoirs: f.avoirs.map((a) => ({ numero: a.numero, date: a.date, saisiLe: a.saisiLe, parTaux: enParts(a.parTaux), ht: enCentimes(a.ht), tva: enCentimes(a.tva), ttc: enCentimes(a.ttc) })),
      // Le moyen dit par quel compte le paiement entre (`cleDuMoyen`).
      paiements: f.paiements.map((p) => ({
        id: p.id,
        date: p.date,
        saisiLe: p.saisiLe,
        montant: enCentimes(p.montant),
        moyen: p.moyen,
        numero: p.numero,
        figees: p.figees,
        methodeFigee: p.tvaDeLAcompte === null ? null : methodeDeLAcompte(p.tvaDeLAcompte),
      })),
    };
  });
}

/**
 * Les espèces reçues AVANT le dossier, toutes factures confondues, chacune à
 * son jour et à sa saisie : la caisse d'avant lui se refait dossier par
 * dossier (`caisseAvant`), et c'est la saisie qui dit lequel l'a écrite.
 * Celles notées après l'arrêt d'avant sont du dossier (`avantLeDossier`).
 */
export async function lireEspecesRecuesAvant(tx: DbOrTx, fenetre: FenetreDuDossier): Promise<(MouvementDeCaisse & { saisiLe: Date })[]> {
  // Les acomptes que leur facture n'a pas encore repris sont dans la caisse
  // dès leur saisie (migration 0255), comme le dossier qui les a écrits.
  const { factures, acomptes } = await lireFacturesEtAcomptes(tx);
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
