// Compose la planche « L'acompte se coche quand il est reçu »
// (`appli/soignee/facture-acompte-a-cocher.html`) sur les vrais écrans figés
// par `figer.mjs`. Sa demande du 17 décembre 2026, sa capture de la facture à
// l'appui : *« il faudrait que l'acompte soit décoché par défaut ! mais
// facilement recochable, si il a été payé ou si un virement a été reçu que
// l'appli capte que c'est sur ce devis une fois que l'utilisateur l'a accepté
// il se remet automatiquement »*.
//
// Aujourd'hui, « Règlement reçu » pose l'acompte du devis comme REÇU dès
// l'appui (chèque, daté du jour) : le net à payer baisse d'argent qui n'est
// peut-être pas arrivé. Proposé : chaque acompte du devis arrive dans
// « Règlements reçus », décoché, sans rien retirer au net ; un appui sur son
// rond demande le moyen (le même choix que « Facture acquittée ») et le coche ;
// un second appui le décoche. Un virement que la banque relie à l'acompte du
// devis pose la question sur l'accueil ; « Oui » le coche tout seul.
//   node appli/scripts/facture-acompte-a-cocher/composer.mjs <dossier figé> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [F, sortie] = process.argv.slice(2);
const lire = (nom) => JSON.parse(readFileSync(`${F}/${nom}.json`, "utf8"));
const facture = lire("facture-sans");
const donnees = {
  avec: lire("facture-avec").html,
  moyen: lire("moyen").html,
  oui: lire("accueil-oui").html,
  devis: lire("donnees").devis,
};

const STYLE = `
.acompte-rond { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 999px; cursor: pointer;
  background: transparent; box-shadow: inset 0 0 0 1.5px var(--atlas-ink, #1c1c1a); color: var(--atlas-card, #faf9f5);
  transition: background-color 160ms ease, box-shadow 160ms ease; }
.acompte-rond::before { content: ""; position: absolute; inset: -11px; }
.acompte-rond { position: relative; }
.acompte-rond svg { opacity: 0; transition: opacity 120ms ease; }
.acompte-rond[aria-checked="true"] { background: var(--atlas-plein, #7d9a6d); box-shadow: none; }
.acompte-rond[aria-checked="true"] svg { opacity: 1; }
[data-choix-acompte] { margin: 2px 0 10px; }
/* La tête de la planche donne au fil de l'accueil un cadre de 584 px au lieu
   de 281 : l'accrochage « proximity » y attrape la carte suivante et recale la
   carte du virement sous « Créer un devis » à chaque fois que l'état se
   montre, ce que l'appli ne fait pas (mesuré : 184 px, même remis à 0). */
[data-planche="accueil"] .atlas-fil-defile { scroll-snap-type: none; }
`;

const SCRIPT_EN_PLUS = `
(() => {
  const aujourdHui = new Date().toLocaleDateString("fr-FR");
  const cocher = (ligne, moyen, jour) => {
    const rond = ligne.querySelector(".acompte-rond");
    const etat = ligne.closest("[data-planche]");
    rond.setAttribute("aria-checked", String(Boolean(moyen)));
    ligne.querySelector("[data-sous-le-nom]").textContent = moyen ? jour : ligne.dataset.moment;
    ligne.querySelector("[data-moyen]").textContent = moyen || "";
    etat.querySelector('[data-atlas="net-a-payer"]').textContent = moyen ? ligne.dataset.netApres : ligne.dataset.netAvant;
    const choix = etat.querySelector("[data-choix-acompte]");
    if (choix) choix.hidden = true;
  };
  const reponse = (carte, oui) => {
    carte.querySelector('[data-atlas="question-virement"]').hidden = oui;
    carte.querySelector('[data-atlas="virement-repondu"]').hidden = !oui;
  };
  document.addEventListener("click", (ev) => {
    const cible = ev.target;
    const stop = () => { ev.preventDefault(); ev.stopPropagation(); };
    const rond = cible.closest(".acompte-rond");
    if (rond) {
      stop();
      const ligne = rond.closest("[data-acompte]");
      const choix = ligne.closest("[data-planche]").querySelector("[data-choix-acompte]");
      if (rond.getAttribute("aria-checked") === "true") cocher(ligne, null);
      else choix.hidden = !choix.hidden;
      return;
    }
    const moyen = cible.closest("[data-choix-acompte] button");
    if (moyen) {
      stop();
      const ligne = moyen.closest("[data-planche]").querySelector("[data-acompte]");
      cocher(ligne, moyen.textContent.trim().toLowerCase(), aujourdHui);
      return;
    }
    const carte = cible.closest('[data-atlas="carte-virement"]');
    if (carte && cible.closest('[data-atlas="oui-virement"]')) { stop(); reponse(carte, true); return; }
    if (carte && cible.closest('[data-atlas="virement-repondu"] button')) { stop(); reponse(carte, false); return; }
    if (carte && cible.closest('[data-atlas="non-virement"]')) {
      stop();
      const dit = document.querySelector(".planche-dit");
      dit.textContent = "Dans l'appli : la carte se range, et l'acompte reste à cocher sur la facture.";
      dit.classList.add("visible");
      setTimeout(() => dit.classList.remove("visible"), 2600);
    }
  }, true);
})();
`;

