// Compose la planche « Les acomptes au fil du chantier »
// (`appli/soignee/acomptes-au-fil-du-chantier.html`) sur les vrais écrans
// figés par `figer.mjs`. Sa demande du 19 décembre 2026 : *« il faut qu'il soit
// noté en tant que chèque. Et comment on peut faire pour l'ajouter avant la
// facture ? Si c'est un chantier qui dure sur 6 mois, il faut pouvoir noter
// tous les acomptes. Il y en aura peut-être 5 ou 6. Il faut les noter au fur
// et à mesure. »*
//
// Aujourd'hui, un acompte ne se note que sur la facture, et la facture ne naît
// qu'à « Créer la facture », qui arrête le chantier. Proposé : une ligne
// « Les acomptes » dans la feuille du chantier, au planning ; elle déplie ceux
// qui sont notés et « Noter un acompte », qui ouvre la feuille du moyen de
// l'appli (ses quatre tuiles) avec un montant à taper. Pas de limite de
// nombre. La banque écrit « Chèque déposé » quand son libellé le dit, relie la
// remise au chèque déjà noté, et note en chèque celui qui ne l'était pas. À la
// facture, ils arrivent tous cochés.
//   node appli/scripts/acomptes-au-fil-du-chantier/composer.mjs <dossier figé> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [F, sortie] = process.argv.slice(2);
const lire = (nom) => JSON.parse(readFileSync(`${F}/${nom}.json`, "utf8"));

const STYLE = `
.acomptes-ligne { width: 100%; border: 0; background: none; font: inherit; cursor: pointer; text-align: left; }
.acomptes-liste { overflow: hidden; max-height: 0; opacity: 0; transition: max-height 320ms cubic-bezier(0.16, 1, 0.3, 1), opacity 200ms ease; }
.acomptes-liste[data-ouverte] { max-height: 640px; opacity: 1; }
.acompte-note { display: grid; grid-template-columns: 92px 1fr auto; align-items: center; gap: 10px; width: 100%; min-height: 48px; padding: 0 4px;
  border: 0; border-top: 1px solid var(--atlas-lineSoft, rgba(28,28,26,0.07)); background: none; font: inherit; font-size: 14.5px;
  color: var(--atlas-ink, #1c1c1a); text-align: left; cursor: pointer; font-variant-numeric: tabular-nums; transition: background-color 600ms ease; }
.acompte-note[data-neuf] { background: var(--atlas-rustTint, #ece9e1); }
.acompte-note .acompte-moyen { display: flex; align-items: center; gap: 8px; color: var(--atlas-inkSoft, #4a4a44); }
.acompte-note .acompte-moyen svg { width: 18px; height: 18px; color: var(--atlas-or, #B98B47); flex: none; }
.acompte-note .acompte-montant { text-align: right; white-space: nowrap; }
.acomptes-noter { display: block; width: 100%; min-height: 52px; margin: 10px 0 6px; border: 0; border-radius: 999px; background: none; font: inherit;
  font-size: 15.5px; font-weight: 600; color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 0 0 1.5px var(--atlas-ink, #1c1c1a); cursor: pointer; }
.acomptes-noter:active { transform: scale(0.98); }

[data-feuille-acompte][hidden] { display: none !important; }
[data-feuille-acompte] .atlas-feuille { animation: acompte-monte 340ms cubic-bezier(0.16, 1, 0.3, 1); }
@keyframes acompte-monte { from { transform: translateY(100%); } to { transform: none; } }
.acompte-somme { display: flex; align-items: baseline; gap: 8px; margin: 14px 0 4px; padding-bottom: 8px; border-bottom: 1.5px solid var(--atlas-ink, #1c1c1a); }
.acompte-somme input { flex: 1; min-width: 0; border: 0; background: none; padding: 0; font-family: var(--font-display); font-size: 34px; line-height: 1.1;
  color: var(--atlas-ink, #1c1c1a); font-variant-numeric: tabular-nums; outline: none; }
.acompte-somme input::placeholder { color: var(--atlas-muted, #8a8578); opacity: 0.45; }
.acompte-somme span { font-family: var(--font-display); font-size: 28px; color: var(--atlas-ink, #1c1c1a); }
.acompte-somme[data-manque] { animation: acompte-manque 360ms ease; }
@keyframes acompte-manque { 25% { transform: translateX(-6px); } 50% { transform: translateX(5px); } 75% { transform: translateX(-3px); } }
.acompte-jour { display: inline-flex; align-items: center; min-height: 44px; margin: 0 0 14px; padding: 0; border: 0; background: none; font: inherit;
  font-size: 14.5px; color: var(--atlas-inkSoft, #4a4a44); text-decoration: underline; text-decoration-style: dotted; text-underline-offset: 4px; cursor: pointer; }
.acompte-jour-choix { display: block; min-height: 44px; margin: 0 0 14px; font: inherit; font-size: 16px; color: var(--atlas-ink, #1c1c1a); }
[data-feuille-acompte][data-sans-montant] [data-atlas="tuile-moyen"] { opacity: 0.45; }
.acompte-retirer { display: block; width: 100%; min-height: 48px; margin-top: 8px; border: 0; background: none; font: inherit; font-size: 15px; font-weight: 500;
  color: var(--atlas-rust, #a4502f); cursor: pointer; }
@media (prefers-reduced-motion: reduce) {
  .acomptes-liste, .acompte-note, [data-feuille-acompte] .atlas-feuille, .acompte-somme { transition: none; animation: none; }
}
/* Le fil de l'accueil : son accrochage recale la carte quand l'état se montre
   (mesuré sur la planche de l'acompte à cocher, 19 décembre 2026). */
[data-planche="banque"] .atlas-fil-defile, [data-planche="oublie"] .atlas-fil-defile { scroll-snap-type: none; }
`;

