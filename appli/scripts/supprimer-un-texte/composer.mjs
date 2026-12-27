// Compose la planche « Supprimer un texte » sur le VRAI « Placer mon logo »
// figé par `figer.mjs` (sa réponse du 27 décembre 2026, « 2 oui », à : « Un
// texte se retire avec son interrupteur, mais ne se supprime pas. Éteint avec
// ses mots, il compte toujours dans les 6. Une vraie suppression avec retour
// arrière se dessine d'abord aussi. Tu la veux ? »).
//
// Ce qui s'ajoute aux vrais écrans, et rien d'autre :
//   · « Supprimer le texte », sous les outils du texte choisi ; et sous un
//     texte éteint choisi, qui aujourd'hui n'ouvre rien ;
//   · une fois supprimé, sa ligne reste, ses mots barrés, avec « Remettre »
//     (sa règle du 24 décembre 2026 : « Il faut pouvoir faire marche arrière à
//     chaque fois »). Le reste de l'écran est le vrai écran sans ce texte.
//
// Usage : node appli/scripts/supprimer-un-texte/composer.mjs <dossier> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, SORTIE] = process.argv.slice(2);
const lire = (n) => JSON.parse(readFileSync(`${D}/${n}.json`, "utf8"));
const choisi = lire("choisi");

// Supprimer et Remettre changent d'état sans changer d'écran : la planche
// garde la page où elle était (elle remonte en haut à chaque état), pour que la
// ligne barrée paraisse sous le doigt, comme dans l'appli.
const GARDER_LA_PLACE = `
document.addEventListener("click", (ev) => {
  if (!ev.target.closest("[data-garde-place]")) return;
  const y = window.scrollY;
  setTimeout(() => window.scrollTo(0, y));
});
`;

const taille = await composer({
  css: choisi.css,
  titre: "Supprimer un texte",
  surtitre: "Placer mon logo",
  etapes: [
    { va: "choisi", mot: "La phrase verte" },
    { va: "retire-choisi", mot: "Le texte éteint" },
  ],
  etats: [
    { nom: "choisi", corps: choisi.corps },
    { nom: "supprime-verte", etape: "choisi", corps: lire("sans-la-verte").corps },
    { nom: "retire-choisi", corps: lire("retire-choisi").corps },
    { nom: "supprime-eteint", etape: "retire-choisi", corps: lire("sans-l-eteint").corps },
  ],
  donnees: {
    dits: {
      supprimerVerte: "Supprimée : elle quitte la page et libère sa place parmi les six. « Remettre » la rend telle qu’elle était.",
      supprimerEteint: "Supprimé : il ne compte plus parmi les six. « Remettre » le rend tel qu’il était.",
      remettre: "Remis : ses mots, sa police, sa couleur et sa place.",
      valider: "« Valider le devis » rend la suppression définitive ; jusque-là, « Remettre » est là, même après être sorti de l’écran.",
    },
  },
  retouches: (etat, { dits }) => {
    const rangDuTexte = (racine, n) => racine.querySelector(`[data-atlas="${n === 1 ? "placer-texte-choisir" : `placer-texte-choisir-${n}`}"]`).parentElement;
    const ajouter = racine => racine.querySelector('[data-atlas="placer-ajouter-texte"]');

    // « Supprimer le texte » : à gauche, en terre cuite, la couleur des gestes
    // qui retirent (`colors.alert`), à la taille de « Ajouter un texte ».
    const bouton = (racine, va, dit) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = ajouter(racine).className;
      b.style.color = "var(--atlas-alerte, #9C3B2E)";
      b.style.alignSelf = "flex-start";
      b.dataset.va = va;
      b.dataset.dit = dit;
      b.dataset.gardePlace = "";
      b.textContent = "Supprimer le texte";
      return b;
    };

    // La ligne supprimée : la même ligne, ses mots dans leur police, barrés et
    // pâlis, et « Remettre » à la place de l'interrupteur.
    const ligneBarree = (source, modele, va) => {
      const ligne = modele.cloneNode(false);
      const mots = document.createElement("span");
      const b = source.querySelector("button");
      mots.className = b.className;
      mots.setAttribute("style", b.getAttribute("style"));
      mots.style.textDecoration = "line-through";
      mots.style.opacity = "0.45";
      mots.textContent = b.textContent;
      const remettre = document.createElement("button");
      remettre.type = "button";
      remettre.className = "min-h-[44px] flex-none text-[16px] font-semibold";
      remettre.style.color = "var(--atlas-or, #B98B47)";
      remettre.dataset.va = va;
      remettre.dataset.dit = dits.remettre;
      remettre.dataset.gardePlace = "";
      remettre.textContent = "Remettre";
      ligne.append(mots, remettre);
      return ligne;
    };

    const validerDit = (racine) =>
      racine.querySelectorAll("button").forEach((x) => {
        if (x.textContent.trim() === "Valider le devis") x.dataset.dit = dits.valider;
      });

    // LA PHRASE VERTE, choisie : ses outils ouverts, puis « Supprimer le texte ».
    const verte = rangDuTexte(etat("choisi"), 2);
    verte.nextElementSibling.append(bouton(etat("choisi"), "supprime-verte", dits.supprimerVerte));
    // Supprimée : le vrai écran sans elle, et sa ligne barrée à sa place.
    rangDuTexte(etat("supprime-verte"), 1).after(ligneBarree(verte, rangDuTexte(etat("supprime-verte"), 2), "choisi"));

    // LE TEXTE ÉTEINT, choisi : aucun outil (il n'est pas sur la page), seul
    // « Supprimer le texte » s'ouvre sous lui.
    const eteint = rangDuTexte(etat("retire-choisi"), 3);
    const sous = document.createElement("div");
    sous.className = verte.nextElementSibling.className;
    sous.append(bouton(etat("retire-choisi"), "supprime-eteint", dits.supprimerEteint));
    eteint.after(sous);
    rangDuTexte(etat("supprime-eteint"), 2).after(ligneBarree(eteint, rangDuTexte(etat("supprime-eteint"), 2), "retire-choisi"));

    ["choisi", "supprime-verte", "retire-choisi", "supprime-eteint"].forEach((n) => validerDit(etat(n)));
  },
  scriptEnPlus: GARDER_LA_PLACE,
  sortie: SORTIE,
});
console.log(`${SORTIE} : ${taille} caractères`);
