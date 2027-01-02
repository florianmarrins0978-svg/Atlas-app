// Compose une planche qui se JOUE, pas à pas, sur des écrans vrais figés : un
// bandeau dit ce qu'il faut toucher, le vrai bouton est cerclé et seul fait
// avancer, tout autre geste redit le bouton, et « Retour » ramène là d'où l'on
// vient. Née de sa demande du 30 décembre 2026, devant une planche d'états :
// *« fais-moi le chemin complet, le vrai chemin complet que je puisse essayer,
// parce que là je comprends rien »* (`appli/soignee/chantier-fini-chemin.html`).
//
// Chaque pas : `nom`, `etape` (le bouton du haut qui s'allume), `corps` (l'écran
// figé), `consigne` (le bandeau), `rappel` (ce que redit un autre geste),
// `cible` (ce qui avance), `autres` (ce que disent d'autres boutons), `choix`
// (des boutons dans le bandeau), `pose` (ce que la planche pose à la main sur
// cet écran). Une cible se trouve par un onglet du bas (`onglet`), par les mots
// d'un bouton (`texte`), par un sélecteur (`sel`, le premier ; `tous`, chacun),
// ou par un trouveur propre à la planche. « Retour » est sur chaque pas, le premier compris : on y revient
// par « Recommencer » ou par un bouton du haut ; la pile vide, il le dit.
// Une cible ou un `autres` posé sur le vrai retour d'un écran le remplace : la
// flèche fait alors ce que fait l'appli (une pièce ramène à sa facture).
import { readFileSync } from "node:fs";
import { composer } from "./composer.mjs";

/** Lit un écran figé (`figer.mjs`) du dossier, par son nom. */
export const figeLu = (dossier) => (nom) => JSON.parse(readFileSync(`${dossier}/${nom}.json`, "utf8"));
/** Un geste qui mène au pas `va`, avec ce qu'il dit (`plus`). */
export const avec = (geste, va, plus = {}) => ({ ...geste, va, ...plus });
/** Ce que redit tout autre geste que la cible. */
export const pour = (courte) => `Pour avancer : ${courte}.`;
/** Le rappel d'un pas de fin, qui n'a que ses choix. */
export const FIN = "Le chemin s’arrête ici : choisissez dans le bandeau.";
const DEBUT = "Vous êtes au début du chemin.";

const STYLE = `
.chemin-barre { position: sticky; top: 0; z-index: 95; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px;
  padding: 10px 14px; background: var(--atlas-ink, #1c1c1a); color: var(--atlas-cream, #f5f3ee); font-size: 15px; line-height: 1.35; }
.chemin-barre p { margin: 0; flex: 1 1 220px; }
.chemin-retour { flex: none; min-height: 36px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--atlas-cream, #f5f3ee);
  background: transparent; color: inherit; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
.chemin-choix { flex-basis: 100%; display: flex; flex-wrap: wrap; gap: 8px; }
.chemin-choix button { min-height: 40px; padding: 0 16px; border-radius: 999px; border: 0; background: var(--atlas-or, #B98B47);
  color: var(--atlas-ink, #1c1c1a); font: inherit; font-size: 15px; font-weight: 600; cursor: pointer; }
/* Le cercle bat : l'appli a déjà ses cadres dorés (« Facture acquittée »). */
@keyframes chemin-pouls { 50% { outline-color: transparent; } }
.chemin-cible { outline: 3px solid var(--atlas-or, #B98B47) !important; outline-offset: 3px; animation: chemin-pouls 1.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .chemin-cible { animation: none; } }
/* Une feuille de l'appli voile l'écran, pas la tête de la planche. */
.planche-tete { position: relative; z-index: 96; }
.planche-dit { top: auto; bottom: 96px; }
`;

// « Retour » ramène au pas d'où il vient, quel que soit le chemin pris pour y
// arriver (la feuille rouverte mène à sa facture comme Terminés) : la pile des
// pas vus, tenue à chaque changement d'état, et dépilée au toucher d'un
// `data-retour`, avant que le script de la planche ne lise son `data-va`.
const SCRIPT_RETOUR = `
(() => {
  const pile = [];
  let enArriere = false;
  const vu = () => document.querySelector("[data-planche]:not([hidden])")?.dataset.planche;
  let courant = vu();
  new MutationObserver(() => {
    const v = vu();
    if (!v || v === courant) return;
    if (!enArriere) pile.push(courant);
    enArriere = false;
    courant = v;
  }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ["hidden"] });
  document.addEventListener("click", (ev) => {
    const retour = ev.target.closest("[data-retour]");
    if (!retour) return;
    const avant = pile.pop();
    if (avant) { retour.dataset.va = avant; delete retour.dataset.dit; enArriere = true; }
    else { delete retour.dataset.va; retour.dataset.dit = ${JSON.stringify(DEBUT)}; }
  }, true);
})();
`;

