import { Decimal } from "decimal.js";

/**
 * CE QU'UN CHIFFRE TAPÉ AU DOIGT VEUT DIRE — une seule lecture, pour tous.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **Sa capture du 15 septembre 2026 :** *« une ligne érigeron est bloquée, je
 * peux pas écrire »* — 12 × 2,50, « Montant HT 0,00 € », et « La correction
 * n'a pas pu être enregistrée. Réessayez. » Le champ est en
 * `inputMode="decimal"` : sur un clavier français, le doigt tombe sur la
 * VIRGULE. PostgreSQL refuse « 2,50 » dans une colonne numérique, et l'écran
 * ne recevait de l'exception que cette phrase.
 *
 * **Pourquoi la règle vit ICI, et pas dans l'écran.** L'écran du devis
 * normalisait avant d'envoyer ; celui de la facture ne le faisait pas — c'est
 * exactement le piège du §4 quater : *une correction dans l'appelant, et le
 * prochain appelant refait le même défaut*. La lecture se fait donc à
 * l'endroit où le chiffre entre pour de bon — le dépôt —, et l'écran peut se
 * tromper sans que rien ne casse.
 *
 * **Ce qu'elle lit, et ce qu'elle refuse.** « 2,50 », « 2.5 », « 12 », avec ou
 * sans espaces autour : un nombre. « douze », « 1,000,5 », vide : `null` — et
 * c'est à l'appelant de dire ce qu'il en fait (un défaut, un refus), jamais à
 * cette fonction d'inventer un zéro.
 *
 * **Et elle est LA lecture d'un nombre tapé** (vague 2 des doublons,
 * 17 décembre 2026) : « 1 234,56 », « 1.234,56 », « 8 € » se lisent ici, et
 * nulle part ailleurs. Elle ne lisait pas l'espace des milliers quand la
 * lecture des montants le lisait : « 1 234,56 » tapé dans le prix d'une ligne
 * du devis devenait 0. `montantLu` (un montant) et `montantSaisi` (un ticket)
 * s'appuient sur elle.
 */
export function chiffreCanonique(valeur: string | number | null | undefined): string | null {
  const ecrit = nombreEcrit(valeur);
  // `toFixed()` sans argument : jamais « 1e-8 » en sortie, un chiffre lu se
  // relit tel quel.
  return ecrit === null ? null : new Decimal(ecrit).toFixed();
}

/**
 * Les décimales telles qu'il les a TAPÉES : « 1.200 » en a trois, quand le
 * nombre relu (« 1.2 ») n'en garde qu'une ; `null` pour ce qui ne se lit pas.
 *
 * **Le refus de la troisième décimale d'un euro se pose sur la frappe** (la
 * revue des oublis du 19 décembre 2026) : posé sur le nombre relu, il laissait
 * « 1.200 » s'écrire 1,20 € sans un mot.
 */
export function decimalesTapees(valeur: string | number | null | undefined): number | null {
  const ecrit = nombreEcrit(valeur);
  if (ecrit === null) return null;
  const virgule = ecrit.indexOf(".");
  return virgule === -1 ? 0 : ecrit.length - virgule - 1;
}

/**
 * Le nombre tapé, débarrassé de ce qui l'entoure et de ses milliers, le point
 * pour virgule, ses chiffres tels qu'il les a tapés (« 1250.0 » garde son
 * zéro) ; `null` s'il ne se lit pas. La recherche de la comptable s'en sert :
 * « 1250,0 » y veut dire « les centimes commencent par 0 ».
 */
export function nombreEcrit(valeur: string | number | null | undefined): string | null {
  const nombre = String(valeur ?? "").trim().replace(UNITES_AUTOUR, "$1");
  const sansEspaces = MILLIERS_ESPACES.test(nombre) ? nombre.replace(/\s/g, "") : nombre;
  const sansPoints = MILLIERS_POINTS.test(sansEspaces) ? sansEspaces.replace(/\./g, "") : sansEspaces;
  const propre = sansPoints.replace(",", ".");
  return NOMBRE_ECRIT.test(propre) ? propre : null;
}

/**
 * L'euro, le HT ou le TTC écrits autour du nombre, devant ou derrière et dans
 * n'importe quel ordre : « 8 € », « 400,00 €HT », « EUR 12 », « HT 400 »,
 * « 400 HT € » (la lecture des tarifs les lisait tous avant d'y être branchée).
 * Seulement AUTOUR : « 12€50 » n'est ni 12 ni 1 250, il se refuse.
 * Le « % » n'en est pas : une colonne de taux lue comme une colonne de prix
 * ferait importer des tarifs à 20 € (`import-tarifs.ts`, la colonne des prix
 * se reconnaît à sa forme).
 */
const UNITES_AUTOUR = /^(?:(?:€|eur|ht|ttc)\s*)*(.*?)(?:\s*(?:€|eur|ht|ttc))*$/i;
/**
 * L'espace des milliers, du clavier, d'Excel (insécable) ou d'un téléphone
 * (fine insécable) : seulement par groupes de trois. « 12 50 » n'est pas
 * 1 250 €, c'est une saisie à reprendre.
 */
const MILLIERS_ESPACES = /^[-+]?\d{1,3}(\s\d{3})+([.,]\d*)?$/;
/** « 1.234,56 » : le point des milliers, seulement quand la virgule suit. Seul, le point est celui des décimales. */
const MILLIERS_POINTS = /^[-+]?\d{1,3}(\.\d{3})+,\d*$/;
/**
 * Un nombre tel qu'une personne l'écrit, et rien d'autre. `Decimal` accepte
 * aussi « 1e3 » et « 0x10 », que personne ne tape : ils passaient pour 1 000
 * et 16 (vague 2 des doublons, 17 décembre 2026).
 */
const NOMBRE_ECRIT = /^[-+]?(\d+\.?\d*|\.\d+)$/;

/**
 * LE CHEMIN INVERSE : un chiffre de la base, relu comme il l'aurait tapé.
 * « 30.00 » s'écrit « 30 », « 5.50 » « 5,5 », « 522.23 » « 522,23 ».
 *
 * **Sa capture du 7 décembre 2026 :** « Acompte 30.0( % ». La base garde deux
 * décimales et rend un point ; la case de l'acompte le montrait tel quel, là
 * où la TVA et la remise avaient chacune leur relecture, écrite à part. Trois
 * écrans, trois copies de la même règle, et le quatrième avait oublié.
 *
 * Ce qui n'est pas un chiffre revient tel quel : on ne réécrit pas sous son
 * doigt ce qu'il est en train de taper, et l'on n'invente pas un zéro.
 */
export function chiffreLisible(valeur: string | number | null | undefined): string {
  const canon = chiffreCanonique(valeur);
  return canon === null ? String(valeur ?? "") : canon.replace(".", ",");
}

/** Le même chiffre, lu comme un nombre du langage — pour ce qui s'affiche, jamais pour ce qui se paie. */
export function nombreSaisi(valeur: string | number | null | undefined): number {
  const canon = chiffreCanonique(valeur);
  return canon === null ? 0 : Number(canon);
}
