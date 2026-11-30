/** Les actions du catalogue d'aujourd'hui, sur la planche : rien ne part au serveur. */
let compteur = 0;
const id = () => `planche-${++compteur}`;

export async function ajouterMotAction(_famille: string, _entreeId: string, mot: string) {
  const propre = mot.trim();
  if (!propre) return { ok: false as const, phrase: "Écrivez le mot tel que vous le dites." };
  return { ok: true as const, mot: { id: id(), mot: propre } };
}
export async function creerEntreeAction(_famille: string, nom: string) {
  const propre = nom.trim();
  if (!propre) return { ok: false as const, phrase: "Donnez-lui un nom." };
  return { ok: true as const, mot: { id: id(), mot: propre } };
}
export async function retirerMotAction() {
  return undefined;
}
export async function retenirMotProposeAction() {
  return undefined;
}
export async function ecarterMotAction() {
  return undefined;
}
