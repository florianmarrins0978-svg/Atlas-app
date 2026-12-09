// Compose la planche « Une ligne par tâche, ou tout sur une ligne »
// (`appli/soignee/devis-une-ligne-ou-par-tache.html`) sur les écrans figés par
// `figer.mjs`. Sa demande du 9 décembre 2026 : *« quand je dicte, j'aimerais
// avoir la possibilité, avant que le devis se rédige, d'avoir soit tout dans
// une case, soit comme c'est là, une case par tâche »*.
//
// Deux places pour le choix, à lui de trancher :
//   A. à chaque dictée, en tête de l'arrêt « Avant de chiffrer » ;
//   B. une fois pour toutes, dans Réglages, Devis et factures.
// Tout sur une ligne, la main d'œuvre n'a plus rien à répartir : sa question
// s'efface. Les totaux ne bougent pas, seule la présentation change.
//   node appli/scripts/devis-une-ligne-ou-par-tache/composer.mjs <dossier figé> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [F, sortie] = process.argv.slice(2);
const lire = (n) => JSON.parse(readFileSync(`${F}/${n}.json`, "utf8"));
const dictee = lire("dictee");
const devis = lire("devis");
const reglages = lire("reglages");

const SCRIPT_EN_PLUS = `
(() => {
  const PLEIN = "background-color: var(--atlas-plein, #7d9a6d); color: var(--atlas-cream, #f5f3ee);";
  const choisir = (b) => {
    const groupe = b.closest("[data-groupe]");
    groupe.querySelectorAll("[data-choix]").forEach((x) => {
      const oui = x === b;
      x.setAttribute("aria-pressed", String(oui));
      x.setAttribute("style", oui ? PLEIN : groupe.dataset.vide);
    });
    const choix = b.dataset.choix;
    const carte = b.closest("[data-planche]");
    carte.querySelectorAll("[data-sauf-une-ligne]").forEach((x) => (x.hidden = choix === "une-ligne"));
    carte.querySelectorAll("[data-suit-le-choix]").forEach((x) => (x.dataset.va = choix));
    carte.querySelectorAll("[data-resume]").forEach((x) => (x.textContent = b.textContent));
  };
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-choix]");
    if (!b) return;
    ev.stopPropagation();
    choisir(b);
  }, true);
})();
`;

