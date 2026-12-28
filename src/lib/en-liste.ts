/**
 * Des mots en une phrase : « a », « a et b », « a, b et c ».
 *
 * Une écriture pour les phrases de `src/lib/` qui en ont besoin. Une douzaine
 * d'autres copies vivent encore à côté (`git grep -n 'slice(0, -1).join(", ")'
 * -- src`), inventoriées dans `docs/doublons-et-rustines.md`.
 */
export function enListe(mots: readonly string[]): string {
  if (mots.length <= 1) return mots.join("");
  return `${mots.slice(0, -1).join(", ")} et ${mots[mots.length - 1]}`;
}
