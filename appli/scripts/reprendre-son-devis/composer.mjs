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
//   · « Son tableau » : un écran neuf, la page de son client dans la forme de
//     son ancien devis, avec les données de l'appli ; les traits se tirent, les
//     titres se touchent.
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
const NOMS = { logo: "Logo", phrase: "Phrase", tableau: "Tableau" };
const ENCADRE = (image, trouves) => `
<figure class="rp-donne">
  <img alt="Le devis donné" src="${image}">
  ${Object.entries(trouves)
    .map(([quoi, [g, h, d, b]]) => {
      const m = 5;
      const pct = (v, total) => `${((v / total) * 100).toFixed(2)}%`;
      return `<span class="rp-cadre" style="left:${pct(g - m, 595)};top:${pct(h - m, 842)};width:${pct(d - g + 2 * m, 595)};height:${pct(b - h + 2 * m, 842)}"><b>${NOMS[quoi]}</b></span>`;
    })
    .join("")}
</figure>`;
const CHOIX = (va, vignette, titre, sous, dit) => `
<button type="button" class="rp-carte" data-va="${va}" data-dit="${dit}">
  <img alt="" src="${vignette}">
  <span><b>${titre}</b><small>${sous}</small></span>
</button>`;

const LU_CASES = `
<div class="rp-ecran">
  ${ENCADRE(enDonnees("devis-en-cases.png"), cadres["devis-en-cases"])}
  <div class="rp-choix">
    ${CHOIX("placer-cases", enDonnees("devis-cases-1-phrase.png"), "Garder la forme Cause", "Votre logo et votre phrase dessus.", "Votre logo et votre phrase, à leur place.")}
    ${CHOIX("tableau", enDonnees("devis-en-cases.png"), "Reprendre votre tableau", "Vos colonnes et vos cases.", "Vos colonnes, avec les lignes de l’appli.")}
  </div>
</div>`;
const LU_AUTRE = `
<div class="rp-ecran">
  ${ENCADRE(enDonnees("devis-sans-cases.png"), cadres["devis-sans-cases"])}
  <div class="rp-choix">
    ${CHOIX("placer-autre", enDonnees("devis-sans-cases-1.png"), "Garder la forme Cause", "Votre logo et votre phrase dessus.", "Votre logo et votre phrase, à leur place.")}
  </div>
</div>`;

