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
.planche-etapes button[data-nuit][aria-pressed="true"] { background: var(--atlas-ink, #1c1c1a); color: var(--atlas-cream, #f5f3ee); }
.planche-tete h1 { text-wrap: balance; }
`;

// Les deux voix que l'appli emploie déjà. A : la lettre de ce qu'on touche, sans
// capitales ni écart. B : la lettre des titres, par `--font-display`, donc la
// police de titres de chaque charte (Brume moderne pose la sienne).
const ALLURES = {
  a: {
    legende: "La lettre de vos boutons, celle de « Vos clients ». <b>13 px</b> au lieu de 8,5.",
    // Au repos en 500, l'onglet courant en 600 comme « Vos clients » : à 360 px
    // les cinq mots se lisaient comme une phrase quand ils étaient tous gras.
    style: { fontFamily: "var(--font-body)", fontSize: "13px", fontWeight: "500", letterSpacing: "0", textTransform: "none", lineHeight: "1.25" },
    graisseCourante: "600",
  },
  b: {
    legende: "La lettre de vos titres, celle de « Vos chantiers ». <b>14 px</b> au lieu de 8,5.",
    style: { fontFamily: "var(--font-display)", fontSize: "14px", fontWeight: "400", letterSpacing: "-0.01em", textTransform: "none", lineHeight: "1.25" },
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
    legende.innerHTML = allure.legende;
    bloc.prepend(legende);
    if (allure.style) {
      bloc.querySelectorAll(".atlas-nav-onglet").forEach((a) => Object.assign(a.style, allure.style));
    }
    if (allure.graisseCourante) {
      bloc.dataset.bbRepos = allure.style.fontWeight;
      bloc.dataset.bbCourant = allure.graisseCourante;
      const courant = bloc.querySelector('.atlas-nav-onglet[aria-current="page"]');
      if (courant) courant.style.fontWeight = allure.graisseCourante;
    }
  }
  const etapes = document.querySelector(".planche-etapes");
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
  const allumer = (rang) => {
    document.querySelectorAll(".atlas-nav-onglets").forEach((rangee) => {
      rangee.style.setProperty("--atlas-onglet-rang", rang);
      rangee.querySelectorAll(".atlas-nav-onglet").forEach((a, i) => {
        const oui = i === rang;
        if (oui) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
        a.style.color = oui ? "var(--atlas-onglet-encre, var(--atlas-ink, #1c1c1a))" : "var(--atlas-muted, #8a8578)";
        a.style.transform = oui ? "translateY(-2px)" : "none";
        const bloc = rangee.closest("[data-planche]");
        if (bloc && bloc.dataset.bbCourant) a.style.fontWeight = oui ? bloc.dataset.bbCourant : bloc.dataset.bbRepos;
        // Le geste en cours lit encore « ouvre … » ; l'onglet devenu courant
        // dit « Vous y êtes. » au geste suivant seulement.
        a.dataset.dit = "Dans l'appli : ouvre " + a.textContent.trim() + ".";
        if (oui) setTimeout(() => { a.dataset.dit = "Vous y êtes."; }, 0);
      });
    });
  };
  document.addEventListener("click", (ev) => {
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
    { nom: "a", corps },
    { nom: "b", corps },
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
  donnees: Object.fromEntries(Object.entries(ALLURES).map(([k, v]) => [k, { legende: v.legende, style: v.style, graisseCourante: v.graisseCourante }])),
  scriptEnPlus: SCRIPT,
  sortie: SORTIE,
});
console.log("planche écrite,", taille, "caractères");
