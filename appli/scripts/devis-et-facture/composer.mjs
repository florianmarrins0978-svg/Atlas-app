// Compose `appli/soignee/la-meme-chose-pour-la-facture.html`, sa demande du
// 22 décembre 2026 : *« ce que je veux pour le devis, je veux la même chose
// pour la facture. Et après, on peut régler tout ce qu'on peut régler pour le
// devis [...] Et ensuite, on valide les deux »*.
//
// L'enveloppe est le vrai écran figé (`figer.mjs`) ; dedans tournent les vrais
// composants de l'appli, retouchés ici, chaque retouche refusée si son point
// d'accroche a bougé. Rien ne s'enregistre nulle part.
//
// Usage : node appli/scripts/devis-et-facture/composer.mjs <dossier> <logo-d-avant.png> <logo-de-la-photo.png>
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { styleDeLaRacine } from "../../../scripts/planche-figee/composer.mjs";
import { lancer } from "../../../scripts/planche-figee/figer.mjs";

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, "../../..");
const [S, LOGO_D_AVANT, LOGO_DE_LA_PHOTO] = process.argv.slice(2);
const SORTIE = path.join(RACINE, "appli/soignee/la-meme-chose-pour-la-facture.html");
const enPng = (f) => `data:image/png;base64,${readFileSync(f).toString("base64")}`;

// ─── Les retouches : [ce qui est dans l'appli, ce que la planche y met] ─────
const RETOUCHES = {
  "allure/AllureClient.tsx": [
    ["        <Feuille\n          allure={allure}", "        {globalThis.__planche.onglets()}\n        <Feuille\n          allure={allure}"],
    ['      <Paquet titre="Mon logo">', '      {globalThis.__planche.memeChose()}\n      <Paquet titre="Mon logo">'],
    ['ecrireNumero(formatNumero, "devis",', "ecrireNumero(formatNumero, globalThis.__planche.quoi(),"],
    ["photoVoulue.current = p.quoi;", "photoVoulue.current = p.quoi; globalThis.__planche.photo(p.quoi);"],
    ["      <Enregistre enCours={enCours} />", '      <div style={{ height: 70 }} />'],
  ],
  "allure/placer/PlacerClient.tsx": [
    ['await fetch("/api/reglages/papier-a-placer", { credentials: "same-origin", cache: "no-store" })', "globalThis.__planche.papier()"],
    ["{PAGES_DU_FOND.map(", "{globalThis.__planche.pagesDuFond(PAGES_DU_FOND).map("],
    ["      <Enregistre enCours={enCours} />", '      <div style={{ height: 70 }} />'],
  ],
  "documents/pieces.tsx": [['tracking-[0.2em]">DEVIS</span>', 'tracking-[0.2em]">{globalThis.__planche.titre()}</span>']],
  "atlas/BarreEnregistrer.tsx": [[': "Enregistrer"}', ": globalThis.__planche.motDeLaBarre}"]],
};
const vues = new Set();
const retoucher = (fichier, source) => {
  for (const [bout, liste] of Object.entries(RETOUCHES)) {
    if (!fichier.endsWith(bout)) continue;
    vues.add(bout);
    for (const [avant, apres] of liste) {
      if (source.split(avant).length !== 2) throw new Error(`${bout} a changé, à revoir : « ${avant.trim().slice(0, 60)} »`);
      source = source.replace(avant, () => apres);
    }
  }
  return source
    .replace(/`\/api\/fichiers\/\$\{([^}]+)\}`/g, "globalThis.__donnees.images[$1].url")
    .replace(/\/api\/polices\/\$\{encodeURIComponent\(([^)]+)\)\}/g, "${globalThis.__donnees.polices[$1]}")
    .replace(/\/api\/polices\/\$\{([^}]+)\}-\$\{([^}]+)\}\.ttf/g, "${globalThis.__donnees.polices[`${$1}-${$2}.ttf`]}")
    .replace(/\/api\/polices\/\$\{([^}]+)\}/g, "${globalThis.__donnees.polices[$1]}");
};

const FAUX = {
  "next/link": `import { createElement } from "react";
    export default function Link({ href, ...p }) { return createElement("a", { ...p, href, onClick: (e) => { e.preventDefault(); globalThis.__planche.aller("placer"); } }); }`,
  "next/image": `import { createElement } from "react";
    export default function Image({ unoptimized, priority, ...p }) { return createElement("img", p); }`,
  // La page du papier est rendue d'avance (\`rendre.mts\`), son blanc transparent.
  "pdfjs-dist/webpack.mjs": `const peindre = (viewport, canvas, canvasContext) => { const im = new Image(); im.src = globalThis.__pageAPeindre;
      return im.decode().then(() => canvasContext.drawImage(im, 0, 0, canvas.width, canvas.height)); };
    export const getDocument = ({ data }) => ({ promise: data.length > 4 ? Promise.reject(new Error("pdf")) : Promise.resolve({ destroy: async () => {}, getPage: async () => ({
      getViewport: ({ scale }) => ({ width: 595.28 * scale, height: 841.89 * scale }),
      render: ({ canvas, canvasContext, viewport }) => ({ promise: peindre(viewport, canvas, canvasContext) }) }) }) });`,
  // La photo n'est pas lue : rien à redresser.
  "@/components/atlas/photo-du-devis": `export const preparerLeDocument = async (f) => ({ envoi: f, page: null }); export const logoEnPng = async () => null;`,
};
const resoudre = (p) => [p, `${p}.ts`, `${p}.tsx`, `${p}/index.ts`].find((f) => existsSync(f) && /\.tsx?$/.test(f));

