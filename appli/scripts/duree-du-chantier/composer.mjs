// Compose « La durée du chantier » sur le VRAI formulaire « Poser » du
// planning, figé par `figer.mjs` (`CLAUDE.md` §3 bis, 2 quinquies). Sa demande
// du 7 décembre 2026 : les utilisateurs touchent Matin puis Après-midi pour
// faire la journée ; il veut « Durée du chantier » au-dessus, un choix qu'on
// comprend, et Annuler et Poser mieux placés, « plus professionnel ».
//
// Trois états, le même écran : Aujourd'hui (rien ne change), A (un seul choix
// parmi trois, sur une piste), B (deux moitiés : matin, après-midi, ou les
// deux, qui font la journée). Seul le bas du formulaire change ; le reste est
// l'écran tel que l'appli le peint. Usage :
//   node appli/scripts/duree-du-chantier/composer.mjs <dossier de figer.mjs> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { enHauteurStable } from "../_hauteur-stable.mjs";

const [S, SORTIE] = process.argv.slice(2);
const formulaire = JSON.parse(readFileSync(`${S}/formulaire.json`, "utf8"));

const etats = [
  { nom: "aujourdhui", corps: formulaire },
  { nom: "a", corps: formulaire },
  { nom: "b", corps: formulaire },
].map((e) => ({ ...e, corps: { ...e.corps, html: enHauteurStable(e.corps.html) } }));

const ETAPES = [
  { va: "aujourdhui", mot: "Aujourd’hui" },
  { va: "a", mot: "A" },
  { va: "b", mot: "B" },
];

const retouches = (etat) => {
  const DITS = {
    aujourdhui: "Votre écran tel qu’il est.",
    a: "Matin, après-midi ou journée : un seul à la fois.",
    b: "Matin, après-midi, ou les deux : les deux font la journée.",
  };
  document.querySelectorAll(".planche-etapes button").forEach((b) => (b.dataset.dit = DITS[b.dataset.va]));

  for (const nom of ["aujourdhui", "a", "b"]) {
    const e = etat(nom);
    // Le tiroir « À poser sur… » vient du client sans date de la base de
    // démonstration ; sa capture n'en a pas, et il couvrait les deux boutons.
    e.querySelector('[data-atlas="tiroir-planning"]')?.remove();
    // Ce qui n'est pas le bas du formulaire ne bouge pas : on le dit.
    e.querySelectorAll("button, a").forEach((b) => {
      if (b.closest('[data-atlas="carte-jour"]') && b.matches('[data-atlas="quand-poser"], [data-atlas="annuler-ajout"], [data-atlas="poser-le-client"]')) return;
      b.dataset.dit = "La planche ne change que la durée et les deux boutons du bas.";
    });
  }

  // AUJOURD'HUI : ses trois mots se touchent comme dans l'appli, un seul retenu.
  const auj = etat("aujourdhui");
  auj.querySelectorAll('[data-atlas="quand-poser"]').forEach((b) => (b.dataset.moment = "aujourdhui"));
  auj.querySelector('[data-atlas="annuler-ajout"]').dataset.dit = "Dans l’appli : referme, rien n’est posé.";
  auj.querySelector('[data-atlas="poser-le-client"]').classList.add("dc-poser-auj");

  // A ET B : le bas du formulaire, réécrit ; les repères des suites restent.
  const bas = (modele) => {
    const piste =
      modele === "trois"
        ? `<div class="dc-piste dc-trois" data-modele="trois" role="radiogroup" aria-label="Durée du chantier">` +
          `<span class="dc-curseur" aria-hidden="true"></span>` +
          `<button type="button" role="radio" aria-checked="true" data-dc="matin" data-atlas="quand-poser" data-quand="matin">Matin</button>` +
          `<button type="button" role="radio" aria-checked="false" data-dc="apres_midi" data-atlas="quand-poser" data-quand="apres_midi">Après-midi</button>` +
          `<button type="button" role="radio" aria-checked="false" data-dc="journee" data-atlas="quand-poser" data-quand="journee">Journée</button></div>`
        : `<div class="dc-piste dc-deux" data-modele="deux" role="group" aria-label="Durée du chantier">` +
          `<span class="dc-curseur" aria-hidden="true"></span>` +
          `<button type="button" aria-pressed="false" data-dc="matin" data-atlas="quand-poser" data-quand="matin">Matin</button>` +
          `<button type="button" aria-pressed="false" data-dc="apres_midi" data-atlas="quand-poser" data-quand="apres_midi">Après-midi</button></div>`;
    return (
      `<div class="dc-duree"><div class="dc-tete"><span class="dc-titre">Durée du chantier</span>` +
      `<span class="dc-valeur" aria-live="polite"></span></div>${piste}</div>` +
      `<div class="dc-actions">` +
      `<button type="button" class="dc-annuler" data-atlas="annuler-ajout" data-dit="Dans l’appli : referme, rien n’est posé.">Annuler</button>` +
      `<button type="button" class="dc-poser" data-atlas="poser-le-client">Poser</button></div>`
    );
  };
  for (const [nom, modele] of [["a", "trois"], ["b", "deux"]]) {
    const e = etat(nom);
    const moments = e.querySelector('[data-atlas="quand-poser"]').parentElement;
    const annuler = e.querySelector('[data-atlas="annuler-ajout"]').parentElement;
    const poser = e.querySelector('[data-atlas="poser-le-client"]').parentElement;
    moments.insertAdjacentHTML("beforebegin", bas(modele));
    [moments, annuler, poser].forEach((n) => n.remove());
  }
};

