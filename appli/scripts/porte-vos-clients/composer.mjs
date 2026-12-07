// Compose la planche « La porte de vos clients »
// (`appli/soignee/porte-vos-clients.html`). Sa demande du 7 décembre 2026,
// après la refonte complète de l'accueil : « garde-moi la page comme
// aujourd'hui et modifie-moi juste la porte d'entrée pour nos clients.
// Propose-moi plusieurs styles pour vos clients en gardant le style de
// l'application, donc en doré. »
//
// Posée sur le VRAI accueil figé (`CLAUDE.md` §3 bis, 2 quinquies), le même que
// `../accueil-professionnel/figer.mjs` produit. Seul le lien `a[href="/clients"]`
// change : même élément, même adresse, même place sous le titre (§3, « une
// demande d'affichage change le TEXTE, jamais la PLACE »). Tout le reste de
// l'écran est celui d'aujourd'hui, au pixel près.
//
// Tout est en or, et l'or vient de la charte (`--atlas-or`, la carte ambre
// pour la pastille pleine) : « Voir en Nuit » repeint les quatre sans une
// ligne de plus, ce qui prouve qu'aucune couleur n'est écrite en clair.
//
//   node appli/scripts/porte-vos-clients/composer.mjs <fige.json> <sortie.html>

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [, , entree, sortie] = process.argv;
if (!entree || !sortie) {
  console.error("Usage : node appli/scripts/porte-vos-clients/composer.mjs <fige.json> <sortie.html>");
  process.exit(1);
}
const fige = JSON.parse(readFileSync(entree, "utf8"));
// Les couleurs de Nuit, lues à la source par le même assistant que la refonte.
const { nuit } = JSON.parse(
  execFileSync("npx", ["tsx", fileURLToPath(new URL("../accueil-refonte/jetons.ts", import.meta.url))], {
    encoding: "utf8",
  })
);

