// Compose la planche « La 2 : la facture ouverte avant le dernier jour »
// (`appli/soignee/facture-avant-le-dernier-jour.html`) sur les VRAIS écrans
// figés par `figer.mts`.
//
// Sa réponse du 28 décembre 2026 aux trois options de la question : *« Fait une
// planche pour le 2 mais je pense que c la bonne idée »*. Seul s'ajoute le
// changement (`CLAUDE.md` §3 bis) :
//   1. lundi, jour 1 d'un chantier de quatre jours ;
//   2. son geste, tel qu'il est codé : « Créer une facture », son nom, sa
//      facture, « Facture d'acompte », 700, Virement ;
//   3. en revenant : aujourd'hui, le chantier quitte le planning et attend dans
//      Terminés ; la 2, il reste au planning jusqu'à son dernier jour, et sa
//      facture propose ce dernier jour comme date des travaux (la seule
//      retouche, sur le texte de la vraie page) ;
//   4. le lendemain de son dernier jour, avec la 2 : Terminés, à facturer.
// Usage :
//   node appli/scripts/facture-avant-le-dernier-jour/composer.mjs <figé (figer.mts)> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (nom) => JSON.parse(readFileSync(`${S}/${nom}.json`, "utf8"));
const donnees = lire("donnees");
const jourLisible = (j) =>
  new Date(`${j}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const premier = jourLisible(donnees.jours[0]);
const dernier = jourLisible(donnees.jours[3]);
const lendemain = (() => {
  const d = new Date(`${donnees.jours[3]}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toLocaleDateString("fr-FR", { weekday: "long", timeZone: "UTC" });
})();
const capitale = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const jourSeul = (j) => jourLisible(j).split(" ")[0];

const SUJETS = [
  {
    cle: "lundi",
    mot: capitale(jourSeul(donnees.jours[0])),
    variantes: [
      {
        va: "lundi",
        mot: "Jour 1",
        dit: `${donnees.chantier} : quatre jours, du ${jourSeul(donnees.jours[0])} au ${jourSeul(donnees.jours[3])}. Ce matin, Mme Garnier vous verse 700 € et veut sa facture d’acompte.`,
        sous: ["lundi-portes"],
      },
    ],
  },
  {
    cle: "geste",
    mot: "Sa facture d’acompte",
    variantes: [
      {
        va: "geste",
        mot: "Votre geste",
        dit: "Terminés, « Créer une facture », son nom : sa facture, née du devis. Puis « Facture d’acompte », 700, Virement.",
        sous: ["geste-creer", "geste-facture", "geste-feuille", "geste-faite"],
      },
    ],
  },
  {
    cle: "ensuite",
    mot: "Ensuite",
    variantes: [
      {
        va: "auj",
        mot: "Aujourd’hui",
        dit: "Sa facture ouverte a terminé le chantier : ses quatre jours quittent le planning dès ce matin, il attend dans Terminés.",
        sous: ["auj-termines", "auj-facture"],
      },
      {
        va: "deux",
        mot: "La 2",
        dit: `Le chantier reste au planning jusqu’à ${jourSeul(donnees.jours[3])}, Terminés ne le montre pas encore. Sa facture propose le ${dernier} comme date des travaux.`,
        sous: ["deux-portes", "deux-termines", "deux-facture"],
      },
    ],
  },
  {
    cle: "apres",
    mot: capitale(lendemain),
    variantes: [
      {
        va: "apres",
        mot: "La 2",
        dit: `Le lendemain de son dernier jour, il passe dans Terminés, à facturer : sa facture l’attend, l’acompte déduit. L’envoyer plus tôt le termine aussi.`,
        sous: ["apres-facture"],
      },
    ],
  },
];

