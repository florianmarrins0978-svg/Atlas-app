// Compose la planche « Chantier fini » (`appli/soignee/chantier-fini.html`)
// sur les VRAIS écrans figés par `figer.mts`.
//
// Sa demande du 30 décembre 2026 : *« Fait moi une planche avec le bouton
// chantier fini »*. Seul s'ajoute le changement (`CLAUDE.md` §3 bis) :
//   1. avec sa 2 (codée le 28 décembre, sur `main` le 29), le troisième jour
//      d'un chantier de quatre, fini plus tôt, sa facture ouverte pour
//      l'acompte : rien ne le dit fini ;
//   2. le bouton, à deux places : sur sa facture, sous la date des travaux ;
//      ou sur sa feuille au planning. Les écrans qui suivent le geste sont les
//      vrais, figés dans l'état où le bouton les laisserait (`figer.mts`,
//      `commeApresLeBouton`) ; seuls l'interrupteur et le mot de la porte de
//      sa facture, « La facture », sont posés à la main.
// Usage :
//   node appli/scripts/chantier-fini/composer.mjs <figé (figer.mts)> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { aides } from "./aides.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (nom) => JSON.parse(readFileSync(`${S}/${nom}.json`, "utf8"));
const donnees = lire("donnees");
// Les mots des jours viennent de `src/lib`, écrits par `figer.mts`.
const { premier, aujourdhui, dernier } = donnees.mots;

const SUJETS = [
  {
    cle: "aujourdhui",
    mot: aujourdhui.capitale,
    variantes: [
      {
        va: "aujourdhui",
        mot: "Avec votre 2",
        dit: `Votre 2, codée le 28 décembre. ${donnees.chantier}, prévu du ${premier.jour} au ${dernier.jour}, est fini ce ${aujourdhui.jour}. Sa facture est ouverte, l’acompte de 700 € dessus. Rien ne le dit fini : ${dernier.jour} reste pris, Terminés est vide, sa facture dit ${dernier.court}.`,
        sous: ["aujourdhui-portes", "aujourdhui-termines", "aujourdhui-facture"],
      },
    ],
  },
  {
    cle: "bouton",
    mot: "Le bouton",
    variantes: [
      {
        va: "a",
        mot: "Sur sa facture",
        dit: `Sous la date des travaux, « Chantier fini ». Touché : ${dernier.jour} se libère au planning, le chantier passe dans Terminés, sa facture dit ${aujourdhui.court}. Touché encore, tout revient.`,
        sous: ["a-fait", "a-planning", "a-portes", "a-termines"],
      },
      {
        va: "b",
        mot: "Au planning",
        dit: `Sur sa feuille au planning, « Chantier fini ». Touché : la feuille se ferme, ${dernier.jour} se libère, le chantier passe dans Terminés. Touché encore, tout revient.`,
        sous: ["b-avant", "b-fait", "b-portes", "b-termines", "b-facture"],
      },
    ],
  },
];

const etats = [
  { nom: "aujourdhui", etape: "aujourdhui", corps: lire("planning-avant") },
  { nom: "aujourdhui-portes", etape: "aujourdhui", corps: lire("portes-avant") },
  { nom: "aujourdhui-termines", etape: "aujourdhui", corps: lire("termines-avant") },
  { nom: "aujourdhui-facture", etape: "aujourdhui", corps: lire("facture-avant") },
  { nom: "a", etape: "a", corps: lire("facture-avant") },
  { nom: "a-fait", etape: "a", corps: lire("facture-apres") },
  { nom: "a-planning", etape: "a", corps: lire("planning-apres") },
  { nom: "a-portes", etape: "a", corps: lire("portes-apres") },
  { nom: "a-termines", etape: "a", corps: lire("termines-apres") },
  { nom: "b", etape: "a", corps: lire("portes-avant") },
  { nom: "b-avant", etape: "a", corps: lire("planning-avant") },
  { nom: "b-fait", etape: "a", corps: lire("planning-apres") },
  { nom: "b-portes", etape: "a", corps: lire("portes-apres") },
  { nom: "b-termines", etape: "a", corps: lire("termines-apres") },
  { nom: "b-facture", etape: "a", corps: lire("facture-apres") },
];