/**
 * @param {object} o
 * @param {string} o.sortie
 * @param {string} o.fige le dossier des écrans figés (`figer.mjs`), `css.txt` compris
 * @param {string} o.titre
 * @param {string} o.surtitre
 * @param {{va: string, mot: string}[]} o.etapes les boutons du haut
 * @param {object[]} o.pas
 * @param {Function} [o.propres] exécutée DANS la page avec les aides de la page
 *   et `o.donnees` : rend `{ poses, trouver }`, ce que la planche pose à la main
 *   (par nom de `pose`) et ses trouveurs (par clé de cible)
 * @param {object} [o.donnees] ce que `o.propres` lit
 */
export async function composerLeChemin(o) {
  const lire = figeLu(o.fige);
  await composer({
    sortie: o.sortie,
    css: readFileSync(`${o.fige}/css.txt`, "utf8"),
    titre: o.titre,
    surtitre: o.surtitre,
    etapes: o.etapes,
    etats: o.pas.map((p) => ({ nom: p.nom, etape: p.etape, corps: lire(p.corps) })),
    scriptEnPlus: SCRIPT_RETOUR,
    donnees: {
      ...o.donnees,
      propres: o.propres ? o.propres.toString() : null,
      style: STYLE,
      pas: o.pas.map(({ corps: _corps, ...reste }) => reste),
    },
    retouches: (etat, d, page) => {
      const { un, tous, va, dit, onglet } = page;
      const propres = d.propres ? (0, eval)(`(${d.propres})`)(page, d) : {};
      const poses = propres.poses ?? {};
      const trouveurs = Object.entries(propres.trouver ?? {});
      const style = document.createElement("style");
      style.textContent = d.style;
      document.head.append(style);
      const trouver = (racine, g) => {
        if (g.onglet) return [onglet(racine, g.onglet)];
        if (g.tous) return tous(racine, g.tous);
        for (const [cle, f] of trouveurs) if (g[cle]) return f(racine);
        if (g.texte) {
          const l = [...racine.querySelectorAll("button, a")].filter((b) => b.textContent.trim() === g.texte);
          if (l.length === 0) throw new Error(`« ${g.texte} » absent de ${racine.dataset.planche}`);
          return l;
        }
        return [un(racine, g.sel)];
      };
      const bouton = (mot, cible, classe) => {
        const b = document.createElement("button");
        b.type = "button";
        if (classe) b.className = classe;
        b.textContent = mot;
        if (cible) b.dataset.va = cible;
        return b;
      };
      d.pas.forEach((p) => {
        const racine = etat(p.nom);
        if (p.pose) {
          if (!poses[p.pose]) throw new Error(`La pose « ${p.pose} » de ${p.nom} n’existe pas`);
          poses[p.pose](p.nom);
        }
        // Une seule chose s'ouvre au centre : le bouton à toucher.
        racine.querySelectorAll("[data-defiler]").forEach((x) => delete x.dataset.defiler);
        // Une case figée ne s'écrit pas : la toucher avance le chemin, sans clavier.
        racine.querySelectorAll("input, textarea").forEach((x) => { x.setAttribute("readonly", ""); x.setAttribute("inputmode", "none"); });

        const barre = document.createElement("div");
        barre.className = "chemin-barre";
        const retour = bouton("Retour", null, "chemin-retour");
        retour.dataset.retour = "";
        barre.append(retour);
        const phrase = document.createElement("p");
        phrase.textContent = p.consigne;
        barre.append(phrase);
        if (p.choix) {
          const choix = document.createElement("div");
          choix.className = "chemin-choix";
          for (const c of p.choix) choix.append(bouton(c.mot, c.va));
          barre.append(choix);
        }
        racine.prepend(barre);

        if (p.cible) {
          const els = trouver(racine, p.cible);
          for (const x of els) {
            va(x, p.cible.va, p.cible.dit);
            x.classList.add("chemin-cible");
          }
          // Le bouton à toucher s'ouvre au centre, sauf dans une barre ou une
          // feuille fixe : elle est déjà à l'écran (`montrer`, `composer.mjs`).
          const fixe = (x) => x && (getComputedStyle(x).position === "fixed" || fixe(x.parentElement));
          if (!fixe(els[0])) els[0].dataset.defiler = "";
        }
        for (const g of p.autres ?? []) {
          for (const x of trouver(racine, g)) {
            if (g.va) va(x, g.va, g.dit);
            else dit(x, g.dit);
          }
        }
        // Le vrai retour de l'écran fait ce que fait « Retour ».
        racine.querySelectorAll('[aria-label="Retour"], [aria-label^="Retour aux"], [aria-label="Refermer"]').forEach((x) => { if (!x.dataset.va) x.dataset.retour = ""; });
        // Tout le reste redit ce qu'il faut toucher.
        racine.querySelectorAll("a, button, label, input, .fixed.inset-0.z-40").forEach((x) => {
          if (!x.closest(".chemin-barre") && !x.dataset.va && !x.dataset.dit && !("retour" in x.dataset)) x.dataset.dit = p.rappel;
        });
      });
      // Chaque `data-va` vise un pas du chemin : un nom mal tapé laisserait un geste muet.
      const noms = new Set(d.pas.map((p) => p.nom));
      for (const x of tous(document.body, "[data-va]")) if (!noms.has(x.dataset.va)) throw new Error(`« ${x.dataset.va} » n’est pas un pas du chemin`);
    },
  });
}
