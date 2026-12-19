// Compose la planche « L'acompte se coche quand il est reçu »
// (`appli/soignee/facture-acompte-a-cocher.html`) sur les vrais écrans figés
// par `figer.mjs`. Sa demande du 17 décembre 2026, sa capture de la facture à
// l'appui : *« il faudrait que l'acompte soit décoché par défaut ! mais
// facilement recochable, si il a été payé ou si un virement a été reçu que
// l'appli capte que c'est sur ce devis une fois que l'utilisateur l'a accepté
// il se remet automatiquement »*. Puis, devant la première planche (19 décembre
// 2026) : *« Fait qlqc de plus jolie pour choisir le mode de règlement »*.
//
// Aujourd'hui, « Règlement reçu » pose l'acompte du devis comme REÇU dès
// l'appui (chèque, daté du jour) : le net à payer baisse d'argent qui n'est
// peut-être pas arrivé. Proposé : chaque acompte du devis arrive dans
// « Règlements reçus », décoché, sans rien retirer au net ; un appui sur son
// rond demande le moyen et le coche ; un second appui le décoche. Le moyen se
// choisit sur quatre tuiles dessinées, en deux formes à comparer : A, une
// feuille qui monte du bas (la coquille de `BottomSheet.tsx`) ; B, une rangée
// sous la ligne. Un virement que la banque relie à l'acompte du devis pose la
// question sur l'accueil ; « Oui » le coche tout seul.
//   node appli/scripts/facture-acompte-a-cocher/composer.mjs <dossier figé> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [F, sortie] = process.argv.slice(2);
const lire = (nom) => JSON.parse(readFileSync(`${F}/${nom}.json`, "utf8"));
const facture = lire("facture-sans");

