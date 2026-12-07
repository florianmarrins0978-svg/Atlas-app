// Compose « La durée, sans noir » sur le VRAI formulaire « Poser » du planning,
// figé par `../duree-et-salaries/figer.mjs` (`CLAUDE.md` §3 bis, 2 quinquies).
//
// Son choix du 7 décembre 2026 sur « La durée et les salariés » : *« Je garde
// la B pour la durée […] par contre pour la durée je veux pas les boutons
// noirs, propose autre chose qui va avec le style de l'appli »*. La B reste
// donc ce qu'elle est (deux moitiés, les deux font la journée, aucun choix
// d'office, « Durée du chantier » au-dessus, Annuler et Poser sur une ligne) ;
// seule sa peinture change, et chacune reprend un dessin que l'appli emploie
// déjà :
//
//   CASES  : deux cases taillées comme les champs du dessus (9 px d'arrondi,
//            48 px, le filet de la charte), une coche carrée à gauche ;
//   EN OR  : la même piste, et la moitié prise se remplit d'or pâle ; les deux
//            prises ne font plus qu'une bande, la journée ;
//   MOTS   : la grammaire des salariés qu'il a gardée (sa A) : « + Matin »
//            en or, le moment pris en encre avec la coche d'or.
//
// Aucune couleur écrite en clair : l'or, l'encre, la carte et le filet sont
// les jetons de la charte (`CLAUDE.md` §3), et l'or ne porte jamais seul un
// mot qu'on doit lire : le moment pris passe en encre. Usage :
//   node appli/scripts/duree-sans-noir/composer.mjs <dossier de figer.mjs> <sortie.html> [--dorees]
// `--dorees` rend la planche suivante (7 décembre 2026) : il a pris les cases,
// et les veut entourées d'or, l'or plus épais une fois touchées.
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { enHauteurStable } from "../_hauteur-stable.mjs";

const [S, SORTIE, MODE] = process.argv.slice(2);
const formulaire = JSON.parse(readFileSync(`${S}/formulaire.json`, "utf8"));
const DOREES = MODE === "--dorees";
const PLAN = DOREES
  ? {
      titre: "La durée, cases dorées",
      etapes: [
        { va: "aujourdhui", mot: "Aujourd’hui" },
        { va: "cases", mot: "Avant" },
        { va: "dorees", mot: "Dorées" },
      ],
      dits: {
        aujourdhui: "Votre écran tel qu’il est.",
        cases: "Les cases de la planche d’avant.",
        dorees: "Entourées d’or, l’or plus épais une fois touchées.",
      },
    }
  : {
      titre: "La durée, sans noir",
      etapes: [
        { va: "aujourdhui", mot: "Aujourd’hui" },
        { va: "cases", mot: "Cases" },
        { va: "or", mot: "En or" },
        { va: "mots", mot: "Mots" },
      ],
      dits: {
        aujourdhui: "Votre écran tel qu’il est.",
        cases: "Deux cases, comme les champs du dessus.",
        or: "La même piste, en or.",
        mots: "Comme les prénoms des salariés.",
      },
    };
const VARIANTES = PLAN.etapes.map((e) => e.va).filter((v) => v !== "aujourdhui");
const etats = ["aujourdhui", ...VARIANTES].map((nom) => ({
  nom,
  corps: { ...formulaire, html: enHauteurStable(formulaire.html) },
}));