const SCRIPT_EN_PLUS = `
(() => {
  const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  const lu = (texte) => Number(String(texte).replace(/[\\s\\u202f\\u00a0€]/g, "").replace(",", "."));
  const MOTS = { cheque: "chèque", virement: "virement", especes: "espèces", carte: "carte" };
  const etat = document.querySelector('[data-planche="chantier"]');
  const feuille = etat.querySelector("[data-feuille-acompte]");
  const liste = etat.querySelector(".acomptes-liste");
  const ligne = etat.querySelector(".acomptes-ligne");
  const champ = feuille.querySelector(".acompte-somme input");
  const jour = feuille.querySelector(".acompte-jour");
  const jourChoix = feuille.querySelector(".acompte-jour-choix");
  const retirer = feuille.querySelector(".acompte-retirer");
  const titre = feuille.querySelector('[data-atlas="feuille-du-moyen"] > p');
  const aujourdHui = new Date().toLocaleDateString("fr-FR");
  let enCorrection = null;

  const notes = () => [...liste.querySelectorAll(".acompte-note")];
  const recompter = () => {
    const total = notes().reduce((s, n) => s + Number(n.dataset.montant), 0);
    ligne.querySelector("[data-total]").textContent = euros.format(total);
  };
  const dateDe = () => (jourChoix.hidden || !jourChoix.value ? aujourdHui : jourChoix.value.split("-").reverse().join("/"));
  const peutNoter = () => lu(champ.value) > 0;
  const surveiller = () => { if (peutNoter()) delete feuille.dataset.sansMontant; else feuille.dataset.sansMontant = ""; };
  const ouvrir = (note) => {
    enCorrection = note;
    feuille.querySelectorAll('[data-atlas="tuile-moyen"]').forEach((t) => t.setAttribute("aria-pressed", String(Boolean(note) && t.dataset.moyen === note.dataset.moyen)));
    titre.textContent = "Acompte " + (note ? notes().indexOf(note) + 1 : notes().length + 1);
    champ.value = note ? euros.format(Number(note.dataset.montant)).replace(/\\s?€/, "") : "";
    jourChoix.hidden = true;
    jour.hidden = false;
    jour.textContent = note ? "reçu le " + note.dataset.jour : "reçu aujourd’hui";
    retirer.hidden = !note;
    surveiller();
    feuille.hidden = false;
    if (!note) setTimeout(() => champ.focus(), 360);
  };
  const fermer = () => { feuille.hidden = true; enCorrection = null; };
  const icone = (moyen) => feuille.querySelector('[data-atlas="tuile-moyen"][data-moyen="' + moyen + '"] svg').outerHTML;
  const remplir = (note, moyen, montant, date) => {
    note.dataset.moyen = moyen;
    note.dataset.montant = String(montant);
    note.dataset.jour = date;
    note.innerHTML = "<span>" + date + "</span><span class=\\"acompte-moyen\\">" + icone(moyen) + MOTS[moyen] + "</span><span class=\\"acompte-montant\\">" + euros.format(montant) + "</span>";
  };
  const noter = (moyen) => {
    const montant = lu(champ.value);
    let note = enCorrection;
    if (!note) {
      note = document.createElement("button");
      note.type = "button";
      note.className = "acompte-note";
      liste.querySelector(".acomptes-noter").before(note);
    }
    remplir(note, moyen, montant, enCorrection ? (jourChoix.hidden ? note.dataset.jour : dateDe()) : dateDe());
    fermer();
    recompter();
    note.dataset.neuf = "";
    setTimeout(() => delete note.dataset.neuf, 900);
  };

  notes().forEach((n) => remplir(n, n.dataset.moyen, Number(n.dataset.montant), n.dataset.jour));
  recompter();
  champ.addEventListener("input", surveiller);
  document.addEventListener("click", (ev) => {
    const cible = ev.target;
    const stop = () => { ev.preventDefault(); ev.stopPropagation(); };
    if (cible.closest(".acomptes-ligne")) {
      stop();
      const ouverte = "ouverte" in liste.dataset;
      if (ouverte) delete liste.dataset.ouverte; else liste.dataset.ouverte = "";
      ligne.setAttribute("aria-expanded", String(!ouverte));
      return;
    }
    if (cible.closest(".acomptes-noter")) { stop(); ouvrir(null); return; }
    const note = cible.closest(".acompte-note");
    if (note) { stop(); ouvrir(note); return; }
    if (!cible.closest("[data-feuille-acompte]")) return;
    // Un champ garde son geste (le clavier, le calendrier) : on l'isole
    // seulement du « Dans l'appli » de la planche.
    if (cible.closest("input, label")) { ev.stopPropagation(); return; }
    stop();
    const tuile = cible.closest('[data-atlas="tuile-moyen"]');
    if (tuile) {
      if (!peutNoter()) {
        const somme = feuille.querySelector(".acompte-somme");
        delete somme.dataset.manque; void somme.offsetWidth; somme.dataset.manque = "";
        champ.focus();
        return;
      }
      feuille.querySelectorAll('[data-atlas="tuile-moyen"]').forEach((t) => t.setAttribute("aria-pressed", String(t === tuile)));
      // Le temps de voir la tuile choisie se remplir, puis l'acompte est noté.
      setTimeout(() => noter(tuile.dataset.moyen), 260);
      return;
    }
    if (cible.closest(".acompte-jour")) { jour.hidden = true; jourChoix.hidden = false; jourChoix.focus(); return; }
    if (cible.closest(".acompte-retirer")) { enCorrection.remove(); fermer(); recompter(); return; }
    if (cible.closest('button[aria-label="Refermer"]') || /^Annuler$/.test(cible.closest("button")?.textContent.trim() ?? "") || cible.classList.contains("fixed")) { fermer(); return; }
  }, true);
  jourChoix.addEventListener("change", () => { jour.textContent = "reçu le " + dateDe(); });

  // La banque : « Oui » répond, « Annuler » rend la question.
  document.addEventListener("click", (ev) => {
    const carte = ev.target.closest('[data-atlas="carte-virement"]');
    if (!carte) return;
    const stop = () => { ev.preventDefault(); ev.stopPropagation(); };
    const repondre = (oui) => {
      carte.querySelector('[data-atlas="question-virement"]').hidden = oui;
      carte.querySelector('[data-atlas="virement-repondu"]').hidden = !oui;
    };
    if (ev.target.closest('[data-atlas="oui-virement"]')) { stop(); repondre(true); return; }
    if (ev.target.closest('[data-atlas="virement-repondu"] button')) { stop(); repondre(false); return; }
    if (ev.target.closest('[data-atlas="non-virement"]')) {
      stop();
      const dit = document.querySelector(".planche-dit");
      dit.textContent = carte.dataset.non;
      dit.classList.add("visible");
      setTimeout(() => dit.classList.remove("visible"), 2600);
    }
  }, true);
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") fermer(); });
})();
`;

