// Compose la planche des espèces au-delà de 1 000 € (`appli/soignee/especes-plafond.html`)
// sur le VRAI écran « Il vous a payé », figé par `figer.mts`. Seul s'ajoute
// l'avertissement, là où l'écran dit déjà ses refus, sous le montant. Usage :
//   node appli/scripts/especes-plafond/composer.mjs <dossier de figer.mts> <sortie.html>
//
// La règle (docs/coins-du-ticket-et-fec.md) : code monétaire et financier,
// art. L112-6 et D112-3, 1 000 € pour un client domicilié en France,
// particulier ou entreprise ; amende jusqu'à 5 %, moitié chacun (service-public
// F10999). L'avertissement n'empêche rien : l'argent est reçu, il se note tel
// quel, sans quoi les comptes mentiraient.
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}`, "utf8"));

const GESTES = `
(() => {
  const montant = (v) => Number(String(v).replace(/\\s/g, "").replace(",", ".")) || 0;
  const peindre = () => document.querySelectorAll('[data-planche="especes"] [data-atlas="paiement-montant"]').forEach((i) => {
    const plus = montant(i.value) > 1000;
    i.closest('[data-planche]').querySelectorAll("[data-plafond-especes]").forEach((e) => { e.hidden = !plus; });
  });
  document.addEventListener("input", (ev) => { if (ev.target.matches('[data-atlas="paiement-montant"]')) peindre(); });
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest('[data-planche="especes"] [data-atlas="paiement-tout-le-reste"]');
    if (!b) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    b.closest('[data-planche]').querySelector('[data-atlas="paiement-montant"]').value = "1 440,00";
    peindre();
    const d = document.querySelector(".planche-dit");
    d.textContent = "Tout le reste en espèces : plus de 1 000 €.";
    d.classList.add("visible");
    setTimeout(() => d.classList.remove("visible"), 2600);
  }, true);
  peindre();
})();
`;

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Plus de 1 000 € en espèces",
  surtitre: "Pour mon comptable",
  etapes: [
    { va: "cheque", mot: "Par chèque" },
    { va: "especes", mot: "En espèces" },
  ],
  etats: [
    { nom: "cheque", corps: lire("1-cheque.json") },
    { nom: "especes", corps: lire("2-especes.json") },
  ],
  scriptEnPlus: GESTES,
  retouches: (etat) => {
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    for (const nom of ["cheque", "especes"]) {
      const e = etat(nom);
      e.querySelector('[data-atlas="paiement-moyen-especes"]').dataset.va = "especes";
      e.querySelector('[data-atlas="paiement-moyen-cheque"]').dataset.va = "cheque";
      for (const m of ["virement", "carte"]) e.querySelector(`[data-atlas="paiement-moyen-${m}"]`).dataset.dit = "Dans l'appli : le paiement se note par ce moyen. Rien à dire au-delà de 1 000 €.";
      const noter = e.querySelector('[data-atlas="paiement-noter"]');
      noter.dataset.dit = nom === "especes"
        ? "Dans l'appli : le paiement se note tel qu'il a été reçu, et vous revenez à Terminés. L'avertissement n'empêche rien."
        : "Dans l'appli : le paiement se note, et vous revenez à Terminés.";
      e.querySelectorAll("a, button").forEach((b) => {
        if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim() + " ».";
      });
    }
    // L'avertissement, sous le montant : là où l'écran dit déjà ses refus.
    const e = etat("especes");
    const resteBouton = e.querySelector('[data-atlas="paiement-tout-le-reste"]');
    resteBouton.parentElement.after(
      html(`<div class="mt-4 rounded-xl px-3.5 py-3" style="background-color: var(--atlas-carteAmbreFond, #ede3d2); color: var(--atlas-ink, #1c1c1a);" data-atlas="plafond-especes" data-plafond-especes role="status">
        <p class="text-[14px] font-bold" style="color: var(--atlas-carteAmbreTexte, #806031);">Plus de 1 000 € en espèces</p>
        <p class="mt-1.5 text-[14px] leading-[1.45]">La loi l'interdit quand le client vit en France, particulier ou entreprise. L'amende, jusqu'à 5 % de la somme, se partage entre vous et lui. Au-delà de 1 000 €, chèque ou virement.</p>
      </div>`)
    );
  },
  sortie: SORTIE,
});