const STYLE = `
.pv-legende { margin: 0; padding: 12px 22px 14px; font-size: 14px; line-height: 1.4; color: var(--atlas-inkSoft, #4a4a44);
  background: var(--atlas-cream, #f5f3ee); border-bottom: 1px solid var(--atlas-line, rgba(28,28,26,0.12)); }
.pv-telephone { position: relative; height: 100svh; min-height: 640px; overflow: hidden; transform: translateZ(0);
  background: var(--atlas-cream, #f5f3ee); color: var(--atlas-ink, #1c1c1a); }
.pv-bascule { margin-top: 10px; min-height: 40px; padding: 0 14px; border-radius: 999px; font: inherit; font-size: 14px; font-weight: 600;
  border: 1px solid var(--atlas-line, rgba(28,28,26,0.12)); background: transparent; color: var(--atlas-ink, #1c1c1a); cursor: pointer; }

/* La porte : la même cible de 44 px qu'aujourd'hui, et les mêmes marges
   négatives, pour que rien ne bouge autour d'elle. */
.pv-porte { display: inline-flex; align-items: center; min-height: 44px; margin: -2px 0 -6px; text-decoration: none;
  font-family: var(--font-body); font-size: 15.5px; font-weight: 600; color: var(--atlas-or, #B98B47); }
.pv-porte svg { flex: none; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; }
.pv-icone { width: 18px; height: 18px; stroke-width: 1.9; }
.pv-chevron { width: 16px; height: 16px; stroke-width: 2.4; margin-left: 2px; }
.pv-pastille { display: inline-flex; align-items: center; gap: 7px; height: 36px; padding: 0 12px 0 11px; border-radius: 999px; }

/* A : la pastille au trait doré. */
.pv-a .pv-pastille { border: 1.5px solid var(--atlas-or, #B98B47); }

/* B : la pastille pleine, sur la carte ambre de l'appli (celle des réponses
   du client), le mot dans l'or écrit pour elle. */
.pv-b .pv-pastille { background: var(--atlas-carteAmbreFond, #ede3d2); color: var(--atlas-carteAmbreTexte, #806031); }
.pv-b .pv-icone { color: var(--atlas-or, #B98B47); }

/* C : un rond d'or plein, le client dedans, puis le mot. Le dessin posé sur
   l'aplat prend la couleur des cartes, comme l'assistant sur son vert. */
.pv-c { gap: 10px; }
.pv-rond { width: 32px; height: 32px; border-radius: 999px; display: grid; place-items: center; background: var(--atlas-or, #B98B47); }
.pv-rond .pv-icone { stroke: var(--atlas-card, #faf9f5); stroke-width: 2.1; }

/* D : une ligne entière entre deux filets d'or, comme un seuil. */
.pv-d { display: flex; width: 100%; justify-content: space-between; min-height: 44px; margin: -2px 0 -6px;
  border-top: 1px solid color-mix(in srgb, var(--atlas-or, #B98B47) 45%, transparent);
  border-bottom: 1px solid color-mix(in srgb, var(--atlas-or, #B98B47) 45%, transparent); font-size: 16px; }
.pv-d .pv-mot { display: inline-flex; align-items: center; gap: 10px; }
.pv-d .pv-icone { width: 20px; height: 20px; }
.pv-d .pv-chevron { width: 18px; height: 18px; }

/* E et F : sans le titre « Vos chantiers ». Sa demande du 7 décembre, au
   soir : « une case où il n'y a pas le mot vos chantiers en gros en haut, et
   du coup agence-moi la page avec vos clients différemment ». La porte monte
   sur la ligne de l'assistant ; l'onglet « Chantiers » du bas dit déjà où
   l'on est. */
.pv-rang { padding-top: 14px; }
.pv-e, .pv-f { margin: 0; }

/* E : la pastille au trait de A, à gauche de l'assistant. */
.pv-e .pv-pastille { height: 40px; padding: 0 14px 0 12px; border: 1.5px solid var(--atlas-or, #B98B47); font-size: 16px; }

/* F : la porte en grand, toute la ligne jusqu'à l'assistant. */
.pv-f { flex: 1; min-width: 0; height: 52px; padding: 0 14px 0 8px; gap: 12px; border-radius: 16px; font-size: 17px;
  border: 1.5px solid var(--atlas-or, #B98B47); }
.pv-f .pv-rond { width: 36px; height: 36px; }
.pv-f .pv-icone { width: 19px; height: 19px; }
.pv-f .pv-chevron { width: 18px; height: 18px; margin-left: auto; }

/* « Aujourd'hui » et « À encaisser », sur E et F seulement. Sa question du
   7 décembre au soir, « est-ce qu'on peut pas rajouter autre chose ? », puis
   son « oui » au conseil. Ils se glissent juste avant « En cours », sans rien
   déplacer au-dessus, et prennent le dessin de l'écran : le titre de section
   de « En cours », la ligne d'un chantier (nom en serif, adresse, ligne d'or). */
.pv-section { margin-top: 6px; }
.pv-compteur { display: flex; align-items: baseline; gap: 10px; margin: 0; padding: 14px 26px 0; font-family: var(--font-body); font-size: 13px; font-weight: 600;
  text-transform: uppercase; letter-spacing: 0.12em; color: var(--atlas-inkSoft, #4a4a44); }
.pv-compte { font-size: 16px; font-weight: 700; letter-spacing: 0.02em; font-variant-numeric: tabular-nums; color: var(--atlas-ink, #1c1c1a); }
.pv-jour-ligne { display: block; padding: 12px 26px 4px; text-decoration: none; color: var(--atlas-ink, #1c1c1a); }
.pv-jour-ligne + .pv-jour-ligne { padding-top: 14px; }
.pv-jour-titre { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-family: var(--font-display); font-size: 20px; line-height: 1.2; }
.pv-jour-adresse { display: block; margin-top: 4px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 15px; color: var(--atlas-inkSoft, #4a4a44); }
.pv-jour-moment { display: block; margin-top: 6px; font-size: 15px; font-weight: 600; line-height: 1.3; color: var(--atlas-or, #B98B47); }
/* « À encaisser » tient sur la ligne de titre : le montant prend la place du
   compte de « En cours », et toute la ligne mène aux factures non payées. */
a.pv-compteur { min-height: 44px; margin-top: 16px; padding-top: 0; align-items: center; text-decoration: none; }
a.pv-compteur .pv-chevron { width: 18px; height: 18px; margin-left: auto; fill: none; stroke: var(--atlas-or, #B98B47); stroke-width: 2.4;
  stroke-linecap: round; stroke-linejoin: round; }
`;

const ICONE_CLIENT =
  '<svg class="pv-icone" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.6-3.7 3.5-6 7.2-6s6.6 2.3 7.2 6"/></svg>';
