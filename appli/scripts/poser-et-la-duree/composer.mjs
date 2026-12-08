// Compose « Poser, et la durée » sur le VRAI « Ajouter » de la carte du jour,
// figé par `figer.mjs` (`CLAUDE.md` §3 bis, 2 quinquies).
//
// Ce que la planche montre, vu à l'écran le 8 décembre 2026 : sous la liste
// « En attente d'un jour », les cases « Durée du chantier » servent au client
// cherché ou nouveau. « Poser » sur une ligne de la liste ne les lit pas : la
// ligne part sur SA durée, une journée quand rien n'est connu
// (`DUREE_PAR_DEFAUT_DEMI_JOURNEES`). Matin coché, M. Faucher posé : toute la
// journée. Sa réponse : « 3 oui », la planche d'abord.
//
//   A : toucher une ligne choisit le client, comme la recherche (« Choisir »,
//       puis la coche et « Changer ») ; la durée n'apparaît qu'ensuite, et
//       « Poser » en bas pose. Un geste de plus, aucune case qui ment.
//   B : « Poser » reste d'un geste sur la ligne, et lit les cases. Chaque
//       ligne dit sous son nom la durée qu'elle prendra : la sienne quand
//       rien n'est coché, « le matin » quand Matin l'est.
//
// Les places ne bougent pas (`CLAUDE.md` §3) : A cache un bloc, B change des
// mots. Les données sont celles de la base de démonstration ; les lignes
// laissées par les suites portent un numéro de test après le nom, retiré ici
// parce qu'il n'est pas de l'appli.
//   node appli/scripts/poser-et-la-duree/composer.mjs <dossier de figer.mjs> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { enHauteurStable } from "../_hauteur-stable.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (nom) => {
  const c = JSON.parse(readFileSync(`${S}/${nom}.json`, "utf8"));
  return { ...c, html: enHauteurStable(c.html) };
};
const F = Object.fromEntries(
  ["ouvert", "ouvert-matin", "pose-journee", "retenu", "retenu-matin", "pose-matin"].map((n) => [n, lire(n)]),
);

const ETAPES = [
  { va: "aujourdhui", mot: "Aujourd’hui" },
  { va: "a", mot: "A, le client puis la durée" },
  { va: "b", mot: "B, Poser lit les cases" },
];
const DITS = {
  aujourdhui: "Votre carte telle qu’elle est. Cochez Matin, puis Poser sur M. Faucher.",
  a: "Toucher un client le choisit. Sa durée vient ensuite, puis Poser.",
  b: "Poser reste d’un geste et lit les cases. Sans case, sa durée à lui.",
};

const etats = [
  { nom: "aujourdhui", corps: F.ouvert },
  { nom: "aujourdhui-matin", etape: "aujourdhui", corps: F["ouvert-matin"] },
  { nom: "aujourdhui-pose", etape: "aujourdhui", corps: F["pose-journee"] },
  { nom: "a", corps: F.ouvert },
  { nom: "a-retenu", etape: "a", corps: F.retenu },
  { nom: "a-matin", etape: "a", corps: F["retenu-matin"] },
  { nom: "a-pose", etape: "a", corps: F["pose-matin"] },
  { nom: "b", corps: F.ouvert },
  { nom: "b-matin", etape: "b", corps: F["ouvert-matin"] },
  { nom: "b-pose", etape: "b", corps: F["pose-matin"] },
  { nom: "b-pose-journee", etape: "b", corps: F["pose-journee"] },
];

