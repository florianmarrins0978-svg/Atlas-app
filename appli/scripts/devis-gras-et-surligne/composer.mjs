// Compose « Gras et surligné » sur le VRAI écran du devis (`CLAUDE.md` §3 bis,
// 2 quinquies). Sa demande du 8 décembre 2026 : *« il faudrait pouvoir mettre
// certaines parties du texte en gras ou surligné, comment on peut faire ?
// Fais une planche »*.
//
// L'écran est celui que `appli/scripts/devis-glisser-une-ligne/figer.mjs` a
// figé le 7 décembre (le devis de démonstration, tel que l'appli le peint) :
// on le reprend dans `appli/devis-glisser-une-ligne.html`, sans son geste de
// glissé. Seul ce qui est proposé s'y ajoute :
//   - la première ligne porte sa description du 8 décembre (trois arbres), et
//     son champ devient un texte qui garde le gras et le surligné ;
//   - on choisit des mots comme partout (appui long, puis les poignées), et
//     deux boutons font le reste : « Gras » et « Surligner ». Un second appui
//     sur des mots déjà en gras les remet comme avant ;
//   - A pose les deux boutons au-dessus du clavier, B sous la ligne qu'on écrit.
// Le surligné est celui de l'appli (l'or voilé à 24 % de la recherche des
// clients, `ListeClients.tsx`).
//
// Les enveloppes des lignes perdent leur hauteur maximale : c'est l'écran
// corrigé le même jour (`ARCHITECTURE.md` §661), où une description longue ne
// cache plus le prix.
//
// Usage :
//   node appli/scripts/devis-gras-et-surligne/composer.mjs <sortie.html>
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [SORTIE] = process.argv.slice(2);
const SOURCE = fileURLToPath(new URL("../../devis-glisser-une-ligne.html", import.meta.url));
const brut = readFileSync(SOURCE, "utf8");

// La feuille de l'appli, sans le style de planche que `composer` repose.
const feuille = brut.slice(brut.indexOf("<style>") + 7, brut.indexOf(".planche-tete {"));
const styleHtml = /<html lang="fr" style="([^"]*)"/.exec(brut)[1];
const OUVERTURE = '<div data-planche="a" data-variante="a">';
const ligneA = brut.split("\n").find((l) => l.startsWith(OUVERTURE));
const repos = { html: ligneA.slice(OUVERTURE.length, -"</div>".length), classeBody: "font-body antialiased", styleHtml };

const etats = [
  { nom: "a", corps: repos },
  { nom: "b", corps: repos },
];
const ETAPES = [
  { va: "a", mot: "A, au-dessus du clavier" },
  { va: "b", mot: "B, sous la ligne" },
];

// Sa description du 8 décembre 2026, mot pour mot.
const SA_DESCRIPTION = `Saule pleureur coté fossé
Taille de sélection interne, suppression du bois mort.
Cohabitation  et reduction de certaines branches avec la maison voisine

Saule devant maison:
Taile de sélection interne et suppression bois mort.
Cohabitation avec la maison et la rue.

Eŕable:
Réhausse des couronnes et reduction des branches côté maison`;

const STYLE = `
[data-fs="zone"] { white-space: pre-wrap; min-height: 23px; cursor: text; -webkit-user-select: text; user-select: text; }
[data-fs="zone"]:focus { background: var(--voile-champ); }
[data-fs="zone"] strong { font-weight: 700; }
[data-fs="zone"] mark { background: color-mix(in srgb, var(--atlas-or, #B98B47) 24%, transparent); color: inherit; border-radius: 2px; }
.fs-gestes { display: flex; gap: 8px; }
.fs-gestes[hidden] { display: none; }
.fs-geste { min-height: 44px; padding: 0 18px; border-radius: 999px; border: 1px solid var(--atlas-line, rgba(28,28,26,0.12));
  background: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a); font: inherit; font-size: 15px; cursor: pointer;
  -webkit-tap-highlight-color: transparent; transition: background-color 160ms ease, border-color 160ms ease; }
.fs-geste[data-fs-geste="gras"] { font-weight: 700; }
.fs-geste[data-fs-geste="surligne"] span { background: color-mix(in srgb, var(--atlas-or, #B98B47) 24%, transparent); border-radius: 2px; padding: 0 2px; }
.fs-geste[aria-pressed="true"] { border-color: var(--atlas-or, #B98B47); background: var(--atlas-rustTint, #ece9e1); }
.fs-geste:focus-visible { outline: 2px solid var(--atlas-or, #B98B47); outline-offset: 2px; }
.fs-barre { position: fixed; left: 0; right: 0; bottom: 0; z-index: 60; padding: 8px 16px calc(8px + env(safe-area-inset-bottom));
  background: var(--atlas-card, #faf9f5); border-top: 1px solid var(--atlas-line, rgba(28,28,26,0.12)); }
.fs-barre .fs-gestes { max-width: 28rem; margin: 0 auto; }
.fs-sous { margin-top: 10px; }
.fs-sous .fs-geste { min-height: 40px; font-size: 14px; padding: 0 16px; }
`;