// Les gestes de la piste et de « Poser » : écrits ici, avant le script de la
// planche, et écoutés à la descente pour passer avant lui. La piste arrête le
// geste (rien d'autre ne doit répondre) ; « Poser » le laisse filer jusqu'à la
// bulle de la planche.
const SCRIPT_DUREE = `
(() => {
  const VALEUR = { matin: "Une demi-journée", apres_midi: "Une demi-journée", journee: "Une journée" };
  const QUAND = { matin: "une demi-journée, le matin", apres_midi: "une demi-journée, l’après-midi", journee: "toute la journée" };
  const momentDe = (piste) => {
    if (piste.dataset.modele === "trois") return piste.querySelector('[aria-checked="true"]')?.dataset.dc ?? null;
    const m = piste.querySelector('[data-dc="matin"]').getAttribute("aria-pressed") === "true";
    const a = piste.querySelector('[data-dc="apres_midi"]').getAttribute("aria-pressed") === "true";
    return m && a ? "journee" : m ? "matin" : a ? "apres_midi" : null;
  };
  const peindre = (piste) => {
    const allumes = [...piste.querySelectorAll("[data-dc]")].filter((b) => b.getAttribute("aria-checked") === "true" || b.getAttribute("aria-pressed") === "true");
    const curseur = piste.querySelector(".dc-curseur");
    if (allumes.length === 0) curseur.style.opacity = "0";
    else {
      const g = allumes[0].offsetLeft;
      const dernier = allumes[allumes.length - 1];
      curseur.style.opacity = "1";
      curseur.style.transform = "translateX(" + g + "px)";
      curseur.style.width = dernier.offsetLeft + dernier.offsetWidth - g + "px";
    }
    const moment = momentDe(piste);
    piste.classList.toggle("dc-entiere", piste.dataset.modele === "deux" && moment === "journee");
    const etat = piste.closest("[data-planche]");
    const valeur = etat.querySelector(".dc-valeur");
    valeur.textContent = moment ? VALEUR[moment] : "À choisir";
    valeur.classList.toggle("dc-vide", !moment);
    etat.querySelector(".dc-poser").classList.toggle("dc-pret", Boolean(moment));
  };
  const peindreTout = () => document.querySelectorAll("[data-planche]:not([hidden]) .dc-piste").forEach(peindre);
  // L'état s'ouvre sur la carte du jour, comme sa capture : le calendrier au-dessus reste là.
  const caler = () => {
    const carte = document.querySelector('[data-planche]:not([hidden]) [data-atlas="carte-jour"]');
    const tete = document.querySelector(".planche-tete");
    const poser = document.querySelector('[data-planche]:not([hidden]) [data-atlas="poser-le-client"]');
    const barre = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--atlas-barre")) || 48;
    if (!carte || !poser) return;
    // La carte en haut ; mais si « Poser » tombait sous la barre de l'appli, on monte jusqu'à lui.
    const haut = carte.getBoundingClientRect().top + window.scrollY - tete.offsetHeight - 6;
    const bas = poser.getBoundingClientRect().bottom + window.scrollY - (window.innerHeight - barre - 14);
    window.scrollTo(0, Math.max(haut, bas));
  };
  const momentDAujourdhui = () => {
    const b = document.querySelector('[data-planche="aujourdhui"] [data-moment][aria-pressed="true"]');
    return b ? b.dataset.quand : null;
  };
  document.addEventListener("click", (ev) => {
    const motDuJour = ev.target.closest("[data-moment]");
    if (motDuJour) {
      ev.stopPropagation();
      motDuJour.parentElement.querySelectorAll("[data-moment]").forEach((b) => {
        const oui = b === motDuJour;
        b.setAttribute("aria-pressed", String(oui));
        b.style.color = oui ? "var(--atlas-ink, #1c1c1a)" : "var(--atlas-or, #B98B47)";
        b.style.textDecorationLine = oui ? "underline" : "none";
      });
      return;
    }
    const b = ev.target.closest("[data-dc]");
    if (b) {
      ev.stopPropagation();
      const piste = b.closest(".dc-piste");
      if (piste.dataset.modele === "trois") piste.querySelectorAll("[data-dc]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      else b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
      peindre(piste);
      return;
    }
    // « Poser » dit ce qu'il poserait : la phrase passe par la bulle de la
    // planche, une seule minuterie, sans quoi deux bulles se coupent.
    const poser = ev.target.closest(".dc-poser, .dc-poser-auj");
    if (poser) {
      const piste = poser.closest("[data-planche]").querySelector(".dc-piste");
      const moment = piste ? momentDe(piste) : momentDAujourdhui();
      poser.dataset.dit = moment ? "Dans l’appli : Mme Lefort est posée le mardi 15 décembre, " + QUAND[moment] + "." : "Rien n’est posé : touchez le matin, l’après-midi, ou les deux.";
      return;
    }
    if (ev.target.closest(".planche-etapes button")) setTimeout(() => { peindreTout(); caler(); }, 30);
  }, true);
  window.addEventListener("load", () => setTimeout(() => { peindreTout(); caler(); }, 60));
  window.addEventListener("resize", peindreTout);
})();
`;

