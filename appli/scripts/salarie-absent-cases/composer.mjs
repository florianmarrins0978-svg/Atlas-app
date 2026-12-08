// Compose « Salarié absent, en cases dorées » sur la VRAIE feuille des absents,
// figée par `figer.mjs` (`CLAUDE.md` §3 bis, 2 quinquies).
//
// Sa demande du 7 décembre 2026, après ses cases dorées pour la durée :
// *« Fais-moi une planche pour salarié absent. Ne code rien, je veux une
// planche d'abord »*. La feuille garde tout (le titre, les initiales, les
// noms, « Pourquoi ? » et ses six motifs, « Fermer ») ; seule la piste
// Présent, Matin, Après-midi, Journée (sa planche du 27 octobre) devient les
// deux cases dorées de la pose, au même dessin :
//
//   A : les deux cases ; rien de coché, il est là ; les deux, la journée ;
//   B : les mêmes, et la ligne du nom dit à droite ce qui est retenu
//       (« Présent », « Absent le matin »), comme « Durée du chantier »
//       dit la durée lue au-dessus des cases de la pose.
//
// Aujourd'hui rejoue le vrai geste : Jean au matin ouvre l'écran figé
// « Jean absent le matin ». Les phrases des motifs viennent de
// `src/lib/nature-absence.ts`, d'où `tsx` pour le lancer :
//   npx tsx appli/scripts/salarie-absent-cases/composer.mjs <dossier de figer.mjs> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { enHauteurStable } from "../_hauteur-stable.mjs";
import { NATURES_ABSENCE, phraseDuCompte } from "../../../src/lib/nature-absence.ts";

const [S, SORTIE] = process.argv.slice(2);
const lire = (nom) => {
  const c = JSON.parse(readFileSync(`${S}/${nom}.json`, "utf8"));
  return { ...c, html: enHauteurStable(c.html) };
};
const feuille = lire("feuille");
const jeanMatin = lire("jean-matin");

const ETAPES = [
  { va: "aujourdhui", mot: "Aujourd’hui" },
  { va: "a", mot: "A, les cases" },
  { va: "b", mot: "B, et le mot" },
];
const DITS = {
  aujourdhui: "Votre feuille telle qu’elle est.",
  a: "Deux cases dorées. Rien de coché, il est là.",
  b: "Les mêmes cases, et ce qui est retenu à droite du nom.",
};
const PHRASES = Object.fromEntries(NATURES_ABSENCE.map((n) => [n, phraseDuCompte(n)]));

const etats = [
  { nom: "aujourdhui", corps: feuille },
  { nom: "aujourdhui-jean", etape: "aujourdhui", corps: jeanMatin },
  { nom: "a", corps: feuille },
  { nom: "b", corps: feuille },
];

