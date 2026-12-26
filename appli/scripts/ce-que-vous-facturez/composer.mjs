// Compose la planche `appli/soignee/ce-que-vous-facturez.html` (sa décision du
// 26 décembre 2026 : « Le choix, c'est seulement des prestations ou des ventes
// de biens. Ou les deux »). Quatre sujets sur les écrans figés par `figer.mjs` :
// le réglage dans Mon entreprise, la question sur chaque facture, le papier
// (le vrai PDF, rendu par `papier.mjs`), la facture d'une entreprise sans SIRET.
// Les images du papier : `fabriquer.sh`. Usage :
//   node appli/scripts/ce-que-vous-facturez/composer.mjs <dossier>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
const D = process.argv[2];
if (!D) throw new Error("Usage : node composer.mjs <dossier>");
const f = JSON.parse(readFileSync(`${D}/figes.json`, "utf8"));
const css = [...new Set(f.css)].join("\n");
const img = (n, type = "png") => `data:image/${type};base64,${readFileSync(`${D}/${n}`).toString("base64")}`;
const papier = (n) => ({
  html: `<main data-planche-papier style="min-height:100vh;padding:18px 16px 48px;background:var(--atlas-cream, #f5f3ee)">
  <img alt="" src="${img(`z-ref-${n}.png`)}" style="display:block;width:100%;border-radius:6px;box-shadow:0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12))">
  <img alt="" src="${img(`z-pied-${n}.png`)}" style="display:block;width:100%;margin-top:14px;border-radius:6px;box-shadow:0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12))">
  <img alt="" src="${img(`page-${n}.jpg`, "jpeg")}" style="display:block;width:100%;margin-top:22px;border-radius:6px;box-shadow:0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12))">
</main>`,
  classeBody: f.reg.classeBody,
  styleHtml: f.reg.styleHtml,
});

const etats = [
  { nom: "reg-auj", corps: f.reg },
  { nom: "reg-a", etape: "reg-auj", corps: f.reg },
  { nom: "reg-b", etape: "reg-auj", corps: f.reg },
  { nom: "reg-b-facture", etape: "reg-auj", corps: f.sirA },
  { nom: "fac-auj", corps: f.fac },
  { nom: "fac-a", etape: "fac-auj", corps: f.fac },
  { nom: "fac-b", etape: "fac-auj", corps: f.fac },
  { nom: "fac-b-ouvert", etape: "fac-auj", corps: f.fac },
  { nom: "pap-auj", corps: papier("aujourdhui") },
  { nom: "pap-prop", etape: "pap-auj", corps: papier("prop") },
  { nom: "pap-deux", etape: "pap-auj", corps: papier("deux") },
  { nom: "sir-auj", corps: f.sirAuj },
  { nom: "sir-a", etape: "sir-auj", corps: f.sirA },
];

const sujets = [
  {
    cle: "reglage",
    mot: "Vous facturez",
    variantes: [
      { va: "reg-auj", mot: "Aujourd'hui", dit: "Mon entreprise, Votre TVA : rien ne le demande." },
      { va: "reg-a", mot: "A", dit: "« Des prestations » coché d'office. Vous changez si besoin." },
      { va: "reg-b", mot: "B", dit: "Rien de coché. Votre première facture vous le demande." },
      { va: "reg-b-facture", mot: "B, la facture", dit: "Elle attend la réponse, comme une adresse manquante. « Compléter » mène à Mon entreprise." },
    ],
  },
  {
    cle: "chaque",
    mot: "Les deux",
    variantes: [
      { va: "fac-auj", mot: "Aujourd'hui", dit: "Seulement si vous avez coché « Les deux ». Rien ne le dit." },
      { va: "fac-a", mot: "A", dit: "Une carte sous les lignes, « Prestations » d'office." },
      { va: "fac-b", mot: "B", dit: "Une ligne sous la date, « Prestations » d'office. Touchez-la.", sous: ["fac-b-ouvert"] },
    ],
  },
  {
    cle: "papier",
    mot: "Le papier",
    variantes: [
      { va: "pap-auj", mot: "Aujourd'hui", dit: "Le vrai PDF de cette facture : rien ne dit ce que vous facturez." },
      { va: "pap-prop", mot: "Proposé", dit: "« Opérations » en haut à droite. En bas, la mention des débits, seulement si vous l'avez choisie." },
      { va: "pap-deux", mot: "Les deux", dit: "Une facture de prestations et de vente." },
    ],
  },
  {
    cle: "siret",
    mot: "Client sans SIRET",
    variantes: [
      { va: "sir-auj", mot: "Aujourd'hui", dit: "Une entreprise sans SIRET : la facture part sans." },
      { va: "sir-a", mot: "Proposé", dit: "Elle attend le SIRET, comme l'adresse. Dès aujourd'hui, ou au 1er septembre 2027 : à vous de dire." },
    ],
  },
];