const r = await build({
  entryPoints: [path.join(ICI, "planche.tsx")],
  bundle: true,
  write: false,
  minify: true,
  format: "iife",
  jsx: "automatic",
  target: "safari16",
  charset: "utf8",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "planche",
      setup(b) {
        b.onResolve({ filter: /.*/ }, (a) => {
          if (a.path in FAUX) return { path: a.path, namespace: "faux" };
          if (/documents\//.test(a.importer) && /^(\.\.\/)+actions$/.test(a.path)) return { path: path.join(ICI, "actions.ts") };
          if (a.path.startsWith("@/")) {
            if (a.path.startsWith("@/server")) return { errors: [{ text: `Le serveur n'entre pas dans une planche : ${a.path}` }] };
            const f = resoudre(path.join(RACINE, "src", a.path.slice(2)));
            return f ? { path: f } : null;
          }
          return null;
        });
        b.onLoad({ filter: /.*/, namespace: "faux" }, (a) => ({ contents: FAUX[a.path], resolveDir: RACINE }));
        b.onLoad({ filter: /\/src\/.*\.tsx?$/ }, (a) => ({ contents: retoucher(a.path, readFileSync(a.path, "utf8")), loader: a.path.endsWith("x") ? "tsx" : "ts" }));
      },
    },
  ],
});
for (const bout of Object.keys(RETOUCHES)) if (!vues.has(bout)) throw new Error(`Retouche jamais posée : ${bout}`);
const script = r.outputFiles[0].text;
const oubli = script.match(/\/api\/(?!v)[a-z-]+/g);
if (oubli) throw new Error(`Une adresse du serveur reste dans la planche : ${[...new Set(oubli)].join(", ")}`);

// ─── Les données : images, polices, pages au blanc transparent ──────────────
const DOSSIER = path.join(RACINE, "src/server/pdf/polices");
const polices = Object.fromEntries(
  readdirSync(DOSSIER).filter((f) => f.endsWith(".ttf")).map((f) => [f, `data:font/ttf;base64,${readFileSync(path.join(DOSSIER, f)).toString("base64")}`])
);
const enTetes = JSON.parse(readFileSync(`${S}/en-tetes.json`, "utf8"));
const nav = await lancer();
const page = await nav.newPage();
const lire = (src, blancTransparent) =>
  page.evaluate(
    async ([src, transparent]) => {
      const im = new Image();
      im.src = src;
      await im.decode();
      const c = document.createElement("canvas");
      c.width = im.naturalWidth;
      c.height = im.naturalHeight;
      const x = c.getContext("2d");
      x.drawImage(im, 0, 0);
      if (transparent) {
        const d = x.getImageData(0, 0, c.width, c.height);
        const p = d.data;
        for (let i = 0; i < p.length; i += 4) {
          const a = 255 - Math.min(p[i], p[i + 1], p[i + 2]);
          if (a) for (let j = 0; j < 3; j++) p[i + j] = Math.max(0, 255 - ((255 - p[i + j]) * 255) / a);
          p[i + 3] = a;
        }
        x.putImageData(d, 0, 0);
      }
      return { url: transparent ? c.toDataURL("image/png") : src, taille: { largeur: c.width, hauteur: c.height } };
    },
    [src, blancTransparent]
  );
const donnees = { images: { "logo-d-avant": await lire(enPng(LOGO_D_AVANT), false), "logo-de-la-photo": await lire(enPng(LOGO_DE_LA_PHOTO), false) }, polices, pages: {} };
for (const [cle, enTete] of Object.entries(enTetes)) donnees.pages[cle] = { url: (await lire(enPng(`${S}/${cle}.png`), true)).url, enTete };
await nav.close();

// ─── La page ────────────────────────────────────────────────────────────────
const ecrans = ["allure", "placer"].map((nom) => ({ nom, ...JSON.parse(readFileSync(`${S}/${nom}.json`, "utf8")) }));
const sansBalise = (t) => t.replace(/<\/script/gi, "<\\/script");
const html = `<!doctype html>
<html lang="fr" style="${styleDeLaRacine(ecrans[0].corps.styleHtml)}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>La même chose pour la facture</title>
<style>${ecrans[0].css}</style>
<style>[data-ecran][hidden]{display:none!important}
.planche-dit{position:fixed;left:16px;right:16px;top:14px;z-index:90;max-width:420px;margin:0 auto;padding:14px 18px;border-radius:16px;background:var(--atlas-ink,#1c1c1a);color:var(--atlas-cream,#f5f3ee);font-size:15px;opacity:0;pointer-events:none;transition:opacity 200ms ease}
.planche-dit.visible{opacity:1}</style></head>
<body class="${ecrans[0].corps.classeBody}">
${ecrans.map((e, i) => `<div data-ecran="${e.nom}"${i ? " hidden" : ""}>${e.corps.html}</div>`).join("\n")}
<div id="planche-barre"></div><div id="planche-racine" hidden></div><div class="planche-dit" role="status"></div>
<script>globalThis.__donnees=${sansBalise(JSON.stringify(donnees))};</script>
<script>${sansBalise(script)}</script>
</body></html>
`;
writeFileSync(SORTIE, html);
console.log(`${path.relative(RACINE, SORTIE)} : ${(html.length / 1e6).toFixed(1)} Mo`);
