import { montantSaisi, TVA_SOUS_LE_TOTAL, type RegleDeLaTva } from "./achat-tva";
import { categoriesDuSens, estCleCompta, lireIntitule, lireNumeroDeCompte, tvaDe, type CleCompta } from "./categories-comptables";
import type { Justification } from "./pour-mon-comptable";
import type { EtatEcrit } from "./rectifications";
import { nomDeLaSociete } from "./prix-achat";

/**
 * CE QUE SA COMPTABLE CORRIGE D'UN APPUI, ligne par ligne (sa demande du
 * 23 décembre 2026 ; planche « la comptable corrige », ses choix A et A). Son
 * écran pose un crayon sur ce que ces règles rendent, et le serveur refuse par
 * les mêmes ce que l'écran ne montre pas.
 *
 * **Le montant d'une ligne de banque ne se touche pas** : c'est l'argent passé.
 * Une facture émise par Cause non plus : elle se corrige par un avoir.
 */

/** Ce que ces règles lisent d'une ligne. */
export type LigneACorriger = {
  origine: "banque" | "ticket";
  sens: "entree" | "sortie";
  montant: string;
  contrepartie: string | null;
  justification: Justification | null;
  ticket: { fournisseur: string; totalTtc: string | null; tvaDeductible: string; tvaAutoliquidee: string | null; regleTva: RegleDeLaTva } | null;
};

/** Les cases du montant : le total de la pièce s'il se corrige, sa TVA si elle compte, et comment elle suit le total. */
export type MontantACorriger = { total: number | null; tva: number | null; regle: RegleDeLaTva | null };

export type CeQuiSeCorrige = {
  fournisseur: string | null;
  montant: MontantACorriger | null;
  categorie: boolean;
  compte: boolean;
  /** « Toujours pour Garage du Pont » : le nom que ses prochains tickets porteront, s'il y en a un. */
  toujoursPour: string | null;
};

const RIEN: CeQuiSeCorrige = { fournisseur: null, montant: null, categorie: false, compte: false, toujoursPour: null };

/** `aJustifier` : une ligne arrêtée qui a perdu sa pièce attend au 471, rien ne s'y range. */
export function ceQuiSeCorrige(l: LigneACorriger, e: Pick<EtatEcrit, "cle" | "tva">, x: { franchise: boolean; aJustifier: boolean }): CeQuiSeCorrige {
  // Le paiement d'un achat écrit dans un autre dossier : c'est là qu'il se corrige.
  if (e.cle === "fournisseurs") return RIEN;
  const range = categoriesDuSens(l.sens).includes(e.cle) && !x.aJustifier;
  return {
    fournisseur: l.justification === "ticket" ? (l.ticket?.fournisseur ?? null) : null,
    montant: montantACorriger(l, e, x.franchise),
    categorie: range,
    compte: !x.aJustifier,
    toujoursPour: range ? (l.ticket?.fournisseur ?? l.contrepartie) : null,
  };
}

function montantACorriger(l: LigneACorriger, e: Pick<EtatEcrit, "cle" | "tva">, franchise: boolean): MontantACorriger | null {
  const tvaCompte = !franchise && tvaDe(e.cle) !== null;
  if (l.justification === "ticket" && l.ticket) {
    const total = l.ticket.totalTtc === null ? null : Number(l.ticket.totalTtc);
    const tva = tvaCompte && l.ticket.tvaAutoliquidee === null ? Number(l.ticket.tvaDeductible) : null;
    // Payé par la banque au même montant, son total est le bon.
    const totalSur = l.origine === "banque" && total !== null && total === Number(l.montant);
    if (totalSur) return tva === null ? null : { total: null, tva, regle: null };
    return { total: total ?? Number(l.montant), tva, regle: l.ticket.regleTva };
  }
  const facture = l.sens === "sortie" && (l.justification === "facture" || l.justification === "facture_hors_atlas");
  return facture && tvaCompte ? { total: null, tva: e.tva / 100, regle: null } : null;
}