// Jouée dans la page : elle ne voit rien de ce fichier, d'où son plan en second argument.
const retouches = (etat, { etapes: ETAPES, dits: DITS }) => {
  const VARIANTES = ETAPES.map((e) => e.va).filter((v) => v !== "aujourdhui");
  document.querySelectorAll(".planche-etapes button").forEach((b) => (b.dataset.dit = DITS[b.dataset.va]));

  for (const nom of ["aujourdhui", ...VARIANTES]) {
    const e = etat(nom);
    // Le tiroir « À poser sur… » vient du client sans date de la base de
    // démonstration ; sa capture n'en a pas, et il couvrait les deux boutons.
    e.querySelector('[data-atlas="tiroir-planning"]')?.remove();
    e.querySelectorAll("button, a").forEach((b) => {
      if (b.closest('[data-atlas="carte-jour"]') && b.matches('[data-atlas="quand-poser"], [data-atlas="annuler-ajout"], [data-atlas="poser-le-client"]')) return;
      b.dataset.dit = "La planche ne change que la couleur de la durée.";
    });
  }

  // AUJOURD'HUI : ses trois mots se touchent comme dans l'appli, un seul retenu.
  const auj = etat("aujourdhui");
  auj.querySelectorAll('[data-atlas="quand-poser"]').forEach((b) => (b.dataset.moment = "aujourdhui"));
  auj.querySelector('[data-atlas="annuler-ajout"]').dataset.dit = "Dans l’appli : referme, rien n’est posé.";
  auj.querySelector('[data-atlas="poser-le-client"]').classList.add("dn-poser-auj");

  // LES TROIS : le bas de la B, le même ; seule la classe du choix change.
  // Les repères des suites restent (`quand-poser`, `data-quand`, `aria-pressed`).
  const COCHE = `<svg class="dn-coche" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8.6l3.2 3.2L13 4.9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const moitie = (quand, mot, variante) =>
    `<button type="button" aria-pressed="false" data-dn="${quand}" data-atlas="quand-poser" data-quand="${quand}">` +
    (variante === "cases" || variante === "dorees" ? `<span class="dn-case" aria-hidden="true">${COCHE}</span>` : "") +
    (variante === "mots" ? `<span class="dn-signe" aria-hidden="true"><span class="dn-plus">+</span>${COCHE}</span>` : "") +
    `<span>${mot}</span></button>`;
  for (const variante of VARIANTES) {
    const e = etat(variante);
    const moments = e.querySelector('[data-atlas="quand-poser"]').parentElement;
    const annuler = e.querySelector('[data-atlas="annuler-ajout"]').parentElement;
    const poser = e.querySelector('[data-atlas="poser-le-client"]').parentElement;
    moments.insertAdjacentHTML(
      "beforebegin",
      `<div class="dn-duree"><div class="dn-tete"><span class="dn-titre">Durée du chantier</span>` +
        `<span class="dn-valeur dn-vide" aria-live="polite">À choisir</span></div>` +
        `<div class="dn-choix dn-${variante === "dorees" ? "cases dn-dorees" : variante}" role="group" aria-label="Durée du chantier">` +
        moitie("matin", "Matin", variante) +
        moitie("apres_midi", "Après-midi", variante) +
        `</div></div>` +
        `<div class="dn-actions">` +
        `<button type="button" class="dn-annuler" data-atlas="annuler-ajout" data-dit="Dans l’appli : referme, rien n’est posé.">Annuler</button>` +
        `<button type="button" class="dn-poser" data-atlas="poser-le-client">Poser</button></div>`,
    );
    [moments, annuler, poser].forEach((n) => n.remove());
  }

  // Les étapes restent en haut pendant qu'on fait défiler.
  const ancienne = document.querySelector(".planche-etapes");
  const barre = document.createElement("nav");
  barre.className = "planche-etapes dn-nav";
  barre.setAttribute("aria-label", "Étapes");
  ETAPES.forEach(({ va }) => barre.append(ancienne.querySelector(`button[data-va="${va}"]`)));
  ancienne.remove();
  document.querySelector(".planche-tete").after(barre);
};

// Les gestes : écoutés à la descente pour passer avant le script de la
// planche. Une moitié arrête le geste ; « Poser » le laisse filer jusqu'à la
// bulle de la planche, une seule minuterie.
const SCRIPT = `
(() => {
  const VALEUR = { matin: "Une demi-journée", apres_midi: "Une demi-journée", journee: "Une journée" };
  const QUAND = { matin: "une demi-journée, le matin", apres_midi: "une demi-journée, l’après-midi", journee: "toute la journée" };
  const pris = (choix, q) => choix.querySelector('[data-dn="' + q + '"]').getAttribute("aria-pressed") === "true";
  const momentDe = (choix) => {
    const m = pris(choix, "matin"), a = pris(choix, "apres_midi");
    return m && a ? "journee" : m ? "matin" : a ? "apres_midi" : null;
  };
  const peindre = (choix) => {
    const moment = momentDe(choix);
    choix.classList.toggle("dn-entiere", moment === "journee");
    const etat = choix.closest("[data-planche]");
    const valeur = etat.querySelector(".dn-valeur");
    valeur.textContent = moment ? VALEUR[moment] : "À choisir";
    valeur.classList.toggle("dn-vide", !moment);
    etat.querySelector(".dn-poser").classList.toggle("dn-pret", Boolean(moment));
  };
  const caler = () => {
    const carte = document.querySelector('[data-planche]:not([hidden]) [data-atlas="carte-jour"]');
    const tete = document.querySelector(".dn-nav");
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
    const b = ev.target.closest("[data-dn]");
    if (b) {
      ev.stopPropagation();
      b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
      peindre(b.closest(".dn-choix"));
      return;
    }
    const poser = ev.target.closest(".dn-poser, .dn-poser-auj");
    if (poser) {
      const choix = poser.closest("[data-planche]").querySelector(".dn-choix");
      const moment = choix ? momentDe(choix) : momentDAujourdhui();
      poser.dataset.dit = moment ? "Dans l’appli : Mme Lefort est posée le mardi 15 décembre, " + QUAND[moment] + "." : "Rien n’est posé : touchez le matin, l’après-midi, ou les deux.";
      return;
    }
    if (ev.target.closest(".planche-etapes button")) setTimeout(caler, 30);
  }, true);
  window.addEventListener("load", () => setTimeout(caler, 60));
})();
`;

// L'or pâle se mêle à la carte de la charte : sur Nuit et Sylve, la carte est
// sombre, et le mélange reste un or sombre sous une encre claire.
const voileOr = (p) => `color-mix(in srgb, var(--atlas-or, #B98B47) ${p}%, var(--atlas-card, #faf9f5))`;
const css =
  enHauteurStable(readFileSync(`${S}/css.txt`, "utf8")) +
  `
.dn-nav{position:sticky;top:0;z-index:80;display:flex;gap:8px;padding:10px 22px 11px;background:var(--atlas-cream,#f5f3ee);
  border-bottom:1px solid var(--atlas-line,rgba(28,28,26,.12))}
.dn-nav button{min-height:36px}
.planche-tete{border-bottom:0}
.dn-duree{margin-top:20px}
.dn-tete{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:8px}
.dn-titre{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--atlas-inkSoft,#4a4a44)}
.dn-valeur{font-size:14px;color:var(--atlas-ink,#1c1c1a)}
.dn-valeur.dn-vide{color:var(--atlas-inkSoft,#4a4a44)}
.dn-choix button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.dn-coche{display:block}
.dn-choix button:focus-visible,.dn-actions button:focus-visible{outline:2px solid var(--atlas-or,#B98B47);outline-offset:2px}

/* CASES : la taille, l'arrondi et le filet des champs du dessus. */
.dn-cases{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.dn-cases button{display:flex;align-items:center;gap:10px;min-height:48px;padding:0 12px;border:0;border-radius:9px;
  background:var(--atlas-card,#faf9f5);box-shadow:inset 0 0 0 1px var(--atlas-line,rgba(28,28,26,.12));
  font-size:16px;color:var(--atlas-inkSoft,#4a4a44);transition:box-shadow 180ms ease,background-color 180ms ease,color 180ms ease}
.dn-case{display:flex;align-items:center;justify-content:center;flex:none;width:20px;height:20px;border-radius:5px;
  box-shadow:inset 0 0 0 1.5px var(--atlas-line,rgba(28,28,26,.12));color:transparent;transition:background-color 180ms ease,box-shadow 180ms ease,color 180ms ease}
.dn-cases button[aria-pressed="true"]{background:${voileOr(10)};box-shadow:inset 0 0 0 1.5px var(--atlas-or,#B98B47);color:var(--atlas-ink,#1c1c1a);font-weight:600}
.dn-cases button[aria-pressed="true"] .dn-case{background:var(--atlas-or,#B98B47);box-shadow:none;color:var(--atlas-card,#faf9f5)}
.dn-cases button:focus-visible{border-radius:9px}

/* DORÉES : les mêmes cases, le filet passe à l'or ; touchée, l'or s'épaissit. */
.dn-dorees button{box-shadow:inset 0 0 0 1.5px var(--atlas-or,#B98B47)}
.dn-dorees button[aria-pressed="true"]{box-shadow:inset 0 0 0 2.5px var(--atlas-or,#B98B47)}

/* EN OR : la piste de la B, l'or pâle à la place de l'encre. */
.dn-or{display:grid;grid-template-columns:1fr 1fr;padding:3px;border-radius:11px;background:var(--atlas-rustTint,#ece9e1)}
.dn-or button{min-height:42px;border:0;border-radius:8px;background:none;font-size:15px;color:var(--atlas-inkSoft,#4a4a44);
  transition:background-color 220ms ease,border-radius 220ms ease,color 160ms ease}
.dn-or button[aria-pressed="true"]{background:${voileOr(34)};color:var(--atlas-ink,#1c1c1a);font-weight:600}
.dn-or.dn-entiere button:first-child{border-radius:8px 0 0 8px}
.dn-or.dn-entiere button:last-child{border-radius:0 8px 8px 0}
.dn-or button:focus-visible{border-radius:8px}

/* MOTS : la grammaire des salariés qu'il a gardée. */
.dn-mots{display:flex;flex-wrap:wrap;column-gap:26px}
.dn-mots button{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0;border:0;background:none;
  font-size:16px;font-weight:600;color:var(--atlas-or,#B98B47)}
.dn-signe{display:inline-flex;align-items:center;justify-content:center;width:15px}
.dn-plus{font-size:18px;line-height:1}
.dn-mots .dn-coche{display:none;color:var(--atlas-or,#B98B47)}
.dn-mots button[aria-pressed="true"]{color:var(--atlas-ink,#1c1c1a)}
.dn-mots button[aria-pressed="true"] .dn-plus{display:none}
.dn-mots button[aria-pressed="true"] .dn-coche{display:block}
.dn-mots button:focus-visible{border-radius:6px}

.dn-actions{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:20px;padding-top:14px;
  border-top:1px solid var(--atlas-line,rgba(28,28,26,.12))}
.dn-annuler{min-height:44px;padding:0 4px;border:0;background:none;font:inherit;font-size:15px;color:var(--atlas-inkSoft,#4a4a44);cursor:pointer;-webkit-tap-highlight-color:transparent}
.dn-poser{min-height:44px;min-width:124px;padding:0 26px;border-radius:999px;border:1px solid var(--atlas-line,rgba(28,28,26,.12));background:var(--atlas-card,#faf9f5);
  font:inherit;font-size:15px;font-weight:600;color:var(--atlas-muted,#8a8578);cursor:pointer;-webkit-tap-highlight-color:transparent;
  transition:background-color 200ms ease,color 200ms ease,border-color 200ms ease}
.dn-poser.dn-pret{border-color:var(--atlas-plein,#7d9a6d);background:var(--atlas-plein,#7d9a6d);color:var(--atlas-card,#faf9f5)}
@media (prefers-reduced-motion:reduce){.dn-choix button,.dn-case,.dn-poser{transition:none}}
`;

const taille = await composer({
  css,
  etats,
  etapes: PLAN.etapes,
  titre: PLAN.titre,
  surtitre: "Planche, le vrai écran",
  retouches,
  donnees: { etapes: PLAN.etapes, dits: PLAN.dits },
  scriptEnPlus: SCRIPT,
  sortie: SORTIE,
});
console.log("écrit", SORTIE, taille);
