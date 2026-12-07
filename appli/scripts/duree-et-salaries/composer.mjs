// Compose « La durée et les salariés » sur le VRAI planning, figé par
// `figer.mjs` et `figer-salaries.mjs` (`CLAUDE.md` §3 bis, 2 quinquies). Ses
// deux demandes du 7 décembre 2026, captures à l'appui, sur la même planche
// pour essayer les deux d'un coup :
//
// LA DURÉE. Les utilisateurs touchent Matin puis Après-midi pour faire la
// journée ; il veut « Durée du chantier » au-dessus, un choix qu'on comprend,
// et Annuler et Poser mieux placés, « plus professionnel ». Aujourd'hui, A (un
// seul choix parmi trois, sur une piste), B (deux moitiés : matin,
// après-midi, ou les deux, qui font la journée).
//
// LES SALARIÉS. « Fermer », à droite, ne se voit pas, et les gens veulent
// toucher un prénom et que ça s'ajoute tout seul. Aujourd'hui (le vrai geste,
// rejoué), A (« Valider », bien visible), B (un prénom touché s'ajoute, et la
// liste se referme seule).
//
// Seul ce qui est proposé change ; le reste est l'écran tel que l'appli le
// peint. Usage :
//   node appli/scripts/duree-et-salaries/composer.mjs <dossier des deux figer> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { enHauteurStable } from "../_hauteur-stable.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}.json`, "utf8"));
const formulaire = lire("formulaire");
const salaries = lire("salaries-ferme");

// Les deux derniers ne se montrent pas : la liste ouverte et la ligne
// refermée sur Jean y sont prises telles que l'appli les peint, puis retirées.
const etats = [
  { nom: "aujourdhui", corps: formulaire },
  { nom: "a", corps: formulaire },
  { nom: "b", corps: formulaire },
  { nom: "s-aujourdhui", corps: salaries },
  { nom: "s-a", corps: salaries },
  { nom: "s-b", corps: salaries },
  { nom: "modele-ouvert", corps: lire("salaries-ouvert") },
  { nom: "modele-jean", corps: lire("salaries-jean") },
].map((e) => ({ ...e, corps: { ...e.corps, html: enHauteurStable(e.corps.html) } }));

const ETAPES = [
  { va: "aujourdhui", mot: "Aujourd’hui" },
  { va: "a", mot: "A" },
  { va: "b", mot: "B" },
  { va: "s-aujourdhui", mot: "Aujourd’hui" },
  { va: "s-a", mot: "A" },
  { va: "s-b", mot: "B" },
];

