// Compose « Les mots de la barre du bas » sur le VRAI écran d'accueil, celui
// que `../../soignee/accueil-refonte.html` a figé le 7 décembre 2026 sous
// « Aujourd'hui » (`CLAUDE.md` §3 bis, 2 quinquies). Seuls les mots de la barre
// changent ; l'écran, la place des onglets, le trait d'or et son glissement
// restent ceux d'aujourd'hui.
//
// Sa demande du 7 décembre 2026 : *« le bandeau du menu du bas ne correspond
// pas à la typographie de l'application »*. Le constat, mesuré sur l'écran figé :
// la barre écrit en 8,5 px capitales espacées de 0,14 em (`AtlasBottomNav.tsx`,
// variante C du 17 août), le plus petit texte de l'appli. Le reste parle deux
// voix : la serif des titres et des noms (« Vos chantiers », « Pose de clôture »)
// et la lettre droite en 600 de ce qu'on touche (« Vos clients », « Corriger le
// devis », 15,5 px). Les libellés de rubrique sont passés à 11 px le 6 septembre
// (`libelleCaps`) ; la barre, décidée avant, n'a pas suivi.
//
// Ce qui tient dans une colonne de 360 px (66,4 px, marges déduites, la mesure
// de `scripts/test-barre-basse-e2e.ts`) pour « Chantiers », le mot le plus long :
//   libelleCaps tel quel (11 px, 0,28 em)  91,2 px  : ne tient pas, écarté ;
//   A, lettre droite 13 px, 500 et 600      59,9 / 60,9 px (Inter, proche du SF) ;
//   B, serif 14 px                          52 à 68 px selon la serif : Times 52,
//                                           Georgia environ 60 (estimé), DejaVu
//                                           68,1 (la plus large mesurée). Sur un
//                                           Android de 360 px, B est à vérifier.
//
// Le 28 octobre 2026, devant `fondations.html` (une barre redessinée à 12,5 px),
// il avait répondu « la barre du bas on n'y touche pas ». Sa demande du
// 7 décembre rouvre le sujet ; celle-ci est posée sur le vrai écran.
//
// Sa réponse du 7 décembre au soir : *« j'aime bien la B, mais mets-les un peu
// plus gras pour voir ce que ça donne, et la A aussi »* (« plus grave » dans sa
// dictée). D'où l'interrupteur « En gras », allumé à l'ouverture, sur la B :
//   A en gras : 600 au repos, 700 pour l'onglet courant (13 px : 62 px pour
//               « Chantiers », 4,4 px de marge à 360) ;
//   B en gras : 700 partout, la serif n'ayant pas de demi-gras (Iowan, Georgia
//               et Noto Serif ont un vrai gras, pas de 500 ni de 600 : demander
//               600 donnerait le gras). Mesuré à 14 px : 57,9 (Times) à 59,8
//               (Caladea) ; DejaVu Serif Bold, la plus large, demande 75,3 et
//               déborde même à 390. Sur un Android de 360 px, à vérifier.
//
// Aucune couleur ne change : le gris des onglets au repos reste `muted`, l'encre
// et l'or aussi. Les couleurs de Nuit sont recopiées de
// `variablesCharte(charte("nuit"))` le 7 décembre 2026. Usage :
//   node appli/scripts/barre-du-bas-les-mots/composer.mjs
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { lancer } from "../../../scripts/planche-figee/figer.mjs";

const ici = new URL(".", import.meta.url).pathname;
const SOURCE = `${ici}../../soignee/accueil-refonte.html`;
const SORTIE = `${ici}../../soignee/barre-du-bas-les-mots.html`;

// L'écran figé et ses feuilles, repris tels quels de la planche voisine.
const nav = await lancer();
const page = await nav.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(`file://${SOURCE}`);
const accueil = await page.evaluate(() => ({
  html: document.querySelector('[data-planche="aujourdhui"] .nv-fige').innerHTML,
  css: document.querySelector("style").textContent,
  styleHtml: document.documentElement.getAttribute("style") ?? "",
  classeBody: document.body.className,
}));
await nav.close();
const corps = { html: accueil.html, classeBody: accueil.classeBody, styleHtml: accueil.styleHtml };

const CSS_PLANCHE = `
.bb-legende { margin: 0; padding: 12px 22px 14px; font-size: 14px; line-height: 1.4; color: var(--atlas-inkSoft, #4a4a44);
  background: var(--atlas-cream, #f5f3ee); border-bottom: 1px solid var(--atlas-line, rgba(28,28,26,0.12)); }
.bb-legende b { font-weight: 600; color: var(--atlas-ink, #1c1c1a); }
.bb-g { display: none; }
html.bb-gras .bb-g { display: inline; }
html.bb-gras .bb-n { display: none; }
.planche-etapes button[data-gras][aria-pressed="true"],
.planche-etapes button[data-nuit][aria-pressed="true"] { background: var(--atlas-ink, #1c1c1a); color: var(--atlas-cream, #f5f3ee); }
.planche-tete h1 { text-wrap: balance; }
`;

