/**
 * Les actions de « Mes prix » d'aujourd'hui, sur la planche : rien ne part au
 * serveur. Elles rendent ce que le serveur rendrait, pour que l'écran réagisse.
 */
export async function poserPrixGrilleAction() {
  return undefined;
}
export async function ajouterTrancheAction() {
  return { ok: true as const };
}
export async function ajouterTechniqueAction() {
  return { ok: true as const };
}
export async function ajouterNatureAction() {
  return { ok: true as const };
}
export async function retirerTrancheAction() {
  return { prixEmportes: 0 };
}
export async function rendreTrancheAction() {
  return undefined;
}
export async function retirerNatureAction() {
  return { prixEmportes: 0 };
}
export async function rendreNatureAction() {
  return undefined;
}
