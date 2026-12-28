// Ce que les scripts de la visite guidée font tous trois : figer une page de
// l'appli qui tourne, trouver les règles de style que ses écrans emploient et
// que la visite n'a pas, et poser ces écrans dans `appli/visite-guidee.html`.
// `figer-neufs.mjs`, `composer-neufs.mjs` et `fournisseurs.mjs` (sa demande du
// 28 décembre 2026, « corrige la visite guidée ») les prennent ici : écrits
// deux fois, les deux copies auraient fini par figer ou poser autrement.
import { createHash } from "node:crypto";
import { corps, feuilles, lancer } from "../../../scripts/planche-figee/figer.mjs";

/** La page telle qu'elle est peinte : son corps, ses styles, où elle est défilée. */
export async function figerLaPage(page, contexte) {
  // Les pages d'un PDF sont des toiles : figées, elles deviennent des images.
  await page.evaluate(() => {
    for (const t of document.querySelectorAll("canvas")) {
      const img = document.createElement("img");
      img.src = t.toDataURL("image/jpeg", 0.82);
      for (const a of t.attributes) if (a.name !== "width" && a.name !== "height") img.setAttribute(a.name, a.value);
      img.style.cssText = t.style.cssText;
      t.replaceWith(img);
    }
  });
  const c = await corps(page, contexte);
  const defile = await page.evaluate(() => Math.round(scrollY));
  return { defile, html: c.html, css: await feuilles(page, contexte) };
}

/**
 * Les règles de style que ces écrans emploient et que la visite n'a pas : ses
 * feuilles de tête, sauf celle que ce passage remplace (`marque`). Sans les
 * feuilles des passages d'avant, le suivant les recopiait toutes dans la sienne.
 * `s` : le texte de la visite.
 *
 * Seules restent les règles qu'un élément de ces écrans emploie, et elles ne
 * valent que dans ces écrans (`[data-visite-feuille]`, posé par `poserLesEcrans`).
 * La feuille d'une page de l'appli porte toutes ses règles : recopiées telles
 * quelles, celles d'aujourd'hui (`body`, `.atlas-ligne`, `.atlas-ecran`) s'appliquaient
 * aux écrans figés en novembre sur un autre balisage, et aucun écran posé ne s'en
 * servait (mesuré le 28 décembre 2026 : 0 élément dans les écrans des fournisseurs,
 * 99 ailleurs pour `.atlas-ligne`).
 */
async function reglesQuiManquent(s, ecrans, marque) {
  const tete = [...s.slice(0, s.indexOf("</head>")).matchAll(/<style([^>]*)>([\s\S]*?)<\/style>/g)]
    .filter((m) => !m[1].includes(`data-visite="${marque}"`))
    .map((m) => m[2])
    .join("\n");
  const nav = await lancer();
  const page = await nav.newPage();
  const manquantes = await page.evaluate(([tete, autres, corps, portee]) => {
    // Les écrans, inertes : un modèle ne charge ni image ni script, et s'interroge.
    const ecrans = corps.map((html) => { const t = document.createElement("template"); t.innerHTML = html; return t.content; });
    // Un état qu'un geste donne (survol, appui) ou un pseudo-élément ne se cherche pas
    // dans un écran figé : on cherche l'élément qui le porte.
    const SANS_ETAT = /::?(?:before|after|placeholder|marker|selection|backdrop|file-selector-button|-webkit-[a-z-]+|-moz-[a-z-]+)\b|:(?:hover|focus-visible|focus-within|focus|active|visited|target)\b/g;
    // Les sélecteurs d'une liste, coupés aux virgules qui ne sont dans aucune parenthèse.
    const parties = (liste) => {
      const out = []; let prof = 0; let debut = 0; let guillemet = null;
      for (let i = 0; i < liste.length; i++) {
        const c = liste[i];
        if (c === "\\") { i++; continue; }
        if (guillemet) { if (c === guillemet) guillemet = null; continue; }
        if (c === '"' || c === "'") guillemet = c;
        else if (c === "(" || c === "[") prof++;
        else if (c === ")" || c === "]") prof--;
        else if (c === "," && prof === 0) { out.push(liste.slice(debut, i).trim()); debut = i + 1; }
      }
      return [...out, liste.slice(debut).trim()];
    };
    // Sans son état, `:not(:hover)` devient `:not()` : une négation vidée ne contraint plus
    // rien, elle part. Un sélecteur qui reste illisible arrête le passage, et se nomme.
    const employe = (sel) => {
      let cherche = sel.replace(SANS_ETAT, "");
      for (let avant = ""; avant !== cherche; ) { avant = cherche; cherche = cherche.replace(/:(?:not|is|where)\(\s*\)/g, ""); }
      cherche = cherche.trim() || "*";
      try {
        return ecrans.some((e) => e.querySelector(cherche));
      } catch (e) {
        throw new Error(`Sélecteur illisible une fois ses états retirés : « ${sel} » devenu « ${cherche} » (${e.message})`);
      }
    };
    // Une règle se compare avec la chaîne de ses enveloppes (@layer, @media, @supports) :
    // comparer les blocs entiers déclarerait manquante toute une couche pour une classe en plus.
    // Une règle de style se compare entière, ce qu'elle imbrique compris (`&::after`) : depuis
    // que Chromium donne à TOUTE règle de style une liste `cssRules`, vide le plus souvent, la
    // descendre comme une enveloppe ne rendait plus aucune règle (vu le 28 décembre 2026 :
    // « 0 règles de style ajoutées », et la fiche du fournisseur sans son `after:inset-0`).
    const feuilles = (css) => {
      const f = new CSSStyleSheet();
      f.replaceSync(css.replace(/@import[^;]+;/g, ""));
      const out = [];
      const parcourir = (regles, chaine) => {
        for (const r of regles) {
          if (r.cssRules && !(r instanceof CSSStyleRule) && !(r instanceof CSSKeyframesRule)) parcourir(r.cssRules, [...chaine, r.cssText.slice(0, r.cssText.indexOf("{")).trim()]);
          else if (!(r instanceof CSSStyleRule)) out.push({ chaine, texte: r.cssText, selecteurs: null });
          else if (!r.cssText.startsWith(r.selectorText)) throw new Error(`Règle illisible : ${r.cssText.slice(0, 120)}`);
          else out.push({ chaine, texte: r.cssText, selecteurs: parties(r.selectorText), corps: r.cssText.slice(r.selectorText.length) });
        }
      };
      parcourir(f.cssRules, []);
      return out;
    };
    const connues = new Set(feuilles(tete).map((r) => r.chaine.join("|") + "|" + r.texte));
    const vues = new Set();
    const neuves = [];
    for (const css of autres) for (const r of feuilles(css)) {
      const cle = r.chaine.join("|") + "|" + r.texte;
      if (connues.has(cle) || vues.has(cle)) continue;
      vues.add(cle);
      let texte = r.texte;
      if (r.selecteurs) {
        const siens = r.selecteurs.filter(employe);
        if (siens.length === 0) continue;
        // `:where` ne pèse rien : la règle garde le poids qu'elle a dans l'appli.
        texte = siens.map((x) => `:where(${portee}) ${x}`).join(", ") + r.corps;
      }
      neuves.push(r.chaine.map((h) => h + "{").join("") + texte + "}".repeat(r.chaine.length));
    }
    return neuves;
  }, [tete, ecrans.map((e) => e.css), ecrans.map((e) => e.html), `[data-visite-feuille="${marque}"]`]);
  await nav.close();
  return manquantes;
}

