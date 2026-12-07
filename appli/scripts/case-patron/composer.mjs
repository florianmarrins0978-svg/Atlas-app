// Compose la planche « La case patron » sur les écrans VRAIS figés par
// `figer.mjs` : Réglages, Équipe, et le planning du jour, la liste du matin
// ouverte, Karim et Lucas cochés. Seul ce qui est proposé s'y ajoute. Usage :
//   node appli/scripts/case-patron/composer.mjs <dossier de figer.mjs> <sortie.html>
//
// Sa remontée du 7 décembre 2026 : un collègue (2 chantiers par jour, lui et
// deux salariés) ne pouvait pas se cocher, il s'est mis en salarié, et un seul
// chantier à deux passait « complet ». La règle qu'il a validée (`TODO.md`,
// « COMPLET ALORS QU'IL RESTE QUELQU'UN ») : complet quand les chantiers
// atteignent la capacité, OU quand tout le monde est pris. « Tout le monde »
// compte le patron s'il va sur les chantiers : c'est ce que règle la case.
import { readFileSync, readdirSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { enHauteurStable } from "../_hauteur-stable.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (porte) => {
  for (const f of readdirSync(S).filter((n) => /^\d\d-.+\.json$/.test(n)).sort()) {
    if (!f.startsWith(porte)) continue;
    const corps = JSON.parse(readFileSync(`${S}/${f}`, "utf8"));
    return { ...corps, html: enHauteurStable(corps.html) };
  }
  throw new Error(`aucun écran figé ${porte} dans ${S}`);
};

// Le planning d'abord : c'est là que se voit ce qui change, sans défiler. La
// ligne des Réglages est au milieu de la page, l'étape y descend d'elle-même.
const etats = [
  { nom: "planning", etape: "planning", corps: lire("03-liste-deux") },
  { nom: "reglages", etape: "reglages", corps: lire("01-reglages") },
];
const ETAPES = [
  { va: "planning", mot: "Planning du 9" },
  { va: "reglages", mot: "Réglages, Équipe" },
];

// Les mots proposés, et eux seuls : tout le reste est l'écran de l'appli.
const MOTS = {
  vous: "Vous",
  // Sous le nom, comme « Demander une preuve » quelques lignes plus haut : le
  // titre, une ligne grise, l'interrupteur à droite.
  chantiers: "Sur les chantiers",
  libelle: "Vous allez sur les chantiers",
  moins: "Dans l'appli : un salarié de moins. À zéro, la ligne Vous part avec eux : seul, il n'y a rien à cocher.",
  plus: "Dans l'appli : un salarié de plus, sa ligne s'ajoute sous Vous.",
  fermer: "Dans l'appli : la liste se replie, les noms cochés restent écrits sur la ligne.",
  apresMidi: "Dans l'appli : la même liste, pour l'après-midi.",
  jour: "Dans l'appli : ouvre ce jour.",
};

const retouches = (etat, d) => {
  const mot = (b) => (b.textContent || "").replace(/\s+/g, " ").trim();

  // ── Réglages : la ligne « Vous », en tête de la liste des salariés ──────────
  const r = etat("reglages");
  const plage = r.querySelector('[data-atlas="vos-salaries"] .rounded-\\[6px\\]');
  const liste = plage.querySelector(".mt-3");
  const premiere = liste.firstElementChild;
  // Karim n'est plus le premier : il prend le filet que portent les suivants.
  const filet = liste.children[1].querySelector("span[aria-hidden]").cloneNode(true);
  premiere.prepend(filet);
  // Le rond : celui de « Vous » dans Accès, son initiale, tel que l'appli le peint.
  const tete = r.querySelector('[data-atlas="tete-ronde"]').cloneNode(true);
  // L'interrupteur : celui de « Demander une preuve », le même composant.
  const bascule = r.querySelector('[role="switch"]').cloneNode(true);
  bascule.dataset.atlas = "bascule-patron-sur-les-chantiers";
  bascule.setAttribute("aria-label", d.mots.libelle);
  const ligne = document.createElement("div");
  ligne.className = "relative flex min-h-[64px] items-center gap-3.5 py-3";
  ligne.dataset.atlas = "patron-sur-les-chantiers";
  const texte = document.createElement("span");
  texte.className = "min-w-0 flex-1";
  texte.innerHTML =
    `<span class="block text-[18px] leading-[1.25]" style="font-family:var(--font-display);color:var(--atlas-ink, #1c1c1a)">${d.mots.vous}</span>` +
    `<span class="mt-0.5 block text-[14px] leading-[1.4]" style="color:var(--atlas-inkSoft, #4a4a44)">${d.mots.chantiers}</span>`;
  ligne.append(tete, texte, bascule);
  liste.prepend(ligne);
  r.querySelectorAll("button").forEach((b) => {
    const l = b.getAttribute("aria-label");
    if (l === "Un salarié de moins") b.dataset.dit = d.mots.moins;
    if (l === "Un salarié de plus") b.dataset.dit = d.mots.plus;
  });

  // ── Planning : « Vous » en tête de la liste à cocher ────────────────────────
  const p = etat("planning");
  const choisir = p.querySelector('[data-atlas="demi"][data-bloc="matin"] [data-atlas="choisir"]');
  const vous = choisir.querySelector('[data-choix="1"]').cloneNode(true);
  vous.dataset.choix = "0";
  vous.textContent = d.mots.vous;
  choisir.prepend(vous);
  choisir.querySelector("[data-fini]").dataset.dit = d.mots.fermer;
  p.querySelector('[data-atlas="demi"][data-bloc="apres_midi"] [data-atlas="equipe"]').dataset.dit = d.mots.apresMidi;
  p.querySelectorAll("button[data-jour]").forEach((b) => {
    if (b.dataset.jour !== "2026-12-09") b.dataset.dit = d.mots.jour;
  });
  // Les deux styles d'un nom, relevés sur l'écran figé avant et après la
  // coche : c'est l'appli qui les a peints, le script ne fait que les échanger.
  p.dataset.styleCoche = choisir.querySelector('[data-choix="1"]').getAttribute("style");
  void mot;
};

