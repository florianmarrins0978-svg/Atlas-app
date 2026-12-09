// Compose la planche « Vos chantiers, refait en entier »
// (`appli/soignee/accueil-refonte.html`). Sa demande du 7 décembre 2026, après
// la première planche (`accueil-professionnel.html`, trois habillages du même
// écran) : « tu m'as juste modifié vos chantiers. Moi je veux que tu me refasses
// l'entièreté de la page en plus professionnel […] Va vérifier sur internet ce
// qui se fait de mieux […] Et propose-moi quelque chose. »
//
// CE QUE LA RECHERCHE A DONNÉ, et que l'écran reprend (sources dans
// `LISEZ-MOI.md`, à côté) :
//   les applications de terrain (Jobber, Linear) ouvrent sur ce qui attend un
//     geste, et chaque ligne porte son propre bouton : on agit sans ouvrir ;
//   une seule action principale, en haut, à portée de pouce ;
//   l'état de chaque dossier se lit d'un coup d'œil, sans phrase.
//
// CE QUI CHANGE PAR RAPPORT À AUJOURD'HUI : la structure entière. Plus d'affiche
// centrée ni de gerbe dorée ; deux tableaux blancs, « À faire » puis
// « En cours » ; chaque chantier sur sa réglette (Devis, Envoyé, Planifié,
// Facturé, les mots de `statutLabel`) avec un aimant doré là où il en est ; la
// barre du bas prend des icônes et des libellés de 11 px, et elle changerait
// donc sur TOUS les écrans.
//
// CE QUI NE CHANGE PAS : les données (celles de la base de démonstration,
// relevées sur l'écran figé par `../accueil-professionnel/figer.mjs`), les
// gestes (les mêmes boutons, les mêmes adresses), l'or de la ligne d'état (sa
// décision du 16 août 2026), et les couleurs : toutes viennent de la charte, si
// bien que la même page se peint en Nuit sans une ligne de plus.
//
//   node appli/scripts/accueil-refonte/composer.mjs <fige.json> <sortie.html>

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [, , entree, sortie] = process.argv;
if (!entree || !sortie) {
  console.error("Usage : node appli/scripts/accueil-refonte/composer.mjs <fige.json> <sortie.html>");
  process.exit(1);
}
const fige = JSON.parse(readFileSync(entree, "utf8"));
const jetons = JSON.parse(
  execFileSync("npx", ["tsx", fileURLToPath(new URL("./jetons.ts", import.meta.url))], { encoding: "utf8" })
);

// ── Les données : celles de l'écran figé, au mot près ──────────────────────
// Seule l'explication des devis en attente part (« Chantier ouvert depuis
// 134 jours, et aucun devis n'est parti. ») : leur titre, « Devis en attente
// depuis 134 jours », le dit déjà, et sa règle du 25 août veut le moins de mots
// possible. Une première version l'avait réécrite en « 134 jours sans devis »,
// et c'était FAUX : le devis existe (brouillon, à vérifier, vérifié), il n'est
// simplement pas parti. La relecture l'a vu, pas moi.
const REPONSE = {
  nom: "Reprise de toiture",
  etat: "Correction demandée",
  citation: "« Pouvez-vous retirer l'évacuation des gravats ? Je m'en occupe. »",
};
const SANS_DEVIS = [
  { nom: "Pose de clôture", jours: 134 },
  { nom: "Rénovation salle de bain", jours: 136 },
  { nom: "Terrasse bois", jours: 138 },
];
// La place de l'aimant se DÉDUIT du statut, elle ne se choisit pas : il se
// pose au milieu de la colonne de sa phase, sous son titre (0 Devis, 1 Envoyé,
// 2 Planifié, 3 Facturé), et la ligne d'état dit le pas (brouillon, à vérifier,
// vérifié). Une correction demandée suppose un devis parti : « Envoyé ».
// Une première version glissait l'aimant DANS la colonne selon le pas : il se
// lisait comme un curseur, et « Vérifié » touchait la colonne d'à côté.
const PHASES = ["Devis", "Envoyé", "Planifié", "Facturé"];
const PHASE = { brouillon: 0, a_verifier: 0, verifie: 0, devis_a_corriger: 1 };
const EN_COURS = [
  { nom: "Pose de clôture", jour: "26", mois: "juil.", adresse: "2 route de Vertou, Vertou", etat: "Brouillon, sans photo", statut: "brouillon" },
  { nom: "Rénovation salle de bain", jour: "24", mois: "juil.", adresse: "12 rue des Lilas, Nantes", etat: "À vérifier, 6 photos", statut: "a_verifier" },
  { nom: "Terrasse bois", jour: "22", mois: "juil.", adresse: "5 allée des Tilleuls, Nantes", etat: "Vérifié, 3 photos", statut: "verifie" },
  { nom: "Reprise de toiture", jour: "18", mois: "juil.", adresse: "8 impasse du Moulin, Rezé", etat: "Correction demandée, 9 photos", statut: "devis_a_corriger" },
];

