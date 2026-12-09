// Compose la planche « Lier des lignes en un forfait »
// (`appli/soignee/devis-lier-en-forfait.html`) sur le vrai devis figé par
// `figer.mjs`. Sa demande du 9 décembre 2026 : *« il faut que ça arrive dans
// le devis en lignes séparées, et ensuite on clique sur chaque ligne pour les
// lier et créer des forfaits »*.
//
// Le geste : « Forfait » à côté de « Main d'œuvre » ; on touche les lignes à
// lier, « Lier en un forfait » les remplace par une seule ligne, 1 forfait, au
// prix de leur somme, chaque tâche sur sa ligne dans la description. « Délier »
// rend les lignes telles qu'elles étaient. Les totaux ne bougent jamais.
//   node appli/scripts/devis-lier-en-forfait/composer.mjs <dossier figé> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [F, sortie] = process.argv.slice(2);
const devis = JSON.parse(readFileSync(`${F}/devis.json`, "utf8"));

const STYLE = `
[data-ligne-forfait] { transition: background-color 160ms ease, transform 160ms ease; border-radius: 6px; }
[data-choisir] [data-ligne-forfait] { cursor: pointer; }
[data-choisir] [data-ligne-forfait] [data-atlas="croix-ligne"] { display: none; }
[data-ligne-forfait][aria-checked="true"] { background-color: var(--atlas-rustTint, #ece9e1); transform: scale(0.99); }
.forfait-rond { display: none; position: absolute; right: -6px; top: -2px; width: 26px; height: 26px; border-radius: 999px;
  box-shadow: inset 0 0 0 1.5px var(--atlas-line, rgba(28,28,26,0.25)); place-items: center; color: var(--atlas-cream, #f5f3ee); }
[data-choisir] .forfait-rond { display: grid; }
[data-ligne-forfait][aria-checked="true"] .forfait-rond { background: var(--atlas-plein, #7d9a6d); box-shadow: none; }
.forfait-rond svg { opacity: 0; }
[data-ligne-forfait][aria-checked="true"] .forfait-rond svg { opacity: 1; }
.forfait-barre { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; max-width: 448px; margin: 0 auto; padding: 14px 20px 22px;
  background: linear-gradient(to top, var(--atlas-card, #faf9f5) 78%, transparent); display: none; flex-direction: column; gap: 6px; }
[data-choisir] .forfait-barre { display: flex; }
.forfait-barre button { border: 0; font: inherit; cursor: pointer; }
.forfait-barre .lier { min-height: 48px; border-radius: 999px; font-size: 15px; font-weight: 500;
  background: var(--atlas-plein, #7d9a6d); color: var(--atlas-cream, #f5f3ee); }
.forfait-barre .lier:disabled { opacity: 0.4; cursor: default; }
.forfait-barre .annuler { background: none; font-size: 13px; color: var(--atlas-muted, #8a8578); padding: 6px; }
.forfait-delier { margin-top: 6px; background: none; border: 0; padding: 0; font: inherit; font-size: 13px; font-weight: 600;
  text-decoration: underline; color: var(--atlas-rust, #2f3b2f); cursor: pointer; }
`;