// Ce qui fait répondre la planche. La règle est celle qu'il a validée, écrite
// une fois : complet quand les chantiers atteignent la capacité, ou quand tout
// le monde est pris (un chantier sans personne cochée en compte une).
const scriptEnPlus = `
(() => {
  const CAPACITE = 2, SALARIES = 2, CHANTIERS = 1;
  const STYLE_LIBRE = "color: var(--atlas-or, #B98B47); text-decoration-line: none; text-decoration-thickness: 1.5px; text-decoration-color: var(--atlas-or, #B98B47); text-underline-offset: 6px; -webkit-tap-highlight-color: transparent;";
  const FOND = { dispo: "var(--atlas-etat-dispo, var(--atlas-vertPale, #b9c6b4))", plein: "var(--atlas-etat-plein, var(--atlas-rust, #2f3b2f))", dela: "var(--atlas-etat-dela, var(--atlas-bordeaux, #6E2433))" };
  const MOT = { dispo: "1 chantier", plein: "complet", dela: "au-delà" };
  const p = document.querySelector('[data-planche="planning"]');
  const STYLE_COCHE = p.dataset.styleCoche;
  const choisir = p.querySelector('[data-bloc="matin"] [data-atlas="choisir"]');
  const vous = choisir.querySelector('[data-choix="0"]');
  let patron = true;

  const cocher = (b, oui) => { b.setAttribute("aria-pressed", String(oui)); b.setAttribute("style", oui ? STYLE_COCHE : STYLE_LIBRE); };
  const repeindre = () => {
    const gens = SALARIES + (patron ? 1 : 0);
    const pris = Math.max(1, [...choisir.querySelectorAll('[data-choix][aria-pressed="true"]')].length);
    const etat = CHANTIERS > CAPACITE ? "dela" : CHANTIERS >= CAPACITE || pris >= gens ? "plein" : "dispo";
    const pastille = p.querySelector('[data-bloc="matin"] [data-atlas="pastille"]');
    pastille.dataset.etat = etat;
    pastille.style.background = FOND[etat];
    const cle = p.querySelector('button[data-jour="2026-12-09"]');
    const barre = cle.querySelector('i[data-demi="matin"]');
    barre.dataset.etat = etat;
    const seg = barre.querySelector('[data-atlas="seg"]');
    seg.style.width = etat === "dispo" ? Math.round((CHANTIERS / CAPACITE) * 100) + "%" : "100%";
    seg.style.background = FOND[etat];
    cle.setAttribute("aria-label", "9 décembre, matin : " + MOT[etat] + ", après-midi : 1 chantier");
  };
  const basculer = (b, oui) => {
    b.setAttribute("aria-checked", String(oui));
    b.style.backgroundColor = oui ? "var(--atlas-plein, #7d9a6d)" : "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent)";
    const rond = b.querySelector("span");
    rond.style.transform = oui ? "translateX(20px)" : "none";
  };

  // Le changement est au milieu de la page : on y descend, plutôt que de le
  // faire chercher sous Accès et Fin de chantier.
  const ligne = document.querySelector('[data-atlas="patron-sur-les-chantiers"]');
  const montrerLaLigne = () => setTimeout(() => ligne.scrollIntoView({ block: "center" }), 60);

  document.addEventListener("click", (ev) => {
    if (ev.target.closest('.planche-etapes [data-va="reglages"]')) montrerLaLigne();
    const choix = ev.target.closest("[data-planche] [data-choix]");
    if (choix) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      cocher(choix, choix.getAttribute("aria-pressed") !== "true");
      repeindre();
      return;
    }
    const bascule = ev.target.closest('[data-planche] [role="switch"]');
    if (bascule) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const oui = bascule.getAttribute("aria-checked") !== "true";
      basculer(bascule, oui);
      if (bascule.dataset.atlas === "bascule-patron-sur-les-chantiers") {
        patron = oui;
        // Hors des chantiers, il ne se coche plus : son nom quitte la liste.
        vous.hidden = !oui;
        if (!oui) cocher(vous, false);
        repeindre();
      }
    }
  }, true);

  basculer(document.querySelector('[data-atlas="bascule-patron-sur-les-chantiers"]'), true);
  cocher(vous, false);
  repeindre();
})();
`;

const css = enHauteurStable(readFileSync(`${S}/css.txt`, "utf8"));

const taille = await composer({
  css,
  etats,
  etapes: ETAPES,
  titre: "La case patron",
  surtitre: "Planche, les vrais écrans",
  retouches,
  donnees: { mots: MOTS },
  scriptEnPlus,
  sortie: SORTIE,
});
console.log("écrit", SORTIE, taille);
