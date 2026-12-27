// Compose la planche « Sa référence sur la ligne » sur les VRAIS écrans figés
// par `figer.mjs` : le devis de « Pose de clôture » et la page que son client
// recevrait. Sa question du 27 décembre 2026, sur le devis en cases : *« C'est
// bien par contre si la réf il y a un numéro comment on fait ? »*.
//
// Ce qui s'ajoute au vrai écran, et rien d'autre :
//   · A : une case « Réf. » sur chaque ligne, comme « Qté » et « Unité » ;
//     celle de son fournisseur s'y écrit seule (`ceQueLAchatLaisse`) ;
//   · B : la référence écrite sous la ligne, comme le prix de son fournisseur ;
//     touchée, elle se tape.
// Les deux ne paraissent que si son tableau a une colonne qui montre la
// référence : la forme Cause ne l'imprime pas, ni le tableau tout prêt.
//
// Usage : node appli/scripts/reference-sur-la-ligne/composer.mjs <dossier figé> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [DOSSIER, SORTIE] = process.argv.slice(2);
if (!SORTIE) throw new Error("Usage : node appli/scripts/reference-sur-la-ligne/composer.mjs <dossier figé> <sortie.html>");
const lire = (n) => JSON.parse(readFileSync(`${DOSSIER}/${n}.json`, "utf8"));
const devis = lire("devis");

const etats = [
  { nom: "aujourdhui", corps: devis },
  { nom: "case", corps: devis },
  { nom: "dessous", corps: devis },
  { nom: "page-avant", corps: lire("page-avant") },
  { nom: "page-apres", corps: lire("page-apres") },
];
const ETAPES = [
  { va: "aujourdhui", mot: "Aujourd'hui" },
  { va: "case", mot: "A, une case Réf." },
  { va: "dessous", mot: "B, sous la ligne" },
  { va: "page-avant", mot: "Son devis" },
  { va: "page-apres", mot: "Avec sa réf." },
];

const STYLE = `
.rl-sous { display: block; margin-top: 4px; min-height: 28px; text-align: left; font-size: 13.5px; line-height: 1.35; color: var(--atlas-muted, #8a8578); }
.rl-sous.rl-vide { color: var(--atlas-or, #B98B47); font-weight: 600; }
.rl-champ { display: block; margin-top: 4px; width: 11rem; min-height: 36px; padding: 0 10px; border: 0; border-radius: 10px; font: inherit; font-size: 15px;
  background: var(--atlas-rustTint, #ece9e1); color: var(--atlas-ink, #1c1c1a); outline: none; box-shadow: inset 0 0 0 1.5px var(--atlas-or, #B98B47); }
.rl-case::placeholder { color: var(--atlas-muted, #8a8578); }
`;

// B : la mention touchée devient sa case ; validée ou quittée, elle redevient
// la mention, sa référence écrite. Vide, la mention le propose.
const SCRIPT_EN_PLUS = `
(() => {
  const ecrire = (bouton, valeur) => {
    const v = valeur.trim();
    bouton.textContent = v ? "Réf. " + v : "Ajouter une réf.";
    bouton.dataset.ref = v;
    bouton.classList.toggle("rl-vide", !v);
  };
  document.addEventListener("click", (ev) => {
    const bouton = ev.target.closest(".rl-sous");
    if (!bouton) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const champ = document.createElement("input");
    champ.className = "rl-champ";
    champ.value = bouton.dataset.ref || "";
    champ.placeholder = "Sa référence";
    champ.setAttribute("aria-label", bouton.getAttribute("aria-label"));
    bouton.hidden = true;
    bouton.after(champ);
    champ.focus();
    const fermer = () => { ecrire(bouton, champ.value); bouton.hidden = false; champ.remove(); };
    champ.addEventListener("blur", fermer, { once: true });
    champ.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); champ.blur(); } });
  }, true);
  // Une case se touche pour de vrai : on n'y affiche pas « ouvre … ».
  document.addEventListener("click", (ev) => { if (ev.target.closest("input, [contenteditable]")) ev.stopPropagation(); }, true);
})();
`;

const retouches = (etat, { style }) => {
  const DITS = {
    aujourdhui: "Aujourd'hui : la référence du fournisseur va sur son devis sans se voir ici, et une ligne tapée n'en a pas.",
    case: "A : une case Réf. sur chaque ligne, comme Qté. Celle du fournisseur s'y écrit seule. Seulement si votre tableau a une colonne Réf.",
    dessous: "B : la référence sous la ligne. Touchez-la pour la taper. Seulement si votre tableau a une colonne Réf.",
    "page-avant": "La page de son client aujourd'hui : la case Réf. de la ligne tapée reste vide.",
    "page-apres": "Avec la référence tapée : CL-25R dans sa case.",
  };
  document.querySelectorAll(".planche-etapes button").forEach((b) => (b.dataset.dit = DITS[b.dataset.va]));
  document.head.insertAdjacentHTML("beforeend", `<style>${style}</style>`);
  const REFS = ["PG-150", ""];
  const lignes = (nom) => {
    const champs = [...etat(nom).querySelectorAll('input[aria-label^="Quantité "]')];
    if (champs.length !== 2) throw new Error(`L'état ${nom} n'a pas ses deux lignes (${champs.length}).`);
    return champs.map((q) => q.closest('[class*="grid"]'));
  };
  // A : la case, faite de la rangée « Qté » de l'écran, posée avant elle.
  lignes("case").forEach((ligne, i) => {
    const qte = ligne.querySelector('input[aria-label^="Quantité "]').parentElement;
    const rang = qte.cloneNode(true);
    rang.querySelector("span").textContent = "Réf.";
    const champ = rang.querySelector("input");
    champ.setAttribute("aria-label", `Référence ${i + 1}`);
    champ.removeAttribute("inputmode");
    champ.setAttribute("placeholder", "Aucune");
    champ.setAttribute("value", REFS[i]);
    champ.classList.add("rl-case");
    champ.style.width = "8rem";
    qte.before(rang);
  });
  // B : la mention, sous la désignation et sous le prix de son fournisseur.
  lignes("dessous").forEach((ligne, i) => {
    const description = ligne.querySelector('[aria-label^="Description "]').closest(".relative");
    const apres = ligne.querySelector('[data-atlas="achat-retenu"]') ?? description;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "rl-sous" + (REFS[i] ? "" : " rl-vide");
    b.dataset.ref = REFS[i];
    b.setAttribute("aria-label", `Référence ${i + 1}`);
    b.textContent = REFS[i] ? `Réf. ${REFS[i]}` : "Ajouter une réf.";
    apres.after(b);
  });
  document.querySelectorAll("[data-planche] link").forEach((l) => l.remove());
};

const taille = await composer({
  css: readFileSync(`${DOSSIER}/css.txt`, "utf8"),
  etats,
  etapes: ETAPES,
  titre: "Sa référence sur la ligne",
  surtitre: "Devis en cases",
  retouches,
  donnees: { style: STYLE },
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie: SORTIE,
});
console.log(`${SORTIE} : ${taille} octets`);