/** Ce que son écran demande. Les cases du montant voyagent en texte : elles se lisent avec la ligne sous les yeux (`lireLeMontant`). */
export type CorrectionDemandee =
  | { quoi: "montant"; total: string; tva: string }
  | { quoi: "fournisseur"; nom: string }
  | { quoi: "categorie"; cle: CleCompta; toujours: boolean }
  | { quoi: "compte"; numero: string; intitule: string | null }
  | { quoi: "remettre" };

type Lue<T> = { ok: true; valeur: T } | { ok: false; raison: string };

const MONTANT_ILLISIBLE = "Un montant se lit en euros, 48,00.";

/** Les deux cases du montant, celles que la ligne montre (`MontantACorriger`) : la même lecture sous la case et au serveur. */
export function lireLeMontant(cases: { total: string; tva: string }, m: MontantACorriger, montantDeLaLigne: string): Lue<{ total: number | null; tva: number | null }> {
  const total = m.total === null ? null : montantSaisi(cases.total);
  if (m.total !== null && !total) return { ok: false, raison: MONTANT_ILLISIBLE };
  const tva = m.tva === null ? null : cases.tva.trim() === "" ? 0 : montantSaisi(cases.tva);
  if (m.tva !== null && tva === null) return { ok: false, raison: MONTANT_ILLISIBLE };
  if (tva !== null && tva >= (total ?? Number(montantDeLaLigne))) return { ok: false, raison: TVA_SOUS_LE_TOTAL };
  return { ok: true, valeur: { total, tva } };
}

/** Le nom d'un fournisseur, tel qu'il se range : la règle de ses fournisseurs (`nomDeLaSociete`). */
export function lireLeFournisseur(brut: string): Lue<string> {
  const nom = nomDeLaSociete(brut);
  return nom ? { ok: true, valeur: nom } : { ok: false, raison: "Un ticket garde un fournisseur." };
}

const ILLISIBLE = { ok: false, raison: "Cette correction n'est pas lisible." } as const;

/** Ce que le navigateur envoie, relu avant d'ouvrir aucune porte. Ce que CETTE ligne permet se décide derrière elle. */
export function lireLaCorrection(brut: unknown): Lue<CorrectionDemandee> {
  if (!brut || typeof brut !== "object") return ILLISIBLE;
  const b = brut as Record<string, unknown>;
  switch (b.quoi) {
    case "montant":
      return typeof b.total === "string" && typeof b.tva === "string" ? { ok: true, valeur: { quoi: "montant", total: b.total, tva: b.tva } } : ILLISIBLE;
    case "fournisseur": {
      const lu = lireLeFournisseur(typeof b.nom === "string" ? b.nom : "");
      return lu.ok ? { ok: true, valeur: { quoi: "fournisseur", nom: lu.valeur } } : lu;
    }
    case "categorie":
      return estCleCompta(b.cle) ? { ok: true, valeur: { quoi: "categorie", cle: b.cle, toujours: b.toujours === true } } : ILLISIBLE;
    case "compte": {
      const lu = lireNumeroDeCompte(b.numero);
      return lu.ok ? { ok: true, valeur: { quoi: "compte", numero: lu.numero, intitule: lireIntitule(b.intitule) } } : lu;
    }
    case "remettre":
      return { ok: true, valeur: { quoi: "remettre" } };
    default:
      return ILLISIBLE;
  }
}

/** « Matériaux et plants, 601 » : la catégorie d'une ligne et son numéro, dans la liste comme sur sa carte. */
export const rangementEnMots = (e: { nom: string; compte: string }): string => `${e.nom}, ${e.compte}`;

/** « Corrigée : 48,00 € au lieu de 148,00 €, TVA 8,00 € au lieu de 24,67 €. » `par` : «  par Atelier Roux », quand ce n'est pas elle qui lit. */
export const correctionEnMots = (mots: readonly string[], par = ""): string => `Corrigée${par} : ${mots.join(", ")}.`;
