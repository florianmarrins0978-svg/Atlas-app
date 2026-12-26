// Compose la planche `appli/soignee/les-mots-du-devis.html` : le rappel des
// pénalités du devis, aujourd'hui et avec la phrase de la facture. Sur le devis
// complet figé par `figer.mjs`. Usage :
//   node appli/scripts/ce-que-vous-facturez/composer-devis.mjs <dossier>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
const D = process.argv[2];
if (!D) throw new Error("Usage : node composer-devis.mjs <dossier>");
const f = JSON.parse(readFileSync(`${D}/devis.json`, "utf8"));
function retouches(etat) {
  // Une consigne de préchargement restée dans le corps n'est pas l'écran.
  document.querySelectorAll("[data-planche] link[rel=preload]").forEach((l) => l.remove());
  const phrase = (nom) => {
    const s = etat(nom);
    const el = [...s.querySelectorAll("p, span, div, li")].filter((e) => e.textContent.trim().startsWith("En cas de retard de paiement :")).pop();
    el.setAttribute("data-planche-voir", "");
    return el;
  };
  phrase("aujourdhui");
  phrase("comme-la-facture").textContent =
    "En cas de retard de paiement, une pénalité au taux de trois fois le taux d'intérêt légal est exigible, ainsi qu'une indemnité forfaitaire pour frais de recouvrement de 40 €.";
}
const scriptEnPlus = `
(() => {
  const voir = () => {
    const vu = document.querySelector("[data-planche]:not([hidden])");
    const cible = vu && vu.querySelector("[data-planche-voir]");
    if (cible) window.scrollTo(0, Math.max(0, cible.getBoundingClientRect().top + window.scrollY - 160));
  };
  document.addEventListener("click", (ev) => { if (ev.target.closest("[data-va]")) requestAnimationFrame(voir); });
})();
`;
const taille = await composer({
  css: f.css,
  etats: [
    { nom: "aujourdhui", corps: f.devis },
    { nom: "comme-la-facture", etape: "aujourdhui", corps: f.devis },
  ],
  sujets: [
    {
      cle: "mots",
      mot: "Le rappel des pénalités",
      variantes: [
        { va: "aujourdhui", mot: "Aujourd'hui", dit: "Le devis dit les pénalités avec ses mots, la facture avec les siens." },
        { va: "comme-la-facture", mot: "Comme la facture", dit: "La phrase de la facture, mot pour mot. Pour un particulier, la même sans les 40 €." },
      ],
    },
  ],
  titre: "Les mots du devis",
  surtitre: "Le rappel des pénalités",
  retouches,
  scriptEnPlus,
  sortie: new URL("../../soignee/les-mots-du-devis.html", import.meta.url).pathname,
});
console.log("octets", taille);
