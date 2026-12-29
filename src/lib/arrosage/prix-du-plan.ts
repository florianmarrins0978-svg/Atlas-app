import { normaliserPourRecherche } from "../recherche-client";
import { auMetreLineaire, type CoutDAchat } from "../prix-achat";
import type { TableDePrix } from "./prix-de-la-liste";
import { jourNumerique } from "../jour";

/**
 * LES PRIX DES FOURNISSEURS SUR LE PLAN — sa planche du 18 octobre 2026
 * (`appli/arrosage-prix-fournisseurs.html`, validée) : *« il me met à chaque
 * fois les prix à côté des pièces. Le jour où je fais mon plan, il me fait un
 * montant total, à titre indicatif parce que les prix peuvent changer »*, puis
 * le 19 au soir : *« à droite, il y ait le prix, et en dessous un total »*.
 * La colonne et le total sont ceux de la liste (`prix-de-la-liste.ts`) ; ici
 * se décide seulement quel prix va à quelle pièce.
 *
 * **Ce sont des PRIX D'ACHAT**, ceux de Réglages, Fournisseurs et partenaires,
 * sans marge : le total dit ce que le matériel lui coûtera, pas ce qu'il le
 * vendra.
 *
 * **Une pièce prend un prix par sa RÉFÉRENCE**, imprimée sur le devis du
 * fournisseur ; à défaut, par un nom identique au caractère près (accents et
 * majuscules mis à part). Jamais par un nom voisin : deux raccords qui se
 * ressemblent n'ont pas le même prix, et un réseau enterré se chiffre juste ou
 * pas du tout (`.claude/rules/arrosage.md`).
 */

export type PrixAchatDuFournisseur = {
  societeId: string;
  societeNom: string;
  reference: string | null;
  nom: string;
  /**
   * Ce que la pièce lui coûte (`coutDAchat`) : le hors taxes s'il récupère la
   * TVA, en franchise ce qu'il paie ; `null`, en franchise, quand la TVA du
   * prix est à donner.
   */
  cout: CoutDAchat | null;
  /** « m » : un prix au mètre, qui ne vaut que pour une longueur. */
  unite: string;
  /** AAAA-MM-JJ. */
  releveLe: string;
};

export type PieceDuPlan = { ref: string; nom: string; q: number; u: string; reference: string | null };

export type FournisseurDuPlan = {
  id: string;
  nom: string;
  /** Le prix unitaire de chaque pièce du plan qu'il vend, par clé du catalogue. */
  prix: Record<string, { cout: CoutDAchat | null; releveLe: string }>;
};

const refPropre = (r: string | null | undefined) => (r ?? "").toUpperCase().replace(/[\s.\-_/]/g, "");

/** Les prix de chaque fournisseur pour les pièces de CE plan. Le plus récent relevé l'emporte. */
export function prixDesFournisseurs(
  pieces: readonly PieceDuPlan[],
  achats: readonly PrixAchatDuFournisseur[],
  fournisseurs: readonly { id: string; nom: string }[]
): FournisseurDuPlan[] {
  return fournisseurs.map((f) => {
    const siens = achats.filter((a) => a.societeId === f.id);
    const prix: FournisseurDuPlan["prix"] = {};
    for (const p of pieces) {
      const parRef = refPropre(p.reference);
      const nom = normaliserPourRecherche(p.nom);
      // Un prix au mètre ne vaut que pour une longueur, et un prix à la pièce
      // jamais pour des mètres : une couronne n'est pas un mètre de tube.
      const trouves = siens.filter(
        (a) =>
          auMetreLineaire(a.unite) === (p.u === "ml") &&
          (parRef && refPropre(a.reference) ? refPropre(a.reference) === parRef : normaliserPourRecherche(a.nom) === nom)
      );
      const recent = trouves.reduce<PrixAchatDuFournisseur | null>((m, a) => (m === null || a.releveLe > m.releveLe ? a : m), null);
      if (recent) prix[p.ref] = { cout: recent.cout, releveLe: recent.releveLe };
    }
    return { id: f.id, nom: f.nom, prix };
  });
}

/**
 * La table que la liste du plan lit (`prix-de-la-liste.ts`, sa colonne et son
 * total) : **les prix d'UN fournisseur, celui de la pastille**. Jamais « le
 * moins cher » de plusieurs : sa règle du 20 octobre 2026, *« savoir de qui
 * viennent les prix, que je ne me fasse pas avoir »*. Une pièce qu'il ne vend
 * pas n'y est pas, et la liste dit « pas de prix chez » lui.
 */
export function lesPrixDe(f: FournisseurDuPlan): TableDePrix {
  const table: TableDePrix = {};
  for (const [ref, x] of Object.entries(f.prix)) {
    // Sa TVA à donner, en franchise : ce qu'il paiera n'est pas connu, la
    // pièce ne compte pas au total, et sa ligne le dit (`sansPrixEnMots`).
    if (x.cout === null) continue;
    const p = Number(x.cout.montant);
    if (Number.isFinite(p)) table[ref] = p;
  }
  return table;
}

const unitaire = (montant: string) =>
  `${Number(montant).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

/** « Aqua Plus, 12,40 € pièce, devis du 12/10/2026 » : sous le prix d'une ligne. */
export function sousLePrix(fournisseur: string, montant: string, u: string, releveLe: string): string {
  return `${fournisseur}, ${unitaire(montant)} ${u === "ml" ? "le m" : "pièce"}, devis du ${jourNumerique(releveLe)}`;
}

/** À droite d'une pièce qu'il ne chiffre pas : pas de prix chez lui, ou sa TVA à donner. */
export function sansPrixEnMots(fournisseur: string, unitaire: { cout: CoutDAchat | null } | undefined): string {
  return unitaire && unitaire.cout === null ? `TVA à donner chez ${fournisseur}` : `pas de prix chez ${fournisseur}`;
}

/**
 * Au-dessus du total : sur quoi il est compté. Ses prix disent ce qu'il paie
 * (`coutDAchat`) : le hors taxes s'il récupère la TVA, sinon TVA comprise.
 * Sans prix, rien n'est compté, et « hors taxes » reste.
 */
export function baseDuTotal(f: FournisseurDuPlan | undefined): string {
  const enFranchise = f !== undefined && Object.values(f.prix).some((x) => x.cout !== null && x.cout.taxe !== "HT");
  return enFranchise ? "Total indicatif, TVA comprise" : "Total indicatif, hors taxes";
}

/**
 * Sous le total : la date de ses prix. **La plus ancienne** quand ils viennent
 * de plusieurs devis, puisque c'est elle qui a pu changer le plus.
 */
export function datesDesPrix(f: FournisseurDuPlan): string {
  const dates = Object.values(f.prix).map((x) => x.releveLe).sort();
  return dates.length ? `Prix ${f.nom} du ${jourNumerique(dates[0])}. Ils ont pu changer.` : "Aucun prix encore.";
}
