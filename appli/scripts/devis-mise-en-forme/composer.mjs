// Compose « Mise en forme » sur le VRAI écran du devis (`CLAUDE.md` §3 bis,
// 2 quinquies). Sa demande du 8 décembre 2026, après la planche « Gras et
// surligné » : *« ce qui serait bien, c'est même qu'on ait un peu la même
// capacité que dans Word : souligner aussi, peut-être changer la typographie,
// changer la taille de la police. Mettre un bandeau comme ça avec pas mal de
// petites modifications. Et si tu penses à d'autres trucs, n'hésite pas à
// proposer. »*
//
// L'écran est celui que `appli/scripts/devis-glisser-une-ligne/figer.mjs` a
// figé le 7 décembre (le devis de démonstration, tel que l'appli le peint) :
// on le reprend dans `appli/devis-glisser-une-ligne.html`, sans son geste de
// glissé. Seul ce qui est proposé s'y ajoute :
//   - chaque description devient un texte qui garde sa mise en forme ; la
//     première porte sa description du 8 décembre, les trois arbres en gras ;
//   - un bandeau se pose sur le clavier tant qu'on écrit ;
//   - A met dans le bandeau ce que Word propose : police, taille, gras,
//     italique, souligné, barré, couleur, surligné, listes, effacer ;
//   - B, ce que je conseille : gras, souligné, surligné, trois tailles, les
//     puces, plus deux outils pour un devis (les unités m², m³… que le
//     clavier du téléphone n'a pas, et « Corriger » l'orthographe). Pas de
//     police mot à mot : elle se choisit une fois pour tout le devis
//     (`src/lib/allure-documents.ts`).
//
// Sa réponse du même soir, sur A : *« la police et la taille, un bandeau
// déroulant, on clique dessus et on fait défiler ; toutes les polices de Word
// si ça n'alourdit pas l'application, sinon une quinzaine, une vingtaine ; les
// couleurs, qu'il y en ait plein, et ouvrir le spectre pour choisir exactement
// celle qu'on voudrait »*. Et : *« les petits traits avec 1, 2, 3 font juste un
// petit espace »*. C'était un défaut de la planche : la feuille de l'appli
// (Tailwind) ôte la puce de toute liste, et elle ne la remettait pas.
//
// LES POLICES DE WORD NE PEUVENT PAS VENIR. Calibri, Cambria, Arial, Times New
// Roman… appartiennent à Microsoft et à Monotype : leur licence ne permet pas
// de les servir depuis une autre application, ni de les mettre sur le serveur
// qui fabrique le PDF ; et son iPhone ne les a pas. On propose donc vingt
// polices libres (licence OFL, qui permet tout cela), dont neuf ont été
// dessinées pour REMPLACER une police de Word, à la même chasse : Carlito
// pour Calibri, Tinos pour Times New Roman… La liste le dit à côté du nom.
// Leurs fichiers sont ceux de Fontsource 5.3.1, en latin, 400 et 700
// (`appli/polices/`, licences dans `appli/polices/licences/`). Le navigateur
// ne charge une police que si un texte l'emploie : une vingtaine ne pèse rien
// tant qu'on ne l'ouvre pas.
//
// La taille normale d'une ligne, sur le PDF, est de 9 points
// (`document-commun.ts`), et 16 px à l'écran.
//
// Les enveloppes des lignes perdent leur hauteur maximale : c'est l'écran
// corrigé le même jour (`ARCHITECTURE.md` §661).
//
// Usage :
//   node appli/scripts/devis-mise-en-forme/composer.mjs <sortie.html>
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [SORTIE] = process.argv.slice(2);
const SOURCE = fileURLToPath(new URL("../../devis-glisser-une-ligne.html", import.meta.url));
const brut = readFileSync(SOURCE, "utf8");

// La feuille de l'appli, sans le style de planche que `composer` repose.
const feuille = brut.slice(brut.indexOf("<style>") + 7, brut.indexOf(".planche-tete {"));
const styleHtml = /<html lang="fr" style="([^"]*)"/.exec(brut)[1];
const OUVERTURE = '<div data-planche="a" data-variante="a">';
const ligneA = brut.split("\n").find((l) => l.startsWith(OUVERTURE));
const repos = { html: ligneA.slice(OUVERTURE.length, -"</div>".length), classeBody: "font-body antialiased", styleHtml };

const etats = [
  { nom: "a", corps: repos },
  { nom: "b", corps: repos },
];
const ETAPES = [
  { va: "a", mot: "A, comme Word" },
  { va: "b", mot: "B, ce que je conseille" },
];

// Sa description du 8 décembre 2026, mot pour mot, fautes comprises : c'est
// sur elles que « Corriger » se juge.
const SA_DESCRIPTION = `Saule pleureur coté fossé
Taille de sélection interne, suppression du bois mort.
Cohabitation  et reduction de certaines branches avec la maison voisine

Saule devant maison:
Taile de sélection interne et suppression bois mort.
Cohabitation avec la maison et la rue.

Eŕable:
Réhausse des couronnes et reduction des branches côté maison`;

// « Celle d'aujourd'hui » est celle de l'appareil : elle n'embarque rien.
// « comme » : la police de Word qu'elle a été dessinée pour remplacer.
const FAMILLES = [
  { nom: "Celle d'aujourd'hui" },
  { nom: "Archivo Narrow", fichier: "archivo-narrow", comme: "Arial Narrow" },
  { nom: "Arimo", fichier: "arimo", comme: "Arial" },
  { nom: "Arvo", fichier: "arvo", comme: "Rockwell" },
  { nom: "Caladea", fichier: "caladea", comme: "Cambria" },
  { nom: "Carlito", fichier: "carlito", comme: "Calibri" },
  { nom: "Comic Neue", fichier: "comic-neue", comme: "Comic Sans" },
  { nom: "Cousine", fichier: "cousine", comme: "Courier New" },
  { nom: "EB Garamond", fichier: "eb-garamond", comme: "Garamond" },
  { nom: "Gelasio", fichier: "gelasio", comme: "Georgia" },
  { nom: "Inter", fichier: "inter" },
  { nom: "Jost", fichier: "jost", comme: "Futura" },
  { nom: "Lato", fichier: "lato" },
  { nom: "Libre Franklin", fichier: "libre-franklin", comme: "Franklin Gothic" },
  { nom: "Lora", fichier: "lora" },
  { nom: "Merriweather", fichier: "merriweather" },
  { nom: "Montserrat", fichier: "montserrat" },
  { nom: "Open Sans", fichier: "open-sans" },
  { nom: "Roboto", fichier: "roboto" },
  { nom: "Tinos", fichier: "tinos", comme: "Times New Roman" },
];
const fontes = FAMILLES.filter((f) => f.fichier)
  .flatMap((f) =>
    [400, 700].map(
      (graisse) =>
        `@font-face { font-family: "${f.nom}"; font-weight: ${graisse}; font-display: swap; src: url("polices/${f.fichier}-${graisse}.woff2") format("woff2"); }`
    )
  )
  .join("\n");