const NOTES = [
  ["14/07/2026", "cheque", 10800],
  ["02/09/2026", "virement", 5000],
  ["01/10/2026", "cheque", 5000],
  ["03/11/2026", "virement", 5000],
];

await composer({
  css: readFileSync(`${F}/css.txt`, "utf8") + STYLE,
  titre: "Les acomptes au fil du chantier",
  surtitre: "Le planning",
  etats: [
    { nom: "chantier", corps: lire("planning") },
    { nom: "banque", corps: lire("accueil") },
    { nom: "oublie", corps: lire("accueil") },
    { nom: "facture", corps: lire("facture") },
  ],
  etapes: [
    { va: "chantier", mot: "Le chantier" },
    { va: "banque", mot: "La banque" },
    { va: "oublie", mot: "Chèque pas noté" },
    { va: "facture", mot: "À la facture" },
  ],
  donnees: { feuille: lire("feuille-du-moyen").html, oui: lire("accueil-oui").html, notes: NOTES },
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie,
  retouches: (etat, d) => {
    document.querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
    const lu = (html) => new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
    const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

    // ── Le chantier : la feuille du planning, une ligne de plus ──────────────
    const chantier = etat("chantier");
    const devis = chantier.querySelector('[data-atlas="porte-devis"]');
    const ligne = document.createElement("button");
    ligne.type = "button";
    ligne.className = devis.className + " acomptes-ligne";
    ligne.setAttribute("style", devis.getAttribute("style"));
    ligne.setAttribute("aria-expanded", "false");
    ligne.innerHTML =
      '<span>Les acomptes</span><span class="text-[13px]" style="color:var(--atlas-muted, #8a8578)" data-total></span>';
    const liste = document.createElement("div");
    liste.className = "acomptes-liste";
    devis.after(ligne, liste);

    // La feuille du moyen de l'appli, figée telle quelle, montée par-dessus.
    const vraie = [...lu(d.feuille).querySelectorAll("div.fixed")].find((n) => n.querySelector('[data-atlas="feuille-du-moyen"]'));
    const feuille = document.importNode(vraie, true);
    feuille.dataset.feuilleAcompte = "";
    feuille.hidden = true;
    feuille.style.zIndex = "60";
    const corps = feuille.querySelector('[data-atlas="feuille-du-moyen"]');
    const somme = corps.children[1];
    const saisie = document.createElement("label");
    saisie.className = "acompte-somme";
    saisie.innerHTML = '<input inputmode="decimal" placeholder="0,00" aria-label="Montant reçu"><span>€</span>';
    const jour = document.createElement("button");
    jour.type = "button";
    jour.className = "acompte-jour";
    jour.textContent = "reçu aujourd’hui";
    const jourChoix = document.createElement("input");
    jourChoix.type = "date";
    jourChoix.className = "acompte-jour-choix";
    jourChoix.hidden = true;
    jourChoix.setAttribute("aria-label", "Le jour où il a été reçu");
    somme.replaceWith(saisie, jour, jourChoix);
    const annuler = [...corps.querySelectorAll("button")].find((b) => b.textContent.trim() === "Annuler");
    const retirer = document.createElement("button");
    retirer.type = "button";
    retirer.className = "acompte-retirer";
    retirer.textContent = "Retirer cet acompte";
    retirer.hidden = true;
    annuler.before(retirer);
    chantier.appendChild(feuille);

    // Les acomptes déjà notés : leurs données seules ; le script de la planche
    // les peint, comme celui qu'il note (une seule écriture d'une ligne).
    for (const [date, moyen, montant] of d.notes) {
      const note = document.createElement("button");
      note.type = "button";
      note.className = "acompte-note";
      note.dataset.jour = date;
      note.dataset.moyen = moyen;
      note.dataset.montant = String(montant);
      liste.appendChild(note);
    }
    const noter = document.createElement("button");
    noter.type = "button";
    noter.className = "acomptes-noter";
    noter.textContent = "Noter un acompte";
    liste.appendChild(noter);
    // « Créer la facture » mène à ce que la facture en fait.
    const creer = chantier.querySelector('[data-atlas="porte-facture"]');
    creer.dataset.va = "facture";
    creer.dataset.dit = "La facture : les acomptes notés arrivent cochés.";

    // ── La banque : la vraie carte, écrite pour une remise de chèque ─────────
    const repondu = lu(d.oui).querySelector('[data-atlas="virement-repondu"]');
    const carteDe = (nom, o) => {
      const carte = etat(nom).querySelector('[data-atlas="carte-virement"]');
      const [tete, qui, montant, phrase] = carte.querySelectorAll(":scope > p");
      tete.lastChild.textContent = "Chèque déposé";
      qui.textContent = o.qui;
      montant.textContent = o.montant;
      phrase.textContent = o.phrase;
      carte.querySelector('[data-atlas="question-virement"] p').textContent = o.question;
      const r = document.importNode(repondu, true);
      r.querySelector("p").textContent = o.reponse;
      r.hidden = true;
      carte.querySelector('[data-atlas="question-virement"]').after(r);
      carte.dataset.non = o.non;
      // La carte de la remise passe devant : c'est elle que la planche montre.
      carte.parentElement.prepend(carte);
    };
    carteDe("banque", {
      qui: "M. Aubert",
      montant: euros.format(5000),
      phrase: "Le 22 décembre, REMISE CHEQUE 7654321.",
      question: "C'est le chèque noté le 19 décembre sur son chantier ?",
      reponse: "Relié au chèque noté. Il ne compte pas deux fois.",
      non: "Dans l'appli : la carte se range, et le chèque noté attend sa remise.",
    });
    carteDe("oublie", {
      qui: "Sans nom",
      montant: euros.format(10800),
      phrase: "Le 16 juillet, REMISE CHEQUE 7654321.",
      question: "C'est l'acompte 30 % du devis de M. Aubert ?",
      reponse: "Noté en chèque le 16 juillet, sur le chantier de M. Aubert.",
      non: "Dans l'appli : la carte se range, rien n'est noté.",
    });
  },
});
console.log("planche écrite :", sortie);
