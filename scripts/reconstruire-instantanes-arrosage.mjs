/**
 * LES INSTANTANÉS DU CALCUL D'ARROSAGE, POUR LES PLANCHES — reconstruits d'un
 * coup. Les planches d'`appli/` ne chargent pas `src/` : elles lisent une copie
 * empaquetée du calcul (`appli/arrosage-*-calcul.js`). Une copie qu'on oublie de
 * refaire garde les règles d'avant ; c'est ce qui est arrivé du 21 au
 * 29 novembre 2026 (les écartements de Rain Bird, les parts égales, les noms sans
 * marque n'y étaient pas). Sa demande du 29 : « fais-moi le tout dans l'ordre ».
 *
 * Chaque instantané garde le nom global et les exports que ses planches lisent,
 * tels qu'ils étaient : rien ne change pour elles que le calcul.
 *
 *   node scripts/reconstruire-instantanes-arrosage.mjs
 *
 * À jouer après toute retouche du calcul, du catalogue, du tracé ou de la
 * nourrice, puis ouvrir une planche qui s'en sert. N'occupe ni port ni base.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const R = path.resolve("src/lib/arrosage");
const CALCUL = [
  `export { CATALOGUE } from "${R}/catalogue.js";`,
  `export { calculerPlan } from "${R}/calcul.js";`,
  `export { debitRetenu } from "${R}/mesure-debit";`,
  `export { piecesDuPlan } from "${R}/pieces";`,
];
const INSTANTANES = [
  { fichier: "arrosage-plan-calcul.js", global: "CALCUL", lignes: [...CALCUL.slice(0, 3), `export { dessinerPlan } from "${R}/plan-dessine";`, CALCUL[3]] },
  { fichier: "arrosage-schema-calcul.js", global: "CALCUL", lignes: CALCUL },
  { fichier: "arrosage-planche-calcul.js", global: "CALCUL", lignes: CALCUL },
  {
    fichier: "arrosage-nourrice-calcul.js",
    global: "NOURRICE",
    lignes: [`export { CATALOGUE } from "${R}/catalogue.js";`, `export { HAUT, composerNourrice } from "${R}/nourrice-eclatee";`, `export { PHOTOS_NOURRICE } from "${R}/photos-nourrice";`],
  },
  {
    fichier: "arrosage-dessin-calcul.js",
    global: "CROQUIS",
    lignes: [`export { LIBELLES, etatDuCroquis } from "${R}/croquis-complet";`, `export { echelleDuCroquis, longueurDeLAmenee, trajetLePlusLong } from "${R}/geometrie-croquis";`],
  },
];

// Un dossier fixe, ignoré de git : esbuild écrit le chemin de l'entrée dans l'instantané, et un dossier
// tiré au hasard changeait le fichier à chaque reconstruction, sans que rien d'autre ait bougé.
const dossier = path.resolve("node_modules/.cache/instantanes-arrosage");
mkdirSync(dossier, { recursive: true });
for (const i of INSTANTANES) {
  const entree = path.join(dossier, i.fichier.replace(/\.js$/, ".ts"));
  writeFileSync(entree, i.lignes.join("\n") + "\n");
  execFileSync("npx", ["esbuild", entree, "--bundle", "--format=iife", `--global-name=${i.global}`, `--tsconfig=${path.resolve("tsconfig.json")}`, `--outfile=${path.resolve("appli", i.fichier)}`, "--log-level=warning"], { stdio: "inherit" });
  console.log(`  ✓ appli/${i.fichier}`);
}
