// Compose la planche `appli/soignee/tva-d-une-vente.html` : la trouvaille 8 de
// la revue du lot « Ce que vous facturez » (27 décembre 2026). La TVA d'une
// vente de biens est due à la livraison, ou à l'acompte s'il est payé avant
// (CGI, art. 269, 2-a) : chez qui répond « Des ventes de biens », « Le mois où
// mon client me paie » ne devrait plus se proposer. Deux sujets sur les vrais
// « Mon entreprise » figés par `figer.mjs`. Usage :
//   node appli/scripts/tva-d-une-vente/composer.mjs <dossier>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
const D = process.argv[2];
if (!D) throw new Error("Usage : node composer.mjs <dossier>");
const f = JSON.parse(readFileSync(`${D}/figes.json`, "utf8"));
const css = [...new Set(f.css)].join("\n");

const etats = [
  { nom: "v-auj", corps: f.biens },
  { nom: "v-a", etape: "v-auj", corps: f.biens },
  { nom: "v-b", etape: "v-auj", corps: f.biens },
  { nom: "d-auj", corps: f.deux },
  { nom: "d-prop", etape: "d-auj", corps: f.deux },
];

const sujets = [
  {
    cle: "vente",
    mot: "Des ventes de biens",
    variantes: [
      { va: "v-auj", mot: "Aujourd'hui", dit: "« Le mois où mon client me paie » se propose encore. Pour une vente, c'est faux : la TVA est due à la livraison." },
      { va: "v-a", mot: "A", dit: "Une seule ligne, cochée : le mois de la facture, ou de l'acompte payé avant." },
      { va: "v-b", mot: "B", dit: "Plus de question. Le relevé compte chaque vente le mois de sa facture." },
    ],
  },
  {
    cle: "deux",
    mot: "Les deux",
    variantes: [
      { va: "d-auj", mot: "Aujourd'hui", dit: "Le choix vaut pour toutes vos factures, ventes comprises." },
      { va: "d-prop", mot: "Proposé", dit: "Le choix ne vaut plus que pour vos prestations. Une facture « Vente » compte le mois de sa facture." },
    ],
  },
];

function retouches(etat) {
  const groupe = (s) => s.querySelector('[aria-label="Quand ma TVA devient exigible"]');
  const bloc = (s) => groupe(s).parentElement;
  const vousFacturez = (s) => s.querySelector('[data-atlas="vous-facturez-biens"]').parentElement;
  // Le point coché et le point vide, lus une fois sur l'écran d'aujourd'hui.
  const POINTS = (() => {
    const r = [...groupe(etat("v-auj")).querySelectorAll('[role="radio"]')];
    const oui = r.find((x) => x.getAttribute("aria-checked") === "true");
    const non = r.find((x) => x.getAttribute("aria-checked") !== "true");
    return { oui: oui.querySelector(".rounded-full").getAttribute("style"), non: non.querySelector(".rounded-full").getAttribute("style") };
  })();
  const styles = () => POINTS;
  // Les rangées touchables, comme à l'écran : « Je reverse ma TVA » et « Vous facturez ».
  const touchables = (s, va) => {
    for (const g of [groupe(s), vousFacturez(s)]) {
      if (!g) continue;
      const { oui, non } = styles(s);
      g.setAttribute("data-planche-choix", "");
      g.dataset.styleOui = oui;
      g.dataset.styleNon = non;
    }
    const rangee = (v) => s.querySelector(`[data-atlas="vous-facturez-${v}"]`);
    rangee("prestations").dataset.planchePhrase = "Des prestations : rien ne change, les deux lignes restent.";
    if (va.biens) rangee("biens").dataset.va = va.biens;
    if (va.deux) rangee("les_deux").dataset.va = va.deux;
  };

  for (const n of ["v-auj", "d-auj"]) bloc(etat(n)).setAttribute("data-planche-voir", "");
  touchables(etat("v-auj"), { deux: "d-auj" });
  touchables(etat("d-auj"), { biens: "v-auj" });

  // A : une seule rangée, cochée, qui ne se change pas ; sans choix, ni
  // l'écart des deux régimes ni la phrase du comptable n'ont plus rien à dire.
  {
    const s = etat("v-a");
    const { oui } = styles(s);
    const [paie, envoie] = groupe(s).querySelectorAll('[role="radio"]');
    paie.remove();
    envoie.setAttribute("aria-checked", "true");
    envoie.querySelector(".rounded-full").setAttribute("style", oui);
    envoie.querySelector(".absolute")?.remove();
    const [titre, quoi] = envoie.querySelectorAll(".min-w-0 > span");
    titre.textContent = "Le mois de la facture";
    quoi.textContent = "Ou celui de l'acompte, s'il est payé avant.";
    envoie.dataset.dit = "Une vente : la loi ne laisse pas le choix.";
    s.querySelector('[data-atlas="ecart-des-regimes"]')?.closest(".mt-2\\.5")?.remove();
    bloc(s).querySelector(":scope > p:last-child")?.remove();
    bloc(s).setAttribute("data-planche-voir", "");
    touchables(s, { deux: "d-prop" });
  }
  // B : la question part entière.
  {
    const s = etat("v-b");
    const b = bloc(s);
    vousFacturez(s).parentElement.setAttribute("data-planche-voir", "");
    touchables(s, { deux: "d-prop" });
    b.remove();
  }
  // Les deux : les mêmes rangées, le titre dit à quoi elles servent.
  {
    const s = etat("d-prop");
    bloc(s).querySelector(":scope > p").textContent = "Je reverse la TVA de mes prestations";
    bloc(s).setAttribute("data-planche-voir", "");
    touchables(s, { biens: "v-a" });
  }
}

const scriptEnPlus = `
(() => {
  const dit = () => document.querySelector(".planche-dit");
  let minuteur = null;
  const dire = (t) => { const d = dit(); d.textContent = t; d.classList.add("visible"); clearTimeout(minuteur); minuteur = setTimeout(() => d.classList.remove("visible"), 2600); };
  document.addEventListener("click", (ev) => {
    const radio = ev.target.closest("[data-planche-choix] [role=radio]");
    if (!radio || radio.dataset.va || radio.dataset.dit) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const liste = radio.closest("[data-planche-choix]");
    liste.querySelectorAll("[role=radio]").forEach((r) => {
      const oui = r === radio;
      r.setAttribute("aria-checked", String(oui));
      const point = r.querySelector(".rounded-full");
      if (point) point.setAttribute("style", oui ? liste.dataset.styleOui : liste.dataset.styleNon);
    });
    if (radio.dataset.planchePhrase) dire(radio.dataset.planchePhrase);
  }, true);
  const voir = () => {
    const vu = document.querySelector("[data-planche]:not([hidden])");
    const cible = vu && vu.querySelector("[data-planche-voir]");
    if (!cible) return;
    window.scrollTo(0, Math.max(0, cible.getBoundingClientRect().top + window.scrollY - 140));
  };
  document.addEventListener("click", (ev) => { if (ev.target.closest("[data-va]")) requestAnimationFrame(voir); });
  requestAnimationFrame(voir);
})();
`;

const taille = await composer({
  css,
  etats,
  sujets,
  titre: "La TVA d'une vente",
  surtitre: "Mon entreprise",
  retouches,
  scriptEnPlus,
  sortie: new URL("../../soignee/tva-d-une-vente.html", import.meta.url).pathname,
});
console.log("octets", taille);
