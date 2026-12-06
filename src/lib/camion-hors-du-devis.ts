/**
 * LE CAMION NE VA JAMAIS SUR LE DEVIS.
 *
 * **Sa règle du 5 août 2026** (`docs/EXEMPLE-DICTEE.md` §4) : le camion ne
 * figure pas sur le devis. **Redite le 6 décembre 2026**, devant son devis
 * dicté sur un compte neuf où « Camion » portait sa ligne « à chiffrer » :
 * *« on avait dit que le camion ne devait jamais apparaître sur le devis »*.
 *
 * **Le broyeur, la mini pelle, la fendeuse gardent leur ligne** : sa règle du
 * 21 octobre 2026 les chiffre (« 400 plus 500 par jour »), et il ne les a pas
 * retirées le 6 décembre en lisant le même devis.
 *
 * **Le doute garde la ligne.** « Un camion à broyeur » nomme aussi un engin
 * qui se facture : caché à tort, c'est un broyeur qu'il ne ferait pas payer ;
 * montré à tort, il le voit et le retire.
 */

/** Le mot du camion, sur un libellé ramené à `lettresSimples`. */
export const CAMION = "camion\\w*";

/**
 * Les engins qui ont leur ligne, eux. Partagés avec la fiche travaux
 * (`taches-du-devis.ts`), qui ne les fait pas cocher non plus.
 */
export const ENGINS = [
  "broyeurs?",
  "rogneuses?",
  "fendeuses?",
  "nacelles?",
  "(?:mini ?)?pelles?",
  "pelleteuses?",
  "tractopelles?",
  "(?:mini ?)?chargeuses?",
  "tracteurs?",
  "remorques?",
  "grues?",
] as const;

/** Le libellé en lettres simples : sans accent, sans apostrophe, sans trait d'union. */
export function lettresSimples(libelle: string): string {
  return libelle
    .toLowerCase()
    .replace(/œ/g, "oe")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’'`\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const LE_CAMION = new RegExp(`\\b${CAMION}\\b`);
const UN_AUTRE_ENGIN = new RegExp(`\\b(?:${ENGINS.join("|")})\\b`);

/**
 * Un matériel dicté qui est le camion. Le mot se cherche partout, pas en tête :
 * la lecture mot à mot rend « on aura besoin d'un camion ». Cela ne vaut que
 * pour le MATÉRIEL : « Évacuation par camion » est un travail, et il reste.
 */
export function estLeCamion(libelle: string): boolean {
  const l = lettresSimples(libelle);
  return LE_CAMION.test(l) && !UN_AUTRE_ENGIN.test(l);
}

/** Le matériel dicté qui peut prendre une ligne sur le devis. */
export function sansLeCamion<T extends { libelle: string }>(materiel: readonly T[]): T[] {
  return materiel.filter((m) => !estLeCamion(m.libelle));
}