const CHEVRON = '<svg class="pv-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

const PORTES = {
  a: `<span class="pv-pastille">${ICONE_CLIENT}Vos clients${CHEVRON}</span>`,
  b: `<span class="pv-pastille">${ICONE_CLIENT}Vos clients${CHEVRON}</span>`,
  c: `<span class="pv-rond">${ICONE_CLIENT}</span>Vos clients${CHEVRON}`,
  d: `<span class="pv-mot">${ICONE_CLIENT}Vos clients</span>${CHEVRON}`,
  e: `<span class="pv-pastille">${ICONE_CLIENT}Vos clients${CHEVRON}</span>`,
  f: `<span class="pv-rond">${ICONE_CLIENT}</span>Vos clients${CHEVRON}`,
};

// Données de démonstration : le jeu de l'écran figé n'a ni planning ni facture.
// Deux chantiers prévus aujourd'hui (ils ne sont plus dans la liste, un
// chantier planifié vit au planning) et un total de factures non payées.
const JOUR = `
<section class="pv-section" aria-label="Aujourd'hui">
  <h2 class="pv-compteur"><span>Aujourd'hui</span><span class="pv-compte">2</span></h2>
  <a class="pv-jour-ligne" href="/planning"><span class="pv-jour-titre">Taille de haies</span><span class="pv-jour-adresse">14 rue de la Loire, Nantes</span><span class="pv-jour-moment">Ce matin</span></a>
  <a class="pv-jour-ligne" href="/planning"><span class="pv-jour-titre">Entretien du jardin</span><span class="pv-jour-adresse">3 chemin des Vignes, Rezé</span><span class="pv-jour-moment">Cet après-midi</span></a>
</section>
<a class="pv-compteur pv-section" href="/termines/non-payees"><span>À encaisser</span><span class="pv-compte">4\u202f860\u00a0€</span><svg class="pv-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>
`;

const LEGENDES = {
  aujourdhui: "Aujourd'hui : le mot en or et son chevron.",
  a: "A : une pastille au trait doré.",
  b: "B : une pastille dorée, pleine.",
  c: "C : un rond d'or, le client dedans.",
  d: "D : toute la largeur, entre deux filets dorés.",
  e: "E : sans le titre. Vos clients et l'assistant sur la même ligne. Plus bas, aujourd'hui et ce qui reste à encaisser.",
  f: "F : sans le titre. Vos clients en grand, jusqu'à l'assistant. Plus bas, aujourd'hui et ce qui reste à encaisser.",
};