const etats = [
  { nom: "lundi", etape: "lundi", corps: lire("planning-avant") },
  { nom: "lundi-portes", etape: "lundi", corps: lire("portes-avant") },
  { nom: "geste", etape: "geste", corps: lire("termines-avant") },
  { nom: "geste-creer", etape: "geste", corps: lire("creer") },
  { nom: "geste-facture", etape: "geste", corps: lire("facture") },
  { nom: "geste-feuille", etape: "geste", corps: lire("feuille") },
  { nom: "geste-faite", etape: "geste", corps: lire("facture-faite") },
  { nom: "auj", etape: "auj", corps: lire("planning-auj") },
  { nom: "auj-termines", etape: "auj", corps: lire("termines-auj") },
  { nom: "auj-facture", etape: "auj", corps: lire("facture-faite") },
  { nom: "deux", etape: "auj", corps: lire("planning-deux") },
  { nom: "deux-portes", etape: "auj", corps: lire("portes-deux") },
  { nom: "deux-termines", etape: "auj", corps: lire("termines-deux") },
  { nom: "deux-facture", etape: "auj", corps: lire("facture-faite") },
  // Le serveur ne se règle pas sur un autre jour : la ligne de Terminés est
  // celle d'aujourd'hui, la même rangée tirée des mêmes données (sa date de
  // pose, son montant prévu, sa facture à faire).
  { nom: "apres", etape: "apres", corps: lire("termines-auj") },
  { nom: "apres-facture", etape: "apres", corps: lire("facture-faite") },
];

// Le script commun remonte en haut à chaque état ; celui-ci descend ensuite
// jusqu'à ce que l'état montre de neuf (`data-defiler`).
const DEFILER = `
(() => {
  new MutationObserver(() => {
    const vu = document.querySelector("[data-planche]:not([hidden])");
    const cible = vu && vu.querySelector("[data-defiler]");
    if (cible) setTimeout(() => cible.scrollIntoView({ block: "center" }), 60);
  }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ["hidden"] });
})();
`;

