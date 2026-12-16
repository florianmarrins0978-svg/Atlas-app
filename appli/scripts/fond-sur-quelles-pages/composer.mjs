// Compose la planche « Le fond, sur quelles pages » (sa demande du
// 16 décembre 2026) sur le VRAI écran « Placer mon logo », figé par
// `figer.mjs`, et sur les vraies pages du devis, rendues par `pages.mjs`.
//
// Seul le changement proposé s'ajoute à l'écran figé : trois interrupteurs
// sous la visibilité du fond, recopiés de l'interrupteur « En fond de page »
// tel que l'appli le peint. Chacun pilote, sur « Ce que reçoit ton client », la
// page qu'il nomme ; « En fond de page » éteint les retire tous, comme dans
// l'appli.
//
// Usage : node appli/scripts/fond-sur-quelles-pages/composer.mjs <dossier> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, SORTIE] = process.argv.slice(2);
const { css, corps } = JSON.parse(readFileSync(`${D}/placer.json`, "utf8"));
const enDonnees = (f) => `data:image/png;base64,${readFileSync(`${D}/${f}`).toString("base64")}`;

const PAGES = [
  { cle: "devis", n: 1, nom: "le devis" },
  { cle: "conditions", n: 2, nom: "les conditions générales" },
  { cle: "retractation", n: 3, nom: "le formulaire de rétractation" },
];
const IMAGES = Object.fromEntries(
  PAGES.map((p) => [p.cle, { avec: enDonnees(`avec-fond-${p.n}.png`), sans: enDonnees(`sans-fond-${p.n}.png`) }])
);

const CLIENT = `
<main class="planche-client">
${PAGES.map(
  (p) => `<figure data-page="${p.cle}"><figcaption>Page ${p.n}, ${p.nom}</figcaption><img alt="Page ${p.n} du devis, ${p.nom}"></figure>`
).join("\n")}
</main>`;

const STYLE = `
<style>
.planche-client { min-height: 100vh; padding: 22px 16px 40px; background: var(--atlas-cream, #f5f3ee); color: var(--atlas-ink, #1c1c1a); }
.planche-client figure { margin: 0 0 26px; }
.planche-client figcaption { margin: 0 6px 10px; font-size: 15px; color: var(--atlas-inkSoft, #4a4a44); }
.planche-client img { display: block; width: 100%; height: auto; aspect-ratio: 595 / 842; border-radius: 2px;
  box-shadow: 0 1px 2px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 12%, transparent), 0 8px 24px -12px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 30%, transparent); }
</style>`;

// Les gestes de la planche : chaque interrupteur neuf change sa page chez le
// client, « En fond de page » change tout. Écouté à la capture : l'état change,
// puis sa phrase se pose en `data-dit`, que `composer.mjs` dit au passage. Un
// second minuteur à nous effaçait la phrase du geste suivant (vu en jouant).
const SCRIPT_EN_PLUS = `
(() => {
  const IMAGES = ${JSON.stringify(IMAGES)};
  const etat = { fond: true, devis: true, conditions: true, retractation: true };
  const peindre = () => {
    for (const cle of ["devis", "conditions", "retractation"]) {
      document.querySelectorAll('[data-page="' + cle + '"] img').forEach((img) => { img.src = IMAGES[cle][etat.fond && etat[cle] ? "avec" : "sans"]; });
    }
    document.querySelectorAll("[data-sous-le-fond]").forEach((n) => { n.hidden = !etat.fond; });
    const aide = document.querySelector("[data-aide-placer]");
    if (aide) aide.textContent = etat.fond ? aide.dataset.fond : aide.dataset.logo;
  };
  const poser = (b, oui) => {
    b.setAttribute("aria-checked", String(oui));
    b.setAttribute("style", oui ? b.dataset.styleOui : b.dataset.styleNon);
    const rond = b.firstElementChild;
    rond.setAttribute("style", oui ? b.dataset.rondOui : b.dataset.rondNon);
  };
  const MOTS = { devis: "le devis et la facture", conditions: "les conditions générales", retractation: "le formulaire de rétractation" };
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-fond-sur]");
    if (!b) return;
    const cle = b.dataset.fondSur;
    etat[cle] = !etat[cle];
    poser(b, etat[cle]);
    peindre();
    b.dataset.dit =
      cle === "fond"
        ? etat.fond ? "Le fond revient sur les pages allumées." : "Plus de fond sur aucune page."
        : (etat[cle] ? "Le fond va sur " : "Plus de fond sur ") + MOTS[cle] + ".";
  }, true);
  document.addEventListener("DOMContentLoaded", peindre);
  if (document.readyState !== "loading") peindre();
})();
`;

