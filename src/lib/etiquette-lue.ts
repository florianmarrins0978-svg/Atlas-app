import { champDuModele, lireObjetJson } from "./json-du-modele";
import { montantLu } from "./import-tarifs";
import { jourNumerique } from "./jour";
import { nomDuPrix, referenceDuPrix, type RubriqueAchat } from "./prix-achat";
import type { LectureDuDevis } from "./devis-fournisseur-lu";

/**
 * L'ÉTIQUETTE D'UNE PLANTE, LUE EN PÉPINIÈRE — sa demande du 26 décembre 2026 :
 * *« intégrer un scan chez les fournisseurs pour qu'ils puissent passer en
 * pépinière, scanner les produits et que ça les intègre directement »*.
 *
 * **Son choix du 27 décembre 2026, « Je choisis la A »** (planche
 * `appli/soignee/prix-du-fournisseur.html`) : l'étiquette donne le nom, le pot,
 * la taille et la référence ; IL tape son prix. Son étiquette n'imprime que
 * « PV Public TTC », le prix de vente au public, pas ce qu'il paie : le poser
 * d'office serait inventer son prix d'achat (`CLAUDE.md` §4), et la case
 * s'ouvre vide. Depuis le 29 décembre 2026 il le prend d'un toucher, s'il le
 * veut (*« si jamais c'est le prix qu'on a envie d'afficher »*, `ARCHITECTURE.md`
 * §792) : son geste, ramené hors taxes à la TVA qu'il touche. Ni photo ni devis
 * ne se gardent (« ça me va », le 27 décembre).
 *
 * La relecture du texte du modèle vit ici, éprouvée sans clé
 * (`scripts/test-etiquette-lue.ts`) ; l'appel, dans
 * `src/server/ai/services/lire-etiquette.ts`.
 */

export type EtiquetteLue = {
  /** Le nom imprimé, variété comprise : « Photinia x fraseri 'Red Robin' ». */
  designation: string;
  /** Le contenant tel qu'il est imprimé : « C10L ». */
  contenant: string | null;
  /** La taille telle qu'elle est imprimée : « 080/100 ». */
  taille: string | null;
  /** Le code de l'article, ou le code-barres, tel qu'il est imprimé. */
  reference: string | null;
  /** Le prix de vente au public imprimé, toutes taxes : une note, jamais son prix. */
  prixPublicTtc: string | null;
};

/** Le texte du modèle, relu ; `null` quand aucun nom ne s'y lit : une étiquette sans nom ne se range nulle part. */
export function lireReponseEtiquette(texte: string): EtiquetteLue | null {
  const brut = lireObjetJson(texte);
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  const designation = champDuModele(o.designation, 120);
  if (!designation) return null;
  const prix = champDuModele(o.prix_public_ttc, 30);
  return {
    designation,
    contenant: champDuModele(o.contenant, 20),
    taille: champDuModele(o.taille, 20),
    reference: referenceDuPrix(o.reference),
    // Le prix se lit par la règle de tous les montants lus (`montantLu`) : zéro
    // ou un texte qui n'est pas un prix ne se montre pas.
    prixPublicTtc: prix === null ? null : montantLu(prix),
  };
}

/**
 * **Une étiquette de pépinière se scanne chez un fournisseur**, jamais chez un
 * partenaire : elle donne le prix d'une plante, qu'un sous-traitant ne vend
 * pas. Le bouton de la fiche et l'action la lisent ici, une fois.
 */
export function seScanneUneEtiquette(rubrique: RubriqueAchat): boolean {
  return rubrique === "fournisseur";
}

/**
 * **Une photo qui est une étiquette** (sa capture du 28 décembre 2026 : la
 * photo du photinia, prise dans sa photothèque, lue comme un devis et gardée ;
 * puis sa règle du même jour : *« Peu importe par quelle porte je passe »*).
 * La lecture du devis dit ce qu'elle est, quelle que soit la porte : chez un
 * fournisseur, une photo reconnue pour une étiquette se lit comme telle, et
 * rien ne se garde ; un devis photographié par « Scanner une étiquette » se
 * garde comme un devis. Un PDF reste un document : le lecteur d'étiquette lit
 * une photo.
 *
 * **Sans lecture qui dise ce qu'elle est, la porte le dit.** Une lecture le
 * dit quand elle y trouve une étiquette, une ligne à prendre ou des totaux ;
 * une lecture manquée, ou qui n'y trouve rien, ne dit rien : sans quoi, par le
 * scan, l'étiquette dépendrait du seul drapeau du modèle, et sans lui
 * redeviendrait un devis vide (la revue du 28 décembre 2026). Par le scan, il
 * visait une étiquette, et ce qui ne se lit pas se dit sans rien garder ; il en
 * scanne vingt à la file, et vingt devis vides se retireraient un à un. Par les
 * autres portes, le document se garde, comme tout fichier qu'il donne
 * (`deposerDevisRecuAction`).
 */
