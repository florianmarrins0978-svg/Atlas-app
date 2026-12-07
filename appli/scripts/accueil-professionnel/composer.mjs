// Compose la planche « Vos chantiers, plus professionnel »
// (`appli/soignee/accueil-professionnel.html`). Sa demande du 7 décembre 2026 :
// « Tu arriverais à me faire une planche pour la première page chantier.
// J'aimerais qu'elle fasse plus professionnelle. Là, j'ai l'impression qu'elle
// fait un peu enfantin. »
//
// Posée sur le VRAI écran (`CLAUDE.md` §3 bis, 2 quinquies), figé par
// `figer.mjs` sur la base de démonstration, sur son « oui » du même jour.
//
// CE QUI FAISAIT ENFANTIN, relevé sur l'écran figé et non deviné :
//   dix tailles de lettres pour un seul écran (40, 34, 22, 20, 17, 16, 15,5,
//     15, 13, 12,5 px), et la serif à 20 px et plus sur tout ce qui a un nom :
//     un album, pas un outil ;
//   « Créer un devis » écrit comme un titre, centré, avec ses onze grains d'or
//     qui jaillissent à l'appui : des confettis ;
//   la bulle verte pleine de l'assistant, le plus gros aplat de l'écran pour
//     le geste le moins fréquent ;
//   la carte du client en beige arrondi à 18 px, la citation en italique ;
//   deux axes : tout est calé à gauche, sauf l'action et « 3 autres devis ».
//
// CE QUI NE BOUGE PAS, dans les trois : l'ordre de l'écran (titre et
// assistant, « Vos clients », « Créer un devis », les cartes, « En cours »,
// la liste), les mots, la date à gauche de chaque chantier, l'état en or (sa
// consigne du 16 août), l'or de l'appli et non l'or assombri (6 septembre),
// aucune boîte autour d'un chantier (10 août), et la barre du bas, commune à
// tous les écrans (`appli/soignee/fondations.html` la traite à part).
//
// A : la même allure, à la bonne taille. B : des lettres droites partout,
// l'allure d'un logiciel de gestion. C : la serif tenue, la carte du client
// en noir. Usage :
//   node appli/scripts/accueil-professionnel/composer.mjs <fige.json> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [entree, sortie] = process.argv.slice(2);
if (!entree || !sortie) throw new Error("Usage : composer.mjs <fige.json> <sortie.html>");
const fige = JSON.parse(readFileSync(entree, "utf8"));

