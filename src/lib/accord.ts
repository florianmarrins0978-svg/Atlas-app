/**
 * L'ACCORD D'UN NOM APRÈS UN NOMBRE : le pluriel français commence à deux.
 * « 0 facture », « 1 facture », « 1,5 jour », « 1,50 € noté », « 2 factures ».
 *
 * **Une seule règle** : elle était écrite dans `enJours`, recopiée en cinq
 * `pluriel` privés et dans `compteDuContrat`, et oubliée ailleurs (« Paiement à
 * 1 jours » sur un devis, « 1 photos au plus à la fois »). Relevé le
 * 19 décembre 2026 en cherchant le même défaut que « Ces 1 pièces »
 * (`scripts/test-accord.ts`).
 *
 * Un nombre négatif s'accorde comme le positif : « -1 jour ».
 */
export function motAccorde(n: number, un: string, plusieurs: string): string {
  return Math.abs(n) < 2 ? un : plusieurs;
}

/**
 * « 3 factures », « 1 pièce » : le nombre, puis son nom accordé.
 *
 * `ecrire` donne l'écriture du nombre : « 1 234 » à l'écran
 * (`toLocaleString`), la virgule des jours (« 1,5 »). Par défaut le nombre brut,
 * parce qu'un PDF ne sait pas imprimer l'espace fine des milliers.
 */
export function nombreAccorde(n: number, un: string, plusieurs: string, ecrire: (n: number) => string = String): string {
  return `${ecrire(n)} ${motAccorde(n, un, plusieurs)}`;
}

/**
 * Une unité après son nombre : « 3 sacs », « 3 rouleaux », mais « 3 u »,
 * « 3 kg », « 3 m² ». Un symbole ne s'accorde pas (moins de trois lettres, ou
 * autre chose que des lettres), ni un mot qui finit déjà par s, x ou z.
 *
 * **Une seule règle** : la quantité commerciale écrivait « 3 us » et
 * « 3 sacss », l'ajout dicté « 3 us » (la revue de la réouverture,
 * 19 décembre 2026).
 */
export function uniteAccordee(n: number, unite: string): string {
  const u = unite.trim();
  if (!/^[a-zà-ÿœ]{3,}$/i.test(u) || /[sxz]$/i.test(u)) return u;
  return motAccorde(n, u, /(?:au|eu)$/i.test(u) ? `${u}x` : `${u}s`);
}
