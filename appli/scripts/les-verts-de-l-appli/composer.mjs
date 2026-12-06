// Compose la planche « Les verts de l'appli » (`appli/soignee/les-verts-de-l-appli.html`).
// Sa demande du 6 décembre 2026 : « J'ai l'impression qu'il y a plusieurs verts
// différents dans l'application », puis « fais-moi une planche avec à chaque
// fois le bouton de la note vocale ».
//
// Le micro est le VRAI : son dessin et sa feuille de style sont ceux de la
// fiche client figée par la visite guidée (`appli/visite-guidee.html`,
// écran 03). Seul son fond change, d'une carte à l'autre.
//
// Les huit verts sont ceux que la charte Origine peint, relevés par
// `variablesCharte(charte("origine"))` le 6 décembre 2026 : ni devinés, ni
// recopiés d'un commentaire. Les verts qu'il choisit lui-même pour le planning
// (« Vert très pâle ») n'y sont pas : ce sont des réglages, pas l'appli.
//
// Usage : node appli/scripts/les-verts-de-l-appli/composer.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const ici = (chemin) => fileURLToPath(new URL(chemin, import.meta.url));
const visite = readFileSync(ici("../../visite-guidee.html"), "utf8");

const css = visite.slice(visite.indexOf("<style>") + "<style>".length, visite.indexOf("</style>"));

const ecran = (nom) => {
  const ligne = visite.split("\n").find((l) => l.startsWith(`<div class="visite-ecran" data-ecran="${nom}"`));
  if (!ligne) throw new Error(`Écran figé introuvable dans la visite : ${nom}`);
  return ligne;
};

// Le bloc « Devis à la voix » tel que l'appli le peint : son titre, le micro, la phrase.
const fiche = ecran("03-nouveau-mr");
const debut = fiche.lastIndexOf("<div>", fiche.indexOf('data-atlas="devis-a-la-voix"'));
const fin = fiche.indexOf('<div class="flex flex-col gap-3">', debut);
const blocVoix = fiche.slice(debut, fin);
if (!blocVoix.includes('class="atlas-micro"')) throw new Error("Le micro n'est plus dans le bloc figé.");
const dessinMicro = blocVoix.slice(blocVoix.indexOf("<svg"), blocVoix.indexOf("</svg>") + "</svg>".length);

// Du plus sombre au plus clair. Le signe reste blanc, comme dans l'appli, sauf
// sur les deux verts pâles où le blanc ne se verrait plus.
const VERTS = [
  { code: "#2f3b2f", nom: "Vert pin", sert: "Les textes, les icônes, les jours pleins du planning." },
  { code: "#4f5f4c", nom: "Pin clair", sert: "Les traits du croquis de sécurité et du plan d'arrosage." },
  { code: "#506f44", nom: "Vert des bonnes nouvelles", sert: "« Devis accepté » sur l'accueil, les mots verts de Terminés." },
  { code: "#0e7f3f", nom: "Vert des catégories reçues", sert: "Prêt, aide, apport : leur couleur chez le comptable." },
  { code: "#1f7a45", nom: "Vert des entrées", sert: "Les montants qui entrent : banque, comptable." },
  { code: "#7d9a6d", nom: "Vert des boutons", sert: "La note vocale, « À facturer », les boutons pleins.", aujourdhui: true },
  { code: "#b9c6b4", nom: "Vert pâle", sert: "Les jours libres du planning, les cases des travaux.", signe: "#1c1c1a" },
  { code: "#e1e8da", nom: "Fond vert", sert: "Le fond de la carte « Devis accepté ».", signe: "#1c1c1a" },
];

// Espaces insécables du français : un « ou un : ne reste jamais seul en bout de ligne.
const typo = (t) => t.replace(/« /g, "«\u00a0").replace(/ »/g, "\u00a0»").replace(/ :/g, "\u00a0:");

