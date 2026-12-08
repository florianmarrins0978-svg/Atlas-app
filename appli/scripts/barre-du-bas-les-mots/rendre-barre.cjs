/* Rend la barre du bas d'un écran figé, seule, au bas d'une fenêtre de
   390 × 664 : celle d'avant (l'écran tel quel) ou la neuve (la règle de
   `poser-sur-les-figes.mjs`, la même que pour la visite guidée).

   Pourquoi : les images de l'accueil du site ont été tournées le 7 novembre
   2026 avec des outils qui ne sont pas dans le dépôt. La barre d'avant, rendue
   ici, sert de mire pour retrouver le cadrage de chaque image (`poser-barre.py`),
   et la neuve se pose au même cadrage. La mire est vérifiée d'abord : rendue,
   elle doit retomber sur l'image d'origine à quelques niveaux de gris près.

   Le reste de l'écran est caché ; la barre est remise sous <body>, car une
   planche range parfois l'écran dans un cadre plus haut que la fenêtre.

     node appli/scripts/barre-du-bas-les-mots/rendre-barre.cjs <écran figé> <ancienne|neuve> <points par point> <sortie.png>
*/
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [fichier, version, dpr, sortie] = process.argv.slice(2);
if (!sortie || !['ancienne', 'neuve'].includes(version)) {
  console.error('Usage : node rendre-barre.cjs <écran figé> <ancienne|neuve> <points par point> <sortie.png>');
  process.exit(2);
}

(async () => {
  const { cheminDuNavigateur } = await import('../../../scripts/_navigateur.mjs');
  const { poserLaBarre } = await import('./poser-sur-les-figes.mjs');
  const exe = cheminDuNavigateur();
  const navigateur = await chromium.launch(exe ? { executablePath: exe } : {});
  const page = await navigateur.newPage({ viewport: { width: 390, height: 664 }, deviceScaleFactor: Number(dpr) });
  await page.goto('file://' + path.resolve(fichier));
  if (version === 'neuve') {
    // Réécrit dans la page même : l'adresse ne change pas, ses polices et ses
    // images se trouvent donc comme avant.
    const { neuf } = poserLaBarre(fs.readFileSync(fichier, 'utf8'));
    await page.evaluate((html) => { document.open(); document.write(html); document.close(); }, neuf);
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const boite = await page.evaluate(() => {
    const navs = [...document.querySelectorAll('nav.atlas-nav-basse')].filter((n) => n.getBoundingClientRect().height > 0);
    const nav = navs[navs.length - 1];
    if (!nav) return null;
    const garder = [...document.documentElement.style].concat([...(nav.parentElement.closest('[style]')?.style || [])]);
    const calcule = getComputedStyle(nav);
    for (const nom of garder) if (nom.startsWith('--')) nav.style.setProperty(nom, calcule.getPropertyValue(nom));
    document.body.appendChild(nav);
    const style = document.createElement('style');
    style.textContent = 'body{visibility:hidden!important} nav.atlas-nav-basse{visibility:visible!important} *{transition:none!important;animation:none!important}';
    document.head.appendChild(style);
    const r = nav.getBoundingClientRect();
    return { haut: r.top, hauteur: r.height, largeur: r.width, actif: nav.querySelector('[aria-current="page"]')?.textContent };
  });
  if (!boite) throw new Error(fichier + ' : aucune barre du bas visible');
  await page.waitForTimeout(300);
  await page.screenshot({ path: sortie });
  console.log(JSON.stringify(boite));
  await navigateur.close();
})();