await composer({
  sortie: SORTIE,
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Chantier fini",
  surtitre: "Le bouton",
  sujets: SUJETS,
  etats,
  donnees: { libere: `${dernier.courtCapitale} se libère au planning`, jour: dernier.capitale, aides: aides.toString() },
  retouches: (etat, d, page) => {
    const { un, va, dit, onglet } = page;
    const { leFini, lignesDe, finiSurLaFacture, finiSurLaFeuille, laFactureSurLaFeuille } = (0, eval)(`(${d.aides})`)(page, d);
    const onglets = (nom, planning, termines) => {
      if (planning) va(onglet(etat(nom), "/planning"), planning);
      if (termines) va(onglet(etat(nom), "/termines"), termines);
    };
    const feuille = (nom, retour) => {
      un(etat(nom), ".fixed.inset-0.z-40").dataset.plancheRetour = retour;
      va(un(etat(nom), 'button[aria-label="Refermer"]'), retour);
    };
    const lignesDuChantier = (nom, cible) => lignesDe(etat(nom)).forEach((b) => va(b, cible));

    for (const [nom, allume] of [["a", false], ["a-fait", true]]) finiSurLaFacture(nom, allume);
    for (const nom of ["a-portes", "b-portes"]) laFactureSurLaFeuille(nom);
    for (const [nom, allume] of [["b", false], ["b-portes", true]]) finiSurLaFeuille(nom, allume);

    // ── Aujourd'hui : rien ne le dit fini. ───────────────────────────────
    lignesDuChantier("aujourdhui", "aujourdhui-portes");
    onglets("aujourdhui", null, "aujourdhui-termines");
    feuille("aujourdhui-portes", "aujourdhui");
    onglets("aujourdhui-portes", null, "aujourdhui-termines");
    va(un(etat("aujourdhui-termines"), '[data-atlas="creer-une-facture"]'), "aujourdhui-facture", "Son nom vous ramène sur sa facture.");
    onglets("aujourdhui-termines", "aujourdhui", null);
    va(un(etat("aujourdhui-facture"), 'a[aria-label="Retour"]'), "aujourdhui-termines");
    onglets("aujourdhui-facture", "aujourdhui", "aujourdhui-termines");

    // ── A : sur sa facture. ─────────────────────────────────────────────
    va(leFini(etat("a")), "a-fait", `${d.jour} se libère, le chantier passe dans Terminés.`);
    va(un(etat("a"), 'a[aria-label="Retour"]'), "aujourdhui-termines");
    onglets("a", "aujourdhui", "aujourdhui-termines");
    va(leFini(etat("a-fait")), "a", `${d.jour} revient au planning, le chantier aussi.`);
    va(un(etat("a-fait"), 'a[aria-label="Retour"]'), "a-termines");
    onglets("a-fait", "a-planning", "a-termines");
    lignesDuChantier("a-planning", "a-portes");
    onglets("a-planning", null, "a-termines");
    feuille("a-portes", "a-planning");
    va(un(etat("a-portes"), '[data-atlas="porte-facture"]'), "a-fait");
    onglets("a-portes", null, "a-termines");
    va(un(etat("a-termines"), '[data-atlas="ligne-terminee"]'), "a-fait");
    va(un(etat("a-termines"), '[data-atlas="creer-une-facture"]'), "a-fait", "Son nom vous ramène sur sa facture.");
    onglets("a-termines", "a-planning", null);

    // ── B : sur sa feuille au planning. ──────────────────────────────────
    feuille("b", "b-avant");
    va(leFini(etat("b")), "b-fait", `La feuille se ferme : ${d.jour.toLowerCase()} se libère, le chantier passe dans Terminés.`);
    onglets("b", null, "aujourdhui-termines");
    lignesDuChantier("b-avant", "b");
    onglets("b-avant", null, "aujourdhui-termines");
    lignesDuChantier("b-fait", "b-portes");
    onglets("b-fait", null, "b-termines");
    feuille("b-portes", "b-fait");
    va(leFini(etat("b-portes")), "b-avant", `${d.jour} revient au planning, le chantier aussi.`);
    va(un(etat("b-portes"), '[data-atlas="porte-facture"]'), "b-facture");
    onglets("b-portes", null, "b-termines");
    va(un(etat("b-termines"), '[data-atlas="ligne-terminee"]'), "b-facture");
    va(un(etat("b-termines"), '[data-atlas="creer-une-facture"]'), "b-facture", "Son nom vous ramène sur sa facture.");
    onglets("b-termines", "b-fait", null);
    va(un(etat("b-facture"), 'a[aria-label="Retour"]'), "b-termines");
    onglets("b-facture", "b-fait", "b-termines");

    // ── Sa facture, partout où elle se montre. ───────────────────────────
    for (const nom of ["aujourdhui-facture", "a", "a-fait", "b-facture"]) {
      dit(un(etat(nom), '[data-atlas="faire-une-facture-d-acompte"]'), "Dans l’appli : un deuxième acompte, sa feuille, sa facture d’acompte.");
      un(etat(nom), '[data-atlas="facture-d-acompte-du-reglement"]').dataset.dit = "Dans l’appli : sa facture d’acompte, d’où elle s’envoie.";
    }
    for (const nom of ["a-termines", "b-termines"]) un(etat(nom), '[data-atlas="ligne-terminee"]').dataset.defiler = "";
  },
});
console.log(`Composé : ${SORTIE}`);