function retouches(etat) {
  const groupeTva = (s) => s.querySelector('[aria-label="Quand ma TVA devient exigible"]');
  // Le réglage : une rangée de plus sous « Je reverse ma TVA aux impôts », du même dessin.
  const reglage = (nom, coche) => {
    const s = etat(nom);
    const groupe = groupeTva(s);
    const bloc = groupe.parentElement;
    const neuf = document.createElement("div");
    neuf.className = "mt-[18px]";
    neuf.setAttribute("data-planche-voir", "");
    const titre = bloc.querySelector("p").cloneNode(true);
    titre.textContent = "Vous facturez";
    const liste = groupe.cloneNode(false);
    liste.setAttribute("aria-label", "Ce que vous facturez");
    liste.setAttribute("data-planche-choix", "");
    const [oui, non] = groupe.querySelectorAll('[role="radio"]');
    liste.dataset.styleOui = oui.querySelector(".rounded-full").getAttribute("style");
    liste.dataset.styleNon = non.querySelector(".rounded-full").getAttribute("style");
    const textes = [
      ["Des prestations", "Travaux et entretien, fournitures posées comprises."],
      ["Des ventes de biens", "Vous vendez sans poser."],
      ["Les deux", "Chaque facture le dira."],
    ];
    textes.forEach(([t, d], i) => {
      const r = non.cloneNode(true);
      if (i === 0) r.querySelector(".absolute")?.remove();
      const choisi = coche === i;
      r.setAttribute("aria-checked", String(choisi));
      r.querySelector(".rounded-full").setAttribute("style", choisi ? liste.dataset.styleOui : liste.dataset.styleNon);
      const [a, b] = r.querySelectorAll(".min-w-0 > span");
      a.textContent = t;
      b.textContent = d;
      if (i === 2) r.dataset.planchePhrase = "Chaque facture le dira : voyez « Les deux », en haut.";
      liste.append(r);
    });
    neuf.append(titre, liste);
    bloc.after(neuf);
  };
  groupeTva(etat("reg-auj")).parentElement.setAttribute("data-planche-voir", "");
  reglage("reg-a", 0);
  reglage("reg-b", -1);

  // Ce qui manque à la facture : la même liste, une autre ligne.
  const manque = (nom, texte, va, dit) => {
    const li = etat(nom).querySelector('[data-atlas="mentions-manquantes"] li');
    li.querySelector("span").textContent = texte;
    const lien = li.querySelector("a");
    if (va) lien.dataset.va = va;
    if (dit) lien.dataset.dit = dit;
    etat(nom).querySelector('[data-atlas="mentions-manquantes"]').setAttribute("data-planche-voir", "");
  };
  manque("reg-b-facture", "Ce que vous facturez", "reg-b", null);
  manque("sir-a", "Le SIRET du client", null, "Dans l'appli : la fiche du client, sa case SIRET.");

  // Les trois choix d'une facture : le même sélecteur que « À quel rythme vous la déclarez ».
  const segments = () => {
    const modele = etat("reg-auj").querySelector('[data-atlas="periodicite-tva"] [role="group"]');
    const [oui, non] = modele.querySelectorAll("button");
    const g = modele.cloneNode(false);
    g.setAttribute("aria-label", "Ce que cette facture porte");
    g.setAttribute("data-planche-segments", "");
    g.dataset.styleOui = oui.getAttribute("style");
    g.dataset.styleNon = non.getAttribute("style");
    ["Prestations", "Vente", "Les deux"].forEach((t, i) => {
      const b = (i === 0 ? oui : non).cloneNode(true);
      b.textContent = t;
      g.append(b);
    });
    return g;
  };
  const sousTraitance = (nom) => etat(nom).querySelector('[data-atlas="carte-sous-traitance"]');
  {
    const carte = document.createElement("section");
    const lignes = etat("fac-a").querySelector('[data-atlas="lignes-de-la-facture"]');
    carte.className = lignes.className;
    carte.setAttribute("style", lignes.getAttribute("style"));
    carte.setAttribute("data-planche-voir", "");
    const titre = etat("reg-auj").querySelector('[data-atlas="periodicite-tva"] p').cloneNode(true);
    titre.textContent = "Cette facture";
    carte.append(titre, segments());
    sousTraitance("fac-a").before(carte);
  }
  const ligneDate = (nom) => etat(nom).querySelector('[data-atlas="date-travaux-facture"]').closest("label");
  {
    const l = ligneDate("fac-b").cloneNode(true);
    l.querySelector("input").remove();
    l.childNodes.forEach((n) => { if (n.nodeType === 3 || n.nodeType === 8) n.remove(); });
    l.insertBefore(document.createTextNode("Prestations"), l.firstChild);
    l.dataset.va = "fac-b-ouvert";
    l.setAttribute("data-planche-voir", "");
    ligneDate("fac-b").after(l);
    const g = segments();
    g.classList.add("mt-2.5");
    g.setAttribute("data-planche-voir", "");
    ligneDate("fac-b-ouvert").after(g);
  }
  etat("fac-auj").querySelector('[data-atlas="lignes-de-la-facture"]').setAttribute("data-planche-voir", "");
  etat("sir-auj").querySelector('[data-atlas="lignes-de-la-facture"]').setAttribute("data-planche-voir", "");
}

