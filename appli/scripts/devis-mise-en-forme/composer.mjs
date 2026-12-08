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
// Les polices proposées sont les SIX de l'allure de ses documents, et rien
// d'autre : ce sont les seules que le PDF sait embarquer. Leurs fichiers sont
// ceux du PDF (`src/server/pdf/polices/`). La taille normale d'une ligne, sur
// le PDF, est de 9 points (`document-commun.ts`), et 16 px à l'écran.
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
const POLICES = fileURLToPath(new URL("../../../src/server/pdf/polices/", import.meta.url));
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

// Les six de `TYPOGRAPHIES`, dans son ordre. « Celle d'aujourd'hui » est celle
// de l'appareil : elle n'embarque rien.
const FAMILLES = [
  { nom: "Celle d'aujourd'hui", famille: null },
  { nom: "Inter", famille: "Inter", fichier: "inter" },
  { nom: "Lato", famille: "Lato", fichier: "lato" },
  { nom: "Archivo Narrow", famille: "Archivo Narrow", fichier: "archivo-narrow" },
  { nom: "EB Garamond", famille: "EB Garamond", fichier: "eb-garamond" },
  { nom: "Merriweather", famille: "Merriweather", fichier: "merriweather" },
];
const fontes = FAMILLES.filter((f) => f.fichier)
  .flatMap((f) =>
    [400, 700].map(
      (graisse) =>
        `@font-face { font-family: "${f.famille}"; font-weight: ${graisse}; font-display: swap; src: url(data:font/ttf;base64,${readFileSync(
          `${POLICES}${f.fichier}-${graisse}.ttf`
        ).toString("base64")}) format("truetype"); }`
    )
  )
  .join("\n");

