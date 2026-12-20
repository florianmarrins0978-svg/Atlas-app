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
import { chiffreCanonique, decimalesTapees } from "./chiffre-saisi";
import { enCapitale } from "./capitale";

/** Ce que `numeric(10,2)` peut contenir : huit chiffres avant la virgule. */
export const MONTANT_MAXIMAL = 99_999_999.99;

export type MontantVerifie =
  | { ok: true; montant: string }
  | { ok: false; raison: string };

/**
 * Lit un montant tapé ou rendu par le modèle, et refuse ce qui ne peut pas
 * s'écrire.
 *
 * **Le refus NOMME le montant en cause.** Un « cette modification n'a pas pu
 * être appliquée » envoie chercher une panne là où il s'agit d'une valeur — et
 * une erreur qui accuse à tort coûte plus cher que pas d'erreur du tout
 * (`AGENTS.md`).
 *
 * **Une chaîne, toujours** : l'écran Prix lit sa case et l'assistant passe ce
 * que le modèle a rendu par `String()`. Elle lisait aussi un `number`, par une
 * seconde rédaction de chaque refus, que plus personne n'appelait (la revue des
 * oublis du 19 décembre 2026). `ou` dit si la case vit sur une ligne qu'une
 * croix retire (l'écran Prix) ou non (l'assistant, qui n'en montre aucune).
 *
 * Rend une chaîne, parce que c'est ce que la colonne `numeric` attend : passer
 * par un `number` ferait perdre la précision décimale sur les grands montants.
 */
export function montantEcrivable(saisi: string, ou: "sur une ligne" | "dans une case"): MontantVerifie {
  const texte = saisi.trim();
  if (texte === "") return { ok: false, raison: "Aucun montant n'a été donné." };

  /**
   * **LA lecture d'un nombre tapé, et non `Number()`** (`lireLeNombreTape`).
   *
   * `Number()` accepte `"0x1F"`, `"1e9"` et `"Infinity"` : autant de façons
   * d'écrire un montant que personne n'a tapé. Ce texte avait sa propre
   * lecture, stricte, qui disait d'un « -50 » qu'il n'est pas un montant
   * quand le devis et la facture disent qu'il ne se tape pas en négatif (le
   * défaut relevé le 19 décembre 2026). Il lit désormais comme toutes les
   * cases d'une ligne, « 1.234,56 » et « 50 HT » compris, et garde ce que
   * l'euro lui impose en plus : deux décimales TAPÉES, pas trois
   * (`decimalesTapees` : « 1.200 » en a trois, même relu 1,2).
   */
  const lu = lireLeNombreTape(texte, "un montant", ou);
  if (!lu.ok) return lu;
  const decimales = decimalesTapees(texte);
  if (decimales !== null && decimales > 2) {
    return { ok: false, raison: `« ${texte} » a plus de deux décimales : un euro n'en a que deux.` };
  }
  return { ok: true, montant: new Decimal(lu.valeur).toFixed(2) };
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
  brut: string,
  /**
   * Ce que la case peut porter : un montant par défaut (la colonne), moins pour
   * ce qui a sa propre borne, un taux de TVA ou une quantité de main d'œuvre
   * (les défauts relevés le 19 décembre 2026 : « 1000 » au taux d'un ticket
   * faisait tomber l'écriture). La règle reste une, seule la borne change.
   */
  maximum: number = MONTANT_MAXIMAL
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
  if (Number(lu) > maximum) return { ok: false, pourquoi: "demesure" };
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
  ou: "sur une ligne" | "dans une case",
  maximum: number = MONTANT_MAXIMAL
): { ok: true; valeur: string } | { ok: false; raison: string } {
  const Quoi = `${enCapitale(quoi)}`;
  if (saisi.trim() === "") return { ok: false, raison: `Tapez ${quoi}.` };
  const lu = lireLeNombreDeLigne(saisi, maximum);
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
  quoi: string,
  maximum: number = MONTANT_MAXIMAL
): { ok: true; montant: string | null } | { ok: false; raison: string } {
  if (saisi.trim() === "") return { ok: true, montant: null };
  const lu = lireLeNombreTape(saisi, quoi, "dans une case", maximum);
  if (!lu.ok) return lu;
  // **En décimal exact, jamais en virgule flottante** (16 décembre 2026) :
  // `Number("1.005").toFixed(2)` rend « 1.00 », la pièce à 0,125 € devenait
  // 0,12 €. `Decimal` arrondit au centime le plus proche, demi vers le haut.
  return { ok: true, montant: new Decimal(lu.valeur).toDecimalPlaces(2).toFixed(2) };
}
