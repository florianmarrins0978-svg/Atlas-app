/* =======================================================================
   Une planche figée ne cache pas ses boutons sous la barre d'onglets.

   **Sa capture du 16 décembre 2026, sur son iPhone :** *« Les boutons sont
   coupés »*. La capsule « Arrêter et ranger, Corriger » de
   `appli/soignee/un-paiement-note-va-partout.html` passait sous la barre du
   bas.

   **La racine.** L'appli mesure sa barre en JavaScript et publie sa hauteur
   dans `--atlas-barre` (`AtlasBottomNav.tsx`), indicateur d'accueil compris
   (`.atlas-nav-basse` le réserve avec `env(safe-area-inset-bottom)`). La
   planche se fige dans un navigateur sans indicateur d'accueil : 51 px. Elle
   n'a plus de script pour remesurer ; sur un iPhone la barre grandit de la
   zone du bas, la variable garde 51 px, et tout ce qui se pose dessus
   (capsules, barres d'enregistrement) passe dessous.

   **Ce qui se fige à la place** : la hauteur mesurée PLUS la zone du bas de
   l'appareil qui regarde, c'est-à-dire exactement ce que l'appli publierait
   chez lui. Une barre à gauche (ordinateur, 0 px) ne réserve rien en bas et
   reste à zéro.
   ======================================================================= */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { styleDeLaRacine } from "./planche-figee/composer.mjs";

let echecs = 0;
const ok = (nom: string, vrai: boolean, vu: string) => {
  console.log(`${vrai ? "✓" : "✗"} ${nom}${vrai ? "" : `\n    vu : ${vu}`}`);
  if (!vrai) echecs += 1;
};

const figee = styleDeLaRacine("--atlas-fond-de-la-porte: #101210; --atlas-barre: 51px;");
ok(
  "la hauteur figée de la barre garde la zone du bas de l'appareil",
  figee.includes("--atlas-barre: calc(51px + env(safe-area-inset-bottom))"),
  figee
);
ok("le reste du style de la racine est gardé tel quel", figee.includes("--atlas-fond-de-la-porte: #101210;"), figee);

const aGauche = styleDeLaRacine("--atlas-barre: 0px;");
ok("une barre à gauche (ordinateur) reste à zéro", aGauche === "--atlas-barre: 0px;", aGauche);

const deuxFois = styleDeLaRacine(figee);
ok("recomposer une planche ne rajoute pas la zone une seconde fois", deuxFois === figee, deuxFois);

ok("une racine sans style reste sans style", styleDeLaRacine("") === "", styleDeLaRacine(""));

// ─── Les planches déjà publiées ─────────────────────────────────────────────
// Le composeur corrigé ne répare que ce qu'il recompose. Les planches publiées
// avant lui gardaient leurs 48 ou 51 px : chacune se relit ici, par la même
// règle (`styleDeLaRacine` ne doit plus rien y changer). Seules comptent celles
// qui s'étendent sous l'indicateur d'accueil (`viewport-fit=cover`) : sans lui,
// la zone du bas vaut zéro et la barre ne grandit pas. Une planche dans une
// planche (`srcdoc`) s'écrit échappée et n'est pas lue : un cadre n'a pas de
// zone du bas. Seul le style POSÉ sur `<html>` compte : un `<style>html{…}`
// perd contre le `:root` de l'appli, qui réserve déjà la zone du bas.
const APPLI = path.join(__dirname, "..", "appli");
const planches = (dossier: string): string[] =>
  readdirSync(dossier, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? planches(path.join(dossier, e.name)) : e.name.endsWith(".html") ? [path.join(dossier, e.name)] : []
  );
const styleDeSaRacine = (html: string) => html.match(/<html\b[^>]*\sstyle="([^"]*)"/)?.[1] ?? null;
const lues = planches(APPLI).filter((f) => /<meta name="viewport"[^>]*viewport-fit=cover/.test(readFileSync(f, "utf8")));
const coupees = lues.filter((f) => {
  const style = styleDeSaRacine(readFileSync(f, "utf8"));
  return style !== null && styleDeLaRacine(style) !== style;
});
ok(
  "aucune planche publiée ne fige la barre sans la zone du bas",
  coupees.length === 0,
  `${coupees.length} planche(s) : ${coupees.map((f) => path.relative(APPLI, f)).join(", ")}`
);
ok("le contrôle lit bien des planches figées", lues.filter((f) => /--atlas-barre/.test(styleDeSaRacine(readFileSync(f, "utf8")) ?? "")).length >= 50, `${lues.length} planche(s) lue(s)`);

if (echecs) {
  console.error(`\n${echecs} échec(s).`);
  process.exit(1);
}
console.log("\nPlanche figée : la barre d'onglets garde sa vraie hauteur.");