// Les deux voix que l'appli emploie déjà. A : la lettre de ce qu'on touche, sans
// capitales ni écart. B : la lettre des titres, par `--font-display`, donc la
// police de titres de chaque charte (Brume moderne pose la sienne).
const ALLURES = {
  a: {
    legende: "La lettre de vos boutons, celle de « Vos clients ». <b>13 px</b> au lieu de 8,5.",
    legendeGras: "La lettre de vos boutons, en plus gras. <b>13 px</b> au lieu de 8,5.",
    style: { fontFamily: "var(--font-body)", fontSize: "13px", letterSpacing: "0", textTransform: "none", lineHeight: "1.25" },
    // Au repos en 500, l'onglet courant en 600 comme « Vos clients » : à 360 px
    // les cinq mots se lisaient comme une phrase quand ils étaient tous en 600.
    graisses: { repos: "500", courant: "600", reposGras: "600", courantGras: "700" },
  },
  b: {
    legende: "La lettre de vos titres, celle de « Vos chantiers ». <b>14 px</b> au lieu de 8,5.",
    legendeGras: "La lettre de vos titres, en gras. <b>14 px</b> au lieu de 8,5.",
    style: { fontFamily: "var(--font-display)", fontSize: "14px", letterSpacing: "-0.01em", textTransform: "none", lineHeight: "1.25" },
    graisses: { repos: "400", courant: "400", reposGras: "700", courantGras: "700" },
  },
  aujourdhui: {
    legende: "Votre barre telle qu’elle est : <b>8,5 px</b> en capitales, le plus petit texte de l’appli.",
    style: null,
  },
};

const retouches = (etat, allures) => {
  for (const [nom, allure] of Object.entries(allures)) {
    const bloc = etat(nom);
    const legende = document.createElement("p");
    legende.className = "bb-legende";
    legende.innerHTML = allure.legendeGras
      ? `<span class="bb-n">${allure.legende}</span><span class="bb-g">${allure.legendeGras}</span>`
      : allure.legende;
    bloc.prepend(legende);
    if (allure.style) {
      bloc.querySelectorAll(".atlas-nav-onglet").forEach((a) => Object.assign(a.style, allure.style));
    }
    if (allure.graisses) {
      const g = allure.graisses;
      Object.assign(bloc.dataset, { bbRepos: g.repos, bbCourant: g.courant, bbReposGras: g.reposGras, bbCourantGras: g.courantGras });
      // La planche s'ouvre en gras, c'est ce qu'il a demandé à voir.
      bloc.querySelectorAll(".atlas-nav-onglet").forEach((a) => {
        a.style.fontWeight = a.getAttribute("aria-current") === "page" ? g.courantGras : g.reposGras;
      });
    }
  }
  const etapes = document.querySelector(".planche-etapes");
  document.documentElement.classList.add("bb-gras");
  const gras = document.createElement("button");
  gras.type = "button";
  gras.setAttribute("data-gras", "");
  gras.setAttribute("aria-pressed", "true");
  gras.textContent = "En gras";
  etapes.append(gras);
  const nuit = document.createElement("button");
  nuit.type = "button";
  nuit.setAttribute("data-nuit", "");
  nuit.setAttribute("aria-pressed", "false");
  nuit.textContent = "En Nuit";
  etapes.append(nuit);
};

