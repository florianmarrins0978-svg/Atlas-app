// Compose « Le micro, toujours en vue » (`appli/soignee/micro-en-vue.html`) sur
// la VRAIE fiche client, figée par `figer.mjs` (`CLAUDE.md` §3 bis, 2 quinquies).
//
// Sa demande du 8 décembre 2026 : « Fais une maquette », pour le micro du
// devis à la voix qui arrive coupé en deux sur un écran de 664 px. Les quatre
// écrans figés tiennent dans un téléphone de 390 px, haut de 664 px ou de
// 844 px (le sien, où le micro est entier) ; les deux propositions sont des
// règles de style posées par-dessus, sans redessiner un pixel :
//
//   A : le devis à la voix et « Je rédige à la main » passent sous l'adresse ;
//       l'envoi et les photos descendent (la fiche est une colonne, `order`) ;
//   B : rien ne bouge ; tant que le micro est plus bas que l'écran, il tient
//       au bas de l'écran (`position: sticky`), au-dessus de la barre ou du
//       bas de la feuille. Là où il tient déjà, comme sur son iPhone, rien ne
//       change.
//
// Les unités de hauteur d'écran (`100dvh`…) sont ramenées à la hauteur du
// téléphone de la planche : sinon la fiche se centrerait sur l'écran de celui
// qui regarde, et le micro ne tomberait plus où l'appli le pose.
//   node appli/scripts/micro-en-vue/composer.mjs <dossier de figer.mjs> <sortie.html>
import { readFileSync, writeFileSync } from "node:fs";

const [S, SORTIE] = process.argv.slice(2);
const enCadre = (t) => t.replace(/(\d+(?:\.\d+)?)(dvh|svh|lvh|vh)\b/g, (_, n) => `calc(var(--cadre-h) * ${n} / 100)`);
const lire = (nom) => JSON.parse(readFileSync(`${S}/${nom}.json`, "utf8"));
const css = enCadre(readFileSync(`${S}/css.txt`, "utf8"));
const ecrans = ["feuille", "feuille-dictee", "liste", "liste-dictee"].map((nom) => ({ nom, ...lire(nom) }));

