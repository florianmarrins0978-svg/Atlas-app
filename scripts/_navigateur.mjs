import { existsSync, readdirSync } from "node:fs";

/**
 * LE NAVIGATEUR DES SUITES ET DES CAPTURES : un seul endroit pour le trouver.
 *
 * **Le défaut que ceci corrige, et il a coûté une nuit.** Le 28 octobre 2026,
 * les 88 suites navigateur d'une batterie sont tombées sur un poste du nuage
 * sans aucun défaut du produit : le dépôt cherchait Chromium à
 * `/opt/pw-browsers/chromium-1194/chrome-linux/chrome`, écrit en dur dans une
 * cinquantaine de scripts. Le poste portait `chromium-1243/chrome-linux64`. Les
 * autres scripts devinaient le chemin de quatre autres façons, chacune avec son
 * oubli (`chrome-linux` sans `64`, la seule variable `CHROMIUM_PATH`…). Il
 * fallait passer deux variables à la main pour que la batterie voie un écran.
 *
 * **L'ordre, du plus sûr au plus deviné :**
 *   1. ce qu'on a demandé : `PLAYWRIGHT_EXECUTABLE_PATH`, `CHROMIUM_PATH`,
 *      `CHROME_ATLAS` (les trois noms que le dépôt employait déjà) ;
 *   2. le lien stable `<dossier>/chromium`, que l'installation pose vers la
 *      version présente, quelle qu'elle soit ;
 *   3. un `chromium-NNNN` du dossier, sous `chrome-linux64` ou `chrome-linux`,
 *      la version la plus récente d'abord ;
 *   4. rien : Playwright prend alors le sien. C'est le cas d'un runner de CI
 *      après `npx playwright install chromium`, et il ne faut rien lui imposer.
 *
 * Le dossier est `PLAYWRIGHT_BROWSERS_PATH`, sinon `/opt/pw-browsers`, celui
 * des postes du nuage.
 *
 * @param {Record<string, string | undefined>} [env]
 * @returns {string | undefined}
 */
export function cheminDuNavigateur(env = process.env) {
  const demande = env.PLAYWRIGHT_EXECUTABLE_PATH || env.CHROMIUM_PATH || env.CHROME_ATLAS;
  if (demande) return demande;

  const racine = env.PLAYWRIGHT_BROWSERS_PATH || "/opt/pw-browsers";
  if (!existsSync(racine)) return undefined;

  const lien = `${racine}/chromium`;
  if (existsSync(lien)) return lien;

  const versions = readdirSync(racine)
    .map((nom) => /^chromium-(\d+)$/.exec(nom))
    .filter((m) => m !== null)
    .sort((a, b) => Number(b[1]) - Number(a[1]));
  for (const [nom] of versions) {
    for (const sous of ["chrome-linux64", "chrome-linux"]) {
      const chemin = `${racine}/${nom}/${sous}/chrome`;
      if (existsSync(chemin)) return chemin;
    }
  }
  return undefined;
}

/**
 * **Retenir le saut vers Messages, sans jamais annuler le geste.**
 *
 * Depuis le 18 août 2026, l'appui sur « Envoyer le devis » touche pour le
 * patron un lien `sms:`, `mailto:` ou `whatsapp:` (`ExportClient.ouvrirLaMessagerie`) : sa
 * demande, *« tout de suite ça m'ouvre l'application […] supprime les étapes
 * qu'il y a entre »*.
 *
 * **Chromium ne sait pas ouvrir ces schémas.** Il laisse une navigation en
 * suspens, et le `page.reload()` du contrôle suivant n'atteint plus jamais son
 * `load` — un dépassement de délai qui accuse le rechargement alors qu'il va
 * très bien. Vingt et une suites appuient sur ce bouton : le défaut aurait
 * frappé partout, avec vingt et un messages qui désignent le mauvais coupable.
 *
 * On annule donc le SAUT, jamais le geste : le lien est bien créé, touché, et
 * laissé dans le document — c'est lui que les contrôles lisent
 * (`a[data-transmission-directe]`). Ce qu'aucun navigateur d'ici ne peut faire
 * — ouvrir Messages —, on ne prétend pas le faire.
 *
 * **Posé par chaque lanceur, sur chaque contexte** : celui des suites
 * (`lancerNavigateur`, `e2e-browser.ts`) et celui des planches et de la visite
 * guidée (`lancer`, `planche-figee/figer.mjs`). Une garde écrite dans la première
 * suite est une garde oubliée dans les vingt suivantes ; écrite dans un seul
 * lanceur, elle manquait à l'autre : le 28 décembre 2026, la visite guidée
 * envoyait le devis puis touchait le planning, et plus aucun appui n'arrivait à
 * la page (Chromium sans tête garde la page en suspens après un `sms:`, même
 * rechargée), le planning ne s'ouvrait pas.
 *
 * En chaîne, et non en fonction : `tsx` renomme les fonctions à la compilation
 * (`__name`), et le helper n'existe pas dans la page — l'évaluation tombe alors
 * sur « __name is not defined », une erreur qui accuse le contrôle au lieu du
 * code.
 */
export const RETENIR_LE_SAUT_VERS_LA_MESSAGERIE = `
  document.addEventListener("click", function (e) {
    var cible = e.target && e.target.closest
      ? e.target.closest("a[href^='sms:'],a[href^='mailto:'],a[href^='whatsapp:']")
      : null;
    if (cible) e.preventDefault();
  }, true);
`;
