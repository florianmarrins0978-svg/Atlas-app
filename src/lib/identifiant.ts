/**
 * Un identifiant de la base (un uuid), tel qu'une adresse ou un formulaire le
 * donne : refusé avant toute requête, qui lèverait sur un uuid mal formé au
 * lieu de répondre « n'existe pas ».
 *
 * **La règle n'existe qu'ici.** Ses copies d'avant, sous deux formes (stricte
 * et à trente six signes), sont relevées dans `docs/doublons-et-rustines.md`
 * (« Sécurité ») : les fondre est une vague à part.
 */
export function estUnIdentifiant(v: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}
