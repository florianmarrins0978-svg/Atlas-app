// Compose la planche du scan automatique (`appli/soignee/ticket-scan-automatique.html`)
// sur le VRAI écran Ma TVA et les VRAIES feuilles de la prise d'un ticket,
// figés par `figer.mjs`. Usage :
//   node appli/scripts/ticket-scan-automatique/composer.mjs <dossier de figer.mjs> <sortie.html>
//
// Ce qui s'ajoute, sa demande du 21 décembre 2026 : « Scanner un ticket »
// propose « Scan automatique » ou « Photo ou fichier », la prise d'avant ; le
// scan ouvre un viseur qui se déclenche seul ; après lui, « Le ticket gardé »
// et « Reprendre les coins ». Tout le reste est l'appli telle quelle.
//
// Ce que la planche fait d'une photo est le CODE DE L'APPLI, assemblé ici à
// chaque composition depuis `src/` : la règle du ticket
// (`src/lib/redresser-ticket.ts`), la lecture de la photo
// (`src/components/atlas/nettoyer-photo.ts`), la reconnaissance d'un PDF
// (`src/lib/type-de-fichier.ts`) et les types acceptés (`src/lib/exif.ts`).
// `feuilles.js` rend les feuilles figées vivantes, `viseur.js` filme.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const ICI = dirname(fileURLToPath(import.meta.url));
const [S, SORTIE] = process.argv.slice(2);
const corps = JSON.parse(readFileSync(`${S}/ma-tva.json`, "utf8"));
const FEUILLES = readFileSync(join(ICI, "feuilles.js"), "utf8");
const VISEUR = readFileSync(join(ICI, "viseur.js"), "utf8");
const RACINE = join(ICI, "../../..");
const figee = (nom) => readFileSync(`${S}/feuille-${nom}.html`, "utf8");