// Les tailles de Word, en points, jusqu'à 28. Celles d'après (36, 48, 72)
// sont faites pour une affiche : dans la colonne d'une ligne de devis, un mot
// comme « suppression » s'y coupe en trois, à l'écran comme sur le PDF.
const TAILLES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28];

// LES COULEURS. D'abord celles de ses documents (l'encre, l'or et les deux
// teintes de l'allure), puis un nuancier : une rangée de gris, et dix teintes
// en cinq clartés. Il se calcule en OKLCH, où une même clarté se VOIT pareille
// d'une teinte à l'autre (en HSL, un jaune et un bleu « à 50 % » n'ont rien
// de commun), puis chaque couleur est ramenée dans ce qu'un écran sait peindre.
const enRgb = (L, C, h) => {
  const lineaire = (c) => {
    const a = c * Math.cos((h * Math.PI) / 180), b = c * Math.sin((h * Math.PI) / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const t = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * t,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * t,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * t,
    ];
  };
  let c = C, lin = lineaire(c);
  while (c > 0 && lin.some((x) => x < 0 || x > 1)) lin = lineaire((c = Math.max(0, c - 0.002)));
  const gamma = (x) => { const v = Math.min(1, Math.max(0, x)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); };
  return lin.map(gamma);
};
const nuance = ([r, g, b], nom) => ({ hexa: "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join(""), rgb: `rgb(${r}, ${g}, ${b})`, nom });
const depuisHexa = (hexa, nom) => nuance(hexa.slice(1).match(/../g).map((x) => parseInt(x, 16)), nom);
const SES_COULEURS = [
  depuisHexa("#1c1c1a", "Noir"),
  depuisHexa("#b98b47", "Doré"),
  depuisHexa("#2f3b2f", "Vert pin"),
  depuisHexa("#6e2433", "Bordeaux"),
];
const TEINTES = [
  [27, "rouge"], [55, "orange"], [85, "ambre"], [110, "jaune"], [140, "vert"],
  [170, "vert d’eau"], [215, "bleu ciel"], [255, "bleu"], [295, "violet"], [345, "rose"],
];
const CLARTES = [
  [0.88, 0.07, "très clair"], [0.76, 0.12, "clair"], [0.63, 0.16, ""], [0.5, 0.15, "foncé"], [0.37, 0.11, "très foncé"],
];
const NUANCIER = [
  [1, 0.95, 0.87, 0.77, 0.66, 0.55, 0.44, 0.33, 0.22, 0].map((L, i) => nuance(enRgb(L, 0, 0), i === 0 ? "blanc" : i === 9 ? "noir" : "gris " + i)),
  ...CLARTES.map(([L, C, mot]) => TEINTES.map(([h, nom]) => nuance(enRgb(L, C, h), mot ? `${nom} ${mot}` : nom))),
];

const STYLE = `
${fontes}
[data-fs="zone"] { white-space: pre-wrap; overflow-wrap: anywhere; min-height: 23px; cursor: text; -webkit-user-select: text; user-select: text; caret-color: var(--atlas-or, #B98B47); outline: none; }
[data-fs="zone"]:focus { background: var(--voile-champ); }
[data-fs="zone"] b, [data-fs="zone"] strong { font-weight: 700; }
[data-fs="zone"] u { text-decoration-thickness: 1px; text-underline-offset: 3px; }
[data-fs="zone"] strike { text-decoration-thickness: 1px; }
/* La feuille de l'appli ôte la puce de toute liste : sans la remettre, une
   liste n'est qu'un retrait, et c'est ce qu'il a vu le 8 décembre. */
[data-fs="zone"] ul { list-style: disc outside; }
[data-fs="zone"] ol { list-style: decimal outside; }
[data-fs="zone"] ul, [data-fs="zone"] ol { margin: 0; padding-left: 1.4em; }
[data-fs="zone"] li { padding-left: 0.15em; }
[data-fs="zone"] li::marker { color: var(--atlas-or, #B98B47); font-variant-numeric: tabular-nums; }
[data-fs="zone"] ::selection { background: color-mix(in srgb, var(--atlas-or, #B98B47) 32%, transparent); }
.fs-corrige { text-decoration: underline 2px; text-underline-offset: 3px; animation: fs-corrige 2.6s ease-out forwards; }
@keyframes fs-corrige { 0%, 55% { text-decoration-color: var(--atlas-or, #B98B47); } 100% { text-decoration-color: transparent; } }

.fs-bandeau { position: fixed; left: 0; right: 0; bottom: 0; z-index: 60; background: var(--atlas-card, #faf9f5);
  border-top: 1px solid var(--atlas-line, rgba(28,28,26,0.12)); padding-bottom: env(safe-area-inset-bottom); }
.fs-bandeau[hidden] { display: none; }
.fs-dedans { position: relative; max-width: 28rem; margin: 0 auto; }
.fs-rangee { display: flex; align-items: center; gap: 2px; padding: 4px 8px; overflow-x: auto; scrollbar-width: none; overscroll-behavior-x: contain; }
.fs-rangee::-webkit-scrollbar { display: none; }
.fs-rangee[data-suite="oui"] { -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 32px), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 32px), transparent); }
.fs-sous-rangee { border-bottom: 1px solid var(--atlas-line, rgba(28,28,26,0.12)); gap: 8px; padding: 8px 12px; }
.fs-sous-rangee[hidden] { display: none; }

.fs-outil { flex: none; position: relative; min-width: 42px; height: 44px; padding: 0 10px; display: inline-flex; align-items: center; justify-content: center; gap: 3px;
  border: 0; border-radius: 8px; background: transparent; color: var(--atlas-ink, #1c1c1a); font: inherit; font-size: 18px; line-height: 1; cursor: pointer;
  -webkit-tap-highlight-color: transparent; transition: background-color 140ms ease, color 140ms ease; }
.fs-outil svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.fs-outil svg text { fill: currentColor; stroke: none; font: 600 6px/1 var(--font-body); }
.fs-outil .fs-chevron { width: 10px; height: 10px; stroke-width: 1.8; opacity: 0.6; }
.fs-outil[aria-pressed="true"], .fs-outil[aria-expanded="true"] { background: var(--atlas-rustTint, #ece9e1); }
.fs-outil[aria-disabled="true"] { color: color-mix(in srgb, var(--atlas-ink, #1c1c1a) 28%, transparent); }
.fs-outil:focus-visible, .fs-choix:focus-visible { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: -2px; }
.fs-mot { font-size: 15px; padding: 0 12px; }
.fs-lettre-i { font-style: italic; font-family: Georgia, ui-serif, serif; }
.fs-lettre-s { text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: 3px; }
.fs-lettre-b { text-decoration: line-through; text-decoration-thickness: 1.5px; font-size: 16px; }
.fs-lettre-a { display: inline-flex; flex-direction: column; align-items: center; gap: 2px; font-size: 17px; }
.fs-trait { display: block; width: 18px; height: 3px; border-radius: 1px; background: currentColor; }
.fs-tailles { display: inline-flex; align-items: baseline; gap: 1px; }
.fs-sep { flex: none; width: 1px; height: 24px; background: var(--atlas-line, rgba(28,28,26,0.12)); margin: 0 4px; }

.fs-choix { flex: none; min-height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--atlas-line, rgba(28,28,26,0.12));
  background: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a); font: inherit; font-size: 15px; white-space: nowrap; cursor: pointer;
  font-variant-numeric: tabular-nums; -webkit-tap-highlight-color: transparent; transition: background-color 140ms ease, border-color 140ms ease; }
.fs-choix[aria-pressed="true"] { border-color: var(--atlas-or, #B98B47); background: var(--atlas-rustTint, #ece9e1); }

.fs-deroulant { position: relative; display: block; overflow-y: auto; overscroll-behavior: contain; padding: 4px 0; border-bottom: 1px solid var(--atlas-line, rgba(28,28,26,0.12)); }
.fs-deroulant[hidden] { display: none; }
/* La police et la taille s'ouvrent contre leur bouton, vers le haut : le
   clavier est dessous, et une page ne peint rien sur lui. La taille tient deux
   centimètres et défile au doigt (sa demande du 8 décembre). */
.fs-flottant { position: absolute; z-index: 2; width: max-content; max-width: calc(100vw - 16px); overflow-y: auto; overscroll-behavior: contain; padding: 4px 0;
  background: var(--atlas-card, #faf9f5); border: 1px solid var(--atlas-line, rgba(28,28,26,0.12)); border-radius: 12px; box-shadow: 0 10px 28px rgba(28,28,26,0.18); }
.fs-flottant[hidden] { display: none; }
.fs-flottant[data-fs-rangee="taille"] { max-height: 124px; }
.fs-flottant[data-fs-rangee="police"] { max-height: 204px; }
.fs-flottant .fs-ligne { min-height: 40px; grid-template-columns: 16px auto auto; gap: 8px; padding: 0 14px 0 10px; font-size: 16px; white-space: nowrap; }
.fs-flottant .fs-ligne svg { width: 16px; height: 16px; }
.fs-ligne { display: grid; grid-template-columns: 22px 1fr auto; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 0 18px 0 14px;
  border: 0; background: transparent; color: var(--atlas-ink, #1c1c1a); font: inherit; font-size: 17px; text-align: left; cursor: pointer;
  font-variant-numeric: tabular-nums; -webkit-tap-highlight-color: transparent; transition: background-color 140ms ease; }
.fs-ligne[aria-pressed="true"] { background: var(--atlas-rustTint, #ece9e1); }
.fs-ligne:focus-visible { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: -2px; }
.fs-ligne svg { width: 18px; height: 18px; fill: none; stroke: var(--atlas-or, #B98B47); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; opacity: 0; }
.fs-ligne[aria-pressed="true"] svg { opacity: 1; }
.fs-ligne .fs-comme { font-family: var(--font-body); font-size: 13px; color: var(--atlas-muted, #8a8578); }

.fs-palette { padding: 12px; }
.fs-grille { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 6px; }
.fs-grille + .fs-grille { margin-top: 14px; }
.fs-case { aspect-ratio: 1; min-height: 28px; padding: 0; border: 0; border-radius: 6px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(28,28,26,0.1);
  -webkit-tap-highlight-color: transparent; }
.fs-case[aria-pressed="true"] { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: 2px; }
.fs-case:focus-visible { outline: 2px solid var(--atlas-ink, #1c1c1a); outline-offset: 2px; }
.fs-autre { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 44px; margin-top: 12px; padding: 0 4px; border: 0; background: transparent;
  color: var(--atlas-ink, #1c1c1a); font: inherit; font-size: 15px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.fs-arc { width: 26px; height: 26px; border-radius: 999px; background: conic-gradient(#f43, #fb2, #ee3, #4c4, #2cd, #36f, #a3f, #f3a, #f43); box-shadow: inset 0 0 0 1px rgba(28,28,26,0.1); }
.fs-spectre[hidden] { display: none; }
.fs-spectre { display: grid; gap: 14px; margin-top: 8px; }
.fs-sv { position: relative; height: 150px; border-radius: 8px; touch-action: none; cursor: crosshair;
  background: linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(var(--h, 30) 100% 50%)); }
.fs-teinte { position: relative; height: 28px; border-radius: 999px; touch-action: none; cursor: pointer;
  background: linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00); }
.fs-curseur { position: absolute; top: 50%; width: 24px; height: 24px; border-radius: 999px; border: 2px solid #fff; transform: translate(-50%, -50%);
  box-shadow: 0 1px 4px rgba(0,0,0,0.35); pointer-events: none; }
.fs-apercu-ligne { display: flex; align-items: center; gap: 12px; }
.fs-apercu { width: 36px; height: 36px; border-radius: 8px; box-shadow: inset 0 0 0 1px rgba(28,28,26,0.1); }
.fs-hexa { flex: 1; font-variant-numeric: tabular-nums; letter-spacing: 0.04em; color: var(--atlas-ink, #1c1c1a); font-size: 15px; }
.fs-appliquer { min-height: 44px; padding: 0 18px; border-radius: 999px; border: 1px solid var(--atlas-or, #B98B47); background: var(--atlas-rustTint, #ece9e1);
  color: var(--atlas-ink, #1c1c1a); font: inherit; font-size: 15px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
`;

// Dessinées au trait, du même pinceau que l'appli (1,6 px, bouts ronds).
const ICONES = {
  annuler: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  retablir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>',
  puces:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1.1" fill="currentColor" stroke="none"/></svg>',
  numeros:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6h10M10 12h10M10 18h10"/><text x="2.6" y="8.2">1</text><text x="2.6" y="14.2">2</text><text x="2.6" y="20.2">3</text></svg>',
  effacer: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h12M11 5l-3 14"/><path d="m14 14 6 6M20 14l-6 6"/></svg>',
  surligner:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 4.5 5 5-8 8H7v-4.5z"/><path d="m7 13-2.5 2.5V18h2.5"/><path d="M3.5 21.5h17" stroke="var(--atlas-or, #B98B47)" stroke-opacity="0.55" stroke-width="3"/></svg>',
  coche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  chevron: '<svg class="fs-chevron" viewBox="0 0 10 10" aria-hidden="true"><path d="m2.5 3.8 2.5 2.5 2.5-2.5"/></svg>',
};

// Joué dans la page, avant le script de `composer` : il prend les clics du
// bandeau pour lui, sinon la planche dirait « ouvre Gras ».
const SCRIPT_EN_PLUS = `
(() => {
  const PX_PAR_POINT = 16 / 9;
  let zoneCourante = null;
  let derniere = null;
  let tailleVoulue = 16;
  let enGeste = false;
  let minuteur = null;
  // Clavier ouvert, l'iPhone fait glisser ce qu'on voit : le haut de la page
  // n'est plus le haut de l'écran, et le message s'y perdait (8 décembre).
  const dire = (t) => {
    const d = document.querySelector(".planche-dit");
    d.style.top = Math.round((window.visualViewport ? visualViewport.offsetTop : 0) + 14) + "px";
    d.textContent = t; d.classList.add("visible");
    clearTimeout(minuteur); minuteur = setTimeout(() => d.classList.remove("visible"), 2800);
  };
  const element = (n) => (n && n.nodeType === 1 ? n : n && n.parentElement);
  const zoneDe = (n) => element(n)?.closest('[data-fs="zone"]') || null;
  const bandeau = () => document.querySelector("[data-planche]:not([hidden]) .fs-bandeau");
  const SURLIGNE = (() => {
    const or = getComputedStyle(document.documentElement).getPropertyValue("--atlas-or").trim() || "#B98B47";
    const [r, g, b] = (or.match(/^#([0-9a-f]{6})$/i) ? or.slice(1).match(/../g).map((x) => parseInt(x, 16)) : [185, 139, 71]);
    return "rgba(" + r + ", " + g + ", " + b + ", 0.24)";
  })();

  // ── La mémoire de chaque description : Annuler et Rétablir ──
  // Tenue ici plutôt que par le navigateur : les tailles et la correction
  // touchent le texte autrement que par ses commandes, et sa pile les perdrait.
  const histoires = new WeakMap();
  const histoire = (z) => { if (!histoires.has(z)) histoires.set(z, { avant: [], apres: [], frappe: 0, geste: true }); return histoires.get(z); };
  const position = (z, n, o) => { const r = document.createRange(); r.selectNodeContents(z); r.setEnd(n, o); return r.toString().length; };
  const choixEnChiffres = (z) => {
    const s = getSelection();
    if (!s.rangeCount || !z.contains(s.anchorNode)) return null;
    const r = s.getRangeAt(0);
    return [position(z, r.startContainer, r.startOffset), position(z, r.endContainer, r.endOffset)];
  };
  const poserChoix = (z, choix) => {
    const fin = z.textContent.length;
    const [d, f] = choix || [fin, fin];
    const trouver = (cible) => {
      const w = document.createTreeWalker(z, NodeFilter.SHOW_TEXT);
      let reste = cible;
      for (let t = w.nextNode(); t; t = w.nextNode()) { if (reste <= t.length) return [t, reste]; reste -= t.length; }
      return [z, z.childNodes.length];
    };
    const r = document.createRange();
    r.setStart(...trouver(d)); r.setEnd(...trouver(f));
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  };
  const photo = (z) => ({ html: z.innerHTML, choix: choixEnChiffres(z) });
  const retenir = (z) => { const h = histoire(z); h.avant.push(photo(z)); if (h.avant.length > 200) h.avant.shift(); h.apres.length = 0; };
  const revenir = (z, sens) => {
    const h = histoire(z);
    const de = sens === "annuler" ? h.avant : h.apres, vers = sens === "annuler" ? h.apres : h.avant;
    if (!de.length) { dire(sens === "annuler" ? "Rien à annuler." : "Rien à rétablir."); return; }
    vers.push(photo(z));
    const p = de.pop();
    z.innerHTML = p.html;
    z.focus({ preventScroll: true });
    poserChoix(z, p.choix);
    h.geste = true;
  };

  // ── Ce que la sélection porte déjà : les outils s'allument ──
  const choixDans = (z) => { const s = getSelection(); return s.rangeCount && z && z.contains(s.anchorNode) ? s : null; };
  const pointDuChoix = (z) => { const s = choixDans(z); return s ? element(s.anchorNode) : z; };
  const estSurligne = (z) => {
    for (let e = pointDuChoix(z); e && e !== z.parentElement; e = e.parentElement) {
      const f = e.style && e.style.backgroundColor;
      if (f && f !== "transparent" && !/rgba\\(0, 0, 0, 0\\)/.test(f)) return true;
    }
    return false;
  };
  const ETATS = { gras: "bold", italique: "italic", souligne: "underline", barre: "strikeThrough", puces: "insertUnorderedList", numeros: "insertOrderedList" };
  const premiereFamille = (pile) => pile.split(",")[0].replace(/["']/g, "").trim();
  const marquer = () => {
    const b = bandeau(), z = zoneCourante;
    if (!b || !z) return;
    const el = pointDuChoix(z);
    const calcule = getComputedStyle(el);
    const famille = premiereFamille(calcule.fontFamily);
    const px = parseFloat(calcule.fontSize);
    b.querySelectorAll("[data-fs-cmd]").forEach((o) => {
      const c = o.dataset.fsCmd;
      if (ETATS[c]) o.setAttribute("aria-pressed", String(!!choixDans(z) && document.queryCommandState(ETATS[c])));
      if (c === "surligne") o.setAttribute("aria-pressed", String(estSurligne(z)));
    });
    const connues = [...b.querySelectorAll("[data-fs-famille]")].map((o) => o.dataset.fsFamille).filter(Boolean);
    const sienne = connues.includes(famille) ? famille : "";
    b.querySelectorAll("[data-fs-famille]").forEach((o) => o.setAttribute("aria-pressed", String(o.dataset.fsFamille === sienne)));
    b.querySelectorAll("[data-fs-taille]").forEach((o) => o.setAttribute("aria-pressed", String(Math.abs(Number(o.dataset.fsTaille) - px) < 0.6)));
    b.querySelectorAll("[data-fs-couleur]").forEach((o) => o.setAttribute("aria-pressed", String(o.dataset.fsRgb === calcule.color)));
    // Comme Word : le bouton porte le nom de la police sous le curseur.
    const police = b.querySelector('[data-fs-menu="police"] .fs-nom');
    if (police) { police.style.fontFamily = calcule.fontFamily; police.textContent = sienne || "Police"; }
    const taille = b.querySelector('[data-fs-menu="taille"] .fs-nombre');
    if (taille) taille.textContent = String(Math.round((px / PX_PAR_POINT) * 2) / 2).replace(".", ",");
    const trait = b.querySelector('[data-fs-menu="couleur"] .fs-trait');
    if (trait) trait.style.background = calcule.color;
    const h = histoire(z);
    b.querySelector('[data-fs-cmd="annuler"]')?.setAttribute("aria-disabled", String(!h.avant.length));
    b.querySelector('[data-fs-cmd="retablir"]')?.setAttribute("aria-disabled", String(!h.apres.length));
  };

  // Le navigateur écrit les tailles en mots (« xxx-large »), et sur la balise
  // qu'il trouve sous le doigt, pas toujours sur un span : on lui fait poser
  // la plus grande, puis on la ramène à la taille choisie.
  const tailleEnClair = (z) => z.querySelectorAll('[style*="xxx-large"]').forEach((s) => (s.style.fontSize = tailleVoulue + "px"));

  // ── Corriger : l'orthographe seulement, jamais le sens ──
  // Dans l'appli, l'IA la relit ; ici, ses fautes du 8 décembre, connues.
  const FAUTES = [
    [/cot\\u00e9/g, "côté"], [/\\breduction\\b/g, "réduction"], [/\\bTaile\\b/g, "Taille"],
    [/E\\u0155able|Er\\u0301able/g, "Érable"], [/R\\u00e9hausse/g, "Rehausse"],
  ];
  const corriger = (z) => {
    let fautes = 0, espaces = 0;
    const w = document.createTreeWalker(z, NodeFilter.SHOW_TEXT);
    const textes = []; for (let t = w.nextNode(); t; t = w.nextNode()) textes.push(t);
    for (const t of textes) {
      const avant = t.data;
      const doubles = avant.replace(/ {2,}/g, " ");
      espaces += avant.length - doubles.length;
      const trouvailles = [];
      for (const [motif, juste] of FAUTES) for (const m of doubles.matchAll(motif)) trouvailles.push({ i: m.index, n: m[0].length, juste });
      if (!trouvailles.length) { if (doubles !== avant) t.data = doubles; continue; }
      trouvailles.sort((a, b) => a.i - b.i);
      const morceaux = document.createDocumentFragment();
      let curseur = 0;
      for (const f of trouvailles) {
        if (f.i < curseur) continue;
        morceaux.append(doubles.slice(curseur, f.i));
        const marque = document.createElement("span"); marque.className = "fs-corrige"; marque.textContent = f.juste;
        morceaux.append(marque);
        curseur = f.i + f.n; fautes++;
      }
      morceaux.append(doubles.slice(curseur));
      t.replaceWith(morceaux);
    }
    return { fautes, espaces };
  };

  const QUE_CHOISIR = "Touchez d’abord un mot, ou choisissez-en plusieurs.";
  const executer = (cmd, valeur, css) => { document.execCommand("styleWithCSS", false, css); document.execCommand(cmd, false, valeur); };

  // Comme Word : sans mots choisis, le geste prend le mot du curseur, et
  // Effacer prend la ligne ; le curseur revient ensuite à sa place. L'iPhone
  // pose le curseur au bout du mot touché, d'où « dans le mot ou contre lui ».
  // Sans cela, le surligné et l'effacement ne montraient rien (8 décembre).
  const MOT = /[\\p{L}\\p{N}-]/u;
  const SUR_LES_MOTS = new Set(["gras", "italique", "souligne", "barre", "surligne", "effacer", "appliquer-couleur"]);
  const ligneDe = (z, n) => { for (let e = element(n); e && e !== z; e = e.parentElement) if (e.tagName === "DIV" || e.tagName === "LI") return e; return z; };
  const etendue = (z, ici, toute) => {
    const ligne = ligneDe(z, ici.startContainer);
    const r = document.createRange();
    if (toute) { r.selectNodeContents(ligne); return ligne.textContent ? r : null; }
    const texte = ligne.textContent;
    const avant = document.createRange(); avant.selectNodeContents(ligne); avant.setEnd(ici.startContainer, ici.startOffset);
    let d = avant.toString().length, f = d;
    while (d > 0 && MOT.test(texte[d - 1])) d--;
    while (f < texte.length && MOT.test(texte[f])) f++;
    if (d === f) return null;
    const w = document.createTreeWalker(ligne, NodeFilter.SHOW_TEXT);
    let vu = 0, pose = false;
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      if (!pose && d < vu + t.length) { r.setStart(t, d - vu); pose = true; }
      if (pose && f <= vu + t.length) { r.setEnd(t, f - vu); break; }
      vu += t.length;
    }
    return r;
  };
  const faire = (o) => {
    const z = zoneCourante;
    if (!z) return;
    // Sur un téléphone, toucher le bandeau peut ôter le curseur du texte : on
    // le remet où il était avant d'agir.
    if (!choixDans(z)) { z.focus({ preventScroll: true }); if (derniere) { const s = getSelection(); s.removeAllRanges(); s.addRange(derniere); } }
    const cmd = o.dataset.fsCmd, menu = o.dataset.fsMenu;
    if (menu) { ouvrir(menu, o); return; }
    if (cmd === "annuler" || cmd === "retablir") { revenir(z, cmd); fermer(); marquer(); return; }
    if (cmd === "autre-couleur") { basculerSpectre(o); return; }
    const s = getSelection();
    let curseur = null;
    if (s.rangeCount && s.isCollapsed && (SUR_LES_MOTS.has(cmd) || o.dataset.fsFamille !== undefined || o.dataset.fsTaille || o.dataset.fsCouleur)) {
      const r = etendue(z, s.getRangeAt(0), cmd === "effacer");
      if (r) { curseur = choixEnChiffres(z); s.removeAllRanges(); s.addRange(r); }
      else if (cmd === "effacer") { dire("Rien à effacer ici."); return; }
      else if (cmd === "surligne") { dire(QUE_CHOISIR); return; }
    }
    const h = histoire(z);
    const avant = z.innerHTML;
    retenir(z); h.geste = true; enGeste = true;
    try {
      if (ETATS[cmd]) executer(ETATS[cmd], null, false);
      else if (cmd === "surligne") executer("hiliteColor", estSurligne(z) ? "transparent" : SURLIGNE, true);
      else if (cmd === "effacer") executer("removeFormat", null, false);
      else if (o.dataset.fsFamille !== undefined) executer("fontName", o.dataset.fsFamille || getComputedStyle(z).fontFamily, true);
      else if (o.dataset.fsTaille) { tailleVoulue = Number(o.dataset.fsTaille); executer("fontSize", "7", true); tailleEnClair(z); }
      else if (o.dataset.fsCouleur) executer("foreColor", o.dataset.fsCouleur, true);
      else if (cmd === "appliquer-couleur") { const hexa = enHexa(hsvEnRgb(spectre.h, spectre.s, spectre.v)); executer("foreColor", hexa, true); retenirCouleur(hexa); }
      else if (o.dataset.fsSymbole) executer("insertText", o.dataset.fsSymbole, false);
      else if (cmd === "corriger") {
        const { fautes, espaces } = corriger(z);
        if (!fautes && !espaces) { h.avant.pop(); dire("Aucune faute dans cette ligne."); }
        else dire((fautes ? fautes + (fautes > 1 ? " fautes corrigées" : " faute corrigée") : "Les espaces en trop sont retirés") + ". Annuler remet votre texte.");
        poserChoix(z, null);
      }
    } finally { enGeste = false; }
    if (cmd === "effacer" && z.innerHTML === avant) { h.avant.pop(); dire("Rien à effacer ici."); }
    if (curseur) poserChoix(z, curseur);
    // Encore choisis, les mots restent sous le voile de la sélection, et le
    // surligné ne se voit pas : le curseur passe au bout.
    else if (cmd === "surligne") getSelection().collapseToEnd();
    if (o.dataset.fsFamille !== undefined || o.dataset.fsTaille || o.dataset.fsCouleur || o.dataset.fsSymbole || cmd === "appliquer-couleur") fermer();
    marquer();
    degager();
  };

  // ── Le spectre : choisir exactement sa couleur ──
  let spectre = { h: 30, s: 0.6, v: 0.7 };
  const hsvEnRgb = (h, s, v) => { const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)].map((x) => Math.round(x * 255)); };
  const rgbEnHsv = (r, g, b) => {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    let h = 0;
    if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
  };
  const enHexa = (rgb) => "#" + rgb.map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase();
  const peindreSpectre = (b) => {
    const sp = b.querySelector(".fs-spectre");
    sp.style.setProperty("--h", spectre.h);
    const point = sp.querySelector(".fs-sv .fs-curseur");
    point.style.left = spectre.s * 100 + "%"; point.style.top = (1 - spectre.v) * 100 + "%";
    sp.querySelector(".fs-teinte .fs-curseur").style.left = (spectre.h / 360) * 100 + "%";
    const hexa = enHexa(hsvEnRgb(spectre.h, spectre.s, spectre.v));
    point.style.background = hexa;
    sp.querySelector(".fs-apercu").style.background = hexa;
    sp.querySelector(".fs-hexa").textContent = hexa;
  };
  const basculerSpectre = (o) => {
    const b = bandeau(), sp = b.querySelector(".fs-spectre");
    sp.hidden = !sp.hidden;
    o.setAttribute("aria-expanded", String(!sp.hidden));
    if (sp.hidden) return;
    // Il s'ouvre sur la couleur des mots choisis.
    const [r, g, bl] = getComputedStyle(pointDuChoix(zoneCourante)).color.match(/[0-9.]+/g).map(Number);
    spectre = rgbEnHsv(r, g, bl);
    if (spectre.s < 0.05) spectre = { ...spectre, h: spectre.h || 30 };
    peindreSpectre(b);
    sp.scrollIntoView({ block: "nearest" });
  };
  // Une couleur choisie au spectre se retrouve d'un toucher, en tête du nuancier.
  const retenirCouleur = (hexa) => {
    const vos = bandeau().querySelector(".fs-vos");
    vos.querySelector('[data-fs-couleur="' + hexa + '"][data-recente]')?.remove();
    const [r, g, bl] = hexa.slice(1).match(/../g).map((x) => parseInt(x, 16));
    const c = document.createElement("button");
    c.type = "button"; c.className = "fs-case"; c.dataset.fsCouleur = hexa; c.dataset.recente = "";
    c.dataset.fsRgb = "rgb(" + r + ", " + g + ", " + bl + ")"; c.style.background = hexa;
    c.setAttribute("aria-pressed", "false"); c.setAttribute("aria-label", "Votre couleur " + hexa);
    vos.children[3].after(c);
    [...vos.querySelectorAll("[data-recente]")].slice(6).forEach((x) => x.remove());
  };
  document.addEventListener("pointerdown", (ev) => {
    const sv = ev.target.closest("[data-fs-sv]"), barre = ev.target.closest("[data-fs-teinte]");
    const cible = sv || barre;
    if (!cible) return;
    ev.preventDefault();
    cible.setPointerCapture(ev.pointerId);
    const b = cible.closest(".fs-bandeau");
    const suivre = (e) => {
      const r = cible.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      if (sv) { spectre.s = x; spectre.v = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)); }
      else spectre.h = x * 359.9;
      peindreSpectre(b);
    };
    suivre(ev);
    const fin = () => { cible.removeEventListener("pointermove", suivre); cible.removeEventListener("pointerup", fin); cible.removeEventListener("pointercancel", fin); };
    cible.addEventListener("pointermove", suivre); cible.addEventListener("pointerup", fin); cible.addEventListener("pointercancel", fin);
  });

  // ── Les rangées qui s'ouvrent au-dessus du bandeau ──
  const fermer = () => {
    const b = bandeau();
    if (!b) return;
    b.querySelectorAll("[data-fs-rangee], .fs-spectre").forEach((r) => (r.hidden = true));
    b.querySelectorAll("[data-fs-menu], .fs-autre").forEach((m) => m.setAttribute("aria-expanded", "false"));
  };
  const ouvrir = (menu, o) => {
    const b = bandeau();
    const r = b.querySelector('[data-fs-rangee="' + menu + '"]');
    const deja = !r.hidden;
    fermer();
    if (deja) return;
    r.hidden = false; o.setAttribute("aria-expanded", "true");
    marquer();
    const choisi = r.querySelector('[aria-pressed="true"]');
    if (r.classList.contains("fs-rangee")) { choisi?.scrollIntoView({ inline: "center", block: "nearest" }); suite(r); }
    else {
      if (r.classList.contains("fs-flottant")) poserContre(r, o);
      else {
        // Le nuancier : jamais plus haut que la moitié de ce qu'on voit
        // au-dessus du clavier.
        const vu = window.visualViewport ? visualViewport.height : innerHeight;
        r.style.maxHeight = Math.round(Math.min(320, vu * 0.5)) + "px";
      }
      // Ouvert sur ce qui est choisi.
      r.scrollTop = choisi ? choisi.offsetTop - r.clientHeight / 2 + choisi.offsetHeight / 2 : 0;
    }
    degager();
  };
  // La liste se pose juste au-dessus de son bouton, son bord gauche sur le
  // sien, sans jamais sortir de l'écran.
  const poserContre = (r, o) => {
    const dedans = r.parentElement.getBoundingClientRect(), bouton = o.getBoundingClientRect();
    r.style.minWidth = Math.round(bouton.width) + "px";
    r.style.bottom = Math.round(dedans.bottom - bouton.top + 4) + "px";
    const gauche = Math.min(Math.max(bouton.left, 8), innerWidth - 8 - r.offsetWidth);
    r.style.left = Math.round(gauche - dedans.left) + "px";
  };
  // Le bord droit se fond tant qu'il reste des outils à faire venir.
  const suite = (r) => { r.dataset.suite = r.scrollLeft + r.clientWidth < r.scrollWidth - 4 ? "oui" : "non"; };
  document.addEventListener("scroll", (ev) => {
    if (!ev.target.classList?.contains("fs-rangee")) return;
    suite(ev.target);
    // Le bouton part avec les outils : sa liste ne reste pas en l'air.
    if (ev.target.closest(".fs-bandeau")?.querySelector(".fs-flottant:not([hidden])")) fermer();
  }, true);
  // Toucher ailleurs que dans le bandeau referme ce qui y est ouvert.
  document.addEventListener("pointerdown", (ev) => { if (!ev.target.closest?.(".fs-bandeau")) fermer(); }, true);

  // Le bandeau se pose sur le clavier, et le texte qu'on écrit reste au-dessus.
  const placer = () => {
    const b = bandeau(), vv = window.visualViewport;
    if (!b || !vv) return;
    b.style.bottom = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop)) + "px";
  };
  const degager = () => {
    const b = bandeau(), z = zoneCourante;
    if (!b || b.hidden || !z) return;
    const s = choixDans(z);
    const cadre = z.getBoundingClientRect();
    let dessus = cadre.top, bas = cadre.bottom;
    if (s) { const rr = s.getRangeAt(0).getClientRects(); if (rr.length) { dessus = rr[0].top; bas = rr[rr.length - 1].bottom; } }
    // Les mots choisis restent entre le haut de l'écran et le bandeau, dans les
    // deux sens : une taille annulée peut les avoir laissés au-dessus.
    const plafond = (window.visualViewport ? visualViewport.offsetTop : 0) + 16, plancher = b.getBoundingClientRect().top - 12;
    if (bas > plancher && dessus - (bas - plancher) >= plafond) window.scrollBy({ top: bas - plancher, behavior: "smooth" });
    else if (bas > plancher || dessus < plafond) window.scrollBy({ top: dessus - plafond, behavior: "smooth" });
  };
  if (window.visualViewport) { visualViewport.addEventListener("resize", () => { placer(); degager(); }); visualViewport.addEventListener("scroll", placer); }

  document.addEventListener("selectionchange", () => {
    const s = getSelection();
    if (s.rangeCount && zoneDe(s.anchorNode)) derniere = s.getRangeAt(0).cloneRange();
    marquer();
  });
  document.addEventListener("beforeinput", (ev) => {
    const z = zoneDe(ev.target);
    if (!z || enGeste) return;
    const h = histoire(z), maintenant = Date.now();
    // Une photo par élan de frappe, pas une par lettre.
    if (h.geste || maintenant - h.frappe > 900) retenir(z);
    h.frappe = maintenant; h.geste = false;
  });
  document.addEventListener("input", (ev) => { const z = zoneDe(ev.target); if (z) { tailleEnClair(z); marquer(); degager(); } });

  // Le bandeau ne prend pas la main : la sélection reste sous le doigt.
  document.addEventListener("mousedown", (ev) => { if (ev.target.closest(".fs-bandeau")) ev.preventDefault(); }, true);
  document.addEventListener("click", (ev) => {
    const o = ev.target.closest(".fs-bandeau [data-fs-cmd], .fs-bandeau [data-fs-menu], .fs-bandeau .fs-choix, .fs-bandeau .fs-ligne, .fs-bandeau .fs-case");
    if (!o) return;
    ev.stopPropagation(); ev.preventDefault();
    faire(o);
  }, true);

  const montrer = (oui) => {
    const b = bandeau();
    if (!b) return;
    b.hidden = !oui;
    if (!oui) { fermer(); return; }
    placer();
    b.querySelectorAll(".fs-rangee").forEach(suite);
    marquer();
    setTimeout(degager, 320);
  };
  document.addEventListener("focusin", (ev) => { const z = zoneDe(ev.target); if (z) { zoneCourante = z; montrer(true); } });
  document.addEventListener("focusout", (ev) => {
    const z = zoneDe(ev.target);
    if (!z) return;
    setTimeout(() => { const a = document.activeElement; if (!zoneDe(a) && !a?.closest(".fs-bandeau")) montrer(false); }, 180);
  });
  // Changer d'étape ferme le bandeau de l'autre.
  document.addEventListener("click", (ev) => { if (ev.target.closest(".planche-etapes")) { zoneCourante = null; document.querySelectorAll(".fs-bandeau").forEach((b) => (b.hidden = true)); } });
})();
`;

// Jouée dans la page au moment de composer : elle ne voit rien de ce fichier.
const retouches = (etat, { description, style, icones, familles, tailles, sesCouleurs, nuancier }) => {
  const DITS = {
    a: "A : tout ce que Word propose, dans un bandeau posé sur le clavier.",
    b: "B : l’essentiel, et deux outils pour vos devis. La police se choisit une fois pour tout le devis, dans les réglages des documents.",
  };
  document.querySelectorAll(".planche-etapes button").forEach((b) => (b.dataset.dit = DITS[b.dataset.va]));
  document.head.insertAdjacentHTML("beforeend", `<style>${style}</style>`);

  const enLignes = (texte, titres) =>
    texte
      .split("\n")
      .map((l, i, toutes) => {
        if (!l) return "<div><br></div>";
        const sur = l.replace(/&/g, "&amp;").replace(/</g, "&lt;");
        // Le nom de chaque arbre en gras : ce que ça donne se voit avant d'essayer.
        return titres && (i === 0 || !toutes[i - 1]) ? `<div><b>${sur}</b></div>` : `<div>${sur}</div>`;
      })
      .join("");

  const outil = (attrs, contenu, nom) => `<button type="button" class="fs-outil" ${attrs} aria-label="${nom}">${contenu}</button>`;
  const sep = '<span class="fs-sep" aria-hidden="true"></span>';
  const annulerRetablir =
    outil('data-fs-cmd="annuler" aria-disabled="true"', icones.annuler, "Annuler") +
    outil('data-fs-cmd="retablir" aria-disabled="true"', icones.retablir, "Rétablir");
  const G = outil('data-fs-cmd="gras" aria-pressed="false"', "<b>G</b>", "Gras");
  const I = outil('data-fs-cmd="italique" aria-pressed="false"', '<span class="fs-lettre-i">I</span>', "Italique");
  const S = outil('data-fs-cmd="souligne" aria-pressed="false"', '<span class="fs-lettre-s">S</span>', "Souligné");
  const barre = outil('data-fs-cmd="barre" aria-pressed="false"', '<span class="fs-lettre-b">ab</span>', "Barré");
  const surligne = outil('data-fs-cmd="surligne" aria-pressed="false"', icones.surligner, "Surligner");
  const puces = outil('data-fs-cmd="puces" aria-pressed="false"', icones.puces, "Liste à puces");
  const numeros = outil('data-fs-cmd="numeros" aria-pressed="false"', icones.numeros, "Liste numérotée");
  const effacer = outil('data-fs-cmd="effacer"', icones.effacer, "Effacer la mise en forme");
  const menu = (cle, contenu, nom) => outil(`data-fs-menu="${cle}" aria-expanded="false"`, contenu + icones.chevron, nom);

  const choix = (attrs, contenu, nom, style = "") =>
    `<button type="button" class="fs-choix" ${attrs} aria-pressed="false"${nom ? ` aria-label="${nom}"` : ""}${style ? ` style="${style}"` : ""}>${contenu}</button>`;
  const rangee = (cle, contenu, nom) =>
    `<div class="fs-rangee fs-sous-rangee" data-fs-rangee="${cle}" role="group" aria-label="${nom}" hidden>${contenu}</div>`;
  const POINT = 16 / 9;
  const px = (pt) => Math.round(pt * POINT * 10) / 10;

  // A : la police et la taille se déroulent contre leur bouton, comme dans
  // Word, et défilent.
  const deroulant = (cle, contenu, nom) =>
    `<div class="fs-flottant" data-fs-rangee="${cle}" role="group" aria-label="${nom}" hidden>${contenu}</div>`;
  const ligne = (attrs, contenu, nom, apres = "") =>
    `<button type="button" class="fs-ligne" ${attrs} aria-pressed="false"${nom ? ` aria-label="${nom}"` : ""}>${icones.coche}${contenu}<span class="fs-comme">${apres}</span></button>`;
  const polices = familles
    .map((f) =>
      ligne(
        `data-fs-famille="${f.fichier ? f.nom : ""}"`,
        f.fichier ? `<span style="font-family: '${f.nom}'">${f.nom}</span>` : `<span>${f.nom}</span>`,
        null,
        f.comme ? `comme ${f.comme}` : ""
      )
    )
    .join("");
  const taillesWord = tailles
    .map((pt) => ligne(`data-fs-taille="${px(pt)}"`, `<span>${String(pt).replace(".", ",")}</span>`, `${String(pt).replace(".", ",")} points`))
    .join("");
  const taillesConseil = [
    ["Petit", 8],
    ["Normal", 9],
    ["Grand", 11],
  ]
    .map(([mot, pt]) => choix(`data-fs-taille="${px(pt)}"`, mot, null, `font-size: ${Math.min(px(pt), 19)}px`))
    .join("");
  // Ses couleurs d'abord (et celles qu'il prendra au spectre), puis le nuancier.
  const kase = (c) =>
    `<button type="button" class="fs-case" data-fs-couleur="${c.hexa}" data-fs-rgb="${c.rgb}" aria-pressed="false" aria-label="${c.nom}" style="background:${c.hexa}"></button>`;
  const couleurs =
    `<div class="fs-grille fs-vos">${sesCouleurs.map(kase).join("")}</div>` +
    `<div class="fs-grille">${nuancier.flat().map(kase).join("")}</div>` +
    `<button type="button" class="fs-autre" data-fs-cmd="autre-couleur" aria-expanded="false"><span class="fs-arc" aria-hidden="true"></span>Autre couleur</button>` +
    `<div class="fs-spectre" hidden>` +
    `<div class="fs-sv" data-fs-sv role="img" aria-label="Clarté et intensité"><span class="fs-curseur"></span></div>` +
    `<div class="fs-teinte" data-fs-teinte role="img" aria-label="Teinte"><span class="fs-curseur"></span></div>` +
    `<div class="fs-apercu-ligne"><span class="fs-apercu" aria-hidden="true"></span><span class="fs-hexa"></span>` +
    `<button type="button" class="fs-appliquer" data-fs-cmd="appliquer-couleur">Appliquer</button></div>` +
    `</div>`;
  const symboles = ["m²", "m³", "ø", "°", "×", "½"]
    .map((t) => choix(`data-fs-symbole="${t}"`, t, null))
    .join("");

  const BANDEAUX = {
    a:
      deroulant("police", polices, "Police") +
      deroulant("taille", taillesWord, "Taille") +
      `<div class="fs-deroulant fs-palette" data-fs-rangee="couleur" role="group" aria-label="Couleur du texte" hidden>${couleurs}</div>` +
      `<div class="fs-rangee" role="toolbar" aria-label="Mise en forme">` +
      annulerRetablir +
      sep +
      menu("police", '<span class="fs-nom fs-mot" style="padding:0; max-width: 7.5em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">Police</span>', "Police") +
      menu("taille", '<span class="fs-nombre fs-mot" style="padding:0">9</span>', "Taille") +
      sep +
      G + I + S + barre +
      menu("couleur", '<span class="fs-lettre-a">A<span class="fs-trait"></span></span>', "Couleur du texte") +
      surligne +
      sep +
      puces + numeros +
      sep +
      effacer +
      "</div>",
    b:
      rangee("taille", taillesConseil, "Taille") +
      rangee("symboles", symboles, "Unités") +
      `<div class="fs-rangee" role="toolbar" aria-label="Mise en forme">` +
      annulerRetablir +
      sep +
      G + S + surligne +
      menu("taille", '<span class="fs-tailles" aria-hidden="true"><span style="font-size:13px">A</span><span style="font-size:19px">A</span></span>', "Taille") +
      puces +
      sep +
      menu("symboles", '<span class="fs-mot" style="padding:0">m²</span>', "Unités") +
      outil('data-fs-cmd="corriger"', '<span class="fs-mot" style="padding:0">Corriger</span>', "Corriger l’orthographe") +
      "</div>",
  };

  for (const nom of ["a", "b"]) {
    const e = etat(nom);
    e.querySelectorAll(".gl-feuille").forEach((n) => n.remove());
    e.querySelectorAll("[data-gl]").forEach((n) => n.removeAttribute("data-gl"));
    e.querySelectorAll("link").forEach((l) => l.remove());
    // L'écran du 8 décembre : plus de hauteur maximale sur les lignes.
    e.querySelectorAll(".atlas-ligne").forEach((l) => l.style.removeProperty("max-height"));

    // Chaque description garde sa mise en forme : la même lettre, la même place.
    e.querySelectorAll('textarea[aria-label^="Description"]').forEach((champ) => {
      const premiere = champ.getAttribute("aria-label") === "Description 1";
      const zone = document.createElement("div");
      zone.setAttribute("contenteditable", "true");
      zone.setAttribute("role", "textbox");
      zone.setAttribute("aria-multiline", "true");
      zone.setAttribute("aria-label", champ.getAttribute("aria-label"));
      zone.dataset.fs = "zone";
      zone.className = champ.className;
      zone.setAttribute("style", champ.getAttribute("style"));
      zone.style.removeProperty("height");
      zone.innerHTML = enLignes(premiere ? description : champ.textContent, premiere);
      champ.replaceWith(zone);
    });

    // Trois arbres au forfait, au montant que la ligne portait (500 €) : les
    // totaux du devis ne bougent pas.
    const ligne = e.querySelector('[aria-label="Description 1"]').closest(".atlas-ligne");
    ligne.querySelector('[aria-label="Quantité 1"]').setAttribute("value", "1");
    const unite = ligne.querySelector('[aria-label="Unité 1"]');
    unite.setAttribute("value", "forfait");
    unite.style.setProperty("--largeur-unite", e.querySelector('[aria-label="Unité 2"]').style.getPropertyValue("--largeur-unite"));
    ligne.querySelector('[aria-label="Prix unitaire 1"]').setAttribute("value", "500");

    const b = document.createElement("div");
    b.className = "fs-bandeau";
    b.hidden = true;
    b.innerHTML = `<div class="fs-dedans">${BANDEAUX[nom]}</div>`;
    e.appendChild(b);

    const apercu = [...e.querySelectorAll("button, a")].find((x) => x.textContent.trim() === "Aperçu du PDF");
    if (apercu) apercu.dataset.dit = "La mise en forme part telle quelle sur le PDF du client.";
  }
};

const taille = await composer({
  css: feuille,
  etats,
  etapes: ETAPES,
  titre: "Mise en forme",
  surtitre: "Le devis",
  retouches,
  donnees: {
    description: SA_DESCRIPTION,
    style: STYLE,
    icones: ICONES,
    familles: FAMILLES,
    tailles: TAILLES,
    sesCouleurs: SES_COULEURS,
    nuancier: NUANCIER,
  },
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie: SORTIE,
});
console.log(`${SORTIE} : ${Math.round(taille / 1024)} Ko`);