await composer({
  sortie: SORTIE,
  scriptEnPlus: DEFILER,
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "La facture ouverte avant le dernier jour",
  surtitre: "La 2",
  sujets: SUJETS,
  etats,
  donnees: { premier, dernier },
  retouches: (etat, d) => {
    const un = (racine, sel) => {
      const e = racine.querySelector(sel);
      if (!e) throw new Error(`${sel} absent de ${racine.dataset.planche}`);
      return e;
    };
    const tous = (racine, sel) => {
      const l = [...racine.querySelectorAll(sel)];
      if (l.length === 0) throw new Error(`${sel} absent de ${racine.dataset.planche}`);
      return l;
    };
    const va = (el, cible, phrase) => {
      el.dataset.va = cible;
      if (phrase) el.dataset.dit = phrase;
      else delete el.dataset.dit;
    };
    const dit = (el, phrase) => {
      delete el.dataset.va;
      el.dataset.dit = phrase;
    };
    const onglet = (racine, href) => un(racine, `nav[aria-label="Navigation principale"] a[href="${href}"]`);
    const onglets = (nom, planning, termines) => {
      if (planning) va(onglet(etat(nom), "/planning"), planning);
      if (termines) va(onglet(etat(nom), "/termines"), termines);
    };

    // ── Lundi : le chantier, ses portes. ─────────────────────────────────
    for (const [nom, portes] of [["lundi", "lundi-portes"], ["deux", "deux-portes"]]) {
      tous(etat(nom), 'button[aria-label^="Ouvrir le chantier"]').forEach((b) => va(b, portes));
      un(etat(portes), ".fixed.inset-0.z-40").dataset.plancheRetour = nom;
      va(un(etat(portes), 'button[aria-label="Refermer"]'), nom);
    }
    onglets("lundi", null, "geste");
    onglets("lundi-portes", null, "geste");

    // ── Son geste : Terminés, « Créer une facture », son nom, sa facture. ──
    va(un(etat("geste"), '[data-atlas="creer-une-facture"]'), "geste-creer");
    onglets("geste", "lundi", null);
    va(un(etat("geste-creer"), 'a[aria-label="Retour aux chantiers terminés"]'), "geste");
    va(un(etat("geste-creer"), '[data-atlas="action-facture-directe"]'), "geste-facture");
    onglets("geste-creer", "lundi", "geste");
    va(un(etat("geste-facture"), 'a[aria-label="Retour"]'), "geste-creer");
    va(un(etat("geste-facture"), '[data-atlas="faire-une-facture-d-acompte"]'), "geste-feuille");
    un(etat("geste-facture"), '[data-atlas="faire-une-facture-d-acompte"]').dataset.defiler = "";
    onglets("geste-facture", "lundi", "geste");
    const feuille = etat("geste-feuille");
    tous(feuille, '[data-atlas="tuile-moyen"]').forEach((t) => va(t, "geste-faite", "L’acompte est noté, et sa facture d’acompte faite."));
    const annuler = [...feuille.querySelectorAll('[data-atlas="feuille-du-moyen"] button')].find((b) => b.textContent.trim() === "Annuler");
    if (!annuler) throw new Error("« Annuler » absent de la feuille");
    va(annuler, "geste-facture");
    va(un(feuille, 'button[aria-label="Refermer"]'), "geste-facture");
    un(feuille, ".fixed.inset-0.z-40").dataset.plancheRetour = "geste-facture";
    va(un(etat("geste-faite"), 'a[aria-label="Retour"]'), "geste-creer");
    onglets("geste-faite", "auj", "auj-termines");

    // ── Ensuite, aujourd'hui puis la 2 ; le lendemain du dernier jour. ─────
    onglets("auj", null, "auj-termines");
    onglets("auj-termines", "auj", null);
    va(un(etat("auj-termines"), '[data-atlas="ligne-terminee"]'), "auj-facture");
    onglets("deux", null, "deux-termines");
    onglets("deux-portes", null, "deux-termines");
    onglets("deux-termines", "deux", null);
    va(un(etat("deux-termines"), '[data-atlas="creer-une-facture"]'), "deux-facture", "Son nom vous ramène sur sa facture, comme lundi.");
    va(un(etat("apres"), '[data-atlas="ligne-terminee"]'), "apres-facture");
    dit(onglet(etat("apres"), "/planning"), "Dans l’appli : le planning garde ses quatre jours, passés.");
    for (const [facture, termines, planning] of [
      ["auj-facture", "auj-termines", "auj"],
      ["deux-facture", "deux-termines", "deux"],
      ["apres-facture", "apres", null],
    ]) {
      va(un(etat(facture), 'a[aria-label="Retour"]'), termines);
      onglets(facture, planning, termines);
      if (!planning) dit(onglet(etat(facture), "/planning"), "Dans l’appli : le planning garde ses quatre jours, passés.");
    }
    for (const nom of ["geste-faite", "auj-facture", "deux-facture", "apres-facture"]) {
      dit(un(etat(nom), '[data-atlas="faire-une-facture-d-acompte"]'), "Dans l’appli : un deuxième acompte, sa feuille, sa facture d’acompte.");
      un(etat(nom), '[data-atlas="facture-d-acompte-du-reglement"]').dataset.dit = "Dans l’appli : sa facture d’acompte, d’où elle s’envoie.";
    }
    un(etat("geste-faite"), '[data-atlas="reglement-recu"]').dataset.defiler = "";
    for (const nom of ["auj-termines", "apres"]) un(etat(nom), '[data-atlas="ligne-terminee"]').dataset.defiler = "";

    // ── La 2 : sa facture propose le dernier jour comme date des travaux. ──
    for (const nom of ["deux-facture", "apres-facture"]) {
      const lignes = [...etat(nom).querySelectorAll("*")].filter(
        (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.includes(`Travaux réalisés le ${d.premier}`))
      );
      if (lignes.length === 0) throw new Error(`« Travaux réalisés le ${d.premier} » absent de ${nom}`);
      for (const l of lignes)
        for (const n of l.childNodes)
          if (n.nodeType === 3) n.textContent = n.textContent.replace(`Travaux réalisés le ${d.premier}`, `Travaux réalisés le ${d.dernier}`);
    }
  },
});
console.log(`Composé : ${SORTIE}`);
