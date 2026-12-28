/*
 * « RETOUR » RAMÈNE D'OÙ L'ON VIENT, sur les deux pages légales.
 *
 * Sa règle du 24 décembre 2026 : « Il faut pouvoir faire marche arrière à
 * chaque fois ». Depuis le 28 décembre, les pages légales s'ouvrent aussi
 * depuis Réglages, dans la fenêtre de l'appli installée, qui n'a pas de barre
 * de navigateur : leur lien « ./ » menait à l'accueil, pas à l'écran quitté.
 *
 * POURQUOI PAS LE JOURNAL DE L'APPLI. Ses écrans reviennent par le journal de
 * navigation (`src/lib/journal-de-navigation.ts`, lu par `FlecheRetour`), qui
 * a remplacé le `?de=` de `src/lib/retour-au-planning.ts`. Une page fixe ne
 * charge ni React ni ce composant ; recopier sa lecture ici en ferait une
 * seconde. Reste l'historique de l'onglet, et les trois objections que ces
 * fichiers font à `history.back()` ne portent pas ici : le lien garde sa vraie
 * cible (ouvert dans un onglet, ou sans page du site derrière lui, il y mène) ;
 * un rechargement garde la page d'avant et sa provenance ; aucun formulaire.
 *
 * L'HISTORIQUE NE COMPTE QUE LES PAGES. Toucher un article du sommaire ajoutait
 * une entrée par ancre, et « Retour » remontait alors en haut de la même page
 * (trouvé par la revue du 28 décembre) : une ancre remplace donc l'entrée au
 * lieu d'en empiler une.
 *
 * En deux exemplaires, comme les pages qui le chargent : servi par `public/`,
 * publié par `appli/` (`scripts/test-pages-legales-uniques.ts` les tient
 * identiques, et vérifie que chaque page le charge).
 */
document.addEventListener("click", function (evenement) {
  // Un clic avec une touche (nouvel onglet, nouvelle fenêtre) suit le lien.
  if (evenement.defaultPrevented || evenement.button !== 0) return;
  if (evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
  var lien = evenement.target.closest ? evenement.target.closest("a[href]") : null;
  if (!lien) return;
  var cible = lien.getAttribute("href");
  if (cible.charAt(0) === "#") {
    evenement.preventDefault();
    location.replace(cible);
    return;
  }
  if (!lien.classList.contains("retour")) return;
  if (document.referrer.indexOf(location.origin + "/") !== 0 || history.length < 2) return;
  evenement.preventDefault();
  history.back();
});