function retouches(etat, d) {
  const dit = (el, phrase) => el && (el.dataset.dit = phrase);
  for (const variante of Object.keys(d.legendes)) {
    const tel = etat(variante).querySelector(".pv-telephone");
    tel.innerHTML = d.repos;

    // La feuille fermée et son voile ne se voient pas : ils n'ont rien à faire ici.
    tel.querySelector('[role="dialog"][aria-label="Créer un devis"]')?.remove();
    tel.querySelector(".atlas-ecran > button.fixed")?.remove();

    // Chaque geste répond (`CLAUDE.md` §3 bis, 2 quater).
    dit(tel.querySelector("[aria-label=\"Ouvrir l'assistant\"]"), "Dans l'appli : l'assistant s'ouvre.");
    dit(tel.querySelector('[data-atlas="nouveau-chantier"]'), "Dans l'appli : la feuille du nouveau devis monte.");
    for (const b of tel.querySelectorAll('[data-atlas="carte-reponse"] .flex-wrap > *')) {
      const mot = b.textContent.trim();
      if (mot === "J'ai vu") dit(b, "Dans l'appli : la carte s'en va.");
      else if (mot === "Corriger le devis") dit(b, "Dans l'appli : le devis s'ouvre, pour le corriger.");
      else dit(b, "Dans l'appli : le devis s'ouvre.");
    }
    const bascule = [...tel.querySelectorAll(".atlas-fil-defile button")].find((b) => /autres devis à regarder/.test(b.textContent));
    if (!bascule) throw new Error("La bascule des devis à regarder est introuvable : l'écran a changé, refiger.");
    dit(bascule, "Dans l'appli : les autres devis se déplient.");
    for (const a of tel.querySelectorAll("a.atlas-brin")) dit(a, `Dans l'appli : ouvre le chantier ${a.querySelector("h2").textContent}.`);
    for (const b of tel.querySelectorAll(".atlas-decouvre")) dit(b, "Dans l'appli : le chantier se retire, et « Annuler » le rend.");
    dit(tel.querySelector(".atlas-tiroir button"), "Dans l'appli : le chantier revient.");
    for (const a of tel.querySelectorAll(".atlas-nav-onglet")) {
      dit(a, a.getAttribute("aria-current") ? "Vous y êtes." : `Dans l'appli : ouvre ${a.textContent.trim()}.`);
    }

    const porte = tel.querySelector('a[href="/clients"]');
    if (!porte) throw new Error("La porte « Vos clients » est introuvable : l'écran a changé, refiger.");
    dit(porte, "Dans l'appli : ouvre Vos clients.");
    if (variante === "aujourdhui") continue;
    porte.removeAttribute("style");
    porte.className = `pv-porte pv-${variante}`;
    porte.innerHTML = d.portes[variante];

    if (variante === "e" || variante === "f") {
      const titre = tel.querySelector("h1");
      const rang = titre.parentElement;
      titre.remove();
      // Les classes de l'écran se changent, elles ne s'écrasent pas : la ligne
      // se centre, et l'assistant perd la marge qui l'alignait sur le titre.
      rang.classList.replace("items-start", "items-center");
      rang.querySelector(":scope > .mt-3\\.5")?.classList.remove("mt-3.5");
      rang.classList.add("pv-rang");
      rang.prepend(porte);

      // Juste avant « En cours » : rien de ce qui est au-dessus ne bouge.
      const compteur = tel.querySelector('[data-atlas="compteur"]');
      if (!compteur) throw new Error("Le titre « En cours » est introuvable : l'écran a changé, refiger.");
      compteur.insertAdjacentHTML("beforebegin", d.jour);
      for (const a of tel.querySelectorAll(".pv-jour-ligne")) dit(a, "Dans l'appli : ouvre le Planning, sur aujourd'hui.");
      dit(tel.querySelector('a.pv-compteur'), "Dans l'appli : ouvre les factures non payées.");
    }
  }

  const b = document.createElement("button");
  b.type = "button";
  b.className = "pv-bascule";
  b.setAttribute("aria-pressed", "false");
  b.dataset.dit = "La charte Nuit, celle des deux sombres.";
  b.textContent = "Voir en Nuit";
  document.querySelector(".planche-tete").append(b);
}

// « Voir en Nuit » pose les couleurs de Nuit sur toute la page : la preuve,
// à l'œil, que les quatre portes suivent la charte.
const NUIT = `
document.addEventListener("click", (ev) => {
  const b = ev.target.closest(".pv-bascule");
  if (!b) return;
  const allume = b.getAttribute("aria-pressed") !== "true";
  b.setAttribute("aria-pressed", String(allume));
  b.textContent = allume ? "Voir en clair" : "Voir en Nuit";
  b.dataset.dit = allume ? "La charte Nuit, celle des deux sombres." : "La charte d'origine.";
  // Sur la RACINE, comme l'appli (\`layout.tsx\`) : \`--ink\` et ses pareils se
  // résolvent sur \`:root\`, et une charte posée plus bas ne les atteint pas.
  const racine = document.documentElement;
  racine.dataset.styleDOrigine ??= racine.getAttribute("style") || "";
  racine.setAttribute("style", racine.dataset.styleDOrigine + (allume ? ";" + ${JSON.stringify(nuit)} : ""));
}, true);
`;

const corps = (nom) => ({
  html: `<p class="pv-legende">${LEGENDES[nom]}</p><div class="pv-telephone"></div>`,
  classeBody: fige.repos.classeBody,
  styleHtml: fige.repos.styleHtml,
});

const nbCaracteres = await composer({
  css: fige.css + STYLE,
  titre: "La porte de vos clients",
  surtitre: "",
  etapes: Object.keys(LEGENDES).map((va) => ({ va, mot: va === "aujourdhui" ? "Aujourd'hui" : va.toUpperCase() })),
  etats: Object.keys(LEGENDES).map((nom) => ({ nom, corps: corps(nom) })),
  donnees: { repos: fige.repos.html, portes: PORTES, legendes: LEGENDES, jour: JOUR },
  retouches,
  scriptEnPlus: NUIT,
  sortie,
});
console.log(`${sortie} : ${nbCaracteres} caractères`);
