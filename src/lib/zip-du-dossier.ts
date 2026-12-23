import { RANGEES_EN_COURS, type FormeDuDossier, type GenreDeVente, type RangeeEnCours } from "@/lib/acces-comptable";
import { nomDeLExcel } from "@/lib/excel-du-dossier";
import { moisEntier, nomDuFec } from "@/lib/fec-import";
import { moisDuJour } from "@/lib/jour";
import { enTirets } from "@/lib/nom-sauvegarde";
import { fournisseurDeLaPiece, type PieceDeLaLigne } from "@/lib/pour-mon-comptable";
import { cheminLibre, extensionDeLaCle, nomSur } from "@/lib/rangement-sauvegarde";
import type { AchatDAilleurs } from "@/lib/achats-par-la-piece";

/**
 * UN DOSSIER ARRÊTÉ EN UN .ZIP, CHEZ LA COMPTABLE.
 *
 * Sa planche du 8 décembre 2026 (`appli/soignee/comptable-acces.html`,
 * « Tout le mois, rangé ») : le dossier entier, rangé dans les dossiers de
 * l'écran (Ventes, Achats et frais, Banque), l'Excel et le FEC à part dans
 * « Pour votre logiciel ». Chaque pièce y porte le nom de sa planche :
 * « facture-2026-0012.pdf », « ticket-2026-11-03-leroy-merlin.jpg ».
 *
 * Règles pures, à part de `acces-comptable.ts` : celui-là part dans le
 * navigateur (la recherche), et le nom du FEC et de l'Excel n'a rien à y
 * faire. Le dépôt lit les clés (`zipPourLeComptable`), la route lit les
 * fichiers et les range où ceci le dit.
 */

/** Le dossier du .zip où vont l'Excel et le FEC. */
export const POUR_VOTRE_LOGICIEL = "Pour votre logiciel";

/** Un fichier du .zip, et la clé d'où il se lit. `null` : la pièce est au dossier sans son fichier, et le .zip le dit. */
export type FichierDuZip = { chemin: string; cle: string | null };

/** Une vente du dossier, et la clé de son PDF. */
export type VenteDuZip = { genre: GenreDeVente; numero: string; cle: string | null };

/** Le nom du PDF d'une vente dans le .zip : « facture-… », « avoir-… », « facture-d-acompte-… ». */
const PREFIXE_DE_LA_VENTE: Record<GenreDeVente, string> = { facture: "facture", avoir: "avoir", acompte: "facture-d-acompte" };

/**
 * Une ligne du relevé qui porte une pièce (`pieceDeLaLigne`), et la clé de son
 * fichier. `achatDAilleurs` : elle paie un ticket écrit dans un dossier d'avant.
 */
export type LigneDuZip = PieceDeLaLigne & { jour: string; libelle: string; contrepartie: string | null; cle: string; achatDAilleurs: AchatDAilleurs };

/** Ce qu'un dossier garde de son arrêt. */
export type DossierRange = { du: string; au: string; fichierCle: string; excelCle: string | null; fecCle: string | null };

/**
 * Les trois fichiers d'un dossier arrêté, et leurs noms : les mêmes, qu'elle
 * les prenne un à un ou dans le .zip. Un dossier rangé avant le 24 novembre
 * 2026 n'a que son PDF, et la clé des deux autres vaut `null`.
 */
export function fichiersDuDossierArrete(d: DossierRange, siret: string | null): Record<FormeDuDossier, { cle: string | null; nom: string }> {
  const fec = nomDuFec(siret, d.du, d.au);
  return {
    pdf: { cle: d.fichierCle, nom: `Dossier justifié du ${d.du} au ${d.au}.pdf` },
    excel: { cle: d.excelCle, nom: nomDeLExcel(fec) },
    fec: { cle: d.fecCle, nom: fec },
  };
}

/**
 * « Eden Nature, novembre 2026.zip », le nom de sa planche ; un dossier qui
 * n'est pas un mois entier se nomme par ses jours, comme son PDF. Le même
 * pour le bouton et pour la route.
 */
