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
export function casesDuTableau(ligne) {
  const t = String(ligne).trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "");
  return t.split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, "|").trim());
}
