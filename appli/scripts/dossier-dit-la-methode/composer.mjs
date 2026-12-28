// Compose la planche « Le dossier dit la méthode des taux »
// (`appli/soignee/dossier-dit-la-methode.html`) avec les morceaux des PDF de
// `exemple.ts`, coupés par `decouper.py`. Aucun écran de l'appli n'y figure :
// la feuille de style est celle d'une planche déjà publiée. Usage :
//   node appli/scripts/dossier-dit-la-methode/composer.mjs <dossier des morceaux> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { figureDuPapier } from "../_figure-du-papier.mjs";

const [P, SORTIE] = process.argv.slice(2);
const modele = readFileSync(new URL("../../soignee/sans-banque-suite.html", import.meta.url), "utf8");
const css = modele.match(/<style>([\s\S]*?)<\/style>/)[1];
const styleHtml = modele.match(/<html[^>]*\sstyle="([^"]*)"/)?.[1] ?? "";
const classeBody = modele.match(/<body[^>]*\sclass="([^"]*)"/)?.[1] ?? "";

const QUAND = "Écrite seulement si un acompte ou un règlement du dossier a payé d’abord le taux le plus haut. À proportion, le dossier ne change pas.";
const REGISTRE = "Page 2, le registre des ventes";
const COUVERTURE = "Page 1";
const ETATS = [
  {
    nom: "sans",
    mot: "Sans",
    dit: "Avec la D, l’acompte de 513 € de Mme Garnier est tout à 20\u00a0%. Rien ne dit à ta comptable pourquoi.",
    morceaux: [["sans-registre", REGISTRE], ["sans-couverture", COUVERTURE]],
    apres: "",
  },
  {
    nom: "a",
    mot: "A",
    dit: "A\u00a0: en tête du registre des ventes, sous la phrase qui dit quand la TVA est due\u00a0: «\u00a0Un acompte ou un règlement paie d’abord la part au taux le plus haut, puis la suivante.\u00a0»",
    morceaux: [["a-registre", REGISTRE], ["a-couverture", COUVERTURE]],
    apres: QUAND,
  },
  {
    nom: "b",
    mot: "B",
    dit: "B\u00a0: sur la première page, sous ton entreprise\u00a0: «\u00a0TVA\u00a0: d’abord le taux le plus haut\u00a0».",
    morceaux: [["b-couverture", COUVERTURE], ["b-registre", REGISTRE]],
    apres: QUAND,
  },
];

await composer({
  sortie: SORTIE,
  css,
  titre: "Le dossier dit la méthode des taux",
  surtitre: "Pour mon comptable",
  etapes: ETATS.map((e) => ({ va: e.nom, mot: e.mot })),
  etats: ETATS.map((e) => ({
    nom: e.nom,
    corps: {
      html: `<main class="px-4 pb-24 pt-4"><p class="mb-4 text-[15px]" style="color:var(--atlas-ink, #1c1c1a)">${e.dit}</p>${e.morceaux.map(([f, legende]) => figureDuPapier(P, f, legende)).join("")}${e.apres ? `<p class="mt-2 text-[15px]" style="color:var(--atlas-ink, #1c1c1a)">${e.apres}</p>` : ""}</main>`,
      classeBody,
      styleHtml,
    },
  })),
  retouches: () => {},
});
console.log(`Composé : ${SORTIE}`);
