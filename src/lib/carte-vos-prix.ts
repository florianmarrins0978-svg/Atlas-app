/**
 * LA CARTE « VOS PRIX » DE L'ACCUEIL : son idée et son oui du 6 décembre 2026
 * (`appli/soignee/vos-prix-a-l-accueil.html`). Un premier devis dicté sur un
 * compte neuf n'avait rien pour se chiffrer, et c'est en arrivant qu'on le
 * dit : *« remplissez vos prix pour pouvoir commencer à faire vos devis à la
 * dictée »*.
 *
 * La règle qu'il a validée :
 *   · elle se montre au patron tant que son entreprise n'a AUCUN prix
 *     (ni tarif, ni case de grille) : `aDejaUnPrix` ;
 *   · « Plus tard » la cache jusqu'à la prochaine ouverture ;
 *   · un prix posé l'éteint pour de bon, sans geste de plus.
 *
 * **« Plus tard » est un témoin de session, et rien en base.** Le navigateur
 * l'oublie quand il se referme, et c'est exactement « la prochaine
 * ouverture ». Lu par le serveur, il évite la carte peinte puis retirée au
 * chargement, qui ferait sauter « Créer un devis ». Il ne porte rien de
 * sensible : il cache une carte, il n'ouvre rien.
 */
export const TEMOIN_VOS_PRIX_PLUS_TARD = "atlas-vos-prix-plus-tard";
