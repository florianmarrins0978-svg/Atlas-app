// Compose la planche « Chantier fini » (`appli/soignee/chantier-fini.html`)
// sur les VRAIS écrans figés par `figer.mts`.
//
// Sa demande du 30 décembre 2026 : *« Fait moi une planche avec le bouton
// chantier fini »*. Seul s'ajoute le changement (`CLAUDE.md` §3 bis) :
//   1. avec sa 2 (codée le 28 décembre sur sa branche), le troisième jour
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
  donnees: { libere: `${dernier.courtCapitale} se libère au planning`, jour: dernier.capitale },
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
    const feuille = (nom, retour) => {
      un(etat(nom), ".fixed.inset-0.z-40").dataset.plancheRetour = retour;
      va(un(etat(nom), 'button[aria-label="Refermer"]'), retour);
    };
    const lignesDuChantier = (nom, cible) => tous(etat(nom), 'button[aria-label^="Ouvrir le chantier"]').forEach((b) => va(b, cible));

    // ── L'interrupteur : celui de « Facture acquittée », le même dessin. ──
    const interrupteur = (allume) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "switch");
      b.setAttribute("aria-checked", String(allume));
      b.setAttribute("aria-label", "Chantier fini");
      b.dataset.atlas = "chantier-fini";
      b.className = "relative h-7 w-[46px] flex-none rounded-full";
      b.style.backgroundColor = allume ? "var(--atlas-rust, #2f3b2f)" : "var(--atlas-line, rgba(28,28,26,0.12))";
      const bouton = document.createElement("span");
      bouton.className = "absolute top-[3px] h-[22px] w-[22px] rounded-full";
      bouton.style.left = allume ? "21px" : "3px";
      bouton.style.backgroundColor = "var(--atlas-card, #faf9f5)";
      b.append(bouton);
      return b;
    };
    const ligneFini = (allume, style) => {
      const l = document.createElement("div");
      l.className = "flex items-center justify-between gap-3 text-[15px]";
      l.style.cssText = `${style};border-top:1px solid var(--atlas-lineSoft, rgba(28,28,26,0.07));color:var(--atlas-ink, #1c1c1a)`;
      const mot = document.createElement("span");
      mot.textContent = "Chantier fini";
      if (!allume) {
        const sous = document.createElement("small");
        sous.className = "block text-[12.5px]";
        sous.style.color = "var(--atlas-muted, #8a8578)";
        sous.textContent = d.libere;
        mot.append(sous);
      }
      l.append(mot, interrupteur(allume));
      l.dataset.defiler = "";
      return l;
    };
    // Sur sa facture : sous la date des travaux, dans le même cadre.
    for (const [nom, allume] of [["a", false], ["a-fait", true]]) {
      un(etat(nom), 'input[data-atlas="date-travaux-facture"]').closest("label").after(ligneFini(allume, "margin-top:14px;padding-top:12px"));
    }
    // Rouverte après le geste, sa feuille dit « La facture » : elle est ouverte,
    // et la règle d'aujourd'hui ne connaît que la facture envoyée
    // (`portesDuPlanning`), d'où « Créer la facture ».
    for (const nom of ["a-portes", "b-portes"]) {
      const porte = un(etat(nom), '[data-atlas="porte-facture"]');
      const mots = [...porte.querySelectorAll("*"), porte].find((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() === "Créer la facture"));
      if (!mots) throw new Error(`« Créer la facture » absent de ${nom}`);
      for (const n of mots.childNodes) if (n.nodeType === 3 && n.textContent.trim() === "Créer la facture") n.textContent = "La facture";
    }
    // Sur sa feuille au planning : sous ses portes, à leur pas.
    for (const [nom, allume] of [["b", false], ["b-portes", true]]) {
      un(etat(nom), '[data-atlas="porte-client"]').after(ligneFini(allume, "padding:16px 4px"));
    }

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
    va(un(etat("a"), '[data-atlas="chantier-fini"]'), "a-fait", `${d.jour} se libère, le chantier passe dans Terminés.`);
    va(un(etat("a"), 'a[aria-label="Retour"]'), "aujourdhui-termines");
    onglets("a", "aujourdhui", "aujourdhui-termines");
    va(un(etat("a-fait"), '[data-atlas="chantier-fini"]'), "a", `${d.jour} revient au planning, le chantier aussi.`);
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
    va(un(etat("b"), '[data-atlas="chantier-fini"]'), "b-fait", `La feuille se ferme : ${d.jour.toLowerCase()} se libère, le chantier passe dans Terminés.`);
    onglets("b", null, "aujourdhui-termines");
    lignesDuChantier("b-avant", "b");
    onglets("b-avant", null, "aujourdhui-termines");
    lignesDuChantier("b-fait", "b-portes");
    onglets("b-fait", null, "b-termines");
    feuille("b-portes", "b-fait");
    va(un(etat("b-portes"), '[data-atlas="chantier-fini"]'), "b-avant", `${d.jour} revient au planning, le chantier aussi.`);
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