// Ce qui répond aux gestes propres à cette planche, AVANT le script commun :
// un onglet touché fait glisser le trait d'or sur les trois barres à la fois
// (on compare la même barre), puis le script commun dit ce qu'il ouvrirait.
const SCRIPT = `
(() => {
  const NUIT = ${JSON.stringify({
    "--atlas-cream": "#101210", "--atlas-card": "#1a1d19", "--atlas-ink": "#e9e8de", "--atlas-inkSoft": "#c1c2b6",
    "--atlas-muted": "#84887b", "--atlas-rust": "#e9e8de", "--atlas-rustDeep": "#acaca4", "--atlas-rustTint": "#1f211e",
    "--atlas-or": "#B98B47", "--atlas-orClair": "#C9A15E", "--atlas-orTexte": "#b98b47", "--atlas-orSurEncre": "#826231",
    "--atlas-line": "rgba(233,232,222,0.12)", "--atlas-lineSoft": "rgba(233,232,222,0.07)", "--atlas-chevron": "rgba(233,232,222,0.28)",
    "--atlas-alerte": "#da8c81", "--atlas-carteVertFond": "#242c21", "--atlas-carteVertTexte": "#709c5f",
    "--atlas-carteAmbreFond": "#2f2b1f", "--atlas-carteAmbreTexte": "#b98b47", "--atlas-carteBleuFond": "#22313a",
    "--atlas-carteBleuTexte": "#6e9ac9", "--atlas-carteRougeFond": "#2c211c", "--atlas-carteRougeTexte": "#d06d60",
    "--atlas-bordeaux": "#b53b54", "--atlas-vertPale": "#738b6a", "--atlas-plein": "#e9e8de",
  })};
  const racine = document.documentElement;
  const caler = () => {
    const barre = document.querySelector("[data-planche]:not([hidden]) .atlas-nav-basse");
    if (barre) racine.style.setProperty("--atlas-barre", Math.round(barre.getBoundingClientRect().height) + "px");
  };
  const graisses = () => {
    const gras = racine.classList.contains("bb-gras");
    document.querySelectorAll("[data-bb-repos]").forEach((bloc) => {
      const d = bloc.dataset;
      bloc.querySelectorAll(".atlas-nav-onglet").forEach((a) => {
        const courant = a.getAttribute("aria-current") === "page";
        a.style.fontWeight = gras ? (courant ? d.bbCourantGras : d.bbReposGras) : (courant ? d.bbCourant : d.bbRepos);
      });
    });
  };
  const allumer = (rang) => {
    document.querySelectorAll(".atlas-nav-onglets").forEach((rangee) => {
      rangee.style.setProperty("--atlas-onglet-rang", rang);
      rangee.querySelectorAll(".atlas-nav-onglet").forEach((a, i) => {
        const oui = i === rang;
        if (oui) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
        a.style.color = oui ? "var(--atlas-onglet-encre, var(--atlas-ink, #1c1c1a))" : "var(--atlas-muted, #8a8578)";
        a.style.transform = oui ? "translateY(-2px)" : "none";
        // Le geste en cours lit encore « ouvre … » ; l'onglet devenu courant
        // dit « Vous y êtes. » au geste suivant seulement.
        a.dataset.dit = "Dans l'appli : ouvre " + a.textContent.trim() + ".";
        if (oui) setTimeout(() => { a.dataset.dit = "Vous y êtes."; }, 0);
      });
    });
    graisses();
  };
  document.addEventListener("click", (ev) => {
    const bouton = ev.target.closest("[data-gras]");
    if (bouton) {
      const oui = bouton.getAttribute("aria-pressed") !== "true";
      bouton.setAttribute("aria-pressed", String(oui));
      racine.classList.toggle("bb-gras", oui);
      graisses();
      // Sur « Aujourd'hui » rien ne change : le message commun de la planche le
      // dit (une seule minuterie, sinon la sienne éteindrait celle-ci).
      if (document.querySelector('[data-planche="aujourdhui"]:not([hidden])')) bouton.dataset.dit = "En gras vaut pour A et B.";
      else ev.stopPropagation();
      return;
    }
    const nuit = ev.target.closest("[data-nuit]");
    if (nuit) {
      ev.stopPropagation();
      const oui = nuit.getAttribute("aria-pressed") !== "true";
      nuit.setAttribute("aria-pressed", String(oui));
      for (const [k, v] of Object.entries(NUIT)) oui ? racine.style.setProperty(k, v) : racine.style.removeProperty(k);
      return;
    }
    const onglet = ev.target.closest(".atlas-nav-onglet");
    if (onglet) {
      if (onglet.getAttribute("aria-current") === "page") return;
      const rangee = onglet.closest(".atlas-nav-onglets");
      allumer([...rangee.querySelectorAll(".atlas-nav-onglet")].indexOf(onglet));
      return;
    }
    if (ev.target.closest(".planche-etapes button")) setTimeout(caler, 20);
  }, true);
  window.addEventListener("load", caler);
})();
`;

const taille = await composer({
  css: accueil.css + CSS_PLANCHE,
  etats: [
    { nom: "b", corps },
    { nom: "a", corps },
    { nom: "aujourdhui", corps },
  ],
  etapes: [
    { va: "a", mot: "A, les boutons" },
    { va: "b", mot: "B, les titres" },
    { va: "aujourdhui", mot: "Aujourd’hui" },
  ],
  titre: "Les mots de la barre du bas",
  surtitre: "",
  retouches,
  donnees: Object.fromEntries(Object.entries(ALLURES).map(([k, v]) => [k, { legende: v.legende, legendeGras: v.legendeGras, style: v.style, graisses: v.graisses }])),
  scriptEnPlus: SCRIPT,
  sortie: SORTIE,
});
console.log("planche écrite,", taille, "caractères");
