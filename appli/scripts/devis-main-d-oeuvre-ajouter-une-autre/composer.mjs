// Compose la planche « Ajouter une autre main d'œuvre »
// (`appli/soignee/devis-main-d-oeuvre-ajouter-une-autre.html`) sur le vrai
// devis et sa vraie feuille, figés par `figer.mjs`. Sa question du 9 décembre
// 2026 : *« il y a marqué changer la main d'œuvre, à quel moment je peux
// ajouter une main d'œuvre ? »*. Son choix : les deux boutons.
//
// Seul ajout à l'écran : « Ajouter une autre main d'œuvre », sous « Changer la
// main d'œuvre ». Changer garde sa ligne et la change ; ajouter en pose une
// seconde, au calcul de la feuille, à la fin du devis.
//   node appli/scripts/devis-main-d-oeuvre-ajouter-une-autre/composer.mjs <dossier figé> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [F, sortie] = process.argv.slice(2);
const lire = (nom) => JSON.parse(readFileSync(`${F}/${nom}.json`, "utf8"));

const STYLE = `
.mo-une-autre { display: flex; width: 100%; align-items: center; justify-content: center; margin-top: 8px; padding: 12px 36px;
  border: 0; border-radius: 9999px; background: transparent; font-family: var(--font-display); font-size: 17px; cursor: pointer;
  box-shadow: inset 0 0 0 1.5px var(--atlas-plein, #7d9a6d); color: var(--atlas-ink, #1c1c1a); }
`;

const SCRIPT_EN_PLUS = `
(() => {
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b || !b.closest('[data-planche="feuille"]')) return;
    const dire = (t) => { const d = document.querySelector(".planche-dit"); d.textContent = t; d.classList.add("visible"); setTimeout(() => d.classList.remove("visible"), 2600); };
    const stop = () => { ev.preventDefault(); ev.stopPropagation(); };
    const repere = b.dataset.atlas || "";
    if (repere === "mo-valider") { stop(); dire("Ta ligne de 1 120 € prend ce calcul : 560 €. Aucune ligne de plus."); return; }
    if (/^mo-(hommes|duree)-(plus|moins)$/.test(repere)) { stop(); dire("Le calcul suit, comme dans l'appli."); return; }
    if (b.textContent.trim() === "Annuler") { stop(); dire("La feuille se ferme, rien ne change."); return; }
  }, true);
  document.addEventListener("click", (ev) => {
    if (!ev.target.closest(".mo-une-autre")) return;
    setTimeout(() => {
      const l = document.querySelector('[data-planche="ajoutee"] [data-la-seconde]');
      if (l) l.scrollIntoView({ block: "center" });
    }, 30);
  });
})();
`;

await composer({
  css: readFileSync(`${F}/css.txt`, "utf8") + STYLE,
  titre: "Ajouter une autre main d’œuvre",
  surtitre: "Le devis",
  etats: [
    { nom: "feuille", corps: lire("feuille") },
    { nom: "ajoutee", corps: lire("ajoutee") },
  ],
  etapes: [
    { va: "feuille", mot: "La feuille" },
    { va: "ajoutee", mot: "Le devis, après" },
  ],
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie,
  retouches: (etat) => {
    document.querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
    const changer = etat("feuille").querySelector('[data-atlas="mo-valider"]');
    const autre = document.createElement("button");
    autre.type = "button";
    autre.className = "mo-une-autre";
    autre.dataset.va = "ajoutee";
    autre.textContent = "Ajouter une autre main d’œuvre";
    changer.after(autre);
    // La seconde ligne de main d'œuvre du devis : celle qu'il vient d'ajouter.
    const mo = [...etat("ajoutee").querySelectorAll('[aria-label^="Description"]')].filter((d) =>
      /^Main d.œuvre$/.test(d.textContent.trim())
    );
    const seconde = mo[mo.length - 1];
    let l = seconde;
    while (l.parentElement && l.parentElement.querySelectorAll('[aria-label^="Description"]').length === 1) l = l.parentElement;
    l.dataset.laSeconde = "";
    l.style.backgroundColor = "var(--atlas-rustTint, #ece9e1)";
    l.style.borderRadius = "6px";
    // Les boutons du devis figé ne mènent nulle part ici : chacun le dit.
    etat("ajoutee").querySelectorAll("button, a").forEach((b) => {
      if (!b.dataset.va) b.dataset.dit = "Dans l'appli, ce bouton fait ce qu'il fait aujourd'hui.";
    });
  },
});