const STYLE = `
.planche-tete p:empty { display: none; }
.pa-legende { margin: 0; padding: 12px 22px 14px; font-size: 14px; line-height: 1.4; color: var(--atlas-inkSoft, #4a4a44);
  background: var(--atlas-cream, #f5f3ee); border-bottom: 1px solid var(--atlas-lineSoft, rgba(28,28,26,0.07)); }
.pa-telephone { position: relative; height: 100svh; min-height: 640px; overflow: hidden; transform: translateZ(0); background: var(--atlas-cream, #f5f3ee); }
::selection { background: color-mix(in srgb, var(--atlas-or, #B98B47) 30%, transparent); }

/* ── Ce que les trois partagent ─────────────────────────────────────────── */
/* Le titre et l'assistant sur un même axe, au lieu d'un rond qui flotte. */
.pa-v .pa-tete-rang { align-items: center; margin-top: 12px; }
.pa-v .pa-titre, .pa-v .pa-tete-rang > div { margin-top: 0; }
.pa-v .pa-assistant { width: 40px; height: 40px; transition: background-color 200ms, box-shadow 200ms; }
.pa-v .pa-assistant svg { width: 18px; height: 18px; stroke: currentColor; }
.pa-v .pa-clients { margin-top: 2px; }
.pa-v .pa-chevron { margin-left: 4px; font-size: 19px; position: relative; top: -1px; }
/* L'action : un vrai bouton, sur toute la largeur, sans étincelles. */
.pa-v .pa-creer-rang { align-items: stretch; padding: 16px 24px 6px; }
.pa-v .pa-creer { display: flex; align-items: center; justify-content: center; gap: 9px; text-decoration: none;
  -webkit-tap-highlight-color: transparent; transition: transform 160ms cubic-bezier(0.22, 0.61, 0.36, 1), background-color 200ms; }
.pa-v .pa-creer:active { transform: scale(0.985); }
.pa-v .pa-creer-plus { display: flex; }
.pa-v .pa-creer-plus svg { width: 18px; height: 18px; fill: none; stroke-width: 2; stroke-linecap: round; }
.pa-v .pa-pile { margin-top: 10px; gap: 10px; }
.pa-v .pa-carte-etat { margin-bottom: 0; }
.pa-v .pa-point { width: 6px; height: 6px; }
.pa-v .pa-gestes { margin-top: 2px; }
.pa-v .pa-gestes > * { min-height: 44px; }
.pa-v .pa-plus { min-height: 44px; font-size: 14.5px; font-weight: 500; color: var(--atlas-inkSoft, #4a4a44); }
.pa-v .pa-plus svg { width: 16px; height: 16px; }
.pa-v .pa-rubrique { letter-spacing: 0; }
.pa-v .pa-rubrique-nombre { letter-spacing: 0; }
.pa-v .pa-adresse { margin-top: 3px; font-size: 14px; color: var(--atlas-inkSoft, #4a4a44); }
.pa-v .pa-etat { margin-top: 4px; font-size: 14px; font-weight: 600; color: var(--atlas-or, #B98B47); }

/* ── A : la même allure, à la bonne taille ──────────────────────────────── */
.pa-a .pa-titre { font-size: 34px; line-height: 1.08; letter-spacing: -0.022em; }
.pa-a .pa-assistant { border-radius: 999px; background: var(--atlas-rustTint, #ece9e1); color: var(--atlas-ink, #1c1c1a); }
.pa-a .pa-clients { font-size: 15px; font-weight: 600; color: var(--atlas-or, #B98B47); }
.pa-a .pa-creer { min-height: 52px; border-radius: 14px; background: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a);
  box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)), 0 1px 2px rgba(28,28,26,0.05); font-size: 16.5px; font-weight: 600; }
.pa-a .pa-creer-plus svg { stroke: var(--atlas-or, #B98B47); }
.pa-a .pa-carte { border-radius: 14px; padding: 14px 16px 4px; background: var(--atlas-card, #faf9f5);
  box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)), 0 1px 2px rgba(28,28,26,0.04); }
.pa-a .pa-carte-etat { gap: 7px; font-size: 13.5px; font-weight: 600; color: var(--atlas-carteAmbreTexte, #806031); }
.pa-a .pa-point { background: currentColor; }
.pa-a .pa-carte-nom { margin-top: 5px; font-family: var(--font-display); font-size: 18px; line-height: 1.25; color: var(--atlas-ink, #1c1c1a); }
.pa-a .pa-citation, .pa-a .pa-carte-texte { margin-top: 5px; font-family: var(--font-body); font-style: normal; font-size: 15px; line-height: 1.45; color: var(--atlas-inkSoft, #4a4a44); }
.pa-a .pa-gestes > * { font-size: 15px; }
.pa-a .pa-geste-1 { font-weight: 600; color: var(--atlas-carteAmbreTexte, #806031); }
.pa-a .pa-geste-2 { font-weight: 500; color: var(--atlas-inkSoft, #4a4a44); }
.pa-a .pa-rubrique { padding-top: 12px; text-transform: none; font-size: 15px; font-weight: 600; color: var(--atlas-inkSoft, #4a4a44); }
.pa-a .pa-rubrique-nombre { font-size: 15px; font-weight: 700; color: var(--atlas-ink, #1c1c1a); }
.pa-a .pa-ligne { padding-top: 12px; padding-bottom: 13px; }
.pa-a .pa-date { font-size: 11.5px; font-weight: 600; letter-spacing: 0.06em; color: var(--atlas-inkSoft, #4a4a44); }
.pa-a .pa-jour { font-family: var(--font-body); font-size: 17px; font-weight: 600; letter-spacing: -0.01em; color: var(--atlas-ink, #1c1c1a); }
.pa-a .pa-mois { margin-top: 3px; }
.pa-a .pa-nom { font-family: var(--font-display); font-size: 18px; line-height: 1.25; }

/* ── B : des lettres droites, l'allure d'un logiciel de gestion ─────────── */
.pa-b .pa-titre { font-family: var(--font-body); font-size: 30px; font-weight: 700; line-height: 1.12; letter-spacing: -0.028em; }
.pa-b .pa-assistant { border-radius: 12px; background: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a);
  box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)); }
.pa-b .pa-clients { font-size: 15px; font-weight: 600; color: var(--atlas-or, #B98B47); }
.pa-b .pa-creer { min-height: 52px; border-radius: 12px; background: var(--atlas-ink, #1c1c1a); color: var(--atlas-cream, #f5f3ee);
  font-size: 16px; font-weight: 600; letter-spacing: -0.005em;
  box-shadow: 0 1px 2px rgba(28,28,26,0.16), 0 6px 14px -8px rgba(28,28,26,0.45); }
.pa-b .pa-creer-plus svg { stroke: var(--atlas-or, #B98B47); }
.pa-b .pa-carte { display: flex; flex-direction: column; border-radius: 12px; padding: 14px 16px 0; background: var(--atlas-card, #faf9f5);
  box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)); }
.pa-b .pa-carte-etat { align-self: flex-start; padding: 3px 8px; border-radius: 6px; font-size: 12.5px; font-weight: 600; line-height: 1.35;
  background: var(--atlas-carteAmbreFond, #ede3d2); color: var(--atlas-carteAmbreTexte, #806031); }
.pa-b .pa-point { display: none; }
.pa-b .pa-carte-nom { margin-top: 10px; font-family: var(--font-body); font-size: 16.5px; font-weight: 600; line-height: 1.3; letter-spacing: -0.01em; color: var(--atlas-ink, #1c1c1a); }
.pa-b .pa-citation, .pa-b .pa-carte-texte { margin-top: 4px; font-family: var(--font-body); font-style: normal; font-size: 14.5px; line-height: 1.45; color: var(--atlas-inkSoft, #4a4a44); }
.pa-b .pa-gestes { margin: 12px -16px 0; padding: 0 8px; border-top: 1px solid var(--atlas-lineSoft, rgba(28,28,26,0.07)); }
.pa-b .pa-gestes > * { font-size: 14.5px; }
.pa-b .pa-geste-1 { font-weight: 600; color: var(--atlas-ink, #1c1c1a); }
.pa-b .pa-geste-2 { font-weight: 500; color: var(--atlas-inkSoft, #4a4a44); }
.pa-b .pa-rubrique { align-items: center; gap: 8px; padding-top: 14px; padding-bottom: 4px; text-transform: none; font-size: 15px; font-weight: 600; color: var(--atlas-ink, #1c1c1a); }
.pa-b .pa-rubrique-nombre { min-width: 22px; padding: 1px 8px; border-radius: 999px; text-align: center; font-size: 12.5px; font-weight: 600;
  background: var(--atlas-rustTint, #ece9e1); color: var(--atlas-inkSoft, #4a4a44); }
.pa-b .pa-fil, .pa-b .pa-perle { display: none; }
.pa-b .pa-ligne { grid-template-columns: 40px 1fr; column-gap: 16px; padding-top: 13px; padding-bottom: 14px; }
.pa-b .pa-ligne::after { content: ""; position: absolute; left: 56px; right: 0; bottom: 0; height: 1px; background: var(--atlas-lineSoft, rgba(28,28,26,0.07)); }
.pa-b .pa-date { padding-top: 1px; padding-right: 0; text-align: left; text-transform: none; font-size: 12.5px; font-weight: 500; letter-spacing: 0; color: var(--atlas-inkSoft, #4a4a44); }
.pa-b .pa-jour { font-family: var(--font-body); font-size: 17px; font-weight: 600; line-height: 1.1; letter-spacing: -0.01em; color: var(--atlas-ink, #1c1c1a); }
.pa-b .pa-mois { margin-top: 2px; }
.pa-b .pa-nom { font-family: var(--font-body); font-size: 16.5px; font-weight: 600; line-height: 1.3; letter-spacing: -0.01em; }
.pa-b .pa-adresse { margin-top: 2px; }
.pa-b .pa-etat { font-size: 13.5px; }

/* ── C : la serif tenue, la carte du client en noir ──────────────────────── */
.pa-c .pa-titre { font-size: 36px; line-height: 1.05; letter-spacing: -0.02em; }
.pa-c .pa-assistant { border-radius: 999px; background: transparent; color: var(--atlas-ink, #1c1c1a);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 22%, transparent); }
.pa-c .pa-clients { font-size: 15px; font-weight: 600; color: var(--atlas-or, #B98B47); }
.pa-c .pa-creer { min-height: 54px; gap: 12px; border-radius: 999px; background: transparent; color: var(--atlas-ink, #1c1c1a);
  box-shadow: inset 0 0 0 1px var(--atlas-ink, #1c1c1a); }
.pa-c .pa-creer-mot { font-family: var(--font-display); font-size: 20px; letter-spacing: -0.01em; }
.pa-c .pa-creer-plus { order: 2; }
.pa-c .pa-creer-plus svg { stroke: var(--atlas-or, #B98B47); stroke-width: 1.6; }
.pa-c .pa-carte { border-radius: 16px; padding: 16px 18px 4px; background: var(--atlas-ink, #1c1c1a); color: var(--atlas-cream, #f5f3ee);
  box-shadow: 0 12px 24px -14px rgba(28,28,26,0.5); }
.pa-c .pa-carte-etat { gap: 7px; font-size: 13px; font-weight: 600; letter-spacing: 0.01em; color: var(--atlas-orClair, #C9A15E); }
.pa-c .pa-point { background: currentColor; }
.pa-c .pa-carte-nom { margin-top: 6px; font-family: var(--font-display); font-size: 19px; line-height: 1.25; color: var(--atlas-cream, #f5f3ee); }
.pa-c .pa-citation, .pa-c .pa-carte-texte { margin-top: 6px; font-family: var(--font-body); font-style: normal; font-size: 15px; line-height: 1.45;
  color: color-mix(in srgb, var(--atlas-cream, #f5f3ee) 78%, transparent); }
.pa-c .pa-gestes > * { font-size: 15px; }
.pa-c .pa-geste-1 { font-weight: 600; color: var(--atlas-orClair, #C9A15E); }
.pa-c .pa-geste-2 { font-weight: 500; color: color-mix(in srgb, var(--atlas-cream, #f5f3ee) 72%, transparent); }
.pa-c .pa-rubrique { padding-top: 14px; font-size: 12px; font-weight: 600; letter-spacing: 0.14em; color: var(--atlas-inkSoft, #4a4a44); }
.pa-c .pa-rubrique-nombre { font-family: var(--font-display); font-size: 19px; font-weight: 400; color: var(--atlas-ink, #1c1c1a); }
.pa-c .pa-ligne { padding-top: 12px; padding-bottom: 14px; }
.pa-c .pa-date { font-size: 11px; font-weight: 600; letter-spacing: 0.1em; color: var(--atlas-inkSoft, #4a4a44); }
.pa-c .pa-jour { font-family: var(--font-display); font-size: 20px; font-variant-numeric: tabular-nums lining-nums; color: var(--atlas-ink, #1c1c1a); }
.pa-c .pa-mois { margin-top: 4px; }
.pa-c .pa-nom { font-family: var(--font-display); font-size: 19px; line-height: 1.25; }
.pa-c .pa-etat { font-size: 13.5px; }
`;

