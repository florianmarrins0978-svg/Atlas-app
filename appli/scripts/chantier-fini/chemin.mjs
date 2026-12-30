// Compose la planche « Chantier fini, le chemin complet »
// (`appli/soignee/chantier-fini-chemin.html`) sur les VRAIS écrans figés par
// `figer.mts`, les mêmes que ceux de `composer.mjs`.
//
// Sa demande du 30 décembre 2026, devant la première planche : *« fais-moi le
// chemin complet, le vrai chemin complet que je puisse essayer, parce que là
// je comprends rien »*. Il ne choisit plus entre des états : il avance, écran
// après écran, en touchant lui-même le vrai bouton, cerclé d'or, que le
// bandeau du haut lui nomme. Le matin, la facture d'acompte de Mme Garnier
// (« Créer une facture », son nom, « Facture d'acompte », le montant,
// Virement, sa pièce et ses deux gestes d'envoi) ; le soir, le chantier fini
// un jour plus tôt, A sur sa facture ou B au planning, jusqu'à Terminés et sa
// facture. « Retour » ramène là d'où il vient, à chaque pas, comme le vrai
// retour de l'écran (sa règle du 24 décembre 2026 : *« Il faut pouvoir faire
// marche arrière à chaque fois »*). Seuls l'interrupteur « Chantier fini » et
// « La facture » de la feuille rouverte sont posés à la main (`aides.mjs`) ;
// le reste est l'appli, ses montants compris, lus sur sa facture au figeage.
// Usage :
//   node appli/scripts/chantier-fini/chemin.mjs <figé (figer.mts)> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { aides } from "./aides.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (nom) => JSON.parse(readFileSync(`${S}/${nom}.json`, "utf8"));
const donnees = lire("donnees");
const { aujourdhui, dernier } = donnees.mots;
const { acompte, total, reste } = donnees.montants;

// Ce qu'un pas fait toucher : un onglet du bas par son adresse, l'interrupteur
// ou les lignes du chantier (leurs repères vivent dans `aides.mjs`), un
// sélecteur de l'écran figé, ou un bouton par ses mots.
const TERMINES = { onglet: "/termines" };
const PLANNING = { onglet: "/planning" };
const FINI = { fini: true };
const CHANTIER = { lignes: true };
const CREER = { sel: '[data-atlas="creer-une-facture"]' };
const NOM = { sel: 'input[placeholder="Bernard"]', dit: `Vous tapez « ${donnees.cliente} » : Cause reprend sa fiche.` };
const FAIRE = { sel: '[data-atlas="action-facture-directe"]' };
const LIGNE = { sel: '[data-atlas="ligne-terminee"]' };
// Rien ne part pour de vrai : l'écran figé reste celui d'avant l'envoi. « Envoyer
// la facture » l'arrête et ouvre la messagerie d'un seul appui
// (`FactureClient.tsx`, `envoyerLaFacture`).
const ENVOYER = { sel: '[data-atlas="envoyer-la-facture"]', dit: "Dans l’appli : elle s’arrête, et votre messagerie s’ouvre, le message prêt." };
const avec = (geste, va, plus = {}) => ({ ...geste, va, ...plus });
const pour = (courte) => `Pour avancer : ${courte}.`;
const FIN = "Le chemin s’arrête ici : choisissez dans le bandeau.";

/**
 * Chaque pas du chemin : l'écran figé, la phrase du bandeau, le vrai bouton qui
 * avance (`cible`), et ce que disent les autres. Le premier pas n'a pas de
 * « Retour » : rien n'est avant lui.
 */
