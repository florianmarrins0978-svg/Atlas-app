/**
 * Le même ticket, à une adresse qui finit par `/pdf`.
 *
 * Un ticket peut être une facture reçue en PDF (sa demande du 8 décembre
 * 2026). La visionneuse n'accepte qu'un fichier dont l'adresse finit ainsi
 * (`fichierAccepteParLaVisionneuse`) ; l'assistant, qui joint les tickets
 * retrouvés, l'y ouvre par ici. Mêmes contrôles, même code : c'est la route
 * d'à côté, rien de plus.
 */
export { GET } from "../route";
