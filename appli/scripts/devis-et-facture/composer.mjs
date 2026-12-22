// Compose `appli/soignee/la-meme-chose-pour-la-facture.html`, sa demande du
// 22 décembre 2026 : *« ce que je veux pour le devis, je veux la même chose
// pour la facture. Et après, on peut régler tout ce qu'on peut régler pour le
// devis [...] Et ensuite, on valide les deux »*.
//
// L'enveloppe est le vrai écran figé (`figer.mjs`) ; dedans tournent les vrais
// composants de l'appli, retouchés ici, chaque retouche refusée si son point
// d'accroche a bougé. Rien ne s'enregistre nulle part.
//
// Les deux logos sont inventés, tirés du dépôt par `logo-a-sa-place/logo-en-png.mjs` :
// `logo-a-sa-place/logo-demo.svg` (avant) et `photo-reprend-le-logo/logo-photo.svg`
// (la photo).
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
    ["Elle habille votre devis et votre facture. La feuille", "Votre devis et votre facture ont chacun la leur. La feuille"],
    ["        <Feuille\n          allure={allure}", "        {globalThis.__planche.onglets()}\n        <Feuille\n          allure={allure}"],
    ['      <Paquet titre="Mon logo">', '      {globalThis.__planche.memeChose()}\n      <Paquet titre="Mon logo">'],
    ['ecrireNumero(formatNumero, "devis",', "ecrireNumero(formatNumero, globalThis.__planche.quoi(),"],
    ["photoVoulue.current = p.quoi;", "photoVoulue.current = p.quoi; globalThis.__planche.photo(p.quoi);"],
    ["      <Enregistre enCours={enCours} />", '      <div style={{ height: 70 }} />'],
  ],
  "allure/placer/PlacerClient.tsx": [
    ['aria-label="La première page de votre devis"', "aria-label={globalThis.__planche.page()}"],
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
  // La page du papier est rendue d'avance (\`rendre.mts\`) : son blanc devient
  // transparent, son rouge l'accent choisi, le reste l'encre du fond choisi.
  "pdfjs-dist/webpack.mjs": `const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const peindre = async (canvas, x) => { const { url, encre, accent } = globalThis.__pageAPeindre; const im = new Image(); im.src = url; await im.decode();
      x.drawImage(im, 0, 0, canvas.width, canvas.height);
      const d = x.getImageData(0, 0, canvas.width, canvas.height), p = d.data, e = rvb(encre), a = rvb(accent);
      for (let i = 0; i < p.length; i += 4) { const force = 255 - Math.min(p[i], p[i + 1], p[i + 2]);
        const c = p[i] - p[i + 1] > force / 2 ? a : e; p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; p[i + 3] = force; }
      x.putImageData(d, 0, 0); };
    export const getDocument = ({ data }) => ({ promise: data.length > 4 ? Promise.reject(new Error("pdf")) : Promise.resolve({ destroy: async () => {}, getPage: async () => ({
      getViewport: ({ scale }) => ({ width: 595.28 * scale, height: 841.89 * scale }),
      render: ({ canvas, canvasContext, viewport }) => ({ promise: peindre(canvas, canvasContext) }) }) }) });`,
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

// ─── Les données : images, polices, pages du papier ─────── ──────────────
const DOSSIER = path.join(RACINE, "src/server/pdf/polices");
const polices = Object.fromEntries(
  readdirSync(DOSSIER).filter((f) => f.endsWith(".ttf")).map((f) => [f, `data:font/ttf;base64,${readFileSync(path.join(DOSSIER, f)).toString("base64")}`])
);
const enTetes = JSON.parse(readFileSync(`${S}/en-tetes.json`, "utf8"));
const nav = await lancer();
const page = await nav.newPage();
const lire = async (fichier) => {
  const url = enPng(fichier);
  const taille = await page.evaluate(async (src) => {
    const im = new Image();
    im.src = src;
    await im.decode();
    return { largeur: im.naturalWidth, hauteur: im.naturalHeight };
  }, url);
  return { url, taille };
};
const donnees = { images: { "logo-d-avant": await lire(LOGO_D_AVANT), "logo-de-la-photo": await lire(LOGO_DE_LA_PHOTO) }, polices, pages: {} };
for (const [cle, enTete] of Object.entries(enTetes)) donnees.pages[cle] = { url: enPng(`${S}/${cle}.png`), enTete };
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