// Jouée dans la page : elle ne voit rien de ce fichier, d'où ses données en second argument.
const retouches = (etat, { dits: DITS }) => {
  document.querySelectorAll(".planche-etapes button").forEach((b) => (b.dataset.dit = DITS[b.dataset.va]));
  const NOMS = ["aujourdhui", "aujourdhui-jean", "a", "b"];

  for (const nom of NOMS) {
    const e = etat(nom);
    e.querySelectorAll("button, a").forEach((b) => {
      if (!b.closest('[data-atlas="feuille-absent"]')) b.dataset.dit = "La planche ne change que la feuille des absents.";
    });
    const fermer = [...e.querySelectorAll('[data-atlas="feuille-absent"] > button')].find((b) => b.textContent.trim() === "Fermer");
    fermer.dataset.dit = "Dans l’appli : referme la feuille. Chaque choix est déjà enregistré.";
    const refermer = e.querySelector('button[aria-label="Refermer"]');
    if (refermer) refermer.dataset.dit = "Dans l’appli : referme la feuille. Chaque choix est déjà enregistré.";
  }

  // AUJOURD'HUI : Jean au matin ouvre l'écran figé ; « Absent » le ramène.
  // Les autres moments disent ce que la piste ferait.
  const MOT = { present: "présent", matin: "absent le matin", apres_midi: "absent l’après-midi", journee: "absent toute la journée" };
  for (const nom of ["aujourdhui", "aujourdhui-jean"]) {
    etat(nom).querySelectorAll('[data-atlas="salarie-du-jour"]').forEach((ligne) => {
      const qui = ligne.querySelector(".text-\\[21px\\]").textContent.trim();
      ligne.querySelectorAll('[data-atlas="piste-quand"]').forEach((b) => {
        const q = b.dataset.quand;
        if (ligne.dataset.rang === "1" && nom === "aujourdhui" && q === "matin") b.dataset.va = "aujourdhui-jean";
        else if (ligne.dataset.rang === "1" && nom === "aujourdhui-jean" && q === "present") b.dataset.va = "aujourdhui";
        else if (b.getAttribute("aria-checked") === "true") b.dataset.dit = `${qui} est déjà ${MOT[q]}.`;
        else b.dataset.dit = `Dans l’appli : la piste glisse, et ${qui} est ${MOT[q]}.`;
      });
    });
  }

  // A ET B : la piste devient les deux cases ; « Pourquoi ? » est celui de
  // l'écran figé, caché tant que personne n'est coché ; les initiales prennent
  // l'ambre de l'écran figé quand il manque.
  const jean = etat("aujourdhui-jean").querySelector('[data-atlas="salarie-du-jour"][data-rang="1"]');
  const pourquoi = jean.querySelector('[data-atlas="choix-de-la-nature"]');
  const styleAbsent = jean.querySelector("span.rounded-full[aria-hidden]").getAttribute("style");
  const COCHE = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8.6l3.2 3.2L13 4.9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const caseDe = (q, mot) =>
    `<button type="button" aria-pressed="false" data-sa="${q}"><span class="sa-case" aria-hidden="true">${COCHE}</span><span>${mot}</span></button>`;
  for (const nom of ["a", "b"]) {
    etat(nom).querySelectorAll('[data-atlas="salarie-du-jour"]').forEach((ligne) => {
      const piste = ligne.querySelector('[data-atlas="piste-absent"]');
      piste.insertAdjacentHTML(
        "beforebegin",
        `<div class="sa-cases" role="group" aria-label="${piste.getAttribute("aria-label")}">${caseDe("matin", "Matin")}${caseDe("apres_midi", "Après-midi")}</div>`,
      );
      const motifs = pourquoi.cloneNode(true);
      motifs.hidden = true;
      piste.replaceWith(motifs);
      const initiales = ligne.querySelector("span.rounded-full[aria-hidden]");
      initiales.dataset.styleLa = initiales.getAttribute("style");
      initiales.dataset.styleAbsent = styleAbsent;
      if (nom === "b") {
        ligne.querySelector(".mb-3.flex").insertAdjacentHTML("beforeend", `<span class="sa-lu" aria-live="polite">Présent</span>`);
      }
    });
  }

  // Les étapes restent en haut pendant qu'on fait défiler.
  const ancienne = document.querySelector(".planche-etapes");
  const barre = document.createElement("nav");
  // `planche-tete` aussi : `parcourir.mjs` y cherche les étapes.
  barre.className = "planche-tete planche-etapes sa-nav";
  barre.setAttribute("aria-label", "Étapes");
  ["aujourdhui", "a", "b"].forEach((va) => barre.append(ancienne.querySelector(`button[data-va="${va}"]`)));
  ancienne.remove();
  document.querySelector(".planche-tete").after(barre);
};