// ── Les icônes : un seul trait, une seule épaisseur ─────────────────────────
const ICONE = {
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  client: '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.6-3.7 3.5-6 7.2-6s6.6 2.3 7.2 6"/>',
  assistant:
    '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  bas: '<path d="M6 9l6 6 6-6"/>',
  haut: '<path d="M6 15l6-6 6 6"/>',
  chantiers: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v11h13V9"/><path d="M10 20v-5.5h4V20"/>',
  planning: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17"/><path d="M8 3v4"/><path d="M16 3v4"/>',
  termines: '<circle cx="12" cy="12" r="8.5"/><path d="M8.4 12.3l2.5 2.5 4.8-5.1"/>',
  paysage: '<path d="M5 19.5C5 11 10 5.5 19.5 4.5c0 9.5-5.5 15-14.5 15z"/><path d="M5 19.5l7.5-7.5"/>',
  reglages: '<path d="M4 7h9"/><path d="M17 7h3"/><circle cx="15" cy="7" r="2"/><path d="M4 17h3"/><path d="M11 17h9"/><circle cx="9" cy="17" r="2"/>',
};
const svg = (nom) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONE[nom]}</svg>`;

const ONGLETS = [
  ["chantiers", "Chantiers"],
  ["planning", "Planning"],
  ["termines", "Terminés"],
  ["paysage", "Paysage"],
  ["reglages", "Réglages"],
];

// ── L'écran proposé ─────────────────────────────────────────────────────────
function proposition({ nom, deplie, charte }) {
  const ligneSansDevis = (c) => `
        <div class="nv-item" data-item>
          <h3 class="nv-item-nom">${c.nom}</h3>
          <p class="nv-item-etat">Devis en attente depuis ${c.jours} jours</p>
          <div class="nv-gestes">
            <button type="button" class="nv-bouton nv-bouton-trait" data-dit="Dans l'appli : le devis de ${c.nom} s'ouvre.">Faire le devis</button>
            <button type="button" class="nv-bouton nv-bouton-trait" data-vu data-dit="Dans l'appli : le devis quitte « À faire ».">J'ai vu</button>
          </div>
        </div>`;
  const visibles = deplie ? SANS_DEVIS : SANS_DEVIS.slice(0, 1);
  const caches = SANS_DEVIS.length - visibles.length;
  const bascule = deplie
    ? `<button type="button" class="nv-autres" data-va="${nom}">Replier${svg("haut")}</button>`
    : `<button type="button" class="nv-autres" data-va="${nom}-deplie">${caches} autres${svg("bas")}</button>`;

  const reglette = (c) => {
    const phase = PHASE[c.statut];
    const pos = ((phase + 0.5) / PHASES.length) * 100;
    // Le trait plein ne couvre que les phases FRANCHIES : il s'arrête au bord
    // de la colonne, jamais sous l'aimant.
    const fait = phase ? `<b class="nv-fait" style="--fait:${(phase / PHASES.length) * 100}%"></b>` : "";
    return `<div class="nv-reglette" style="--pos:${pos}%" aria-hidden="true"><i style="left:25%"></i><i style="left:50%"></i><i style="left:75%"></i>${fait}<b class="nv-aimant"></b></div>`;
  };

  return `