const STYLE = `
html, body { margin: 0; }
body { background: var(--atlas-cream, #f5f3ee); }
.planche-tete { padding: 16px 20px 12px; background: var(--atlas-cream, #f5f3ee); color: var(--atlas-ink, #1c1c1a); }
.planche-tete h1 { margin: 0 0 12px; font-family: var(--font-display); font-weight: 400; font-size: 26px; line-height: 1.1; }
.planche-etapes, .mv-chemins { display: flex; flex-wrap: wrap; gap: 8px; }
.mv-chemins { margin-top: 6px; gap: 18px; }
.planche-etapes button { min-height: 40px; padding: 0 14px; border-radius: 999px; border: 0; font: inherit; font-size: 14px; font-weight: 600;
  background: var(--atlas-rustTint, #ece9e1); color: var(--atlas-inkSoft, #4a4a44); cursor: pointer; }
.planche-etapes button[aria-current="true"] { background: var(--atlas-ink, #1c1c1a); color: var(--atlas-cream, #f5f3ee); }
.mv-chemins button { min-height: 36px; padding: 0 0 4px; border: 0; background: none; font: inherit; font-size: 14px; font-weight: 600;
  color: var(--atlas-muted, #8a8578); box-shadow: none; cursor: pointer; }
.mv-chemins button[aria-pressed="true"] { color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 -1.5px 0 var(--atlas-or, #B98B47); }
.mv-legende { margin: 0; padding: 0 20px 12px; font-size: 14px; line-height: 1.4; color: var(--atlas-inkSoft, #4a4a44); background: var(--atlas-cream, #f5f3ee); }

/* Le téléphone. \`transform\` en fait le cadre de ce qui est « fixe » dans
   l'appli : la barre du bas et la feuille se posent sur lui. */
.mv-cadre { --cadre-h: 664px; position: relative; width: 390px; max-width: 100%; height: var(--cadre-h); margin: 0 auto 28px;
  overflow: hidden; transform: translateZ(0); background: var(--atlas-cream, #f5f3ee);
  box-shadow: 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)); }
.mv-cadre > [data-planche] { position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain; }
[data-planche][hidden] { display: none !important; }
.mv-cadre [data-atlas^="canal-"][aria-disabled="true"] { opacity: 0.4; }

/* ── A : la voix d'abord ─────────────────────────────────────────────── */
.mv-a form > div:has(> [data-atlas="devis-a-la-voix"]),
.mv-a form > div:has([data-atlas="action-ecrire"]) { order: 1; }
.mv-a form > [data-atlas="envoi-canal"],
.mv-a form > [aria-label="Photos du chantier"],
.mv-a form > p { order: 2; }

/* ── B : le micro reste en vue ───────────────────────────────────────── */
/* Les marges rendent ce que le fond ajoute : posé à sa place, le bloc garde
   la hauteur de l'appli au pixel (\`mt-1.5\`, 6 px), et rien ne bouge. */
.mv-b form > div:has(> [data-atlas="devis-a-la-voix"]) {
  position: sticky; z-index: 3; bottom: var(--atlas-barre, 51px);
  margin: -6px -24px -10px; padding: 12px 24px 10px;
  background: var(--atlas-cream, #f5f3ee); }
.mv-b [role="dialog"] form > div:has(> [data-atlas="devis-a-la-voix"]) { bottom: 0; }
/* Un fondu plutôt qu'un filet : posé à sa place, il ne se voit pas ; tenu au
   bas de l'écran, la fiche passe dessous sans être coupée net. */
.mv-b form > div:has(> [data-atlas="devis-a-la-voix"])::before { content: ""; position: absolute; left: 0; right: 0; top: -18px; height: 18px;
  pointer-events: none; background: linear-gradient(to top, var(--atlas-cream, #f5f3ee), color-mix(in srgb, var(--atlas-cream, #f5f3ee) 0%, transparent)); }

.planche-dit { position: fixed; left: 16px; right: 16px; top: 14px; z-index: 90; max-width: 420px; margin: 0 auto; padding: 14px 18px; border-radius: 16px;
  background: var(--atlas-ink, #1c1c1a); color: var(--atlas-cream, #f5f3ee); font-size: 15px; line-height: 1.35;
  opacity: 0; transform: translateY(-10px); pointer-events: none; transition: opacity 200ms ease, transform 260ms cubic-bezier(0.16, 1, 0.3, 1); }
.planche-dit.visible { opacity: 1; transform: none; }
`;

// Une légende par proposition et par hauteur d'écran.
const LEGENDES = {
  "aujourdhui-664": "Ta fiche sur un écran de 664 px (Safari, ou un iPhone SE) : le micro arrive coupé.",
  "aujourdhui-844": "Ta fiche sur ton iPhone, appli installée : le micro est entier.",
  "a-664": "Le devis à la voix et « Je rédige à la main » passent sous l’adresse. L’envoi et les photos descendent.",
  "a-844": "Sur ton iPhone aussi, l’envoi et les photos descendent sous le micro.",
  "b-664": "Rien ne bouge. Tant que le micro est plus bas que l’écran, il reste au bas de l’écran, et les photos passent dessous.",
  "b-844": "Sur ton iPhone, le micro tient déjà : rien ne change.",
};

