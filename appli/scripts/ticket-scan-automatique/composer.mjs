// Compose la planche du scan automatique (`appli/soignee/ticket-scan-automatique.html`)
// sur le VRAI écran Ma TVA, figé par `figer.mjs`. Usage :
//   node appli/scripts/ticket-scan-automatique/composer.mjs <dossier de figer.mjs> <sortie.html>
//
// Sa demande du 21 décembre 2026 : « Scanner un ticket » propose « Scan
// automatique » ou « Photo ou fichier », la prise d'avant ; le scan se
// déclenche seul ; sûr de lui, le téléphone montre « Le ticket gardé », et
// « Reprendre les coins » reste là. Tout ce qui s'ouvre au toucher de
// « Scanner un ticket » est la prise de l'appli elle-même (`planche.tsx`),
// assemblée ici depuis `src/` à chaque composition : rien n'en est recopié.
// Le reste de l'écran est figé tel quel, et chacun de ses boutons dit ce qu'il
// ouvre dans l'appli.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const ICI = dirname(fileURLToPath(import.meta.url));
const [S, SORTIE] = process.argv.slice(2);
const corps = JSON.parse(readFileSync(`${S}/ma-tva.json`, "utf8"));
const RACINE = join(ICI, "../../..");

/** La prise d'un ticket de l'appli et React, assemblés depuis `src/` en un seul script (comme `appli/scripts/demo-outils/construire.ts`). */
async function laPriseDeLAppli() {
  const { build } = createRequire(import.meta.url)("esbuild");
  const r = await build({
    entryPoints: [join(ICI, "planche.tsx")],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: ["es2020", "safari15"],
    minify: true,
    jsx: "automatic",
    tsconfig: join(RACINE, "tsconfig.json"),
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "error",
  });
  // Un « </script> » dans le code fermerait la balise qui le porte.
  return r.outputFiles[0].text.replaceAll("</script", "<\\/script");
}

const STYLE = `
.planche-tete .a-trancher { margin: 12px 0 0; padding: 0 0 0 18px; font-size: 14px; line-height: 1.45; color: var(--atlas-ink, #1c1c1a); }
.planche-tete .a-trancher-titre { margin: 12px 0 0; font-size: 11px; font-weight: 600; letter-spacing: 0.24em; text-transform: uppercase; color: var(--atlas-orTexte, #8b6835); }
#planche-mesure { margin: 10px 0 0; font-size: 13px; letter-spacing: 0; text-transform: none; font-weight: 500; color: var(--atlas-inkSoft, #4a4a44); }
`;

const A_TRANCHER = `
<p class="a-trancher-titre">Choisi le 21 décembre</p>
<ul class="a-trancher">
  <li>Sûr de lui, le téléphone montre «&nbsp;Le ticket gardé&nbsp;», par le scan comme par «&nbsp;Photo ou fichier&nbsp;» : il valide et ça part.</li>
</ul>
<p id="planche-mesure" hidden></p>`;

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Le scan automatique",
  surtitre: "Ma TVA",
  etapes: [],
  etats: [{ nom: "ma-tva", corps }],
  donnees: { A_TRANCHER },
  retouches: (etat, { A_TRANCHER }) => {
    const m = etat("ma-tva");
    // « Scanner un ticket » ouvre la prise de l'appli ; chacun des autres
    // boutons de l'écran figé dit ce qu'il ouvre.
    const scanner = m.querySelector('[data-atlas="gestes-deductible"] button');
    scanner.setAttribute("data-scan-auto", "");
    m.querySelectorAll("a, button").forEach((b) => {
      if (b === scanner || b.dataset.va || b.dataset.dit) return;
      b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim() + " ».";
    });
    document.querySelector(".planche-tete").insertAdjacentHTML("beforeend", A_TRANCHER);
    document.querySelector(".planche-etapes").remove();
  },
  scriptEnPlus: "",
  sortie: SORTIE,
});

// Le script de la planche d'abord (il pose sa parole), puis la prise de l'appli.
let html = readFileSync(SORTIE, "utf8");
html = html.replace("</head>", `<style>${STYLE}</style></head>`);
const fin = html.lastIndexOf("</body>");
html = `${html.slice(0, fin)}<script>${await laPriseDeLAppli()}</script>\n${html.slice(fin)}`;
writeFileSync(SORTIE, html);
console.log(`${SORTIE} : ${html.length} caractères`);
