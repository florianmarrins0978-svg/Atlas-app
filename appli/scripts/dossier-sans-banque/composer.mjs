// Compose la planche « Le dossier se remplit sans banque »
// (`appli/soignee/dossier-sans-banque.html`) sur les VRAIS écrans figés par
// `figer.mts` (sans banque) et par `../comptable-acces/figer.mts` (avec
// banque, dont on reprend le dessin du dossier). Seul s'ajoute ce qui est
// proposé :
//   1. sans banque, « Pour mon comptable » montre le dossier que ses pièces
//      remplissent (le dessin qu'il a avec une banque, aux mêmes places), le
//      point compte ses pièces au lieu de dire « Tout est justifié », et
//      « Voir le dossier » s'ouvre sans passer par l'arrêt ;
//   2. chez sa comptable, « Achats et frais » compte et liste ses tickets ;
//   3. sur la feuille d'un achat, la pastille choisie se remplit en vert, pas
//      en noir ; A : « Payé en espèces » ; B : « Payé par », les tuiles du
//      moyen de la facture.
// Usage (les tuiles d'abord, rendues dans le dossier figé sans banque) :
//   npx tsx --tsconfig tsconfig.json appli/scripts/dossier-sans-banque/tuiles.tsx <figé sans banque>/7-tuiles.html
//   node appli/scripts/dossier-sans-banque/composer.mjs <figé sans banque (figer.mts)> <figé avec banque (../comptable-acces/figer.mts)> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, B, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(f, "utf8"));
const ecran = lire(`${S}/1-ecran.json`);
const feuille = lire(`${S}/3-feuille.json`);
const cabinet = lire(`${S}/4-cabinet.json`);
const achatsAuCabinet = lire(`${S}/5-achats.json`);
const ventesAuCabinet = lire(`${S}/6-ventes.json`);
const avecBanque = lire(`${B}/1-ecran.json`);

// Une pastille se choisit, une tuile se remplit, une bascule bascule : chaque geste répond.
const GESTES = `
(() => {
  // Un formulaire figé (« Se déconnecter ») n'envoie rien depuis la planche.
  document.addEventListener("submit", (ev) => ev.preventDefault(), true);
  document.addEventListener("click", (ev) => {
    if (ev.target.closest("label")?.querySelector("input")) { ev.stopImmediatePropagation(); return; }
    const pastille = ev.target.closest("[data-planche-pastille]");
    if (pastille) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      pastille.parentElement.querySelectorAll("[data-planche-pastille]").forEach((p) => {
        p.setAttribute("style", p === pastille ? pastille.dataset.choisi : pastille.dataset.libre);
        p.setAttribute("aria-pressed", String(p === pastille));
      });
      return;
    }
    // La tuile touchée se remplit, comme sur la facture (\`TuilesDuMoyen\`).
    const tuile = ev.target.closest("[data-planche-tuile]");
    if (tuile) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      tuile.parentElement.querySelectorAll("[data-planche-tuile]").forEach((t) => {
        const pleine = t === tuile;
        t.setAttribute("style", pleine ? t.dataset.pleine : t.dataset.libre);
        t.setAttribute("aria-pressed", String(pleine));
        t.classList.toggle("atlas-plein", pleine);
        t.firstElementChild.style.color = pleine ? "var(--atlas-card, #faf9f5)" : "var(--atlas-or, #B98B47)";
      });
      return;
    }
    const bascule = ev.target.closest("[data-planche-bascule]");
    if (bascule) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const oui = bascule.getAttribute("aria-checked") !== "true";
      bascule.setAttribute("aria-checked", String(oui));
      bascule.setAttribute("style", oui ? bascule.dataset.oui : bascule.dataset.non);
      bascule.firstElementChild.style.transform = oui ? "translateX(20px)" : "none";
    }
  }, true);
  // La feuille d'un achat s'ouvre sous la tête de la planche, pas par-dessus :
  // les étapes restent à portée du doigt. pansement assumé : le même calage vit
  // dans trois autres planches ; il remonte dans le composeur commun
  // (scripts/planche-figee/composer.mjs) au prochain lot de niveau 2, TODO.md.
  const tete = document.querySelector(".planche-tete");
  const caler = () => document.querySelectorAll("[data-planche] .fixed.inset-0.z-40").forEach((o) => {
    o.style.top = tete.offsetHeight + "px";
    const f = o.querySelector(".atlas-feuille");
    if (f) f.style.maxHeight = "100%";
  });
  caler();
  addEventListener("resize", caler);
})();
`;