const SCRIPT = `
(() => {
  const LEGENDES = ${JSON.stringify(LEGENDES)};
  const cadre = document.querySelector(".mv-cadre");
  const legende = document.querySelector(".mv-legende");
  const dit = document.querySelector(".planche-dit");
  const etapes = [...document.querySelectorAll(".planche-etapes button")];
  const chemins = [...document.querySelectorAll(".mv-chemins button[data-chemin]")];
  const tailles = [...document.querySelectorAll(".mv-chemins button[data-taille]")];
  let proposition = "aujourdhui", chemin = "feuille", taille = "664", dicte = false, minuteur = null;
  const dire = (t) => { dit.textContent = t; dit.classList.add("visible"); clearTimeout(minuteur); minuteur = setTimeout(() => dit.classList.remove("visible"), 2600); };
  const ecrans = () => [...cadre.querySelectorAll("[data-planche]")];
  const visible = () => ecrans().find((e) => !e.hidden);
  const defileur = (e) => e && (e.querySelector('[role="dialog"] .overflow-y-auto') || e);
  const montrer = (garderLeDefile) => {
    const avant = defileur(visible());
    const haut = garderLeDefile && avant ? avant.scrollTop : 0;
    const nom = chemin + (dicte ? "-dictee" : "");
    ecrans().forEach((e) => (e.hidden = e.dataset.planche !== nom));
    const apres = defileur(visible());
    apres.scrollTop = haut;
    cadre.classList.toggle("mv-a", proposition === "a");
    cadre.classList.toggle("mv-b", proposition === "b");
    etapes.forEach((b) => b.setAttribute("aria-current", String(b.dataset.va === proposition)));
    chemins.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.chemin === chemin)));
    tailles.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.taille === taille)));
    cadre.style.setProperty("--cadre-h", taille + "px");
    legende.textContent = LEGENDES[proposition + "-" + taille];
  };

  const CIV_CHOISIE = "background-color: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a); box-shadow: 0 1px 3px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 12%, transparent), inset 0 0 0 1px var(--atlas-or, #B98B47);";
  const CIV_LIBRE = "background-color: transparent; color: var(--atlas-inkSoft, #4a4a44); box-shadow: none;";
  const CANAL_CHOISI = "background: none; color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 -1.5px 0 var(--atlas-or, #B98B47);";
  const CANAL_LIBRE = "background: none; color: var(--atlas-inkSoft, #4a4a44); box-shadow: none;";

  document.addEventListener("click", (ev) => {
    const etape = ev.target.closest(".planche-etapes button");
    if (etape) { proposition = etape.dataset.va; dicte = false; montrer(false); dire(etape.dataset.dit); return; }
    const ch = ev.target.closest(".mv-chemins button");
    if (ch && ch.dataset.chemin) { chemin = ch.dataset.chemin; dicte = false; montrer(false); dire(ch.dataset.dit); return; }
    if (ch) { taille = ch.dataset.taille; dicte = false; montrer(false); dire(ch.dataset.dit); return; }
    if (!ev.target.closest(".mv-cadre")) return;
    if (ev.target.closest("input, textarea, label")) return;
    const el = ev.target.closest("a, button");
    if (!el) return;
    ev.preventDefault();
    if (el.matches(".atlas-micro")) { dicte = true; montrer(true); dire("La dictée commence. Le disque d’envoi prend la place du micro."); return; }
    if (el.matches('[data-atlas="dictee-jeter"]')) { dicte = false; montrer(true); dire("La dictée est jetée. Rien n’est parti."); return; }
    const civ = el.closest('[data-atlas^="civilite-"]');
    if (civ) {
      civ.parentElement.querySelectorAll("button").forEach((b) => { b.setAttribute("aria-pressed", String(b === civ)); b.setAttribute("style", b === civ ? CIV_CHOISIE : CIV_LIBRE); });
      return;
    }
    const canal = el.closest('[data-atlas^="canal-"]');
    if (canal && canal.getAttribute("aria-disabled") === "true") { dire(canal.dataset.dit); return; }
    if (canal) {
      canal.parentElement.querySelectorAll("button").forEach((b) => { b.setAttribute("aria-pressed", String(b === canal)); b.setAttribute("style", b === canal ? CANAL_CHOISI : CANAL_LIBRE); });
      dire(canal.dataset.atlas === "canal-sms" ? "Le devis partira par SMS." : "Le devis partira par e-mail.");
      return;
    }
    if (el.dataset.dit) { dire(el.dataset.dit); return; }
    const mot = (el.getAttribute("aria-label") || el.textContent || "").replace(/\\s+/g, " ").trim();
    dire(mot ? "Dans l’appli : « " + mot + " ». La planche ne change que la place du micro." : "La planche ne change que la place du micro.");
  }, true);
  montrer(false);
})();
`;

