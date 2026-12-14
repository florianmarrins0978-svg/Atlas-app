// Compose la planche « La porte de votre comptable »
// (`appli/soignee/comptable-acces-porte.html`) sur le VRAI écran « Pour mon
// comptable », figé par `figer.mts`. Seul s'ajoute ce qui est proposé : une
// ligne « Votre comptable » sous « Mes dossiers justifiés », au même dessin,
// qui mène à la planche de l'accès (`comptable-acces.html`). Usage :
//   node appli/scripts/comptable-acces/composer.mjs <dossier de figer.mts> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const ecran = JSON.parse(readFileSync(`${S}/1-ecran.json`, "utf8"));

// La ligne se touche pour de vrai : elle ouvre la planche de l'accès. Et la
// planche s'ouvre SUR elle, tout en bas de l'écran, où il la cherchera.
const GESTES = `
(() => {
  const montrerLaLigne = () => setTimeout(() => {
    const l = document.querySelector('[data-planche]:not([hidden]) [data-atlas="votre-comptable"]');
    if (l) l.scrollIntoView({ block: "center" });
  }, 350);
  document.addEventListener("click", (ev) => {
    const porte = ev.target.closest('[data-atlas="votre-comptable"]');
    if (porte) { ev.preventDefault(); ev.stopImmediatePropagation(); window.location.href = "comptable-acces.html"; return; }
    if (ev.target.closest(".planche-etapes button")) montrerLaLigne();
  }, true);
  window.addEventListener("load", montrerLaLigne);
})();
`;

await composer({
  sortie: SORTIE,
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "La porte de votre comptable",
  surtitre: "Pour mon comptable",
  etapes: [
    { va: "aucun", mot: "Aucun accès" },
    { va: "ouvert", mot: "Accès ouvert" },
  ],
  etats: [
    { nom: "aucun", corps: ecran },
    { nom: "ouvert", corps: ecran },
  ],
  scriptEnPlus: GESTES,
  retouches: (etat) => {
    const poser = (nom, sous) => {
      const racine = etat(nom);
      const modele = racine.querySelector('[data-atlas="mes-dossiers"]');
      const ligne = modele.cloneNode(true);
      ligne.setAttribute("data-atlas", "votre-comptable");
      ligne.setAttribute("href", "comptable-acces.html");
      // L'icône de la personne, celle de l'appli (`IconeTrait`, « personne »).
      const svg = ligne.querySelector("span svg");
      svg.innerHTML = '<circle cx="12" cy="8" r="3.5"></circle><path d="M5 20a7 7 0 0 1 14 0"></path>';
      const textes = ligne.querySelectorAll("span.min-w-0 > span");
      textes[0].textContent = "Votre comptable";
      textes[1].textContent = sous;
      modele.after(ligne);
    };
    poser("aucun", "Aucun accès");
    poser("ouvert", "Claire Martin a accès");
  },
});
console.log("Planche écrite :", SORTIE);
