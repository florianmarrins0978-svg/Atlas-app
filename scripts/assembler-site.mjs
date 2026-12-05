// Assemble le site de Cause (cause.fr) dans un dossier, prêt pour son image.
//
//   node scripts/assembler-site.mjs <dossier>
//
// LE SITE N'A PAS DE SOURCE À LUI : c'est `appli/vente/cause-2-visite.html`,
// sa décision du 22 novembre 2026, et une retouche du site se fait LÀ
// (`TODO.md`, « le site de vente »). Ce script n'en tire que ce qu'un visiteur
// atteint : les trois pages du site, la visite guidée, leurs images et leurs
// polices. Le reste de `appli/` (quelque 430 planches) ne part jamais sur
// cause.fr : c'est la raison de ce tri, et pourquoi le site n'est pas le
// GitHub Pages des planches.
//
// Tout se pose à la RACINE : les pages de `vente/` y montent, et la visite
// guidée, qui vit un étage au-dessus, les y rejoint. « ../visite-guidee.html »
// s'y résout donc tel quel (un navigateur ne remonte pas plus haut que la
// racine), et `docker/site/nginx.conf` renvoie l'ancien chemin `vente/…`.
//
// **Il refuse plutôt que de livrer un site troué** : un lien d'une page vers
// un fichier absent, ou une police encore tirée de Google, arrête tout.

import fs from "node:fs";
import path from "node:path";

const APPLI = path.resolve(import.meta.dirname, "../appli");

/** Les pages du site, et où elles se posent. */
export const PAGES = [
  ["vente/cause-2-visite.html", "cause-2-visite.html"],
  ["vente/outils.html", "outils.html"],
  ["vente/mentions-legales-cause.html", "mentions-legales-cause.html"],
  ["visite-guidee.html", "visite-guidee.html"],
];

/**
 * Les dossiers recopiés entiers. Les films se nomment dans le script des pages
 * (`"images/nov-film-" + nom`), qu'aucune lecture des attributs ne voit : on
 * prend donc le dossier, et pas une liste qui oublierait le film de demain.
 */
const DOSSIERS = [
  ["vente/images", "images"],
  ["vente/polices", "polices"],
];

/** Les adresses qu'une page charge ou ouvre, telles qu'écrites. Fonction pure. */
export function adressesDeLaPage(html) {
  const sansCommentaires = html.replace(/<!--[\s\S]*?-->/g, "");
  const vues = new Set();
  for (const m of sansCommentaires.matchAll(/\s(?:src|href|poster)\s*=\s*"([^"]+)"/g)) vues.add(m[1]);
  for (const m of sansCommentaires.matchAll(/\ssrcset\s*=\s*"([^"]+)"/g))
    for (const part of m[1].split(",")) vues.add(part.trim().split(/\s+/)[0]);
  return [...vues];
}

/**
 * Ce qu'une adresse demande au site, ou `null` si elle ne le concerne pas
 * (une autre origine, une ancre, un `mailto:`, une adresse absolue de l'appli
 * figée dans la visite guidée). Fonction pure.
 */
export function fichierVise(adresse, pageServie) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\/)/i.test(adresse)) return null;
  const url = new URL(adresse, `https://site.invalid/${pageServie}`);
  return decodeURIComponent(url.pathname).replace(/^\//, "");
}

/** Ce qui manque au site assemblé dans `dossier`. Rend une liste de phrases ; vide, tout va. */
export function trousDuSite(dossier) {
  const trous = [];
  for (const [, cible] of PAGES) {
    const html = fs.readFileSync(path.join(dossier, cible), "utf8");
    if (/fonts\.(googleapis|gstatic)\.com/.test(html)) trous.push(`${cible} tire encore ses polices de Google`);
    if (cible === "visite-guidee.html") continue; // l'appli figée : ses liens absolus sont inertes, ses ressources incluses
    for (const adresse of adressesDeLaPage(html)) {
      const fichier = fichierVise(adresse, cible);
      if (fichier === null) continue;
      const chemin = path.join(dossier, fichier || "cause-2-visite.html");
      if (!fs.existsSync(chemin)) trous.push(`${cible} renvoie vers ${adresse}, absent du site`);
    }
  }
  return trous;
}

function assembler(dossier) {
  fs.rmSync(dossier, { recursive: true, force: true });
  fs.mkdirSync(dossier, { recursive: true });
  for (const [source, cible] of PAGES) fs.copyFileSync(path.join(APPLI, source), path.join(dossier, cible));
  for (const [source, cible] of DOSSIERS) fs.cpSync(path.join(APPLI, source), path.join(dossier, cible), { recursive: true });
  return trousDuSite(dossier);
}

if (process.argv[1] && import.meta.filename === path.resolve(process.argv[1])) {
  const dossier = process.argv[2];
  if (!dossier) {
    console.error("✗ Usage : node scripts/assembler-site.mjs <dossier>");
    process.exit(1);
  }
  const trous = assembler(path.resolve(dossier));
  if (trous.length) {
    console.error(`✗ Le site a ${trous.length} trou(s) :\n  ${trous.join("\n  ")}`);
    process.exit(1);
  }
  const fichiers = fs.readdirSync(dossier, { recursive: true }).length;
  console.log(`✓ Site assemblé dans ${dossier} : ${fichiers} fichiers.`);
}
