// Compose la planche `appli/soignee/societe-sans-pastille.html` : sa réponse du
// 27 décembre 2026, « 3 ok », à la question de la case SIRET d'une société
// nommée sans pastille. Le nom la dit entreprise (`categorieDuClient`) : ses
// pièces portent son SIRET, et sa facture le demandera au 1er septembre 2027
// (`siretDuClientManque`). Mais sa fiche, sans pastille, n'a pas de case SIRET
// (`casesDuClient`). Le même cul-de-sac vaut pour une collectivité nommée sans
// pastille (trouvaille 2 de la quatrième revue) : le Collège Jules Verne est un
// client public par son nom, et sa fiche ne montre ni SIRET ni code service.
// Sur le vrai écran « Ses coordonnées » figé par `figer.mjs`, deux façons de
// les ouvrir, les mêmes pour l'un et l'autre.
// Usage : node appli/scripts/societe-sans-pastille/composer.mjs <dossier>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
const D = process.argv[2];
if (!D) throw new Error("Usage : node composer.mjs <dossier>");
const f = JSON.parse(readFileSync(`${D}/figes.json`, "utf8"));

// Chaque état est un vrai écran figé ; seuls « b » et « c-b » reçoivent les
// cases de leur pastille, ouvertes sans elle.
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
  { nom: "c-auj", corps: f.collegeSans },
  { nom: "c-auj-pub", etape: "c-auj", corps: f.collegePublic },
  { nom: "c-auj-mr", etape: "c-auj", corps: f.collegeMr },
  { nom: "c-a", etape: "c-auj", corps: f.collegePublic },
  { nom: "c-a-sans", etape: "c-auj", corps: f.collegeSans },
  { nom: "c-a-mr", etape: "c-auj", corps: f.collegeMr },
  { nom: "c-b", etape: "c-auj", corps: f.collegeSans },
  { nom: "c-b-pub", etape: "c-auj", corps: f.collegePublic },
  { nom: "c-b-mr", etape: "c-auj", corps: f.collegeMr },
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
  {
    cle: "public",
    mot: "Collectivité sans pastille",
    variantes: [
      {
        va: "c-auj",
        mot: "Aujourd'hui",
        dit: "Sans pastille, ni SIRET ni code service. Au 1er septembre 2027, sa facture demandera le SIRET : il faudra toucher « Public ».",
        sous: ["c-auj-pub", "c-auj-mr"],
      },
      {
        va: "c-a",
        mot: "A",
        dit: "Le nom dit un collège : « Public » s'allume d'office, ses cases s'ouvrent. Touchez « Mr » si c'est une personne.",
        sous: ["c-a-sans", "c-a-mr"],
      },
      {
        va: "c-b",
        mot: "B",
        dit: "Aucune pastille allumée, mais le nom dit un collège : ses cases s'ouvrent quand même. Touchez « Mr » pour les cacher.",
        sous: ["c-b-pub", "c-b-mr"],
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
  "c-auj": { public: "c-auj-pub", mr: "c-auj-mr" },
  "c-auj-pub": { public: "c-auj", mr: "c-auj-mr" },
  "c-auj-mr": { public: "c-auj-pub", mr: "c-auj" },
  "c-a": { public: "c-a-sans", mr: "c-a-mr" },
  "c-a-sans": { public: "c-a", mr: "c-a-mr" },
  "c-a-mr": { public: "c-a", mr: "c-a-sans" },
  "c-b": { public: "c-b-pub", mr: "c-b-mr" },
  "c-b-pub": { public: "c-b", mr: "c-b-mr" },
  "c-b-mr": { public: "c-b-pub", mr: "c-b" },
};

function retouches(etat, donnees) {
  for (const [nom, vers] of Object.entries(donnees.vers)) {
    const s = etat(nom);
    for (const [cle, va] of Object.entries(vers)) s.querySelector(`[data-atlas="civilite-${cle}"]`).dataset.va = va;
    for (const cle of ["mr", "mme", "entreprise", "public"]) {
      const p = s.querySelector(`[data-atlas="civilite-${cle}"]`);
      if (!p.dataset.va) p.dataset.dit = `Dans l'appli : « ${p.textContent.trim()} » s'allume.`;
    }
    s.querySelector('[data-atlas="enregistrer-coordonnees"]').dataset.dit = "Dans l'appli : la fiche s'enregistre.";
    s.querySelector('[data-atlas="case-arrosage"]').dataset.dit = "Dans l'appli : la case se coche.";
    const etranger = s.querySelector('[data-atlas="case-etranger"]');
    if (etranger) etranger.dataset.dit = "Dans l'appli : cochée, la case SIRET part.";
  }

  // B : les cases de l'écran de sa pastille, posées à leur place sous le nom,
  // sans pastille allumée. Pour la société, les numéros puis « À l'étranger » ;
  // pour le collège, le SIRET et le code service.
  function ouvrirSansPastille(depuis, vers, avecEtranger) {
    const modele = etat(depuis);
    const numeros = modele.querySelector('[data-atlas="siret-client"]').closest(".min-w-0").parentElement.parentElement;
    const formulaire = etat(vers).querySelector("form");
    const email = [...formulaire.children].find((c) => c.querySelector('input[type="email"]'));
    formulaire.insertBefore(numeros.cloneNode(true), email);
    if (avecEtranger) formulaire.insertBefore(modele.querySelector('[data-atlas="case-etranger"]').parentElement.cloneNode(true), email);
  }
  ouvrirSansPastille("a", "b", true);
  ouvrirSansPastille("c-a", "c-b", false);
}

const taille = await composer({
  css: f.css,
  etats,
  sujets,
  titre: "La case SIRET d'une société ou d'une collectivité sans pastille",
  surtitre: "La fiche du client",
  retouches,
  donnees: { vers: VERS },
  sortie: new URL("../../soignee/societe-sans-pastille.html", import.meta.url).pathname,
});
console.log("octets", taille);