// Jouée dans la page : elle ne voit rien de ce fichier, d'où ses données en second argument.
const retouches = (etat, { dits: DITS }) => {
  document.querySelectorAll(".planche-etapes button").forEach((b) => (b.dataset.dit = DITS[b.dataset.va]));
  const NOMS = ["aujourdhui", "aujourdhui-matin", "aujourdhui-pose", "a", "a-retenu", "a-matin", "a-pose", "b", "b-matin", "b-pose", "b-pose-journee"];
  const EN_DEHORS = "La planche ne change que la carte du jour.";

  for (const nom of NOMS) {
    const e = etat(nom);
    // Le numéro qu'une suite ajoute au nom de ses clients d'essai n'est pas de l'appli.
    const marcheur = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let t = marcheur.nextNode(); t; t = marcheur.nextNode()) t.nodeValue = t.nodeValue.replace(/\s\d{10,}/g, "");
    e.querySelectorAll("button, a").forEach((b) => {
      if (!b.closest('[data-atlas="carte-jour"]')) b.dataset.dit = EN_DEHORS;
    });
    const carte = e.querySelector('[data-atlas="carte-jour"]');
    carte.querySelectorAll("button").forEach((b) => (b.dataset.dit = "Dans l’appli : comme aujourd’hui."));
    carte.querySelectorAll('[role="tab"]').forEach((b) => (b.dataset.dit = "La planche ne change que l’onglet Un client."));
    const champ = carte.querySelector('[data-atlas="nom-du-client"]');
    if (champ) champ.setAttribute("readonly", "");
  }

  const lignes = (nom) => [...etat(nom).querySelectorAll('[data-atlas="en-attente"] button')];
  const faucher = (nom) => lignes(nom).find((b) => b.textContent.includes("M. Faucher"));
  const caseDe = (nom, q) => etat(nom).querySelector(`[data-atlas="quand-poser"][data-quand="${q}"]`);
  const poserBas = (nom) => etat(nom).querySelector('[data-atlas="poser-le-client"]');
  const retirer = (nom) => etat(nom).querySelector('[data-atlas="retirer"]');
  const va = (el, cible) => { if (el) { delete el.dataset.dit; el.dataset.va = cible; } };
  const AUTRES_LIGNES = "Dans l’appli : la même chose pour ce chantier.";

  // AUJOURD'HUI : le vrai chemin. Matin se coche, Poser sur M. Faucher pose une journée.
  va(caseDe("aujourdhui", "matin"), "aujourdhui-matin");
  va(caseDe("aujourdhui-matin", "matin"), "aujourdhui");
  va(faucher("aujourdhui"), "aujourdhui-pose");
  va(faucher("aujourdhui-matin"), "aujourdhui-pose");
  for (const nom of ["aujourdhui", "aujourdhui-matin"]) {
    lignes(nom).filter((b) => b !== faucher(nom)).forEach((b) => (b.dataset.dit = "Dans l’appli : posé sur sa durée, une journée."));
    caseDe(nom, "apres_midi").dataset.dit = "Dans l’appli : l’après-midi se coche aussi.";
    poserBas(nom).dataset.dit = "Dans l’appli : il manque le nom du client.";
  }
  faucher("aujourdhui-matin").dataset.dit = "Matin était coché : M. Faucher part pourtant sur toute la journée.";
  va(retirer("aujourdhui-pose"), "aujourdhui");

  // Le résultat juste de A et de B : la pose de la ligne en attente, une
  // demi-journée le matin. L'écran figé vient de la recherche, qui crée un
  // chantier au nom du client ; il reprend le nom et le lieu du chantier qui
  // attendait, et le tiroir compte une ligne de moins.
  const lieu = etat("aujourdhui-pose").querySelector('[data-atlas="lieu-du-chantier"]');
  for (const nom of ["a-pose", "b-pose"]) {
    const bloc = etat(nom).querySelector('[data-atlas="nom-du-jour"]');
    bloc.querySelector("span.block").textContent = "Reprise de toiture";
    bloc.querySelector('[data-atlas="duree-du-jour"]').after(lieu.cloneNode(true));
    etat(nom).querySelector('[data-atlas="pastille-tiroir"]').textContent = "2";
  }

  // A : une ligne se choisit, la durée attend le client.
  for (const b of lignes("a")) {
    b.lastElementChild.textContent = "Choisir";
    if (b !== faucher("a")) b.dataset.dit = AUTRES_LIGNES;
  }
  va(faucher("a"), "a-retenu");
  caseDe("a", "matin").closest(".mt-5").hidden = true;
  poserBas("a").dataset.dit = "Dans l’appli : il manque le client.";
  for (const nom of ["a-retenu", "a-matin"]) {
    const retenu = etat(nom).querySelector('[data-atlas="client-retenu"]');
    retenu.querySelectorAll(".flex-col > span")[1].textContent = "Reprise de toiture";
    va(retenu.querySelector("button"), "a");
    caseDe(nom, "apres_midi").dataset.dit = "Dans l’appli : l’après-midi se coche aussi.";
  }
  va(caseDe("a-retenu", "matin"), "a-matin");
  va(caseDe("a-matin", "matin"), "a-retenu");
  poserBas("a-retenu").dataset.dit = "Il manque la durée : le matin, l’après-midi, ou les deux.";
  va(poserBas("a-matin"), "a-pose");
  va(retirer("a-pose"), "a");

  // B : chaque ligne dit sous son nom la durée qu'elle prendra, et Poser la lit.
  const direLaDuree = (nom, mot) =>
    lignes(nom).forEach((b) => {
      const sous = b.querySelector(".truncate");
      sous.textContent = `${sous.textContent}, ${mot}`;
    });
  direLaDuree("b", "une journée");
  direLaDuree("b-matin", "le matin");
  va(caseDe("b", "matin"), "b-matin");
  va(caseDe("b-matin", "matin"), "b");
  va(faucher("b"), "b-pose-journee");
  va(faucher("b-matin"), "b-pose");
  for (const nom of ["b", "b-matin"]) {
    lignes(nom).filter((b) => b !== faucher(nom)).forEach((b) => (b.dataset.dit = AUTRES_LIGNES));
    caseDe(nom, "apres_midi").dataset.dit = "Dans l’appli : l’après-midi se coche aussi.";
    poserBas(nom).dataset.dit = "Dans l’appli : il manque le nom du client.";
  }
  va(retirer("b-pose"), "b");
  va(retirer("b-pose-journee"), "b");

  // Les étapes restent en haut pendant qu'on fait défiler.
  const ancienne = document.querySelector(".planche-etapes");
  const barre = document.createElement("nav");
  // `planche-tete` aussi : `parcourir.mjs` y cherche les étapes.
  barre.className = "planche-tete planche-etapes pd-nav";
  barre.setAttribute("aria-label", "Étapes");
  ["aujourdhui", "a", "b"].forEach((v) => barre.append(ancienne.querySelector(`button[data-va="${v}"]`)));
  ancienne.remove();
  document.querySelector(".planche-tete").after(barre);
};