/** Les règles qui manquent, dans une feuille à elles (`marque`), qu'un nouveau passage remplace. */
export async function poserLesStyles(s, ecrans, marque) {
  const manquantes = await reglesQuiManquent(s, ecrans, marque);
  const bloc = new RegExp(`<style data-visite="${marque}">[\\s\\S]*?<\\/style>`);
  s = s.replace(bloc, "");
  console.log(`${manquantes.length} règles de style ajoutées (${marque})`);
  return s.replace("</head>", `<style data-visite="${marque}">${manquantes.join("\n")}</style></head>`);
}

/** Les écrans : remplacés s'ils y sont, posés avant le guide sinon ; `marque` : la feuille qui leur vaut. */
export function poserLesEcrans(s, ecrans, marque) {
  // Une même page de PDF revient sur les cinq écrans de l'aperçu (les conditions
  // générales, le formulaire, l'attestation) : écrite cinq fois, elle pesait un
  // mégaoctet et demi de plus à charger sur un téléphone. Elle ne s'écrit qu'une fois ; les
  // autres écrans la reprennent au chargement (le guide, « data-visite-meme »).
  const images = new Map();
  for (const e of ecrans) {
    e.html = e.html.replace(/<img([^>]*?) src="(data:image\/[a-z]+;base64,[^"]{20000,})"/g, (tout, avant, url) => {
      if (!images.has(url)) { images.set(url, createHash("sha1").update(url).digest("hex").slice(0, 12)); return `<img${avant} data-visite-image="${images.get(url)}" src="${url}"`; }
      return `<img${avant} data-visite-meme="${images.get(url)}"`;
    });
  }
  const lignes = s.split("\n");
  for (const e of ecrans) {
    // L'exemple « 06 12 34 56 78 » des champs peut appartenir à quelqu'un (docs/visite-guidee.md).
    // UN écran, UNE ligne : la visite se compose ligne à ligne, et un écran sur
    // plusieurs lignes (« Mon message au client » en porte 23) laissait ses restes
    // hors de toute enveloppe, visibles par-dessus la visite. Dans le texte, « &#10; »
    // se relit en retour à la ligne : rien ne change à l'écran.
    // Dans une feuille de style posée dans l'écran (« L'allure de mes devis »), une
    // entité ne se relit pas : là, le retour à la ligne devient une espace.
    const html = e.html
      .replace(/06 12 34 56 78/g, "06 39 98 00 00")
      .split(/(<style[\s>][\s\S]*?<\/style>)/)
      .map((morceau, k) => (k % 2 ? morceau.replace(/\r?\n/g, " ") : morceau.replace(/\r?\n/g, "&#10;")))
      .join("");
    const ligne = `<div class="visite-ecran" data-ecran="${e.nom}" data-defile="${e.defile}" data-visite-feuille="${marque}" hidden>${html}</div>`;
    const k = lignes.findIndex((l) => l.startsWith(`<div class="visite-ecran" data-ecran="${e.nom}" `));
    if (k >= 0) lignes[k] = ligne;
    else lignes.splice(lignes.findIndex((l) => l.startsWith('<div class="v-calque">')), 0, ligne);
  }
  return lignes.join("\n");
}

/** Les étapes de la visite (`C`), lues et réécrites à leur place. */
export function lireLesEtapes(s) {
  const debutC = s.indexOf("  const C = ");
  const finC = s.indexOf("\n", debutC);
  return {
    C: JSON.parse(s.slice(debutC + "  const C = ".length, finC).replace(/;$/, "")),
    ecrire: (C) => s.slice(0, debutC) + "  const C = " + JSON.stringify(C) + ";" + s.slice(finC),
  };
}
