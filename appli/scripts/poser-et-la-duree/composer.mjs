// Compose « Poser, et la durée » sur le VRAI « Ajouter » de la carte du jour,
// figé par `figer.mjs` (`CLAUDE.md` §3 bis, 2 quinquies).
//
// Ce que la planche montre, vu à l'écran le 8 décembre 2026 : sous la liste
// « En attente d'un jour », les cases « Durée du chantier » servent au client
// cherché ou nouveau. « Poser » sur une ligne de la liste ne les lit pas : la
// ligne part sur SA durée, une journée quand rien n'est connu
// (`DUREE_PAR_DEFAUT_DEMI_JOURNEES`). Matin coché, M. Faucher posé : toute la
// journée.
//
// Première version (« 3 oui ») : A, la ligne choisit puis la durée ; B, Poser
// lit les cases. **Sa réponse le soir même** : *« si le client a déjà une
// durée, pourquoi je peux poser seulement la demi-journée ? Ça risque
// d'induire en erreur »*, et sa version, la seule montrée désormais :
//
//   on touche le client, il est retenu ; sous lui, les cases sont DÉJÀ
//   cochées selon sa durée (« Durée du chantier : Une journée ») ; une
//   moitié décochée, « Une demi-journée reste à poser. » ; Poser.
//
// Le reste n'invente rien : il devient le morceau « ½ journée à poser » que
// l'appli connaît déjà (`creneaux_chantier`, `demiJourneesAPoser`). Un
// chantier SANS durée (Mme Bracquemont, en base) n'a rien de coché : les
// cases disent sa durée, comme pour un client cherché. Un chantier de
// plusieurs jours se pose JOUR PAR JOUR (sa réponse du même soir : « on
// clique sur une journée, on lui met matin, après-midi, on valide, on va voir
// une autre journée ») : « 3 jours », les deux cases, « 2 jours restent à
// poser. »
//
// Les places ne bougent pas (`CLAUDE.md` §3) : la durée se lit où elle se
// lit déjà ; une seule ligne naît, celle du reste, sous les cases. Les lignes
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
  { va: "v", mot: "Votre version" },
];
const DITS = {
  aujourdhui: "Votre carte telle qu’elle est. Cochez Matin, puis Poser sur M. Faucher.",
  v: "Le client touché, sa durée se coche seule. Une moitié décochée reste à poser.",
};

const etats = [
  { nom: "aujourdhui", corps: F.ouvert },
  { nom: "aujourdhui-matin", etape: "aujourdhui", corps: F["ouvert-matin"] },
  { nom: "aujourdhui-pose", etape: "aujourdhui", corps: F["pose-journee"] },
  { nom: "v", corps: F.ouvert },
  { nom: "v-journee", etape: "v", corps: F["retenu-matin"] },
  { nom: "v-matin", etape: "v", corps: F["retenu-matin"] },
  { nom: "v-apres", etape: "v", corps: F.retenu },
  { nom: "v-rien", etape: "v", corps: F.retenu },
  { nom: "v-pose-journee", etape: "v", corps: F["pose-journee"] },
  { nom: "v-pose-matin", etape: "v", corps: F["pose-matin"] },
  { nom: "v-inconnue", etape: "v", corps: F.retenu },
  { nom: "v-inconnue-matin", etape: "v", corps: F["retenu-matin"] },
  { nom: "v-trois", etape: "v", corps: F["retenu-matin"] },
];

