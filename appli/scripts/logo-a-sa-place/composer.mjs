// Compose « Le logo à sa place » (`CLAUDE.md` §3 bis, 2 quinquies). Sa demande
// du 8 décembre 2026, deux photos à l'appui (une facture d'un confrère, son
// logo en grand au milieu de l'en-tête et le même, pâle, derrière le tableau) :
// *« le logo on doit pouvoir le déplacer au doigt et le grossir pour mettre où
// on veut, mais aussi pouvoir mettre un logo en fond de page comme sur la
// photo »*.
//
// **Puis, le même soir :** *« je veux mettre un logo en haut, mais en fond de
// page, je veux mettre autre chose, un autre logo. Il faut pouvoir le faire. »*
// Le fond prend donc sa propre image (« Changer », la vraie prise de son
// téléphone, ici sans rien envoyer), ou reprend le logo (« Mon logo »).
// Il garde son propre rapport : une image en hauteur n'est pas écrasée.
//
// **Et il TOURNE** (sa demande du même soir : *« si je maintiens la photo,
// le zoom avec mes deux doigts, et que je les fais pivoter, que ça fasse
// tourner le logo »*). Le pincement grandit et tourne d'un même geste ; il
// s'aimante à l'endroit, et au quart de tour, à cinq degrés près. Ce que
// l'en-tête pousse, ce qui se borne et ce qui s'aimante, c'est la boîte
// droite qu'occupe l'image tournée (`boite`).
//
// **Et le logo d'en-tête a son curseur aussi** (sa demande du même soir :
// *« pareil, un curseur pour la visibilité du logo »*), sous son
// interrupteur, comme celui du fond sous le sien. Il part du logo plein, tel
// que le devis le porte aujourd'hui.
//
// **LE DOIGT DÉPLACE CE QUI EST CERNÉ D'OR, OÙ QU'IL SE POSE** (sa question
// du même soir : *« je peux placer le fond, mais je n'arrive pas à placer mon
// logo, il faut que je clique dessus ? »*). Avant, le doigt prenait ce qu'il
// touchait : le logo d'en-tête fait 33 pixels sur son téléphone, le fond
// couvre la page, et le premier doigt posé à côté du logo prenait le fond,
// pincement compris. Maintenant on CHOISIT (« Le logo », « Le fond », au-dessus
// de la page dès que les deux sont là, ou un appui sur l'un d'eux), puis l'on
// glisse, pince et tourne n'importe où sur la page.
//
// **ET UN TEXTE, DANS SON ENCADRÉ** (sa demande du même soir : *« un petit
// encadré où tu peux rajouter du texte »*, puis *« dessine l'encadré sur cette
// planche »*). Il s'écrit sous la page et prend les polices, les tailles et les
// couleurs de la planche « Mise en forme » (`appli/scripts/devis-mise-en-forme/`),
// recopiées ici : une planche ne s'importe pas, elle se compose en s'exécutant.
// Il se place comme le logo : choisi, il glisse, grandit au pincement (sa
// taille suit) et tourne ; il pousse l'en-tête comme lui. Sa boîte épouse ce
// qui est écrit. La déformation reste écartée (réponse du même soir).
// L'ARC, lui, est entré à sa demande (*« pouvoir arquer le texte si j'ai
// envie »*), puis AU DOIGT (*« on le fait sans pouvoir voir ce qui se passe »*,
// le curseur était sous les outils et la page hors de l'écran) : « Arquer »,
// à côté de « Un texte » et dans l'or (sa demande du 9 décembre), fait
// remonter la page, puis le doigt glissé vers le haut bombe le texte en
// arc-en-ciel, vers le bas le creuse en sourire, le pourcentage affiché le
// temps du geste. Le texte est donc dessiné en SVG, ligne par ligne, et
// le souligné et le SURLIGNÉ (l'or de « Mise en forme ») suivent son chemin. Le
// champ où il s'écrit porte le même style : sur la page, à sa vraie taille, il
// fait sept pixels, et c'est le champ qu'il regarde quand il touche un outil.
// Les outils habillent tout l'encadré, pas un mot choisi.
//
// **ET PLUSIEURS LOGOS** (sa demande du 9 décembre 2026 : *« faut aussi la
// possibilité d'ajouter plusieurs logo »*). « Ajouter un logo », sous les
// siens dans « Mon logo », prend une image de son téléphone ; chacun a sa
// case, « Changer » et « Retirer ». Sur « Placer mon logo », chacun a son
// interrupteur et sa visibilité, se choisit dans le rail par sa vignette, se
// place, grandit et tourne comme le premier, et pousse l'en-tête comme lui.
// Le nouveau se pose à droite du dernier, à la hauteur du devis. Quatre au
// plus : au-delà, le rail ne tient plus sur la largeur d'un téléphone. Ils
// restent dans l'en-tête, comme le premier. « Remettre » éteint les autres
// sans les effacer : ils restent dans « Mon logo ».
//
// Deux écrans :
//   - « L'allure de mes devis », l'écran VRAI, figé sur l'appli le 7 décembre
//     pour la visite guidée (`appli/visite-guidee.html`, `r-documents-allure`) :
//     seul « Mon logo » change (le logo choisi, « En fond de page », « Placer sur
//     la page ») ;
//   - « Placer mon logo », l'écran NEUF : la première page du vrai devis, rendue
//     par la fabrique du PDF (`rendre.ts`), découpée en quatre morceaux aux
//     places que la trace donne, et remise en page sous le doigt.
//
// LA RÈGLE DE MISE EN PAGE que la planche joue, et que le code reprendra telle
// quelle (une seule fonction pure, `src/lib/`, pour l'écran et pour le PDF) :
//   - un bloc de l'en-tête (le nom et les coordonnées à gauche, les références à
//     droite) que le logo toucherait passe SOUS le logo, avec le même écart
//     qu'il a aujourd'hui sous la marge ; celui qu'il ne touche pas reste en
//     haut. Le logo à sa place d'aujourd'hui retombe donc sur le devis
//     d'aujourd'hui (vérifié ici, au point près, contre `avec-logo.pdf`) ;
//   - le grand trait passe sous ce qui descend le plus bas, et tout le corps
//     du devis descend avec lui ;
//   - le logo de fond ne pousse rien : il est posé sur le papier, sous le texte,
//     sur chaque page.
//
// Usage : node appli/scripts/logo-a-sa-place/composer.mjs <dossier de rendre.ts> <sortie.html>
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { lancer } from "../../../scripts/planche-figee/figer.mjs";

const [D, SORTIE] = process.argv.slice(2);
const enDonnees = (f) => `data:image/png;base64,${readFileSync(f).toString("base64")}`;

// ── L'écran figé, repris de la visite guidée ────────────────────────────────
const VISITE = fileURLToPath(new URL("../../visite-guidee.html", import.meta.url));
const brut = readFileSync(VISITE, "utf8");
const debutCorps = brut.indexOf("<body");
const tete = brut.slice(0, debutCorps);
const feuilles = [...tete.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
// La première est celle de l'appli, la dernière ses polices ; celle du milieu
// est le guide de la visite, qui n'a rien à faire ici.
const css = [feuilles[0], feuilles[feuilles.length - 1]].join("\n");
const styleHtml = /<html lang="fr" style="([^"]*)"/.exec(brut)[1];
const classeBody = /<body class="([^"]*)"/.exec(brut)[1];
const OUVRE = '<div class="visite-ecran" data-ecran="r-documents-allure" data-defile="0" hidden>';
const i = brut.indexOf(OUVRE);
if (i < 0) throw new Error("L'écran figé « r-documents-allure » n'est plus dans la visite guidée.");
const ligne = brut.slice(i + OUVRE.length, brut.indexOf("\n", i));
const ecran = { html: ligne.slice(0, -"</div>".length), classeBody, styleHtml };

// ── La géométrie du vrai devis, lue dans sa trace ───────────────────────────
// En points, comptés depuis le HAUT de la page (le PDF compte depuis le bas).
const L = 595.28;
const H = 841.89;
const MARGE = 31.2;
const COLONNE_REFERENCES = L - MARGE - 175;
const trace = JSON.parse(readFileSync(`${D}/sans-logo.json`, "utf8"));
const avec = JSON.parse(readFileSync(`${D}/avec-logo.json`, "utf8"));
const p1 = trace.textes.filter((t) => t.page === 1).map((t) => ({ ...t, T: H - t.y }));
const trait = H - trace.traits.find((t) => t.page === 1 && t.epaisseur === 1.6).y;
const enTete = p1.filter((t) => t.T < trait);
const finG = Math.max(...enTete.filter((t) => t.x < COLONNE_REFERENCES).map((t) => t.T)) + 11;
const finD = Math.max(...enTete.filter((t) => t.x >= COLONNE_REFERENCES).map((t) => t.T)) + 17;
// La règle de `document-commun.ts` : le trait 8 points sous le plus bas des deux.
if (Math.abs(Math.max(finG, finD) + 8 - trait) > 0.01) throw new Error("La trace ne retombe plus sur la règle de l'en-tête.");
const logoDuJour = avec.logos[0];
const GEOMETRIE = {
  L,
  H,
  MARGE,
  finG,
  finD,
  trait,
  // Les coupes : l'en-tête en deux colonnes au-dessus du trait, le corps du
  // trait à la signature, et le numéro de page qui ne bouge jamais.
  coupe: trait - 3,
  colonne: COLONNE_REFERENCES - 4,
  corpsBas: Math.max(...p1.filter((t) => t.T < H - 60).map((t) => t.T)) + 12,
  pied: H - 50,
  // Le logo d'aujourd'hui : sa place, sa hauteur (`LOGO_HAUTEUR`), son rapport.
  tete: { x: logoDuJour.x, t: H - logoDuJour.y - logoDuJour.hauteur, w: logoDuJour.largeur, h: logoDuJour.hauteur },
};

// ── Le texte : ce que la planche « Mise en forme » lui a déjà montré ────────
// « Celle d'aujourd'hui » est celle du devis (Helvetica, `document-commun.ts`).
// « comme » : la police de Word qu'elle a été dessinée pour remplacer.
const FAMILLES = [
  { nom: "Celle d'aujourd'hui" },
  { nom: "Archivo Narrow", fichier: "archivo-narrow", comme: "Arial Narrow" },
  { nom: "Arimo", fichier: "arimo", comme: "Arial" },
  { nom: "Arvo", fichier: "arvo", comme: "Rockwell" },
  { nom: "Caladea", fichier: "caladea", comme: "Cambria" },
  { nom: "Carlito", fichier: "carlito", comme: "Calibri" },
  { nom: "Comic Neue", fichier: "comic-neue", comme: "Comic Sans" },
  { nom: "Cousine", fichier: "cousine", comme: "Courier New" },
  { nom: "EB Garamond", fichier: "eb-garamond", comme: "Garamond" },
  { nom: "Gelasio", fichier: "gelasio", comme: "Georgia" },
  { nom: "Inter", fichier: "inter" },
  { nom: "Jost", fichier: "jost", comme: "Futura" },
  { nom: "Lato", fichier: "lato" },
  { nom: "Libre Franklin", fichier: "libre-franklin", comme: "Franklin Gothic" },
  { nom: "Lora", fichier: "lora" },
  { nom: "Merriweather", fichier: "merriweather" },
  { nom: "Montserrat", fichier: "montserrat" },
  { nom: "Open Sans", fichier: "open-sans" },
  { nom: "Roboto", fichier: "roboto" },
  { nom: "Tinos", fichier: "tinos", comme: "Times New Roman" },
];
const PILE_DU_DEVIS = "Helvetica, Arial, sans-serif";
const fontes = FAMILLES.filter((f) => f.fichier)
  .flatMap((f) => [400, 700].map((g) => `@font-face { font-family: "${f.nom}"; font-weight: ${g}; font-display: swap; src: url("polices/${f.fichier}-${g}.woff2") format("woff2"); }`))
  .join("\n");
