// Compose la planche du scan automatique (`appli/soignee/ticket-scan-automatique.html`)
// sur le VRAI écran Ma TVA, figé par `figer.mjs`. Seul s'ajoute ce qu'ouvre
// « Scanner un ticket » : un viseur qui cherche le ticket en direct et se
// déclenche seul quand il est net et immobile. Usage :
//   node appli/scripts/ticket-scan-automatique/composer.mjs <dossier de figer.mjs> <sortie.html>
//
// Le viseur est `viseur.js`, inséré tel quel. Ce qu'il fait d'une photo est le
// CODE DE L'APPLI, assemblé ici à chaque composition depuis `src/` : la règle
// du ticket (`src/lib/redresser-ticket.ts`), la lecture de la photo
// (`src/components/atlas/nettoyer-photo.ts`) et la reconnaissance d'un PDF
// (`src/lib/type-de-fichier.ts`). Aucune copie à la main : une règle changée
// dans `src/` entre dans la planche à sa prochaine composition.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const ICI = dirname(fileURLToPath(import.meta.url));
const [S, SORTIE] = process.argv.slice(2);
const corps = JSON.parse(readFileSync(`${S}/ma-tva.json`, "utf8"));
const VISEUR = readFileSync(join(ICI, "viseur.js"), "utf8");
const RACINE = join(ICI, "../../..");

/** Le code de l'appli dont le viseur se sert, assemblé depuis `src/` en un seul script. */
async function codeDeLAppli() {
  const { build } = createRequire(import.meta.url)("esbuild");
  const r = await build({
    stdin: {
      contents: [
        'export * from "@/lib/redresser-ticket";',
        'export { lirePhotoDuTicket, ticketSurSesCoins } from "@/components/atlas/nettoyer-photo";',
        'export { estUnPdf } from "@/lib/type-de-fichier";',
      ].join("\n"),
      resolveDir: RACINE,
      loader: "ts",
    },
    tsconfig: join(RACINE, "tsconfig.json"),
    bundle: true,
    format: "iife",
    globalName: "CodeDeLAppli",
    target: "es2020",
    write: false,
  });
  return r.outputFiles[0].text;
}

