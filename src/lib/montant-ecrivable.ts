/**
 * UN MONTANT VENU DU MODÈLE PEUT-IL S'ÉCRIRE SUR UN DEVIS ?
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * **CE QUE CETTE FONCTION FERME** — lot de clôture, 29 août 2026.
 *
 * Sur le chemin de l'assistant, une ligne de prix sans `tarifId` prend son
 * montant **directement dans ce que le modèle a rendu**, et l'écrit. Le
 * commentaire qui tenait cette place affirmait le contraire — *« le montant
 * côté proposition n'est utilisé QUE pour les lignes calculées »* — et c'était
 * faux de ce chemin-là.
 *
 * La base refusait déjà le négatif (`CHECK (montant >= 0)`). Elle ne refusait
 * ni `NaN`, ni une chaîne ambiguë, ni un nombre à sept décimales, ni
 * 99 999 999,99 € — le plafond de `numeric(10,2)`, atteint sans jamais lever.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * **CE QU'ELLE NE FAIT PAS, ET C'EST DÉLIBÉRÉ : ELLE N'INVENTE AUCUN PLAFOND
 * MÉTIER.**
 *
 * Refuser « au-dessus de 10 000 € » serait une règle qu'aucun artisan n'a
 * posée : un chantier de terrassement dépasse ce chiffre, un contrat
 * d'entretien annuel aussi. Une borne inventée refuserait du travail réel, et
 * l'on apprendrait à la contourner.
 *
 * Ce qui est borné ici est **factuel**, et rien d'autre :
 *
 * | Refusé | Pourquoi ce n'est pas un choix de notre part |
 * |---|---|
 * | ce qui n'est pas un nombre | `NaN` et `Infinity` ne sont pas des montants |
 * | le négatif | la base le refuse déjà, on le dit mieux |
 * | plus de deux décimales | l'euro n'en a pas trois ; la colonne les tronquerait en silence |
 * | au-delà de `numeric(10,2)` | **la colonne ne peut pas le contenir.** PostgreSQL lèverait, et le message accuserait « une modification impossible » au lieu de nommer le montant |
 *
 * **La borne haute n'est donc pas un jugement sur le métier**, c'est la
 * capacité réelle de la colonne. Un vrai plafond métier — « au-dessus de tant,
 * je veux confirmer » — reste une décision du patron, et elle est inscrite
 * comme telle dans le rapport de clôture.
 */

import Decimal from "decimal.js";
import { chiffreCanonique } from "./chiffre-saisi";

/** Ce que `numeric(10,2)` peut contenir : huit chiffres avant la virgule. */
export const MONTANT_MAXIMAL = 99_999_999.99;

export type MontantVerifie =
  | { ok: true; montant: string }
  | { ok: false; raison: string };

/**
 * Lit un montant rendu par le modèle, et refuse ce qui ne peut pas s'écrire.
 *
 * **Le refus NOMME le montant en cause.** Un « cette modification n'a pas pu
 * être appliquée » envoie chercher une panne là où il s'agit d'une valeur — et
 * une erreur qui accuse à tort coûte plus cher que pas d'erreur du tout
 * (`AGENTS.md`).
 *
 * Rend une chaîne, parce que c'est ce que la colonne `numeric` attend : passer
 * par un `number` ferait perdre la précision décimale sur les grands montants.
 */
export function montantEcrivable(brut: unknown): MontantVerifie {
  if (typeof brut === "number") {
    // **`Number.isFinite` d'abord.** `NaN > MAX` est faux et `NaN < 0` aussi :
    // sans cette ligne, `NaN` traverserait les deux comparaisons suivantes et
    // arriverait en base — le contrôle serait vert sur le cas qu'il existe pour
    // attraper.
    if (!Number.isFinite(brut)) return { ok: false, raison: "Ce montant n'est pas un nombre." };
    return verifierNombre(brut);
  }

  if (typeof brut !== "string") return { ok: false, raison: "Ce montant n'est pas lisible." };

  const texte = brut.trim();
  if (texte === "") return { ok: false, raison: "Aucun montant n'a été donné." };

  /**
   * **Un format STRICT, et non `Number()`.**
   *
   * `Number()` accepte `"0x1F"`, `"1e9"`, `"  12  "` et `"Infinity"` : autant
   * de façons d'écrire un montant que personne n'a tapé. On lit donc
   * exactement ce qu'un montant est — des chiffres, une virgule ou un point,
   * au plus deux décimales — et l'on refuse le reste en le disant.
   *
   * L'espace des milliers et l'euro collé au chiffre sont admis : c'est ainsi
   * qu'un artisan écrit, et `montantSaisi` les accepte déjà côté écran.
   */
  const propre = texte.replace(/[\s €]/g, "").replace(",", ".");
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(propre)) {
    // On distingue les décimales du reste : c'est le cas le plus probable, et
    // le refus doit dire quoi corriger.
    if (/^\d+([.,]\d{3,})$/.test(texte.replace(/[\s €]/g, ""))) {
      return { ok: false, raison: `« ${texte} » a plus de deux décimales : un euro n'en a que deux.` };
    }
    return { ok: false, raison: `« ${texte} » n'est pas un montant.` };
  }

  return verifierNombre(Number(propre));
}

function verifierNombre(n: number): MontantVerifie {
  if (n < 0) return { ok: false, raison: "Un montant ne peut pas être négatif." };
  if (n > MONTANT_MAXIMAL) {
    return {
      ok: false,
      raison: `${n.toLocaleString("fr-FR")} € dépasse ce qu'une ligne peut porter.`,
    };
  }
  // Deux décimales exactement : la colonne les tronquerait sinon en silence.
  const arrondi = Math.round(n * 100) / 100;
  if (arrondi !== n) return { ok: false, raison: "Un euro n'a que deux décimales." };
  return { ok: true, montant: arrondi.toFixed(2) };
}