// Ce que chaque geste ferait dans l'appli. « Créer un devis » rejoue, sur
// l'écran d'aujourd'hui, les grains d'or tels que l'appli les lance.
const GESTES = `
(() => {
  document.addEventListener("click", (ev) => {
    const creer = ev.target.closest('[data-planche^="aujourdhui"] [data-atlas="nouveau-chantier"]');
    if (!creer) return;
    creer.setAttribute("data-geste", "part");
    setTimeout(() => creer.removeAttribute("data-geste"), 940);
  }, true);
})();
`;

function retouches(etat, d) {
  const style = document.createElement("style");
  style.textContent = d.style;
  document.head.append(style);

  const dit = (el, phrase) => el && (el.dataset.dit = phrase);
  const tag = (el, classe) => {
    if (!el) throw new Error(`Repère introuvable pour ${classe} : l'écran a changé, refiger.`);
    el.removeAttribute("style");
    el.classList.add(classe);
    return el;
  };
  const PLUS =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"></path><path d="M5 12h14"></path></svg>';

  for (const variante of ["aujourdhui", "a", "b", "c"]) {
    for (const deplie of [false, true]) {
      const nom = deplie ? `${variante}-deplie` : variante;
      const tel = etat(nom).querySelector(".pa-telephone");
      tel.innerHTML = deplie ? d.deplie : d.repos;

      // La feuille fermée et son voile ne se voient pas : ils n'ont rien à faire ici.
      tel.querySelector('[role="dialog"][aria-label="Créer un devis"]')?.remove();
      tel.querySelector(".atlas-ecran > button.fixed")?.remove();

      // Chaque geste répond (`CLAUDE.md` §3 bis, 2 quater).
      dit(tel.querySelector("[aria-label=\"Ouvrir l'assistant\"]"), "Dans l'appli : l'assistant s'ouvre.");
      dit(tel.querySelector('a[href="/clients"]'), "Dans l'appli : ouvre Vos clients.");
      dit(tel.querySelector('[data-atlas="nouveau-chantier"]'), "Dans l'appli : la feuille du nouveau devis monte.");
      for (const b of tel.querySelectorAll('[data-atlas="carte-reponse"] .flex-wrap > *')) {
        const mot = b.textContent.trim();
        if (mot === "J'ai vu") dit(b, "Dans l'appli : la carte s'en va.");
        else if (mot === "Corriger le devis") dit(b, "Dans l'appli : le devis s'ouvre, pour le corriger.");
        else dit(b, "Dans l'appli : le devis s'ouvre.");
      }
      const bascule = [...tel.querySelectorAll(".atlas-fil-defile button")].find((b) =>
        /autres devis à regarder|Replier/.test(b.textContent)
      );
      bascule.dataset.va = deplie ? variante : `${variante}-deplie`;
      for (const a of tel.querySelectorAll("a.atlas-brin")) dit(a, `Dans l'appli : ouvre le chantier ${a.querySelector("h2").textContent}.`);
      for (const b of tel.querySelectorAll(".atlas-decouvre")) dit(b, "Dans l'appli : le chantier se retire, et « Annuler » le rend.");
      dit(tel.querySelector(".atlas-tiroir button"), "Dans l'appli : le chantier revient.");
      for (const a of tel.querySelectorAll(".atlas-nav-onglet")) {
        dit(a, a.getAttribute("aria-current") ? "Vous y êtes." : `Dans l'appli : ouvre ${a.textContent.trim()}.`);
      }
      if (variante === "aujourdhui") continue;

      // ── A, B et C : le même DOM, d'autres lettres ──
      tel.classList.add("pa-v", `pa-${variante}`);
      const titre = tag(tel.querySelector("h1"), "pa-titre");
      titre.parentElement.classList.add("pa-tete-rang");
      const assistant = tag(tel.querySelector("[aria-label=\"Ouvrir l'assistant\"]"), "pa-assistant");
      assistant.querySelector("svg").removeAttribute("style");
      const clients = tag(tel.querySelector('a[href="/clients"]'), "pa-clients");
      tag(clients.querySelector("span"), "pa-chevron");

      // « Créer un devis » : le même lien, la même adresse ; sa gerbe s'en va.
      const creer = tel.querySelector('[data-atlas="nouveau-chantier"]');
      creer.className = "pa-creer";
      creer.innerHTML = `<span class="pa-creer-plus">${PLUS}</span><span class="pa-creer-mot">Créer un devis</span>`;
      creer.parentElement.classList.add("pa-creer-rang");

      tel.querySelector('[data-atlas="carte-reponse"]').parentElement.classList.add("pa-pile");
      for (const carte of tel.querySelectorAll('[data-atlas="carte-reponse"]')) {
        tag(carte, "pa-carte");
        const [etatCarte, nomCarte, ...reste] = carte.children;
        tag(etatCarte, "pa-carte-etat");
        tag(etatCarte.querySelector("span"), "pa-point");
        tag(nomCarte, "pa-carte-nom");
        for (const el of reste) {
          if (el.tagName === "BLOCKQUOTE") tag(el, "pa-citation");
          else if (el.tagName === "P") tag(el, "pa-carte-texte");
          else {
            el.classList.add("pa-gestes");
            const [premier, second] = el.children;
            tag(premier, "pa-geste-1");
            if (second) tag(second, "pa-geste-2");
          }
        }
      }
      tag(bascule, "pa-plus");

      const rubrique = tel.querySelector('[data-atlas="compteur"]');
      rubrique.classList.add("pa-rubrique");
      rubrique.setAttribute("style", "background-color: var(--atlas-cream, #f5f3ee);");
      const [mot, nombre] = rubrique.children;
      mot.classList.add("pa-rubrique-mot");
      tag(nombre, "pa-rubrique-nombre");

      tel.querySelector(".atlas-perle")?.classList.add("pa-perle");
      for (const ligne of tel.querySelectorAll(".atlas-ligne .grid")) {
        ligne.classList.add("pa-ligne");
        const [fil, date] = ligne.children;
        fil.classList.add("pa-fil");
        tag(date, "pa-date");
        tag(date.querySelector("b"), "pa-jour");
        date.querySelector("span").classList.add("pa-mois");
        tag(ligne.querySelector("h2"), "pa-nom");
        const [adresse, etatLigne] = ligne.querySelectorAll(".atlas-brin p");
        tag(adresse, "pa-adresse");
        tag(etatLigne, "pa-etat");
      }
    }
  }
}