// Chaque état s'ouvre sur la carte du jour, pas en haut du calendrier.
const SCRIPT = `
(() => {
  const aLaCarte = () => {
    const visible = document.querySelector("[data-planche]:not([hidden])");
    const carte = visible && visible.querySelector('[data-atlas="carte-jour"]');
    if (carte) window.scrollTo(0, carte.getBoundingClientRect().top + window.scrollY - 120);
  };
  document.addEventListener("click", (ev) => {
    if (ev.target.closest("[data-va]")) setTimeout(aLaCarte, 0);
  });
  addEventListener("load", () => setTimeout(aLaCarte, 0));
})();
`;

const css =
  enHauteurStable(readFileSync(`${S}/css.txt`, "utf8")) +
  `
.planche-tete.pd-nav{position:sticky;top:0;z-index:80;display:flex;flex-wrap:wrap;gap:8px;padding:10px 22px 11px;background:var(--atlas-cream,#f5f3ee);
  border-bottom:1px solid var(--atlas-line,rgba(28,28,26,.12))}
.planche-tete.pd-nav button{min-height:36px}
.planche-tete{border-bottom:0}
`;

const taille = await composer({
  css,
  etats,
  etapes: ETAPES,
  titre: "Poser, et la durée",
  surtitre: "Planche, le vrai écran",
  retouches,
  donnees: { dits: DITS },
  scriptEnPlus: SCRIPT,
  sortie: SORTIE,
});
console.log("écrit", SORTIE, taille);