<div class="nv-tel" style="${jetons[charte]}">
  <div class="nv-defile">
    <header class="nv-tete">
      <h1 class="nv-titre">Chantiers</h1>
      <button type="button" class="nv-rond" aria-label="Ouvrir l'assistant" data-dit="Dans l'appli : l'assistant s'ouvre.">${svg("assistant")}</button>
    </header>

    <div class="nv-actions">
      <button type="button" class="nv-creer" data-dit="Dans l'appli : la feuille du nouveau devis monte.">${svg("plus")}Créer un devis</button>
      <button type="button" class="nv-clients" data-dit="Dans l'appli : ouvre Vos clients.">${svg("client")}Clients</button>
    </div>

    <section aria-labelledby="${nom}-afaire">
      <div class="nv-section"><h2 id="${nom}-afaire">À faire</h2><span class="nv-compte" data-compte>${1 + SANS_DEVIS.length}</span></div>
      <div class="nv-planche">
        <div class="nv-item" data-item data-reponse>
          <h3 class="nv-item-nom">${REPONSE.nom}</h3>
          <p class="nv-item-etat">${REPONSE.etat}</p>
          <p class="nv-citation">${REPONSE.citation}</p>
          <div class="nv-gestes">
            <button type="button" class="nv-bouton nv-bouton-plein" data-dit="Dans l'appli : le devis s'ouvre, pour le corriger.">Corriger le devis</button>
            <button type="button" class="nv-bouton nv-bouton-trait" data-vu data-dit="Dans l'appli : la demande quitte « À faire ».">J'ai vu</button>
          </div>
        </div>${visibles.map(ligneSansDevis).join("")}
        ${bascule}
      </div>
    </section>

    <section aria-labelledby="${nom}-encours">
      <div class="nv-section"><h2 id="${nom}-encours">En cours</h2><span class="nv-compte">${EN_COURS.length}</span></div>
      <div class="nv-planche">
        <div class="nv-tetes" aria-hidden="true">${PHASES.map((p) => `<span>${p}</span>`).join("")}</div>
        ${EN_COURS.map(
          (c) => `
        <button type="button" class="nv-chantier" data-dit="Dans l'appli : ouvre le chantier ${c.nom}.">
          <span class="nv-chantier-haut"><span class="nv-chantier-nom">${c.nom}</span><span class="nv-date">${c.jour} ${c.mois}</span></span>
          <span class="nv-adresse">${c.adresse}</span>
          ${reglette(c)}
          <span class="nv-etat">${c.etat}</span>
        </button>`
        ).join("")}
      </div>
    </section>
  </div>

  <nav class="nv-onglets" aria-label="Navigation principale">${ONGLETS.map(([cle, mot]) =>
    cle === "chantiers"
      ? `<a href="/" class="nv-onglet" aria-current="page" data-dit="Vous y êtes.">${svg(cle)}<span>${mot}</span></a>`
      : `<a href="/${cle}" class="nv-onglet" data-dit="Dans l'appli : ouvre ${mot}.">${svg(cle)}<span>${mot}</span></a>`
  ).join("")}</nav>