// Les tailles de Word, en points, jusqu'à 28 ; le pincement va au-delà.
const TAILLES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28];
const virgule = (n) => String(n).replace(".", ",");
// Ses couleurs : l'encre, l'or et les deux teintes de l'allure.
const SES_COULEURS = [
  { hexa: "#1c1c1a", nom: "Noir" },
  { hexa: "#b98b47", nom: "Doré" },
  { hexa: "#2f3b2f", nom: "Vert pin" },
  { hexa: "#6e2433", nom: "Bordeaux" },
];
// Dessinées au trait, du même pinceau que l'appli (1,6 px, bouts ronds).
const ICONES = {
  coche: '<svg class="ls-coche" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  chevron: '<svg class="ls-chevron" viewBox="0 0 10 10" aria-hidden="true"><path d="m2.5 3.8 2.5 2.5 2.5-2.5"/></svg>',
  gauche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 10h10M4 14h16M4 18h10"/></svg>',
  centre: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 10h10M4 14h16M7 18h10"/></svg>',
  droite: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M10 10h10M4 14h16M10 18h10"/></svg>',
  surligner:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 4.5 5 5-8 8H7v-4.5z"/><path d="m7 13-2.5 2.5V18h2.5"/><path d="M3.5 21.5h17" stroke="var(--atlas-or, #B98B47)" stroke-opacity="0.55" stroke-width="3"/></svg>',
};
const outil = (attrs, contenu, nom, classe = "") => `<button type="button" class="ls-outil ${classe}" ${attrs} aria-label="${nom}">${contenu}</button>`;
const ligneDeListe = (attrs, contenu, apres = "", nom = "") =>
  `<button type="button" class="ls-ligne" ${attrs} aria-pressed="false"${nom ? ` aria-label="${nom}"` : ""}>${ICONES.coche}${contenu}<span class="ls-comme">${apres}</span></button>`;
const polices = FAMILLES.map((f) =>
  ligneDeListe(`data-ls-famille="${f.fichier ? f.nom : ""}"`, `<span style="font-family:${f.fichier ? `'${f.nom}'` : PILE_DU_DEVIS}">${f.nom}</span>`, f.comme ? `comme ${f.comme}` : "")
).join("");
const taillesEnLigne = TAILLES.map((pt) => ligneDeListe(`data-ls-taille="${pt}"`, `<span>${virgule(pt)}</span>`, "", `${virgule(pt)} points`)).join("");
// « Autre couleur » : le nuancier du téléphone, posé sur la ligne entière
// (transparent), pour que le doigt l'ouvre lui-même.
const couleurs =
  `<div class="ls-vos">${SES_COULEURS.map((c) => `<button type="button" class="ls-case" data-ls-couleur="${c.hexa}" aria-pressed="false" aria-label="${c.nom}" style="background:${c.hexa}"></button>`).join("")}</div>` +
  `<span class="ls-autre"><span class="ls-arc" aria-hidden="true"></span>Autre couleur<input type="color" data-ls="couleur-libre" aria-label="Autre couleur"></span>`;
const REGLAGES_TEXTE =
  `<div class="ls-rang ls-rang-texte" data-ls="texte-reglages" hidden>` +
  `<textarea class="ls-champ" data-ls="texte-valeur" rows="2" maxlength="120" aria-label="Le texte" placeholder="Votre texte"></textarea>` +
  `<div class="ls-outils">` +
  `<div class="ls-rangee" role="toolbar" aria-label="Police, taille et couleur">` +
  outil('data-ls-menu="police" aria-expanded="false"', `<span class="ls-nom-police" data-ls="nom-police"></span>${ICONES.chevron}`, "Police", "ls-outil-grand") +
  outil('data-ls-menu="taille" aria-expanded="false"', `<span data-ls="nombre-taille"></span>${ICONES.chevron}`, "Taille") +
  outil('data-ls-menu="couleur" aria-expanded="false"', `<span class="ls-lettre-a">A<span class="ls-trait" data-ls="trait-couleur"></span></span>${ICONES.chevron}`, "Couleur du texte") +
  outil('data-ls-outil="surligne" aria-pressed="false"', ICONES.surligner, "Surligner") +
  `</div>` +
  `<div class="ls-rangee" role="toolbar" aria-label="Gras, italique, souligné et alignement">` +
  outil('data-ls-outil="gras" aria-pressed="false"', "<b>G</b>", "Gras") +
  outil('data-ls-outil="italique" aria-pressed="false"', '<span class="ls-lettre-i">I</span>', "Italique") +
  outil('data-ls-outil="souligne" aria-pressed="false"', '<span class="ls-lettre-s">S</span>', "Souligné") +
  `<span class="ls-sep" aria-hidden="true"></span>` +
  outil('data-ls-aligne="gauche" aria-pressed="true"', ICONES.gauche, "Aligner à gauche") +
  outil('data-ls-aligne="centre" aria-pressed="false"', ICONES.centre, "Centrer") +
  outil('data-ls-aligne="droite" aria-pressed="false"', ICONES.droite, "Aligner à droite") +
  `</div>` +
  `<div class="ls-flottant" data-ls-liste="police" role="group" aria-label="Police" hidden>${polices}</div>` +
  `<div class="ls-flottant" data-ls-liste="taille" role="group" aria-label="Taille" hidden>${taillesEnLigne}</div>` +
  `<div class="ls-flottant ls-palette" data-ls-liste="couleur" role="group" aria-label="Couleur du texte" hidden>${couleurs}</div>` +
  `</div>` +
  `</div>`;

const STYLE = `
.ls-page { position: relative; margin: 6px 16px 0; isolation: isolate; overflow: hidden; touch-action: none;
  -webkit-user-select: none; user-select: none; -webkit-touch-callout: none;
  background: #faf9f5; border-radius: 2px;
  box-shadow: 0 1px 2px color-mix(in srgb, #1c1c1a 12%, transparent), inset 0 0 0 1px color-mix(in srgb, #1c1c1a 6%, transparent), 0 14px 30px -18px color-mix(in srgb, #1c1c1a 35%, transparent); }
.ls-page img { display: block; -webkit-user-drag: none; }
.ls-morceau { position: absolute; left: 0; top: 0; mix-blend-mode: multiply; pointer-events: none; max-width: none; }
.ls-corps { position: absolute; left: 0; overflow: hidden; pointer-events: none; }
.ls-prise { position: absolute; cursor: grab; touch-action: none; outline: none; }
.ls-prise img { width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
.ls-prise:active { cursor: grabbing; }
.ls-prise:focus-visible { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: 3px; }
.ls-cadre { position: absolute; pointer-events: none; box-shadow: 0 0 0 1.5px var(--atlas-or, #B98B47); border-radius: 1px;
  transition: opacity 160ms ease; }
.ls-cadre[hidden] { display: none; }
/* La poignée ne se prend pas elle-même : c'est la page qui décide, à la
   géométrie, si le doigt est SUR le logo (glisser) ou à son coin (grandir).
   Sur un logo de 20 pixels, une poignée qui se prenait seule avalait tout le
   logo, et le glisser le faisait grandir. */
.ls-poignee { position: absolute; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 999px; pointer-events: none;
  background: var(--atlas-card, #faf9f5); box-shadow: inset 0 0 0 2px var(--atlas-or, #B98B47), 0 1px 3px color-mix(in srgb, #1c1c1a 25%, transparent); }
.ls-guide { position: absolute; pointer-events: none; background: var(--atlas-or, #B98B47); opacity: 0; transition: opacity 120ms ease; }
.ls-guide.vu { opacity: 0.9; }
/* L'angle, au-dessus du logo, le temps qu'il tourne : « 0° » dit qu'il est
   droit. */
.ls-angle { position: absolute; z-index: 2; transform: translate(-50%, -100%); padding: 3px 9px; border-radius: 999px; pointer-events: none;
  font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap;
  background: var(--atlas-ink, #1c1c1a); color: var(--atlas-card, #faf9f5); }
.ls-angle[hidden] { display: none; }
.ls-angle.dessous { transform: translate(-50%, 0); }
/* Le choix « Le logo », « Le fond » : le rail de \`ChoixCivilite\` (un seul
   rail au ton des cases, la pastille prise levée, cernée d'or). */
.ls-choix { display: flex; gap: 2px; margin: 2px 16px 10px; padding: 3px; border-radius: 999px;
  background: var(--atlas-rustTint, #ece9e1); }
.ls-choix[hidden] { display: none; }
.ls-choix button { flex: 1 1 auto; min-height: 38px; border: 0; border-radius: 999px; padding: 0 10px; font: inherit; font-size: 15px; cursor: pointer;
  background: transparent; color: var(--atlas-inkSoft, #4a4a44); transition: background-color .2s ease-out, box-shadow .2s ease-out, color .2s ease-out; }
.ls-choix button[aria-pressed="true"] { background: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a);
  box-shadow: 0 1px 3px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 12%, transparent), inset 0 0 0 1px var(--atlas-or, #B98B47); }
.ls-choix button:focus-visible { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: 2px; }
/* À plusieurs, chaque logo se reconnaît à sa vignette. */
.ls-choix-logos { display: contents; }
.ls-choix img { display: block; height: 22px; width: auto; max-width: 56px; margin: 0 auto; object-fit: contain; pointer-events: none; }
/* Un logo parmi plusieurs, dans les rangs : sa vignette, son nom, son interrupteur. */
.ls-rang-logo > span:not(.ls-vignette) { margin-right: auto; }
.ls-vignette { flex: none; display: grid; place-items: center; width: 40px; height: 40px; overflow: hidden; border-radius: 8px;
  background: var(--atlas-cream, #f5f3ee); box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)); }
.ls-vignette img { width: 100%; height: 100%; object-fit: contain; }
/* « Mon logo » : une ligne par logo, puis la pastille d'ajout de l'appli (\`PastilleAjout\`). */
.ls-ligne-logo + .ls-ligne-logo { margin-top: 12px; }
.ls-ajouter { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; margin-top: 14px; padding: 0 16px 0 12px; border: 0; border-radius: 999px;
  background: none; font: inherit; font-size: 14.5px; font-weight: 600; color: var(--atlas-ink, #1c1c1a); cursor: pointer;
  box-shadow: inset 0 0 0 1.5px var(--atlas-line, rgba(28,28,26,0.12)); -webkit-tap-highlight-color: transparent; }
.ls-logos-allure:empty + .ls-ajouter { margin-top: 0; }
.ls-ajouter > span { font-size: 20px; font-weight: 300; line-height: 1; margin-top: -2px; }
.ls-ajouter:focus-visible { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: 2px; }
.ls-assez { margin: 14px 0 0; font-size: 14px; color: var(--atlas-inkSoft, #4a4a44); }
.ls-ajouter[hidden], .ls-assez[hidden] { display: none; }
.ls-guide-v { top: 0; bottom: 0; width: 1px; }
.ls-guide-h { left: 0; right: 0; height: 1px; }
.ls-aide { margin: 12px 22px 0; min-height: 20px; font-size: 14px; line-height: 1.45; color: var(--atlas-inkSoft, #4a4a44); transition: opacity 260ms ease; }
.ls-aide.parti { opacity: 0; }
/* « Arquer », entre « Un texte » et son interrupteur, dans l'or du cadre qui
   entoure le texte choisi : cerné d'or au repos, plein d'or enfoncé (l'encre
   reste dessus, lisible sur les deux). */
.ls-rang-un-texte > span { margin-right: auto; }
.ls-arquer { flex: none; display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 14px 0 10px; border: 0; border-radius: 999px;
  font: inherit; font-size: 15px; font-weight: 600; cursor: pointer; color: var(--atlas-ink, #1c1c1a);
  background: color-mix(in srgb, var(--atlas-or, #B98B47) 14%, transparent); box-shadow: inset 0 0 0 1.5px var(--atlas-or, #B98B47);
  -webkit-tap-highlight-color: transparent; transition: background-color .2s ease-out; }
.ls-arquer[hidden] { display: none; }
.ls-arquer svg { width: 20px; height: 20px; fill: none; stroke: var(--atlas-or, #B98B47); stroke-width: 1.8; stroke-linecap: round; }
.ls-arquer[aria-pressed="true"] { background: var(--atlas-or, #B98B47); }
.ls-arquer[aria-pressed="true"] svg { stroke: currentColor; }
.ls-arquer:focus-visible { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: 2px; }
.ls-rangs { margin: 14px 22px 0; padding: 0 18px; border-radius: 6px; background: var(--atlas-card, #faf9f5); }
.ls-rang { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: 60px; }
.ls-rang + .ls-rang { box-shadow: inset 0 1px 0 var(--atlas-lineSoft, rgba(28,28,26,0.07)); }
.ls-rang > span { font-size: 16px; color: var(--atlas-ink, #1c1c1a); }
.ls-rang[hidden] { display: none; }
/* LE CURSEUR DE L'INTENSITÉ (sa demande du 8 décembre : « un curseur qu'on
   peut déplacer, plus on le déplace, plus c'est visible »). Il n'y en avait
   aucun dans l'appli : il prend le bouton de l'interrupteur (sa pastille, son
   ombre) et son vert pour la part remplie, pour se lire comme lui. */
.ls-curseur { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 44px; margin: 0; background: none;
  cursor: pointer; touch-action: pan-y; -webkit-tap-highlight-color: transparent; --rempli: 0%; }
.ls-curseur::-webkit-slider-runnable-track { height: 6px; border-radius: 999px;
  background: linear-gradient(to right, var(--atlas-plein, #7d9a6d) var(--rempli), color-mix(in srgb, var(--atlas-ink, #1c1c1a) 14%, transparent) var(--rempli)); }
.ls-curseur::-moz-range-track { height: 6px; border-radius: 999px; background: color-mix(in srgb, var(--atlas-ink, #1c1c1a) 14%, transparent); }
.ls-curseur::-moz-range-progress { height: 6px; border-radius: 999px; background: var(--atlas-plein, #7d9a6d); }
.ls-curseur::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 28px; height: 28px; margin-top: -11px; border-radius: 999px;
  background: var(--atlas-card, #faf9f5); box-shadow: 0 0 0 1px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 10%, transparent), 0 1px 3px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 25%, transparent); }
.ls-curseur::-moz-range-thumb { width: 28px; height: 28px; border: 0; border-radius: 999px;
  background: var(--atlas-card, #faf9f5); box-shadow: 0 0 0 1px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 10%, transparent), 0 1px 3px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 25%, transparent); }
.ls-curseur:focus-visible { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: 2px; border-radius: 6px; }
/* Un mot au-dessus du curseur (sa demande du 8 décembre au soir : « qu'on
   comprenne à quoi ça sert »). */
.ls-rang-curseur { flex-direction: column; align-items: stretch; gap: 0; padding: 12px 0 6px; }
.ls-rang-curseur > span { font-size: 16px; }
.ls-remettre:focus-visible, [data-ls-bascule]:focus-visible, [data-va="placer"]:focus-visible { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: 2px; }
.ls-remettre { display: block; width: calc(100% - 44px); margin: 18px 22px 0; min-height: 52px; border: 0; border-radius: 999px; background: none;
  font: inherit; font-size: 16px; font-weight: 600; color: var(--atlas-ink, #1c1c1a); cursor: pointer;
  box-shadow: inset 0 0 0 1.5px var(--atlas-line, rgba(28,28,26,0.12)); }
.ls-remettre[hidden] { display: none; }
[data-atlas="allure-feuille"] { position: relative; isolation: isolate; overflow: hidden; }
.ls-feuille-fond { position: absolute; z-index: -1; pointer-events: none; max-width: none; }
.ls-feuille-logo { display: block; width: auto; margin-bottom: 6px; object-fit: contain; }
.ls-feuille-autre { position: absolute; max-width: none; object-fit: contain; pointer-events: none; }
.ls-feuille-logo[hidden], .ls-feuille-fond[hidden], .ls-prise[hidden] { display: none; }
/* L'image du fond : la case et les boutons de « Mon logo », tels que l'appli
   les peint, pour qu'il la reconnaisse. */
.ls-image-fond[hidden] { display: none; }
.ls-rang-image { padding: 12px 0; }
${fontes}
/* LE TEXTE, en SVG : composé à 40 pixels, cadré par sa viewBox. */
.ls-texte-svg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.ls-texte-svg.vide { opacity: 0.35; }
.ls-mesure-svg { position: absolute; left: -9999px; top: 0; width: 10px; height: 10px; overflow: visible; visibility: hidden; pointer-events: none; }
.ls-texte-svg text, .ls-mesure-svg text { letter-spacing: 0; word-spacing: 0; text-transform: none; font-variant: normal; font-feature-settings: normal; }
.ls-rang-texte { flex-direction: column; align-items: stretch; gap: 8px; padding: 2px 0 14px; }
.ls-rang + .ls-rang-texte { box-shadow: none; }
.ls-champ { display: block; width: 100%; resize: none; border: 0; border-radius: 8px; padding: 10px 12px; font: inherit; font-size: 16px; line-height: 1.4;
  color: var(--atlas-ink, #1c1c1a); background: var(--atlas-cream, #f5f3ee); box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12));
  caret-color: var(--atlas-or, #B98B47); outline: none; -webkit-user-select: text; user-select: text; }
.ls-champ:focus { box-shadow: inset 0 0 0 1.5px var(--atlas-or, #B98B47); }
.ls-champ::placeholder { color: var(--atlas-muted, #8a8578); }
/* Surligné, chaque ligne du champ prend la bande d'or (16 px sur 1,4). */
.ls-champ.surligne { background-image: linear-gradient(transparent 14%, rgba(185, 139, 71, 0.24) 14%, rgba(185, 139, 71, 0.24) 92%, transparent 92%);
  background-size: 100% 22.4px; background-repeat: repeat-y; background-origin: content-box; background-clip: content-box; background-attachment: local; }
/* Les outils : ceux de « Mise en forme », sur deux rangées pour tenir sans
   défiler sur la largeur d'un téléphone. */
.ls-outils { position: relative; display: grid; gap: 2px; }
.ls-rangee { display: flex; align-items: center; gap: 2px; }
.ls-outil { flex: none; position: relative; min-width: 44px; height: 44px; padding: 0 10px; display: inline-flex; align-items: center; justify-content: center; gap: 4px;
  border: 0; border-radius: 8px; background: transparent; color: var(--atlas-ink, #1c1c1a); font: inherit; font-size: 18px; line-height: 1; cursor: pointer;
  -webkit-tap-highlight-color: transparent; transition: background-color 140ms ease; }
.ls-outil svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.ls-outil .ls-chevron { flex: none; width: 10px; height: 10px; stroke-width: 1.8; opacity: 0.6; }
.ls-outil[aria-pressed="true"], .ls-outil[aria-expanded="true"] { background: var(--atlas-rustTint, #ece9e1); }
.ls-outil:focus-visible { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: -2px; }
.ls-outil-grand { flex: 1 1 auto; min-width: 0; justify-content: space-between; }
.ls-nom-police { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 16px; }
[data-ls="nombre-taille"] { font-size: 16px; font-variant-numeric: tabular-nums; }
.ls-lettre-i { font-style: italic; font-family: Georgia, ui-serif, serif; }
.ls-lettre-s { text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: 3px; }
.ls-lettre-a { display: inline-flex; flex-direction: column; align-items: center; gap: 2px; font-size: 17px; }
.ls-trait { display: block; width: 18px; height: 3px; border-radius: 1px; background: currentColor; box-shadow: 0 0 0 0.5px rgba(28,28,26,0.15); }
.ls-sep { flex: none; width: 1px; height: 24px; background: var(--atlas-line, rgba(28,28,26,0.12)); margin: 0 6px; }
.ls-flottant { position: absolute; z-index: 5; width: max-content; max-width: 100%; overflow-y: auto; overscroll-behavior: contain; padding: 4px 0;
  background: var(--atlas-card, #faf9f5); border: 1px solid var(--atlas-line, rgba(28,28,26,0.12)); border-radius: 12px; box-shadow: 0 10px 28px rgba(28,28,26,0.18); }
.ls-flottant[hidden] { display: none; }
.ls-flottant[data-ls-liste="police"] { max-height: 244px; }
.ls-flottant[data-ls-liste="taille"] { max-height: 204px; }
.ls-ligne { display: grid; grid-template-columns: 16px auto auto; align-items: center; gap: 8px; width: 100%; min-height: 40px; padding: 0 14px 0 10px;
  border: 0; background: transparent; color: var(--atlas-ink, #1c1c1a); font: inherit; font-size: 16px; text-align: left; white-space: nowrap; cursor: pointer;
  font-variant-numeric: tabular-nums; -webkit-tap-highlight-color: transparent; transition: background-color 140ms ease; }
.ls-ligne[aria-pressed="true"] { background: var(--atlas-rustTint, #ece9e1); }
.ls-ligne:focus-visible { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: -2px; }
.ls-coche { width: 16px; height: 16px; fill: none; stroke: var(--atlas-or, #B98B47); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; opacity: 0; }
.ls-ligne[aria-pressed="true"] .ls-coche { opacity: 1; }
.ls-comme { font-size: 13px; color: var(--atlas-muted, #8a8578); }
.ls-palette { width: 232px; padding: 12px; }
.ls-vos { display: flex; flex-wrap: wrap; gap: 10px; }
.ls-case { flex: none; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 8px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(28,28,26,0.1);
  -webkit-tap-highlight-color: transparent; }
.ls-case[aria-pressed="true"] { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: 2px; }
.ls-case:focus-visible { outline: 2px solid var(--atlas-ink, #1c1c1a); outline-offset: 2px; }
.ls-autre { position: relative; display: flex; align-items: center; gap: 12px; min-height: 44px; margin-top: 12px; padding: 0 4px; border-radius: 8px;
  font-size: 15px; color: var(--atlas-ink, #1c1c1a); }
.ls-autre.prise { box-shadow: inset 0 0 0 2px var(--atlas-or, #B98B47); }
.ls-arc { flex: none; width: 26px; height: 26px; border-radius: 999px; background: conic-gradient(#f43, #fb2, #ee3, #4c4, #2cd, #36f, #a3f, #f3a, #f43);
  box-shadow: inset 0 0 0 1px rgba(28,28,26,0.1); }
.ls-autre input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; opacity: 0; cursor: pointer; }
.ls-autre:focus-within { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: 2px; }
.ls-feuille-texte { position: absolute; left: 0; top: 0; transform-origin: 0 0; pointer-events: none; }
.ls-feuille-texte[hidden] { display: none; }
@media (prefers-reduced-motion: reduce) { .ls-aide, .ls-guide, .ls-cadre { transition: none; } }
`;

// L'interrupteur des écrans soignés (`Interrupteur.tsx`), tel que l'appli le peint.
const interrupteur = (quoi, libelle, actif) =>
  `<button type="button" role="switch" aria-checked="${actif}" aria-label="${libelle}" data-ls-bascule="${quoi}" ` +
  `class="relative h-[32px] w-[52px] flex-none rounded-full" style="background-color:${actif ? "var(--atlas-plein, #7d9a6d)" : "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent)"};transition:background-color .22s cubic-bezier(.22,.61,.36,1);-webkit-tap-highlight-color:transparent">` +
  `<span aria-hidden="true" class="absolute left-[3px] top-[3px] h-[26px] w-[26px] rounded-full" style="background-color:var(--atlas-card, #faf9f5);box-shadow:0 1px 2px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 20%, transparent);transform:${actif ? "translateX(20px)" : "none"};transition:transform .24s cubic-bezier(.34,1.4,.5,1)"></span></button>`;

// « Visibilité » sous chaque interrupteur ; le lecteur d'écran entend lequel.
const curseur = (quoi, nom) =>
  `<div class="ls-rang ls-rang-curseur" data-ls-intensite="${quoi}" hidden><span aria-hidden="true">Visibilité</span>` +
  `<input type="range" class="ls-curseur" data-ls-curseur="${quoi}" min="0" max="100" step="1" aria-label="${nom}"></div>`;

// L'image du fond : la case de « Mon logo » (`logo-case`), « Changer », et
// « Mon logo » quand le fond porte autre chose que le logo (« Prendre mon
// logo » ne tenait pas sur la ligne de la case, à 390 px).
const OR = "var(--atlas-or, #B98B47)";
const imageDuFond = (classe) =>
  `<div class="ls-image-fond ${classe}" data-ls="image-fond" hidden><div class="flex flex-wrap items-center gap-3">` +
  `<span class="grid h-16 w-16 flex-none place-items-center overflow-hidden rounded-[10px]" style="background-color:var(--atlas-cream, #f5f3ee);box-shadow:inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12))">` +
  `<img data-ls-image-fond alt="L'image du fond" class="h-full w-full object-contain"></span>` +
  `<span class="flex flex-wrap items-center gap-1">` +
  `<button type="button" data-ls="changer-fond" aria-label="Changer l'image du fond" class="min-h-[44px] rounded-full px-4 text-[15px] font-semibold" style="color:${OR};box-shadow:inset 0 0 0 1.5px color-mix(in srgb, ${OR} 70%, transparent)">Changer</button>` +
  `<button type="button" data-ls="fond-logo" aria-label="Reprendre mon logo pour le fond" class="min-h-[44px] rounded-full px-3 font-semibold" style="font-size:16px;color:var(--atlas-ink, #1c1c1a)" hidden>Mon logo</button>` +
  `</span></div></div>`;

// Jouée dans la page au moment de composer : elle ne voit rien de ce fichier.
const retouches = async (etat, { page, geometrie: G, style, interrupteurs, imageFond, reglagesTexte, curseurFond }) => {
  document.head.insertAdjacentHTML("beforeend", `<style>${style}</style>`);
  document.querySelectorAll(".planche-etapes button").forEach((b) => {
    b.dataset.dit = b.dataset.va === "allure" ? "Mon logo : Ajouter un logo, En fond de page, et Placer sur la page." : "Glissez le logo, tirez son coin pour l'agrandir, tournez-le à deux doigts.";
  });

  // ── Les morceaux de la vraie page, coupés aux places de la trace ──────────
  const image = new Image();
  image.src = page;
  await image.decode();
  const S = image.naturalWidth / G.L;
  const couper = (x0, t0, x1, t1) => {
    const c = document.createElement("canvas");
    c.width = Math.round((x1 - x0) * S);
    c.height = Math.round((t1 - t0) * S);
    const g = c.getContext("2d");
    g.drawImage(image, x0 * S, t0 * S, c.width, c.height, 0, 0, c.width, c.height);
    // Ce qui est écrit dans le morceau : le plus petit cadre de ce qui n'est pas blanc.
    const { data } = g.getImageData(0, 0, c.width, c.height);
    let x0b = Infinity, x1b = -1, t0b = Infinity, t1b = -1;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++) {
        const k = (y * c.width + x) * 4;
        if (Math.min(data[k], data[k + 1], data[k + 2]) < 236) {
          if (x < x0b) x0b = x;
          if (x > x1b) x1b = x;
          if (y < t0b) t0b = y;
          if (y > t1b) t1b = y;
        }
      }
    return {
      url: c.toDataURL("image/png"),
      x: x0, t: t0, w: x1 - x0, h: t1 - t0,
      texte: { x0: x0 + x0b / S, x1: x0 + (x1b + 1) / S, t0: t0 + t0b / S, t1: t0 + (t1b + 1) / S },
    };
  };
  const gauche = couper(0, 0, G.colonne, G.coupe);
  const droite = couper(G.colonne, 0, G.L, G.coupe);
  const corps = couper(0, G.coupe, G.L, G.corpsBas);
  const pied = couper(0, G.pied, G.L, G.H);
  const geometrie = { ...G, blocG: gauche.texte, blocD: droite.texte };

  // ── 1. « L'allure de mes devis » : seul « Mon logo » change ───────────────
  const a = etat("allure");
  const caseLogo = a.querySelector('[data-atlas="logo-case"]');
  caseLogo.textContent = "";
  caseLogo.insertAdjacentHTML("beforeend", '<img alt="Votre logo" class="h-full w-full object-contain">');
  const choisir = a.querySelector('[data-atlas="logo-choisir"]');
  choisir.textContent = "Changer";
  choisir.setAttribute("data-ls-changer", "");
  choisir.insertAdjacentHTML(
    "afterend",
    '<button type="button" data-atlas="logo-retirer" data-ls-retirer="" class="min-h-[44px] rounded-full px-3 font-semibold" style="font-size:16px;color:var(--atlas-ink, #1c1c1a)">Retirer</button>'
  );
  const rangee = caseLogo.parentElement;
  // La planche prend son propre fichier : un pour tous les logos.
  rangee.querySelector('[data-atlas="logo-fichier"]').remove();
  // Une demande d'affichage change le texte, pas la place (`CLAUDE.md` §3) :
  // la phrase reste où elle est, elle perd seulement ce qui devient faux.
  const aideLogo = rangee.parentElement.querySelector("p");
  aideLogo.textContent = "PNG ou JPEG, 1,5 Mo au plus.";
  aideLogo.dataset.ls = "aide-logo";
  rangee.insertAdjacentHTML(
    "afterend",
    '<div class="ls-logos-allure" data-ls="logos-allure"></div>' +
      '<button type="button" class="ls-ajouter" data-ls="ajouter-logo"><span aria-hidden="true">+</span>Ajouter un logo</button>' +
      '<p class="ls-assez" data-ls="assez" hidden>Quatre logos au plus.</p>' +
      `<div class="ls-rang" style="margin-top:12px;box-shadow:inset 0 1px 0 var(--atlas-lineSoft, rgba(28,28,26,0.07))"><span>En fond de page</span>${interrupteurs.fond}</div>` +
      imageFond.allure +
      '<button type="button" data-va="placer" class="mt-1.5 w-full rounded-full font-semibold" style="min-height:48px;font-size:15px;color:var(--atlas-or, #B98B47);box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--atlas-or, #B98B47) 70%, transparent)">Placer sur la page</button>'
  );
  // Une ligne par logo, refaite par la planche à chaque ajout : celle de
  // l'appli sert de modèle, telle qu'elle la peint.
  rangee.classList.add("ls-ligne-logo");
  const modele = document.createElement("template");
  modele.dataset.ls = "modele-logo";
  modele.innerHTML = rangee.outerHTML;
  rangee.replaceWith(modele);
  // L'aperçu collé montre ce que le devis portera : le logo à sa place, et le fond.
  const feuille = a.querySelector('[data-atlas="allure-feuille"]');
  feuille.insertAdjacentHTML("afterbegin", '<img data-ls-image-fond data-ls="feuille-fond" class="ls-feuille-fond" alt="" hidden><img data-ls="feuille-logo" class="ls-feuille-logo" alt=""><div class="ls-feuille-texte" data-ls="feuille-texte" hidden><svg class="ls-texte-svg" preserveAspectRatio="none" aria-hidden="true"></svg></div>');

  // ── 2. « Placer mon logo » : l'écran neuf, dans le même cadre ─────────────
  const p = etat("placer");
  p.querySelector("h1").textContent = "Placer mon logo";
  const retour = p.querySelector('a[aria-label="Retour"]');
  retour.dataset.va = "allure";
  retour.removeAttribute("href");
  retour.setAttribute("role", "button");
  const contenu = p.querySelector("h1").closest("header").nextElementSibling;
  const enregistre = [...contenu.querySelectorAll("p")].find((x) => x.textContent.includes("Enregistré au fur et à mesure"));
  contenu.innerHTML =
    `<div class="ls-choix" data-ls="choix" role="group" aria-label="Ce que le doigt déplace" hidden>` +
    `<span class="ls-choix-logos" data-ls="choix-logos"></span>` +
    `<button type="button" data-ls-choisir="texte" aria-pressed="false" hidden>Le texte</button>` +
    `<button type="button" data-ls-choisir="fond" aria-pressed="false">Le fond</button></div>` +
    `<div class="ls-page" data-ls="page" aria-label="La première page de votre devis">` +
    `<div class="ls-prise" data-ls="prise-fond" tabindex="0" role="button" aria-label="Le fond de page" hidden><img data-ls-image-fond alt=""></div>` +
    `<img class="ls-morceau" data-ls="gauche" alt="" src="${gauche.url}">` +
    `<img class="ls-morceau" data-ls="droite" alt="" src="${droite.url}">` +
    `<div class="ls-corps" data-ls="corps"><img class="ls-morceau" alt="" src="${corps.url}"></div>` +
    `<img class="ls-morceau" data-ls="pied" alt="" src="${pied.url}">` +
    // Le texte est posé sur le logo : c'est lui que le doigt prend d'abord.
    `<div class="ls-prise" data-ls="prise-texte" tabindex="0" role="button" aria-label="Le texte" hidden><svg class="ls-texte-svg" data-ls="texte-dedans" preserveAspectRatio="none" aria-hidden="true"></svg></div>` +
    `<div class="ls-guide ls-guide-v" data-ls="guide-centre"></div><div class="ls-guide ls-guide-h" data-ls="guide-milieu"></div>` +
    `<div class="ls-guide ls-guide-v" data-ls="guide-gauche"></div><div class="ls-guide ls-guide-v" data-ls="guide-droite"></div>` +
    `<div class="ls-cadre" data-ls="cadre"></div><span class="ls-poignee" data-ls="poignee" aria-hidden="true"></span>` +
    `<span class="ls-angle" data-ls="angle" aria-live="polite" hidden></span>` +
    `</div>` +
    `<p class="ls-aide" data-ls="aide">Glissez le logo. Tirez son coin pour l'agrandir. Tournez-le à deux doigts.</p>` +
    `<div class="ls-rangs">` +
    // « Arquer » à côté de « Un texte », dès qu'il est coché (sa demande du
    // 9 décembre : *« à côté d'un texte, pour qu'on coche un texte, et tu
    // mets arquer, d'une couleur qu'on le voit »*).
    `<div class="ls-rang ls-rang-un-texte"><span>Un texte</span>` +
    `<button type="button" class="ls-arquer" data-ls="arquer" aria-pressed="false" hidden>` +
    `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17c2.5-6.5 13.5-6.5 16 0"/><path d="M4 12.5c2.5-6.5 13.5-6.5 16 0" opacity="0.5"/></svg>Arquer</button>` +
    `${interrupteurs.texte}</div>` +
    reglagesTexte +
    `<div class="ls-rang"><span>En fond de page</span>${interrupteurs.fond}</div>` +
    imageFond.placer +
    curseurFond +
    `</div>` +
    `<button type="button" class="ls-remettre" data-ls="remettre" hidden>Remettre le logo comme aujourd'hui</button>` +
    (enregistre ? enregistre.outerHTML : "") +
    `<input type="file" accept="image/png,image/jpeg" data-ls="fichier-fond" hidden>`;
  p.querySelector('[data-ls="page"]').dataset.geometrie = JSON.stringify(geometrie);
};