await composer({
  sortie: SORTIE,
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Le dossier se remplit sans banque",
  surtitre: "Pour mon comptable",
  etapes: [
    { va: "aujourdhui", mot: "Aujourd’hui" },
    { va: "propose", mot: "Proposé" },
    { va: "elle", mot: "Chez elle" },
    { va: "feuille-a", mot: "Achat, A" },
    { va: "feuille-b", mot: "Achat, B" },
  ],
  etats: [
    { nom: "aujourdhui", corps: ecran },
    { nom: "propose", corps: ecran },
    { nom: "elle", corps: cabinet },
    { nom: "elle-achats", etape: "elle", corps: achatsAuCabinet },
    { nom: "elle-ventes", etape: "elle", corps: ventesAuCabinet },
    { nom: "feuille-a", corps: feuille },
    { nom: "feuille-b", corps: feuille },
    { nom: "modele", corps: avecBanque },
  ],
  scriptEnPlus: GESTES,
  donnees: { tuiles: readFileSync(`${S}/7-tuiles.html`, "utf8") },
  retouches: (etat, d) => {
    const MATERIEL = "var(--atlas-catMateriel, #b9732a)";
    const CARBURANT = "var(--atlas-catCarburant, #3d6e9e)";
    const SORTIES = "\u2212325,55\u00a0€";
    const ENTREES = "+1\u202f740,00\u00a0€";
    const textes = (racine) => {
      const marche = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
      const tous = [];
      for (let n = marche.nextNode(); n; n = marche.nextNode()) if (n.nodeValue.trim()) tous.push(n);
      return tous;
    };
    const remplacerTexte = (racine, ancien, nouveau) => {
      for (const n of textes(racine)) if (ancien.test(n.nodeValue.trim())) n.nodeValue = nouveau;
    };
    const texteDirect = (e) => [...e.childNodes].find((c) => c.nodeType === 3 && c.nodeValue.trim());

    // ─── 1. Pour mon comptable, sans banque, rempli par ses pièces ─────────
    const propose = etat("propose");
    const modele = etat("modele");
    const sansBanque = propose.querySelector('[data-atlas="sans-banque"]');
    const point = modele.querySelector('[data-atlas="le-point"]');
    // Le dessin qu'il a avec une banque, du point aux périodes ; « À justifier »
    // n'a pas lieu d'être : chaque ligne est une pièce.
    const blocs = [point];
    for (let n = point.nextElementSibling; n && n.tagName !== "H2" || n?.textContent.trim() === "Mes relevés"; n = n.nextElementSibling) blocs.push(n);
    const copies = blocs.map((b) => b.cloneNode(true));
    const lePoint = copies[0];
    // Sans banque, rien ne peut dire qu'une dépense manque : le point compte
    // les pièces, il ne dit pas « Tout est justifié » (sa réponse du
    // 21 décembre : « oui tu peux remplacer par ça »). Le fond neutre du bloc
    // « Aucune banque reliée » d'aujourd'hui, pas le vert d'un dossier vérifié.
    lePoint.style.backgroundColor = "var(--atlas-card, #faf9f5)";
    lePoint.setAttribute("data-ton", "neutre");
    const titre = lePoint.querySelector("p");
    titre.style.color = "var(--atlas-ink, #1c1c1a)";
    titre.querySelector("svg").remove();
    texteDirect(titre).nodeValue = "3 achats, 2 règlements";
    for (const c of copies.slice(1)) {
      remplacerTexte(c, /^\u2212\s?2[\s\u202f\u00a0]357,08[\s\u00a0]€$/, SORTIES);
      remplacerTexte(c, /^\+\s?2[\s\u202f\u00a0]944,00[\s\u00a0]€$/, ENTREES);
      remplacerTexte(c, /^Depuis le 10 novembre$/, "Depuis le 1\u1d49\u02b3 janvier");
      remplacerTexte(c, /^la banque n.a rien donné avant$/, "toute l\u2019année 2026");
    }
    const periodes = copies.find((c) => c.matches('[data-atlas="periodes"]'));
    periodes.querySelectorAll(":scope > li").forEach((li, i) => { if (i > 0) li.remove(); });
    const decembre = periodes.querySelector('[data-atlas="periode"]');
    decembre.setAttribute("data-dit", "Dans l’appli : ouvre décembre, ses pièces une à une.");
    // Le mois ne répète pas le point : sans banque, il n'a pas d'état à dire
    // (le chemin `avecEtat` faux de `page.tsx`, celui de l'année).
    decembre.querySelector('[data-atlas="etat-de-la-periode"]').remove();
    const barre = decembre.querySelector('span[aria-hidden="true"]');
    barre.innerHTML = "";
    for (const [part, couleur] of [[263.2, MATERIEL], [62.35, CARBURANT]]) {
      const i = document.createElement("i");
      i.className = "block h-full rounded-full";
      i.setAttribute("style", `flex:${part / 325.55} 1 0;min-width:4px;background-color:${couleur}`);
      barre.append(i);
    }
    const montants = barre.nextElementSibling.querySelectorAll(":scope > span");
    montants[0].textContent = SORTIES;
    montants[1].textContent = ENTREES;
    sansBanque.before(...copies);
    sansBanque.remove();
    // « Voir le dossier » sous « Arrêter mon dossier ici », sans passer par l'arrêt.
    const arreter = propose.querySelector('[data-atlas="arreter-mon-dossier"]');
    const voir = modele.querySelector('[data-atlas="voir-le-dossier"]').cloneNode(true);
    voir.setAttribute("data-dit", "Dans l’appli : ouvre le dossier tel que la comptable le reçoit, sans l’arrêter.");
    arreter.after(voir);
    modele.remove();

    // ─── 2. Chez elle : « Achats et frais » lit les tickets saisis ─────────
    const elle = etat("elle");
    const rangee = (cle) => elle.querySelector(`[data-atlas="ouvrir-${cle}"]`);
    textes(rangee("achats")).at(-1).nodeValue = "3 pièces.";
    rangee("achats").setAttribute("data-va", "elle-achats");
    rangee("ventes").setAttribute("data-va", "elle-ventes");
    rangee("banque").setAttribute("data-dit", "Dans l’appli : aucune ligne tant que la banque n’est pas reliée.");
    const achatsChezElle = etat("elle-achats");
    const vide = achatsChezElle.querySelector('[data-atlas="rangee-achats"]');
    const liste = etat("elle-ventes").querySelector('[data-atlas="rangee-ventes"]').cloneNode(true);
    liste.setAttribute("data-atlas", "rangee-achats");
    const modeleRang = liste.querySelector('[data-atlas="rang"]');
    const suivantStyle = liste.querySelectorAll('[data-atlas="rang"]')[1].getAttribute("style");
    liste.innerHTML = "";
    [
      ["Ticket LEROY MERLIN", "Le 14 décembre.", "\u2212120,00\u00a0€"],
      ["Ticket STATION DU VAL", "Le 16 décembre.", "\u221262,35\u00a0€"],
      ["Ticket QUINCAILLERIE MOREAU", "Le 18 décembre.", "\u2212143,20\u00a0€"],
    ].forEach(([nom, jour, montant], i) => {
      const rang = modeleRang.cloneNode(true);
      if (i === 0) rang.removeAttribute("style"); else rang.setAttribute("style", suivantStyle);
      const [n, j, m] = textes(rang);
      n.nodeValue = nom;
      j.nodeValue = jour;
      m.nodeValue = montant;
      rang.querySelector("a").setAttribute("data-dit", "Dans l’appli : ouvre la photo du ticket.");
      liste.append(rang);
    });
    vide.replaceWith(liste);
    for (const nom of ["elle-achats", "elle-ventes"]) etat(nom).querySelector("header a").setAttribute("data-va", "elle");
    // Sa porte reste fermée sur la planche : « Se déconnecter » ne part nulle part.
    for (const nom of ["elle", "elle-achats", "elle-ventes"]) etat(nom).querySelector('[data-atlas="se-deconnecter"]').setAttribute("data-dit", "Dans l’appli : referme son espace.");
    etat("elle-ventes").querySelectorAll('[data-atlas="ouvrir-piece"]').forEach((a) => a.setAttribute("data-dit", "Dans l’appli : ouvre le PDF de la facture."));

    // ─── 3. La feuille d'un achat : comment il a été payé ──────────────────
    const rangDe = (racine, mot) => [...racine.querySelectorAll("label, div")].find((d) => d.firstElementChild?.textContent.trim() === mot && d.children.length <= 2);
    const enPastilles = (rang) => {
      const p = rang.querySelectorAll("button");
      for (const b of p) {
        b.setAttribute("data-planche-pastille", "");
        b.dataset.libre = b.getAttribute("style") ?? "";
        // Le plein des tuiles du moyen, pas le noir de l'encre (sa demande du
        // 21 décembre : « je veux pas que quand on clique, ça se sélectionne en noir »).
        b.dataset.choisi = "background-color:var(--atlas-plein, #7d9a6d);color:var(--atlas-card, #faf9f5);border:1px solid var(--atlas-plein, #7d9a6d)";
      }
    };
    // Un ticket de l'atelier, écrit comme il l'écrirait : la feuille se lit
    // pleine et « Ajouter aux achats » s'allume.
    const ecrire = (f, mot, valeur) => {
      const champ = rangDe(f, mot).querySelector("input");
      champ.setAttribute("value", valeur);
      champ.value = valeur;
    };
    for (const nom of ["feuille-a", "feuille-b"]) {
      const f = etat(nom);
      ecrire(f, "Où", "Quincaillerie Moreau");
      ecrire(f, "Date", "2026-12-18");
      ecrire(f, "Total payé", "143,20");
      const recuperee = f.querySelector('[data-atlas="tva-recuperee"]').lastElementChild;
      recuperee.textContent = "23,87\u00a0€";
      recuperee.setAttribute("style", "color:var(--atlas-or, #B98B47);font-family:var(--font-display)");
      const ajouter = f.querySelector('[data-atlas="ajouter-aux-achats"]');
      ajouter.removeAttribute("disabled");
      ajouter.style.opacity = "1";
      f.querySelector('[data-atlas="bascule-autoliquidation"]').setAttribute("data-planche-bascule", "");
      enPastilles(f.querySelector('[data-atlas="nature-achat"]'));
      const materiel = f.querySelector('[data-atlas="nature-achat"] [data-nature="materiel"]') ?? [...f.querySelectorAll('[data-atlas="nature-achat"] button')].find((x) => x.textContent.trim() === "Matériel");
      materiel.setAttribute("style", materiel.dataset.choisi);
      materiel.setAttribute("aria-pressed", "true");
      f.querySelector('[data-atlas="ajouter-aux-achats"]').setAttribute("data-dit", "Dans l’appli : l’achat entre au dossier à sa date, avec sa pièce.");
      const feuilleOuverte = f.querySelector(".atlas-feuille");
      feuilleOuverte.firstElementChild.setAttribute("data-dit", "Dans l’appli : referme la feuille.");
      [...feuilleOuverte.querySelectorAll(":scope > button")].find((x) => x.textContent.trim() === "Annuler").setAttribute("data-dit", "Dans l’appli : referme la feuille, rien n’est ajouté.");
    }
    // A : une bascule au dessin de l'autoliquidation, sous « Total payé ».
    const a = etat("feuille-a");
    const especes = a.querySelector('[data-atlas="bascule-autoliquidation"]').parentElement.cloneNode(true);
    especes.firstElementChild.textContent = "Payé en espèces";
    const interrupteur = especes.querySelector('[role="switch"]');
    interrupteur.removeAttribute("data-atlas");
    interrupteur.setAttribute("aria-label", "Payé en espèces");
    interrupteur.setAttribute("data-planche-bascule", "");
    rangDe(a, "Total payé").after(especes);
    // B : « Payé par », les quatre tuiles qu'il a choisies le 19 décembre pour
    // la facture (`TuilesDuMoyen`, rendues par `tuiles.tsx`) : le même choix,
    // le même dessin.
    const b = etat("feuille-b");
    const rangQuoi = b.querySelector('[data-atlas="nature-achat"]').parentElement;
    const payePar = rangQuoi.cloneNode(true);
    payePar.firstElementChild.textContent = "Payé par";
    const accueil = document.createElement("div");
    accueil.innerHTML = d.tuiles;
    const tuiles = accueil.firstElementChild;
    for (const t of tuiles.querySelectorAll('[data-atlas="tuile-moyen"]')) {
      t.setAttribute("data-planche-tuile", "");
      t.dataset.libre = t.getAttribute("style") ?? "";
      t.dataset.pleine = "background-color:var(--atlas-plein, #7d9a6d);color:var(--atlas-card, #faf9f5)";
    }
    payePar.querySelector('[data-atlas="nature-achat"]').replaceWith(tuiles);
    rangDe(b, "Total payé").after(payePar);

    // Une bascule s'allume sur le fond plein de l'appli (`FeuilleAchat.tsx`).
    for (const x of document.querySelectorAll("[data-planche-bascule]")) {
      x.dataset.non = x.getAttribute("style") ?? "";
      x.dataset.oui = `${x.dataset.non};background-color:var(--atlas-plein, #7d9a6d)`;
    }
    // Un lien à plusieurs lignes dit son premier mot, pas leur collage.
    for (const el of document.querySelectorAll("[data-planche] a:not([data-dit]):not([data-va]), [data-planche] button:not([data-dit]):not([data-va]):not([data-planche-pastille]):not([data-planche-tuile]):not([data-planche-bascule])")) {
      const t = textes(el);
      if (t.length > 1) el.setAttribute("data-dit", `Dans l’appli : ouvre « ${t[0].nodeValue.trim()} ».`);
    }
  },
});
console.log("Planche écrite :", SORTIE);