// Les gestes, écoutés à la descente pour passer avant le script de la planche.
const SCRIPT = `
(() => {
  const PHRASES = ${JSON.stringify(PHRASES)};
  const LU = { matin: "Absent le matin", apres_midi: "Absent l’après-midi", journee: "Absent la journée" };
  const momentDe = (ligne) => {
    const m = ligne.querySelector('[data-sa="matin"]').getAttribute("aria-pressed") === "true";
    const a = ligne.querySelector('[data-sa="apres_midi"]').getAttribute("aria-pressed") === "true";
    return m && a ? "journee" : m ? "matin" : a ? "apres_midi" : null;
  };
  const peindreMotifs = (bloc, nature) => {
    bloc.querySelectorAll("[data-nature]").forEach((b) => {
      const oui = b.dataset.nature === nature;
      b.setAttribute("aria-pressed", String(oui));
      b.style.boxShadow = oui ? "inset 0 0 0 2px var(--atlas-rust, #2f3b2f)" : "inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12))";
    });
    const etiquette = bloc.querySelector("p");
    etiquette.style.fontWeight = nature ? "600" : "700";
    etiquette.style.color = nature ? "var(--atlas-inkSoft, #4a4a44)" : "var(--atlas-carteAmbreTexte, #806031)";
    let phrase = bloc.querySelector('[data-atlas="compte-de-la-nature"]');
    if (!nature) { phrase && phrase.remove(); return; }
    if (!phrase) {
      phrase = document.createElement("p");
      phrase.dataset.atlas = "compte-de-la-nature";
      phrase.className = "mt-2 px-0.5 text-[14px]";
      phrase.style.color = "var(--atlas-inkSoft, #4a4a44)";
      bloc.append(phrase);
    }
    phrase.textContent = PHRASES[nature];
  };
  document.addEventListener("click", (ev) => {
    const coche = ev.target.closest("[data-sa]");
    if (coche) {
      ev.stopPropagation();
      coche.setAttribute("aria-pressed", String(coche.getAttribute("aria-pressed") !== "true"));
      const ligne = coche.closest('[data-atlas="salarie-du-jour"]');
      const moment = momentDe(ligne);
      const motifs = ligne.querySelector('[data-atlas="choix-de-la-nature"]');
      if (!moment) peindreMotifs(motifs, null);
      motifs.hidden = !moment;
      const initiales = ligne.querySelector("span.rounded-full[aria-hidden]");
      initiales.setAttribute("style", moment ? initiales.dataset.styleAbsent : initiales.dataset.styleLa);
      const lu = ligne.querySelector(".sa-lu");
      if (lu) { lu.textContent = moment ? LU[moment] : "Présent"; lu.classList.toggle("sa-absent", Boolean(moment)); }
      return;
    }
    const motif = ev.target.closest("[data-nature]");
    if (motif) {
      ev.stopPropagation();
      const deja = motif.getAttribute("aria-pressed") === "true";
      peindreMotifs(motif.closest('[data-atlas="choix-de-la-nature"]'), deja ? null : motif.dataset.nature);
    }
  }, true);
})();
`;

const css =
  enHauteurStable(readFileSync(`${S}/css.txt`, "utf8")) +
  `
.planche-tete.sa-nav{position:sticky;top:0;z-index:80;display:flex;gap:8px;padding:10px 22px 11px;background:var(--atlas-cream,#f5f3ee);
  border-bottom:1px solid var(--atlas-line,rgba(28,28,26,.12))}
.planche-tete.sa-nav button{min-height:36px}
.planche-tete{border-bottom:0}
/* Les cases de la pose, au même dessin : le filet d'or au repos, l'or épaissi une fois touchée. */
.sa-cases{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.sa-cases button{display:flex;align-items:center;gap:10px;min-height:48px;padding:0 12px;border:0;border-radius:9px;
  background:var(--atlas-card,#faf9f5);box-shadow:inset 0 0 0 1.5px var(--atlas-or,#B98B47);
  font:inherit;font-size:16px;text-align:left;color:var(--atlas-inkSoft,#4a4a44);cursor:pointer;-webkit-tap-highlight-color:transparent;
  transition:box-shadow 180ms ease-out,background-color 180ms ease-out,color 180ms ease-out}
.sa-case{display:flex;align-items:center;justify-content:center;flex:none;width:20px;height:20px;border-radius:5px;
  box-shadow:inset 0 0 0 1.5px var(--atlas-line,rgba(28,28,26,.12));color:transparent;transition:background-color 180ms ease-out,box-shadow 180ms ease-out}
.sa-case svg{display:block}
.sa-cases button[aria-pressed="true"]{background:color-mix(in srgb,var(--atlas-or,#B98B47) 10%,var(--atlas-card,#faf9f5));
  box-shadow:inset 0 0 0 2.5px var(--atlas-or,#B98B47);color:var(--atlas-ink,#1c1c1a);font-weight:600}
.sa-cases button[aria-pressed="true"] .sa-case{background:var(--atlas-or,#B98B47);box-shadow:none;color:var(--atlas-card,#faf9f5)}
.sa-cases button:focus-visible{outline:2px solid var(--atlas-or,#B98B47);outline-offset:2px}
/* B : ce qui est retenu, à droite du nom ; l'encre quand il manque, l'encre douce quand il est là. */
.sa-lu{flex:none;font-size:14px;color:var(--atlas-inkSoft,#4a4a44)}
.sa-lu.sa-absent{color:var(--atlas-ink,#1c1c1a);font-weight:600}
@media (prefers-reduced-motion:reduce){.sa-cases button,.sa-case{transition:none}}
`;

const taille = await composer({
  css,
  etats,
  etapes: ETAPES,
  titre: "Salarié absent, en cases dorées",
  surtitre: "Planche, le vrai écran",
  retouches,
  donnees: { dits: DITS },
  scriptEnPlus: SCRIPT,
  sortie: SORTIE,
});
console.log("écrit", SORTIE, taille);