// Joué dans la page, avant le script de `composer` : il prend pour lui les
// gestes du logo, sinon la planche dirait « ouvre En fond de page ».
const scriptEnPlus = (logo) => `
(() => {
  const LOGO = ${JSON.stringify(logo)};
  // L'interrupteur et le curseur de l'appli, pour chaque logo ajouté.
  const INTERRUPTEUR = ${JSON.stringify(interrupteur("@CLE@", "@NOM@", true))};
  const CURSEUR = ${JSON.stringify(curseur("@CLE@", "@NOM@"))};
  const remplir = (modele, cle, nom) => modele.split("@CLE@").join(cle).split("@NOM@").join(nom);
  // Les logos s'appellent logo1, logo2… : un nom ne revient jamais, même
  // après « Retirer », pour qu'un geste en cours ne passe pas à un autre.
  const estLogo = (quoi) => quoi.startsWith("logo");
  const MAX_LOGOS = 4;
  const page = document.querySelector('[data-ls="page"]');
  const G = JSON.parse(page.dataset.geometrie);
  const { L, H, MARGE } = G;
  const DROITE = L - MARGE;
  const RAPPORT = G.tete.w / G.tete.h;
  // Le curseur du fond va du presque invisible au franchement marqué (sa
  // demande : « encore plus visible » que les trois intensités d'avant, dont
  // la plus forte valait 0,2). Celui de l'en-tête va du très pâle au logo
  // plein, où il part : c'est le devis d'aujourd'hui.
  const OPACITES = { tete: [0.15, 1], fond: [0.03, 0.6] };
  const OPACITE_DU_JOUR = 0.12;
  const gamme = (quoi) => OPACITES[estLogo(quoi) ? "tete" : quoi];
  const opaciteDuCurseur = (quoi, v) => { const [a, b] = gamme(quoi); return a + ((b - a) * v) / 100; };
  const curseurDeLOpacite = (quoi, o) => { const [a, b] = gamme(quoi); return Math.round(((o - a) / (b - a)) * 100); };
  const q = (cle) => page.querySelector('[data-ls="' + cle + '"]');
  const borne = (v, a, b) => Math.min(Math.max(v, a), b);

  // Le fond, à sa première pose : au milieu de la largeur, derrière le tableau.
  // Il porte le logo, ou l'image qu'il a prise pour lui (\`autre\`), avec son rapport.
  const fondDuJour = (src = LOGO, rapport = RAPPORT) => { const w = 360, h = w / rapport; return { x: (L - w) / 2, t: 440 - h / 2, w, h, a: 0, src, rapport, autre: false }; };
  // Un logo à la place d'aujourd'hui : la hauteur du devis, à la marge, avec son rapport à lui.
  const logoDuJour = (src, rapport) => ({ on: true, x: G.tete.x, t: G.tete.t, w: G.tete.h * rapport, h: G.tete.h, a: 0, intensite: 1, src, rapport });
  let prochain = 1;
  const nouvelleCle = () => "logo" + prochain++;

  // ── Le texte ──────────────────────────────────────────────────────────────
  // Deux lignes d'exemple : l'alignement se voit dès le premier essai.
  const TEXTE_DU_JOUR = { valeur: "Création et entretien\\nde jardins depuis 2009", famille: "", taille: 11, gras: false, italique: false, souligne: false, surligne: false, aligne: "gauche", couleur: "#1c1c1a", arc: 0 };
  const ECHELLE = 40;
  const pile = (f) => (f ? '"' + f + '", ' : "") + ${JSON.stringify(PILE_DU_DEVIS)};
  const ecrit = (r) => (r.valeur.trim() ? r.valeur : "Votre texte");
  const ALIGNE = { gauche: "left", centre: "center", droite: "right" };
  // LE TEXTE EST DESSINÉ EN SVG, ligne par ligne, sur un trait droit ou sur un
  // arc (sa demande du 8 décembre au soir : *« pouvoir arquer le texte si j'ai
  // envie »*). Le souligné et le surligné sont tracés sur le même chemin que
  // les lettres : ils suivent l'arc. Tout se compose à 40 pixels, puis la
  // boîte mesurée devient la \`viewBox\` : ce qui est peint et la boîte ne
  // peuvent pas diverger.
  const SVG = "http://www.w3.org/2000/svg";
  // Le surligné de « Mise en forme » : l'or, à 24 %.
  const SURLIGNE = "rgba(185, 139, 71, 0.24)";
  // Au bout du curseur, la ligne la plus longue fait presque le tour.
  const ARC_MAX = 1.8 * Math.PI;
  const INTERLIGNE = 1.2;
  const svgEl = (nom, attrs, parent) => {
    const e = document.createElementNS(SVG, nom);
    for (const c in attrs) e.setAttribute(c, attrs[c]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const habiller = (t, r) => {
    t.style.fontFamily = pile(r.famille);
    t.style.fontSize = ECHELLE + "px";
    t.style.fontWeight = r.gras ? "700" : "400";
    t.style.fontStyle = r.italique ? "italic" : "normal";
    t.style.whiteSpace = "pre";
    t.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
  };
  // Un arc de cercle découpé en morceaux de moins d'un demi-tour : une seule
  // commande d'arc ne sait pas en tracer plus. En haut d'un cercle (arc-en-ciel)
  // on le parcourt dans le sens des aiguilles ; en bas (sourire), dans l'autre :
  // les deux fois de gauche à droite, lettres debout.
  const arcDe = (rho, a, b, haut) => {
    const pt = (f) => (haut ? [rho * Math.sin(f), -rho * Math.cos(f)] : [rho * Math.sin(f), rho * Math.cos(f)]).join(" ");
    const n = Math.max(1, Math.ceil((b - a) / (Math.PI * 0.9)));
    let d = "M" + pt(a);
    for (let i = 1; i <= n; i++) d += " A" + rho + " " + rho + " 0 0 " + (haut ? 1 : 0) + " " + pt(a + ((b - a) * i) / n);
    return d;
  };
  // La mesure vit hors des écrans de la planche : posée dans « Placer », caché
  // tant qu'on regarde « L'allure », elle mesurerait zéro.
  const mesureSvg = svgEl("svg", { class: "ls-mesure-svg", "aria-hidden": "true" });
  document.body.appendChild(mesureSvg);
  // Où va chaque ligne : ses lettres, et les chemins du souligné et du surligné.
  const geometrie = (r) => {
    while (mesureSvg.firstChild) mesureSvg.removeChild(mesureSvg.firstChild);
    const E = ECHELLE, LH = INTERLIGNE * E, lignes = ecrit(r).split("\\n");
    const longueurs = lignes.map((l) => { const t = svgEl("text", {}, mesureSvg); habiller(t, r); t.textContent = l; return t.getComputedTextLength(); });
    const plusLongue = Math.max(E / 2, ...longueurs), c = (r.arc || 0) / 100;
    if (Math.abs(c) < 0.005)
      return lignes.map((l, i) => {
        const n = longueurs[i], y = i * LH, x = { gauche: 0, centre: (plusLongue - n) / 2, droite: plusLongue - n }[r.aligne];
        return { texte: l, x, y, sous: "M" + x + " " + (y + 0.12 * E) + " H" + (x + n), fond: "M" + (x - 0.08 * E) + " " + (y - 0.3 * E) + " H" + (x + n + 0.08 * E) };
      });
    // Vers le haut (c > 0), le centre du cercle est sous le texte et les lignes
    // suivantes s'en rapprochent ; vers le bas, il est au-dessus, et elles s'en
    // éloignent. Le dedans d'un arc-en-ciel garde un rayon, et aucune ligne ne
    // fait le tour complet.
    const haut = c > 0;
    let R = plusLongue / (Math.abs(c) * ARC_MAX);
    if (haut) longueurs.forEach((l, i) => (R = Math.max(R, i * LH + 0.8 * E, l / (1.9 * Math.PI) + i * LH)));
    const rayon = (i) => (haut ? R - i * LH : R + i * LH);
    const angles = longueurs.map((l, i) => l / rayon(i)), large = Math.max(...angles);
    // Vers le dehors de la lettre : loin du centre en haut, vers lui en bas.
    const dehors = haut ? 1 : -1;
    return lignes.map((l, i) => {
      const rho = rayon(i), a = angles[i], debut = { gauche: -large / 2, centre: -a / 2, droite: large / 2 - a }[r.aligne], marge = (0.08 * E) / rho;
      return {
        texte: l,
        chemin: arcDe(rho, debut, debut + a + (0.6 * E) / rho, haut),
        sous: arcDe(rho - dehors * 0.12 * E, debut, debut + a, haut),
        fond: arcDe(rho + dehors * 0.3 * E, debut - marge, debut + a + marge, haut),
      };
    });
  };
  // Le dessin, dans le SVG qu'on lui donne ; les noms de chemins y sont uniques.
  const peindre = (svg, r, lignes, prefixe) => {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const g = svgEl("g", {}, svg), defs = svgEl("defs", {}, g);
    if (r.surligne) lignes.forEach((m) => m.texte.trim() && svgEl("path", { d: m.fond, fill: "none", stroke: SURLIGNE, "stroke-width": ECHELLE }, g));
    lignes.forEach((m, i) => {
      const t = svgEl("text", { fill: r.couleur }, g);
      habiller(t, r);
      if (m.chemin) {
        const id = prefixe + "-" + i;
        svgEl("path", { id, d: m.chemin, fill: "none" }, defs);
        const p = svgEl("textPath", { href: "#" + id }, t);
        p.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", "#" + id);
        p.textContent = m.texte;
      } else {
        t.setAttribute("x", m.x);
        t.setAttribute("y", m.y);
        t.textContent = m.texte;
      }
      if (r.souligne && m.texte.trim()) svgEl("path", { d: m.sous, fill: "none", stroke: r.couleur, "stroke-width": 0.06 * ECHELLE }, g);
    });
    return g;
  };
  // Ce que mesure un point de taille : la boîte vaut u fois la taille, et
  // (x0, y0) est son coin dans le dessin.
  const mesurer = (r) => {
    const b = peindre(mesureSvg, r, geometrie(r), "ls-m").getBBox(), p = 0.04 * ECHELLE;
    return { w: (b.width + 2 * p) / ECHELLE, h: (b.height + 2 * p) / ECHELLE, x0: (b.x - p) / ECHELLE, y0: (b.y - p) / ECHELLE };
  };
  // Afficher, c'est repeindre seulement quand l'écrit a changé, puis cadrer.
  const peints = new WeakMap();
  const afficher = (svg, r, prefixe) => {
    const cle = JSON.stringify([styleDuTexte(r), r.u]);
    if (peints.get(svg) !== cle) { peindre(svg, r, geometrie(r), prefixe); peints.set(svg, cle); }
    svg.setAttribute("viewBox", [r.u.x0, r.u.y0, r.u.w, r.u.h].map((v) => v * ECHELLE).join(" "));
    svg.classList.toggle("vide", !r.valeur.trim());
  };
  // Sa première place : à droite du logo, à mi-hauteur de lui.
  const texteNeuf = (style) => {
    const u = mesurer(style), w = u.w * style.taille, h = u.h * style.taille, t = G.tete;
    return { ...style, on: false, u, w, h, a: 0, intensite: 1, x: t.x + t.w + 12, t: t.t + t.h / 2 - h / 2 };
  };
  const styleDuTexte = (r) => Object.fromEntries(Object.keys(TEXTE_DU_JOUR).map((c) => [c, r[c]]));

  // Le devis d'aujourd'hui : le premier logo à sa place, plein, ni texte ni
  // fond. Les autres s'y éteignent sans quitter « Mon logo ».
  const neuf = (style = TEXTE_DU_JOUR, logos = [{ ...logoDuJour(LOGO, RAPPORT), cle: nouvelleCle() }]) => {
    const premier = logos[0];
    const e = {
      logos: logos.map((l) => l.cle),
      texte: texteNeuf(style),
      fond: { on: false, ...(premier ? fondDuJour(premier.src, premier.rapport) : fondDuJour()), intensite: OPACITE_DU_JOUR },
      choisi: premier ? premier.cle : "texte",
    };
    logos.forEach((l, i) => (e[l.cle] = i === 0 ? logoDuJour(l.src, l.rapport) : { ...l, on: false }));
    return e;
  };
  const rapportDe = (quoi, r) => (quoi === "texte" ? r.u.w / r.u.h : r.rapport);
  let etat = neuf();
  // Tout ce qui se pose sur la page, du dessous au dessus des prises.
  const tous = () => [...etat.logos, "texte", "fond"];
  const estDuJour = () => {
    const [p, ...autres] = etat.logos;
    if (!p || etat.fond.on || etat.texte.on || autres.some((c) => etat[c].on)) return false;
    const r = etat[p], n = logoDuJour(r.src, r.rapport);
    return r.on && ["x", "t", "w", "a", "intensite"].every((c) => Math.abs(r[c] - n[c]) < 0.005);
  };

  // L'image tourne autour de son centre ; (x, t, w, h) restent ceux de
  // l'image droite. La boîte droite qu'elle occupe une fois tournée est ce qui
  // touche l'en-tête, se borne et s'aimante.
  const RAD = Math.PI / 180;
  const centreDe = (r) => ({ x: r.x + r.w / 2, y: r.t + r.h / 2 });
  const tourner = (dx, dy, a) => ({ x: dx * Math.cos(a * RAD) - dy * Math.sin(a * RAD), y: dx * Math.sin(a * RAD) + dy * Math.cos(a * RAD) });
  const boite = (r) => {
    const c = Math.abs(Math.cos(r.a * RAD)), s = Math.abs(Math.sin(r.a * RAD));
    const w = r.w * c + r.h * s, h = r.w * s + r.h * c, m = centreDe(r);
    return { x: m.x - w / 2, t: m.y - h / 2, w, h };
  };
  // À l'endroit et au quart de tour, il s'aimante : cinq degrés suffisent au doigt.
  const aimanterAngle = (d) => {
    d = ((((d + 180) % 360) + 360) % 360) - 180;
    for (const c of [-180, -90, 0, 90, 180]) if (Math.abs(d - c) < 5) return c === -180 ? 180 : c;
    return d;
  };

  // Les bornes. Le rapport d'une image ne change jamais.
  // **Sa demande du 8 décembre : « je veux que le logo soit vraiment sur les
  // bords, il faut me laisser le zoomer encore plus ».** L'en-tête va jusqu'au
  // bord du papier, et jusqu'à toute sa largeur ; il reste en haut de la page.
  // Le fond grandit jusqu'à trois fois la page et peut en déborder : le papier
  // le coupe. Il en garde toujours un morceau, pour qu'on puisse le reprendre.
  const bornerTete = (r) => {
    let w = borne(r.w, 16 * r.rapport, L), h = w / r.rapport, b = boite({ ...r, w, h });
    if (b.w > L) { w *= L / b.w; h = w / r.rapport; b = boite({ ...r, w, h }); }
    return { ...r, w, h, x: r.x + borne(b.x, 0, L - b.w) - b.x, t: r.t + borne(b.t, 0, 240) - b.t };
  };
  const GARDE = 60;
  const bornerFond = (r) => {
    const w = borne(r.w, 60, 3 * L), h = w / r.rapport, b = boite({ ...r, w, h });
    return { ...r, w, h, x: r.x + borne(b.x, GARDE - b.w, L - GARDE) - b.x, t: r.t + borne(b.t, GARDE - b.h, H - GARDE) - b.t };
  };
  // Le texte grandit par sa taille : la boîte suit, et la taille se lit dans
  // sa largeur. Il reste dans l'en-tête, comme le logo.
  const TAILLE_MIN = 6, TAILLE_MAX = 60;
  const bornerTexte = (r) => {
    const avec = (taille) => ({ ...r, taille, w: r.u.w * taille, h: r.u.h * taille });
    let s = avec(borne(r.w / r.u.w, TAILLE_MIN, TAILLE_MAX)), b = boite(s);
    if (b.w > L) { s = avec((s.taille * L) / b.w); b = boite(s); }
    return { ...s, x: s.x + borne(b.x, 0, L - b.w) - b.x, t: s.t + borne(b.t, 0, 240) - b.t };
  };

  // ── LA RÈGLE DE L'EN-TÊTE ────────────────────────────────────────────────
  // Un bloc que le logo ou le texte toucherait (dix points autour) passe
  // dessous, avec l'écart qu'il garde aujourd'hui sous la marge ; celui qu'ils
  // ne touchent pas reste en haut. Le trait passe sous le plus bas, et le
  // corps suit.
  const ECART = 10;
  const touche = (r, b) => r.x < b.x1 + ECART && r.x + r.w > b.x0 - ECART && r.t < b.t1 + ECART && r.t + r.h > b.t0 - ECART;
  const enTete = () => {
    const poses = [...etat.logos, "texte"].filter((quoi) => etat[quoi].on).map((quoi) => boite(etat[quoi])).sort((a, b) => a.t - b.t);
    // Pris de haut en bas : un bloc passé sous le logo peut toucher le texte
    // posé plus bas, et passe alors sous lui aussi.
    const pousse = (b) => poses.reduce((d, r) => (touche(r, { ...b, t0: b.t0 + d, t1: b.t1 + d }) ? Math.max(d, r.t + r.h + ECART - MARGE) : d), 0);
    const dG = pousse(G.blocG), dD = pousse(G.blocD);
    let bas = Math.max(G.finG + dG, G.finD + dD);
    for (const r of poses) bas = Math.max(bas, r.t + r.h + ECART);
    return { dG, dD, dCorps: bas + 8 - G.trait };
  };

  const poser = (el, x, t, w, h, k) => { el.style.left = x * k + "px"; el.style.top = t * k + "px"; if (w != null) el.style.width = w * k + "px"; if (h != null) el.style.height = h * k + "px"; };
  // Le coin bas droit du logo, tourné avec lui, ramené sur la page s'il en
  // sort (dix pixels du bord).
  const coinVisible = (r, k) => {
    const m = centreDe(r), d = tourner(r.w / 2, r.h / 2, r.a);
    return { x: borne(m.x + d.x, 10 / k, L - 10 / k), y: borne(m.y + d.y, 10 / k, H - 10 / k) };
  };
  const pivoter = (el, a) => (el.style.transform = a ? "rotate(" + a + "deg)" : "");
  let guides = {};
  const dessinerPage = () => {
    const k = page.clientWidth / L;
    if (!k) return;
    page.style.height = H * k + "px";
    const { dG, dD, dCorps } = enTete();
    poser(q("gauche"), 0, dG, G.colonne, G.coupe, k);
    poser(q("droite"), G.colonne, dD, L - G.colonne, G.coupe, k);
    const corps = q("corps");
    const haut = G.coupe + dCorps;
    // Au-delà du numéro de page, le corps passerait sur la page suivante.
    poser(corps, 0, haut, L, Math.max(0, G.pied - 6 - haut), k);
    const img = corps.querySelector("img");
    img.style.width = L * k + "px"; img.style.height = (G.corpsBas - G.coupe) * k + "px";
    poser(q("pied"), 0, G.pied, L, H - G.pied, k);
    for (const quoi of tous()) {
      const r = etat[quoi], prise = q("prise-" + quoi);
      prise.hidden = !r.on;
      poser(prise, r.x, r.t, r.w, r.h, k);
      pivoter(prise, r.a);
      prise.style.opacity = r.intensite;
    }
    afficher(q("texte-dedans"), etat.texte, "ls-p");
    const cadre = q("cadre"), poignee = q("poignee"), r = etat[etat.choisi];
    cadre.hidden = poignee.hidden = !r.on;
    if (arquer) poignee.hidden = true;
    poser(cadre, r.x, r.t, r.w, r.h, k);
    pivoter(cadre, r.a);
    // L'angle se montre le temps qu'il tourne, au-dessus de la boîte.
    const angle = q("angle");
    angle.hidden = !(geste && (geste.pince || (geste.arc && geste.glisse)) && r.on);
    if (!angle.hidden) {
      const b = boite(r);
      angle.textContent = geste.arc ? (r.arc ? Math.abs(r.arc) + " %" : "Droit") : Math.round(r.a) + "°";
      // Sans place au-dessus (le haut de la page), elle passe dessous : posée
      // sur la boîte, elle cacherait ce qu'il est en train de régler.
      const dessous = b.t - 6 / k < 30 / k;
      angle.classList.toggle("dessous", dessous);
      poser(angle, borne(b.x + b.w / 2, 24 / k, L - 24 / k), dessous ? b.t + b.h + 6 / k : b.t - 6 / k, null, null, k);
    }
    // La poignée reste sur la page : un fond qui déborde a son coin dehors.
    const coin = coinVisible(r, k);
    poser(poignee, coin.x, coin.y, null, null, k);
    poser(q("guide-centre"), L / 2, 0, null, null, k);
    poser(q("guide-gauche"), MARGE, 0, null, null, k);
    poser(q("guide-droite"), DROITE, 0, null, null, k);
    poser(q("guide-milieu"), 0, H / 2, null, null, k);
    for (const g of ["centre", "milieu", "gauche", "droite"]) q("guide-" + g).classList.toggle("vu", !!guides[g]);
  };

  // L'aperçu collé de « L'allure » : le logo à sa place, le texte à côté de
  // lui, et le fond derrière.
  const dessinerFeuilles = () => {
    document.querySelectorAll('[data-atlas="allure-feuille"]').forEach((f, rang) => {
      const logo = f.querySelector('[data-ls="feuille-logo"]'), fond = f.querySelector('[data-ls="feuille-fond"]');
      // Le premier logo est le repère des autres et du texte ; sans aucun
      // logo, la place d'aujourd'hui.
      const t = etat.logos.length ? etat[etat.logos[0]] : { ...logoDuJour(LOGO, RAPPORT), on: false }, x = etat.texte;
      const autres = etat.logos.slice(1).filter((c) => etat[c].on);
      // Sans lui, sa place reste le repère : elle ne prend aucune hauteur.
      logo.hidden = !t.on && !x.on && !autres.length;
      logo.style.visibility = t.on ? "" : "hidden";
      if (t.on && logo.getAttribute("src") !== t.src) logo.src = t.src;
      // L'aperçu reste collé en haut : un logo grandi ne doit pas lui prendre l'écran.
      const h = borne(t.h * 0.88, 14, 64);
      logo.style.height = (t.on ? h : 0) + "px";
      const libre = f.clientWidth - 32 - h * t.rapport;
      const part = L - t.w > 0.5 ? borne(t.x / (L - t.w), 0, 1) : 0.5;
      logo.style.marginLeft = Math.max(0, libre * part) + "px";
      pivoter(logo, t.a);
      logo.style.opacity = t.intensite;
      // Les autres logos et le texte, à l'échelle du premier ; le nom passe
      // sous le plus bas de tous.
      const s = h / t.h, cadre = f.querySelector('[data-ls="feuille-texte"]');
      cadre.hidden = !x.on;
      let dessous = 6;
      f.querySelectorAll("[data-ls-feuille-autre]").forEach((i) => { if (!autres.includes(i.dataset.lsFeuilleAutre)) i.remove(); });
      for (const c of autres) {
        const r = etat[c];
        let i = f.querySelector('[data-ls-feuille-autre="' + c + '"]');
        if (!i) { i = document.createElement("img"); i.className = "ls-feuille-autre"; i.alt = ""; i.dataset.lsFeuilleAutre = c; logo.after(i); }
        if (i.getAttribute("src") !== r.src) i.src = r.src;
        const w = r.w * s, hr = r.h * s, haut = Math.max(0, logo.offsetTop + (r.t - t.t) * s);
        // Leur écart au premier, à son échelle : à la part de la place libre,
        // deux logos voisins sur la page se chevauchaient dans l'aperçu.
        const gauche = borne(logo.offsetLeft + (r.x - t.x) * s, 0, Math.max(0, f.clientWidth - w));
        Object.assign(i.style, { left: gauche + "px", top: haut + "px", width: w + "px", height: hr + "px", opacity: r.intensite });
        pivoter(i, r.a);
        dessous = Math.max(dessous, haut + hr + 6 - logo.offsetTop - (t.on ? h : 0));
      }
      if (x.on) {
        const w = x.w * s, hx = x.h * s;
        const gauche = borne(logo.offsetLeft + (x.x - t.x) * s, 0, Math.max(0, f.clientWidth - w));
        const haut = Math.max(0, logo.offsetTop + (x.t - t.t) * s);
        Object.assign(cadre.style, { left: gauche + "px", top: haut + "px", width: w + "px", height: hx + "px" });
        pivoter(cadre, x.a);
        afficher(cadre.firstElementChild, x, "ls-f" + rang);
        dessous = Math.max(dessous, haut + hx + 6 - logo.offsetTop - (t.on ? h : 0));
      }
      logo.style.marginBottom = dessous + "px";
      const r = etat.fond;
      fond.hidden = !r.on;
      fond.style.width = (r.w / L) * 100 + "%";
      fond.style.left = (r.x / L) * 100 + "%";
      fond.style.top = (r.t / H) * 100 + "%";
      fond.style.opacity = r.intensite;
      pivoter(fond, r.a);
    });
  };

  const dessinerReglages = () => {
    document.querySelectorAll("[data-ls-bascule]").forEach((b) => {
      const oui = etat[b.dataset.lsBascule].on;
      b.setAttribute("aria-checked", String(oui));
      b.style.backgroundColor = oui ? "var(--atlas-plein, #7d9a6d)" : "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent)";
      b.firstElementChild.style.transform = oui ? "translateX(20px)" : "none";
    });
    document.querySelectorAll("[data-ls-intensite]").forEach((r) => (r.hidden = !etat[r.dataset.lsIntensite].on));
    document.querySelectorAll("[data-ls-curseur]").forEach((c) => {
      const quoi = c.dataset.lsCurseur, v = curseurDeLOpacite(quoi, etat[quoi].intensite);
      if (Number(c.value) !== v) c.value = String(v);
      c.style.setProperty("--rempli", v + "%");
      c.setAttribute("aria-valuetext", Math.round(etat[quoi].intensite * 100) + " %");
    });
    document.querySelectorAll('[data-ls="remettre"]').forEach((b) => (b.hidden = estDuJour() || !etat.logos.length));
    document.querySelectorAll('[data-ls="ajouter-logo"]').forEach((b) => (b.hidden = etat.logos.length >= MAX_LOGOS));
    document.querySelectorAll('[data-ls="assez"]').forEach((p) => (p.hidden = etat.logos.length < MAX_LOGOS));
    // L'aide nomme ce que le doigt déplace (sauf quand elle dit qu'une image ne s'ouvre pas).
    if (aide && !aide.dataset.erreur)
      aide.textContent = arquer ? "Glissez vers le haut ou vers le bas pour arquer le texte." : "Glissez " + nomDe(etat.choisi) + ". Tirez son coin pour l'agrandir. Tournez-le à deux doigts.";
    // Le rail ne montre que ce qui est sur la page, dès qu'il y en a deux.
    const allumes = tous().filter((x) => etat[x].on);
    document.querySelectorAll('[data-ls="choix"]').forEach((c) => {
      c.hidden = allumes.length < 2;
    });
    document.querySelectorAll("[data-ls-choisir]").forEach((b) => {
      b.hidden = !etat[b.dataset.lsChoisir].on;
      b.setAttribute("aria-pressed", String(b.dataset.lsChoisir === etat.choisi));
    });
    document.querySelectorAll('[data-ls="image-fond"]').forEach((b) => (b.hidden = !etat.fond.on));
    document.querySelectorAll('[data-ls="fond-logo"]').forEach((b) => (b.hidden = !etat.fond.autre || !etat.logos.length));
    document.querySelectorAll("img[data-ls-image-fond]").forEach((i) => { if (i.getAttribute("src") !== etat.fond.src) i.src = etat.fond.src; });
    // Les outils du texte disent ce qu'il porte.
    const x = etat.texte;
    document.querySelectorAll('[data-ls="texte-reglages"]').forEach((r) => (r.hidden = !x.on));
    if (champ.value !== x.valeur) champ.value = x.valeur;
    // Le champ porte le style : sur la page, le texte fait 7 pixels, et elle
    // est hors de l'écran quand il touche un outil (sa remarque du 8 décembre :
    // *« le gras, l'italique, le souligné ne fonctionnent pas »*).
    Object.assign(champ.style, {
      fontFamily: pile(x.famille),
      fontWeight: x.gras ? "700" : "400",
      fontStyle: x.italique ? "italic" : "normal",
      textDecoration: x.souligne ? "underline" : "none",
      textAlign: ALIGNE[x.aligne],
      color: x.couleur,
    });
    champ.classList.toggle("surligne", !!x.surligne);
    // « Arquer » se montre dès que le texte est coché.
    const bouton = document.querySelector('[data-ls="arquer"]');
    bouton.hidden = !x.on;
    bouton.setAttribute("aria-pressed", String(arquer));
    const nom = document.querySelector('[data-ls="nom-police"]');
    nom.textContent = x.famille || "Celle d'aujourd'hui";
    nom.style.fontFamily = pile(x.famille);
    document.querySelector('[data-ls="nombre-taille"]').textContent = String(Math.round(x.taille * 2) / 2).replace(".", ",");
    document.querySelector('[data-ls="trait-couleur"]').style.background = x.couleur;
    document.querySelectorAll("[data-ls-outil]").forEach((b) => b.setAttribute("aria-pressed", String(!!x[b.dataset.lsOutil])));
    document.querySelectorAll("[data-ls-aligne]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lsAligne === x.aligne)));
    document.querySelectorAll("[data-ls-famille]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lsFamille === x.famille)));
    document.querySelectorAll("[data-ls-taille]").forEach((b) => b.setAttribute("aria-pressed", String(Math.abs(Number(b.dataset.lsTaille) - x.taille) < 0.05)));
    const nuancier = [...document.querySelectorAll("[data-ls-couleur]")];
    nuancier.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lsCouleur === x.couleur)));
    libre.closest(".ls-autre").classList.toggle("prise", !nuancier.some((b) => b.dataset.lsCouleur === x.couleur));
    if (libre.value !== x.couleur) libre.value = x.couleur;
  };

  // À plusieurs, chaque logo porte son numéro, celui du rail et des rangs.
  const numero = (c) => etat.logos.indexOf(c) + 1;
  const nomDe = (quoi) => (estLogo(quoi) ? (etat.logos.length > 1 ? "le logo " + numero(quoi) : "le logo") : { texte: "le texte", fond: "le fond" }[quoi]);
  const aide = document.querySelector('[data-ls="aide"]');
  const champ = document.querySelector('[data-ls="texte-valeur"]');
  // « Arquer » enfoncé, le doigt sur la page courbe le texte au lieu de le
  // déplacer : il voit l'arc se faire là où il est (sa remarque du 8 décembre
  // au soir : *« on le fait sans pouvoir voir ce qui se passe »*, le curseur
  // étant sous les outils, la page hors de l'écran).
  let arquer = false;
  const libre = document.querySelector('[data-ls="couleur-libre"]');
  // Ce qui dépend de la LISTE des logos (leurs prises sur la page, le rail,
  // leurs rangs, leurs lignes dans « Mon logo ») se refait quand elle change,
  // jamais pendant un geste : un curseur refait sous le doigt le lâcherait.
  let bati = null;
  const batir = () => {
    const cle = etat.logos.map((c) => c + " " + etat[c].src).join("|");
    if (cle === bati) return;
    bati = cle;
    const n = etat.logos.length;
    const image = (src) => { const i = document.createElement("img"); i.alt = ""; i.src = src; return i; };
    // Les prises, sous le texte : chacune au-dessus de la précédente.
    page.querySelectorAll("[data-ls-prise-logo]").forEach((e) => e.remove());
    for (const c of etat.logos) {
      const e = document.createElement("div");
      e.className = "ls-prise";
      e.dataset.ls = "prise-" + c;
      e.setAttribute("data-ls-prise-logo", "");
      e.tabIndex = 0;
      e.setAttribute("role", "button");
      e.setAttribute("aria-label", n > 1 ? "Le logo " + numero(c) : "Le logo en tête de page");
      e.appendChild(image(etat[c].src));
      q("prise-texte").before(e);
    }
    // Le rail : « Le logo » seul ; à plusieurs, chacun par sa vignette.
    const rail = document.querySelector('[data-ls="choix-logos"]');
    rail.textContent = "";
    for (const c of etat.logos) {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.lsChoisir = c;
      if (n > 1) { b.setAttribute("aria-label", "Logo " + numero(c)); b.appendChild(image(etat[c].src)); }
      else b.textContent = "Le logo";
      rail.appendChild(b);
    }
    // Les rangs : un interrupteur et sa visibilité par logo, avant « Un texte ».
    const rangs = document.querySelector(".ls-rangs"), avant = rangs.querySelector(".ls-rang-un-texte");
    rangs.querySelectorAll("[data-ls-rang-logo]").forEach((e) => e.remove());
    for (const c of etat.logos) {
      const lieu = n > 1 ? "Le logo " + numero(c) + " en tête de page" : "Le logo en tête de page";
      const g = document.createElement("template");
      g.innerHTML =
        '<div class="ls-rang' + (n > 1 ? " ls-rang-logo" : "") + '">' + (n > 1 ? '<span class="ls-vignette"></span>' : "") +
        "<span>" + (n > 1 ? "Logo " + numero(c) : "En tête de page") + "</span>" + remplir(INTERRUPTEUR, c, lieu) + "</div>" +
        remplir(CURSEUR, c, "Visibilité du " + lieu.slice(3));
      const vignette = g.content.querySelector(".ls-vignette");
      if (vignette) vignette.appendChild(image(etat[c].src));
      [...g.content.children].forEach((e) => { e.setAttribute("data-ls-rang-logo", ""); rangs.insertBefore(e, avant); });
    }
    // « Mon logo » : une ligne par logo, celle de l'appli recopiée.
    const liste = document.querySelector('[data-ls="logos-allure"]'), modele = document.querySelector('[data-ls="modele-logo"]');
    liste.textContent = "";
    for (const c of etat.logos) {
      const ligne = modele.content.firstElementChild.cloneNode(true);
      ligne.querySelector('[data-atlas="logo-case"] img').src = etat[c].src;
      const changer = ligne.querySelector("[data-ls-changer]"), retirer = ligne.querySelector("[data-ls-retirer]");
      changer.dataset.lsChanger = c;
      retirer.dataset.lsRetirer = c;
      // Le lecteur d'écran entend lequel.
      if (n > 1) { changer.setAttribute("aria-label", "Changer le logo " + numero(c)); retirer.setAttribute("aria-label", "Retirer le logo " + numero(c)); }
      liste.appendChild(ligne);
    }
  };
  const tout = () => {
    // Un autre choix, ou le texte éteint, relâche « Arquer ».
    if (etat.choisi !== "texte" || !etat.texte.on) arquer = false;
    batir(); dessinerPage(); dessinerFeuilles(); dessinerReglages();
  };
  new ResizeObserver(tout).observe(page);
  document.querySelectorAll('[data-atlas="allure-feuille"]').forEach((f) => new ResizeObserver(dessinerFeuilles).observe(f));

  // ── Les gestes : glisser, tirer le coin, ou pincer à deux doigts ──────────
  const doigts = new Map();
  let geste = null;
  const premierGeste = () => aide && aide.classList.add("parti");
  // Ce qui s'aimante, c'est la boîte qu'occupe le logo : tourné, c'est elle qui
  // touche la marge ou le bord.
  const aimanter = (quoi, r, k) => {
    guides = {};
    const seuil = 8 / k, b = boite(r);
    let dx = 0, dt = 0;
    if (Math.abs(b.x + b.w / 2 - L / 2) < seuil) { dx = L / 2 - b.w / 2 - b.x; guides.centre = true; }
    if (estLogo(quoi)) {
      // Des deux côtés de la marge : il va maintenant jusqu'au bord du papier.
      if (Math.abs(b.x - MARGE) < seuil) { dx = MARGE - b.x; guides.gauche = true; }
      if (Math.abs(DROITE - (b.x + b.w)) < seuil) { dx = DROITE - b.w - b.x; guides.droite = true; }
    } else if (Math.abs(b.t + b.h / 2 - H / 2) < seuil) { dt = H / 2 - b.h / 2 - b.t; guides.milieu = true; }
    // Le bord du papier attire aussi : c'est lui qu'il vise quand il le veut « vraiment sur les bords ».
    if (Math.abs(b.x) < seuil) dx = -b.x;
    if (Math.abs(b.x + b.w - L) < seuil) dx = L - b.w - b.x;
    if (Math.abs(b.t) < seuil) dt = -b.t;
    if (quoi === "fond" && Math.abs(b.t + b.h - H) < seuil) dt = H - b.h - b.t;
    return { ...r, x: r.x + dx, t: r.t + dt };
  };
  const borner = (quoi, r) => (estLogo(quoi) ? bornerTete(r) : quoi === "texte" ? bornerTexte(r) : bornerFond(r));
  const centre = (r) => Math.abs(r.x + r.w / 2 - L / 2) < 0.5;
  const grandir = (quoi, r0, voulue) => {
    // Un logo centré le reste quand il grandit ; sinon il grandit depuis son coin.
    // La taille se borne AVANT de placer : placé d'après la taille voulue, un
    // logo centré arrivé à son plafond se décentrait (vu en jouant la planche).
    // Tourné, il grandit depuis son coin opposé, tourné avec lui ; droit,
    // ce coin est celui d'en haut à gauche, comme avant.
    const w = borner(quoi, { ...r0, w: voulue }).w;
    const r = { ...r0, w, h: w / rapportDe(quoi, r0) };
    const m0 = centreDe(r0);
    let m;
    if (geste && geste.pince) m = m0;
    else if (centre(r0)) {
      const haut = boite(r0).t;
      m = { x: L / 2, y: haut + boite(r).h / 2 };
    } else {
      const d0 = tourner(-r0.w / 2, -r0.h / 2, r0.a), d = tourner(r.w / 2, r.h / 2, r0.a);
      m = { x: m0.x + d0.x + d.x, y: m0.y + d0.y + d.y };
    }
    r.x = m.x - w / 2;
    r.t = m.y - r.h / 2;
    return borner(quoi, r);
  };

  // Ce que le doigt prend, à la géométrie, dans cet ordre : le coin de ce qui
  // est choisi, puis le texte et le logo (posés au-dessus, le texte sur le
  // logo), puis le fond. Rien n'est caché par sa propre poignée. Un fond qui
  // couvre toute la page ne cache pas l'en-tête : c'est l'en-tête qui est dessus.
  const sousLeDoigt = (ev) => {
    const k = page.clientWidth / L, p = page.getBoundingClientRect();
    const x = (ev.clientX - p.left) / k, y = (ev.clientY - p.top) / k;
    // Dans l'image tournée : le doigt ramené dans son repère.
    const dans = (r, m) => {
      if (!r.on) return false;
      const c = centreDe(r), l = tourner(x - c.x, y - c.y, -r.a);
      return Math.abs(l.x) <= r.w / 2 + m && Math.abs(l.y) <= r.h / 2 + m;
    };
    const choisi = etat[etat.choisi];
    // Le coin : la poignée est à cheval sur l'angle. Dehors, 24 pixels autour ;
    // dedans, un tiers du petit côté au plus, pour qu'il reste de quoi glisser.
    const coin = coinVisible(choisi, k);
    const auCoin = Math.hypot(x - coin.x, y - coin.y) * k;
    if (choisi.on && auCoin < (dans(choisi, 0) ? Math.min(14, (Math.min(choisi.w, choisi.h) * k) / 3) : 24)) return { quoi: etat.choisi, coin: true };
    // Le logo et le texte se touchent sur 44 pixels au moins (le logo en fait
    // 33) ; ce que le doigt couvre vraiment passe avant ce qu'il frôle.
    const marge = (r) => Math.max(12, (44 - Math.min(r.w, r.h) * k) / 2) / k;
    // Le texte d'abord, puis les logos du dernier posé au premier.
    const dessus = ["texte", ...[...etat.logos].reverse()];
    for (const quoi of dessus) if (dans(etat[quoi], 0)) return { quoi };
    for (const quoi of dessus) if (dans(etat[quoi], marge(etat[quoi]))) return { quoi };
    if (dans(etat.fond, 0)) return { quoi: "fond" };
    return null;
  };
  // Un appui sans glisser CHOISIT ce qu'il touche ; un doigt qui glisse
  // déplace ce qui est choisi, d'où qu'il parte.
  const SEUIL_DU_GLISSER = 6;
  // Ce que le doigt parcourt, en pixels, pour aller du texte droit à l'arc le
  // plus fort ; près du droit, l'arc s'y aimante.
  const COURSE_DE_L_ARC = 140, AIMANT_DE_L_ARC = 4;
  // En arquant, un doigt ou deux : c'est leur milieu qui monte ou descend.
  const milieuDesDoigts = () => {
    const ds = [...doigts.values()];
    return { x: ds.reduce((s, d) => s + d.x, 0) / ds.length, y: ds.reduce((s, d) => s + d.y, 0) / ds.length };
  };
  const repartirDeLArc = () => { const m = milieuDesDoigts(); Object.assign(geste, { x: m.x, y: m.y, a0: etat.texte.arc }); };
  page.addEventListener("pointerdown", (ev) => {
    doigts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const quoi = etat.choisi;
    if (!etat[quoi].on) return;
    if (arquer && geste && geste.arc) {
      // Un second doigt se pose : l'arc repart de là où il en est.
      repartirDeLArc();
      geste.glisse = true;
    } else if (arquer && doigts.size === 1) {
      const prise = sousLeDoigt(ev);
      geste = { quoi, arc: true, x: ev.clientX, y: ev.clientY, a0: etat.texte.arc, touche: prise && !prise.coin ? prise.quoi : null, glisse: false };
    } else if (doigts.size === 2) {
      const [a, b] = [...doigts.values()];
      geste = { quoi, pince: true, ecart: Math.hypot(a.x - b.x, a.y - b.y), angle: Math.atan2(b.y - a.y, b.x - a.x), r0: { ...etat[quoi] } };
    } else if (doigts.size === 1) {
      const prise = sousLeDoigt(ev);
      const coin = !!(prise && prise.coin);
      geste = { quoi, coin, x: ev.clientX, y: ev.clientY, r0: { ...etat[quoi] }, touche: prise && !coin ? prise.quoi : null, glisse: false };
    } else return;
    page.setPointerCapture(ev.pointerId);
    ev.preventDefault();
    premierGeste();
    tout();
  });
  page.addEventListener("pointermove", (ev) => {
    if (!doigts.has(ev.pointerId)) return;
    doigts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (!geste) return;
    const k = page.clientWidth / L;
    const { quoi, r0 } = geste;
    if (geste.arc) {
      // Le doigt qui monte bombe le texte vers le haut ; qui descend, le creuse.
      const m = milieuDesDoigts();
      if (!geste.glisse && Math.hypot(m.x - geste.x, m.y - geste.y) < SEUIL_DU_GLISSER) return;
      geste.glisse = true;
      let v = Math.round(borne(geste.a0 - ((m.y - geste.y) * 100) / COURSE_DE_L_ARC, -100, 100));
      if (Math.abs(v) <= AIMANT_DE_L_ARC) v = 0;
      if (v !== etat.texte.arc) restyler({ arc: v }, "milieu");
    } else if (geste.pince && doigts.size >= 2) {
      const [a, b] = [...doigts.values()];
      // Les deux doigts qui pivotent font tourner le logo d'autant.
      const tour = (Math.atan2(b.y - a.y, b.x - a.x) - geste.angle) / RAD;
      etat[quoi] = grandir(quoi, { ...r0, a: aimanterAngle(r0.a + tour) }, (r0.w * Math.hypot(a.x - b.x, a.y - b.y)) / geste.ecart);
      guides = {};
    } else if (geste.coin) {
      // Le doigt lu dans le repère du logo tourné.
      const d = tourner((ev.clientX - geste.x) / k, (ev.clientY - geste.y) / k, -r0.a);
      etat[quoi] = grandir(quoi, r0, r0.w + (d.x + d.y * rapportDe(quoi, r0)) / (centre(r0) ? 1 : 2));
      guides = {};
    } else if (!geste.pince) {
      if (!geste.glisse && Math.hypot(ev.clientX - geste.x, ev.clientY - geste.y) < SEUIL_DU_GLISSER) return;
      geste.glisse = true;
      const r = borner(quoi, { ...r0, x: r0.x + (ev.clientX - geste.x) / k, t: r0.t + (ev.clientY - geste.y) / k });
      etat[quoi] = borner(quoi, aimanter(quoi, r, k));
    }
    tout();
  });
  const lacher = (ev) => {
    doigts.delete(ev.pointerId);
    // Un appui qui n'a pas glissé : ce qu'il touchait devient le choisi.
    if (ev.type === "pointerup" && geste && !geste.pince && !geste.coin && !geste.glisse && geste.touche) etat.choisi = geste.touche;
    // Un des deux doigts se lève en arquant : l'arc repart du doigt qui reste.
    if (geste && geste.arc && doigts.size > 0) { repartirDeLArc(); return; }
    if (doigts.size === 0 || (geste && geste.pince)) { geste = null; guides = {}; tout(); }
  };
  page.addEventListener("pointerup", lacher);
  page.addEventListener("pointercancel", lacher);

  // Au clavier : les flèches déplacent, plus et moins font grandir, les
  // crochets font tourner de cinq degrés.
  page.addEventListener("keydown", (ev) => {
    const prise = ev.target.closest(".ls-prise");
    if (!prise) return;
    const quoi = prise.dataset.ls.slice("prise-".length);
    const pas = ev.shiftKey ? 10 : 2, r = { ...etat[quoi] };
    const fleches = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] };
    if (arquer && quoi === "texte" && (ev.key === "ArrowUp" || ev.key === "ArrowDown")) restyler({ arc: borne(r.arc + (ev.key === "ArrowUp" ? 5 : -5), -100, 100) }, "milieu");
    else if (fleches[ev.key]) { r.x += fleches[ev.key][0]; r.t += fleches[ev.key][1]; etat[quoi] = borner(quoi, r); }
    else if (ev.key === "+" || ev.key === "=") etat[quoi] = grandir(quoi, r, r.w * 1.06);
    else if (ev.key === "-") etat[quoi] = grandir(quoi, r, r.w / 1.06);
    else if (ev.key === "[" || ev.key === "]") etat[quoi] = borner(quoi, { ...r, a: aimanterAngle(r.a + (ev.key === "]" ? 5 : -5)) });
    else return;
    ev.preventDefault();
    etat.choisi = quoi;
    premierGeste();
    tout();
  });

  // Une autre image pour le fond : même largeur, même centre, son propre
  // rapport. Elle est prise sur son téléphone et reste dans la page : rien ne
  // part nulle part.
  const fichier = document.querySelector('[data-ls="fichier-fond"]');
  const prendreLImage = (src, autre) => {
    const im = new Image();
    im.onload = () => {
      if (aide) delete aide.dataset.erreur;
      const r = etat.fond, rapport = im.naturalWidth / im.naturalHeight;
      const cx = r.x + r.w / 2, cy = r.t + r.h / 2, w = r.w, h = w / rapport;
      etat.fond = bornerFond({ ...r, src, rapport, autre, w, h, x: cx - w / 2, t: cy - h / 2 });
      etat.choisi = "fond";
      tout();
    };
    im.onerror = () => { if (aide) { aide.dataset.erreur = "oui"; aide.textContent = "Cette image ne s'ouvre pas. Essayez un PNG ou un JPEG."; aide.classList.remove("parti"); } };
    im.src = src;
  };
  fichier.addEventListener("change", () => {
    const f = fichier.files && fichier.files[0];
    fichier.value = "";
    if (f) prendreLImage(URL.createObjectURL(f), true);
  });

  // Un logo de plus, ou une autre image pour l'un des siens : prise sur son
  // téléphone, elle reste dans la page.
  const fichierLogo = document.createElement("input");
  fichierLogo.type = "file";
  fichierLogo.accept = "image/png,image/jpeg";
  fichierLogo.hidden = true;
  document.body.appendChild(fichierLogo);
  const aideLogo = document.querySelector('[data-ls="aide-logo"]'), AIDE_LOGO = aideLogo ? aideLogo.textContent : "";
  let pour = null;
  // Le nouveau se pose à droite du dernier logo allumé, du même haut et à la
  // hauteur du devis ; s'il ne tient plus avant la marge, contre elle.
  const placeDUnNouveau = (src, rapport) => {
    const allumes = etat.logos.filter((c) => etat[c].on);
    if (!allumes.length) return logoDuJour(src, rapport);
    const b = boite(etat[allumes[allumes.length - 1]]), h = G.tete.h, w = h * rapport;
    return { on: true, a: 0, intensite: 1, src, rapport, h, w, x: Math.max(MARGE, Math.min(b.x + b.w + 12, DROITE - w)), t: b.t };
  };
  const prendreUnLogo = (src, cle) => {
    const im = new Image();
    im.onload = () => {
      if (aideLogo) aideLogo.textContent = AIDE_LOGO;
      const rapport = im.naturalWidth / im.naturalHeight;
      if (cle && etat[cle]) {
        // Changé, il garde sa place et sa hauteur ; sa largeur suit l'image.
        const r = etat[cle];
        etat[cle] = bornerTete({ ...r, src, rapport, w: r.h * rapport });
        etat.choisi = cle;
      } else if (etat.logos.length < MAX_LOGOS) {
        const c = nouvelleCle();
        etat[c] = bornerTete(placeDUnNouveau(src, rapport));
        etat.logos.push(c);
        etat.choisi = c;
      }
      tout();
    };
    im.onerror = () => { if (aideLogo) aideLogo.textContent = "Cette image ne s'ouvre pas. Essayez un PNG ou un JPEG."; };
    im.src = src;
  };
  fichierLogo.addEventListener("change", () => {
    const f = fichierLogo.files && fichierLogo.files[0];
    fichierLogo.value = "";
    if (f) prendreUnLogo(URL.createObjectURL(f), pour);
  });
  // Retiré, il quitte la page et « Mon logo » ; le doigt passe à ce qui reste.
  const retirerLeLogo = (c) => {
    etat.logos = etat.logos.filter((x) => x !== c);
    delete etat[c];
    if (etat.choisi === c) etat.choisi = tous().find((x) => etat[x].on) || etat.logos[0] || "texte";
  };

  // ── Le texte : ce qui change l'écrit garde son ancre ─────────────────────
  // Le bord qu'il suit (gauche, milieu ou droite), en haut, tourné avec lui :
  // un mot ajouté allonge la ligne de ce côté-là, sans faire sauter la boîte.
  // L'arc, lui, se courbe autour du milieu de la boîte.
  const ancre = (r, mode) => tourner({ gauche: -r.w / 2, centre: 0, droite: r.w / 2, milieu: 0 }[mode], mode === "milieu" ? 0 : -r.h / 2, r.a);
  const restyler = (change, ancrage) => {
    const r0 = etat.texte, r = { ...r0, ...change }, mode = ancrage || r0.aligne;
    r.u = mesurer(r);
    r.w = r.u.w * r.taille;
    r.h = r.u.h * r.taille;
    const c0 = centreDe(r0), d0 = ancre(r0, mode), d = ancre(r, mode);
    r.x = c0.x + d0.x - d.x - r.w / 2;
    r.t = c0.y + d0.y - d.y - r.h / 2;
    etat.texte = bornerTexte(r);
  };
  // Ce qu'il change à la main, il le voit cerné d'or.
  const ecrire = (change, ancrage) => { restyler(change, ancrage); etat.choisi = "texte"; };
  // Une police se charge la première fois qu'on la prend : la boîte se
  // remesure quand elle arrive (ou quand elle n'arrive pas, sur la police
  // de secours, qui est alors celle qu'on voit).
  const remesurer = () => { restyler({}); tout(); };
  const charger = (r) => { if (r.famille && document.fonts) document.fonts.load((r.gras ? "700 " : "400 ") + ECHELLE + 'px "' + r.famille + '"').then(remesurer, remesurer); };
  champ.addEventListener("input", () => { ecrire({ valeur: champ.value }); tout(); });
  libre.addEventListener("input", () => { etat.texte.couleur = libre.value; etat.choisi = "texte"; tout(); });

  // La police, la taille et la couleur se déroulent sous leur bouton.
  const fermerMenus = () => {
    document.querySelectorAll("[data-ls-liste]").forEach((l) => (l.hidden = true));
    document.querySelectorAll("[data-ls-menu]").forEach((b) => b.setAttribute("aria-expanded", "false"));
  };
  const ouvrirMenu = (bouton) => {
    const liste = document.querySelector('[data-ls-liste="' + bouton.dataset.lsMenu + '"]'), ouverte = !liste.hidden;
    fermerMenus();
    if (ouverte) return;
    liste.hidden = false;
    bouton.setAttribute("aria-expanded", "true");
    liste.style.top = bouton.offsetTop + bouton.offsetHeight + 4 + "px";
    liste.style.left = Math.max(0, Math.min(bouton.offsetLeft, liste.parentElement.clientWidth - liste.offsetWidth)) + "px";
    // Ce qui est pris se montre au milieu de la liste.
    const pris = liste.querySelector('.ls-ligne[aria-pressed="true"]');
    if (pris) liste.scrollTop = pris.offsetTop - liste.clientHeight / 2 + pris.offsetHeight / 2;
  };
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") fermerMenus(); });

  // Les réglages : pris ici, avant le script de la planche.
  document.addEventListener("click", (ev) => {
    const bascule = ev.target.closest("[data-ls-bascule]");
    const remettre = ev.target.closest('[data-ls="remettre"]');
    const changer = ev.target.closest('[data-ls="changer-fond"]');
    const fondLogo = ev.target.closest('[data-ls="fond-logo"]');
    const choisir = ev.target.closest("[data-ls-choisir]");
    const menu = ev.target.closest("[data-ls-menu]");
    const ecriture = ev.target.closest("[data-ls-outil]");
    const aligne = ev.target.closest("[data-ls-aligne]");
    const famille = ev.target.closest("[data-ls-famille]");
    const taille = ev.target.closest("[data-ls-taille]");
    const couleur = ev.target.closest("[data-ls-couleur]");
    const arquerB = ev.target.closest('[data-ls="arquer"]');
    const ajouter = ev.target.closest('[data-ls="ajouter-logo"]');
    const changerLogo = ev.target.closest("[data-ls-changer]");
    const retirer = ev.target.closest("[data-ls-retirer]");
    // Un appui ailleurs referme ce qui est déroulé.
    if (!ev.target.closest(".ls-flottant, [data-ls-menu]")) fermerMenus();
    if (!bascule && !remettre && !changer && !fondLogo && !choisir && !menu && !ecriture && !aligne && !famille && !taille && !couleur && !arquerB && !ajouter && !changerLogo && !retirer) return;
    ev.stopPropagation();
    ev.preventDefault();
    if (ajouter || changerLogo) { pour = changerLogo ? changerLogo.dataset.lsChanger : null; fichierLogo.click(); return; }
    if (retirer) { retirerLeLogo(retirer.dataset.lsRetirer); tout(); return; }
    if (menu) { ouvrirMenu(menu); return; }
    if (arquerB) {
      arquer = !arquer;
      if (arquer) {
        etat.choisi = "texte";
        // L'aide revient dire le geste, même partie après le premier.
        if (aide) { delete aide.dataset.erreur; aide.classList.remove("parti"); }
        // Le bouton vit sous la page, le geste se fait dessus : elle remonte
        // sous ses yeux, pour qu'il voie l'arc se faire. Calée en haut : au
        // milieu, l'aide qui dit le geste passait sous la barre du bas.
        const doux = !matchMedia("(prefers-reduced-motion: reduce)").matches;
        page.style.scrollMarginTop = "8px";
        page.scrollIntoView({ behavior: doux ? "smooth" : "auto", block: "start" });
      }
      tout();
      return;
    }
    if (ecriture) { const c = ecriture.dataset.lsOutil; ecrire({ [c]: !etat.texte[c] }); charger(etat.texte); tout(); return; }
    if (aligne) { ecrire({ aligne: aligne.dataset.lsAligne }); tout(); return; }
    if (famille) { ecrire({ famille: famille.dataset.lsFamille }); charger(etat.texte); fermerMenus(); tout(); return; }
    if (taille) { ecrire({ taille: Number(taille.dataset.lsTaille) }); fermerMenus(); tout(); return; }
    if (couleur) { etat.texte.couleur = couleur.dataset.lsCouleur; etat.choisi = "texte"; fermerMenus(); tout(); return; }
    if (choisir) { etat.choisi = choisir.dataset.lsChoisir; tout(); return; }
    if (changer) { fichier.click(); return; }
    if (fondLogo) { prendreLImage(etat.logos.length ? etat[etat.logos[0]].src : LOGO, false); return; }
    if (bascule) {
      const quoi = bascule.dataset.lsBascule;
      etat[quoi].on = !etat[quoi].on;
      // Allumé, il est pris sous le doigt ; éteint, le doigt passe à ce qui reste.
      if (etat[quoi].on) { if (quoi === "texte") restyler({}); etat.choisi = quoi; }
      else if (etat.choisi === quoi) etat.choisi = tous().find((x) => etat[x].on) || quoi;
    } else {
      // Revenir au devis d'aujourd'hui éteint le texte, sans effacer ce qu'il
      // a écrit, et les autres logos, sans les retirer.
      etat = neuf(styleDuTexte(etat.texte), etat.logos.map((c) => ({ ...etat[c], cle: c })));
      if (aide) { delete aide.dataset.erreur; aide.classList.remove("parti"); }
    }
    tout();
  }, true);
  // Pris au document : les curseurs des logos naissent avec eux.
  document.addEventListener("input", (ev) => {
    const c = ev.target.closest && ev.target.closest("[data-ls-curseur]");
    if (!c) return;
    etat[c.dataset.lsCurseur].intensite = opaciteDuCurseur(c.dataset.lsCurseur, Number(c.value));
    tout();
  });
  tout();
  if (document.fonts) document.fonts.ready.then(remesurer);
})();
`;

