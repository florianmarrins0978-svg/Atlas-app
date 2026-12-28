// Un montant s'écrit partout de la même façon : « 1 674,00 € ».
//
// Deux écrans en portaient déjà chacun leur copie, et le troisième — le rapport
// « Devis préparé » — a commencé par afficher « 1674,00 € », sans l'espace des
// milliers. Un montant qui ne se lit pas comme les autres se relit deux fois.
import Decimal from "decimal.js";
import { chiffreCanonique } from "./chiffre-saisi";

const FORMAT_EUROS = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

/** Formate un montant décimal (chaîne « 1674.00 » ou nombre) en euros français. */
export function enEuros(montant: string | number): string {
  const valeur = typeof montant === "number" ? montant : Number(montant);
  const formate = FORMAT_EUROS.format(Number.isFinite(valeur) ? valeur : 0);
  // **`Intl` sépare les milliers par une espace fine insécable (U+202F)** —
  // invisible à l'écran, mais qu'un PDF écrit « ? » (il refusait de se faire
  // avant la reprise de pdf-lib, `ARCHITECTURE.md` §725) : l'encodage WinAnsi des
  // polices standard de `pdf-lib` ne la connaît pas (`document-commun.ts`,
  // `formatMontant`, avait déjà buté dessus pour les totaux). Trouvé le
  // 30 août 2026 en imprimant un capital social pour la première fois — le
  // premier montant à trois chiffres d'euros que ce formateur ait servi à un
  // PDF. La remplacer par l'espace insécable ORDINAIRE (U+00A0), que WinAnsi
  // connaît, rend ce formateur sûr partout, écran comme document.
  return sansEspaceFine(formate);
}

/**
 * Le même montant, SANS le symbole — pour une case où il se tape.
 *
 * **Pourquoi il ne se dérive pas d'`enEuros` en retirant le « € ».** Le
 * séparateur qui le précède est une espace insécable ; la retirer à coups de
 * `replace` marcherait aujourd'hui et casserait le jour où `Intl` changerait
 * d'avis. Deux formateurs, une seule règle d'écriture — celle du dessous.
 *
 * Il sert à l'écran des prix : la case porte « 1 240,00 », et le « € » est déjà
 * dit par la colonne et par le total.
 */
const FORMAT_MONTANT = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function enMontant(montant: string | number): string {
  const valeur = typeof montant === "number" ? montant : Number(montant);
  return sansEspaceFine(FORMAT_MONTANT.format(Number.isFinite(valeur) ? valeur : 0));
}

const FORMAT_EUROS_ENTIERS = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

/**
 * Un nombre d'euros ENTIER : « 37 500 € ». Pour un plafond ou un compte qui se
 * lit d'un coup d'œil (sa planche du plafond de la franchise) ; l'arrondi est
 * à l'appelant, qui sait de quel côté il ne doit pas mentir.
 */
export function enEurosEntiers(euros: number): string {
  return sansEspaceFine(FORMAT_EUROS_ENTIERS.format(Number.isFinite(euros) ? euros : 0));
}

/** L'espace fine insécable d'`Intl`, remplacée par celle que WinAnsi connaît. */
function sansEspaceFine(texte: string): string {
  return texte.replace(/\u202f/g, "\u00a0");
}

/**
 * La somme de montants décimaux (« 1140.00 »), au centime près.
 *
 * Additionner des `Number` rend « 4270.799999 » sur trois factures : le total
 * s'affiche juste après arrondi, mais il ment au centime dès qu'on le compare.
 * Les montants du dépôt sont des chaînes décimales ; ils s'additionnent en
 * décimal.
 */
export function sommeDesMontants(montants: readonly string[]): string {
  return montants.reduce((total, m) => total.plus(new Decimal(m)), new Decimal(0)).toFixed(2);
}

/** Un montant compté en centimes, tel que le dossier du comptable les additionne. */
export const centimesEnEuros = (centimes: number) => enEuros(centimes / 100);

/**
 * Deux prix écrits sont-ils le même ? Lus à la française (« 17,5 », « 1 200 »,
 * « 1.234,56 ») ou comme la base les rend (« 17.50 »), par LA lecture d'un
 * nombre tapé (`chiffreCanonique`). Un texte illisible n'égale rien : dans le
 * doute, c'est une retouche, et la ligne sort de la reprise plutôt que de voir
 * son prix réécrit sous ses yeux.
 *
 * Elle avait sa lecture à elle (la revue des oublis du 27 décembre 2026) :
 * « 1.234,56 » n'y égalait pas 1 234,56, et « 12 50 » y valait 1 250.
 */
export function memeValeur(a: string, b: string): boolean {
  const x = chiffreCanonique(a);
  const y = chiffreCanonique(b);
  return x !== null && y !== null && new Decimal(x).equals(y);
}
