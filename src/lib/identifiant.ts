/**
 * Un identifiant de la base (un uuid), tel qu'une adresse ou un formulaire le
 * donne : refusé avant toute requête, qui lèverait sur un uuid mal formé au
 * lieu de répondre « n'existe pas ».
 *
 * **La règle n'existe qu'ici.** Ce qui reste d'un uuid ailleurs dans `src/`
 * extrait un identifiant d'un texte plus long (une adresse, un nom de
 * fichier) : un autre calcul, relevé dans `docs/doublons-et-rustines.md`
 * (« Sécurité »).
 */
export function estUnIdentifiant(v: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}
