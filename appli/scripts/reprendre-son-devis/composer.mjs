// Compose la planche « Reprendre son devis » (sa demande du 26 décembre 2026)
// sur les VRAIS écrans figés par `figer.mjs` : « L'allure de mes devis » et
// « Placer mon logo », et sur les vraies pages que l'appli compose.
//
// Sa demande, mot pour mot : *« je prends en photo ou je donne ce PDF du devis
// d'Aqua Plus dans l'application. Il me propose deux options. Soit il reprend
// seulement les logos, la phrase, et on garde la forme que l'application
// propose comme devis. Soit, si c'est en mode tableau, on lui propose un
// tableau avec les lignes et les colonnes qu'il peut déplacer à la main pour
// les agrandir ou les rapetissir. Les intitulés des colonnes qu'il peut
// modifier en cliquant dessus et en les réécrivant si jamais l'IA s'est
// trompée. Et ensuite il valide […] Et après pour tous ces devis ça sera sous
// cette forme là. Ou alors il décide de conserver notre forme et par exemple
// de pas mettre sa phrase en verte, là il la supprime, ou de la déplacer »*.
//
// Ce qui s'ajoute aux vrais écrans, et rien d'autre :
//   · « Lu » : le devis donné, ce que la lecture y trouve encadré, et les deux
//     choix (le second seulement si le devis a un tableau en cases) ;
//   · « Forme Cause » : le vrai « Placer mon logo », la phrase posée par la
//     lecture avec sa police, sa couleur et sa place. Sous les lignes, cette
//     place n'existe pas encore (`bornerTexte` garde le texte dans l'en-tête) :
//     la planche l'y descend, c'est le changement proposé ;
//   · « Son tableau » : un écran neuf, la page de son client dans le tableau
//     en cases de l'appli, le même pour tous (sa décision du 26 décembre : « un
//     tableau est un tableau ») ; les cases du haut, les lignes et les totaux
//     s'élargissent et se rapetissent de la même façon.
//
// Usage : node appli/scripts/reprendre-son-devis/composer.mjs <dossier> <sortie.html>
import { readFileSync, writeFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { lancer } from "../../../scripts/planche-figee/figer.mjs";

const [D, SORTIE] = process.argv.slice(2);
const lire = (n) => JSON.parse(readFileSync(`${D}/${n}.json`, "utf8"));
const aujourdhui = lire("aujourdhui");
const placerCases = lire("placer-cases");
const placerAutre = lire("placer-sans-cases");
const cadres = lire("cadres");
const enDonnees = (f) => `data:image/png;base64,${readFileSync(`${D}/${f}`).toString("base64")}`;

// La phrase verte, à la place que la planche propose sur la page de l'appli :
// en bas, au-dessus du numéro de page, comme sur son devis où elle tient au-
// dessus des coordonnées. En points de la page, comptés depuis le haut.
const PHRASE = { texte: "Le jardin qui pousse, l’eau qui suit", t: 758, couleur: "#1f7a3a", taille: 14 };

// Ce que la lecture rend d'un devis en cases (sa demande du 27 décembre :
// « comprendre qu'il y a 6 lignes et 4 colonnes ») : ses quatre parties, et pour
// chacune ses colonnes, l'intitulé écrit et sa largeur, mesurés sur la page
// donnée (`cadres.json`). Chaque intitulé se range sous une donnée de l'appli
// par son nom ; ce qui ne se range sous rien (« Remise », « REFERENCE »,
// « Code ») reste une case vide : l'appli n'a rien à y mettre.
const RANGER = {
  cases: [[/num/i, "numero"], [/date/i, "date"], [/valid/i, "validite"], [/objet|titre/i, "titre"]],
  lignes: [[/^r[ée]f/i, "reference"], [/d[ée]sign/i, "designation"], [/qt|quantit/i, "quantite"], [/px|prix|p\.\s?u/i, "pu"], [/montant|total ht/i, "montant"], [/tva/i, "tva"], [/ttc/i, "ttc"], [/unit/i, "unite"]],
  tva: [[/base/i, "base"], [/taux/i, "taux"], [/tva|montant/i, "montant"]],
  totaux: [[/net|ttc/i, "ttc"], [/tva/i, "tva"], [/acompte/i, "acompte"], [/ht/i, "ht"]],
};
const colonnesLues = cadres["devis-en-cases"].colonnes;
const LU = Object.fromEntries(
  Object.entries({ cases: colonnesLues.cases, lignes: colonnesLues.tableau, tva: colonnesLues.tva, totaux: colonnesLues.totaux }).map(([partie, cols]) => [
    partie,
    cols.map(([titre, l]) => ({ titre, d: RANGER[partie].find(([nom]) => nom.test(titre))?.[1] ?? null, l })),
  ])
);
// Une lecture se trompe : « Montant HT » rendu « Montant H », pour le geste qui
// le réécrit (son exemple : « prix hors » au lieu de « prix hors taxe »).
LU.lignes.find((c) => c.titre === "Montant HT").titre = "Montant H";

// Les phrases lues, une par place de « Placer mon logo » : leur texte, leur
// style rendu dans les polices de l'appli, leur place (centrée : x se mesure
// quand la page se montre).
const enPoints = (quoi, doc) => cadres[doc][quoi];
const PHRASES = {
  "placer-cases": [{ texte: PHRASE.texte, famille: "Archivo Narrow", taille: PHRASE.taille, couleur: PHRASE.couleur, italique: false, gras: false, centree: true, x: null, t: PHRASE.t, visible: true }],
  "placer-tableau": [{ texte: PHRASE.texte, famille: "Archivo Narrow", taille: PHRASE.taille, couleur: PHRASE.couleur, italique: false, gras: false, centree: true, x: null, t: enPoints("phrase", "devis-en-cases")[1], visible: true }],
  "placer-autre": [
    { texte: "Des jardins qui durent, saison après saison", famille: "Lora", taille: 13, couleur: "#2456a6", italique: true, gras: false, centree: false, x: enPoints("phrase", "devis-sans-cases")[0], t: enPoints("phrase", "devis-sans-cases")[1], visible: true },
    { texte: "Merci de votre confiance", famille: "Lora", taille: 12, couleur: "#2456a6", italique: false, gras: true, centree: true, x: null, t: enPoints("phrase-2", "devis-sans-cases")[1], visible: true },
  ],
};

// La page que son client recevrait, phrase comprise : la page composée par
// l'appli (`devis-cases-1.png`, sans texte), la phrase posée dessus.
{
  const nav = await lancer();
  const page = await (await nav.newContext({ viewport: { width: 595, height: 842 }, deviceScaleFactor: 2 })).newPage();
  const police = readFileSync(new URL("../../polices/archivo-narrow-400.woff2", import.meta.url)).toString("base64");
  await page.setContent(
    `<style>@font-face{font-family:Etroite;src:url(data:font/woff2;base64,${police})}body{margin:0}` +
      `div{position:absolute;left:0;right:0;top:${PHRASE.t}px;text-align:center;font:${PHRASE.taille}px Etroite;color:${PHRASE.couleur}}</style>` +
      `<img src="${enDonnees("devis-cases-1.png")}" style="display:block;width:595px;height:842px"><div>${PHRASE.texte}</div>`
  );
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${D}/devis-cases-1-phrase.png` });
  await nav.close();
}

const VUE = (image, legende, bouton = "") => `
<main class="planche-vue">
<figure><figcaption>${legende}</figcaption><img alt="${legende}" src="${image}"></figure>
${bouton}
</main>`;
const DONNER = (va) => `<button type="button" class="rp-plein" data-va="${va}" data-dit="Vous le donnez à l’appli.">Le donner à l’appli</button>`;

// Ce que la lecture trouve, encadré sur le devis donné (`cadres.json`,
// mesurés sur la page même par `photographier.mjs`).
const NOMS = { logo: () => "Logo", phrase: () => "Phrase", "phrase-2": () => "Phrase", cases: (n) => `${n} cases`, tableau: (n) => `${n} colonnes`, tva: () => "TVA par taux", totaux: (n) => `${n} totaux` };
// Chaque cadre dit son nom du côté où la page est libre.
const ENCADRE = (image, trouves, quoi) => `
<figure class="rp-donne">
  <img alt="Le devis donné" src="${image}">
  ${quoi
    .map(([nom, cote]) => {
      const [g, h, d, b] = trouves[nom];
      const m = 5;
      const pct = (v, total) => `${((v / total) * 100).toFixed(2)}%`;
      return `<span class="rp-cadre" data-cote="${cote}" style="left:${pct(g - m, 595)};top:${pct(h - m, 842)};width:${pct(d - g + 2 * m, 595)};height:${pct(b - h + 2 * m, 842)}"><b>${NOMS[nom](trouves.colonnes?.[nom]?.length)}</b></span>`;
    })
    .join("")}
</figure>`;
const CHOIX = (va, vignette, titre, sous, dit) => `
<button type="button" class="rp-carte" data-va="${va}" data-dit="${dit}">
  ${vignette.startsWith("<") ? vignette : `<img alt="" src="${vignette}">`}
  <span><b>${titre}</b><small>${sous}</small></span>
</button>`;

const LU_CASES = `
<div class="rp-ecran">
  ${ENCADRE(enDonnees("devis-en-cases.png"), cadres["devis-en-cases"], [["logo", "gauche"], ["cases", "droite"], ["tableau", "bas"], ["tva", "haut"], ["totaux", "haut"], ["phrase", "gauche"]])}
  <div class="rp-choix">
    ${CHOIX("placer-cases", enDonnees("devis-cases-1-phrase.png"), "Garder la forme Cause", "Votre logo et votre phrase dessus.", "Votre logo et votre phrase, à leur place.")}
    ${CHOIX("tableau", '<span class="rp-vignette"><span class="rp-feuille"><span class="rp-page" data-rp-page-mini></span></span></span>', "Un tableau en cases", "Vos colonnes, à vos mesures.", "Le tableau de l’appli, avec vos colonnes.")}
  </div>
</div>`;
const LU_AUTRE = `
<div class="rp-ecran">
  ${ENCADRE(enDonnees("devis-sans-cases.png"), cadres["devis-sans-cases"], [["logo", "droite"], ["phrase", "droite"], ["phrase-2", "gauche"]])}
  <div class="rp-choix">
    ${CHOIX("placer-autre", enDonnees("devis-sans-cases-1.png"), "Garder la forme Cause", "Votre logo et vos deux phrases dessus.", "Votre logo et vos phrases, à leur place.")}
  </div>
</div>`;

// Le tableau en cases et la page qui en sort : remplis par le script de la
// planche (`SCRIPT`), qui tient les mesures.
const TABLEAU = `
<div class="rp-ecran" data-rp-editeur>
  <div class="rp-feuille"><div class="rp-page" data-rp-page></div></div>
  <div class="rp-segments">
    <button type="button" data-rp-choisir="cases">Cases</button>
    <button type="button" data-rp-choisir="lignes">Lignes</button>
    <button type="button" data-rp-choisir="tva">TVA</button>
    <button type="button" data-rp-choisir="totaux">Totaux</button>
  </div>
  <p class="rp-aide">Touchez un intitulé pour le réécrire. Tirez un trait pour élargir, la barre pour la hauteur.</p>
  <div class="rp-defile"><div class="rp-bande" data-rp-bande></div></div>
  <button type="button" class="rp-ajouter" data-rp-ajouter>Ajouter une colonne</button>
  <button type="button" class="rp-ajouter rp-retirer" data-rp-retirer-partie hidden>Retirer la case TVA</button>
  <button type="button" class="rp-plein" data-va="devis-b" data-dit="Tous vos devis prennent cette forme.">Valider le devis</button>
  <button type="button" class="rp-contour" data-va="placer-tableau" data-dit="Votre logo et votre phrase, sur cette forme.">Placer le logo et les phrases</button>
  <button type="button" class="rp-lien" data-va="placer-cases" data-dit="Vos devis gardent la forme Cause.">Garder la forme Cause</button>
  <div class="rp-voile" data-rp-voile hidden>
    <div class="rp-tiroir" role="dialog" aria-label="L’intitulé">
      <b class="rp-tiroir-titre" data-rp-feuille-titre>La colonne</b>
      <label class="rp-etiquette">L’intitulé<input data-rp-titre maxlength="32" autocomplete="off" enterkeyhint="done"></label>
      <button type="button" class="rp-remettre" data-rp-remettre hidden></button>
      <p class="rp-etiquette">Ce qu’elle montre</p>
      <div class="rp-pastilles" data-rp-donnees></div>
      <button type="button" class="rp-plein" data-rp-ok>OK</button>
      <button type="button" class="rp-lien rp-retirer" data-rp-retirer>Retirer la colonne</button>
    </div>
  </div>
</div>`;
// Ce que reçoit son client : la page de « Placer mon logo » telle que le doigt
// l'a laissée, recopiée au moment de valider (`planche.js`).
const COPIE = (source, legende) => `
<main class="planche-vue">
<figure><figcaption>${legende}</figcaption><div class="rp-copie" data-rp-copie="${source}"></div></figure>
</main>`;
const DEVIS_B = `
<div class="rp-ecran">
  <div class="rp-feuille"><div class="rp-page" data-rp-page-finale></div></div>
  <p class="rp-aide">Tous vos prochains devis auront cette forme.</p>
  <button type="button" class="rp-contour" data-va="aujourdhui" data-dit="Vos devis reprennent la forme Cause, votre logo et votre phrase gardés.">Revenir à la forme Cause</button>
</div>`;

const STYLE = `
<style>
.planche-vue { min-height: 100vh; padding: 22px 16px 40px; background: var(--atlas-cream, #f5f3ee); color: var(--atlas-ink, #1c1c1a); }
.planche-vue figure { margin: 0; }
.planche-vue figcaption { margin: 0 6px 10px; font-size: 15px; color: var(--atlas-inkSoft, #4a4a44); }
.planche-vue figure > img, .rp-donne img, .rp-feuille { display: block; width: 100%; height: auto; border-radius: 2px;
  box-shadow: 0 1px 2px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 12%, transparent), 0 8px 24px -12px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 30%, transparent); }
.planche-vue .rp-plein { margin-top: 18px; }
.rp-ecran { padding: 14px 22px calc(var(--atlas-barre, 51px) + 60px); }
.rp-donne { position: relative; margin: 0; }
.rp-cadre { position: absolute; border-radius: 3px; box-shadow: 0 0 0 2px var(--atlas-or, #B98B47); background: color-mix(in srgb, var(--atlas-or, #B98B47) 8%, transparent); }
.rp-cadre b { position: absolute; left: -2px; bottom: 100%; margin-bottom: 3px; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 600;
  background: var(--atlas-or, #B98B47); color: var(--atlas-card, #faf9f5); white-space: nowrap; }
.rp-choix { display: grid; gap: 10px; margin-top: 18px; }
.rp-carte { display: flex; align-items: center; gap: 14px; width: 100%; padding: 10px 16px 10px 10px; border: 0; border-radius: 18px; text-align: left; font: inherit;
  background: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)); cursor: pointer; }
.rp-carte img { flex: none; width: 62px; height: 88px; object-fit: cover; object-position: top; border-radius: 3px; box-shadow: 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)); }
.rp-carte b { display: block; font-size: 17px; font-weight: 600; }
.rp-carte small { display: block; margin-top: 3px; font-size: 14px; color: var(--atlas-inkSoft, #4a4a44); }
.rp-plein, .rp-contour, .rp-lien { display: block; width: 100%; min-height: 52px; margin-top: 12px; border: 0; border-radius: 999px; font: inherit; font-size: 16px; font-weight: 600; cursor: pointer; }
.rp-plein { background: var(--atlas-plein, #7d9a6d); color: var(--atlas-card, #faf9f5); }
.rp-contour { background: transparent; color: var(--atlas-or, #B98B47); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--atlas-or, #B98B47) 70%, transparent); }
.rp-lien { background: transparent; color: var(--atlas-ink, #1c1c1a); }
.rp-aide { margin: 12px 2px 0; font-size: 14px; line-height: 1.45; color: var(--atlas-inkSoft, #4a4a44); }
.rp-feuille { position: relative; aspect-ratio: 595 / 842; overflow: hidden; background: var(--atlas-card, #faf9f5); }
.rp-page { position: absolute; left: 0; top: 0; width: 595px; height: 842px; transform-origin: 0 0; transform: scale(var(--s, 0.58)); background: #fff; color: #111;
  font-family: Arial, Helvetica, sans-serif; }
.rp-defile { margin-top: 4px; overflow-x: auto; padding: 10px 0 8px; -webkit-overflow-scrolling: touch; }
.rp-bande { position: relative; background: var(--atlas-card, #faf9f5); border-radius: 10px; box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)); }
.rp-bande table { table-layout: fixed; border-collapse: collapse; }
.rp-bande th { height: 50px; padding: 0 6px; border-right: 1px solid var(--atlas-ink, #1c1c1a); border-bottom: 1px solid var(--atlas-ink, #1c1c1a);
  font-size: 13px; font-weight: 600; line-height: 1.15; text-align: center; overflow: hidden; cursor: pointer; }
.rp-bande th span { display: block; overflow: hidden; text-overflow: ellipsis; }
.rp-bande th:last-child, .rp-bande td:last-child { border-right: 0; }
.rp-bande td { padding: 0 6px; border-right: 1px solid var(--atlas-ink, #1c1c1a); font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rp-trait { position: absolute; top: 0; bottom: 0; width: 34px; margin-left: -17px; cursor: col-resize; touch-action: none; }
.rp-trait::after { content: ""; position: absolute; left: 50%; top: -7px; width: 16px; height: 16px; margin-left: -8px; border-radius: 50%;
  background: var(--atlas-card, #faf9f5); box-shadow: inset 0 0 0 2px var(--atlas-or, #B98B47); }
.rp-trait.tire::before { content: ""; position: absolute; left: 50%; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--atlas-or, #B98B47); }
.rp-hauteur { position: absolute; left: 0; right: 0; height: 30px; margin-top: -15px; cursor: row-resize; touch-action: none; }
.rp-hauteur::after { content: ""; position: absolute; left: 50%; top: 50%; width: 36px; height: 6px; margin: -3px 0 0 -18px; border-radius: 3px;
  background: var(--atlas-or, #B98B47); }
/* La page de son client, dans le tableau en cases de l'appli. */
.rp-p { position: absolute; }
.rp-p-titre { font-size: 25px; font-weight: 700; }
.rp-p-client { font-size: 8.5px; line-height: 1.7; }
.rp-p-client b { display: block; }
.rp-page table { border-collapse: collapse; table-layout: fixed; font-size: 7.6px; }
.rp-p-cases th, .rp-p-totaux th, .rp-p-tva th { border: 1px solid #111; height: 16px; font-size: 7.4px; font-weight: 700; padding: 0 3px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.rp-p-cases td { border: 1px solid #111; text-align: center; font-size: 8.5px; font-weight: 700; overflow: hidden; white-space: nowrap; }
.rp-p-lignes th { border: 1px solid #111; height: 22px; font-weight: 700; font-size: 7.4px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; padding: 0 3px; }
.rp-p-lignes td { border-left: 1px solid #111; border-right: 1px solid #111; padding: 0 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rp-p-lignes tr:last-child td { border-bottom: 1px solid #111; }
.rp-page .n { text-align: right; }
.rp-page .c { text-align: center; }
.rp-p-tva td { border: 1px solid #111; padding: 0 4px; font-size: 7.6px; white-space: nowrap; overflow: hidden; }
.rp-p-totaux td { border: 1px solid #111; text-align: center; font-weight: 700; font-size: 9px; overflow: hidden; white-space: nowrap; }
.rp-p-notes { font-size: 7.4px; line-height: 1.5; }
.rp-p-notes b { display: block; margin-top: 6px; font-size: 7px; letter-spacing: .08em; }
.rp-p-signature { border: 1px dashed #bbb; }
.rp-p-sous-signature { font-size: 6.6px; text-align: center; color: #333; }
.rp-p-phrase { white-space: nowrap; line-height: 1.15; }
.rp-p-pied { left: 0; right: 0; text-align: center; color: ${PHRASE.couleur}; font-weight: 700; line-height: 1.35; }
.rp-segments { display: flex; gap: 2px; margin-top: 14px; padding: 3px; border-radius: 999px; background: color-mix(in srgb, var(--atlas-ink, #1c1c1a) 7%, transparent); }
.rp-segments button { flex: 1; min-height: 44px; border: 0; border-radius: 999px; background: transparent; font: inherit; font-size: 15px; color: var(--atlas-inkSoft, #4a4a44); cursor: pointer; }
.rp-segments button[aria-pressed="true"] { background: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 0 0 1.5px var(--atlas-or, #B98B47); }
.rp-page .rp-choisie { outline: 3px solid var(--atlas-or, #B98B47); outline-offset: 4px; }
.rp-carte .rp-vignette { flex: none; display: block; width: 62px; border-radius: 3px; overflow: hidden; box-shadow: 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)); }
.rp-vignette .rp-feuille { box-shadow: none; }
/* Placer mon logo : ce que le doigt a pris. */
[data-rp-pris] { box-shadow: 0 0 0 1.5px var(--atlas-or, #B98B47); }
/* Ce que la lecture a trouvé : le nom du côté libre. */
.rp-cadre[data-cote="bas"] b { bottom: auto; top: 100%; margin: 3px 0 0; }
.rp-cadre[data-cote="gauche"] b { left: auto; bottom: auto; right: 100%; top: 50%; transform: translateY(-50%); margin: 0 6px 0 0; }
.rp-cadre[data-cote="droite"] b { bottom: auto; left: 100%; top: 50%; transform: translateY(-50%); margin: 0 0 0 6px; }
/* Les phrases sur la page de Placer, et leurs lignes dans la carte. */
.rp-phrase { position: absolute; white-space: nowrap; line-height: 1.15; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
.rp-mot { min-width: 0; flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; cursor: pointer; }
.rp-ligne-choisie .rp-mot { text-decoration: underline 2px var(--atlas-or, #B98B47); text-underline-offset: 5px; }
.rp-ajout-rangee { display: flex; align-items: center; min-height: 56px; box-shadow: inset 0 1px 0 var(--atlas-lineSoft, rgba(28,28,26,0.07)); }
.rp-ajouter-texte, .rp-ajouter { min-height: 44px; padding: 0; border: 0; background: transparent; font: inherit; font-size: 16px; font-weight: 600; color: var(--atlas-or, #B98B47); cursor: pointer; }
.rp-ajouter { display: block; margin: 2px 0 4px; }
/* La page en cases sous les pièces de Placer, et la copie qu'en reçoit son client. */
.rp-feuille.rp-sous-placer { position: absolute; inset: 0; width: 100%; height: 100%; box-shadow: none; border-radius: 0; }
.rp-copie { position: relative; width: 100%; overflow: hidden; background: #fff; border-radius: 2px;
  box-shadow: 0 1px 2px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 12%, transparent), 0 8px 24px -12px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 30%, transparent); }
.rp-copie > * { position: absolute; left: 0; top: 0; }
/* Le tableau : ce qui se touche, ce qui reste vide. */
.rp-bande th span { text-decoration: underline dotted color-mix(in srgb, var(--atlas-ink, #1c1c1a) 45%, transparent); text-underline-offset: 3px; }
.rp-bande td.vide { background: repeating-linear-gradient(135deg, transparent 0 6px, color-mix(in srgb, var(--atlas-ink, #1c1c1a) 8%, transparent) 6px 7px); }
.rp-page th { cursor: pointer; }
/* La feuille d'un intitulé. */
.rp-voile { position: fixed; inset: 0; z-index: 1000; background: color-mix(in srgb, var(--atlas-ink, #1c1c1a) 16%, transparent); }
.rp-page th.rp-ouverte { background: color-mix(in srgb, var(--atlas-or, #B98B47) 35%, transparent); }
.rp-voile[hidden] { display: none; }
.rp-tiroir { position: absolute; left: 0; right: 0; bottom: 0; max-width: 560px; margin: 0 auto; padding: 18px 20px calc(18px + env(safe-area-inset-bottom));
  border-radius: 22px 22px 0 0; background: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a); }
.rp-tiroir-titre { display: block; font-size: 18px; font-weight: 600; }
.rp-etiquette { display: block; margin: 14px 0 6px; font-size: 14px; color: var(--atlas-inkSoft, #4a4a44); }
.rp-etiquette input { display: block; width: 100%; box-sizing: border-box; min-height: 48px; margin-top: 6px; padding: 0 14px; border: 0; border-radius: 12px; font: inherit; font-size: 17px;
  background: var(--atlas-cream, #f5f3ee); color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 0 0 1.5px var(--atlas-or, #B98B47); outline: none; }
.rp-remettre { min-height: 40px; margin-top: 4px; padding: 0; border: 0; background: transparent; font: inherit; font-size: 15px; color: var(--atlas-or, #B98B47); cursor: pointer; }
.rp-remettre[hidden] { display: none; }
.rp-pastilles { display: flex; flex-wrap: wrap; gap: 8px; }
.rp-pastilles button { min-height: 40px; padding: 0 14px; border: 0; border-radius: 999px; font: inherit; font-size: 15px; cursor: pointer;
  background: transparent; color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)); }
.rp-pastilles button small { margin-left: 6px; font-size: 13px; color: var(--atlas-inkSoft, #4a4a44); }
.rp-pastilles button[aria-pressed="true"] { background: var(--atlas-plein, #7d9a6d); color: var(--atlas-card, #faf9f5); box-shadow: none; }
.rp-pastilles button[aria-pressed="true"] small { color: inherit; }
.rp-tiroir .rp-plein { margin-top: 18px; }
.rp-retirer { color: var(--atlas-rust, #a0522d); }
.rp-ajouter[hidden] { display: none; }
.rp-bande.retiree { opacity: 0.35; pointer-events: none; }
/* La poignée du vrai « Placer mon logo » : un rond d'or au coin de la pièce prise. */
.rp-poignee { position: absolute; z-index: 2; width: 36px; height: 36px; margin: -18px 0 0 -18px; cursor: nwse-resize; touch-action: none; }
.rp-poignee::after { content: ""; position: absolute; left: 10px; top: 10px; width: 16px; height: 16px; border-radius: 50%; background: var(--atlas-card, #faf9f5);
  box-shadow: inset 0 0 0 2px var(--atlas-or, #B98B47), 0 1px 3px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 25%, transparent); }
</style>`;

// Le script de la planche : déplacer le logo et les phrases, les garder ou les
// retirer, et l'éditeur du tableau.
const SCRIPT = readFileSync(new URL("./planche.js", import.meta.url), "utf8");

const taille = await composer({
  css: placerCases.css,
  titre: "Reprendre son devis",
  surtitre: "L'allure de mes devis",
  etats: [
    { nom: "donne-cases", corps: { ...aujourdhui.corps, html: VUE(enDonnees("devis-en-cases.png"), "Son devis, en cases, comme celui d’Aqua Plus. Inventé.", DONNER("aujourdhui")) } },
    { nom: "aujourdhui", corps: aujourdhui.corps },
    { nom: "lu-cases", corps: aujourdhui.corps },
    { nom: "placer-cases", corps: placerCases.corps },
    { nom: "devis-a", etape: "placer-cases", corps: { ...aujourdhui.corps, html: COPIE("placer-cases", "Ce que reçoit son client, page 1.") } },
    { nom: "tableau", corps: aujourdhui.corps },
    { nom: "placer-tableau", etape: "tableau", corps: placerCases.corps },
    { nom: "devis-b", etape: "tableau", corps: aujourdhui.corps },
    { nom: "donne-autre", corps: { ...aujourdhui.corps, html: VUE(enDonnees("devis-sans-cases.png"), "Un autre devis : deux phrases en bleu, en haut et en bas, et pas de cases. Inventé.", DONNER("aujourdhui-autre")) } },
    { nom: "aujourdhui-autre", etape: "donne-autre", corps: aujourdhui.corps },
    { nom: "lu-autre", etape: "donne-autre", corps: aujourdhui.corps },
    { nom: "placer-autre", etape: "donne-autre", corps: placerAutre.corps },
    { nom: "devis-autre", etape: "donne-autre", corps: { ...aujourdhui.corps, html: COPIE("placer-autre", "Ce que reçoit son client, page 1.") } },
  ],
  etapes: [
    { va: "donne-cases", mot: "Son devis" },
    { va: "aujourdhui", mot: "L'appli" },
    { va: "lu-cases", mot: "Lu" },
    { va: "placer-cases", mot: "Forme Cause" },
    { va: "tableau", mot: "Son tableau" },
    { va: "donne-autre", mot: "Un autre devis" },
  ],
  donnees: {
    luCases: LU_CASES,
    luAutre: LU_AUTRE,
    tableau: TABLEAU,
    devisB: DEVIS_B,
    logoDuTableau: cadres["devis-en-cases"].logo,
  },
  retouches: (etat, donnees) => {
    // Les polices de l'écran vivent déjà dans la feuille, en ligne ; la copie
    // que l'écran pose dans son corps vise le serveur (`/api/polices/`).
    document.querySelectorAll("[data-planche] style").forEach((n) => {
      if (n.textContent.includes("/api/polices/")) n.remove();
    });

    // Ce qui existe déjà le dit, au lieu de se taire.
    for (const nom of ["aujourdhui", "aujourdhui-autre", "placer-cases", "placer-autre", "placer-tableau"]) {
      etat(nom)
        .querySelectorAll('button, a, input[type="range"], [role="button"]')
        .forEach((n) => n.setAttribute("data-dit", "Déjà dans l’appli, la planche n’y touche pas."));
    }

    // L'APPLI : « Photographier mon devis » mène à la lecture.
    for (const [nom, lu] of [["aujourdhui", "lu-cases"], ["aujourdhui-autre", "lu-autre"]]) {
      const b = etat(nom).querySelector('[data-atlas="photo-devis"]');
      b.dataset.va = lu;
      b.dataset.dit = "Lecture du devis.";
    }

    // Un écran neuf, sur la tête et la barre des vrais : son titre, sa flèche,
    // et son contenu à la place de celui de l'allure.
    const ecranNeuf = (nom, titre, html, retour) => {
      const e = etat(nom);
      e.querySelector("h1").textContent = titre;
      const contenu = e.querySelector("header").nextElementSibling;
      const neuf = document.createElement("div");
      neuf.innerHTML = html;
      contenu.replaceWith(neuf);
      const fleche = e.querySelector('a[aria-label="Retour"]');
      fleche.dataset.va = retour;
      fleche.removeAttribute("data-dit");
      e.querySelector('button[aria-label^="Ouvrir l"]')?.setAttribute("data-dit", "Déjà dans l’appli, la planche n’y touche pas.");
    };
    ecranNeuf("lu-cases", "Votre devis", donnees.luCases, "aujourdhui");
    ecranNeuf("lu-autre", "Votre devis", donnees.luAutre, "aujourdhui-autre");
    ecranNeuf("tableau", "Votre tableau", donnees.tableau, "lu-cases");
    ecranNeuf("devis-b", "Votre devis", donnees.devisB, "tableau");

    // PLACER MON LOGO : la flèche revient d'où l'on vient, « Valider le devis »
    // montre ce que reçoit son client. Le cadre figé du texte part : le doigt
    // pose le sien, et les phrases se posent en texte (`planche.js`).
    for (const [nom, retour, devis, dit] of [
      ["placer-cases", "lu-cases", "devis-a", "Vos devis porteront votre logo et votre phrase."],
      ["placer-autre", "lu-autre", "devis-autre", "Vos devis porteront votre logo et vos phrases."],
      ["placer-tableau", "tableau", "devis-b", "Tous vos devis prennent cette forme."],
    ]) {
      const e = etat(nom);
      const fleche = e.querySelector('a[aria-label="Retour"]');
      fleche.dataset.va = retour;
      delete fleche.dataset.dit;
      const valider = [...e.querySelectorAll("button")].find((b) => b.textContent.trim() === "Valider le devis");
      valider.dataset.va = devis;
      valider.dataset.dit = dit;
      e.querySelectorAll('[data-atlas="placer-cadre"], [data-atlas="placer-poignee"], [data-atlas="placer-angle"]').forEach((n) => n.remove());
      const page = e.querySelector('[data-atlas="placer-page"]');
      page.querySelectorAll('[data-atlas="placer-texte"], [data-atlas="placer-logo"]').forEach((n) => n.removeAttribute("data-dit"));
      for (const b of ["bascule-placer-texte", "bascule-placer-fond", "placer-choisir-1", "placer-choisir-texte"]) e.querySelector(`[data-atlas="${b}"]`)?.removeAttribute("data-dit");
    }

    // PLACER SUR LA FORME TABLEAU : la page en cases de l'appli sous les pièces,
    // à la place de la page composée ; le logo où la lecture l'a trouvé.
    const page = etat("placer-tableau").querySelector('[data-atlas="placer-page"]');
    const k = parseFloat(page.style.height) / 841.89;
    [...page.children].filter((n) => !n.dataset.atlas).forEach((n) => n.remove());
    const sous = document.createElement("div");
    sous.className = "rp-feuille rp-sous-placer";
    sous.innerHTML = '<div class="rp-page" data-rp-page-placer></div>';
    page.prepend(sous);
    const logo = page.querySelector('[data-atlas="placer-logo"]');
    const [g, h, d] = donnees.logoDuTableau;
    const proportion = parseFloat(logo.style.height) / parseFloat(logo.style.width);
    Object.assign(logo.style, { left: g * k + "px", top: h * k + "px", width: (d - g) * k + "px", height: (d - g) * proportion * k + "px" });
  },
  scriptEnPlus: `const RP = ${JSON.stringify({ logo: enDonnees("logo-demo.png"), phrases: PHRASES, lu: LU })};\n${SCRIPT}`,
  sortie: SORTIE,
});

const html = readFileSync(SORTIE, "utf8").replace("</head>", `${STYLE}</head>`);
writeFileSync(SORTIE, html);
console.log(`${SORTIE} : ${Math.round(html.length / 1024)} Ko (composé ${Math.round(taille / 1024)} Ko)`);
