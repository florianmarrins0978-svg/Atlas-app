// Pose la barre du bas retenue le 7 décembre 2026 (« A en gras », l'onglet
// « Outils ») sur des écrans FIGÉS, sans les refiger.
//
// Pourquoi pas refiger : figer demande l'appli et une base de démonstration
// neuve, donc son « oui » (`CLAUDE.md` §5). Or un écran figé n'est que le DOM
// que l'appli a peint : la barre y est un `<a>` par onglet, avec la classe et le
// style en ligne que `AtlasBottomNav.tsx` écrit. On réécrit donc exactement ce
// que le composant écrit désormais, et rien d'autre de l'écran ne bouge.
//
// Les graisses passent aussi en style en ligne : la feuille figée avec l'écran
// date d'avant ce lot, et n'a peut-être pas `leading-[1.25]` ni `font-bold`.
//
//   node appli/scripts/barre-du-bas-les-mots/poser-sur-les-figes.mjs appli/visite-guidee.html
import { readFileSync, writeFileSync } from "node:fs";

const fichiers = process.argv.slice(2);
if (!fichiers.length) {
  console.error("Donnez le ou les fichiers figés à reprendre.");
  process.exit(1);
}

const ANCIENNE_CLASSE = "text-[8.5px] font-medium uppercase";

function poserLaBarre(html) {
  let compte = 0;
  const neuf = html.replace(/<a\b[^>]*\batlas-nav-onglet\b[^>]*>[^<]*<\/a>/g, (lien) => {
    if (!lien.includes(ANCIENNE_CLASSE)) return lien;
    const actif = /aria-current="page"/.test(lien);
    const graisse = actif ? "font-bold" : "font-semibold";
    const poids = actif ? 700 : 600;
    compte++;
    return lien
      .replace(ANCIENNE_CLASSE, `text-[13px] leading-[1.25] ${graisse}`)
      .replace(/letter-spacing:\s*0\.14em;\s*/, "")
      .replace(/style="/, `style="font-size:13px;line-height:1.25;font-weight:${poids};`)
      .replace(/>Paysage<\/a>$/, ">Outils</a>");
  });
  return { neuf, compte };
}

for (const fichier of fichiers) {
  const { neuf, compte } = poserLaBarre(readFileSync(fichier, "utf8"));
  writeFileSync(fichier, neuf);
  console.log(`${fichier} : ${compte} onglet(s) repris`);
}
