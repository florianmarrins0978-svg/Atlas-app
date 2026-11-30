/**
 * Assemble la planche « Mes prix et le catalogue » :
 *
 *   node appli/soignee/mes-prix-et-catalogue-source/construire.mjs
 *
 * Elle empaquette les VRAIS écrans d'aujourd'hui (`GrillesPrixClient`,
 * `MotsProposes`, `MesMots`) et les deux écrans proposés, bâtis avec les pièces
 * de l'appli. Le style est celui de l'appli, compilé depuis `src/app/globals.css`
 * sur les classes que le paquet emploie. Rien ne parle à un serveur : les
 * actions sont remplacées par celles de ce dossier, `next/link` et
 * `next/navigation` par des lignes qui disent où le geste mènerait.
 *
 * Sort `appli/soignee/mes-prix-et-catalogue-ecran.js` et `.css`.
 */
import { build } from "esbuild";
import { compile } from "@tailwindcss/node";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ICI = path.dirname(new URL(import.meta.url).pathname);
const RACINE = path.resolve(ICI, "../../..");
const SORTIE = path.join(RACINE, "appli", "soignee", "mes-prix-et-catalogue-ecran");

const detourner = {
  name: "planche",
  setup(b) {
    b.onResolve({ filter: /^next\/link$/ }, () => ({ path: path.join(ICI, "shims", "next-link.tsx") }));
    b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: path.join(ICI, "shims", "next-navigation.ts") }));
    b.onResolve({ filter: /^\.\/actions$/ }, (a) => {
      if (a.importer.includes(path.join("src", "app", "reglages", "prix"))) return { path: path.join(ICI, "actions-prix.ts") };
      if (a.importer.includes(path.join("src", "app", "catalogue"))) return { path: path.join(ICI, "actions-catalogue.ts") };
      return undefined;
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
  plugins: [detourner],
  logLevel: "warning",
});

const paquet = readFileSync(`${SORTIE}.js`, "utf8");
const candidats = new Set(paquet.match(/[A-Za-z0-9_:\-\[\]\.\/#%()!]+/g) ?? []);
const tw = await compile(readFileSync(path.join(RACINE, "src/app/globals.css"), "utf8"), {
  base: path.join(RACINE, "src/app"),
  onDependency: () => undefined,
});
writeFileSync(`${SORTIE}.css`, tw.build([...candidats]));
console.log(`✓ ${path.relative(RACINE, SORTIE)}.js et .css`);
