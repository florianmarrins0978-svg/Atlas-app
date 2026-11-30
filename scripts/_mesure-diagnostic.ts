/**
 * Ce que vaut UNE réponse du diagnostic, rapportée à la fiche qu'on attendait.
 *
 * **Sa règle du 30 novembre 2026 :** *« l'idée, c'est qu'elle ne se trompe
 * pas ; on n'a pas le droit à l'erreur »*. Aucun outil ne voit juste à tous les
 * coups ; ce qu'on peut tenir, c'est qu'il n'AFFIRME jamais une fiche fausse.
 * D'où quatre issues, et une seule interdite :
 *
 * | issue | ce qu'elle veut dire |
 * |---|---|
 * | juste | il a rendu la bonne fiche |
 * | prudent | il n'a rien affirmé (autre photo demandée, ou « je ne sais pas ») |
 * | faux | il a rendu une AUTRE fiche : c'est l'erreur qu'on n'a pas le droit de faire |
 * | panne | personne n'a regardé (fournisseur muet, image refusée) |
 *
 * Fonction pure, sans base ni modèle : `test-mesure-diagnostic.ts` l'éprouve.
 */

export type IssueMesuree =
  | { type: "rendu"; ficheCode: string }
  | { type: "complement" }
  | { type: "inconclusif" }
  | { type: "echoue" };

export type Verdict = "juste" | "prudent" | "faux" | "panne";

export function verdictDe(attendu: string, issue: IssueMesuree): Verdict {
  if (issue.type === "echoue") return "panne";
  if (issue.type === "rendu") return issue.ficheCode === attendu ? "juste" : "faux";
  return "prudent";
}

export type Bilan = Record<Verdict, number> & {
  total: number;
  /** La bonne fiche était-elle parmi les trois premières pistes, même sans conclusion ? */
  dansLesPistes: number;
  /** Livrable seulement si rien de faux, rien en panne, et quelque chose de mesuré. */
  livrable: boolean;
};

export function bilanDe(lignes: readonly { verdict: Verdict; dansLesPistes: boolean }[]): Bilan {
  const b: Bilan = { juste: 0, prudent: 0, faux: 0, panne: 0, total: lignes.length, dansLesPistes: 0, livrable: false };
  for (const l of lignes) {
    b[l.verdict]++;
    if (l.dansLesPistes) b.dansLesPistes++;
  }
  // **Zéro photo mesurée n'est pas un succès** (`CLAUDE.md` §5) : un dossier
  // vide ou un filtre trop étroit rendrait « aucune erreur » sans avoir rien vu.
  b.livrable = b.total > 0 && b.faux === 0 && b.panne === 0;
  return b;
}

/**
 * Le mois où l'on fait comme si la photo était prise.
 *
 * Le rapprochement pèse la saison : mesurer une maladie de printemps en
 * novembre la ferait perdre pour une raison qui n'est pas la photo. On prend le
 * premier mois où la fiche se voit ; sans période, juin, le cœur de la saison.
 */
export function moisDeMesure(periodeDebutMois: number | null): number {
  return periodeDebutMois !== null && periodeDebutMois >= 1 && periodeDebutMois <= 12 ? periodeDebutMois : 6;
}