export function nomDuZip(entreprise: string, d: { du: string; au: string }): string {
  const mois = moisEntier(d.du, d.au);
  const periode = mois ? `${moisDuJour(d.du)} ${mois.slice(0, 4)}` : `du ${d.du} au ${d.au}`;
  return `${nomSur(entreprise) || "Dossier"}, ${periode}.zip`;
}

const nomDeLaRangee = (cle: RangeeEnCours) => RANGEES_EN_COURS.find((r) => r.cle === cle)!.nom;

/**
 * Le nom d'une pièce du relevé : ce qu'elle est, son jour, qui l'a faite.
 * Une facture faite hors de Cause est une vente : elle ne se dit pas
 * « reçue ». La facture d'un fournisseur entrée par sa pièce (0248) est
 * rangée comme un ticket, et reçue comme une facture. Celle d'un dossier
 * d'avant, payée dans celui-ci, se dit « payée » : son achat n'est pas d'ici.
 */
function nomDeLaPieceDuReleve(l: LigneDuZip): string {
  const ticket = l.justification === "ticket" && !l.ticket?.facture;
  const genre =
    l.achatDAilleurs ? (ticket ? "ticket-paye" : "facture-payee") : ticket ? "ticket" : l.sens === "entree" && l.justification === "facture_hors_atlas" ? "facture-hors-cause" : "facture-recue";
  const tiers = enTirets(fournisseurDeLaPiece(l) || l.contrepartie || l.libelle);
  return `${[genre, l.jour, tiers].filter(Boolean).join("-")}${extensionDeLaCle(l.cle)}`;
}

/**
 * Tout ce que le .zip emporte, dans l'ordre de l'écran. **Les ventes** : les
 * factures et les avoirs du dossier (son registre), puis les factures faites
 * hors de Cause, qui entrent à la banque. **Les achats et frais** : chaque
 * pièce d'une ligne qui sort, et celle d'un achat d'un dossier d'avant que
 * celui-ci paie (sa demande du 23 décembre 2026 : *« il faut remettre le
 * justificatif et la facture à côté pour qu'on sache ce que c'est »*). Une
 * ligne qui ne fait que rapprocher un paiement déjà écrit n'en remet pas.
 * **La banque** : le dossier justifié, qui la
 * porte ligne à ligne. Une ligne sans pièce n'a rien à emporter.
 *
 * Deux fichiers qui tomberaient sur le même nom (deux tickets du même jour
 * chez le même fournisseur) sont numérotés (`cheminLibre`).
 */
export function fichiersDuZip(a: { ventes: readonly VenteDuZip[]; lignes: readonly LigneDuZip[]; dossier: DossierRange; siret: string | null }): FichierDuZip[] {
  const arrete = fichiersDuDossierArrete(a.dossier, a.siret);
  const ranges: { dossier: string; nom: string; cle: string | null }[] = [
    ...a.ventes.map((v) => ({ dossier: nomDeLaRangee("ventes"), nom: `${PREFIXE_DE_LA_VENTE[v.genre]}-${nomSur(v.numero)}.pdf`, cle: v.cle })),
    ...a.lignes.filter((l) => l.sens === "entree").map((l) => ({ dossier: nomDeLaRangee("ventes"), nom: nomDeLaPieceDuReleve(l), cle: l.cle })),
    ...a.lignes.filter((l) => l.sens === "sortie" && l.achatDAilleurs !== "deja-paye").map((l) => ({ dossier: nomDeLaRangee("achats"), nom: nomDeLaPieceDuReleve(l), cle: l.cle })),
    { dossier: nomDeLaRangee("banque"), ...arrete.pdf },
    ...[arrete.excel, arrete.fec].filter((f) => f.cle).map((f) => ({ dossier: POUR_VOTRE_LOGICIEL, ...f })),
  ];
  const pris = new Set<string>();
  return ranges.map(({ dossier, nom, cle }) => {
    const point = nom.lastIndexOf(".");
    const base = point > 0 ? nom.slice(0, point) : nom;
    const ext = point > 0 ? nom.slice(point) : "";
    return { chemin: cheminLibre(pris, dossier, base, ext), cle };
  });
}