const retouches = (etat) => {
  const DITS = {
    aujourdhui: "Votre écran tel qu’il est.",
    a: "Un seul choix parmi les trois.",
    b: "Les deux moitiés font la journée.",
    "s-aujourdhui": "Votre écran tel qu’il est.",
    "s-a": "Touchez les prénoms, puis Valider.",
    "s-b": "Touchez un prénom : il s’ajoute.",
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

  // LES SALARIÉS : la vraie liste et la vraie ligne refermée servent de
  // modèles ; le script de la planche les recopie au fil des gestes.
  const choisirVrai = etat("modele-ouvert").querySelector('[data-atlas="demi"][data-bloc="matin"] [data-atlas="choisir"]');
  const pleinVrai = etat("modele-jean").querySelector('[data-atlas="demi"][data-bloc="matin"] [data-atlas="equipe"][data-vide="0"]');
  const gens = [...choisirVrai.querySelectorAll("[data-choix]")].map((b) => ({ rang: b.dataset.choix, nom: b.textContent.trim() }));
  for (const nom of ["s-aujourdhui", "s-a", "s-b"]) {
    const e = etat(nom);
    e.querySelector('[data-atlas="tiroir-planning"]')?.remove();
    e.querySelectorAll("button, a").forEach((b) => {
      if (!b.matches('[data-atlas="equipe"]')) b.dataset.dit = "La planche ne change que le choix des salariés.";
    });
    const modeles = document.createElement("div");
    modeles.className = "sa-modeles";
    modeles.hidden = true;
    modeles.append(choisirVrai.cloneNode(true), pleinVrai.cloneNode(true), e.querySelector('[data-atlas="equipe"][data-vide="1"]').cloneNode(true));
    e.append(modeles);
    e.dataset.mode = nom.slice(2);
    e.dataset.gens = JSON.stringify(gens);
  }
  etat("modele-ouvert").remove();
  etat("modele-jean").remove();

  // Deux sujets, deux rangées d'étapes, qui restent en haut pendant qu'on fait
  // défiler : on passe de l'un à l'autre sans remonter la page.
  const ancienne = document.querySelector(".planche-etapes");
  const barre = document.createElement("nav");
  barre.className = "planche-etapes dc-nav";
  barre.setAttribute("aria-label", "Étapes");
  const rangee = (mot, vas) => {
    const g = document.createElement("div");
    g.className = "dc-groupe";
    g.innerHTML = `<span class="dc-groupe-mot">${mot}</span>`;
    vas.forEach((v) => g.append(ancienne.querySelector(`button[data-va="${v}"]`)));
    return g;
  };
  barre.append(rangee("La durée", ["aujourdhui", "a", "b"]), rangee("Les salariés", ["s-aujourdhui", "s-a", "s-b"]));
  ancienne.remove();
  document.querySelector(".planche-tete").after(barre);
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
    const tete = document.querySelector(".dc-nav");
    const poser = document.querySelector('[data-planche]:not([hidden]) [data-atlas="poser-le-client"]');
    const barre = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--atlas-barre")) || 48;
    if (!carte) return;
    // La carte en haut ; mais si « Poser » tombait sous la barre de l'appli, on monte jusqu'à lui.
    const haut = carte.getBoundingClientRect().top + window.scrollY - tete.offsetHeight - 6;
    const bas = poser ? poser.getBoundingClientRect().bottom + window.scrollY - (window.innerHeight - barre - 14) : -Infinity;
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

// LES SALARIÉS. Aujourd'hui rejoue l'appli (le prénom passe en noir souligné,
// « Fermer » referme) ; A et B dessinent la proposition dans la même place.
// Le libellé de la ligne refermée suit la règle de l'appli (`ditQuiPart`,
// `src/lib/planning-jour.ts`) : « Jean », « Jean et Pierre », « Jean +2 ».
const SCRIPT_SALARIES = `
(() => {
  const ditQuiPart = (noms) => (noms.length <= 2 ? noms.join(" et ") : noms[0] + " +" + (noms.length - 1));
  const COCHE = '<svg class="sa-coche" width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8.6l3.2 3.2L13 4.9" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const etatDe = (n) => n.closest("[data-planche]");
  const choisis = (ligne) => (ligne.dataset.equipe ? ligne.dataset.equipe.split(",") : []);
  const gensDe = (e) => JSON.parse(e.dataset.gens);
  // La ligne garde sa pastille et son mot (Matin, Après-midi) ; le reste change.
  const vider = (ligne) => { while (ligne.children.length > 2) ligne.lastElementChild.remove(); };
  const peindreMot = (b, oui) => {
    b.setAttribute("aria-pressed", String(oui));
    b.style.color = oui ? "var(--atlas-ink, #1c1c1a)" : "var(--atlas-or, #B98B47)";
    b.style.textDecorationLine = oui ? "underline" : "none";
  };
  const fermer = (ligne, arrive) => {
    const e = etatDe(ligne);
    vider(ligne);
    const rangs = choisis(ligne);
    const noms = gensDe(e).filter((g) => rangs.includes(g.rang)).map((g) => g.nom);
    let b;
    if (noms.length === 0) b = e.querySelector('.sa-modeles [data-vide="1"]').cloneNode(true);
    else {
      b = e.querySelector('.sa-modeles [data-vide="0"]').cloneNode(true);
      const texte = [...b.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
      texte.textContent = ditQuiPart(noms);
    }
    if (arrive) b.classList.add("sa-arrive");
    ligne.append(b);
    delete ligne.dataset.ouverte;
  };
  const ouvrir = (ligne) => {
    const e = etatDe(ligne);
    e.querySelectorAll('[data-atlas="demi"][data-ouverte]').forEach((l) => l !== ligne && fermer(l));
    vider(ligne);
    const rangs = choisis(ligne);
    let liste;
    if (e.dataset.mode === "aujourdhui") {
      liste = e.querySelector('.sa-modeles [data-atlas="choisir"]').cloneNode(true);
      liste.querySelectorAll("[data-choix]").forEach((b) => peindreMot(b, rangs.includes(b.dataset.choix)));
    } else {
      liste = document.createElement("div");
      liste.className = "sa-liste";
      liste.dataset.atlas = "choisir";
      liste.innerHTML =
        gensDe(e).map((g) => {
          const oui = rangs.includes(g.rang);
          return '<button type="button" class="sa-nom" data-choix="' + g.rang + '" aria-pressed="' + oui + '">' +
            (oui ? COCHE : '<span class="sa-plus" aria-hidden="true">+</span>') + g.nom + "</button>";
        }).join("") +
        (e.dataset.mode === "a" ? '<button type="button" class="sa-valider" data-fini="1">Valider</button>' : "");
    }
    ligne.append(liste);
    ligne.dataset.ouverte = "1";
  };
  document.addEventListener("click", (ev) => {
    const e = ev.target.closest("[data-planche]");
    if (!e || !e.dataset.mode) return;
    const ligne = ev.target.closest('[data-atlas="demi"]');
    if (ligne && ev.target.closest('[data-atlas="equipe"]')) { ev.stopPropagation(); ouvrir(ligne); return; }
    const choix = ev.target.closest("[data-choix]");
    if (ligne && choix) {
      ev.stopPropagation();
      const rangs = choisis(ligne);
      const oui = !rangs.includes(choix.dataset.choix);
      ligne.dataset.equipe = (oui ? [...rangs, choix.dataset.choix].sort() : rangs.filter((r) => r !== choix.dataset.choix)).join(",");
      if (e.dataset.mode === "aujourdhui") peindreMot(choix, oui);
      else if (e.dataset.mode === "a") ouvrir(ligne);
      else fermer(ligne, true);
      return;
    }
    if (ligne && ev.target.closest("[data-fini]")) { ev.stopPropagation(); fermer(ligne, false); return; }
    // B n'a pas de bouton : toucher ailleurs referme la liste, sans rien changer.
    if (e.dataset.mode === "b") {
      const ouverte = e.querySelector('[data-atlas="demi"][data-ouverte]');
      if (ouverte && !ouverte.contains(ev.target)) fermer(ouverte, false);
    }
  }, true);
})();
`;

const css =
  enHauteurStable(readFileSync(`${S}/css.txt`, "utf8")) +
  `
.dc-nav{position:sticky;top:0;z-index:80;display:block;padding:10px 22px 11px;background:var(--atlas-cream,#f5f3ee);
  border-bottom:1px solid var(--atlas-line,rgba(28,28,26,.12))}
.dc-groupe{display:flex;align-items:center;gap:8px}
.dc-groupe+.dc-groupe{margin-top:8px}
.dc-groupe-mot{width:96px;flex:none;font-size:13.5px;font-weight:600;color:var(--atlas-inkSoft,#4a4a44)}
.dc-nav button{min-height:36px}
.planche-tete{border-bottom:0}
.sa-liste{display:flex;flex-wrap:wrap;align-items:center;column-gap:18px;flex-basis:100%;margin-top:4px;padding-left:46px}
.sa-nom{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0;border:0;background:none;font:inherit;font-size:15px;font-weight:600;
  color:var(--atlas-or,#B98B47);cursor:pointer;-webkit-tap-highlight-color:transparent}
.sa-nom[aria-pressed="true"]{color:var(--atlas-ink,#1c1c1a)}
.sa-plus{font-size:17px;line-height:1}
.sa-coche{flex:none;color:var(--atlas-or,#B98B47)}
.sa-valider{margin-left:auto;min-height:38px;padding:0 20px;border:0;border-radius:999px;background:var(--atlas-plein,#7d9a6d);
  color:var(--atlas-card,#faf9f5);font:inherit;font-size:14.5px;font-weight:600;cursor:pointer;-webkit-tap-highlight-color:transparent}
.sa-nom:focus-visible,.sa-valider:focus-visible{outline:2px solid var(--atlas-or,#B98B47);outline-offset:3px;border-radius:8px}
.sa-arrive{animation:sa-arrive 460ms cubic-bezier(.16,1,.3,1)}
@keyframes sa-arrive{from{opacity:.15;transform:translateX(-8px)}to{opacity:1;transform:none}}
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
@media (prefers-reduced-motion:reduce){.dc-curseur,.dc-poser,.dc-piste button{transition:none}.sa-arrive{animation:none}}
`;

const taille = await composer({
  css,
  etats,
  etapes: ETAPES,
  titre: "La durée et les salariés",
  surtitre: "Planche, le vrai écran",
  retouches,
  scriptEnPlus: SCRIPT_DUREE + SCRIPT_SALARIES,
  sortie: SORTIE,
});
console.log("écrit", SORTIE, taille);