/**
 * **Un nombre de ligne (quantité, prix unitaire, montant) qu'une requête
 * forgée ne peut pas fausser** — audit du 26 octobre 2026, scénario de
 * l'argent.
 *
 * Plus large que `montantEcrivable`, et c'est voulu : l'écran du devis écrit
 * « 0,125 » m³ et la base l'arrondit, comme toujours. Ce qui est refusé, c'est
 * ce qu'aucun écran n'envoie : un nombre négatif (une ligne qui retirerait de
 * l'argent au devis sans passer par la remise), illisible, ou au delà de ce que
 * la colonne peut tenir (une erreur 500 à la place d'un refus).
 */
export function nombreDeLigneLu(brut: string): string | null {
  const lu = lireLeNombreDeLigne(brut);
  return lu.ok ? lu.valeur : null;
}

/**
 * La même règle, qui dit POURQUOI elle refuse : `lireLeNombreTape` le dit à
 * l'écran (« ne se tape pas en négatif »), et l'appelant n'a plus à redeviner
 * le cas par le signe. Le refus de la facture le redéduisait à côté de la règle
 * (la revue des oublis du 17 décembre 2026) : une seconde rédaction.
 */
export function lireLeNombreDeLigne(
  brut: string
): { ok: true; valeur: string } | { ok: false; pourquoi: "illisible" | "negatif" | "demesure" } {
  // **Lu par LA lecture d'un nombre tapé** (`chiffreCanonique`), celle qui
  // calcule le montant de la ligne (`montantDeLaLigne`), et rendu tel que lu
  // pour que le dépôt écrive ce qui a été contrôlé. Ce contrôle avait sa
  // lecture à lui, par `Number()`, et ne rendait qu'un oui : « 1e3 » passait,
  // s'écrivait 1 000 € en prix unitaire, et le montant se calculait 0,00 €
  // (relecture de la vague 2 des doublons, 17 décembre 2026).
  const lu = chiffreCanonique(brut);
  if (lu === null) return { ok: false, pourquoi: "illisible" };
  if (Number(lu) < 0) return { ok: false, pourquoi: "negatif" };
  if (Number(lu) > MONTANT_MAXIMAL) return { ok: false, pourquoi: "demesure" };
  return { ok: true, valeur: lu };
}

/** Ce que porte la case d'une ligne, tel que la phrase de son refus le nomme. */
export type CaseDeLigne = "un prix" | "une quantité" | "un montant";

/**
 * Le nombre tapé dans une case, ou la phrase qui dit pourquoi il est refusé.
 *
 * **Une seule rédaction du refus, pour le devis ET la facture** — sa demande
 * du 17 décembre 2026 : *« Un prix négatif doit être refusé et pas
 * affiché »*. La phrase vivait dans le dépôt des factures ; le devis, lui,
 * refusait sans phrase (`Action indisponible`, que Next remplace par un
 * identifiant), et l'écran gardait le « -50 » dans sa case et dans son total.
 *
 * **Et pour toute autre case** (sa demande du même soir : *« Huit autres
 * écrans acceptent encore un prix négatif »*). Un achat de TVA, un tarif ou
 * le prix d'un passage n'ont pas de croix à proposer : `ou` dit où vit la
 * case, et seule la fin de la phrase change. La règle, elle, reste une.
 */
export function lireLeNombreTape(
  saisi: string,
  quoi: string,
  ou: "sur une ligne" | "dans une case"
): { ok: true; valeur: string } | { ok: false; raison: string } {
  const Quoi = `${quoi.charAt(0).toUpperCase()}${quoi.slice(1)}`;
  if (saisi.trim() === "") return { ok: false, raison: `Tapez ${quoi}.` };
  const lu = lireLeNombreDeLigne(saisi);
  if (lu.ok) return lu;
  const surUneLigne = ou === "sur une ligne";
  const raison = {
    illisible: `« ${saisi.trim()} » n'est pas ${quoi}.`,
    negatif: surUneLigne
      ? `${Quoi} ne se tape pas en négatif : retirez plutôt la ligne avec sa croix.`
      : `${Quoi} ne se tape pas en négatif.`,
    demesure: surUneLigne
      ? `« ${saisi.trim()} » dépasse ce qu'une ligne peut porter.`
      : `« ${saisi.trim()} » est trop grand.`,
  }[lu.pourquoi];
  return { ok: false, raison };
}

/**
 * Un montant tapé dans une case, au centime : `null` pour une case vide, la
 * phrase du refus pour ce qui ne s'écrit pas.
 *
 * **Une seule fois, le calcul que trois cases recopiaient** (revue des oublis
 * du 17 décembre 2026) : le montant tapé hors d'une ligne (`lireUnMontantTape`),
 * un champ de ticket et le prix d'un passage faisaient chacun « vide, puis la
 * lecture, puis le centime ». Zéro reste zéro : à chaque case de dire ce qu'il
 * vaut (une grille l'efface, une TVA ou un passage le gardent).
 */
export function lireUnMontantAuCentime(
  saisi: string,
  quoi: string
): { ok: true; montant: string | null } | { ok: false; raison: string } {
  if (saisi.trim() === "") return { ok: true, montant: null };
  const lu = lireLeNombreTape(saisi, quoi, "dans une case");
  if (!lu.ok) return lu;
  // **En décimal exact, jamais en virgule flottante** (16 décembre 2026) :
  // `Number("1.005").toFixed(2)` rend « 1.00 », la pièce à 0,125 € devenait
  // 0,12 €. `Decimal` arrondit au centime le plus proche, demi vers le haut.
  return { ok: true, montant: new Decimal(lu.valeur).toDecimalPlaces(2).toFixed(2) };
}
