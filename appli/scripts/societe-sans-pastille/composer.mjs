// Compose la planche `appli/soignee/societe-sans-pastille.html` : sa réponse du
// 27 décembre 2026, « 3 ok », à la question de la case SIRET d'une société
// nommée sans pastille. Le nom la dit entreprise (`categorieDuClient`) : ses
// pièces portent son SIRET, et sa facture le demandera au 1er septembre 2027
// (`siretDuClientManque`). Mais sa fiche, sans pastille, n'a pas de case SIRET
// (`casesDuClient`). Sur le vrai écran « Ses coordonnées » figé par
// `figer.mjs`, deux façons de l'ouvrir.
// Usage : node appli/scripts/societe-sans-pastille/composer.mjs <dossier>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
const D = process.argv[2];
if (!D) throw new Error("Usage : node composer.mjs <dossier>");
const f = JSON.parse(readFileSync(`${D}/figes.json`, "utf8"));

// Chaque état est un vrai écran figé ; seul « b » reçoit les cases d'une
// entreprise sans pastille allumée.
const etats = [
  { nom: "auj", corps: f.sans },
  { nom: "auj-ent", etape: "auj", corps: f.entreprise },
  { nom: "auj-mr", etape: "auj", corps: f.mr },
  { nom: "a", etape: "auj", corps: f.entreprise },
  { nom: "a-sans", etape: "auj", corps: f.sans },
  { nom: "a-mr", etape: "auj", corps: f.mr },
  { nom: "b", etape: "auj", corps: f.sans },
  { nom: "b-ent", etape: "auj", corps: f.entreprise },
  { nom: "b-mr", etape: "auj", corps: f.mr },
];

const sujets = [
  {
    cle: "siret",
    mot: "Société sans pastille",
    variantes: [
      {
        va: "auj",
        mot: "Aujourd'hui",
        dit: "Sans pastille, pas de case SIRET. Au 1er septembre 2027, sa facture le demandera : il faudra toucher « Entreprise ».",
        sous: ["auj-ent", "auj-mr"],
      },
      {
        va: "a",
        mot: "A",
        dit: "Le nom dit une société : « Entreprise » s'allume d'office, ses cases s'ouvrent. Touchez « Mr » si c'est une personne.",
        sous: ["a-sans", "a-mr"],
      },
      {
        va: "b",
        mot: "B",
        dit: "Aucune pastille allumée, mais le nom dit une société : ses cases s'ouvrent quand même. Touchez « Mr » pour les cacher.",
        sous: ["b-ent", "b-mr"],
      },
    ],
  },
];

// Où mène chaque pastille touchée, état par état : le geste de l'écran, une
// pastille allumée s'éteint quand on la touche à nouveau.
const VERS = {
  auj: { entreprise: "auj-ent", mr: "auj-mr" },
  "auj-ent": { entreprise: "auj", mr: "auj-mr" },
  "auj-mr": { entreprise: "auj-ent", mr: "auj" },
  a: { entreprise: "a-sans", mr: "a-mr" },
  "a-sans": { entreprise: "a", mr: "a-mr" },
  "a-mr": { entreprise: "a", mr: "a-sans" },
  b: { entreprise: "b-ent", mr: "b-mr" },
  "b-ent": { entreprise: "b", mr: "b-mr" },
  "b-mr": { entreprise: "b-ent", mr: "b" },
};

function retouches(etat, donnees) {
  for (const [nom, vers] of Object.entries(donnees.vers)) {
    const s = etat(nom);
    for (const [cle, va] of Object.entries(vers)) s.querySelector(`[data-atlas="civilite-${cle}"]`).dataset.va = va;
    for (const cle of ["mme", "public"]) {
      const p = s.querySelector(`[data-atlas="civilite-${cle}"]`);
      p.dataset.dit = `Dans l'appli : « ${p.textContent.trim()} » s'allume.`;
    }
    s.querySelector('[data-atlas="enregistrer-coordonnees"]').dataset.dit = "Dans l'appli : la fiche s'enregistre.";
    s.querySelector('[data-atlas="case-arrosage"]').dataset.dit = "Dans l'appli : la case se coche.";
    const etranger = s.querySelector('[data-atlas="case-etranger"]');
    if (etranger) etranger.dataset.dit = "Dans l'appli : cochée, la case SIRET part.";
  }

  // B : les cases de l'écran « Entreprise » (les numéros, puis « À
  // l'étranger »), posées à leur place sous le nom, sans pastille allumée.
  const modele = etat("a");
  const numeros = modele.querySelector('[data-atlas="siret-client"]').closest(".min-w-0").parentElement.parentElement;
  const caseEtranger = modele.querySelector('[data-atlas="case-etranger"]').parentElement;
  const b = etat("b");
  const formulaire = b.querySelector("form");
  const email = [...formulaire.children].find((c) => c.querySelector('input[type="email"]'));
  formulaire.insertBefore(numeros.cloneNode(true), email);
  formulaire.insertBefore(caseEtranger.cloneNode(true), email);
}

const taille = await composer({
  css: f.css,
  etats,
  sujets,
  titre: "La case SIRET d'une société sans pastille",
  surtitre: "La fiche du client",
  retouches,
  donnees: { vers: VERS },
  sortie: new URL("../../soignee/societe-sans-pastille.html", import.meta.url).pathname,
});
console.log("octets", taille);