// L'éditeur du tableau et la page qui en sort : remplis par le script de la
// planche (`SCRIPT`), qui tient les colonnes.
const TABLEAU = `
<div class="rp-ecran" data-rp-editeur>
  <div class="rp-feuille"><div class="rp-page" data-rp-page></div></div>
  <p class="rp-aide">Tirez un trait pour élargir une colonne. Touchez un titre pour le changer.</p>
  <div class="rp-defile"><div class="rp-bande" data-rp-bande></div></div>
  <button type="button" class="rp-contour rp-ajouter" data-rp-ajouter>Ajouter une colonne</button>
  <button type="button" class="rp-plein" data-va="devis-b" data-dit="Tous vos devis prennent cette forme.">Valider le devis</button>
  <button type="button" class="rp-lien" data-va="placer-cases" data-dit="Vos devis gardent la forme Cause.">Garder la forme Cause</button>
  <div class="rp-voile" data-rp-voile hidden>
    <div class="rp-feuille-bas" role="dialog" aria-label="La colonne">
      <p class="rp-feuille-titre">La colonne</p>
      <input class="rp-champ" data-rp-titre aria-label="Son titre" maxlength="30">
      <p class="rp-feuille-sous">Ce qu’elle montre</p>
      <div class="rp-pastilles" data-rp-donnees></div>
      <div class="rp-gestes">
        <button type="button" class="rp-retirer" data-rp-retirer>Retirer la colonne</button>
        <button type="button" class="rp-plein rp-ok" data-rp-ok>OK</button>
      </div>
    </div>
  </div>
</div>`;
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
.planche-vue img, .rp-donne img, .rp-feuille { display: block; width: 100%; height: auto; border-radius: 2px;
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
.rp-ajouter { min-height: 44px; margin-top: 10px; font-size: 15px; }
.rp-aide { margin: 12px 2px 0; font-size: 14px; line-height: 1.45; color: var(--atlas-inkSoft, #4a4a44); }
.rp-feuille { position: relative; aspect-ratio: 595 / 842; overflow: hidden; background: var(--atlas-card, #faf9f5); }
.rp-page { position: absolute; left: 0; top: 0; width: 595px; height: 842px; transform-origin: 0 0; transform: scale(var(--s, 0.58)); background: #fff; color: #111;
  font-family: Arial, Helvetica, sans-serif; }
.rp-defile { margin-top: 12px; overflow-x: auto; padding-bottom: 6px; -webkit-overflow-scrolling: touch; }
.rp-bande { position: relative; background: var(--atlas-card, #faf9f5); border-radius: 10px; box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)); }
.rp-bande table { table-layout: fixed; border-collapse: collapse; }
.rp-bande th { height: 50px; padding: 0 6px; border-right: 1px solid var(--atlas-ink, #1c1c1a); border-bottom: 1px solid var(--atlas-ink, #1c1c1a);
  font-size: 13px; font-weight: 600; line-height: 1.15; text-align: center; overflow: hidden; cursor: pointer; }
.rp-bande th span { display: block; overflow: hidden; text-overflow: ellipsis; }
.rp-bande th:last-child, .rp-bande td:last-child { border-right: 0; }
.rp-bande td { padding: 0 6px; border-right: 1px solid var(--atlas-ink, #1c1c1a); font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rp-bande td.vide { background: repeating-linear-gradient(-45deg, transparent 0 5px, color-mix(in srgb, var(--atlas-ink, #1c1c1a) 7%, transparent) 5px 6px); }
.rp-trait { position: absolute; top: 0; bottom: 0; width: 34px; margin-left: -17px; cursor: col-resize; touch-action: none; }
.rp-trait::after { content: ""; position: absolute; left: 50%; top: -7px; width: 16px; height: 16px; margin-left: -8px; border-radius: 50%;
  background: var(--atlas-card, #faf9f5); box-shadow: inset 0 0 0 2px var(--atlas-or, #B98B47); }
.rp-trait.tire::before { content: ""; position: absolute; left: 50%; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--atlas-or, #B98B47); }
.rp-hauteur { position: absolute; left: 0; right: 0; height: 30px; margin-top: -15px; cursor: row-resize; touch-action: none; }
.rp-hauteur::after { content: ""; position: absolute; left: 50%; top: 50%; width: 36px; height: 6px; margin: -3px 0 0 -18px; border-radius: 3px;
  background: var(--atlas-or, #B98B47); }
.rp-voile { position: fixed; inset: 0; z-index: 60; display: flex; align-items: flex-end; background: color-mix(in srgb, var(--atlas-ink, #1c1c1a) 35%, transparent); }
.rp-voile[hidden] { display: none; }
.rp-feuille-bas { width: 100%; max-width: 448px; margin: 0 auto; padding: 22px 22px calc(26px + env(safe-area-inset-bottom)); border-radius: 22px 22px 0 0;
  background: var(--atlas-cream, #f5f3ee); color: var(--atlas-ink, #1c1c1a); }
.rp-feuille-titre { margin: 0 0 12px; font-family: var(--font-display); font-size: 24px; }
.rp-feuille-sous { margin: 18px 0 8px; font-size: 14px; color: var(--atlas-inkSoft, #4a4a44); }
.rp-champ { width: 100%; min-height: 50px; padding: 0 14px; border: 0; border-radius: 12px; font: inherit; font-size: 17px;
  background: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 0 0 1.5px var(--atlas-or, #B98B47); }
.rp-pastilles { display: flex; flex-wrap: wrap; gap: 6px; }
.rp-pastilles button { min-height: 40px; padding: 0 13px; border: 0; border-radius: 999px; font: inherit; font-size: 14.5px; cursor: pointer;
  background: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)); }
.rp-pastilles button[aria-pressed="true"] { background: var(--atlas-ink, #1c1c1a); color: var(--atlas-cream, #f5f3ee); box-shadow: none; }
.rp-pastilles small { margin-left: 6px; font-size: 12px; opacity: 0.65; }
.rp-gestes { display: flex; align-items: center; gap: 10px; margin-top: 20px; }
.rp-gestes .rp-ok { margin: 0; flex: 1; }
.rp-retirer { min-height: 52px; padding: 0 14px; border: 0; background: transparent; font: inherit; font-size: 15.5px; font-weight: 600; color: var(--atlas-alerte, #a1442f); cursor: pointer; }
/* La page de son client, dans la forme de son ancien devis. */
.rp-p { position: absolute; }
.rp-p-titre { font-size: 25px; font-weight: 700; }
.rp-p-euros { font: 700 8px "Courier New", monospace; }
.rp-p-client { font-size: 8.5px; line-height: 1.7; }
.rp-p-client b { display: block; }
.rp-page table { border-collapse: collapse; table-layout: fixed; font-size: 7.6px; }
.rp-p-cases td { border: 1px solid #111; text-align: center; height: 20px; }
.rp-p-cases tr:first-child td { font-weight: 700; font-size: 7.4px; }
.rp-p-lignes th { border: 1px solid #111; height: 22px; font-size: 7.4px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; padding: 0 3px; }
.rp-p-lignes td { border-left: 1px solid #111; border-right: 1px solid #111; padding: 0 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rp-p-lignes tr:last-child td { border-bottom: 1px solid #111; }
.rp-page .n { text-align: right; }
.rp-page .c { text-align: center; }
.rp-p-tva th { text-align: left; font-size: 7.4px; padding: 6px 4px; border-top: 1px solid #111; }
.rp-p-tva td { padding: 2px 4px; font-size: 7px; }
.rp-p-tva tr.total td { border-top: 1px solid #111; border-bottom: 1px solid #111; padding: 6px 4px; font-weight: 700; }
.rp-p-totaux { outline: 1px solid #111; outline-offset: 2px; }
.rp-p-totaux th, .rp-p-totaux td { border: 1px solid #111; font-size: 7.4px; padding: 6px 4px; }
.rp-p-totaux td { height: 24px; vertical-align: top; text-align: center; font-weight: 700; font-size: 9px; }
.rp-p-notes { font-size: 7.4px; line-height: 1.5; }
.rp-p-notes b { display: block; margin-top: 6px; font-size: 7px; letter-spacing: .08em; }
.rp-p-signature { border: 1px dashed #bbb; }
.rp-p-sous-signature { font-size: 6.6px; text-align: center; color: #333; }
.rp-p-phrase { left: 0; right: 0; text-align: center; font: ${PHRASE.taille}px "Archivo Narrow", Arial, sans-serif; color: ${PHRASE.couleur}; }
.rp-p-pied { left: 0; right: 0; text-align: center; color: ${PHRASE.couleur}; font-weight: 700; line-height: 1.35; }
/* Placer mon logo : ce que le doigt a pris. */
[data-rp-pris] { box-shadow: 0 0 0 1.5px var(--atlas-or, #B98B47); }
</style>`;

// Le script de la planche : déplacer le logo et la phrase, les interrupteurs,
// et l'éditeur du tableau. Chaque geste qu'il prend s'arrête ici : le script
// commun dirait sinon « Dans l'appli : ouvre… ».
const SCRIPT = `
(() => {
  const arreter = (ev) => { ev.preventDefault(); ev.stopPropagation(); };

  // ── PLACER MON LOGO ─────────────────────────────────────────────────────
  document.querySelectorAll('[data-planche^="placer"]').forEach((ecran) => {
    const page = ecran.querySelector('[data-atlas="placer-page"]');
    const k = parseFloat(page.style.height) / 841.89;
    const pieces = [...page.querySelectorAll('[data-atlas="placer-texte"], [data-atlas="placer-logo"]')];
    const prendre = (el) => pieces.forEach((p) => p.toggleAttribute("data-rp-pris", p === el));
    pieces.forEach((el) => {
      el.addEventListener("pointerdown", (ev) => {
        arreter(ev);
        prendre(el);
        const x0 = ev.clientX, y0 = ev.clientY, g0 = parseFloat(el.style.left), h0 = parseFloat(el.style.top);
        const bouger = (e) => { el.style.left = g0 + e.clientX - x0 + "px"; el.style.top = h0 + e.clientY - y0 + "px"; };
        const lacher = () => { removeEventListener("pointermove", bouger); removeEventListener("pointerup", lacher); };
        addEventListener("pointermove", bouger);
        addEventListener("pointerup", lacher);
      });
    });

    // Les interrupteurs : l'allumé et l'éteint, recopiés des vrais.
    const basculer = (bouton, oui) => {
      bouton.setAttribute("aria-checked", String(oui));
      bouton.style.backgroundColor = oui ? "var(--atlas-plein, #7d9a6d)" : "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent)";
      bouton.firstElementChild.style.transform = oui ? "translateX(20px)" : "none";
    };
    const texte = page.querySelector('[data-atlas="placer-texte"]');
    const outils = ecran.querySelector('[data-atlas="placer-texte-valeur"]')?.closest(".flex-col");
    const arquer = ecran.querySelector('[data-atlas="placer-arquer"]');
    const surTexte = ecran.querySelector('[data-atlas="bascule-placer-texte"]');
    surTexte?.addEventListener("click", (ev) => {
      arreter(ev);
      const oui = surTexte.getAttribute("aria-checked") !== "true";
      basculer(surTexte, oui);
      [texte, outils, arquer].forEach((n) => n && (n.hidden = !oui));
      if (texte) texte.style.display = oui ? "" : "none";
    });
    const surFond = ecran.querySelector('[data-atlas="bascule-placer-fond"]');
    let fond = null;
    surFond?.addEventListener("click", (ev) => {
      const oui = surFond.getAttribute("aria-checked") !== "true";
      basculer(surFond, oui);
      // Allumé, le script commun dit ce qu'est le filigrane (son minuteur à
      // lui, que le geste suivant remplace) ; éteint, rien à dire.
      if (oui) surFond.dataset.dit = "Le filigrane : votre logo en grand, pâle, derrière les lignes. Votre devis n’en avait pas.";
      else arreter(ev);
      if (oui) {
        const logo = page.querySelector('[data-atlas="placer-logo"] img');
        const w = 360, h = w / 1.6;
        fond = document.createElement("img");
        fond.src = logo.src;
        fond.alt = "";
        Object.assign(fond.style, { position: "absolute", left: ((595.28 - w) / 2) * k + "px", top: (440 - h / 2) * k + "px", width: w * k + "px", height: h * k + "px", opacity: "0.12", pointerEvents: "none" });
        page.prepend(fond);
      } else {
        fond?.remove();
        fond = null;
      }
    });
  });

  // ── SON TABLEAU ─────────────────────────────────────────────────────────
  const editeur = document.querySelector("[data-rp-editeur]");
  if (!editeur) return;
  const DONNEES = [
    ["designation", "La désignation"], ["quantite", "La quantité"], ["unite", "L’unité"], ["pu", "Le prix unitaire HT"],
    ["remise", "La remise", true], ["montant", "Le montant HT"], ["tva", "Le taux de TVA"], ["ttc", "Le montant TTC"], ["reference", "La référence", true],
  ];
  const NUMERIQUES = ["quantite", "pu", "montant", "ttc"];
  const CENTREES = ["remise", "tva", "unite"];
  // Les lignes du devis de la démo, telles que l'appli les compose
  // (\`devis-cases-1.png\`). L'appli n'a ni référence ni remise par ligne :
  // ces deux colonnes restent vides, et l'éditeur le montre.
  const LIGNES = [
    { designation: "Main d’œuvre, 2 hommes × 2 jours", quantite: "1,00", unite: "u", pu: "1 120,00", montant: "1 120,00", tva: "20 %", ttc: "1 344,00" },
    { designation: "Dépose carrelage, 8 m²", quantite: "1,00", unite: "u", pu: "144,00", montant: "144,00", tva: "20 %", ttc: "172,80" },
    { designation: "Pose faïence, 8 m²", quantite: "1,00", unite: "u", pu: "360,00", montant: "360,00", tva: "20 %", ttc: "432,00" },
    { designation: "Forfait déplacement", quantite: "1,00", unite: "u", pu: "35,00", montant: "35,00", tva: "20 %", ttc: "42,00" },
  ];
  // Les colonnes lues sur son devis, chacune avec la donnée de l'appli
  // qu'elle montre. Largeurs en points, 542 en tout comme sur son papier.
  const M = {
    rh: 13,
    cols: [
      { titre: "Ref", donnee: "reference", l: 70 },
      { titre: "Désignation", donnee: "designation", l: 254 },
      { titre: "Qté", donnee: "quantite", l: 48 },
      { titre: "Px unitaire", donnee: "pu", l: 56 },
      { titre: "Remise", donnee: "remise", l: 44 },
      { titre: "Montant HT", donnee: "montant", l: 70 },
    ],
  };
  const LARGEUR = 542, MIN = 22, B = 1.15;
  const sur = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const classe = (d) => (NUMERIQUES.includes(d) ? "n" : CENTREES.includes(d) ? "c" : "");

  const pageHtml = () => {
    const n = LIGNES.length, haut = 318, bas = 500;
    const reste = Math.max(10, bas - haut - 22 - 8 - n * M.rh);
    const col = M.cols.map((c) => '<col style="width:' + c.l + 'px">').join("");
    const lignes = LIGNES.map((l) => '<tr style="height:' + M.rh + 'px">' + M.cols.map((c) => '<td class="' + classe(c.donnee) + '">' + sur(l[c.donnee] ?? "") + "</td>").join("") + "</tr>").join("");
    const vides = (h) => '<tr style="height:' + h + 'px">' + M.cols.map(() => "<td></td>").join("") + "</tr>";
    return (
      '<img class="rp-p" src="' + RP.logo + '" alt="" style="left:352px;top:30px;width:200px">' +
      '<div class="rp-p rp-p-titre" style="left:38px;top:150px">DEVIS</div>' +
      '<div class="rp-p rp-p-euros" style="left:38px;top:190px">DEVIS ETABLI EN EUROS</div>' +
      '<div class="rp-p rp-p-client" style="left:372px;top:160px"><b>M. Faucher</b>8 impasse du Moulin<br>Rezé</div>' +
      '<table class="rp-p rp-p-cases" style="left:38px;top:262px;width:300px"><tr><td>NUMERO</td><td>DATE</td><td>REFERENCE</td></tr><tr><td style="font-size:9px;font-weight:700">2026-000001</td><td>25/07/26</td><td></td></tr></table>' +
      '<div class="rp-p rp-p-client" style="left:372px;top:270px;line-height:1.5">Début des travaux<br>sous 30 jours après l’accord</div>' +
      '<table class="rp-p rp-p-lignes" style="left:26px;top:' + haut + 'px;width:' + LARGEUR + 'px"><colgroup>' + col + "</colgroup>" +
      "<tr>" + M.cols.map((c) => "<th>" + sur(c.titre) + "</th>").join("") + "</tr>" + vides(8) + lignes + vides(reste) + "</table>" +
      '<table class="rp-p rp-p-tva" style="left:26px;top:512px;width:196px"><tr><th style="border-left:1px solid #111">Code</th><th>Base</th><th>Taux</th><th style="border-right:1px solid #111">TVA</th></tr>' +
      '<tr><td style="border-left:1px solid #111">C20</td><td>1 659,00 €</td><td>20%</td><td style="border-right:1px solid #111">331,80 €</td></tr>' +
      '<tr class="total"><td style="border-left:1px solid #111">Total</td><td>1 659,00 €</td><td></td><td style="border-right:1px solid #111">331,80 €</td></tr></table>' +
      '<table class="rp-p rp-p-totaux" style="left:232px;top:512px;width:336px"><tr><th>Total HT</th><th>TVA</th><th>Total TTC</th><th>Acompte</th><th>NET A PAYER</th></tr>' +
      '<tr><td>1 659,00 €</td><td>331,80 €</td><td>1 990,80 €</td><td style="font-weight:400;font-size:7px">0,00</td><td>1 990,80 €</td></tr></table>' +
      '<div class="rp-p rp-p-notes" style="left:38px;top:590px;width:300px"><b>NOTES / CONDITIONS</b>Acompte de 30% à la signature, solde à réception des travaux.<b>MODALITÉS DE PAIEMENT</b>Paiement par virement bancaire<br>IBAN : FR76 3000 1000 0000 0000 0000 000</div>' +
      '<div class="rp-p rp-p-notes" style="left:38px;top:672px;width:300px">Devis établi par Atelier Démo. Bon pour accord précédé de la mention manuscrite, daté et signé par le client.</div>' +
      '<div class="rp-p rp-p-signature" style="left:372px;top:606px;width:196px;height:62px"></div>' +
      '<div class="rp-p rp-p-sous-signature" style="left:372px;top:673px;width:196px">Bon pour accord, signature du client</div>' +
      '<div class="rp-p rp-p-phrase" style="top:738px">' + RP.phrase + "</div>" +
      '<div class="rp-p rp-p-pied" style="top:766px"><div style="font-size:9.5px">10 rue des Artisans, Nantes, 02 40 00 00 00</div><div style="font-size:7px">contact@atelier-demo.fr, SIRET 123 456 789 00012</div></div>'
    );
  };

  const pages = [editeur.querySelector("[data-rp-page]"), document.querySelector("[data-rp-page-finale]")];
  const peindre = () => pages.forEach((p) => p && (p.innerHTML = pageHtml()));
  // La page se dessine à sa taille de papier et se réduit à la largeur de
  // l'écran, mesurée quand l'état devient visible.
  const echelle = new ResizeObserver((vus) => vus.forEach((v) => v.target.firstElementChild.style.setProperty("--s", v.contentRect.width / 595)));
  document.querySelectorAll(".rp-feuille").forEach((f) => echelle.observe(f));

  const bande = editeur.querySelector("[data-rp-bande]");
  const hauteurDuModele = () => Math.max(32, M.rh * 2.6);
  const majLargeurs = () => {
    bande.querySelectorAll("col").forEach((c, i) => (c.style.width = M.cols[i].l * B + "px"));
    bande.querySelector("table").style.width = LARGEUR * B + "px";
    let x = 0;
    bande.querySelectorAll(".rp-trait").forEach((t, i) => { x += M.cols[i].l; t.style.left = x * B + "px"; });
    bande.querySelector("tr.rp-modele").style.height = hauteurDuModele() + "px";
    bande.querySelector(".rp-hauteur").style.top = 50 + hauteurDuModele() + "px";
    peindre();
  };
  const dessinerLaBande = () => {
    bande.style.width = LARGEUR * B + "px";
    bande.innerHTML =
      "<table><colgroup>" + M.cols.map(() => "<col>").join("") + "</colgroup><tr>" +
      M.cols.map((c, i) => '<th data-rp-col="' + i + '"><span>' + sur(c.titre) + "</span></th>").join("") +
      '</tr><tr class="rp-modele">' +
      M.cols.map((c) => { const v = LIGNES[0][c.donnee]; return '<td class="' + classe(c.donnee) + (v ? "" : " vide") + '">' + sur(v ?? "") + "</td>"; }).join("") +
      "</tr></table>" +
      M.cols.slice(0, -1).map((c, i) => '<div class="rp-trait" data-rp-trait="' + i + '" aria-label="Le trait entre ' + sur(c.titre) + " et " + sur(M.cols[i + 1].titre) + '"></div>').join("") +
      '<div class="rp-hauteur" aria-label="La hauteur des lignes"></div>';
    majLargeurs();
  };

  // Tirer un trait : la colonne de gauche prend ce que celle de droite cède.
  bande.addEventListener("pointerdown", (ev) => {
    const trait = ev.target.closest(".rp-trait");
    const hauteur = ev.target.closest(".rp-hauteur");
    if (!trait && !hauteur) return;
    arreter(ev);
    const x0 = ev.clientX, y0 = ev.clientY;
    if (trait) {
      const i = Number(trait.dataset.rpTrait), a0 = M.cols[i].l, b0 = M.cols[i + 1].l;
      trait.classList.add("tire");
      const bouger = (e) => {
        const d = Math.max(MIN - a0, Math.min(b0 - MIN, (e.clientX - x0) / B));
        M.cols[i].l = Math.round(a0 + d);
        M.cols[i + 1].l = a0 + b0 - M.cols[i].l;
        majLargeurs();
      };
      const lacher = () => { trait.classList.remove("tire"); removeEventListener("pointermove", bouger); removeEventListener("pointerup", lacher); };
      addEventListener("pointermove", bouger);
      addEventListener("pointerup", lacher);
    } else {
      const r0 = M.rh;
      const bouger = (e) => { M.rh = Math.max(10, Math.min(26, Math.round(r0 + (e.clientY - y0) / 2.6))); majLargeurs(); };
      const lacher = () => { removeEventListener("pointermove", bouger); removeEventListener("pointerup", lacher); };
      addEventListener("pointermove", bouger);
      addEventListener("pointerup", lacher);
    }
  });

  // Toucher un titre : la feuille de la colonne.
  const voile = editeur.querySelector("[data-rp-voile]");
  const champ = editeur.querySelector("[data-rp-titre]");
  const donnees = editeur.querySelector("[data-rp-donnees]");
  let ouverte = -1;
  const ouvrir = (i) => {
    ouverte = i;
    champ.value = M.cols[i].titre;
    donnees.innerHTML = DONNEES.map(([cle, nom, vide]) => '<button type="button" data-rp-donnee="' + cle + '" aria-pressed="' + (M.cols[i].donnee === cle) + '">' + nom + (vide ? "<small>vide</small>" : "") + "</button>").join("");
    voile.hidden = false;
  };
  const fermer = () => { voile.hidden = true; ouverte = -1; dessinerLaBande(); };
  editeur.addEventListener("click", (ev) => {
    const th = ev.target.closest("[data-rp-col]");
    if (th) { arreter(ev); ouvrir(Number(th.dataset.rpCol)); return; }
    const d = ev.target.closest("[data-rp-donnee]");
    if (d) {
      arreter(ev);
      M.cols[ouverte].donnee = d.dataset.rpDonnee;
      donnees.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === d)));
      peindre();
      return;
    }
    if (ev.target.closest("[data-rp-ok]")) { arreter(ev); fermer(); return; }
    if (ev.target.closest("[data-rp-retirer]")) {
      arreter(ev);
      if (M.cols.length > 2) {
        const [parti] = M.cols.splice(ouverte, 1);
        const large = M.cols.reduce((a, c) => (c.l > a.l ? c : a));
        large.l += parti.l;
      }
      fermer();
      return;
    }
    if (ev.target.closest("[data-rp-ajouter]")) {
      arreter(ev);
      const large = M.cols.reduce((a, c) => (c.l > a.l ? c : a));
      const l = Math.min(44, large.l - MIN);
      large.l -= l;
      M.cols.push({ titre: "Unité", donnee: "unite", l });
      dessinerLaBande();
      ouvrir(M.cols.length - 1);
      return;
    }
    if (ev.target === voile) { arreter(ev); fermer(); }
  });
  champ.addEventListener("input", () => { M.cols[ouverte].titre = champ.value; peindre(); });

  dessinerLaBande();
})();
`;

const taille = await composer({
  css: placerCases.css,
  titre: "Reprendre son devis",
  surtitre: "L'allure de mes devis",
  etats: [
    { nom: "donne-cases", corps: { ...aujourdhui.corps, html: VUE(enDonnees("devis-en-cases.png"), "Son devis, en cases, comme celui d’Aqua Plus. Inventé.", DONNER("aujourdhui")) } },
    { nom: "aujourdhui", corps: aujourdhui.corps },
    { nom: "lu-cases", corps: aujourdhui.corps },
    { nom: "placer-cases", corps: placerCases.corps },
    { nom: "devis-a", etape: "placer-cases", corps: { ...aujourdhui.corps, html: VUE(enDonnees("devis-cases-1-phrase.png"), "Ce que reçoit son client, page 1.") } },
    { nom: "tableau", corps: aujourdhui.corps },
    { nom: "devis-b", etape: "tableau", corps: aujourdhui.corps },
    { nom: "donne-autre", corps: { ...aujourdhui.corps, html: VUE(enDonnees("devis-sans-cases.png"), "Un autre devis : sa phrase en haut, en bleu, et pas de cases. Inventé.", DONNER("aujourdhui-autre")) } },
    { nom: "aujourdhui-autre", etape: "donne-autre", corps: aujourdhui.corps },
    { nom: "lu-autre", etape: "donne-autre", corps: aujourdhui.corps },
    { nom: "placer-autre", etape: "donne-autre", corps: placerAutre.corps },
    { nom: "devis-autre", etape: "donne-autre", corps: { ...aujourdhui.corps, html: VUE(enDonnees("devis-sans-cases-1.png"), "Ce que reçoit son client, page 1.") } },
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
    phraseT: PHRASE.t,
  },
  retouches: (etat, donnees) => {
    // Les polices de l'écran vivent déjà dans la feuille, en ligne ; la copie
    // que l'écran pose dans son corps vise le serveur (`/api/polices/`).
    document.querySelectorAll("[data-planche] style").forEach((n) => {
      if (n.textContent.includes("/api/polices/")) n.remove();
    });

    // Ce qui existe déjà le dit, au lieu de se taire.
    for (const nom of ["aujourdhui", "aujourdhui-autre", "placer-cases", "placer-autre"]) {
      etat(nom)
        .querySelectorAll('button, a, input[type="range"], [role="button"], textarea')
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

    // PLACER MON LOGO : la flèche revient à la lecture, « Valider le devis »
    // montre ce que reçoit son client. Le cadre figé du texte part : le doigt
    // pose le sien.
    for (const [nom, lu, devis] of [["placer-cases", "lu-cases", "devis-a"], ["placer-autre", "lu-autre", "devis-autre"]]) {
      const e = etat(nom);
      const fleche = e.querySelector('a[aria-label="Retour"]');
      fleche.dataset.va = lu;
      delete fleche.dataset.dit;
      const valider = [...e.querySelectorAll("button")].find((b) => b.textContent.trim() === "Valider le devis");
      valider.dataset.va = devis;
      valider.dataset.dit = "Vos devis porteront votre logo et votre phrase.";
      e.querySelectorAll('[data-atlas="placer-cadre"], [data-atlas="placer-poignee"], [data-atlas="placer-angle"]').forEach((n) => n.remove());
      const page = e.querySelector('[data-atlas="placer-page"]');
      page.querySelectorAll('[data-atlas="placer-texte"], [data-atlas="placer-logo"]').forEach((n) => n.removeAttribute("data-dit"));
      page.querySelector('[data-atlas="placer-texte"]').setAttribute("data-rp-pris", "");
      for (const b of ["bascule-placer-texte", "bascule-placer-fond"]) e.querySelector(`[data-atlas="${b}"]`)?.removeAttribute("data-dit");
    }

    // LA PHRASE SOUS LES LIGNES : en bas de la page, centrée, comme sur son
    // devis. Aujourd'hui l'appli la garde dans l'en-tête ; c'est le changement.
    const page = etat("placer-cases").querySelector('[data-atlas="placer-page"]');
    const k = parseFloat(page.style.height) / 841.89;
    const texte = page.querySelector('[data-atlas="placer-texte"]');
    texte.style.top = donnees.phraseT * k + "px";
    texte.style.left = (595.28 / 2) * k - parseFloat(texte.style.width) / 2 + "px";
  },
  scriptEnPlus: `const RP = ${JSON.stringify({ phrase: PHRASE.texte, logo: enDonnees("logo-demo.png") })};\n${SCRIPT}`,
  sortie: SORTIE,
});

const html = readFileSync(SORTIE, "utf8").replace("</head>", `${STYLE}</head>`);
writeFileSync(SORTIE, html);
console.log(`${SORTIE} : ${Math.round(html.length / 1024)} Ko (composé ${Math.round(taille / 1024)} Ko)`);