const carte = (v) => `<button type="button" class="lv-carte" data-vert="${v.code}" data-signe="${v.signe ?? "#ffffff"}" data-nom="${v.nom}" aria-pressed="${v.aujourdhui ? "true" : "false"}">
<span class="atlas-micro lv-micro" style="background:${v.code};color:${v.signe ?? "#ffffff"}">${dessinMicro}</span>
${v.aujourdhui ? `<span class="lv-aujourdhui">Aujourd'hui</span>` : ""}<span class="lv-nom">${v.nom}</span>
<span class="lv-code">${v.code}</span>
<span class="lv-sert">${typo(v.sert)}</span>
</button>`;

const STYLE = `
.planche-tete { border-bottom: 0; padding-bottom: 6px; }
.planche-tete p:empty, .planche-etapes:empty { display: none; }
.planche-tete h1 { margin-bottom: 0; }
.lv-legende { margin: 0; padding: 0 22px 12px; font-size: 14px; line-height: 1.4; color: var(--atlas-inkSoft, #4a4a44); background: var(--atlas-cream, #f5f3ee); }

/* Le micro en place, tel qu'il est sur la fiche client : il reste en haut
   pendant qu'on fait défiler les verts. */
.lv-ici { position: sticky; top: 0; z-index: 5; padding: 6px 0 12px; background: var(--atlas-cream, #f5f3ee);
  border-top: 1px solid var(--atlas-lineSoft, rgba(28,28,26,0.07)); border-bottom: 1px solid var(--atlas-lineSoft, rgba(28,28,26,0.07)); }
.lv-ici .atlas-micro { transition: background-color 260ms cubic-bezier(0.22, 0.61, 0.36, 1), color 260ms, transform 0.2s cubic-bezier(0.22, 0.61, 0.36, 1); }
.lv-ici-nom { margin: 8px 0 0; text-align: center; font-size: 14px; line-height: 1.3; color: var(--atlas-ink, #1c1c1a); }
.lv-ici-nom span { color: var(--atlas-muted, #8a8578); font-variant-numeric: tabular-nums; }

.lv-grille { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding: 14px 14px 40px; background: var(--atlas-cream, #f5f3ee); }
.lv-carte { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 16px 10px 14px; border: 0; border-radius: 20px;
  font: inherit; text-align: center; cursor: pointer; -webkit-tap-highlight-color: transparent;
  background: transparent; box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12));
  transition: background-color 220ms cubic-bezier(0.22, 0.61, 0.36, 1), box-shadow 220ms cubic-bezier(0.22, 0.61, 0.36, 1); }
.lv-carte[aria-pressed="true"] { background: var(--atlas-card, #faf9f5); box-shadow: inset 0 0 0 1.5px var(--atlas-or, #B98B47); }
.lv-carte:active .lv-micro { transform: scale(0.97); }
.lv-micro { width: 64px; height: 64px; margin-bottom: 8px; }
.lv-micro svg { width: 24px; height: 24px; }
.lv-aujourdhui { font-size: 10.5px; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; color: var(--atlas-orTexte, #8b6835); }
.lv-nom { font-family: var(--font-display); font-size: 17px; line-height: 1.15; color: var(--atlas-ink, #1c1c1a); text-wrap: balance; }
.lv-code { font-size: 12.5px; letter-spacing: 0.04em; color: var(--atlas-muted, #8a8578); font-variant-numeric: tabular-nums; }
.lv-sert { margin-top: 2px; font-size: 12.5px; line-height: 1.35; color: var(--atlas-inkSoft, #4a4a44); text-wrap: pretty; }
@media (prefers-reduced-motion: reduce) { .lv-ici .atlas-micro, .lv-carte { transition: none; } }
`;

// Toucher un vert le pose sur le micro du haut. Écouté à la capture : le
// script commun dirait sinon « ouvre … » pour chaque carte.
const GESTES = `
(() => {
  const haut = document.querySelector(".lv-ici .atlas-micro");
  const nom = document.querySelector(".lv-ici-nom");
  const cartes = [...document.querySelectorAll(".lv-carte")];
  document.addEventListener("click", (ev) => {
    const c = ev.target.closest(".lv-carte");
    if (!c) return;
    ev.stopPropagation();
    cartes.forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
    haut.style.background = c.dataset.vert;
    haut.style.color = c.dataset.signe;
    nom.innerHTML = c.dataset.nom + " <span>" + c.dataset.vert + "</span>";
    if (window.scrollY > 200) window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, true);
})();
`;

const dActuel = VERTS.find((v) => v.aujourdhui);
const blocVoixEnPlace = blocVoix.replace(
  '<button type="button" aria-label="Dicter une note vocale" class="atlas-micro">',
  `<button type="button" aria-label="Dicter une note vocale" class="atlas-micro" data-dit="Dans l'appli : la dictée du devis commence.">`
);
if (blocVoixEnPlace === blocVoix) throw new Error("Le bouton du micro figé a changé : la planche ne sait plus le trouver.");

const nb = await composer({
  css,
  titre: "Les verts de l'appli",
  surtitre: "",
  etapes: [],
  etats: [
    {
      nom: "verts",
      corps: {
        html: `<p class="lv-legende">Touchez un vert : le micro de la fiche client le prend.</p>
<section class="lv-ici" aria-label="Le micro en place">${blocVoixEnPlace}<p class="lv-ici-nom">${dActuel.nom} <span>${dActuel.code}</span></p></section>
<div class="lv-grille">${VERTS.map(carte).join("\n")}</div>`,
        classeBody: "font-body antialiased",
        styleHtml: "",
      },
    },
  ],
  retouches: (_etat, d) => {
    const s = document.createElement("style");
    s.textContent = d.style;
    document.head.appendChild(s);
  },
  donnees: { style: STYLE },
  scriptEnPlus: GESTES,
  sortie: ici("../../soignee/les-verts-de-l-appli.html"),
});
console.log(`Planche écrite : ${nb} caractères.`);
