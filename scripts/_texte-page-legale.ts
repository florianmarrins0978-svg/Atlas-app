/**
 * La lecture qui fait d'une page légale le texte qu'on accepte.
 *
 * Elle vivait dans le générateur des versions (`generer-version-legale.ts`),
 * un script d'entrée, qui ne s'importe pas (`test-scripts-entree-non-importes.ts`) ; le contrôle qui
 * compare la page à sa dernière version doit lire avec la même, sans quoi il
 * jugerait un autre texte que celui qu'on a posé (28 décembre 2026).
 */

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
  // au premier article, le premier `<h2` des deux pages (la politique de
  // confidentialité numérote ses ancres `a1`, les conditions `art1`).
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
