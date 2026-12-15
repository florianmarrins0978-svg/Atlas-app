/**
 * L'EXERCICE COMPTABLE D'UNE ENTREPRISE (1er décembre 2026, son « corrige le
 * trou »). Le journal des paiements se clôt par exercice quand l'exercice ne
 * suit pas l'année civile (BOI-TVA-DECLA-30-10-30) : une société qui finit au
 * 30 juin ferme son journal au 30 juin.
 *
 * Un exercice finit le dernier jour d'un mois (`mois_fin_exercice`, 12 par
 * défaut) et se nomme par l'année où il finit. La même règle vit dans la base
 * (`exercice_du_jour`, migration 0205), qui écrit la clôture ; celle-ci sert à
 * la dire à l'écran.
 */

export const MOIS_FIN_PAR_DEFAUT = 12;

/** L'exercice d'un jour (« AAAA-MM-JJ »), nommé par l'année où il finit. */
export function exerciceDuJour(jour: string, moisFin: number): number {
  const annee = Number(jour.slice(0, 4));
  return Number(jour.slice(5, 7)) > moisFin ? annee + 1 : annee;
}

/** Le premier et le dernier jour d'un exercice. */
export function bornesDeLExercice(exercice: number, moisFin: number): { du: string; au: string } {
  const fin = new Date(Date.UTC(exercice, moisFin, 0)).toISOString().slice(0, 10);
  const debut = moisFin === 12 ? `${exercice}-01-01` : `${exercice - 1}-${String(moisFin + 1).padStart(2, "0")}-01`;
  return { du: debut, au: fin };
}

/** Le dernier jour de l'exercice qui contient ce jour. */
export function finDeLExercice(jour: string, moisFin: number): string {
  return bornesDeLExercice(exerciceDuJour(jour, moisFin), moisFin).au;
}

/** Les douze fins de mois, telles que la ligne d'Identité les dit (sa planche du 1er décembre 2026). */
export const FINS_DE_MOIS = [
  "31 janvier", "28 février", "31 mars", "30 avril", "31 mai", "30 juin",
  "31 juillet", "31 août", "30 septembre", "31 octobre", "30 novembre", "31 décembre",
] as const;

/** La fin d'exercice en mots : « 30 juin ». */
export function finDExerciceEnMots(moisFin: number): string {
  return FINS_DE_MOIS[moisFin - 1] ?? FINS_DE_MOIS[MOIS_FIN_PAR_DEFAUT - 1];
}

/** Un mois de fin lisible, ou `null` : de 1 à 12, rien d'autre. */
export function moisFinValide(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 12 ? v : null;
}
