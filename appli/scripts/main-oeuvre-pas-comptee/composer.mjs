// Compose « Pas compté comme main d'œuvre » sur le VRAI écran « Mes tarifs »,
// figé par `figer.mjs` (`CLAUDE.md` §3 bis, 2 quinquies).
//
// Sa question du 8 décembre 2026, devant son devis : *« pourquoi il lit pas ma
// main d'œuvre ? »*. Son tarif « Mains d'œuvre, 400 €, par Homme » n'est pas
// reconnu : un tarif ne chiffre la main d'œuvre que si son unité est
// « jour/homme » (`src/lib/tarif-main-oeuvre.ts`), et l'écran ne le disait pas.
// L'écran garde tout ; seul un avis s'ajoute, sous la ligne repliée et
// au-dessus de l'unité quand elle est ouverte, avec le geste qui corrige :
//
//   Aujourd'hui : l'écran tel qu'il est, rien ne prévient ;
//   Avec l'avis : « Pas compté comme main d'œuvre. » et « Passer en
//                 jour/homme ». Un appui, et l'écran figé après le vrai geste
//                 (la pastille jour/homme touchée) prend la place.
//   npx tsx appli/scripts/main-oeuvre-pas-comptee/composer.mjs <dossier de figer.mjs> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { enHauteurStable } from "../_hauteur-stable.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (nom) => {
  const c = JSON.parse(readFileSync(`${S}/${nom}.json`, "utf8"));
  return { ...c, html: enHauteurStable(c.html) };
};
const liste = lire("liste");
const ouvert = lire("ouvert");
const ouvertCorrige = lire("ouvert-corrige");
const corrige = lire("corrige");

const ETAPES = [
  { va: "aujourdhui", mot: "Aujourd’hui" },
  { va: "avis", mot: "Avec l’avis" },
];
const DITS = {
  aujourdhui: "Votre écran tel qu’il est. Rien ne dit que ce tarif ne sert pas.",
  avis: "Le tarif qui parle de main d’œuvre sans être en jour/homme le dit.",
};

const etats = [
  { nom: "aujourdhui", corps: liste },
  { nom: "aujourdhui-ouvert", etape: "aujourdhui", corps: ouvert },
  { nom: "avis", corps: liste },
  { nom: "avis-ouvert", etape: "avis", corps: ouvert },
  { nom: "avis-corrige", etape: "avis", corps: corrige },
  { nom: "avis-corrige-ouvert", etape: "avis", corps: ouvertCorrige },
];

// Jouée dans la page : elle ne voit rien de ce fichier, d'où ses données en second argument.
const retouches = (etat, { dits: DITS }) => {
  document.querySelectorAll(".planche-etapes button").forEach((b) => (b.dataset.dit = DITS[b.dataset.va]));
  const NOMS = ["aujourdhui", "aujourdhui-ouvert", "avis", "avis-ouvert", "avis-corrige", "avis-corrige-ouvert"];

  // Ce que la planche ne change pas répond quand même, en une ligne.
  for (const nom of NOMS) {
    etat(nom).querySelectorAll("button, a").forEach((b) => {
      b.dataset.dit = "La planche ne change que le tarif Mains d’œuvre.";
    });
  }

  const premier = (nom) => etat(nom).querySelector('[data-atlas="tarif"]');
  const repliee = (nom) => premier(nom).querySelector("button");
  const groupe = (nom) => etat(nom).querySelector('[role="group"][aria-label="Unité du tarif"]');
  const pastille = (nom, mot) => [...groupe(nom).querySelectorAll("button")].find((b) => b.textContent.trim() === mot);
  const valider = (nom) => [...etat(nom).querySelectorAll("button")].find((b) => b.textContent.trim() === "Valider");
  const va = (el, cible) => {
    delete el.dataset.dit;
    el.dataset.va = cible;
  };

  // Les passages entre la ligne repliée et la ligne ouverte, comme dans l'appli.
  va(repliee("aujourdhui"), "aujourdhui-ouvert");
  va(valider("aujourdhui-ouvert"), "aujourdhui");
  va(repliee("avis"), "avis-ouvert");
  va(valider("avis-ouvert"), "avis");
  va(repliee("avis-corrige"), "avis-corrige-ouvert");
  va(valider("avis-corrige-ouvert"), "avis-corrige");
  // La pastille jour/homme corrige, avec ou sans avis : c'est le geste qui
  // existe déjà.
  va(pastille("aujourdhui-ouvert", "jour/homme"), "avis-corrige-ouvert");
  va(pastille("avis-ouvert", "jour/homme"), "avis-corrige-ouvert");
  pastille("avis-corrige-ouvert", "jour/homme").dataset.dit = "Déjà en jour/homme. Votre devis prend 400 € par jour et par homme.";

  // L'avis : une phrase, et le geste qui corrige.
  const avis = (cible) =>
    `<div class="mo-avis" data-atlas="avis-main-oeuvre"><p>Pas compté comme main d’œuvre.</p>` +
    `<button type="button" data-va="${cible}">Passer en jour/homme</button></div>`;
  premier("avis").insertAdjacentHTML("beforeend", avis("avis-corrige"));
  groupe("avis-ouvert").parentElement.insertAdjacentHTML("beforebegin", avis("avis-corrige-ouvert"));
  etat("avis-ouvert").querySelector(".mo-avis").classList.add("mo-avis-ouvert");
};

const css =
  enHauteurStable(readFileSync(`${S}/css.txt`, "utf8")) +
  `
/* L'avis : l'ambre des signaux, à voix basse ; le geste dans l'or des ajouts. */
.mo-avis{margin:-4px 0 0;padding:0 0 12px}
.mo-avis p{margin:0;font-size:14px;line-height:1.35;font-weight:600;color:var(--atlas-carteAmbreTexte,#806031)}
.mo-avis button{display:inline-flex;align-items:center;min-height:44px;margin-top:2px;padding:0;border:0;background:none;
  font:inherit;font-size:15.5px;font-weight:600;color:var(--atlas-or,#B98B47);cursor:pointer;-webkit-tap-highlight-color:transparent}
.mo-avis button:focus-visible{outline:2px solid var(--atlas-or,#B98B47);outline-offset:2px}
.mo-avis-ouvert{margin:0 0 6px;padding:0}
`;

const taille = await composer({
  css,
  etats,
  etapes: ETAPES,
  titre: "Pas compté comme main d’œuvre",
  surtitre: "Planche, le vrai écran",
  retouches,
  donnees: { dits: DITS },
  sortie: SORTIE,
});
console.log("écrit", SORTIE, taille);
