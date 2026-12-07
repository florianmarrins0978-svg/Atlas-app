import { lancerNavigateur } from "./e2e-browser";
import assert from "node:assert";
import { ADRESSE } from "./_adresse";

/**
 * L'EN-TÊTE DES CHANTIERS NE REMONTE PAS DANS LE FLOU DE L'HEURE.
 *
 * **Sa remarque du 7 décembre 2026 :** *« la première page chantier se déplace
 * au niveau des clients, du coup le bandeau du haut peut remonter dans le flou ;
 * elle doit être fixée »*.
 *
 * Ce qu'il voyait : le cadre de l'application prenait `100dvh` de hauteur
 * minimale DANS un corps qui porte déjà la marge haute (`--atlas-haut`). La page
 * dépassait donc l'écran de cette marge, et un doigt posé hors de la liste (sur
 * « Vos clients ») faisait glisser la page entière : l'en-tête montait sous
 * l'heure, là où l'iPhone floute depuis iOS 26.
 *
 * **POURQUOI LA MARGE EST POSÉE À LA MAIN.** Chromium n'est ni un iPhone ni une
 * appli installée : `env(safe-area-inset-top)` y vaut zéro, et le défaut y est
 * invisible. On donne donc à `--atlas-haut` la valeur de son iPhone installé
 * (59 points de marge de sécurité, plus les 32 du flou), et l'on vérifie
 * qu'elle a bien pris avant de mesurer : une marge restée à zéro rendrait un
 * vert qui ne prouve rien (`CLAUDE.md` §5).
 *
 * **Sait échouer, et le prouve à chaque passage** : elle remet le cadre d'avant
 * dans la page, et doit alors la voir dépasser de
 * 91 pixels.
 */

const BASE = ADRESSE;
const MARGE_DE_SON_IPHONE = 91;

async function main() {
  const browser = await lancerNavigateur();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 10000 });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });

  const titre = page.locator("h1", { hasText: "Vos chantiers" });
  await titre.waitFor({ state: "visible" });

  // ── La marge de son iPhone installé, posée puis relue ─────────────────────
  // En style direct sur <html> : il l'emporte sur les deux règles `:root`.
  const margeLue = await page.evaluate((marge) => {
    document.documentElement.style.setProperty("--atlas-haut", `${marge}px`);
    return parseFloat(getComputedStyle(document.body).paddingTop);
  }, MARGE_DE_SON_IPHONE);
  assert.equal(
    margeLue,
    MARGE_DE_SON_IPHONE,
    `Le corps porte ${margeLue} px de marge haute au lieu de ${MARGE_DE_SON_IPHONE} : la condition de son iPhone n'a pas pris, rien à mesurer`
  );
  await page.evaluate(
    () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(() => f(null))))
  );

  // ── 1. La page tient dans l'écran ─────────────────────────────────────────
  const { page: hauteurPage, ecran } = await page.evaluate(() => ({
    page: document.scrollingElement!.scrollHeight,
    ecran: window.innerHeight,
  }));
  assert.ok(ecran > 0 && hauteurPage > 0, "Une hauteur nulle : mesure impossible, pas un succès");
  assert.ok(
    hauteurPage <= ecran + 1,
    `La page dépasse l'écran de ${hauteurPage - ecran} px : elle glisse d'autant sous le doigt, et l'en-tête remonte dans le flou`
  );

  // ── 2. Son geste : le doigt sur « Vos clients », qui pousse vers le haut ──
  const avant = await titre.boundingBox();
  assert.ok(avant && avant.height > 0, "Le titre n'a pas de boîte : mesure impossible");
  const clients = page.getByRole("link", { name: /Vos clients/ });
  const boite = await clients.boundingBox();
  assert.ok(boite, "« Vos clients » est introuvable : le geste ne peut pas se jouer");
  await page.mouse.move(boite.x + boite.width / 2, boite.y + boite.height / 2);
  await page.mouse.wheel(0, 300);
  await page.evaluate(() => window.scrollBy(0, 300));
  await page.evaluate(
    () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(() => f(null))))
  );

  const apres = await titre.boundingBox();
  const defile = await page.evaluate(() => document.scrollingElement!.scrollTop);
  assert.ok(apres, "Le titre a disparu après le geste");
  assert.equal(defile, 0, `La page a glissé de ${defile} px sous le doigt`);
  assert.ok(
    Math.abs(apres.y - avant.y) < 0.5,
    `« Vos chantiers » a bougé de ${Math.round(avant.y - apres.y)} px vers le haut`
  );

  // ── 3. La mesure sait échouer : l'ancien cadre, remis dans la page ────────
  // Joué dans la même page plutôt que sur une autre construction : c'est la
  // même mesure, sur le même écran, et elle doit voir les 91 pixels.
  const debordAncien = await page.evaluate(() => {
    const cadre = document.querySelector<HTMLElement>(".atlas-cadre");
    if (!cadre) return null;
    const actuel = cadre.style.minHeight;
    cadre.style.minHeight = "calc(100dvh - var(--atlas-bandeau))";
    const debord = document.scrollingElement!.scrollHeight - window.innerHeight;
    cadre.style.minHeight = actuel;
    return debord;
  });
  assert.ok(debordAncien !== null, "Le cadre de l'application est introuvable : la mesure ne sait pas échouer");
  assert.ok(
    Math.abs(debordAncien - MARGE_DE_SON_IPHONE) <= 1,
    `Avec l'ancien cadre, la page devait dépasser de ${MARGE_DE_SON_IPHONE} px ; elle dépasse de ${debordAncien} : la mesure ne voit pas le défaut`
  );

  await browser.close();
  console.log(
    `✅ Avec ${MARGE_DE_SON_IPHONE} px de marge haute, l'accueil tient dans l'écran et son en-tête reste en place`
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
