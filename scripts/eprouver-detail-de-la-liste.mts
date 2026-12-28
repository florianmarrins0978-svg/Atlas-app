/**
 * LE DÉTAIL SOUS UNE LISTE NE REDIT PAS LA LISTE, contre le VRAI modèle.
 *
 * Sa capture du 28 décembre 2026 : sous « Chêne face à la maison : » et ses
 * cinq travaux, le détail redisait les cinq. La règle vit dans la consigne
 * d'extraction (`extraction-service.ts`, « "detail" ne redit jamais ce que
 * "libelle" dit déjà ») ; une consigne ne s'éprouve que contre un modèle, et
 * aucune suite de la batterie n'en appelle un. Ce script le fait, à la main,
 * sur des dictées qui ne sont pas celle de l'exemple.
 *
 *   NODE_USE_ENV_PROXY=1 LLM_PROVIDER=openai OPENAI_API_KEY=… DATABASE_URL=… npx tsx scripts/eprouver-detail-de-la-liste.mts
 *
 * Un élément est « redit » si 60 % de ses mots sont dans le détail. Code 1 dès
 * qu'un élément l'est, ou qu'un appel échoue (une mesure de zéro ne conclut rien).
 */
import { extraire } from "../src/server/ai/services/extraction-service";
import { libelleAvecDetail } from "../src/lib/detail-de-la-ligne";

const DICTEES = [
  "Chêne face à la maison deux points taille de mise en sécurité du gros bois mort, réduction de la hauteur, suppression d'une charpentière dangereuse, broyage sur place, taille de cohabitation avec la maison. On supprime le gros bois mort pour la mise en sécurité, on réduit la hauteur, on enlève la charpentière dangereuse, le bois est coupé en 50 et on broie les branches sur place.",
  "Haie de laurier côté rue deux points taille des trois faces, réduction de la hauteur, ramassage des déchets. On taille au taille-haie thermique et on protège bien la clôture du voisin pendant la taille.",
  "Cerisier au fond du jardin deux points suppression du bois mort, allègement de la couronne, broyage des branches. On travaille en rétention, on garde les branches basses, et on enlève le bois mort.",
  "Remise en état du massif deux points désherbage manuel, arrachage des ronces, apport de paillage. Le désherbage se fait à la main sans produit, on arrache les ronces avec leurs racines, et on laisse les vivaces en place.",
  "Platane de la cour deux points taille en tête de chat, suppression des rejets, évacuation des déchets. On travaille depuis une nacelle et on balise le trottoir pendant le chantier.",
  "Tilleul de l'entrée deux points réduction de la couronne, suppression du bois mort, nettoyage du pied. Les branches sont coupées en un mètre, on les laisse au client, et on fait attention aux fils électriques.",
  "Élagage du frêne, euh, on fait de la rétention, mais on enlève le bois mort, on allège, et les grosses charpentières qui partent vers le voisin on les retient.",
];

const norm = (t: string) => t.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const mots = (t: string) => norm(t).split(/[^a-z]+/).filter((m) => m.length > 3);

async function main() {
  let redits = 0;
  for (const d of DICTEES) {
    const r = await extraire(d);
    if (!r.succes || r.lecture === "litterale") { console.log("ÉCHEC : le modèle n'a pas lu", d.slice(0, 40)); process.exit(1); }
    for (const p of r.proposition.prestations) {
      const lignes = p.libelle.split("\n").slice(1);
      const detail = p.detail ?? "";
      const dm = new Set(mots(detail));
      // Un élément de la liste est « redit » si presque tous ses mots sont dans le détail.
      const repris = lignes.filter((l) => { const m = mots(l.replace(/\[[^\]]*\]/g, "")); return m.length > 0 && m.filter((x) => dm.has(x)).length / m.length >= 0.6; });
      redits += repris.length;
      console.log("—", JSON.stringify(p.libelle), "\n   description:", JSON.stringify(p.description), "\n   detail:", JSON.stringify(p.detail), repris.length ? `\n   REDIT: ${repris.join(" | ")}` : "");
      console.log("   devis:", JSON.stringify(libelleAvecDetail(p.libelle.replace(/\[[^\]]*\]/g, ""), [p.detail])));
    }
    console.log("");
  }
  console.log("ÉLÉMENTS DE LISTE REDITS DANS LE DÉTAIL :", redits);
  process.exit(redits === 0 ? 0 : 1);
}
main();