</div>`;
}

const STYLE = `
.nv-legende { margin: 0; padding: 12px 22px 14px; font-size: 14px; line-height: 1.4; color: var(--atlas-inkSoft, #4a4a44);
  background: var(--atlas-cream, #f5f3ee); border-bottom: 1px solid var(--atlas-line, rgba(28,28,26,0.12)); }
.nv-fige { position: relative; height: 100svh; min-height: 640px; overflow: hidden; transform: translateZ(0); background: var(--atlas-cream, #f5f3ee); }

.nv-tel { position: relative; height: 100svh; min-height: 640px; max-width: 430px; margin: 0 auto; overflow: hidden;
  background: var(--atlas-cream); color: var(--atlas-ink); font-family: var(--font-body); -webkit-font-smoothing: antialiased; }
@media (min-width: 600px) { .nv-tel { border-inline: 1px solid var(--atlas-line); } }
.nv-tel button, .nv-tel a { font-family: inherit; color: inherit; letter-spacing: inherit; text-decoration: none; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.nv-tel svg { fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; flex: none; }
.nv-defile { position: absolute; inset: 0 0 calc(62px + env(safe-area-inset-bottom)) 0; overflow-y: auto;
  padding: calc(14px + env(safe-area-inset-top)) 16px 24px; }

.nv-tete { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 2px 0; }
.nv-tel .nv-titre { margin: 0; font-family: var(--font-body); font-size: 28px; line-height: 1.15; font-weight: 700; letter-spacing: -0.02em; color: var(--atlas-ink); }
.nv-rond { width: 44px; height: 44px; border-radius: 999px; border: 1px solid var(--atlas-line); background: var(--atlas-card);
  display: grid; place-items: center; }
.nv-rond svg { width: 20px; height: 20px; stroke-width: 1.8; }

.nv-actions { display: flex; gap: 10px; margin: 18px 0 28px; }
.nv-creer { flex: 1; height: 52px; border-radius: 12px; display: flex; align-items: center; justify-content: center; gap: 8px;
  background: var(--atlas-rust); font-size: 16px; font-weight: 600; }
.nv-tel .nv-creer { color: var(--atlas-cream); }
.nv-creer svg { width: 20px; height: 20px; stroke-width: 2.2; }
.nv-clients { height: 52px; padding: 0 18px 0 14px; border-radius: 12px; display: flex; align-items: center; gap: 8px;
  border: 1px solid var(--atlas-line); background: var(--atlas-card); font-size: 16px; font-weight: 600; }
.nv-clients svg { width: 20px; height: 20px; stroke-width: 1.8; }

.nv-section { display: flex; align-items: baseline; gap: 8px; margin: 0 2px 10px; }
.nv-tel .nv-section h2 { margin: 0; font-family: var(--font-body); font-size: 16px; line-height: 1.3; font-weight: 650; letter-spacing: 0; color: var(--atlas-ink); }
.nv-compte { font-size: 14px; font-weight: 500; color: var(--atlas-inkSoft); font-variant-numeric: tabular-nums; }
.nv-planche { margin-bottom: 28px; overflow: hidden; border-radius: 14px; border: 1px solid var(--atlas-line); background: var(--atlas-card); }

.nv-item { padding: 14px 16px 16px; border-top: 1px solid var(--atlas-lineSoft); }
.nv-item:first-child { border-top: 0; }
.nv-item[hidden] { display: none; }
.nv-tel .nv-item-nom { margin: 0; font-family: var(--font-body); font-size: 16px; line-height: 1.3; font-weight: 600; letter-spacing: 0; color: var(--atlas-ink); }
.nv-item-etat { margin: 2px 0 0; font-size: 14px; line-height: 1.35; font-weight: 600; color: var(--atlas-or); }
.nv-item-etat + .nv-gestes { margin-top: 12px; }
.nv-citation { margin: 8px 0 14px; font-size: 16px; line-height: 1.45; color: var(--atlas-inkSoft); }
.nv-gestes { display: flex; flex-wrap: wrap; gap: 8px; }
.nv-bouton { min-height: 44px; padding: 0 16px; border-radius: 10px; font-size: 16px; font-weight: 600; white-space: nowrap; }
.nv-bouton-plein { background: var(--atlas-rust); }
.nv-tel .nv-bouton-plein { color: var(--atlas-cream); }
.nv-bouton-trait { border: 1px solid var(--atlas-line); background: transparent; }
.nv-autres { width: 100%; min-height: 48px; padding: 0 16px; display: flex; align-items: center; justify-content: space-between;
  border-top: 1px solid var(--atlas-lineSoft); font-size: 16px; font-weight: 600; text-align: left; }
.nv-autres svg { width: 18px; height: 18px; stroke-width: 2; color: var(--atlas-muted); }

.nv-tetes { display: grid; grid-template-columns: repeat(4, 1fr); padding: 10px 16px; border-bottom: 1px solid var(--atlas-line); background: var(--atlas-rustTint); }
.nv-tetes span { font-size: 14px; line-height: 1.2; font-weight: 600; text-align: center; color: var(--atlas-inkSoft); }
.nv-chantier { display: block; width: 100%; padding: 14px 16px 15px; text-align: left; border-top: 1px solid var(--atlas-lineSoft); }
.nv-tetes + .nv-chantier { border-top: 0; }
.nv-chantier > span { display: block; }
.nv-chantier > .nv-chantier-haut { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.nv-chantier-nom { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 16px; line-height: 1.3; font-weight: 600; }
.nv-date { flex: none; font-size: 14px; color: var(--atlas-inkSoft); font-variant-numeric: tabular-nums; }
.nv-adresse { margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; line-height: 1.35; color: var(--atlas-inkSoft); }
.nv-etat { margin-top: 2px; font-size: 14px; line-height: 1.35; font-weight: 600; color: var(--atlas-or); }

/* La réglette : le rail d'un tableau de planning, l'aimant posé dessus. */
.nv-reglette { position: relative; height: 14px; margin: 11px 0 7px; }
.nv-reglette::before { content: ""; position: absolute; left: 0; right: 0; top: 6px; height: 2px; border-radius: 1px; background: var(--atlas-line); }
.nv-reglette i { position: absolute; top: 3px; width: 1px; height: 8px; background: var(--atlas-line); }
.nv-fait { position: absolute; left: 0; top: 6px; height: 2px; width: var(--fait); border-radius: 1px; background: var(--atlas-inkSoft); }
.nv-aimant { position: absolute; top: 1px; left: var(--pos); width: 18px; height: 12px; margin-left: -9px; border-radius: 3px;
  background: var(--atlas-or); box-shadow: 0 0 0 2px var(--atlas-card), 0 1px 2px 2px color-mix(in srgb, var(--atlas-ink) 22%, transparent); }
@media (prefers-reduced-motion: no-preference) {
  .nv-fait { animation: nv-fait 240ms cubic-bezier(0.25, 1, 0.5, 1) both; }
  .nv-aimant { animation: nv-aimant 240ms cubic-bezier(0.25, 1, 0.5, 1) both; }
}
@keyframes nv-fait { from { width: 0; } }
@keyframes nv-aimant { from { left: 9px; } }

.nv-onglets { position: absolute; left: 0; right: 0; bottom: 0; display: grid; grid-template-columns: repeat(5, 1fr);
  padding: 5px 4px calc(5px + env(safe-area-inset-bottom)); border-top: 1px solid var(--atlas-line); background: var(--atlas-card); }
.nv-onglet { min-height: 52px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  font-size: 11px; line-height: 1.1; font-weight: 500; }
.nv-tel .nv-onglet { color: var(--atlas-inkSoft); }
.nv-tel .nv-onglet[aria-current="page"] { color: var(--atlas-ink); font-weight: 600; }
/* L'onglet courant se reconnaît à sa pastille, pas à une nuance de gris :
   l'encre douce des autres doit rester lisible (4,5 de contraste). */
.nv-onglet svg { box-sizing: content-box; width: 24px; height: 24px; padding: 3px 16px; border-radius: 999px; stroke-width: 1.7; }
.nv-onglet[aria-current="page"] svg { background: var(--atlas-rustTint); }
`;

// « J'ai vu » fait vraiment partir la demande (`CLAUDE.md` §3 bis, 2 quater),
// et tout revient quand on change d'étape : chaque visite repart du même écran.
const GESTES = `
document.addEventListener("click", (ev) => {
  const vu = ev.target.closest("[data-vu]");
  if (vu) {
    const tel = vu.closest(".nv-tel");
    vu.closest("[data-item]").hidden = true;
    const compte = tel.querySelector("[data-compte]");
    compte.textContent = String(Number(compte.textContent) - 1);
    return;
  }
  if (ev.target.closest("[data-va]")) {
    document.querySelectorAll(".nv-tel [data-item][hidden]").forEach((el) => { el.hidden = false; });
    document.querySelectorAll(".nv-tel [data-compte]").forEach((el) => { el.textContent = "${1 + SANS_DEVIS.length}"; });
  }
}, true);
`;

// ── L'écran d'aujourd'hui, tel que l'appli le peint ─────────────────────────
function retouches(etat, d) {
  const dit = (el, phrase) => el && (el.dataset.dit = phrase);
  for (const deplie of [false, true]) {
    const tel = etat(deplie ? "aujourdhui-deplie" : "aujourdhui").querySelector(".nv-fige");
    tel.innerHTML = deplie ? d.deplie : d.repos;
    // La feuille fermée et son voile ne se voient pas : ils n'ont rien à faire ici.
    tel.querySelector('[role="dialog"][aria-label="Créer un devis"]')?.remove();
    tel.querySelector(".atlas-ecran > button.fixed")?.remove();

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
    if (!bascule) throw new Error("La bascule des devis à regarder est introuvable : l'écran a changé, refiger.");
    bascule.dataset.va = deplie ? "aujourdhui" : "aujourdhui-deplie";
    for (const a of tel.querySelectorAll("a.atlas-brin")) dit(a, `Dans l'appli : ouvre le chantier ${a.querySelector("h2").textContent}.`);
    for (const b of tel.querySelectorAll(".atlas-decouvre")) dit(b, "Dans l'appli : le chantier se retire, et « Annuler » le rend.");
    dit(tel.querySelector(".atlas-tiroir button"), "Dans l'appli : le chantier revient.");
    for (const a of tel.querySelectorAll(".atlas-nav-onglet")) {
      dit(a, a.getAttribute("aria-current") ? "Vous y êtes." : `Dans l'appli : ouvre ${a.textContent.trim()}.`);
    }
  }
}

const LEGENDES = {
  proposition: "Ce qui vous attend en haut, avec son bouton. Chaque chantier sur sa réglette. La barre du bas changerait sur tous les écrans.",
  nuit: "La même page en Nuit : toutes les couleurs viennent de la charte.",
  aujourdhui: "L'écran d'aujourd'hui, tel que l'appli le peint.",
};
const corps = (html) => ({ html, classeBody: fige.repos.classeBody, styleHtml: fige.repos.styleHtml });
const etats = [
  ...["proposition", "nuit"].flatMap((nom) =>
    [false, true].map((deplie) => ({
      nom: deplie ? `${nom}-deplie` : nom,
      etape: nom,
      corps: corps(
        `<p class="nv-legende">${LEGENDES[nom]}</p>` +
          proposition({ nom, deplie, charte: nom === "nuit" ? "nuit" : "origine" })
      ),
    }))
  ),
  ...[false, true].map((deplie) => ({
    nom: deplie ? "aujourdhui-deplie" : "aujourdhui",
    etape: "aujourdhui",
    corps: corps(`<p class="nv-legende">${LEGENDES.aujourdhui}</p><div class="nv-fige"></div>`),
  })),
];

const nbCaracteres = await composer({
  css: fige.css + STYLE,
  titre: "Vos chantiers, refait en entier",
  surtitre: "",
  etapes: [
    { va: "proposition", mot: "Proposition" },
    { va: "nuit", mot: "En Nuit" },
    { va: "aujourdhui", mot: "Aujourd'hui" },
  ],
  etats,
  donnees: { repos: fige.repos.html, deplie: fige.deplie.html },
  retouches,
  scriptEnPlus: GESTES,
  sortie,
});
console.log(`${sortie} : ${nbCaracteres} caractères`);