const taille = await composer({
  css,
  titre: "Le fond, sur quelles pages",
  surtitre: "Placer mon logo",
  etats: [
    { nom: "placer", corps },
    { nom: "client", corps: { html: CLIENT } },
  ],
  etapes: [
    { va: "placer", mot: "Placer mon logo" },
    { va: "client", mot: "Ce que reçoit ton client" },
  ],
  donnees: {},
  retouches: (etat) => {
    const ecran = etat("placer");
    const q = (s) => ecran.querySelector(s);

    // Les deux poses de l'interrupteur, prises sur l'écran même : allumé
    // (« En fond de page ») et éteint (« Un texte »).
    const allume = q('[data-atlas="bascule-placer-fond"]');
    const eteint = q('[data-atlas="bascule-placer-texte"]');
    const poses = {
      styleOui: allume.getAttribute("style"),
      styleNon: eteint.getAttribute("style"),
      rondOui: allume.firstElementChild.getAttribute("style"),
      rondNon: eteint.firstElementChild.getAttribute("style"),
    };
    const brancher = (b, cle) => {
      b.dataset.fondSur = cle;
      Object.assign(b.dataset, poses);
    };
    brancher(allume, "fond");

    // Ce que « En fond de page » éteint fait disparaître, dans l'appli : sa
    // case, sa visibilité, le fond sur la page et son cadre, le rail.
    const rangeeFond = allume.closest("div");
    const sous = [];
    for (let n = rangeeFond.nextElementSibling; n && n.tagName === "DIV"; n = n.nextElementSibling) sous.push(n);
    for (const s of [
      '[data-atlas="placer-fond"]',
      '[data-atlas="placer-cadre"]',
      '[data-atlas="placer-poignee"]',
      '[data-atlas="placer-choix"]',
    ]) {
      const n = q(s);
      if (n) sous.push(n);
    }
    sous.forEach((n) => n.setAttribute("data-sous-le-fond", ""));
    const aide = [...ecran.querySelectorAll("p")].find((p) => p.textContent.startsWith("Glissez le fond."));
    aide.setAttribute("data-aide-placer", "");
    aide.dataset.fond = aide.textContent;
    aide.dataset.logo = aide.textContent.replace("Glissez le fond.", "Glissez le logo.");

    // LE CHANGEMENT PROPOSÉ : trois interrupteurs sous la visibilité du fond,
    // allumés comme aujourd'hui (le fond va partout).
    const visibilite = q('[data-atlas="placer-visibilite-fond"]').closest("div");
    let apres = visibilite;
    for (const [cle, mot] of [
      ["devis", "Sur le devis et la facture"],
      ["conditions", "Sur les conditions générales"],
      ["retractation", "Sur le formulaire de rétractation"],
    ]) {
      const rangee = rangeeFond.cloneNode(true);
      rangee.querySelector("span").textContent = mot;
      const b = rangee.querySelector("button");
      b.setAttribute("data-atlas", `bascule-placer-fond-${cle}`);
      b.setAttribute("aria-label", mot);
      brancher(b, cle);
      rangee.setAttribute("data-sous-le-fond", "");
      apres.after(rangee);
      apres = rangee;
    }

    // Les gestes qui existent déjà le disent, au lieu de se taire.
    ecran
      .querySelectorAll('button:not([data-fond-sur]), a, input[type="range"], [role="button"]')
      .forEach((n) => n.setAttribute("data-dit", "Déjà dans l'appli, la planche n'y touche pas."));
  },
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie: SORTIE,
});

// La feuille de la vue « client » s'ajoute après celle de l'appli. Et la barre
// d'onglets garde la zone du bas de son iPhone : la mesure figée (51 px, prise
// sans indicateur d'accueil) laissait « Remettre » passer dessous, le défaut
// de sa capture du 16 décembre (`TODO.md`, « les planches figées cachent leurs
// boutons » ; l'outil commun se corrige sur sa propre branche).
const html = readFileSync(SORTIE, "utf8")
  .replace("</head>", `${STYLE}</head>`)
  .replace(/--atlas-barre: (\d+(?:\.\d+)?)px;/, "--atlas-barre: calc($1px + env(safe-area-inset-bottom));");
(await import("node:fs")).writeFileSync(SORTIE, html);
console.log(`${SORTIE} : ${Math.round(html.length / 1024)} Ko (composé ${Math.round(taille / 1024)} Ko)`);
