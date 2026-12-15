import Decimal from "decimal.js";
import { NATURES_PAR_DEFAUT } from "./grille-prix";
import { natureDuLibelle } from "./natures-prestation";
import { normaliserPourRecherche } from "./recherche-client";
import { auJourParHomme } from "./tarif-main-oeuvre";

// **Une tâche qu'elle ne connaît pas devient un tarif — sa demande du
// 15 décembre 2026.**
//
// *« Je fais un devis, pose de pavé, et je mets 50 € du mètre carré. Ça serait
// bien qu'elle crée des catégories à chaque fois. À chaque fois qu'il y a une
// tâche qu'elle ne connaît pas, elle crée une catégorie avec un prix. »*
//
// **La catégorie est un tarif de « Mes tarifs »**, et rien d'autre. Le chiffrage
// sait déjà reprendre un tarif dont le nom répond à la ligne, et le multiplier
// par la quantité quand l'unité est la sienne (`prixDUneLigneDictee`). Une
// seconde mémoire des prix à côté des tarifs serait une seconde règle pour la
// même question (`CLAUDE.md` §3) : il ne manquait que de la remplir.
//
// **Ce que le devis apprend, et ce qu'il ne touche pas :**
//
// | un tarif du même nom posé par lui | rien : sa décision l'emporte sur une observation |
// | un tarif du même nom né d'un devis | son dernier prix écrit |
// | un tarif du même nom qu'il a retiré | rien : il ne revient pas dans son dos |
// | aucun tarif de ce nom | un tarif neuf, au prix de la ligne et à son unité |
//
// **Ce qui a déjà sa mémoire n'en prend pas une seconde** : un travail à grille
// (abattage, fente, souche, grumes, haie) s'apprend dans sa grille
// (`apprendre-grille.ts`) ; la main d'œuvre a son tarif au jour et par homme ;
// une ligne chiffrée par un prix d'achat suit son fournisseur (un tarif
// figerait le prix d'achat d'aujourd'hui devant celui de demain) ; un forfait
// de plusieurs lignes, une ligne qui vend plusieurs travaux portent le prix
// d'un ensemble, pas d'une tâche.

/** Ce que le devis sait de la ligne où il vient d'écrire. */
export type LigneDuDevis = {
  libelle: string;
  quantite: string;
  unite: string | null;
  prixUnitaire: string;
  montant: string;
  mainDoeuvre: boolean;
  achatRetenu: string | null;
  lignesDuForfait: unknown;
};

/** Un tarif de l'entreprise, retirés compris : un tarif retiré ne revient pas. */
export type TarifConnu = {
  id: string;
  intitule: string;
  prix: string;
  unite: string | null;
  /** `devis` : né d'un devis. `null` : posé par lui, ou d'avant (migration 0233). */
  origine: "devis" | null;
  retire: boolean;
};

export type Apprentissage =
  | { geste: "creer"; intitule: string; prix: string; unite: string | null }
  | { geste: "corriger"; tarifId: string; prix: string; unite: string | null }
  | { geste: "rien"; raison: string };

/** Les travaux qui ont leur grille : ils s'y apprennent. */
const AVEC_GRILLE = new Set(NATURES_PAR_DEFAUT.map((n) => n.cle));

/** Au-delà, c'est une phrase de devis, pas le nom d'une tâche qui reviendra. */
const NOM_MAX = 60;

/**
 * Le nom de la tâche, tel qu'un tarif le porte : la quantité recollée au
 * libellé (« Pose de pavé (30 m²) ») n'en fait pas partie.
 */