/** Le code de l'appli dont la planche se sert, assemblé depuis `src/` en un seul script. */
async function codeDeLAppli() {
  const { build } = createRequire(import.meta.url)("esbuild");
  const r = await build({
    stdin: {
      contents: [
        'export * from "@/lib/redresser-ticket";',
        'export { lirePhotoDuTicket, ticketSurSesCoins } from "@/components/atlas/nettoyer-photo";',
        'export { estUnPdf } from "@/lib/type-de-fichier";',
        'export { ACCEPT_PHOTOS_OU_PDF } from "@/lib/exif";',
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
/* Une feuille figée porte « flex » : sans ceci, l'attribut hidden ne la cacherait pas. */
.feuille-planche[hidden] { display: none !important; }
#prise-fichier { display: none; }

#viseur { position: fixed; inset: 0; z-index: 200; max-width: 520px; margin: 0 auto; display: grid; grid-template-rows: auto 1fr auto;
  background: #000; color: #fff; font-family: var(--font-sans); -webkit-user-select: none; user-select: none; }
#viseur[hidden] { display: none; }
.viseur-haut { display: flex; align-items: center; padding: calc(env(safe-area-inset-top) + 10px) 14px 10px; }
.viseur-rond { display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: rgba(255,255,255,0.14); color: #fff; cursor: pointer; }
.viseur-rond svg { width: 20px; height: 20px; }
.viseur-scene { position: relative; overflow: hidden; background: #000; }
.viseur-scene video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.viseur-scene svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
#viseur-contour { fill: rgba(255,255,255,0.06); stroke: rgba(255,255,255,0.85); stroke-width: 2.5; stroke-dasharray: 8 7; stroke-linejoin: round; }
#viseur-contour.sur { fill: color-mix(in srgb, var(--atlas-or, #b98b47) 18%, transparent); stroke: var(--atlas-or, #b98b47); stroke-width: 3.5; stroke-dasharray: none; }
#viseur-indice { position: absolute; left: 50%; top: 14px; transform: translateX(-50%); padding: 8px 16px; border-radius: 999px; white-space: nowrap;
  background: rgba(0,0,0,0.6); font-size: 16px; font-weight: 600; }
#viseur-indice[hidden] { display: none; }
.viseur-bas { display: grid; place-items: center; padding: 16px 18px calc(env(safe-area-inset-bottom) + 20px); }
#viseur-declencheur { --p: 0; width: 78px; height: 78px; border: 0; padding: 0; border-radius: 50%; cursor: pointer; display: grid; place-items: center;
  background: conic-gradient(var(--atlas-or, #b98b47) calc(var(--p) * 1turn), rgba(255,255,255,0.4) 0); }
#viseur-declencheur span { width: 64px; height: 64px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 3px #000; }
#viseur.eclair .viseur-scene::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: #fff; animation: viseur-eclair 380ms ease-out forwards; }
@keyframes viseur-eclair { from { opacity: 0.85; } to { opacity: 0; } }
#viseur-sans-camera { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; gap: 12px; padding: 24px; text-align: center; background: #111; }
#viseur-sans-camera[hidden] { display: none; }
#viseur-sans-camera p { margin: 0 0 6px; font-size: 17px; font-weight: 600; }
.viseur-doux { min-height: 48px; padding: 0 20px; border: 0; border-radius: 999px; font: 600 16px/1 var(--font-sans); cursor: pointer; background: rgba(255,255,255,0.16); color: #fff; }
@media (prefers-reduced-motion: reduce) { #viseur.eclair .viseur-scene::after { animation-duration: 1ms; } }
`;

const MARQUE_VISEUR = `
<div id="viseur" hidden role="dialog" aria-label="Scan automatique">
  <div class="viseur-haut">
    <button type="button" class="viseur-rond" id="viseur-fermer" aria-label="Fermer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
  </div>
  <div class="viseur-scene" id="viseur-scene">
    <video id="viseur-video" autoplay muted playsinline></video>
    <svg id="viseur-cadre" aria-hidden="true"><polygon id="viseur-contour" points=""/></svg>
    <p id="viseur-indice" role="status" hidden></p>
    <div id="viseur-sans-camera" hidden>
      <p>Pas d'appareil photo ici.</p>
      <button type="button" class="viseur-doux" id="viseur-exemple">Essayer avec un exemple</button>
    </div>
  </div>
  <div class="viseur-bas">
    <button type="button" id="viseur-declencheur" aria-label="Prendre la photo"><span></span></button>
  </div>
</div>
<input type="file" id="prise-fichier">`;

const A_TRANCHER = `
<p class="a-trancher-titre">À trancher</p>
<ul class="a-trancher">
  <li>Par «&nbsp;Photo ou fichier&nbsp;», quand le téléphone est sûr&nbsp;: rien, comme aujourd'hui, ou aussi «&nbsp;Le ticket gardé&nbsp;» et ses coins, comme après le scan.</li>
</ul>
<p id="planche-mesure" hidden></p>`;

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Le scan automatique",
  surtitre: "Ma TVA",
  etapes: [],
  etats: [{ nom: "ma-tva", corps }],
  donnees: { MARQUE_VISEUR, A_TRANCHER, COINS: figee("coins"), GARDE: figee("garde"), FLOUE: figee("floue") },
  retouches: (etat, { MARQUE_VISEUR, A_TRANCHER, COINS, GARDE, FLOUE }) => {
    const m = etat("ma-tva");
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    // Le geste qui change : « Scanner un ticket » propose le choix. Le reste de
    // l'écran est tel quel, et chacun de ses boutons dit ce qu'il ouvre.
    const scanner = m.querySelector('[data-atlas="gestes-deductible"] button');
    scanner.setAttribute("data-scan-auto", "");
    m.querySelectorAll("a, button").forEach((b) => {
      if (b === scanner || b.dataset.va || b.dataset.dit) return;
      b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim() + " ».";
    });
    document.querySelector(".planche-tete").insertAdjacentHTML("beforeend", A_TRANCHER);
    document.querySelector(".planche-etapes").remove();

    // Les trois vraies feuilles, et la feuille du choix, faite dans le cadre
    // de la vraie (`BottomSheet`) avec les deux boutons de la vraie : le bouton
    // plein et le bouton de texte.
    const poser = (h, id) => {
      const f = html(h);
      f.id = id;
      f.classList.add("feuille-planche");
      f.hidden = true;
      document.body.append(f);
      return f;
    };
    poser(COINS, "feuille-coins");
    const garde = poser(GARDE, "feuille-garde");
    poser(FLOUE, "feuille-floue");
    const choix = poser(GARDE, "feuille-choix");
    const plein = garde.querySelector('[data-atlas="continuer-le-ticket"]').cloneNode(true);
    const texte = garde.querySelector('[data-atlas="reprendre-les-coins"]').cloneNode(true);
    plein.dataset.atlas = "scan-automatique";
    plein.textContent = "Scan automatique";
    texte.dataset.atlas = "photo-ou-fichier";
    texte.textContent = "Photo ou fichier";
    const dedans = choix.querySelector('[data-atlas="feuille-ticket-garde"]');
    dedans.dataset.atlas = "feuille-choix-du-scan";
    dedans.replaceChildren(html('<div class="grid gap-1"></div>'));
    dedans.firstElementChild.append(plein, texte);

    document.body.insertAdjacentHTML("beforeend", MARQUE_VISEUR);
  },
  scriptEnPlus: "",
  sortie: SORTIE,
});

// Le style de la planche, puis le code de l'appli, les feuilles et le viseur,
// avant le script de la planche : leurs gestes s'arrêtent à eux, la planche dit
// les autres.
let html = readFileSync(SORTIE, "utf8");
html = html.replace("</head>", `<style>${STYLE}</style></head>`);
const dernier = html.lastIndexOf("<script>");
html = `${html.slice(0, dernier)}<script>${await codeDeLAppli()}</script>\n<script>${FEUILLES}</script>\n<script>${VISEUR}</script>\n${html.slice(dernier)}`;
writeFileSync(SORTIE, html);
console.log(`${SORTIE} : ${html.length} caractères`);