// Ce que chaque geste ferait dans l'appli, dit sur l'élément lui-même.
const DITS = [
  [/(<a[^>]*data-geste-retour)/g, "Dans l’appli : la fiche se referme."],
  [/(<button[^>]*aria-label="Dicter les informations du client")/g, "Dans l’appli : tu dictes ses coordonnées, les cases se remplissent."],
  [/(<button[^>]*data-atlas="dictee-envoyer")/g, "Dans l’appli : la note part, et le devis se prépare."],
  [/(<button[^>]*data-atlas="action-ecrire")/g, "Dans l’appli : le devis s’ouvre, à remplir à la main."],
  [/(<button[^>]*class="[^"]*atlas-ajouter)/g, "Dans l’appli : l’appareil photo s’ouvre."],
  [/(<button[^>]*data-atlas="adresse-client")/g, "Dans l’appli : l’adresse du client s’ouvre."],
  [/(<button[^>]*aria-hidden="true"[^>]*class="fixed inset-0)/g, "Dans l’appli : la feuille se referme."],
];
// La phrase se pose juste après le nom de la balise : posée au bout du motif,
// elle tombait au milieu d'un `class="…"` et cassait le style de l'élément.
const poser = (phrase) => (m) => m.replace(/^<(a|button)\b/, `<$1 data-dit="${phrase}"`);
const avecDits = (html) => {
  let h = html;
  for (const [motif, phrase] of DITS) h = h.replace(motif, poser(phrase));
  // L'envoi sans numéro ni e-mail : l'appli le grise (`disabled`), et un bouton
  // éteint ne reçoit aucun appui. La planche le garde gris, mais il répond.
  h = h.replace(/<button([^>]*) disabled="" aria-pressed="false" data-atlas="canal-(sms|email)"/g, (_, avant, quoi) =>
    `<button${avant} aria-disabled="true" aria-pressed="false" data-atlas="canal-${quoi}" data-dit="Dans l’appli : il se choisit une fois ${quoi === "sms" ? "son téléphone" : "son e-mail"} écrit."`);
  // Les onglets du bas : la planche ne change que la fiche.
  h = h.replace(/<a[^>]*class="[^"]*atlas-nav-onglet/g, poser("La planche ne change que la fiche."));
  return h;
};

const blocs = ecrans
  .map((e) => `<div data-planche="${e.nom}" class="${e.classeBody}"${e.nom === "feuille" ? "" : " hidden"}>${avecDits(enCadre(e.html))}</div>`)
  .join("\n");

const html = `<!doctype html>
<html lang="fr" style="${ecrans[0].styleHtml}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Le micro, toujours en vue</title>
<style>${css}</style><style>${STYLE}</style></head>
<body class="${ecrans[0].classeBody}">
<header class="planche-tete">
<h1>Le micro, toujours en vue</h1>
<nav class="planche-etapes" aria-label="Étapes">
<button type="button" data-va="aujourdhui" data-dit="Ta fiche telle qu’elle est.">Aujourd’hui</button>
<button type="button" data-va="a" data-dit="A : la voix passe sous l’adresse.">A, la voix d’abord</button>
<button type="button" data-va="b" data-dit="B : le micro tient au bas de l’écran.">B, le micro en vue</button>
</nav>
<div class="mv-chemins" role="group" aria-label="Par où tu arrives">
<button type="button" data-chemin="feuille" data-dit="Par « Créer un devis » : la fiche monte en feuille.">Créer un devis</button>
<button type="button" data-chemin="liste" data-dit="Par un chantier de la liste : la fiche, sous la barre du bas.">Un chantier de la liste</button>
</div>
<div class="mv-chemins" role="group" aria-label="La hauteur de l’écran">
<button type="button" data-taille="664" data-dit="Un écran de 664 px : Safari avec ses barres, ou un iPhone SE.">Écran de 664 px</button>
<button type="button" data-taille="844" data-dit="Ton iPhone, l’appli installée : 844 px.">Ton iPhone</button>
</div>
</header>
<p class="mv-legende"></p>
<div class="mv-cadre">
${blocs}
</div>
<div class="planche-dit" role="status"></div>
<script>${SCRIPT}</script>
</body></html>
`;
writeFileSync(SORTIE, html);
console.log(`${SORTIE} : ${Math.round(html.length / 1024)} Ko`);