export function intituleDeLaLigne(libelle: string): string {
  return libelle
    .replace(/\s*\([^()]*\d[^()]*\)\s*$/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

function estMainDOeuvre(nom: string, unite: string | null): boolean {
  if (auJourParHomme(unite)) return true;
  const n = normaliserPourRecherche(nom).replace(/œ/g, "oe");
  return /\bmains? d ?oeuvre\b/.test(n);
}

function positif(valeur: string): Decimal | null {
  try {
    const d = new Decimal(valeur);
    return d.isFinite() && d.greaterThan(0) ? d : null;
  } catch {
    return null;
  }
}

/** Le prix et l'unité d'un tarif, lus sur la ligne : le prix de L'UNITÉ, jamais le total. */
function prixALUnite(ligne: LigneDuDevis): { prix: string; unite: string | null } | null {
  const montant = positif(ligne.montant);
  const quantite = positif(ligne.quantite);
  if (!montant || !quantite) return null;
  const unitaire = positif(ligne.prixUnitaire) ?? montant.div(quantite);
  const unite = ligne.unite?.trim() || null;
  if (unite) return { prix: unitaire.toFixed(2), unite };
  // Une seule chose, sans unité : un forfait.
  if (quantite.equals(1)) return { prix: montant.toFixed(2), unite: null };
  // Des choses comptées, sans unité dite (« 5 arbustes ») : un forfait du
  // total reviendrait tel quel sur un chantier de deux. Le tarif est à l'unité.
  return { prix: unitaire.toFixed(2), unite: "unité" };
}

/**
 * La mesure qui décompose le prix : celle de la ligne, ou, quand la ligne
 * s'écrit au forfait, celle du seul travail qu'elle vend.
 *
 * **1 000 € pour une allée de 30 m² ne se range pas en forfait** (15 décembre
 * 2026). La ligne reste au forfait parce que 30 ne divise pas 1 000 au centime
 * (`auTauxSiJuste`) ; le tarif, lui, vendrait 1 000 € la prochaine allée de
 * 80 m². Il naît au m², son prix divisé par sa surface.
 */
function laMesure(ligne: LigneDuDevis, travaux: readonly TravailVendu[]): LigneDuDevis {
  const auForfait = !ligne.unite?.trim() && positif(ligne.quantite)?.equals(1);
  const seul = travaux.length === 1 ? travaux[0] : null;
  if (!auForfait || !seul?.quantite || !positif(seul.quantite) || !seul.unite?.trim()) return ligne;
  return { ...ligne, quantite: seul.quantite, unite: seul.unite.trim(), prixUnitaire: "0" };
}

/** Ce que la base sait d'un travail vendu par la ligne (migration 0069). */
type TravailVendu = { nature?: string | null; quantite?: string | null; unite?: string | null };

/**
 * Ce qu'un prix écrit sur une ligne du devis fait à ses tarifs.
 *
 * `travaux` : ce que la ligne vend (migration 0069), vide pour une ligne qu'il
 * a ajoutée à la main sur le devis, qui est justement le cas de sa pose de
 * pavé.
 */
export function tarifDepuisLaLigne(
  ligne: LigneDuDevis,
  travaux: readonly TravailVendu[],
  tarifs: readonly TarifConnu[]
): Apprentissage {
  if (ligne.mainDoeuvre) return { geste: "rien", raison: "ligne de main d'œuvre" };
  if (ligne.achatRetenu) return { geste: "rien", raison: "chiffrée par un prix d'achat" };
  if (ligne.lignesDuForfait) return { geste: "rien", raison: "forfait de plusieurs lignes" };
  if (travaux.length > 1) return { geste: "rien", raison: "plusieurs travaux sur la ligne" };
  if (/\n/.test(ligne.libelle.trim())) return { geste: "rien", raison: "libellé en liste" };

  const intitule = intituleDeLaLigne(ligne.libelle);
  if (intitule.length < 3 || intitule.length > NOM_MAX) return { geste: "rien", raison: "nom de tâche illisible" };

  const nature = travaux[0]?.nature ?? natureDuLibelle(intitule, ligne.unite);
  if (nature && AVEC_GRILLE.has(nature)) return { geste: "rien", raison: "apprise dans sa grille" };
  if (estMainDOeuvre(intitule, ligne.unite)) return { geste: "rien", raison: "main d'œuvre" };

  const lu = prixALUnite(laMesure(ligne, travaux));
  if (!lu) return { geste: "rien", raison: "pas de prix" };

  const nom = normaliserPourRecherche(intitule);
  const memes = tarifs.filter((t) => normaliserPourRecherche(t.intitule) === nom);
  if (memes.some((t) => !t.retire && t.origine !== "devis")) return { geste: "rien", raison: "son tarif" };
  const appris = memes.find((t) => !t.retire && t.origine === "devis");
  if (appris) {
    const memeUnite = normaliserPourRecherche(appris.unite ?? "") === normaliserPourRecherche(lu.unite ?? "");
    if (memeUnite && new Decimal(appris.prix).equals(lu.prix)) return { geste: "rien", raison: "déjà ce prix" };
    return { geste: "corriger", tarifId: appris.id, ...lu };
  }
  if (memes.length > 0) return { geste: "rien", raison: "tarif retiré" };
  return { geste: "creer", intitule, ...lu };
}
