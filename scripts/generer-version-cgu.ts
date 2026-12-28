import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { texteDeLaPage } from "./_texte-page-legale";

/**
 * FABRIQUE LE TEXTE D'UNE VERSION DE CGU À PARTIR DE LA PAGE PUBLIÉE.
 *
 * **Pourquoi ce script existe.** Sa question du 9 septembre 2026 — « ça sera
 * visible où ? » — a montré que ce que l'artisan ACCEPTE n'est pas ce qu'on
 * PUBLIE : il coche un canevas de quatre paragraphes pendant que dix-neuf
 * articles écrits ne sont acceptés par personne.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **CE QUI EST REFUSÉ ICI, ET POURQUOI.** Recopier le texte à la main dans
 * `versions.ts` en ferait une TROISIÈME version du même document — après
 * `appli/` et `public/` —, et c'est exactement l'écart qu'on vient de corriger
 * (`CLAUDE.md` §3). Le texte se DÉDUIT donc de la page publiée, une fois, et
 * `test-pages-legales-uniques` refuse ensuite toute divergence entre la page
 * et la dernière version (depuis le 28 décembre 2026 : jusque-là, il ne
 * comparait que `appli/` et `public/`).
 *
 * **Et il ne tourne pas au démarrage de l'application.** Une version publiée ne
 * se modifie jamais : si le contenu était lu à chaud, changer un mot dans la
 * page changerait le texte que des artisans ont déjà accepté — leur empreinte
 * SHA-256 ne désignerait plus rien. Le texte est donc figé dans le code, et ce
 * script sert à l'y poser la première fois.
 *
 *   npx tsx scripts/generer-version-cgu.ts            # affiche le texte
 *   npx tsx scripts/generer-version-cgu.ts --ecrire <fichier>   # l'écrit dans ce fichier
 *
 * **Sans tiret ni point médian depuis la version 3** (24 septembre 2026) : la
 * version 2 en portait, et elle reste figée telle quelle dans `versions.ts` ;
 * la suivante suit la règle des écrans (`CLAUDE.md` §3, `test-aucun-tiret`).
 */

const RACINE = path.join(__dirname, "..");

const html = readFileSync(path.join(RACINE, "appli", "conditions-utilisation.html"), "utf8");
const texte = texteDeLaPage(html);

const articles = (texte.match(/^ARTICLE \d+/gm) ?? []).length;
const aCompleter = (texte.match(/\[À COMPLÉTER/g) ?? []).length;

console.log(`${texte.length} caractères · ${articles} articles · ${aCompleter} case(s) à compléter`);
if (articles < 19) {
  console.error("❌ moins de dix-neuf articles : la conversion a perdu quelque chose.");
  process.exit(1);
}

const ecrire = process.argv.indexOf("--ecrire");
if (ecrire >= 0) {
  const cible = path.resolve(process.argv[ecrire + 1] ?? "cgu.txt");
  writeFileSync(cible, texte, "utf8");
  console.log(`écrit dans ${cible}`);
} else {
  console.log("\n──────── les 1 200 premiers caractères ────────\n");
  console.log(texte.slice(0, 1200));
}
