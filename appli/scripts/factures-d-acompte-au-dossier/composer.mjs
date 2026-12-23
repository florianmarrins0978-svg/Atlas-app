// Compose la planche « Les factures d'acompte au dossier »
// (`appli/soignee/factures-d-acompte-au-dossier.html`) avec les morceaux des
// PDF de `exemple.ts`, coupés par `decouper.py`. Aucun écran de l'appli n'y
// figure : la feuille de style est celle d'une planche déjà publiée. Usage :
//   node appli/scripts/factures-d-acompte-au-dossier/composer.mjs <dossier des morceaux> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [P, SORTIE] = process.argv.slice(2);
const modele = readFileSync(new URL("../../soignee/sans-banque-suite.html", import.meta.url), "utf8");
const css = modele.match(/<style>([\s\S]*?)<\/style>/)[1];
const styleHtml = modele.match(/<html[^>]*\sstyle="([^"]*)"/)?.[1] ?? "";
const classeBody = modele.match(/<body[^>]*\sclass="([^"]*)"/)?.[1] ?? "";

// Un morceau se lit à 110 points par pouce ; plus large que le téléphone, il se fait glisser.
const figure = (fichier, legende) => {
  const octets = readFileSync(`${P}/${fichier}.png`);
  const largeur = Math.round(octets.readUInt32BE(16) * (110 / 200));
  return `<figure class="mb-5"><div style="overflow-x:auto;padding:2px 2px 6px"><img src="data:image/png;base64,${octets.toString("base64")}" alt="${legende}" style="width:${largeur}px;max-width:none;display:block;border-radius:6px;background:#fff;box-shadow:0 1px 3px rgba(28,28,26,0.18)"></div><figcaption class="mt-1.5 text-[13px]" style="color:var(--atlas-inkSoft, #4a4a44)">${legende}, à faire glisser</figcaption></figure>`;
};
const ETATS = [
  {
    nom: "aujourdhui",
    mot: "Aujourd’hui",
    dit: "La facture d’acompte F2026-000001 de la SARL Bâtir Ouest, faite en novembre, n’est dans aucun dossier. Décembre passe de F2026-000003 à F2026-000002.",
    morceaux: [["aujourdhui-nov-sommaire", "Novembre, page 1"], ["aujourdhui-dec-registre", "Décembre, page 2"]],
  },
  {
    nom: "a",
    mot: "A",
    dit: "A : dans le registre des ventes, à son rang, hors du total. En décembre, la facture des travaux la nomme.",
    morceaux: [["a-nov-registre", "Novembre, page 2"], ["a-dec-registre", "Décembre, page 2"]],
  },
  {
    nom: "b",
    mot: "B",
    dit: "B : un tableau à part, « Factures d’acompte », sous le registre. En décembre, la facture des travaux la nomme.",
    morceaux: [["b-nov-registre", "Novembre, page 2"], ["b-dec-registre", "Décembre, page 2"]],
  },
];

await composer({
  sortie: SORTIE,
  css,
  titre: "Les factures d’acompte au dossier",
  surtitre: "Pour mon comptable",
  etapes: ETATS.map((e) => ({ va: e.nom, mot: e.mot })),
  etats: ETATS.map((e) => ({
    nom: e.nom,
    corps: {
      html: `<main class="px-4 pb-24 pt-4"><p class="mb-4 text-[15px]" style="color:var(--atlas-ink, #1c1c1a)">${e.dit}</p>${e.morceaux.map(([f, legende]) => figure(f, legende)).join("")}<p class="mt-2 text-[15px]" style="color:var(--atlas-ink, #1c1c1a)">Dans les deux : son PDF dans le .zip, sous Ventes, et chez ta comptable, elle s’ouvre comme une facture.</p></main>`,
      classeBody,
      styleHtml,
    },
  })),
  retouches: () => {},
});
console.log(`Composé : ${SORTIE}`);