// Jouée dans la page : elle ne voit rien de ce fichier, d'où ses données en second argument.
const retouches = (etat, { dits: DITS, noms: NOMS }) => {
  document.querySelectorAll(".planche-etapes button").forEach((b) => (b.dataset.dit = DITS[b.dataset.va]));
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
  const ligne = (nom, mot) => lignes(nom).find((b) => b.textContent.includes(mot));
  const caseDe = (nom, q) => etat(nom).querySelector(`[data-atlas="quand-poser"][data-quand="${q}"]`);
  const poserBas = (nom) => etat(nom).querySelector('[data-atlas="poser-le-client"]');
  const retirer = (nom) => etat(nom).querySelector('[data-atlas="retirer"]');
  const dureeLue = (nom) => etat(nom).querySelector('[data-atlas="duree-lue"]');
  const va = (el, cible) => { if (el) { delete el.dataset.dit; el.dataset.va = cible; } };

  // AUJOURD'HUI : le vrai chemin. Matin se coche, Poser sur M. Faucher pose une journée.
  va(caseDe("aujourdhui", "matin"), "aujourdhui-matin");
  va(caseDe("aujourdhui-matin", "matin"), "aujourdhui");
  va(ligne("aujourdhui", "M. Faucher"), "aujourdhui-pose");
  va(ligne("aujourdhui-matin", "M. Faucher"), "aujourdhui-pose");
  for (const nom of ["aujourdhui", "aujourdhui-matin"]) {
    lignes(nom).filter((b) => !b.dataset.va).forEach((b) => (b.dataset.dit = "Dans l’appli : posé sur sa durée, une journée."));
    caseDe(nom, "apres_midi").dataset.dit = "Dans l’appli : l’après-midi se coche aussi.";
    poserBas(nom).dataset.dit = "Dans l’appli : il manque le nom du client.";
  }
  ligne("aujourdhui-matin", "M. Faucher").dataset.dit = "Matin était coché : M. Faucher part pourtant sur toute la journée.";
  va(retirer("aujourdhui-pose"), "aujourdhui");

  // VOTRE VERSION. La liste : une ligne choisit, la durée attend le client.
  const bracquemont = lignes("v").find((b) => b.querySelector(".truncate")?.textContent.trim() === "Mme Bracquemont");
  for (const b of lignes("v")) b.lastElementChild.textContent = "Choisir";
  va(ligne("v", "M. Faucher"), "v-journee");
  va(bracquemont, "v-inconnue");
  // Son exemple du 8 décembre : « Bracquemont, 3 jours ». En base, la taille
  // de haie dure une journée ; la planche lui prête trois jours pour le montrer.
  va(ligne("v", "Taille de haie"), "v-trois");
  caseDe("v", "matin").closest(".mt-5").hidden = true;
  poserBas("v").dataset.dit = "Dans l’appli : il manque le client.";

  // Cocher une case comme l'appli la peint : la case cochée de Matin sert de modèle,
  // la case vide d'Après-midi aussi. Rien n'est dessiné à la main.
  const coche = caseDe("v-matin", "matin").cloneNode(true);
  const vide = caseDe("v-matin", "apres_midi").cloneNode(true);
  const peindre = (cible, modele) => {
    cible.setAttribute("style", modele.getAttribute("style"));
    cible.setAttribute("aria-pressed", modele.getAttribute("aria-pressed"));
    cible.firstElementChild.setAttribute("style", modele.firstElementChild.getAttribute("style"));
    cible.firstElementChild.innerHTML = modele.firstElementChild.innerHTML;
  };
  peindre(caseDe("v-journee", "apres_midi"), coche);
  peindre(caseDe("v-trois", "apres_midi"), coche);
  peindre(caseDe("v-apres", "apres_midi"), coche);
  peindre(caseDe("v-apres", "matin"), vide);
  // Une case cochée allume Poser : l'écran figé sans case l'avait éteint.
  const poserActif = poserBas("v-matin");
  const poserApres = poserBas("v-apres");
  poserApres.setAttribute("style", poserActif.getAttribute("style") ?? "");
  poserApres.className = poserActif.className;
  if (poserActif.hasAttribute("aria-disabled")) poserApres.setAttribute("aria-disabled", poserActif.getAttribute("aria-disabled"));
  else poserApres.removeAttribute("aria-disabled");

  // Le client retenu : M. Faucher et son chantier, ou Mme Bracquemont, sans durée.
  const retenu = (nom) => etat(nom).querySelector('[data-atlas="client-retenu"]');
  const second = (nom) => retenu(nom).querySelectorAll(".flex-col > span")[1];
  for (const nom of ["v-journee", "v-matin", "v-apres", "v-rien"]) {
    second(nom).textContent = "Reprise de toiture";
    dureeLue(nom).textContent = "Une journée";
  }
  for (const nom of ["v-inconnue", "v-inconnue-matin"]) {
    retenu(nom).querySelector(".flex-col > span").textContent = "Mme Bracquemont";
    second(nom).remove();
  }
  retenu("v-trois").querySelector(".flex-col > span").textContent = "Mme Bracquemont";
  second("v-trois").textContent = "Taille de haie";
  dureeLue("v-trois").textContent = "3 jours";
  for (const nom of ["v-journee", "v-matin", "v-apres", "v-rien", "v-inconnue", "v-inconnue-matin", "v-trois"]) {
    va(retenu(nom).querySelector("button"), "v");
  }

  // Le reste se dit sous les cases, à la lettre des lignes de la liste.
  const reste = (nom, mots) => {
    const p = document.createElement("p");
    p.className = "mt-2.5 text-[14px]";
    p.style.color = "var(--atlas-inkSoft, #4a4a44)";
    p.dataset.atlas = "reste-a-poser";
    p.textContent = mots;
    etat(nom).querySelector('[role="group"][aria-label="Durée du chantier"]').after(p);
  };
  reste("v-matin", "Une demi-journée reste à poser.");
  reste("v-apres", "Une demi-journée reste à poser.");
  reste("v-trois", "2 jours restent à poser.");

  va(caseDe("v-journee", "matin"), "v-apres");
  va(caseDe("v-journee", "apres_midi"), "v-matin");
  va(poserBas("v-journee"), "v-pose-journee");
  va(caseDe("v-matin", "matin"), "v-rien");
  va(caseDe("v-matin", "apres_midi"), "v-journee");
  va(poserBas("v-matin"), "v-pose-matin");
  va(caseDe("v-apres", "matin"), "v-journee");
  va(caseDe("v-apres", "apres_midi"), "v-rien");
  poserBas("v-apres").dataset.dit = "Dans l’appli : posé l’après-midi, le matin reste à poser.";
  va(caseDe("v-rien", "matin"), "v-matin");
  va(caseDe("v-rien", "apres_midi"), "v-apres");
  poserBas("v-rien").dataset.dit = "Cochez le matin, l’après-midi, ou les deux.";
  va(retirer("v-pose-journee"), "v");

  // Posé le matin seulement : M. Faucher garde sa demi-journée dans le tiroir,
  // qui compte donc toujours trois. L'écran figé vient de la recherche ; il
  // reprend le nom et le lieu du chantier qui attendait.
  const lieu = etat("aujourdhui-pose").querySelector('[data-atlas="lieu-du-chantier"]');
  const bloc = etat("v-pose-matin").querySelector('[data-atlas="nom-du-jour"]');
  bloc.querySelector("span.block").textContent = "Reprise de toiture";
  bloc.querySelector('[data-atlas="duree-du-jour"]').after(lieu.cloneNode(true));
  va(retirer("v-pose-matin"), "v");

  // Plusieurs jours : il se pose jour par jour, sa décision du 8 décembre.
  caseDe("v-trois", "matin").dataset.dit = "Décoché : 2 jours et demi restent à poser.";
  caseDe("v-trois", "apres_midi").dataset.dit = "Décoché : 2 jours et demi restent à poser.";
  poserBas("v-trois").dataset.dit = "Posé ce jour. Les 2 autres se posent de la même façon, jour par jour.";

  // Sans durée en base : rien de coché, les cases disent sa durée, comme aujourd'hui.
  va(caseDe("v-inconnue", "matin"), "v-inconnue-matin");
  va(caseDe("v-inconnue-matin", "matin"), "v-inconnue");
  caseDe("v-inconnue", "apres_midi").dataset.dit = "Dans l’appli : l’après-midi se coche aussi.";
  caseDe("v-inconnue-matin", "apres_midi").dataset.dit = "Dans l’appli : les deux cochées, une journée.";
  poserBas("v-inconnue").dataset.dit = "Il manque la durée : le matin, l’après-midi, ou les deux.";
  poserBas("v-inconnue-matin").dataset.dit = "Dans l’appli : posé le matin, sa durée devient une demi-journée.";

// Les étapes restent en haut pendant qu'on fait défiler.
  const ancienne = document.querySelector(".planche-etapes");
  const barre = document.createElement("nav");
  // `planche-tete` aussi : `parcourir.mjs` y cherche les étapes.
  barre.className = "planche-tete planche-etapes pd-nav";
  barre.setAttribute("aria-label", "Étapes");
  ["aujourdhui", "v"].forEach((v) => barre.append(ancienne.querySelector(`button[data-va="${v}"]`)));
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
  donnees: { dits: DITS, noms: etats.map((e) => e.nom) },
  scriptEnPlus: SCRIPT,
  sortie: SORTIE,
});
console.log("écrit", SORTIE, taille);