const taille = await composer({
  css,
  etats: [
    { nom: "allure", corps: ecran },
    { nom: "placer", corps: ecran },
  ],
  etapes: [
    { va: "allure", mot: "L'allure de mes devis" },
    { va: "placer", mot: "Placer mon logo" },
  ],
  titre: "Le logo à sa place",
  surtitre: "Le devis et la facture",
  retouches,
  donnees: {
    page: enDonnees(`${D}/sans-logo.png`),
    geometrie: GEOMETRIE,
    style: STYLE,
    interrupteurs: {
      texte: interrupteur("texte", "Un texte", false),
      fond: interrupteur("fond", "Le fond de page", false),
    },
    reglagesTexte: REGLAGES_TEXTE,
    curseurFond: curseur("fond", "Visibilité du fond de page"),
    // Du texte, pas une fonction : les données passent dans la page.
    imageFond: { allure: imageDuFond("pb-3"), placer: imageDuFond("ls-rang ls-rang-image") },
  },
  scriptEnPlus: scriptEnPlus(enDonnees(`${D}/logo.png`)),
  sortie: SORTIE,
});
console.log(`${SORTIE} : ${Math.round(taille / 1024)} Ko`);

// ── Au repos, la planche retombe sur le vrai devis d'aujourd'hui ────────────
// La page de la planche, logo à sa place d'aujourd'hui, contre `avec-logo.pdf`
// rendu par la fabrique : même logo, même nom poussé, même trait.
const nav = await lancer();
const vue = await (await nav.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await vue.goto(`file://${process.cwd()}/${SORTIE}`);
await vue.click('[data-va="placer"]');
await vue.waitForTimeout(300);
const mesure = await vue.evaluate(() => {
  const page = document.querySelector('[data-ls="page"]');
  const k = page.clientWidth / 595.28;
  const pt = (el) => { const r = el.getBoundingClientRect(), p = page.getBoundingClientRect(); return { x: (r.left - p.left) / k, t: (r.top - p.top) / k, w: r.width / k, h: r.height / k }; };
  return { tete: pt(page.querySelector('[data-ls="prise-logo1"]')), gauche: pt(page.querySelector('[data-ls="gauche"]')), corps: pt(page.querySelector('[data-ls="corps"]')) };
});
await nav.close();
const ecart = (a, b) => Math.abs(a - b);
const T = GEOMETRIE.tete;
// Ce que la fabrique a fait du nom et du trait quand le logo est là : lu dans
// SA trace, jamais recalculé ici avec la règle qu'on prétend vérifier.
const nom = (tr) => H - tr.textes.find((t) => t.page === 1 && t.taille === 22).y;
const traitDe = (tr) => H - tr.traits.find((t) => t.page === 1 && t.epaisseur === 1.6).y;
const nomPousse = nom(avec) - nom(trace);
const corpsPousse = traitDe(avec) - traitDe(trace);
const fautes = [
  ecart(mesure.tete.x, T.x) > 0.3 && `logo x ${mesure.tete.x} au lieu de ${T.x}`,
  ecart(mesure.tete.t, T.t) > 0.3 && `logo haut ${mesure.tete.t} au lieu de ${T.t}`,
  ecart(mesure.gauche.t, nomPousse) > 0.3 && `nom poussé de ${mesure.gauche.t} au lieu de ${nomPousse}`,
  ecart(mesure.corps.t - GEOMETRIE.coupe, corpsPousse) > 0.3 && `corps poussé de ${mesure.corps.t - GEOMETRIE.coupe} au lieu de ${corpsPousse}`,
].filter(Boolean);
if (fautes.length) throw new Error(`La planche ne retombe pas sur le devis d'aujourd'hui : ${fautes.join(" ; ")}`);
console.log("Au repos : la page retombe sur le devis d'aujourd'hui (logo, nom et corps, au point près).");
