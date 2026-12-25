import type { Page } from "playwright";

/**
 * **La page ne bouge que par le défilement du geste.** Près d'un bord, le
 * crochet des lignes fait défiler exprès (`scrollBy`, `useGlisserLesLignes`) :
 * sur son iPhone une ligne de devis fait près de 470 px, et glissée sous sa
 * voisine, le doigt y entre forcément (troisième batterie commune, 25 décembre
 * 2026). On compte ce défilement-là ; ce qui reste est un saut, celui de
 * l'ancrage de Chrome.
 *
 * Écrit en texte, sans fonction compilée : `tsx` enrobe les fonctions de
 * `__name`, qui n'existe pas dans le navigateur.
 */
const COMPTER_LE_GESTE = `(() => {
  window.__parLeGeste = 0;
  window.__scrollByDOrigine ??= window.scrollBy.bind(window);
  window.scrollBy = (x, y) => { const y0 = scrollY; window.__scrollByDOrigine(x, y); window.__parLeGeste += scrollY - y0; };
})()`;

/** À poser avant le geste : rend le défilement mesurable. */
export async function guetterLeSaut(page: Page): Promise<number> {
  await page.evaluate(COMPTER_LE_GESTE);
  return page.evaluate(() => scrollY);
}

/** Ce dont la page a bougé depuis `guetterLeSaut`, hors du défilement du geste. */
export async function sautDeLaPage(page: Page, avant: number): Promise<number> {
  const [maintenant, parLeGeste] = (await page.evaluate("[scrollY, window.__parLeGeste]")) as [number, number];
  return maintenant - avant - parLeGeste;
}