await composer({
  css: readFileSync(`${F}/css.txt`, "utf8"),
  titre: "Une ligne par tâche, ou tout sur une ligne",
  surtitre: "Le devis dicté",
  etats: [
    { nom: "a-dictee", corps: dictee },
    { nom: "b-reglages", corps: reglages },
    { nom: "par-tache", corps: devis },
    { nom: "une-ligne", corps: devis },
  ],
  etapes: [
    { va: "a-dictee", mot: "A. À chaque dictée" },
    { va: "b-reglages", mot: "B. Dans Réglages" },
    { va: "par-tache", mot: "Une ligne par tâche" },
    { va: "une-ligne", mot: "Tout sur une ligne" },
  ],
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie,
  retouches: (etat) => {
    // Une image annoncée par l'appli, que la planche n'emporte pas.
    document.querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
    const feuille = (racine, texte) =>
      [...racine.querySelectorAll("*")].find((e) => e.childElementCount === 0 && e.textContent.trim() === texte);
    // La pastille non choisie se détache de son fond : la carte sur le voile
    // de l'arrêt, le voile sur la carte de Réglages.
    const pastilles = (groupe, fond) => {
      const VIDE = `background-color: var(--atlas-${fond}); color: var(--atlas-ink, #1c1c1a);`;
      const n = document.createElement("div");
      n.className = "mt-2 flex flex-col gap-2";
      n.dataset.groupe = groupe;
      n.dataset.vide = VIDE;
      n.innerHTML =
        '<button type="button" data-choix="par-tache" aria-pressed="true" class="rounded-full px-4 py-2.5 text-left text-[14px] font-medium" style="background-color: var(--atlas-plein, #7d9a6d); color: var(--atlas-cream, #f5f3ee);">Une ligne par tâche</button>' +
        '<button type="button" data-choix="une-ligne" aria-pressed="false" class="rounded-full px-4 py-2.5 text-left text-[14px] font-medium" style="' + VIDE + '">Tout sur une ligne</button>';
      return n;
    };

    // ── A. EN TÊTE DE L'ARRÊT « AVANT DE CHIFFRER » ──────────────────────
    {
      const racine = etat("a-dictee");
      const titre = feuille(racine, "Avant de chiffrer");
      const carte = titre.parentElement;
      const questions = carte.querySelector(".flex.flex-col.gap-5");
      const q = document.createElement("div");
      q.dataset.atlas = "question-chiffrage";
      q.innerHTML =
        '<p class="text-[15px] font-medium" style="color: var(--atlas-ink, #1c1c1a); margin-top: 2px;">Comment écrire les travaux ?</p>';
      q.appendChild(pastilles("a", "card, #fbfaf6"));
      // La main d'œuvre n'a rien à répartir quand tout tient sur une ligne.
      [...questions.children].forEach((x) => (x.dataset.saufUneLigne = ""));
      questions.prepend(q);
      // Le fournisseur d'essai prend des phrases de la dictée pour des tâches :
      // le devis figé les a ôtées par la croix, la carte les ôte aussi.
      const parasites = ["Alors pour la salle de bain", "changer la robinetterie qui", "Je pense de travail"];
      carte.querySelectorAll("*").forEach((e) => {
        if (e.childElementCount === 0 && parasites.some((t) => e.textContent.trim().startsWith(t))) {
          const rangee = e.closest('[data-atlas="question-main-oeuvre"] li, [data-atlas="question-main-oeuvre"] [class*="border"], [data-atlas="question-main-oeuvre"] .flex');
          (rangee ?? e).remove();
        }
      });
      const continuer = [...carte.querySelectorAll("button")].find((b) => b.textContent.trim() === "Continuer vers le devis");
      continuer.dataset.va = "par-tache";
      continuer.dataset.suitLeChoix = "";
      const retour = [...carte.querySelectorAll("button")].find((b) => b.textContent.trim() === "Revenir en arrière");
      if (retour) retour.dataset.dit = "Dans l'appli : la dictée reste, le devis n'est pas écrit.";
    }

    // ── B. UNE FOIS POUR TOUTES, DANS RÉGLAGES ───────────────────────────
    // Une rangée de la vraie liste, son filet et sa vignette compris ; le
    // choix se pose dedans, sans écran de plus.
    {
      const racine = etat("b-reglages");
      const ligne = feuille(racine, "L'allure de mes devis").closest("a");
      const neuf = document.createElement("div");
      neuf.className = ligne.className.replace("items-center", "items-start");
      neuf.setAttribute("style", ligne.getAttribute("style") ?? "");
      const [filet, , texte] = [...ligne.children];
      // La vignette de « Ce qui s'imprime sur le devis » : une liste cochée.
      const vignette = feuille(racine, "Ce qui s'imprime sur le devis").closest("a").children[1];
      neuf.append(filet.cloneNode(true), vignette.cloneNode(true));
      const corps = document.createElement("span");
      corps.className = texte.className;
      corps.innerHTML =
        '<span class="block text-[18.5px] leading-[1.25]" style="font-family:var(--font-display)">Les travaux dictés</span>';
      corps.appendChild(pastilles("b", "rustTint, #ece9e1"));
      const voir = document.createElement("button");
      voir.type = "button";
      voir.className = "mt-3 text-[14px] font-medium underline";
      voir.style.color = "var(--atlas-rust, #2f3b2f)";
      voir.textContent = "Voir le devis";
      voir.dataset.va = "par-tache";
      voir.dataset.suitLeChoix = "";
      corps.appendChild(voir);
      neuf.appendChild(corps);
      ligne.after(neuf);
    }

    // ── LE DEVIS, TOUT SUR UNE LIGNE ─────────────────────────────────────
    // Les mêmes travaux et le même total : seule la présentation change.
    {
      const racine = etat("une-ligne");
      const croix = [...racine.querySelectorAll('[data-atlas="croix-ligne"]')];
      // La ligne entière : le plus haut parent de sa croix qui n'en porte pas d'autre.
      const lignes = croix.map((c) => {
        let l = c;
        while (l.parentElement && l.parentElement.querySelectorAll('[data-atlas="croix-ligne"]').length === 1) l = l.parentElement;
        return l;
      });
      const premiere = lignes[0];
      lignes.slice(1).forEach((l) => l.remove());
      const description = premiere.querySelector('[aria-label="Description 1"]');
      description.innerHTML =
        "<div>Dépose de l'ancien carrelage, pose de la faïence murale, remplacement de la robinetterie, main d'œuvre, colle flex et joint gris anthracite</div>";
      croix[0].setAttribute("aria-label", "Retirer la ligne");
      const champs = [...premiere.querySelectorAll("input")];
      const total = feuille(racine, "Total HT").parentElement.lastElementChild.textContent.trim();
      const valeurs = { 0: "1", 1: "forfait", 2: total.replace(/\s*€$/, "") };
      champs.forEach((c, i) => {
        if (valeurs[i] === undefined) return;
        c.setAttribute("value", valeurs[i]);
        // La case de l'unité prend la largeur de ce qu'elle porte, comme
        // `ChampUnite` la calcule dans l'appli.
        if (c.style.getPropertyValue("--largeur-unite"))
          c.style.setProperty("--largeur-unite", `calc(${Math.max(4, valeurs[i].length + 1)}ch + 0.5rem)`);
      });
      const montant = [...premiere.querySelectorAll("*")].find(
        (e) => e.childElementCount === 0 && /€$/.test(e.textContent.trim())
      );
      if (montant) montant.textContent = total;
      const prix = feuille(racine, "Poser les prix");
      if (prix) prix.parentElement.remove();
    }
  },
});
console.log("planche écrite :", sortie);