const LEGENDES = {
  aujourdhui: "L'écran d'aujourd'hui, tel que l'appli le peint.",
  a: "A : la même allure, à la bonne taille. L'action devient un vrai bouton, sans étincelles.",
  b: "B : des lettres droites partout, l'allure d'un logiciel de gestion.",
  c: "C : la serif tenue, la carte du client en noir.",
};

const etats = Object.entries(LEGENDES).flatMap(([nom, legende]) =>
  [nom, `${nom}-deplie`].map((n) => ({
    nom: n,
    etape: nom,
    corps: { html: `<p class="pa-legende">${legende}</p><div class="pa-telephone"></div>`, classeBody: fige.repos.classeBody, styleHtml: fige.repos.styleHtml },
  }))
);

const nbCaracteres = await composer({
  css: fige.css,
  titre: "Vos chantiers, plus professionnel",
  surtitre: "",
  etapes: [
    { va: "aujourdhui", mot: "Aujourd'hui" },
    { va: "a", mot: "A" },
    { va: "b", mot: "B" },
    { va: "c", mot: "C" },
  ],
  etats,
  donnees: { style: STYLE, repos: fige.repos.html, deplie: fige.deplie.html },
  retouches,
  scriptEnPlus: GESTES,
  sortie,
});
console.log(`${sortie} : ${nbCaracteres} caractères`);