const css =
  enHauteurStable(readFileSync(`${S}/css.txt`, "utf8")) +
  `
.planche-tete{position:sticky;top:0;z-index:80}
.dc-duree{margin-top:20px}
.dc-tete{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:8px}
.dc-titre{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--atlas-inkSoft,#4a4a44)}
.dc-valeur{font-size:14px;color:var(--atlas-ink,#1c1c1a)}
.dc-valeur.dc-vide{color:var(--atlas-inkSoft,#4a4a44)}
.dc-piste{position:relative;display:grid;padding:3px;border-radius:11px;background:var(--atlas-rustTint,#ece9e1)}
.dc-trois{grid-template-columns:repeat(3,1fr)}
.dc-deux{grid-template-columns:repeat(2,1fr)}
.dc-curseur{position:absolute;top:3px;bottom:3px;left:0;width:0;border-radius:8px;background:var(--atlas-ink,#1c1c1a);
  box-shadow:0 1px 2px rgba(28,28,26,.12),0 3px 10px rgba(28,28,26,.10);
  transition:transform 280ms cubic-bezier(.16,1,.3,1),width 280ms cubic-bezier(.16,1,.3,1),opacity 160ms ease}
.dc-piste button{position:relative;z-index:1;min-height:42px;border:0;background:none;font:inherit;font-size:15px;color:var(--atlas-inkSoft,#4a4a44);
  cursor:pointer;-webkit-tap-highlight-color:transparent;transition:color 160ms ease}
.dc-piste button[aria-checked="true"],.dc-piste button[aria-pressed="true"]{color:var(--atlas-cream,#f5f3ee);font-weight:600}
.dc-piste button:focus-visible,.dc-actions button:focus-visible{outline:2px solid var(--atlas-or,#B98B47);outline-offset:2px;border-radius:8px}
.dc-actions{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:20px;padding-top:14px;
  border-top:1px solid var(--atlas-line,rgba(28,28,26,.12))}
.dc-annuler{min-height:44px;padding:0 4px;border:0;background:none;font:inherit;font-size:15px;color:var(--atlas-inkSoft,#4a4a44);cursor:pointer;-webkit-tap-highlight-color:transparent}
.dc-poser{min-height:44px;min-width:124px;padding:0 26px;border-radius:999px;border:1px solid var(--atlas-line,rgba(28,28,26,.12));background:var(--atlas-card,#faf9f5);
  font:inherit;font-size:15px;font-weight:600;color:var(--atlas-muted,#8a8578);cursor:pointer;-webkit-tap-highlight-color:transparent;
  transition:background-color 200ms ease,color 200ms ease,border-color 200ms ease}
.dc-poser.dc-pret{border-color:var(--atlas-plein,#7d9a6d);background:var(--atlas-plein,#7d9a6d);color:var(--atlas-card,#faf9f5)}
.dc-deux::after{content:"";position:absolute;z-index:2;left:50%;top:13px;bottom:13px;width:1px;background:var(--atlas-cream,#f5f3ee);opacity:0;transition:opacity 200ms ease}
.dc-deux.dc-entiere::after{opacity:.35}
@media (prefers-reduced-motion:reduce){.dc-curseur,.dc-poser,.dc-piste button{transition:none}}
`;

const taille = await composer({
  css,
  etats,
  etapes: ETAPES,
  titre: "La durée du chantier",
  surtitre: "Planche, le vrai écran",
  retouches,
  scriptEnPlus: SCRIPT_DUREE,
  sortie: SORTIE,
});
console.log("écrit", SORTIE, taille);
