/**
 * Assemble la planche « Le second regard au doigt » :
 *
 *   node appli/arrosage-second-regard-au-doigt-source/construire.mjs
 *
 * Elle empaquette le VRAI écran du plan (`LePlanDuJardin` et tout ce qu'il
 * monte) et n'en détourne que deux pièces, et seulement quand c'est l'écran du
 * plan qui les demande : la carte d'un réseau (`PlanDessine`) et le cadre de
 * l'amenée (`NourriceEclatee`). Le style est celui de l'appli, compilé depuis
 * `src/app/globals.css` sur les classes que le paquet emploie.
 *
 * Sort `appli/arrosage-second-regard-au-doigt.js` et `.css`. **Ne plus la rejouer** : le geste est codé
 * dans `NourriceEclatee.tsx` depuis le 30 novembre 2026, et la planche le doublerait. Avant cela, à rejouer après
 * toute retouche de l'écran du plan, puis ouvrir la planche.
 */
import { build } from "esbuild";
import { compile } from "@tailwindcss/node";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ICI = path.dirname(new URL(import.meta.url).pathname);
const RACINE = path.resolve(ICI, "../..");
const SORTIE = path.join(RACINE, "appli", "arrosage-second-regard-au-doigt");

// **Une action serveur ne se joue pas sur une planche.** Next.js remplace un
// fichier « use server » par des appels au serveur ; la planche n'en a pas, et
// l'empaqueter tirerait la base et l'authentification. Chaque action devient
// une fonction muette, du même nom.
const actionsMuettes = {
  name: "actions-muettes",
  setup(b) {
    b.onLoad({ filter: /src\/app\/.*\.tsx?$/ }, (a) => {
      const texte = readFileSync(a.path, "utf8");
      if (!/^\s*["']use server["']/.test(texte)) return undefined;
      const noms = [...texte.matchAll(/export\s+async\s+function\s+(\w+)/g)].map((m) => m[1]);
      return { contents: noms.map((n) => `export async function ${n}() { return undefined; }`).join("\n"), loader: "ts" };
    });
  },
};

const detourner = {
  name: "detourner-deux-pieces",
  setup(b) {
    b.onResolve({ filter: /^\.\/(PlanDessine|NourriceEclatee)$/ }, (a) => {
      if (!a.importer.endsWith(path.join("arrosage", "LePlanDuJardin.tsx"))) return undefined;
      return { path: path.join(ICI, a.path.endsWith("PlanDessine") ? "plan-dessine.tsx" : "nourrice.tsx") };
    });
  },
};

await build({
  entryPoints: [path.join(ICI, "entree.tsx")],
  bundle: true,
  format: "esm",
  minify: true,
  outfile: `${SORTIE}.js`,
  tsconfig: path.join(RACINE, "tsconfig.json"),
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [detourner, actionsMuettes],
  logLevel: "warning",
});

// **Les adresses de l'appli ne sont pas celles de la page publiée** : le site
// sert `appli/` sous un sous-dossier, où « /arrosage-photos/ » mènerait hors du
// site. Les photos y vivent à côté de la planche, et le studio de la 3D aussi.
const paquet = readFileSync(`${SORTIE}.js`, "utf8")
  .replaceAll('"/arrosage-photos/', '"arrosage-photos/')
  .replaceAll("`/arrosage-photos/", "`arrosage-photos/")
  .replaceAll('"../../../../appli/vendor/', '"./vendor/');
writeFileSync(`${SORTIE}.js`, paquet);
const candidats = new Set(paquet.match(/[A-Za-z0-9_:\-\[\]\.\/#%()]+/g) ?? []);
const tw = await compile(readFileSync(path.join(RACINE, "src/app/globals.css"), "utf8"), {
  base: path.join(RACINE, "src/app"),
  onDependency: () => undefined,
});
writeFileSync(`${SORTIE}.css`, tw.build([...candidats]));
console.log(`✓ ${path.relative(RACINE, SORTIE)}.js et .css`);