const scriptEnPlus = `
(() => {
  const dit = () => document.querySelector(".planche-dit");
  let minuteur = null;
  const dire = (t) => { const d = dit(); d.textContent = t; d.classList.add("visible"); clearTimeout(minuteur); minuteur = setTimeout(() => d.classList.remove("visible"), 2600); };
  document.addEventListener("click", (ev) => {
    const radio = ev.target.closest("[data-planche-choix] [role=radio]");
    if (radio) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const liste = radio.closest("[data-planche-choix]");
      liste.querySelectorAll("[role=radio]").forEach((r) => {
        const oui = r === radio;
        r.setAttribute("aria-checked", String(oui));
        r.querySelector(".rounded-full").setAttribute("style", oui ? liste.dataset.styleOui : liste.dataset.styleNon);
      });
      if (radio.dataset.planchePhrase) dire(radio.dataset.planchePhrase);
      return;
    }
    const seg = ev.target.closest("[data-planche-segments] button");
    if (seg) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const g = seg.closest("[data-planche-segments]");
      g.querySelectorAll("button").forEach((b) => {
        const oui = b === seg;
        b.setAttribute("aria-pressed", String(oui));
        b.setAttribute("style", oui ? g.dataset.styleOui : g.dataset.styleNon);
      });
      return;
    }
  }, true);
  const voir = () => {
    const vu = document.querySelector("[data-planche]:not([hidden])");
    const cible = vu && vu.querySelector("[data-planche-voir]");
    if (!cible) return;
    const y = cible.getBoundingClientRect().top + window.scrollY - 120;
    window.scrollTo(0, Math.max(0, y));
  };
  // Après le geste (le script de la planche remonte en haut), on descend
  // jusqu'à ce qui change ; au départ, la tête reste visible.
  document.addEventListener("click", (ev) => { if (ev.target.closest("[data-va]")) requestAnimationFrame(voir); });
})();
`;

const taille = await composer({
  css,
  etats,
  sujets,
  titre: "Ce que vous facturez",
  surtitre: "La facture électronique",
  retouches,
  scriptEnPlus,
  sortie: new URL("../../soignee/ce-que-vous-facturez.html", import.meta.url).pathname,
});
console.log("octets", taille);
