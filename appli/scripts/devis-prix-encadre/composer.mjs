// Compose « La case du prix encadrée » sur les VRAIS écrans du devis et des
// travaux ajoutés à la facture (`CLAUDE.md` §3 bis, 2 quinquies), figés par
// `figer.mjs` le 10 décembre 2026.
//
// Sa remarque : la case du prix unitaire est la plus pâle de la ligne (« 0,00 »
// gris clair, un trait fin), le Montant HT juste dessous est le plus foncé, et
// les gens appuient sur le montant, où l'on ne peut rien écrire. Seule la case
// du prix change ; rien d'autre ne bouge de place :
//   A, un cadre : un trait tout autour, en encre voilée (lisible sur les sept
//     chartes, les deux sombres comprises) ;
//   B, une case pleine : la case des formulaires de l'appli (`.atlas-case`,
//     `globals.css`), le fond doux et le rayon 12.
// Dans les deux, l'or entoure la case quand on écrit dedans, comme `.atlas-case`.
//
// Usage :
//   node appli/scripts/devis-prix-encadre/composer.mjs <dossier figé> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [DOSSIER, SORTIE] = process.argv.slice(2);
if (!SORTIE) throw new Error("Usage : node appli/scripts/devis-prix-encadre/composer.mjs <dossier figé> <sortie.html>");
const lire = (n) => JSON.parse(readFileSync(`${DOSSIER}/${n}.json`, "utf8"));
const devis = lire("devis");
const ts = lire("ts");

const etats = [
  { nom: "devis", corps: devis },
  { nom: "devis-a", corps: devis },
  { nom: "devis-b", corps: devis },
  { nom: "ts-a", corps: ts },
  { nom: "ts-b", corps: ts },
];
const ETAPES = [
  { va: "devis", mot: "Aujourd'hui" },
  { va: "devis-a", mot: "A, un cadre" },
  { va: "devis-b", mot: "B, une case pleine" },
  { va: "ts-a", mot: "Facture A" },
  { va: "ts-b", mot: "Facture B" },
];

const STYLE = `
.pe-prix { border-bottom: 0 !important; text-align: right; transition: box-shadow 160ms ease, background-color 160ms ease; }
.pe-a { min-height: 44px; width: 8.5rem !important; padding: 0 12px !important; border-radius: 10px;
  background: var(--atlas-card, #faf9f5) !important;
  box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 38%, transparent); }
.pe-b { min-height: 44px; width: 8.5rem !important; padding: 0 14px !important; border-radius: 12px;
  background: var(--atlas-rustTint, #ece9e1) !important; box-shadow: none; }
.pe-a:focus, .pe-b:focus { box-shadow: inset 0 0 0 1.5px var(--atlas-or, #B98B47); }
.pe-prix::placeholder { color: var(--atlas-muted, #8a8578); }
`;

// Le montant suit le prix qu'on tape, comme dans l'appli : sans lui, écrire
// dans la case ne ferait rien à l'écran (`CLAUDE.md` §3 bis, 2 quater).
const SCRIPT_EN_PLUS = `
(() => {
  const euros = (n) => n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "\\u00a0€";
  const nombre = (t) => Number(String(t || "").replace(/\\s/g, "").replace(",", ".")) || 0;
  const cellule = (depuis, libelle, sens) => {
    for (let c = depuis[sens]; c; c = c[sens]) {
      const mot = c.querySelector("span");
      if (mot && mot.textContent.trim().toUpperCase() === libelle) return c;
    }
    return null;
  };
  document.addEventListener("input", (ev) => {
    const champ = ev.target.closest(".pe-prix");
    if (!champ) return;
    const ici = champ.closest("div");
    const montant = cellule(ici, "MONTANT HT", "nextElementSibling");
    const qte = cellule(ici, "QTÉ", "previousElementSibling");
    const q = qte ? nombre(qte.querySelector("input")?.value) || 1 : 1;
    if (montant) montant.lastElementChild.textContent = euros(q * nombre(champ.value));
  });
  // La case se touche pour de vrai : on n'y affiche pas « ouvre … ».
  document.addEventListener("click", (ev) => { if (ev.target.closest("input")) ev.stopPropagation(); }, true);
})();
`;

const retouches = (etat, { style }) => {
  const DITS = {
    devis: "Aujourd'hui : le prix est la case la plus pâle de la ligne.",
    "devis-a": "Un cadre autour de la case du prix. Touchez-la pour écrire.",
    "devis-b": "La case pleine des formulaires de l'appli. Touchez-la pour écrire.",
    "ts-a": "La même case, quand on ajoute des travaux à la facture.",
    "ts-b": "La case pleine, quand on ajoute des travaux à la facture.",
  };
  document.querySelectorAll(".planche-etapes button").forEach((b) => (b.dataset.dit = DITS[b.dataset.va]));
  document.head.insertAdjacentHTML("beforeend", `<style>${style}</style>`);
  for (const [nom, classe] of [["devis-a", "pe-a"], ["devis-b", "pe-b"], ["ts-a", "pe-a"], ["ts-b", "pe-b"]]) {
    const e = etat(nom);
    const cases = e.querySelectorAll('input[aria-label^="Prix unitaire"]');
    if (!cases.length) throw new Error(`Aucune case de prix dans l'état ${nom}.`);
    cases.forEach((c) => c.classList.add("pe-prix", classe));
  }
  document.querySelectorAll("[data-planche] link").forEach((l) => l.remove());
};

const taille = await composer({
  css: readFileSync(`${DOSSIER}/css.txt`, "utf8"),
  etats,
  etapes: ETAPES,
  titre: "La case du prix",
  surtitre: "Devis et facture",
  retouches,
  donnees: { style: STYLE },
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie: SORTIE,
});
console.log(`${SORTIE} : ${taille} octets`);