await composer({
  css: readFileSync(`${F}/css.txt`, "utf8") + STYLE,
  titre: "L'acompte se coche quand il est reçu",
  surtitre: "La facture",
  etats: [
    { nom: "facture", corps: facture },
    { nom: "accueil", corps: lire("accueil") },
    { nom: "facture-oui", corps: facture },
  ],
  etapes: [
    { va: "facture", mot: "La facture" },
    { va: "accueil", mot: "Un virement arrive" },
    { va: "facture-oui", mot: "Après « Oui »" },
  ],
  donnees,
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie,
  retouches: (etat, d) => {
    document.querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
    const lu = (html) => new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
    const avec = lu(d.avec);
    const blocAvec = avec.querySelector('[data-atlas="reglements-recus"]');
    const enteteVraie = blocAvec.querySelector("p + div");
    const ligneVraie = blocAvec.querySelector('[data-atlas="reglement-recu"]');
    const netAvant = document.querySelector('[data-planche="facture"] [data-atlas="net-a-payer"]').textContent;
    const netApres = blocAvec.querySelector('[data-atlas="net-a-payer"]').textContent;
    const montant = ligneVraie.lastElementChild.textContent;
    const choixVrai = lu(d.moyen).querySelector('[data-atlas="moyen-du-solde"]');
    const CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

    // La facture : l'acompte du devis arrive décoché, et ne retire rien au net.
    for (const nom of ["facture", "facture-oui"]) {
      const racine = etat(nom);
      const bloc = racine.querySelector('[data-atlas="reglements-recus"]');
      const entete = document.importNode(enteteVraie, true);
      const ligne = document.importNode(ligneVraie, true);
      ligne.removeAttribute("data-atlas");
      ligne.dataset.acompte = "";
      ligne.dataset.moment = "à la signature";
      ligne.dataset.netAvant = netAvant;
      ligne.dataset.netApres = netApres;
      ligne.children[0].innerHTML = '<button type="button" class="acompte-rond" role="checkbox" aria-checked="false" aria-label="Acompte 30 % reçu">' + CHECK + "</button>";
      const sous = ligne.children[1].querySelector("small");
      sous.dataset.sousLeNom = "";
      sous.textContent = "à la signature";
      ligne.children[2].dataset.moyen = "";
      ligne.children[2].textContent = "";
      ligne.lastElementChild.textContent = montant;
      bloc.querySelector("p").after(entete, ligne);
      const choix = document.importNode(choixVrai, true);
      choix.removeAttribute("data-atlas");
      choix.dataset.choixAcompte = "";
      choix.hidden = true;
      ligne.after(choix);
    }

    // Après « Oui » : coché par la banque, en virement, le jour du virement.
    const cochee = etat("facture-oui").querySelector("[data-acompte]");
    cochee.querySelector(".acompte-rond").setAttribute("aria-checked", "true");
    cochee.querySelector("[data-sous-le-nom]").textContent = "19/12/2026";
    cochee.querySelector("[data-moyen]").textContent = "virement";
    etat("facture-oui").querySelector('[data-atlas="net-a-payer"]').textContent = netApres;

    // L'accueil : la vraie carte, reliée à l'acompte du devis au lieu d'une facture.
    const carte = etat("accueil").querySelector('[data-atlas="carte-virement"]');
    const textes = [...carte.querySelectorAll("p")];
    textes.find((p) => /€/.test(p.textContent)).textContent = montant;
    const question = carte.querySelector('[data-atlas="question-virement"] p');
    question.textContent = "C'est l'acompte 30 % du devis n° " + d.devis + " ?";
    const repondu = document.importNode(lu(d.oui).querySelector('[data-atlas="virement-repondu"]'), true);
    repondu.querySelector("p").textContent = "L'acompte 30 % du devis n° " + d.devis + " est reçu. Il est coché sur sa facture.";
    repondu.hidden = true;
    carte.querySelector('[data-atlas="question-virement"]').after(repondu);
  },
});
console.log("planche écrite :", sortie);