const STYLE = `
${fontes}
[data-fs="zone"] { white-space: pre-wrap; min-height: 23px; cursor: text; -webkit-user-select: text; user-select: text; caret-color: var(--atlas-or, #B98B47); outline: none; }
[data-fs="zone"]:focus { background: var(--voile-champ); }
[data-fs="zone"] b, [data-fs="zone"] strong { font-weight: 700; }
[data-fs="zone"] u { text-decoration-thickness: 1px; text-underline-offset: 3px; }
[data-fs="zone"] strike { text-decoration-thickness: 1px; }
[data-fs="zone"] ul, [data-fs="zone"] ol { margin: 0; padding-left: 1.3em; }
[data-fs="zone"] li::marker { color: var(--atlas-or, #B98B47); }
[data-fs="zone"] ::selection { background: color-mix(in srgb, var(--atlas-or, #B98B47) 32%, transparent); }
.fs-corrige { text-decoration: underline 2px; text-underline-offset: 3px; animation: fs-corrige 2.6s ease-out forwards; }
@keyframes fs-corrige { 0%, 55% { text-decoration-color: var(--atlas-or, #B98B47); } 100% { text-decoration-color: transparent; } }

.fs-bandeau { position: fixed; left: 0; right: 0; bottom: 0; z-index: 60; background: var(--atlas-card, #faf9f5);
  border-top: 1px solid var(--atlas-line, rgba(28,28,26,0.12)); padding-bottom: env(safe-area-inset-bottom); }
.fs-bandeau[hidden] { display: none; }
.fs-dedans { max-width: 28rem; margin: 0 auto; }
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
.fs-pastille { width: 44px; min-height: 44px; padding: 0; display: inline-flex; align-items: center; justify-content: center; }
.fs-pastille span { width: 24px; height: 24px; border-radius: 999px; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.08); }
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
  const dire = (t) => { const d = document.querySelector(".planche-dit"); d.textContent = t; d.classList.add("visible"); clearTimeout(minuteur); minuteur = setTimeout(() => d.classList.remove("visible"), 2800); };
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
    b.querySelectorAll("[data-fs-famille]").forEach((o) => o.setAttribute("aria-pressed", String(o.dataset.fsFamille === famille || (!o.dataset.fsFamille && !/Inter|Lato|Archivo|Garamond|Merriweather/.test(famille)))));
    b.querySelectorAll("[data-fs-taille]").forEach((o) => o.setAttribute("aria-pressed", String(Math.abs(Number(o.dataset.fsTaille) - px) < 0.6)));
    b.querySelectorAll("[data-fs-couleur]").forEach((o) => o.setAttribute("aria-pressed", String(o.dataset.fsRgb === calcule.color)));
    const police = b.querySelector('[data-fs-menu="police"] .fs-nom');
    if (police) police.style.fontFamily = calcule.fontFamily;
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

  const QUE_CHOISIR = "Choisissez d’abord des mots : restez appuyé sur un mot, puis tirez.";
  const executer = (cmd, valeur, css) => { document.execCommand("styleWithCSS", false, css); document.execCommand(cmd, false, valeur); };
  const faire = (o) => {
    const z = zoneCourante;
    if (!z) return;
    // Sur un téléphone, toucher le bandeau peut ôter le curseur du texte : on
    // le remet où il était avant d'agir.
    if (!choixDans(z)) { z.focus({ preventScroll: true }); if (derniere) { const s = getSelection(); s.removeAllRanges(); s.addRange(derniere); } }
    const cmd = o.dataset.fsCmd, menu = o.dataset.fsMenu;
    if (menu) { ouvrir(menu, o); return; }
    if (cmd === "annuler" || cmd === "retablir") { revenir(z, cmd); fermer(); marquer(); return; }
    const s = getSelection();
    const vide = !s.rangeCount || s.isCollapsed;
    if (cmd === "effacer" && vide) { dire(QUE_CHOISIR); return; }
    const h = histoire(z);
    retenir(z); h.geste = true; enGeste = true;
    try {
      if (ETATS[cmd]) executer(ETATS[cmd], null, false);
      else if (cmd === "surligne") executer("hiliteColor", estSurligne(z) ? "transparent" : SURLIGNE, true);
      else if (cmd === "effacer") executer("removeFormat", null, false);
      else if (o.dataset.fsFamille !== undefined) executer("fontName", o.dataset.fsFamille || getComputedStyle(z).fontFamily, true);
      else if (o.dataset.fsTaille) { tailleVoulue = Number(o.dataset.fsTaille); executer("fontSize", "7", true); tailleEnClair(z); }
      else if (o.dataset.fsCouleur) executer("foreColor", o.dataset.fsCouleur, true);
      else if (o.dataset.fsSymbole) executer("insertText", o.dataset.fsSymbole, false);
      else if (cmd === "corriger") {
        const { fautes, espaces } = corriger(z);
        if (!fautes && !espaces) { h.avant.pop(); dire("Aucune faute dans cette ligne."); }
        else dire((fautes ? fautes + (fautes > 1 ? " fautes corrigées" : " faute corrigée") : "Les espaces en trop sont retirés") + ". Annuler remet votre texte.");
        poserChoix(z, null);
      }
    } finally { enGeste = false; }
    if (o.dataset.fsFamille !== undefined || o.dataset.fsTaille || o.dataset.fsCouleur || o.dataset.fsSymbole) fermer();
    marquer();
    degager();
  };

  // ── Les rangées qui s'ouvrent au-dessus du bandeau ──
  const fermer = () => { const b = bandeau(); if (!b) return; b.querySelectorAll(".fs-sous-rangee").forEach((r) => (r.hidden = true)); b.querySelectorAll("[data-fs-menu]").forEach((m) => m.setAttribute("aria-expanded", "false")); };
  const ouvrir = (menu, o) => {
    const b = bandeau();
    const r = b.querySelector('[data-fs-rangee="' + menu + '"]');
    const deja = !r.hidden;
    fermer();
    if (deja) return;
    r.hidden = false; o.setAttribute("aria-expanded", "true");
    r.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: "center", block: "nearest" });
    suite(r); marquer(); degager();
  };
  // Le bord droit se fond tant qu'il reste des outils à faire venir.
  const suite = (r) => { r.dataset.suite = r.scrollLeft + r.clientWidth < r.scrollWidth - 4 ? "oui" : "non"; };
  document.addEventListener("scroll", (ev) => { if (ev.target.classList?.contains("fs-rangee")) suite(ev.target); }, true);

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
    let bas = z.getBoundingClientRect().bottom;
    if (s) { const rr = s.getRangeAt(0).getClientRects(); if (rr.length) bas = rr[rr.length - 1].bottom; }
    const haut = b.getBoundingClientRect().top;
    if (bas > haut - 12) window.scrollBy({ top: bas - haut + 24, behavior: "smooth" });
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
    const o = ev.target.closest(".fs-bandeau [data-fs-cmd], .fs-bandeau [data-fs-menu], .fs-bandeau .fs-choix");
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
const retouches = (etat, { description, style, icones, familles }) => {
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

  const polices = familles
    .map((f) => choix(`data-fs-famille="${f.famille ?? ""}"`, f.nom, null, f.famille ? `font-family: '${f.famille}'` : ""))
    .join("");
  const taillesWord = [8, 9, 10, 11, 12, 14, 16, 18, 20]
    .map((pt) => choix(`data-fs-taille="${px(pt)}"`, String(pt), `${pt} points`))
    .join("");
  const taillesConseil = [
    ["Petit", 8],
    ["Normal", 9],
    ["Grand", 11],
  ]
    .map(([mot, pt]) => choix(`data-fs-taille="${px(pt)}"`, mot, null, `font-size: ${Math.min(px(pt), 19)}px`))
    .join("");
  // L'or et les deux teintes de l'allure de ses documents, et l'encre.
  const couleurs = [
    ["Noir", "#1c1c1a", "rgb(28, 28, 26)"],
    ["Doré", "#b98b47", "rgb(185, 139, 71)"],
    ["Vert pin", "#2f3b2f", "rgb(47, 59, 47)"],
    ["Bordeaux", "#6e2433", "rgb(110, 36, 51)"],
  ]
    .map(
      ([nom, hexa, rgb]) =>
        `<button type="button" class="fs-choix fs-pastille" data-fs-couleur="${hexa}" data-fs-rgb="${rgb}" aria-pressed="false" aria-label="${nom}"><span style="background:${hexa}"></span></button>`
    )
    .join("");
  const symboles = ["m²", "m³", "ø", "°", "×", "½"]
    .map((t) => choix(`data-fs-symbole="${t}"`, t, null))
    .join("");

  const BANDEAUX = {
    a:
      rangee("police", polices, "Police") +
      rangee("taille", taillesWord, "Taille") +
      rangee("couleur", couleurs, "Couleur du texte") +
      `<div class="fs-rangee" role="toolbar" aria-label="Mise en forme">` +
      annulerRetablir +
      sep +
      menu("police", '<span class="fs-nom fs-mot" style="padding:0">Police</span>', "Police") +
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
    familles: FAMILLES.map(({ nom, famille }) => ({ nom, famille })),
  },
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie: SORTIE,
});
console.log(`${SORTIE} : ${Math.round(taille / 1024)} Ko`);
