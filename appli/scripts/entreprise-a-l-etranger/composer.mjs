// Compose la planche `appli/soignee/entreprise-a-l-etranger.html` : sa réponse
// du 27 décembre 2026, « Je peux avoir des clients d'entreprise à l'étranger,
// oui. C'est hyper rare, mais ça peut arriver ». Une entreprise établie hors de
// France n'a pas de SIRET, et sa facture ne passe pas par la facture
// électronique : elle relève de l'e-reporting (BOI-TVA-DECLA-20-30-50-10, § 50 ;
// art. 290, I-1°-d du CGI). La fiche doit donc pouvoir le dire. Sur le vrai
// écran « Ses coordonnées » figé par `figer.mjs`, deux places pour le dire.
// Usage : node appli/scripts/entreprise-a-l-etranger/composer.mjs <dossier>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
const D = process.argv[2];
if (!D) throw new Error("Usage : node composer.mjs <dossier>");
const f = JSON.parse(readFileSync(`${D}/figes.json`, "utf8"));

const etats = [
  { nom: "auj", corps: f.fiche },
  { nom: "a", etape: "auj", corps: f.fiche },
  { nom: "a-cochee", etape: "auj", corps: f.fiche },
  { nom: "b", etape: "auj", corps: f.fiche },
  { nom: "b-etranger", etape: "auj", corps: f.fiche },
];

const EFFET = "Plus de case SIRET. Sa facture part en PDF : ni SIRET demandé, ni plateforme.";
const sujets = [
  {
    cle: "etranger",
    mot: "Entreprise à l'étranger",
    variantes: [
      { va: "auj", mot: "Aujourd'hui", dit: "Une entreprise belge : la case SIRET reste là, vide." },
      { va: "a", mot: "A", dit: "Une case sous les numéros, pour une entreprise seulement. Touchez-la.", sous: ["a-cochee"] },
      { va: "b", mot: "B", dit: "Deux pastilles sous « Entreprise », « En France » d'office. Touchez « À l'étranger ».", sous: ["b-etranger"] },
    ],
  },
];

function retouches(etat, donnees) {
  const colonneSiret = (s) => s.querySelector('[data-atlas="siret-client"]').closest(".min-w-0");
  const blocNumeros = (s) => colonneSiret(s).parentElement.parentElement;
  const sansSiret = (s) => colonneSiret(s).remove();

  // A : la case ronde de l'écran (celle de l'arrosage), sous les numéros.
  const coche = (nom, prise, va) => {
    const s = etat(nom);
    const b = s.querySelector('[data-atlas="case-arrosage"]').cloneNode(true);
    b.dataset.atlas = "case-etranger";
    b.setAttribute("aria-checked", String(prise));
    b.lastChild.textContent = "À l'étranger";
    b.querySelector("span").style.boxShadow = prise ? "inset 0 0 0 7px var(--atlas-or, #B98B47)" : "inset 0 0 0 1.5px var(--atlas-chevron, #b8b5ac)";
    b.dataset.va = va;
    if (!prise) b.dataset.dit = donnees.effet;
    const enveloppe = document.createElement("div");
    enveloppe.className = "-mt-1 flex flex-col";
    enveloppe.append(b);
    blocNumeros(s).after(enveloppe);
    if (prise) sansSiret(s);
  };
  coche("a", false, "a-cochee");
  coche("a-cochee", true, "a");

  // B : deux pastilles du même dessin que la civilité, sous elle.
  const pastilles = (nom, etranger, va) => {
    const s = etat(nom);
    const modele = s.querySelector('[data-atlas="civilite-entreprise"]');
    const vide = s.querySelector('[data-atlas="civilite-mr"]');
    const rangee = modele.parentElement.cloneNode(false);
    [["En France", !etranger], ["À l'étranger", etranger]].forEach(([mot, pris], i) => {
      const p = (pris ? modele : vide).cloneNode(true);
      p.textContent = mot;
      p.dataset.atlas = i === 0 ? "pays-france" : "pays-etranger";
      p.setAttribute("aria-pressed", String(pris));
      if (!pris) {
        p.dataset.va = va;
        if (i === 1) p.dataset.dit = donnees.effet;
      }
      rangee.append(p);
    });
    // Deux pastilles sur toute la largeur : la grille de la civilité en compte quatre.
    rangee.style.gridTemplateColumns = "repeat(2, minmax(max-content, 1fr))";
    rangee.classList.add("-mt-1");
    modele.parentElement.after(rangee);
    if (etranger) sansSiret(s);
  };
  pastilles("b", false, "b-etranger");
  pastilles("b-etranger", true, "b");
}

const taille = await composer({
  css: f.css,
  etats,
  sujets,
  titre: "Une entreprise à l'étranger",
  surtitre: "La fiche du client",
  retouches,
  donnees: { effet: EFFET },
  sortie: new URL("../../soignee/entreprise-a-l-etranger.html", import.meta.url).pathname,
});
console.log("octets", taille);
