/**
 * LES CASES D'UNE LIGNE DE TABLEAU MARKDOWN : une seule façon de les couper.
 *
 * Elle sert à la page que le patron lit (`md-en-page.mjs`) et au contrôle du
 * document de retour (`_document-de-retour.mjs`). Le 17 décembre 2026, chacun
 * coupait à sa façon : le contrôle respectait la barre échappée `\|` (la seule
 * manière d'écrire une barre dans une commande), la page coupait dessus, et la
 * règle qui la demande cassait la page (`scripts/test-tableau-markdown.ts`).
 *
 * Comme le rendu de GitHub : une ligne se coupe sur chaque barre qui n'est pas
 * précédée d'une barre oblique, et `\|` redevient une barre dans sa case.
 */
/**
 * OÙ COMMENCE UN TABLEAU : une ligne en barres, et sa ligne de séparation
 * dessous. Une seule définition pour la page et pour le contrôle du document
 * de retour (17 décembre 2026) : la page exigeait la séparation collée à la
 * barre (`|---| ` avec une espace en fin la rendait en texte), le contrôle
 * prenait n'importe quelle première ligne en barres pour un en-tête. Un
 * document pouvait donc passer le contrôle avec des rangées que sa page ne
 * montrait pas.
 *
 * Comme GitHub : une séparation n'a que des cases de tirets, deux-points
 * permis aux bouts, les barres extérieures facultatives, et au moins une
 * barre (`---` seul est un trait, pas un tableau).
 */
export function estUneSeparation(ligne) {
  const t = String(ligne ?? "").trim();
  if (!t.includes("|")) return false;
  return t
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .every((c) => /^\s*:?-+:?\s*$/.test(c));
}

/** Une rangée de tableau : une ligne qui commence par une barre. */
export function estUneRangee(ligne) {
  return String(ligne ?? "").trim().startsWith("|");
}

/** Un tableau commence à la ligne `k` de `lignes`. */
export function debutDeTableau(lignes, k) {
  return estUneRangee(lignes[k]) && estUneSeparation(lignes[k + 1]);
}

export function casesDuTableau(ligne) {
  const t = String(ligne).trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "");
  return t.split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, "|").trim());
}