const SCRIPT_EN_PLUS = `
(() => {
  const etat = document.querySelector('[data-planche="devis"]');
  const origine = etat.innerHTML;
  const euros = (n) => n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\\u202f/g, " ") + " €";
  const lire = (t) => Number(String(t).replace(/[^0-9,]/g, "").replace(",", "."));
  const lignes = () => [...etat.querySelectorAll("[data-ligne-forfait]")];
  const choisies = () => lignes().filter((l) => l.getAttribute("aria-checked") === "true");
  const barre = () => etat.querySelector(".forfait-barre .lier");
  const compter = () => {
    const n = choisies().length;
    barre().disabled = n < 2;
    barre().textContent = n < 2 ? "Touchez les lignes à lier" : "Lier " + n + " lignes en un forfait";
  };
  const choisir = (oui) => {
    if (oui) etat.dataset.choisir = ""; else delete etat.dataset.choisir;
    lignes().forEach((l) => l.setAttribute("aria-checked", "false"));
    if (oui) compter();
  };
  const lier = () => {
    const prises = choisies();
    if (prises.length < 2) return;
    const total = prises.reduce((s, l) => s + lire(l.dataset.montant), 0);
    const taches = prises.map((l) => l.dataset.libelle);
    const forfait = prises[0];
    forfait.dataset.forfait = JSON.stringify(prises.map((l) => l.outerHTML));
    forfait.dataset.montant = String(total);
    forfait.dataset.libelle = taches.join(", ");
    forfait.querySelector('[aria-label^="Description"]').innerHTML = taches.map((t) => "<div>" + t + "</div>").join("");
    const champ = (nom) => forfait.querySelector('input[aria-label^="' + nom + '"]');
    champ("Quantité").setAttribute("value", "1"); champ("Quantité").value = "1";
    const unite = champ("Unité");
    unite.setAttribute("value", "forfait"); unite.value = "forfait";
    if (unite.style.getPropertyValue("--largeur-unite")) unite.style.setProperty("--largeur-unite", "calc(8ch + 0.5rem)");
    const pu = euros(total).replace(" €", "");
    champ("Prix unitaire").setAttribute("value", pu); champ("Prix unitaire").value = pu;
    forfait.querySelector("[data-montant-ecrit]").textContent = euros(total);
    forfait.querySelectorAll("[data-mo-de-la-ligne]").forEach((x) => x.remove());
    if (!forfait.querySelector(".forfait-delier")) {
      const d = document.createElement("button");
      d.type = "button"; d.className = "forfait-delier"; d.textContent = "Délier";
      // Sous les tâches qu'il lie : c'est là qu'il les relit.
      forfait.querySelector('[aria-label^="Description"]').after(d);
    }
    prises.slice(1).forEach((l) => l.remove());
    choisir(false);
  };
  const delier = (forfait) => {
    const gabarit = document.createElement("div");
    gabarit.innerHTML = JSON.parse(forfait.dataset.forfait).join("");
    const rendues = [...gabarit.children];
    rendues.forEach((l) => l.setAttribute("aria-checked", "false"));
    forfait.replaceWith(...rendues);
  };
  document.addEventListener("click", (ev) => {
    if (!etat.contains(ev.target) && !ev.target.closest('nav button[data-va="devis"]')) return;
    if (ev.target.closest('nav button[data-va="devis"]')) { etat.innerHTML = origine; return; }
    const cible = ev.target;
    const stop = () => { ev.preventDefault(); ev.stopPropagation(); };
    if (cible.closest("[data-ouvrir-forfait]")) { stop(); choisir(true); return; }
    if (cible.closest(".forfait-barre .annuler")) { stop(); choisir(false); return; }
    if (cible.closest(".forfait-barre .lier")) { stop(); lier(); return; }
    const delie = cible.closest(".forfait-delier");
    if (delie) { stop(); delier(delie.closest("[data-ligne-forfait]")); return; }
    if ("choisir" in etat.dataset) {
      const l = cible.closest("[data-ligne-forfait]");
      stop();
      if (!l) return;
      l.setAttribute("aria-checked", String(l.getAttribute("aria-checked") !== "true"));
      compter();
    }
  }, true);
})();
`;

const css = readFileSync(`${F}/css.txt`, "utf8") + STYLE;

await composer({
  css,
  titre: "Lier des lignes en un forfait",
  surtitre: "Le devis dicté",
  etats: [{ nom: "devis", corps: devis }],
  etapes: [{ va: "devis", mot: "Recommencer" }],
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie,
  retouches: (etat) => {
    document.querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
    const racine = etat("devis");
    const croix = [...racine.querySelectorAll('[data-atlas="croix-ligne"]')];
    croix.forEach((c) => {
      // La ligne entière : le plus haut parent de sa croix qui n'en porte pas d'autre.
      let l = c;
      while (l.parentElement && l.parentElement.querySelectorAll('[data-atlas="croix-ligne"]').length === 1) l = l.parentElement;
      l.dataset.ligneForfait = "";
      l.setAttribute("role", "checkbox");
      l.setAttribute("aria-checked", "false");
      l.dataset.libelle = l.querySelector('[aria-label^="Description"]').textContent.trim();
      const montant = [...l.querySelectorAll("*")].find((e) => e.childElementCount === 0 && /€$/.test(e.textContent.trim()));
      montant.dataset.montantEcrit = "";
      l.dataset.montant = montant.textContent.trim();
      [...l.querySelectorAll("*")]
        .filter((e) => e.childElementCount === 0 && /de main d.œuvre$/.test(e.textContent.trim()))
        .forEach((e) => (e.dataset.moDeLaLigne = ""));
      const rond = document.createElement("span");
      rond.className = "forfait-rond";
      rond.setAttribute("aria-hidden", "true");
      rond.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
      c.parentElement.appendChild(rond);
    });

    // « Forfait » à côté de « Main d'œuvre », la même pastille dorée.
    const mo = racine.querySelector('[data-atlas="poser-main-doeuvre"]');
    const forfait = mo.cloneNode(true);
    forfait.removeAttribute("data-atlas");
    forfait.dataset.ouvrirForfait = "";
    forfait.querySelector("svg").innerHTML =
      '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>';
    [...forfait.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).forEach((n) => n.remove());
    [...forfait.querySelectorAll("*")].filter((e) => e.childElementCount === 0 && e.textContent.trim() === "Main d’œuvre").forEach((e) => (e.textContent = "Forfait"));
    if (!/Forfait/.test(forfait.textContent)) forfait.append("Forfait");
    mo.after(forfait);

    const barre = document.createElement("div");
    barre.className = "forfait-barre";
    barre.innerHTML = '<button type="button" class="lier" disabled>Touchez les lignes à lier</button><button type="button" class="annuler">Annuler</button>';
    racine.appendChild(barre);
  },
});
console.log("planche écrite :", sortie);