// Joué dans la page, avant le script de `composer` : il prend les clics de ses
// deux boutons pour lui, sinon la planche dirait « ouvre Gras ».
const SCRIPT_EN_PLUS = `
(() => {
  const BALISE = { gras: "STRONG", surligne: "MARK" };
  let derniere = null;
  let minuteur = null;
  const dire = (t) => { const d = document.querySelector(".planche-dit"); d.textContent = t; d.classList.add("visible"); clearTimeout(minuteur); minuteur = setTimeout(() => d.classList.remove("visible"), 2600); };
  const element = (n) => (n && n.nodeType === 1 ? n : n && n.parentElement);
  const zoneDe = (n) => element(n)?.closest('[data-fs="zone"]') || null;
  const dans = (n, balise, zone) => { for (let e = element(n); e && e !== zone; e = e.parentElement) if (e.tagName === balise) return e; return null; };
  const defaire = (el) => { const p = el.parentNode; while (el.firstChild) p.insertBefore(el.firstChild, el); p.removeChild(el); p.normalize(); };
  const choix = () => {
    const s = getSelection();
    if (s.rangeCount && zoneDe(s.anchorNode) && !s.isCollapsed) return s.getRangeAt(0);
    return derniere && !derniere.collapsed && zoneDe(derniere.commonAncestorContainer) ? derniere : null;
  };
  const gestesVisibles = () => document.querySelectorAll("[data-planche]:not([hidden]) [data-fs-geste]");
  const marquer = () => {
    const r = choix();
    const zone = r && zoneDe(r.commonAncestorContainer);
    gestesVisibles().forEach((b) => {
      const balise = BALISE[b.dataset.fsGeste];
      b.setAttribute("aria-pressed", String(!!(zone && dans(r.startContainer, balise, zone) && dans(r.endContainer, balise, zone))));
    });
  };
  const basculer = (quoi) => {
    const r = choix();
    if (!r) { dire("Choisissez d’abord des mots : restez appuyé sur un mot, puis tirez."); return; }
    const zone = zoneDe(r.commonAncestorContainer);
    const balise = BALISE[quoi];
    const debut = dans(r.startContainer, balise, zone), fin = dans(r.endContainer, balise, zone);
    const s = getSelection();
    if (debut && debut === fin) {
      defaire(debut);
      s.removeAllRanges();
      dire(quoi === "gras" ? "Le gras est retiré." : "Le surligné est retiré.");
    } else {
      const morceau = r.extractContents();
      morceau.querySelectorAll(balise.toLowerCase()).forEach(defaire);
      const el = document.createElement(balise.toLowerCase());
      el.appendChild(morceau);
      r.insertNode(el);
      [...zone.querySelectorAll(balise.toLowerCase())].filter((x) => !x.textContent).forEach((x) => x.remove());
      // Le curseur juste après : sélectionnés, les mots resteraient en bleu,
      // et l'on ne verrait pas ce que le geste a fait.
      const apres = document.createRange(); apres.setStartAfter(el); apres.collapse(true);
      s.removeAllRanges(); s.addRange(apres);
      derniere = null;
    }
    zone.focus({ preventScroll: true });
    marquer();
  };
  document.addEventListener("selectionchange", () => {
    const s = getSelection();
    if (s.rangeCount && zoneDe(s.anchorNode)) derniere = s.getRangeAt(0).cloneRange();
    marquer();
  });
  // Le bouton ne prend pas la main : la sélection reste sous le doigt.
  document.addEventListener("mousedown", (ev) => { if (ev.target.closest("[data-fs-geste]")) ev.preventDefault(); }, true);
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-fs-geste]");
    if (!b) return;
    ev.stopPropagation();
    ev.preventDefault();
    basculer(b.dataset.fsGeste);
  }, true);
  // A : les deux boutons montrés tant qu'on écrit, posés sur le clavier.
  const barre = () => document.querySelector('[data-planche="a"] .fs-barre');
  const placer = () => {
    const b = barre(); const vv = window.visualViewport;
    if (!b || !vv) return;
    b.style.bottom = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop)) + "px";
  };
  if (window.visualViewport) { visualViewport.addEventListener("resize", placer); visualViewport.addEventListener("scroll", placer); }
  const montrerGestes = (zone, oui) => {
    const etat = zone.closest("[data-planche]");
    const g = etat.dataset.planche === "a" ? etat.querySelector(".fs-barre") : etat.querySelector(".fs-sous");
    if (g) g.hidden = !oui;
    if (oui) placer();
  };
  document.addEventListener("focusin", (ev) => { const z = zoneDe(ev.target); if (z) montrerGestes(z, true); });
  document.addEventListener("focusout", (ev) => {
    const z = zoneDe(ev.target);
    if (!z) return;
    setTimeout(() => { if (!z.contains(document.activeElement) && !document.activeElement?.closest("[data-fs-geste]")) montrerGestes(z, false); }, 180);
  });
})();
`;

