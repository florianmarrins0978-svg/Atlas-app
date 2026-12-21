import type { Page } from "playwright";

/**
 * Les images « contenues » (`object-contain`) qui remplissent une case
 * `overflow-hidden` et la dépassent. Contenue veut dire : à voir entière ; si
 * elle dépasse de sa case, il en perd un morceau.
 *
 * Trouvé à la fusion du 21 décembre 2026 (`docs/lot-fusion-sessions-2-3-8.md`)
 * : dans une case `grid place-items-center`, la hauteur à 100 % d'une image ne
 * se résout pas. Elle prend la hauteur de son dessin, et un logo plus haut que
 * sa case perdait son bas.
 *
 * Elle attend que les images soient chargées, et rend le nombre de celles
 * qu'elle a mesurées : zéro ne prouve rien.
 */
export async function imagesRognees(page: Page): Promise<{ mesurees: number; rognees: string[] }> {
  await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete), null, { timeout: 30_000 });
  return page.evaluate(() => {
    const rognees: string[] = [];
    let mesurees = 0;
    for (const img of Array.from(document.images)) {
      const caseDe = img.parentElement;
      if (!caseDe || img.naturalWidth === 0) continue;
      const style = getComputedStyle(img);
      // Celles qui REMPLISSENT leur case. Une image posée (`absolute`), comme
      // un logo sur la feuille de l'aperçu, sort de sa fenêtre à dessein : la
      // feuille n'en montre que le haut.
      if (style.objectFit !== "contain" || style.position !== "static" || style.visibility === "hidden") continue;
      if (getComputedStyle(caseDe).overflow !== "hidden") continue;
      mesurees++;
      const c = caseDe.getBoundingClientRect();
      const i = img.getBoundingClientRect();
      // Un pixel de marge : un arrondi de rendu n'est pas un morceau perdu.
      if (i.top < c.top - 1 || i.bottom > c.bottom + 1 || i.left < c.left - 1 || i.right > c.right + 1) {
        const nom = img.alt || caseDe.getAttribute("data-atlas") || img.getAttribute("src") || "image";
        rognees.push(`${nom} : ${Math.round(i.width)} × ${Math.round(i.height)} dans une case de ${Math.round(c.width)} × ${Math.round(c.height)}`);
      }
    }
    return { mesurees, rognees };
  });
}