const STYLE = `
.planche-tete .a-trancher { margin: 12px 0 0; padding: 0 0 0 18px; font-size: 14px; line-height: 1.45; color: var(--atlas-ink, #1c1c1a); }
.planche-tete .a-trancher li + li { margin-top: 4px; }
.planche-tete .a-trancher-titre { margin: 12px 0 0; font-size: 11px; font-weight: 600; letter-spacing: 0.24em; text-transform: uppercase; color: var(--atlas-orTexte, #8b6835); }
.planche-dit { z-index: 300 !important; }
#planche-mesure { margin: 10px 0 0; font-size: 13px; letter-spacing: 0; text-transform: none; font-weight: 500; color: var(--atlas-inkSoft, #4a4a44); }

#viseur { position: fixed; inset: 0; z-index: 200; max-width: 520px; margin: 0 auto; display: grid; grid-template-rows: auto 1fr auto;
  background: #000; color: #fff; font-family: var(--font-sans); -webkit-user-select: none; user-select: none; }
#viseur[hidden] { display: none; }
.viseur-haut { display: flex; align-items: center; justify-content: space-between; padding: calc(env(safe-area-inset-top) + 10px) 14px 10px; }
.viseur-rond { display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: rgba(255,255,255,0.14); color: #fff; cursor: pointer; }
.viseur-rond svg { width: 20px; height: 20px; }
#viseur-auto { min-width: 92px; min-height: 40px; padding: 0 16px; border: 0; border-radius: 999px; font: 600 15px/1 var(--font-sans); cursor: pointer;
  background: rgba(255,255,255,0.14); color: #fff; }
#viseur-auto[aria-pressed="true"] { background: var(--atlas-or, #b98b47); color: #1c1c1a; }
.viseur-scene { position: relative; overflow: hidden; background: #000; }
.viseur-scene video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.viseur-scene svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
#viseur-contour { fill: rgba(255,255,255,0.06); stroke: rgba(255,255,255,0.85); stroke-width: 2.5; stroke-dasharray: 8 7; stroke-linejoin: round; }
#viseur-contour.sur { fill: color-mix(in srgb, var(--atlas-or, #b98b47) 18%, transparent); stroke: var(--atlas-or, #b98b47); stroke-width: 3.5; stroke-dasharray: none; }
#viseur-indice { position: absolute; left: 50%; top: 14px; transform: translateX(-50%); padding: 8px 16px; border-radius: 999px; white-space: nowrap;
  background: rgba(0,0,0,0.6); font-size: 16px; font-weight: 600; }
#viseur-indice[hidden] { display: none; }
.viseur-bas { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 16px 18px calc(env(safe-area-inset-bottom) + 20px); }
#viseur-photos { justify-self: start; display: inline-flex; flex-direction: column; align-items: center; gap: 4px; min-width: 64px; min-height: 56px;
  border: 0; background: none; color: #fff; font: 500 13px/1 var(--font-sans); cursor: pointer; }
#viseur-photos svg { width: 26px; height: 26px; }
#viseur-declencheur { --p: 0; width: 78px; height: 78px; border: 0; padding: 0; border-radius: 50%; cursor: pointer; display: grid; place-items: center;
  background: conic-gradient(var(--atlas-or, #b98b47) calc(var(--p) * 1turn), rgba(255,255,255,0.4) 0); }
#viseur-declencheur span { width: 64px; height: 64px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 3px #000; }
#viseur.eclair .viseur-scene::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: #fff; animation: viseur-eclair 380ms ease-out forwards; }
@keyframes viseur-eclair { from { opacity: 0.85; } to { opacity: 0; } }

#viseur-sans-camera { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; gap: 12px; padding: 24px; text-align: center; background: #111; }
#viseur-sans-camera[hidden] { display: none; }
#viseur-sans-camera p { margin: 0 0 6px; font-size: 17px; font-weight: 600; }
.viseur-doux { min-height: 48px; padding: 0 20px; border: 0; border-radius: 999px; font: 600 16px/1 var(--font-sans); cursor: pointer; background: rgba(255,255,255,0.16); color: #fff; }

#viseur-resultat { position: absolute; inset: 0; z-index: 2; display: grid; grid-template-rows: auto 1fr auto; gap: 12px;
  padding: calc(env(safe-area-inset-top) + 18px) 20px calc(env(safe-area-inset-bottom) + 18px); background: var(--atlas-cream, #f5f3ee); color: var(--atlas-ink, #1c1c1a); }
#viseur-resultat[hidden] { display: none; }
#viseur-titre { margin: 0; font-family: var(--font-display); font-size: 26px; line-height: 1.15; font-weight: 400; }
#viseur-avis { margin: 6px 0 0; padding: 10px 14px; border-radius: 14px; font-size: 15px; line-height: 1.4;
  background: var(--atlas-carteAmbreFond, #f6ecd8); color: var(--atlas-carteAmbreTexte, #6b4d1f); }
#viseur-avis[hidden] { display: none; }
.viseur-apercu { display: grid; place-items: center; min-height: 0; padding: 12px; border-radius: 16px; background: var(--atlas-rustTint, #ece9e1); }
#viseur-apercu { display: block; max-width: 100%; max-height: 100%; width: auto; height: auto; background: #fff; box-shadow: 0 6px 16px -8px rgba(28,28,26,0.45); }
.viseur-gestes { display: grid; gap: 2px; }
#viseur-continuer { min-height: 52px; border: 0; border-radius: 999px; font: 600 16px/1 var(--font-sans); cursor: pointer;
  background: var(--atlas-plein, #1c1c1a); color: var(--atlas-card, #fff); }
#viseur-reprendre { min-height: 48px; border: 0; background: none; font: 600 16px/1 var(--font-sans); cursor: pointer; color: var(--atlas-orTexte, #8b6835); }
#viseur-resultat:not([data-genre="pris"]):not([data-genre="doute"]) #viseur-continuer { order: 2; background: none; color: var(--atlas-ink, #1c1c1a); font-weight: 500; }
#viseur-resultat:not([data-genre="pris"]):not([data-genre="doute"]) #viseur-reprendre { order: 1; min-height: 52px; border-radius: 999px; background: var(--atlas-plein, #1c1c1a); color: var(--atlas-card, #fff); }
#viseur-fichier { display: none; }
@media (prefers-reduced-motion: reduce) { #viseur.eclair .viseur-scene::after { animation-duration: 1ms; } }
`;