// Jouée dans la page au moment de composer : elle ne voit rien de ce fichier.
const retouches = (etat, { description, style }) => {
  const DITS = {
    a: "Choisissez des mots, puis Gras ou Surligner, au-dessus du clavier.",
    b: "Choisissez des mots, puis Gras ou Surligner, sous la ligne.",
  };
  document.querySelectorAll(".planche-etapes button").forEach((b) => (b.dataset.dit = DITS[b.dataset.va]));
  document.head.insertAdjacentHTML("beforeend", `<style>${style}</style>`);

  for (const nom of ["a", "b"]) {
    const e = etat(nom);
    e.querySelectorAll(".gl-feuille").forEach((n) => n.remove());
    e.querySelectorAll("[data-gl]").forEach((n) => n.removeAttribute("data-gl"));
    e.querySelectorAll("link").forEach((l) => l.remove());
    // L'écran du 8 décembre : plus de hauteur maximale sur les lignes.
    e.querySelectorAll(".atlas-ligne").forEach((l) => l.style.removeProperty("max-height"));

    // Le champ de la première ligne garde le gras : la même lettre, la même place.
    const champ = e.querySelector('textarea[aria-label="Description 1"]');
    const zone = document.createElement("div");
    zone.setAttribute("contenteditable", "true");
    zone.setAttribute("role", "textbox");
    zone.setAttribute("aria-multiline", "true");
    zone.setAttribute("aria-label", "Description 1");
    zone.dataset.fs = "zone";
    zone.className = champ.className;
    zone.setAttribute("style", champ.getAttribute("style"));
    zone.style.removeProperty("height");
    // Le premier arbre déjà en gras : ce que ça donne se voit avant d'essayer.
    const [titre, ...suite] = description.split("\n");
    const gras = document.createElement("strong");
    gras.textContent = titre;
    zone.append(gras, "\n" + suite.join("\n"));
    champ.replaceWith(zone);

    // Trois arbres au forfait, au montant que la ligne portait (500 €) : les
    // totaux du devis ne bougent pas.
    const ligne = zone.closest(".atlas-ligne");
    ligne.querySelector('[aria-label="Quantité 1"]').setAttribute("value", "1");
    const unite = ligne.querySelector('[aria-label="Unité 1"]');
    unite.setAttribute("value", "forfait");
    unite.style.setProperty("--largeur-unite", e.querySelector('[aria-label="Unité 2"]').style.getPropertyValue("--largeur-unite"));
    ligne.querySelector('[aria-label="Prix unitaire 1"]').setAttribute("value", "500");

    const gestes = () => {
      const g = document.createElement("div");
      g.className = "fs-gestes";
      g.innerHTML =
        '<button type="button" class="fs-geste" data-fs-geste="gras" aria-pressed="false">Gras</button>' +
        '<button type="button" class="fs-geste" data-fs-geste="surligne" aria-pressed="false"><span>Surligner</span></button>';
      return g;
    };
    if (nom === "a") {
      const barre = document.createElement("div");
      barre.className = "fs-barre";
      barre.hidden = true;
      barre.appendChild(gestes());
      e.appendChild(barre);
    } else {
      const sous = gestes();
      sous.classList.add("fs-sous");
      sous.hidden = true;
      zone.after(sous);
    }

    const apercu = [...e.querySelectorAll("button, a")].find((b) => b.textContent.trim() === "Aperçu du PDF");
    if (apercu) apercu.dataset.dit = "Le gras et le surligné partent tels quels sur le PDF du client.";
  }
};

const taille = await composer({
  css: feuille,
  etats,
  etapes: ETAPES,
  titre: "Gras et surligné",
  surtitre: "Le devis",
  retouches,
  donnees: { description: SA_DESCRIPTION, style: STYLE },
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie: SORTIE,
});
console.log(`${SORTIE} : ${Math.round(taille / 1024)} Ko`);
