// Compose la planche « Tourner une pièce » (sa demande du 21 décembre 2026 :
// *« il faut mettre la possibilité de les tourner »*) sur les VRAIS écrans
// figés par `figer.mjs` : la feuille d'une pièce sur la fiche du client, puis
// la visionneuse.
//
// Seul le changement proposé s'ajoute : « Tourner », au-dessus de la pièce,
// dans la forme de « Tout remettre » que la visionneuse peint déjà. Chaque
// appui tourne la page d'un quart, dans le sens des aiguilles, et la garde
// ainsi. Il ne paraît que sur une pièce importée : un devis ou une facture de
// Cause sort debout, et ne se tourne pas.
//
// Usage : node appli/scripts/tourner-une-piece/composer.mjs <dossier> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, SORTIE] = process.argv.slice(2);
const { css, feuille, visionneuse } = JSON.parse(readFileSync(`${D}/piece.json`, "utf8"));

// Le geste : la page se redessine d'un quart de tour, à la largeur de la
// colonne, comme pdf.js la peindrait tournée. Écouté à la capture : la phrase
// se pose en `data-dit` avant que `composer.mjs` la dise.
const SCRIPT_EN_PLUS = `
(() => {
  let quarts = 0;
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-tourner]");
    if (!b) return;
    const img = document.querySelector('[data-planche="visionneuse"] img[data-page-figee]');
    const toile = document.createElement("canvas");
    toile.width = img.naturalHeight;
    toile.height = img.naturalWidth;
    const c = toile.getContext("2d");
    c.translate(toile.width, 0);
    c.rotate(Math.PI / 2);
    c.drawImage(img, 0, 0);
    img.src = toile.toDataURL("image/png");
    img.style.width = "100%";
    img.style.height = "auto";
    quarts = (quarts + 1) % 4;
    b.dataset.dit = quarts === 1 ? "Debout. Elle reste ainsi, sur sa fiche comme chez votre comptable." : "Encore un quart de tour, gardé aussitôt.";
  }, true);
})();
`;

const taille = await composer({
  css,
  titre: "Tourner une pièce",
  surtitre: "Une pièce importée",
  etats: [
    { nom: "feuille", corps: feuille },
    { nom: "visionneuse", corps: visionneuse },
  ],
  etapes: [
    { va: "feuille", mot: "Sa fiche" },
    { va: "visionneuse", mot: "La pièce ouverte" },
  ],
  donnees: {},
  retouches: (etat) => {
    const fiche = etat("feuille");
    const vue = etat("visionneuse");

    // Les chemins qui existent déjà mènent où ils mènent dans l'appli.
    fiche.querySelector('[data-atlas="piece-ouvrir"]').dataset.va = "visionneuse";
    const retour = vue.querySelector("header a, a[aria-label]");
    if (retour) retour.dataset.va = "feuille";

    // LE CHANGEMENT PROPOSÉ : « Tourner », au-dessus de la page, hors de ce
    // qui s'agrandit à deux doigts.
    const zoom = vue.querySelector('[data-atlas="zoom-du-document"]');
    const rangee = document.createElement("div");
    rangee.className = "mb-2 flex justify-center";
    rangee.innerHTML =
      '<button type="button" data-tourner data-atlas="tourner-la-piece" class="min-h-10 rounded-full px-4 text-[14.5px] font-semibold" style="color: var(--atlas-rust)">Tourner</button>';
    zoom.before(rangee);
  },
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie: SORTIE,
});

console.log(`${SORTIE} : ${Math.round(taille / 1024)} Ko`);
