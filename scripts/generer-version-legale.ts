import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * FABRIQUE LE TEXTE D'UNE VERSION DE DOCUMENT LÉGAL À PARTIR DE LA PAGE PUBLIÉE :
 * les conditions générales, et depuis le 28 décembre 2026 la politique de
 * confidentialité, dont la version figée disait encore « Atlas » et n'avait ni
 * hébergeur ni contact pendant que la page, elle, était corrigée (sa question :
 * *« Pas de doublon pa de rustine ? »*). Une seule lecture pour les deux.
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
 * `test-pages-legales-uniques` refuse ensuite toute divergence : entre `appli/`
 * et `public/`, et entre la page et la dernière version figée (`texteDeLaPage`,
 * la même lecture).
 *
 * **Et il ne tourne pas au démarrage de l'application.** Une version publiée ne
 * se modifie jamais : si le contenu était lu à chaud, changer un mot dans la
 * page changerait le texte que des artisans ont déjà accepté — leur empreinte
 * SHA-256 ne désignerait plus rien. Le texte est donc figé dans le code, et ce
 * script sert à l'y poser la première fois.
 *
 *   npx tsx scripts/generer-version-legale.ts conditions-utilisation            # affiche le texte
 *   npx tsx scripts/generer-version-legale.ts confidentialite --ecrire <fichier>  # l'écrit dans ce fichier
 *
 * **Sans tiret ni point médian depuis la version 3** (24 septembre 2026) : la
 * version 2 en portait, et elle reste figée telle quelle dans `versions.ts` ;
 * la suivante suit la règle des écrans (`CLAUDE.md` §3, `test-aucun-tiret`).
 */

const RACINE = path.join(__dirname, "..");

/**
 * Le texte d'une page légale, tel qu'un artisan doit le lire dans un `<pre>`.
 *
 * **Le balisage ne se retire pas au hasard.** Les titres deviennent des lignes
 * en majuscules, les tableaux des lignes « clé : valeur », et les cases
 * `[À COMPLÉTER]` restent VISIBLES — les cacher ferait accepter un document qui
 * paraît fini alors qu'il ne l'est pas.
 */
export function texteDeLaPage(html: string): string {
  // Le corps seul : l'en-tête, le sommaire et le bandeau de brouillon ne font
  // pas partie de ce qu'on accepte — ce sont des aides de lecture. Il commence
  // au premier article, le premier `<h2` des deux pages.
  const debut = html.indexOf("<h2 ");
  if (debut < 0) throw new Error("aucun article (<h2) dans la page : rien à figer");
  const corps = html.slice(debut);
  const fin = corps.lastIndexOf("</main>") >= 0 ? corps.lastIndexOf("</main>") : corps.lastIndexOf("<footer");
  const utile = fin > 0 ? corps.slice(0, fin) : corps;

  return (
    utile
      // Un titre d'article devient une ligne à lui, précédée d'un blanc.
      .replace(/<h2[^>]*><span class="num">([^<]*)<\/span>([^<]*)<\/h2>/g, "\n\n$1 : $2\n")
      .replace(/<h3[^>]*>(.*?)<\/h3>/g, "\n\n$1\n")
      // Un tableau se lit en lignes : « intitulé : valeur ».
      .replace(/<tr>\s*<th>(.*?)<\/th>\s*<td[^>]*>(.*?)<\/td>\s*<\/tr>/g, "\n$1 : $2")
      // Une ligne de tableau à plusieurs cases : les cases séparées par des virgules.
      .replace(/<tr>([\s\S]*?)<\/tr>/g, (_, ligne: string) =>
        "\n" + [...ligne.matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map((c) => c[1]).join(", ") + "\n"
      )
      .replace(/<li>/g, "\n  • ")
      .replace(/<\/p>|<\/li>|<\/ul>|<\/ol>|<\/table>|<\/tr>/g, "\n")
      .replace(/<br\s*\/?>/g, "\n")
      .replace(/<[^>]+>/g, "")
      // Les entités qui restent, et l'espace insécable qui ne se voit pas.
      .replace(/&nbsp;/g, " ")
      .replace(/&laquo;/g, "«")
      .replace(/&raquo;/g, "»")
      .replace(/&rsquo;/g, "’")
      .replace(/&mdash;/g, "—")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/ /g, " ")
      // Trois lignes vides d'affilée ne veulent rien dire de plus que deux.
      .split("\n")
      .map((l) => l.trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim() + "\n"
  );
}

// Lancé seul, il fabrique le texte ; importé par `test-pages-legales-uniques`,
// il ne prête que sa lecture, pour que la page et la version figée se comparent
// par la même conversion.
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const nom = process.argv[2];
  if (nom !== "conditions-utilisation" && nom !== "confidentialite") {
    console.error("Quelle page ? conditions-utilisation ou confidentialite");
    process.exit(1);
  }
  const html = readFileSync(path.join(RACINE, "appli", `${nom}.html`), "utf8");
  const texte = texteDeLaPage(html);

  // Chaque article de la page doit se retrouver dans le texte : un compte fixe
  // ne vaudrait que pour une page.
  const attendus = (html.match(/<h2 /g) ?? []).length;
  const articles = (texte.match(/^ARTICLE \d+/gm) ?? []).length;
  const aCompleter = (texte.match(/\[À COMPLÉTER/g) ?? []).length;

  console.log(`${texte.length} caractères · ${articles} articles · ${aCompleter} case(s) à compléter`);
  if (articles !== attendus) {
    console.error(`❌ ${articles} articles lus pour ${attendus} dans la page : la conversion a perdu quelque chose.`);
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
}