const MARQUE_VISEUR = `
<div id="viseur" hidden role="dialog" aria-label="Scanner un ticket">
  <div class="viseur-haut">
    <button type="button" class="viseur-rond" id="viseur-fermer" aria-label="Fermer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    <button type="button" id="viseur-auto" aria-pressed="true">Auto</button>
  </div>
  <div class="viseur-scene" id="viseur-scene">
    <video id="viseur-video" autoplay muted playsinline></video>
    <svg id="viseur-cadre" aria-hidden="true"><polygon id="viseur-contour" points=""/></svg>
    <p id="viseur-indice" role="status" hidden></p>
    <div id="viseur-sans-camera" hidden>
      <p>Pas d'appareil photo ici.</p>
      <button type="button" class="viseur-doux" id="viseur-exemple">Essayer avec un exemple</button>
      <button type="button" class="viseur-doux" id="viseur-photos-sans">Photos</button>
    </div>
  </div>
  <div class="viseur-bas">
    <button type="button" id="viseur-photos"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M4 17l5.5-5 4 3.5L16 13l4 4"/></svg>Photos</button>
    <button type="button" id="viseur-declencheur" aria-label="Prendre la photo"><span></span></button>
    <span></span>
  </div>
  <div id="viseur-resultat" hidden>
    <div><h2 id="viseur-titre">Le ticket pris</h2><p id="viseur-avis" hidden></p></div>
    <div class="viseur-apercu"><canvas id="viseur-apercu"></canvas></div>
    <div class="viseur-gestes">
      <button type="button" id="viseur-continuer">Continuer</button>
      <button type="button" id="viseur-reprendre">Reprendre</button>
    </div>
  </div>
  <input type="file" id="viseur-fichier" accept="image/*,application/pdf">
</div>`;

const A_TRANCHER = `
<p class="a-trancher-titre">À trancher</p>
<ul class="a-trancher">
  <li><b>A</b>&nbsp;: «&nbsp;Scanner un ticket&nbsp;» ouvre ce viseur, et la photothèque comme le PDF passent par «&nbsp;Photos&nbsp;». <b>B</b>&nbsp;: un troisième bouton, à côté des deux d'aujourd'hui.</li>
  <li>Après le déclic&nbsp;: l'aperçu du ticket pris, comme ici, ou la feuille de l'achat tout de suite.</li>
</ul>
<p id="planche-mesure" hidden></p>`;

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Le scan automatique",
  surtitre: "Ma TVA",
  etapes: [],
  etats: [{ nom: "ma-tva", corps }],
  donnees: { MARQUE_VISEUR, A_TRANCHER },
  retouches: (etat, { MARQUE_VISEUR, A_TRANCHER }) => {
    const m = etat("ma-tva");
    // Le geste qui change : « Scanner un ticket » ouvre le viseur. Le reste de
    // l'écran est tel quel, et chacun de ses boutons dit ce qu'il ouvre.
    const scanner = m.querySelector('[data-atlas="gestes-deductible"] button');
    scanner.setAttribute("data-scan-auto", "");
    m.querySelectorAll("a, button").forEach((b) => {
      if (b === scanner || b.dataset.va || b.dataset.dit) return;
      b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim() + " ».";
    });
    document.querySelector(".planche-tete").insertAdjacentHTML("beforeend", A_TRANCHER);
    document.querySelector(".planche-etapes").remove();
    document.body.insertAdjacentHTML("beforeend", MARQUE_VISEUR);
  },
  scriptEnPlus: "",
  sortie: SORTIE,
});

// Le style du viseur, puis le code de l'appli et le viseur, avant le script
// de la planche : le viseur arrête ses propres gestes, la planche dit les autres.
let html = readFileSync(SORTIE, "utf8");
html = html.replace("</head>", `<style>${STYLE}</style></head>`);
const dernier = html.lastIndexOf("<script>");
html = `${html.slice(0, dernier)}<script>${await codeDeLAppli()}</script>\n<script>${VISEUR}</script>\n${html.slice(dernier)}`;
writeFileSync(SORTIE, html);
console.log(`${SORTIE} : ${html.length} caractères`);
