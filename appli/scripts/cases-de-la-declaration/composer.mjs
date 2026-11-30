// Compose la planche des cases de la déclaration (`appli/soignee/cases-de-la-declaration.html`)
// sur le VRAI écran Ma TVA, figé par `figer.mjs` avec un achat autoliquidé.
// Seule s'ajoute la phrase qui dit où chaque montant de l'autoliquidation
// s'écrit sur la déclaration. Usage :
//   node appli/scripts/cases-de-la-declaration/composer.mjs <dossier de figer.mjs> <sortie.html>
//
// Les cases viennent de la notice 3310-CA3 2026 (`docs/coins-du-ticket-et-fec.md`) :
// la base en ligne A2, la taxe sur la ligne de son taux (08 à 20 %, 09 à
// 5,5 %), la même taxe déduite en ligne 20.
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const corps = JSON.parse(readFileSync(`${S}/ma-tva.json`, "utf8"));

const GESTES = `
(() => {
  const dire = (t) => { const d = document.querySelector(".planche-dit"); d.textContent = t; d.classList.add("visible"); clearTimeout(dire.m); dire.m = setTimeout(() => d.classList.remove("visible"), 3600); };
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-case]");
    if (!b) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    dire(b.dataset.case);
  }, true);
})();
`;

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Les cases de la déclaration",
  surtitre: "Ma TVA",
  etapes: [
    { va: "vingt", mot: "À 20 %" },
    { va: "cinq", mot: "À 5,5 %" },
  ],
  etats: [
    { nom: "vingt", corps },
    { nom: "cinq", corps },
  ],
  scriptEnPlus: GESTES,
  retouches: (etat) => {
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    const poser = (m, ligneTaux) => {
      const dont = m.querySelector('[data-atlas="dont-autoliquidee"]');
      // Le texte change, la place non : la phrase se glisse sous celle qui
      // dit l'autoliquidée, de la même encre (sa règle du 11 septembre 2026).
      const phrase = html(
        `<p class="-mt-1 pb-1 text-[13.5px]" style="color: var(--atlas-inkSoft, #4a4a44);">
          <button type="button" class="text-left underline decoration-dotted underline-offset-4" data-case="2 400 € hors taxe : la base de l'achat au sous-traitant, avec les autres opérations imposables.">Base en ligne A2</button>,
          <button type="button" class="text-left underline decoration-dotted underline-offset-4" data-case="${ligneTaux === "08" ? "480 € : avec la TVA de vos ventes à 20 %, base comprise." : "132 € : avec la TVA de vos ventes à 5,5 %, base comprise."}">TVA en ligne ${ligneTaux}</button>,
          <button type="button" class="text-left underline decoration-dotted underline-offset-4" data-case="La même TVA, avec la TVA de vos autres achats : elle s'annule, rien de plus à payer.">déduite en ligne 20</button>.
        </p>`
      );
      // À 5,5 %, la même facture : 132 € au lieu de 480, des deux côtés, et le
      // reste à payer ne bouge pas.
      if (ligneTaux === "09") {
        dont.innerHTML = dont.innerHTML.replace("480,00", "132,00");
        const changer = (repere, avant, apres) => {
          const l = m.querySelector(`[data-atlas="${repere}"]`);
          const w = document.createTreeWalker(l, NodeFilter.SHOW_TEXT);
          for (let n = w.nextNode(); n; n = w.nextNode()) n.textContent = n.textContent.replace(avant, apres);
        };
        changer("montant-collectee", /1(\s?)810,00/, "1$1462,00");
        changer("montant-deductible", /520,00/, "172,00");
      }
      dont.after(phrase);
      m.querySelectorAll('button[aria-label^="Copier"]').forEach((b) => (b.dataset.dit = "Dans l'appli : le montant se copie, pour votre déclaration."));
      m.querySelectorAll("a, button").forEach((b) => {
        if (!b.dataset.case && !b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\\s+/g, " ").trim() + " ».";
      });
    };
    poser(etat("vingt"), "08");
    poser(etat("cinq"), "09");
  },
  sortie: SORTIE,
});
