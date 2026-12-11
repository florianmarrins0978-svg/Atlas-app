/**
 * Faut-il préparer le devis à partir de la dictée, en arrivant dessus ?
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Sa panne du 21 août 2026, et c'est lui qui la raconte le mieux :** *« j'ai
 * ouvert un chantier, Madame Lucie, j'ai rentré les informations, j'ai appuyé
 * sur la note vocale, j'ai dicté la prestation, j'ai rappuyé, ça a enregistré.
 * J'ai quitté l'application. J'y suis retourné, j'ai cliqué sur Madame Lucie —
 * or je ne suis pas arrivé directement sur la page du devis comme demandé,
 * avec mes informations déjà remplies. »*
 *
 * **Deux défauts, pas un.** Le premier était le chemin : la liste le renvoyait
 * sur l'écran « Informations » (`chantier-etat.ts`, corrigé le même jour). Le
 * second est celui-ci, et c'est le plus grave : **enregistrer une dictée ne
 * fabrique aucun devis.** La chaîne — transcription, prestations, tarifs,
 * lignes — n'a jamais tourné toute seule ; elle attendait qu'il appuie sur
 * « Mon devis → ». Il ne l'a pas fait : il était chez sa cliente, il a fermé
 * l'application. Le corriger uniquement au chemin l'aurait emmené droit sur
 * une feuille vide.
 *
 * **Pourquoi ici, et pourquoi à l'ARRIVÉE plutôt qu'au moment du geste.** On
 * pourrait lancer la chaîne dès qu'il relâche l'anneau — et ce serait plus
 * rapide, quand ça marche. Mais il quitte l'application dans la seconde qui
 * suit : l'appel part avec l'onglet, et il n'en reste rien. Le seul moment où
 * l'on est SÛR qu'un navigateur est là pour attendre le résultat, c'est celui
 * où il rouvre le devis. La préparation vit donc là, et elle survit à tout ce
 * qu'il peut fermer entre-temps.
 * ───────────────────────────────────────────────────────────────────────────
 *
 * Fonction pure, éprouvée sans base ni navigateur (`CLAUDE.md` §3) : l'écran
 * n'a rien à décider, il affiche le résultat.
 */
export function devisAPreparer(chantier: {
  /** Une note vocale est enregistrée sur ce chantier. */
  aUneNoteVocale: boolean;
  /** Ce que porte déjà le devis. Une seule ligne suffit à dire que la chaîne a tourné. */
  nombreDeLignes: number;
  /** `"envoye"` : le devis est parti, il est immuable. */
  statutDevis: string;
  /** Cette dictée a déjà écrit le devis (`notes_vocales.devis_prepare_le`). */
  dicteeDejaAuDevis: boolean;
}): boolean {
  // Sans dictée, il n'y a rien à reprendre — et le devis vide est alors un
  // choix, le sien : c'est le bouton « Je rédige mon devis ».
  if (!chantier.aUneNoteVocale) return false;

  // **Un devis parti ne se refait jamais.** Le client a reçu ce document ; le
  // réécrire derrière son dos donnerait deux versions du même numéro.
  if (chantier.statutDevis === "envoye") return false;

  // **Une feuille vide ne prouve pas que la chaîne n'a pas tourné** — sa panne
  // du 9 décembre 2026. On le croyait : la chaîne écrit toujours quelque chose
  // quand elle aboutit (`devis-depuis-dictee.ts` §3 bis). Mais il peut retirer
  // toutes ces lignes lui-même, et la feuille vidée se rechiffrait alors à la
  // relecture suivante de l'écran : ses lignes d'origine revenaient par-dessus
  // ce qu'il avait retiré. Ce qui dit que la chaîne a tourné, c'est la chaîne :
  // elle le range quand elle écrit le devis.
  //
  // **Pas un indice, le fait** (11 décembre 2026). La version du 10 décembre
  // le devinait : « brouillon confirmé et plus aucune question ouverte ». Une
  // question passée par « Continuer sans répondre à tout » reste ouverte, et
  // les questions se recalculent sur ce qu'il a retiré : le devis vidé
  // relançait la dictée, « Avant de chiffrer » se rouvrait, et un « Continuer »
  // remettait toutes ses lignes (`test-devis-dictee-videe-e2e`).
  if (chantier.dicteeDejaAuDevis) return false;

  // Une ligne en place : il a écrit lui-même, on ne repart pas de la dictée.
  return chantier.nombreDeLignes === 0;
}
