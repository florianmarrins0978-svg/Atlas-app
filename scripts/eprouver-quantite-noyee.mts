/**
 * UNE MESURE DITE AU DÉTOUR D'UNE PHRASE DEVIENT LA QUANTITÉ, contre le VRAI modèle.
 *
 * Sa demande du 28 décembre 2026 (« oui rejoue ») : « faut tailler les
 * lauriers chez lui, il y en a sur 20 mètres » perdait ses 20 mètres une fois
 * sur quatre, et la haie de thuya sa longueur une fois sur trois. La consigne
 * se contredisait : la longueur d'une haie allait « dans description, jamais
 * dans quantite », et l'exemple du photinia la mettait dans quantite.
 *
 *   NODE_USE_ENV_PROXY=1 LLM_PROVIDER=openai OPENAI_API_KEY=… DATABASE_URL=… npx tsx scripts/eprouver-quantite-noyee.mts
 *
 * Code 1 dès qu'une mesure se perd, ou que le modèle n'a pas lu.
 */
import { extraire } from "../src/server/ai/services/extraction-service";
const P: [string, string][] = [
  ["Faut tailler les lauriers chez lui, il y en a sur 20 mètres.", "20"],
  ["Pose de pavés devant le garage, ça fait à peu près 50 mètres carrés.", "50"],
  ["Il a une haie de thuyas, elle fait dans les 35 mètres de long, faut la tailler.", "35"],
  ["Tonte de la pelouse, le terrain doit faire 800 mètres carrés.", "800"],
  ["On va poser du gazon en rouleau, sur une surface de 120 m2 à peu près.", "120"],
  ["La clôture fait 40 mètres, on la remplace entièrement.", "40"],
  ["Taille de la haie de laurier, euh, elle est longue, je dirais 25 mètres.", "25"],
  ["Débroussaillage du talus, il y a bien 300 m2 à faire.", "300"],
];
let perdues = 0;
for (const [phrase, attendu] of P) {
  const r = await extraire(phrase);
  if (!r.succes || r.lecture === "litterale") { console.log("ÉCHEC lecture", phrase); process.exit(1); }
  const q = r.proposition.prestations.map((p) => `${p.libelle} [${p.quantite} ${p.unite}]`).join(" ; ");
  const ok = r.proposition.prestations.some((p) => Number(p.quantite) === Number(attendu));
  if (!ok) perdues++;
  console.log(ok ? "ok " : "PERDU", phrase.slice(0, 50), "→", q);
}
console.log("PERDUES :", perdues, "/", P.length);
process.exit(perdues === 0 ? 0 : 1);