const pas = [
  // ── Le matin : sa facture d'acompte. ─────────────────────────────────────
  { nom: "m1", etape: "m1", corps: "planning-depart", cible: avec(TERMINES, "m2"), rappel: pour("touchez « Terminés », en bas"),
    consigne: `Ce ${aujourdhui.jour}, Mme Garnier vous verse ${acompte} sur ${total}. Elle veut sa facture d’acompte. Touchez « Terminés ».` },
  { nom: "m2", etape: "m1", corps: "termines-depart", cible: avec(CREER, "m3"), rappel: pour("touchez « Créer une facture »"),
    consigne: "Touchez « Créer une facture »." },
  { nom: "m3", etape: "m1", corps: "nouveau-vide", cible: avec(NOM, "m4"), rappel: pour("touchez la case du nom"),
    consigne: "Tapez son nom : touchez la case du nom." },
  { nom: "m4", etape: "m1", corps: "nouveau-nom", cible: avec(FAIRE, "m5"), rappel: pour("touchez « Faire la facture »"),
    consigne: "Cause a repris sa fiche. Touchez « Faire la facture »." },
  { nom: "m5", etape: "m1", corps: "facture-brouillon", rappel: pour("touchez « Facture d’acompte »"),
    cible: { sel: '[data-atlas="faire-une-facture-d-acompte"]', va: "m6" },
    consigne: "Sa facture s’ouvre, en brouillon. Touchez « Facture d’acompte »." },
  { nom: "m6", etape: "m1", corps: "acompte-ouvert", rappel: pour("touchez la case du montant"),
    cible: { sel: 'input[aria-label="Montant reçu"]', va: "m7", dit: `Vous tapez ${acompte.replace(" €", "")}.` },
    consigne: "Tapez ce qu’elle a versé : touchez la case du montant." },
  { nom: "m7", etape: "m1", corps: "acompte-montant", rappel: pour("touchez « Virement »"),
    cible: { sel: '[data-atlas="tuile-moyen"][data-moyen="virement"]', va: "m8" },
    consigne: "Elle a payé par virement : touchez « Virement »." },
  { nom: "m8", etape: "m1", corps: "acompte-faite", rappel: pour("touchez son numéro, sous « Acompte »"),
    cible: { sel: '[data-atlas="facture-d-acompte-du-reglement"]', va: "m9" },
    consigne: `Sa facture d’acompte est faite : ${acompte} déduits, ${reste} à payer. Touchez son numéro, sous « Acompte ».` },
  { nom: "m9", etape: "m1", corps: "piece-acompte", rappel: pour("touchez « Envoyer la facture d’acompte au client »"),
    cible: { texte: "Envoyer la facture d’acompte au client", va: "m10" },
    consigne: "Sa facture d’acompte. Touchez « Envoyer la facture d’acompte au client »." },
  { nom: "m10", etape: "m1", corps: "piece-acompte-prete", rappel: pour("touchez « Lui envoyer par SMS »"),
    cible: { sel: '[data-atlas^="transmission-"]', va: "soir", dit: "Dans l’appli : votre messagerie s’ouvre, le message prêt, et vous l’envoyez." },
    consigne: "Son message est prêt. Touchez « Lui envoyer par SMS »." },
  { nom: "soir", etape: "m1", corps: "planning-avant", rappel: "Choisissez A ou B, dans le bandeau.",
    consigne: `Le soir, la terrasse est finie, un jour plus tôt. ${dernier.courtCapitale} est encore pris au planning. Où voulez-vous le dire fini ?`,
    choix: [{ mot: "A : sur sa facture", va: "a1" }, { mot: "B : au planning", va: "b1" }] },

  // ── A : le bouton sur sa facture. ────────────────────────────────────────
  { nom: "a1", etape: "a1", corps: "planning-avant", cible: avec(TERMINES, "a2"), rappel: pour("touchez « Terminés », en bas"),
    consigne: "A. Rouvrez sa facture : touchez « Terminés »." },
  { nom: "a2", etape: "a1", corps: "termines-avant", cible: avec(CREER, "a3"), rappel: pour("touchez « Créer une facture »"),
    consigne: "Touchez « Créer une facture »." },
  { nom: "a3", etape: "a1", corps: "nouveau-vide", cible: avec(NOM, "a4"), rappel: pour("touchez la case du nom"),
    consigne: "Tapez son nom : touchez la case du nom." },
  { nom: "a4", etape: "a1", corps: "nouveau-nom-soir", cible: avec(FAIRE, "a5"), rappel: pour("touchez « Faire la facture »"),
    consigne: "Touchez « Faire la facture » : sa facture se rouvre, l’acompte dessus." },
  { nom: "a5", etape: "a1", corps: "facture-soir", fini: "facture-eteint", rappel: pour("touchez « Chantier fini »"),
    cible: avec(FINI, "a6", { dit: `${dernier.capitale} se libère, le chantier passe dans Terminés.` }),
    consigne: `Sa facture dit encore ${dernier.court}. Sous la date des travaux : touchez « Chantier fini ».` },
  { nom: "a6", etape: "a1", corps: "facture-apres", fini: "facture-allume", rappel: pour("touchez « Planning », en bas"),
    cible: avec(PLANNING, "a7"), autres: [{ fini: true, va: "a5", dit: "Touché encore : tout revient." }],
    consigne: `Sa facture dit ${aujourdhui.court}. Touché encore, tout reviendrait. Touchez « Planning ».` },
  { nom: "a7", etape: "a1", corps: "planning-apres", cible: avec(TERMINES, "a8"), rappel: pour("touchez « Terminés », en bas"),
    consigne: `${dernier.courtCapitale} est libre. Touchez « Terminés ».` },
  { nom: "a8", etape: "a1", corps: "termines-apres", cible: avec(LIGNE, "a9"), rappel: pour("touchez sa ligne"),
    consigne: "Terrasse Garnier est dans Terminés, à facturer. Touchez sa ligne." },
  { nom: "a9", etape: "a1", corps: "facture-apres", fini: "facture-allume", rappel: pour("touchez « Envoyer la facture »"),
    cible: avec(ENVOYER, "a-fin"), autres: [{ fini: true, dit: "Il reste allumé : le chantier est fini." }],
    consigne: `Sa facture : ${acompte} déduits, ${reste} à payer. Touchez « Envoyer la facture ».` },
  { nom: "a-fin", etape: "a1", corps: "facture-apres", fini: "facture-allume", rappel: FIN,
    autres: [{ fini: true, dit: "Il reste allumé : le chantier est fini." }],
    consigne: `Fin du chemin A : sa facture à ${reste} part de votre messagerie.`, choix: [{ mot: "Le chemin B", va: "b1" }, { mot: "Recommencer", va: "m1" }] },

  // ── B : le bouton sur sa feuille au planning. ───────────────────────────
  { nom: "b1", etape: "b1", corps: "planning-avant", cible: avec(CHANTIER, "b2"), rappel: pour("touchez Terrasse Garnier"),
    consigne: "B. Au planning, touchez Terrasse Garnier." },
  { nom: "b2", etape: "b1", corps: "portes-avant", fini: "feuille-eteint", rappel: pour("touchez « Chantier fini »"),
    cible: avec(FINI, "b3", { dit: `La feuille se ferme : ${dernier.jour} se libère.` }),
    consigne: "Sa feuille : touchez « Chantier fini »." },
  { nom: "b3", etape: "b1", corps: "planning-apres", cible: avec(TERMINES, "b4"), rappel: pour("touchez « Terminés », en bas"),
    autres: [{ lignes: true, va: "b-rouverte" }],
    consigne: `${dernier.courtCapitale} est libre. Touchez « Terminés ».` },
  { nom: "b-rouverte", etape: "b1", corps: "portes-apres", fini: "feuille-allume", rappel: pour("touchez « La facture »"),
    cible: { sel: '[data-atlas="porte-facture"]', va: "b5" },
    autres: [{ fini: true, va: "b1", dit: `Touché encore : ${dernier.jour} revient au planning.` }],
    consigne: "Rouverte, sa feuille dit « Chantier fini », allumé : le toucher encore remettrait tout. Touchez « La facture »." },
  { nom: "b4", etape: "b1", corps: "termines-apres", cible: avec(LIGNE, "b5"), rappel: pour("touchez sa ligne"),
    consigne: "Terrasse Garnier est dans Terminés, à facturer. Touchez sa ligne." },
  { nom: "b5", etape: "b1", corps: "facture-apres", cible: avec(ENVOYER, "b-fin"), rappel: pour("touchez « Envoyer la facture »"),
    consigne: `Sa facture dit ${aujourdhui.court} : ${acompte} déduits, ${reste} à payer. Touchez « Envoyer la facture ».` },
  { nom: "b-fin", etape: "b1", corps: "facture-apres", rappel: FIN,
    consigne: `Fin du chemin B : sa facture à ${reste} part de votre messagerie.`, choix: [{ mot: "Le chemin A", va: "a1" }, { mot: "Recommencer", va: "m1" }] },
];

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
    if (avant) { retour.dataset.va = avant; enArriere = true; }
    else delete retour.dataset.va;
  }, true);
})();
`;

await composer({
  sortie: SORTIE,
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Chantier fini",
  surtitre: "Le chemin complet",
  etapes: [
    { va: "m1", mot: "L’acompte" },
    { va: "a1", mot: "A : sur sa facture" },
    { va: "b1", mot: "B : au planning" },
  ],
  etats: pas.map((p) => ({ nom: p.nom, etape: p.etape, corps: lire(p.corps) })),
  scriptEnPlus: SCRIPT_RETOUR,
  donnees: {
    libere: `${dernier.courtCapitale} se libère au planning`,
    aides: aides.toString(),
    style: STYLE,
    pas: pas.map(({ corps: _corps, ...reste }) => reste),
  },
  retouches: (etat, d, page) => {
    const { un, tous, va, dit, onglet } = page;
    const { leFini, lignesDe, finiSurLaFacture, finiSurLaFeuille, laFactureSurLaFeuille } = (0, eval)(`(${d.aides})`)(page, d);
    const style = document.createElement("style");
    style.textContent = d.style;
    document.head.append(style);
    const POSES = {
      "facture-eteint": (nom) => finiSurLaFacture(nom, false),
      "facture-allume": (nom) => finiSurLaFacture(nom, true),
      "feuille-eteint": (nom) => finiSurLaFeuille(nom, false),
      "feuille-allume": (nom) => { finiSurLaFeuille(nom, true); laFactureSurLaFeuille(nom); },
    };
    const trouver = (racine, g) => {
      if (g.onglet) return [onglet(racine, g.onglet)];
      if (g.fini) return [leFini(racine)];
      if (g.lignes) return lignesDe(racine);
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
    d.pas.forEach((p, i) => {
      const racine = etat(p.nom);
      if (p.fini) POSES[p.fini](p.nom);
      // Une seule chose s'ouvre au centre : le bouton à toucher.
      racine.querySelectorAll("[data-defiler]").forEach((x) => delete x.dataset.defiler);
      // Une case figée ne s'écrit pas : la toucher avance le chemin, sans clavier.
      racine.querySelectorAll("input, textarea").forEach((x) => { x.setAttribute("readonly", ""); x.setAttribute("inputmode", "none"); });

      const barre = document.createElement("div");
      barre.className = "chemin-barre";
      if (i > 0) {
        const retour = bouton("Retour", null, "chemin-retour");
        retour.dataset.retour = "";
        barre.append(retour);
      }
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
      if (i > 0) racine.querySelectorAll('[aria-label="Retour"], [aria-label^="Retour aux"], [aria-label="Refermer"]').forEach((x) => { if (!x.dataset.va) x.dataset.retour = ""; });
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
console.log(`Composé : ${SORTIE} (${pas.length} pas)`);
