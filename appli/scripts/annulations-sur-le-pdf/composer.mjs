// Compose la planche « Les annulations sur le PDF »
// (`appli/soignee/annulations-sur-le-pdf.html`) avec les morceaux des PDF de
// `exemple.ts`, coupés par `decouper.py`. Aucun écran de l'appli n'y figure :
// la feuille de style est celle d'une planche déjà publiée, pour que la tête
// se lise comme les autres. Usage :
//   node appli/scripts/annulations-sur-le-pdf/composer.mjs <dossier des morceaux> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { figureDuPapier } from "../_figure-du-papier.mjs";

const [P, SORTIE] = process.argv.slice(2);
const modele = readFileSync(new URL("../../soignee/sans-banque-suite.html", import.meta.url), "utf8");
const css = modele.match(/<style>([\s\S]*?)<\/style>/)[1];
const styleHtml = modele.match(/<html[^>]*\sstyle="([^"]*)"/)?.[1] ?? "";
const classeBody = modele.match(/<body[^>]*\sclass="([^"]*)"/)?.[1] ?? "";

const ETATS = [
  { nom: "aujourdhui", mot: "Aujourd’hui", dit: "L’acompte de 600,00 € par chèque de Mme Durand, rangé en novembre, a été retiré le 9 décembre. Le PDF de décembre n’en dit rien.", morceaux: [["sommaire", "Page 1"], ["registre", "Page 2"]] },
  { nom: "a", mot: "A", dit: "A : une page « Chèques à encaisser », 5112, avec la ligne de l’acompte retiré. « Encaissé » ne change pas.", morceaux: [["5112", "Page 6"], ["sommaire", "Page 1"]] },
  { nom: "b", mot: "B", dit: "B : la page de A, et « Les annulations » au sommaire. « Encaissé » ne change pas.", morceaux: [["sommaire", "Page 1"], ["5112", "Page 6"]] },
  { nom: "c", mot: "C", dit: "C : « Les annulations » au sommaire, et un tableau sous le registre des ventes, avec ce que le client redoit. « Encaissé » ne change pas.", morceaux: [["sommaire", "Page 1"], ["registre", "Page 2"]] },
];

await composer({
  sortie: SORTIE,
  css,
  titre: "Les annulations sur le PDF",
  surtitre: "Pour mon comptable",
  etapes: ETATS.map((e) => ({ va: e.nom, mot: e.mot })),
  etats: ETATS.map((e) => ({
    nom: e.nom,
    corps: {
      html: `<main class="px-4 pb-24 pt-4"><p class="mb-4 text-[15px]" style="color:var(--atlas-ink, #1c1c1a)">${e.dit}</p>${e.morceaux.map(([f, page]) => figureDuPapier(P, `${e.nom}-${f}`, page, `${page} du PDF`)).join("")}</main>`,
      classeBody,
      styleHtml,
    },
  })),
  retouches: () => {},
});
console.log(`Composé : ${SORTIE}`);