export function seLitCommeUneEtiquette(
  lecture: LectureDuDevis,
  nature: "photo" | "pdf" | "tableur",
  rubrique: RubriqueAchat,
  parLeScan: boolean
): boolean {
  if (!peutEtreUneEtiquette(nature, rubrique)) return false;
  if (!lecture.ok) return parLeScan;
  const { estUneEtiquette, lignes, totalHt, totalTtc } = lecture.devis;
  const ditCeQuElleEst = estUneEtiquette || lignes.length > 0 || totalHt !== null || totalTtc !== null;
  return ditCeQuElleEst ? estUneEtiquette : parLeScan;
}

/**
 * Seule une photo, chez un fournisseur, peut être une étiquette : le lecteur
 * d'étiquette lit une photo, et un partenaire ne vend pas de plantes.
 */
export function peutEtreUneEtiquette(nature: "photo" | "pdf" | "tableur", rubrique: RubriqueAchat): boolean {
  return nature === "photo" && seScanneUneEtiquette(rubrique);
}

/** Une plante se compte à la pièce : l'unité du prix d'une étiquette, à l'écran comme en base. */
export const UNITE_D_UNE_ETIQUETTE = "pièce";

/**
 * Le nom du prix dans sa fiche : l'étiquette telle qu'elle est imprimée, le
 * contenant et la taille compris. Deux tailles du même photinia sont deux prix,
 * comme un sac et une palette du même sable (`rapprocherDuPrix`).
 */
export function nomDeLEtiquette(e: EtiquetteLue): string | null {
  return nomDuPrix([e.designation, e.contenant, e.taille].filter(Boolean).join(" "));
}

/**
 * « C10L » se dit « Pot de 10 L » : le C d'un contenant en pépinière n'a pas
 * d'autre sens. Une autre écriture se montre telle qu'elle est imprimée.
 */
export function contenantEnMots(contenant: string): string {
  const litres = contenant.match(/^C?\s?(\d+(?:[.,]\d+)?)\s?L?$/i);
  return litres && /^c|l$/i.test(contenant.trim()) ? `Pot de ${litres[1].replace(".", ",")} L` : contenant;
}

/**
 * « 080/100 » se dit « 80 à 100 cm » : la hauteur d'un arbuste en pot. Une
 * circonférence d'arbre s'écrit avec de petits nombres (« 8/10 ») : sous
 * 20 cm, ou dans le désordre, la taille se montre telle qu'elle est imprimée,
 * plutôt que d'en deviner le sens.
 */
export function tailleEnMots(taille: string): string {
  const t = taille.match(/^0*(\d{2,3})\s*[/-]\s*0*(\d{2,3})\s*(cm)?$/i);
  if (!t) return taille;
  const [bas, haut] = [Number(t[1]), Number(t[2])];
  return bas >= 20 && bas < haut ? `${bas} à ${haut} cm` : taille;
}

/** « Pot de 10 L, 80 à 100 cm. Réf. 3760187452319 » ; `null` quand l'étiquette ne porte rien de plus que son nom. */
export function detailDeLEtiquette(e: EtiquetteLue): string | null {
  const morceaux = [mesuresDeLEtiquette(e), e.reference && `Réf. ${e.reference}`].filter(Boolean);
  return morceaux.length === 0 ? null : morceaux.join(". ");
}

/** « Pot de 10 L, 100 à 125 cm » ; rien de lu, `""`. */
function mesuresDeLEtiquette(e: EtiquetteLue): string {
  return [e.contenant && contenantEnMots(e.contenant), e.taille && tailleEnMots(e.taille)].filter(Boolean).join(", ");
}

/**
 * Ce qu'il a déposé depuis la liste, dit avant de demander chez qui elle entre
 * (sa planche du 28 décembre 2026) : « Étiquette lue : Photinia x fraseri
 * 'Red Robin', pot de 10 L, 100 à 125 cm. »
 */
export function etiquetteLueEnMots(e: EtiquetteLue): string {
  // « Pot de » ouvre la phrase sous le titre ; au milieu de celle-ci, il suit une virgule.
  return `Étiquette lue : ${[e.designation, mesuresDeLEtiquette(e).replace(/^Pot de /, "pot de ")].filter(Boolean).join(", ")}.`;
}

/** « Étiquette scannée le 27/12/2026, réf. 3760187452319 ». */
export function sourceDeLEtiquette(reference: string | null, jour: string): string {
  return `Étiquette scannée le ${jourNumerique(jour)}${reference ? `, réf. ${reference}` : ""}`;
}