// Les quatre moyens, dans l'ordre de l'appli (`MOYENS_PROPOSES`,
// `src/lib/acomptes-facture.ts:32`). Le trait de `IconeTrait.tsx` : 24 de côté,
// 1,75 d'épaisseur, bouts ronds. Virement et carte sont ses tracés `banque` et
// `carte` ; le chèque et le billet sont dessinés ici, du même trait.
const MOYENS = [
  ["Chèque", '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h7M6 14.6c1-1.5 1.9-1.6 2.4-.5s1.4 1.1 2.3-.2c.5-.7 1-.8 1.5-.1M15.5 14.5h3"/>'],
  ["Virement", '<path d="M3.5 9.5L12 4.5l8.5 5M5.5 9.5v8M9.8 9.5v8M14.2 9.5v8M18.5 9.5v8M3.5 19.5h17"/>'],
  ["Espèces", '<rect x="2.5" y="6.5" width="19" height="11" rx="1.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5h.01M18 14.5h.01"/>'],
  ["Carte", '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 14.5h3"/>'],
];
const tuiles = (classe) =>
  MOYENS.map(
    ([mot, trace]) =>
      `<button type="button" class="${classe}" data-moyen-choisi="${mot.toLowerCase()}" aria-pressed="false">` +
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${trace}</svg>` +
      `<span>${mot}</span></button>`
  ).join("");

const STYLE = `
.acompte-rond { position: relative; display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 999px; cursor: pointer;
  background: transparent; box-shadow: inset 0 0 0 1.5px var(--atlas-ink, #1c1c1a); color: var(--atlas-card, #faf9f5);
  transition: background-color 160ms ease, box-shadow 160ms ease; }
.acompte-rond::before { content: ""; position: absolute; inset: -11px; }
.acompte-rond svg { opacity: 0; transition: opacity 120ms ease; }
.acompte-rond[aria-checked="true"] { background: var(--atlas-plein, #7d9a6d); box-shadow: none; }
.acompte-rond[aria-checked="true"] svg { opacity: 1; }

/* A. La feuille du bas : la coquille de BottomSheet.tsx:19-28 (voile à 35 %,
   coins de 26 px, fond crème, 24 px de côté), quatre grandes tuiles dedans. */
.moyen-voile { position: fixed; inset: 0; z-index: 85; display: flex; align-items: flex-end; background: rgba(0,0,0,0);
  pointer-events: none; transition: background-color 260ms ease; }
.moyen-voile[data-ouverte] { background: rgba(0,0,0,0.35); pointer-events: auto; }
.moyen-feuille { width: 100%; max-width: 448px; margin: 0 auto; padding: 12px 24px 36px; border-radius: 26px 26px 0 0;
  background: var(--atlas-cream, #f5f3ee); transform: translateY(100%); transition: transform 340ms cubic-bezier(0.16, 1, 0.3, 1); }
.moyen-voile[data-ouverte] .moyen-feuille { transform: none; }
.moyen-poignee { display: flex; align-items: center; justify-content: center; width: 100%; height: 28px; margin: 0 auto 12px; padding: 0; border: 0; background: none; cursor: pointer; }
.moyen-poignee span { width: 40px; height: 4px; border-radius: 999px; background: var(--atlas-line, rgba(28,28,26,0.12)); }
.moyen-titre { margin: 0; font-family: var(--font-display); font-size: 26px; line-height: 1.15; color: var(--atlas-ink, #1c1c1a); }
.moyen-somme { margin: 6px 0 20px; font-size: 14.5px; color: var(--atlas-inkSoft, #4a4a44); font-variant-numeric: tabular-nums; }
.moyen-grille { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.moyen-tuile { display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; gap: 18px; min-height: 96px; padding: 16px;
  border: 0; border-radius: 16px; background: var(--atlas-card, #faf9f5); box-shadow: inset 0 0 0 1.5px var(--atlas-line, rgba(28,28,26,0.12));
  color: var(--atlas-ink, #1c1c1a); font: inherit; font-size: 16.5px; font-weight: 500; text-align: left; cursor: pointer;
  transition: background-color 180ms ease, box-shadow 180ms ease, color 180ms ease, transform 120ms ease; }
.moyen-tuile svg { width: 28px; height: 28px; color: var(--atlas-or, #B98B47); transition: color 180ms ease; }
.moyen-annuler { display: block; width: 100%; min-height: 48px; margin-top: 12px; border: 0; background: none; font: inherit; font-size: 15px; font-weight: 500;
  color: var(--atlas-inkSoft, #4a4a44); cursor: pointer; }

/* B. Sous la ligne : la même tuile, en rangée de quatre, qui s'ouvre sur place. */
.moyen-rang { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 0 -8px; overflow: hidden;
  max-height: 0; opacity: 0; transition: max-height 280ms cubic-bezier(0.16, 1, 0.3, 1), opacity 200ms ease, margin 280ms ease; }
.moyen-rang[data-ouverte] { max-height: 96px; opacity: 1; margin: 6px -8px 12px; }
.moyen-petite { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; min-height: 72px; padding: 10px 4px;
  border: 0; border-radius: 14px; background: var(--atlas-card, #faf9f5); box-shadow: inset 0 0 0 1.5px var(--atlas-line, rgba(28,28,26,0.12));
  color: var(--atlas-ink, #1c1c1a); font: inherit; font-size: 13.5px; font-weight: 500; cursor: pointer;
  transition: background-color 180ms ease, box-shadow 180ms ease, color 180ms ease, transform 120ms ease; }
.moyen-petite svg { width: 24px; height: 24px; color: var(--atlas-or, #B98B47); transition: color 180ms ease; }

.moyen-tuile:active, .moyen-petite:active { transform: scale(0.97); }
.moyen-tuile[aria-pressed="true"], .moyen-petite[aria-pressed="true"] { background: var(--atlas-plein, #7d9a6d); box-shadow: none; color: var(--atlas-card, #faf9f5); }
.moyen-tuile[aria-pressed="true"] svg, .moyen-petite[aria-pressed="true"] svg { color: var(--atlas-card, #faf9f5); }
.moyen-tuile:focus-visible, .moyen-petite:focus-visible, .acompte-rond:focus-visible { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .moyen-voile, .moyen-feuille, .moyen-rang, .moyen-tuile, .moyen-petite { transition: none; }
}

/* La tête de la planche donne au fil de l'accueil un cadre de 584 px au lieu
   de 281 : l'accrochage « proximity » y attrape la carte suivante et recale la
   carte du virement sous « Créer un devis » à chaque fois que l'état se
   montre, ce que l'appli ne fait pas (mesuré : 184 px, même remis à 0). */
[data-planche="accueil"] .atlas-fil-defile { scroll-snap-type: none; }
`;

const SCRIPT_EN_PLUS = `
(() => {
  const aujourdHui = new Date().toLocaleDateString("fr-FR");
  const etatDe = (el) => el.closest("[data-planche]");
  const fermer = (etat) => {
    const voile = etat.querySelector(".moyen-voile");
    if (voile) delete voile.dataset.ouverte;
    const rang = etat.querySelector(".moyen-rang");
    if (rang) delete rang.dataset.ouverte;
    etat.querySelectorAll("[data-moyen-choisi]").forEach((t) => t.setAttribute("aria-pressed", "false"));
  };
  const cocher = (ligne, moyen, jour) => {
    const etat = etatDe(ligne);
    ligne.querySelector(".acompte-rond").setAttribute("aria-checked", String(Boolean(moyen)));
    ligne.querySelector("[data-sous-le-nom]").textContent = moyen ? jour : ligne.dataset.moment;
    ligne.querySelector("[data-moyen]").textContent = moyen || "";
    etat.querySelector('[data-atlas="net-a-payer"]').textContent = moyen ? ligne.dataset.netApres : ligne.dataset.netAvant;
    fermer(etat);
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
      const etat = etatDe(ligne);
      if (rond.getAttribute("aria-checked") === "true") { cocher(ligne, null); return; }
      const voile = etat.querySelector(".moyen-voile");
      if (voile) { voile.dataset.ouverte = ""; return; }
      const rang = etat.querySelector(".moyen-rang");
      if ("ouverte" in rang.dataset) fermer(etat); else rang.dataset.ouverte = "";
      return;
    }
    const tuile = cible.closest("[data-moyen-choisi]");
    if (tuile) {
      stop();
      const etat = etatDe(tuile);
      if (tuile.getAttribute("aria-pressed") === "true") return;
      tuile.setAttribute("aria-pressed", "true");
      // Le temps de voir la tuile choisie se remplir, puis la ligne se coche.
      setTimeout(() => cocher(etat.querySelector("[data-acompte]"), tuile.dataset.moyenChoisi, aujourdHui), 260);
      return;
    }
    if (cible.closest(".moyen-poignee, .moyen-annuler") || cible.classList.contains("moyen-voile")) { stop(); fermer(etatDe(cible)); return; }
    if (cible.closest(".moyen-feuille")) { stop(); return; }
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
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    document.querySelectorAll("[data-planche]:not([hidden])").forEach(fermer);
  });
})();
`;

await composer({
  css: readFileSync(`${F}/css.txt`, "utf8") + STYLE,
  titre: "L'acompte se coche quand il est reçu",
  surtitre: "La facture",
  etats: [
    { nom: "facture", corps: facture },
    { nom: "facture-b", corps: facture },
    { nom: "accueil", corps: lire("accueil") },
    { nom: "facture-oui", corps: facture },
  ],
  etapes: [
    { va: "facture", mot: "A, la feuille" },
    { va: "facture-b", mot: "B, sous la ligne" },
    { va: "accueil", mot: "Un virement arrive" },
    { va: "facture-oui", mot: "Après « Oui »" },
  ],
  donnees: {
    avec: lire("facture-avec").html,
    oui: lire("accueil-oui").html,
    devis: lire("donnees").devis,
    feuille: tuiles("moyen-tuile"),
    rang: tuiles("moyen-petite"),
  },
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
    const nomAcompte = ligneVraie.querySelector('[data-atlas="nom-acompte"]').textContent;
    const CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

    // La facture : l'acompte du devis arrive décoché, et ne retire rien au net.
    for (const nom of ["facture", "facture-b", "facture-oui"]) {
      const racine = etat(nom);
      const bloc = racine.querySelector('[data-atlas="reglements-recus"]');
      const entete = document.importNode(enteteVraie, true);
      const ligne = document.importNode(ligneVraie, true);
      ligne.removeAttribute("data-atlas");
      ligne.dataset.acompte = "";
      ligne.dataset.moment = "à la signature";
      ligne.dataset.netAvant = netAvant;
      ligne.dataset.netApres = netApres;
      ligne.children[0].innerHTML = '<button type="button" class="acompte-rond" role="checkbox" aria-checked="false" aria-label="' + nomAcompte + ' reçu">' + CHECK + "</button>";
      const sous = ligne.children[1].querySelector("small");
      sous.dataset.sousLeNom = "";
      sous.textContent = "à la signature";
      ligne.children[2].dataset.moyen = "";
      ligne.children[2].textContent = "";
      ligne.lastElementChild.textContent = montant;
      bloc.querySelector("p").after(entete, ligne);

      if (nom === "facture-b") {
        // B : la rangée s'ouvre sous la ligne, à sa place.
        const rang = document.createElement("div");
        rang.className = "moyen-rang";
        rang.innerHTML = d.rang;
        ligne.after(rang);
      } else {
        // A : la feuille du bas, posée sur tout l'écran.
        const voile = document.createElement("div");
        voile.className = "moyen-voile";
        voile.innerHTML =
          '<div class="moyen-feuille" role="dialog" aria-label="Comment l’acompte a été reçu">' +
          '<button type="button" class="moyen-poignee" aria-label="Refermer"><span></span></button>' +
          '<p class="moyen-titre">' + nomAcompte + "</p>" +
          '<p class="moyen-somme">' + montant + ", reçu aujourd’hui</p>" +
          '<div class="moyen-grille">' + d.feuille + "</div>" +
          '<button type="button" class="moyen-annuler">Annuler</button></div>';
        racine.appendChild(voile);
      }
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
