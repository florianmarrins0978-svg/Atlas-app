// Compose « Glisser une ligne du devis » sur le VRAI écran du devis, figé par
// `figer.mjs` (`CLAUDE.md` §3 bis, 2 quinquies). Sa demande du 7 décembre
// 2026 : *« si on reste appuyé sur les lignes du devis, qu'on puisse les
// déplacer […] je reste appuyé sur la ligne du milieu et hop, je peux la
// slider en bas ou en haut pour la déplacer »*.
//
// CE QUI EXISTE DÉJÀ, et que la planche garde : l'appui long ouvre « Déplacer
// cette ligne » vers une autre TVA (sa demande du 1er septembre 2026). Le geste
// neuf s'y ajoute sans rien retirer :
//   - rester appuyé soulève la ligne, au même moment qu'aujourd'hui ;
//   - glisser la déplace, les autres s'écartent pour lui faire sa place ;
//   - relâcher sans avoir glissé ouvre la feuille d'aujourd'hui.
// LES DEUX PROPOSITIONS ne diffèrent que par la frontière :
//   A, la ligne ne quitte pas sa TVA (sa phrase : « dans la case TVA 20 ») ;
//     changer de TVA reste un choix écrit, dans la feuille ;
//   B, la ligne peut descendre jusque dans l'autre TVA, et en prend le taux.
// Les montants suivent : sous-totaux, lignes de TVA et total TTC.
//
// Usage :
//   node appli/scripts/devis-glisser-une-ligne/composer.mjs <dossier de figer.mjs> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}.json`, "utf8"));

const etats = [
  { nom: "a", corps: lire("repos") },
  { nom: "b", corps: lire("repos") },
  { nom: "feuille", corps: lire("feuille") },
];
const ETAPES = [
  { va: "a", mot: "A, dans sa TVA" },
  { va: "b", mot: "B, jusque dans l’autre TVA" },
];

// Jouée dans la page au moment de composer : elle ne voit rien de ce fichier.
const retouches = (etat) => {
  const DITS = {
    a: "Restez appuyé sur une ligne, puis glissez.",
    b: "Restez appuyé sur une ligne, puis glissez, jusque dans l’autre TVA si vous voulez.",
  };
  document.querySelectorAll(".planche-etapes button").forEach((b) => (b.dataset.dit = DITS[b.dataset.va]));

  // La feuille d'aujourd'hui, telle que l'appli l'a peinte, posée cachée dans
  // chaque proposition ; l'état qui l'a figée s'en va.
  const titre = [...etat("feuille").querySelectorAll("h2")].find((h) => h.textContent.includes("Déplacer cette ligne"));
  const voile = titre.closest(".fixed");
  for (const nom of ["a", "b"]) {
    const copie = voile.cloneNode(true);
    copie.classList.add("gl-feuille");
    copie.hidden = true;
    copie.querySelector('[aria-label="Refermer"]').dataset.gl = "fermer";
    [...copie.querySelectorAll("button")].find((b) => b.textContent.trim() === "Annuler").dataset.gl = "fermer";
    etat(nom).appendChild(copie);
    etat(nom).dataset.variante = nom;
  }
  etat("feuille").remove();
  document.querySelectorAll("[data-planche] link").forEach((l) => l.remove());

  const style = document.createElement("style");
  style.textContent = `
    [data-variante] .atlas-ligne { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
    [data-variante] .atlas-ligne textarea, [data-variante] .atlas-ligne input { pointer-events: none; }
    .gl-leve { border-radius: 14px; box-shadow: 0 22px 44px -14px rgba(28, 28, 26, 0.38), 0 2px 8px rgba(28, 28, 26, 0.08);
      transform: scale(1.025); transition: transform 160ms cubic-bezier(0.2, 0.7, 0.2, 1), box-shadow 160ms ease; cursor: grabbing; }
    .gl-feuille[hidden] { display: none; }
    .gl-place { border-radius: 14px; background: var(--atlas-rustTint, #ece9e1); }
    .gl-arrivee { animation: gl-arrivee 1100ms ease-out; }
    @keyframes gl-arrivee { 0% { background: var(--atlas-rustTint, #ece9e1); } 100% { background: transparent; } }
    @media (prefers-reduced-motion: reduce) { .gl-leve { transform: none; } }
  `;
  document.head.appendChild(style);
};

// Le geste, joué dans la planche publiée : doigt (toucher) et souris.
const GESTE = `
(() => {
  const DELAI = 500, TOLERANCE = 10, BORD = 90;
  const enEuros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  const lireEuros = (t) => Number(String(t || "").replace(/[^0-9,-]/g, "").replace(",", ".")) || 0;
  const tauxLisible = (t) => String(Number(t)).replace(".", ",");
  const dit = () => document.querySelector(".planche-dit");
  let minuteurDit = null;
  const dire = (t) => { const d = dit(); d.textContent = t; d.classList.add("visible"); clearTimeout(minuteurDit); minuteurDit = setTimeout(() => d.classList.remove("visible"), 2600); };

  const blocs = (etat) => [...etat.querySelectorAll("[data-arrivee^='tva:']")];
  const tauxDu = (bloc) => bloc.dataset.arrivee.slice(4);
  const lignesDu = (bloc) => [...bloc.children].filter((e) => e.classList.contains("atlas-ligne"));
  const rangeeDu = (bloc) => [...bloc.children].find((e) => /Ajouter une ligne/.test(e.textContent));
  const montantDe = (ligne) => {
    const s = [...ligne.querySelectorAll("span")].find((x) => x.textContent.trim() === "Montant HT");
    return lireEuros(s && s.nextElementSibling && s.nextElementSibling.textContent);
  };
  const descriptionDe = (ligne) => (ligne.querySelector("textarea")?.value || ligne.querySelector("textarea")?.textContent || "").split("\\n")[0] || "Ligne sans description";

  // Les autres s'écartent en glissant, au lieu de sauter (FLIP) : un seul
  // étage s'anime, les enfants des catégories, sinon le mouvement se double.
  const glisserPendant = (etat, changer, sauf) => {
    const conteneur = blocs(etat)[0]?.parentElement;
    const tous = [];
    if (conteneur) for (const e of conteneur.children) {
      if (e.matches("[data-arrivee^='tva:']")) tous.push(...e.children); else tous.push(e);
    }
    const avant = new Map(tous.filter((e) => e !== sauf).map((e) => [e, e.getBoundingClientRect().top]));
    changer();
    for (const [e, haut] of avant) {
      if (!e.isConnected) continue;
      const d = haut - e.getBoundingClientRect().top;
      if (!d) continue;
      e.style.transition = "none";
      e.style.transform = "translateY(" + d + "px)";
      requestAnimationFrame(() => requestAnimationFrame(() => {
        e.style.transition = "transform 190ms cubic-bezier(0.2, 0.7, 0.2, 1)";
        e.style.transform = "";
      }));
    }
  };

  // Les montants suivent la ligne : sous-totaux, TVA par taux, TTC. Une
  // catégorie vidée s'en va ; seule au taux du devis, elle ne se nomme plus.
  const recompter = (etat) => {
    for (const bloc of blocs(etat)) if (!lignesDu(bloc).length) bloc.remove();
    const restants = blocs(etat);
    const nommes = !(restants.length === 1 && tauxDu(restants[0]) === "20.00");
    let ht = 0;
    const tva = new Map();
    for (const bloc of restants) {
      const base = lignesDu(bloc).reduce((s, l) => s + montantDe(l), 0);
      ht += base;
      tva.set(tauxDu(bloc), Math.round(base * Number(tauxDu(bloc))) / 100);
      const bande = bloc.firstElementChild;
      if (bande && !bande.classList.contains("atlas-ligne")) bande.style.display = nommes ? "" : "none";
      const sous = [...bloc.children].find((e) => /Sous-total HT/.test(e.textContent));
      if (sous) { sous.style.display = nommes ? "" : "none"; sous.lastElementChild.textContent = enEuros.format(base); }
    }
    const spans = [...etat.querySelectorAll("span")];
    const valeurDe = (re) => spans.find((s) => re.test(s.textContent.trim()))?.nextElementSibling;
    const htEl = valeurDe(/^Total HT$/);
    if (htEl) htEl.textContent = enEuros.format(ht);
    for (const s of spans.filter((x) => /^TVA \\(/.test(x.textContent.trim()))) {
      const t = (s.textContent.match(/\\(([0-9.,]+)/) || [])[1];
      const cle = t && Number(t.replace(",", ".")).toFixed(2);
      if (!cle || !tva.has(cle)) { s.parentElement.remove(); continue; }
      s.nextElementSibling.textContent = enEuros.format(tva.get(cle));
    }
    const ttc = valeurDe(/^Total TTC$/);
    if (ttc) ttc.textContent = enEuros.format(ht + [...tva.values()].reduce((a, b) => a + b, 0));
  };

  const marquerArrivee = (ligne) => {
    const g = ligne.querySelector(".grid");
    if (!g) return;
    g.classList.remove("gl-arrivee"); void g.offsetWidth; g.classList.add("gl-arrivee");
  };

  // ─── La feuille d'aujourd'hui, avec les TVA du moment ───────────────────
  let enFeuille = null;
  const ouvrirFeuille = (etat, ligne) => {
    const voile = etat.querySelector(".gl-feuille");
    enFeuille = { etat, ligne, voile };
    voile.querySelector("h2").nextElementSibling.textContent = descriptionDe(ligne);
    const liste = voile.querySelector("h2").nextElementSibling.nextElementSibling;
    const modele = liste.querySelector("button");
    const sien = ligne.closest("[data-arrivee^='tva:']");
    const ouverts = blocs(etat).map(tauxDu);
    const neuf = ["10.00", "5.50", "20.00", "0.00"].find((t) => !ouverts.includes(t)) || "10.00";
    liste.innerHTML = "";
    for (const bloc of blocs(etat)) {
      if (bloc === sien) continue;
      const b = modele.cloneNode(false);
      b.innerHTML = 'Vers la <span class="font-semibold">TVA ' + tauxLisible(tauxDu(bloc)) + ' %</span>';
      b.dataset.gl = "vers"; b.dataset.taux = tauxDu(bloc);
      liste.appendChild(b);
    }
    const n = modele.cloneNode(false);
    n.innerHTML = 'Vers une <span class="font-semibold">TVA ' + tauxLisible(neuf) + ' %</span><span class="mt-0.5 block text-[13px]" style="color: var(--atlas-muted, #8a8578);">une catégorie de plus s’ouvre</span>';
    n.dataset.gl = "neuve"; n.dataset.taux = neuf;
    liste.appendChild(n);
    voile.hidden = false;
  };
  const fermerFeuille = () => { if (enFeuille) enFeuille.voile.hidden = true; enFeuille = null; };

  document.addEventListener("click", (ev) => {
    if (!enFeuille) return;
    const b = ev.target.closest("[data-gl]");
    const dehors = !ev.target.closest(".atlas-feuille");
    if (!b && !dehors) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const { etat, ligne } = enFeuille;
    if (b && b.dataset.gl === "vers") {
      const bloc = blocs(etat).find((x) => tauxDu(x) === b.dataset.taux);
      fermerFeuille();
      // Elle rejoint la FIN de sa nouvelle TVA, comme dans l'appli (deplacerVers).
      glisserPendant(etat, () => { bloc.insertBefore(ligne, rangeeDu(bloc)); recompter(etat); });
      ligne.scrollIntoView({ block: "center", behavior: "smooth" });
      marquerArrivee(ligne);
      return;
    }
    if (b && b.dataset.gl === "neuve") {
      fermerFeuille();
      dire("Dans l’appli : une TVA à " + tauxLisible(b.dataset.taux) + " % s’ouvre, avec cette ligne.");
      return;
    }
    fermerFeuille();
  }, true);

  // ─── Rester appuyé, glisser, poser ──────────────────────────────────────
  let presse = null, leve = null;
  const finPression = () => {
    if (!presse) return;
    clearTimeout(presse.minuteur);
    Object.assign(presse.grille.style, { backgroundColor: "", transform: "", borderRadius: "" });
    presse = null;
  };
  const fondDe = (el) => {
    for (let n = el.parentElement; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (c && c !== "transparent" && !/rgba\\(.*,\\s*0\\)$/.test(c)) return c;
    }
    return "#faf9f5";
  };

  const lever = () => {
    const { ligne, etat, x, y } = presse;
    finPression();
    const r = ligne.getBoundingClientRect();
    const place = document.createElement("div");
    place.className = "gl-place";
    place.style.height = r.height + "px";
    const fond = fondDe(ligne);
    const styleDOrigine = ligne.getAttribute("style") || "";
    ligne.before(place);
    etat.appendChild(ligne);
    // La carte soulevée déborde de 12 px de chaque côté : le texte reste à sa
    // place, et la ligne ne colle pas au bord de son ombre.
    const pd = parseFloat(getComputedStyle(ligne).paddingRight) || 0;
    Object.assign(ligne.style, { position: "fixed", left: r.left - 12 + "px", top: r.top + "px", width: r.width + 24 + "px",
      margin: "0", paddingLeft: "12px", paddingRight: pd + 12 + "px", zIndex: "70", background: fond, maxHeight: "none" });
    requestAnimationFrame(() => ligne.classList.add("gl-leve"));
    leve = { ligne, place, etat, y0: y, y, haut0: r.top, defile0: scrollY, bouge: false, origine: place.parentElement, styleDOrigine, raf: 0 };
    if (navigator.vibrate) navigator.vibrate(8);
    leve.raf = requestAnimationFrame(defiler);
  };

  const placer = () => {
    const { etat, place, ligne, origine } = leve;
    const centre = (leve.voulu ?? parseFloat(ligne.style.top)) + ligne.offsetHeight / 2;
    const candidats = etat.dataset.variante === "b" ? blocs(etat) : [origine];
    let bloc = candidats[0];
    for (const b of candidats) if (centre >= b.getBoundingClientRect().top) bloc = b;
    const avant = lignesDu(bloc).find((l) => { const q = l.getBoundingClientRect(); return centre < q.top + q.height / 2; });
    const repere = avant || rangeeDu(bloc);
    if (place.parentElement === bloc && place.nextElementSibling === repere) return;
    glisserPendant(etat, () => bloc.insertBefore(place, repere), place);
  };

  // La zone où la ligne peut aller : sous la bande de sa TVA (A) ou de la
  // première (B), au-dessus des boutons de sa TVA (A) ou de la dernière (B).
  const zone = () => {
    const permis = leve.etat.dataset.variante === "b" ? blocs(leve.etat) : [leve.origine];
    const premier = permis[0], dernier = permis[permis.length - 1];
    const bande = premier.firstElementChild;
    const haut = bande && !bande.classList.contains("atlas-ligne") && bande.style.display !== "none"
      ? bande.getBoundingClientRect().bottom : premier.getBoundingClientRect().top;
    const bas = rangeeDu(dernier).getBoundingClientRect().top;
    return { haut, bas, min: haut, max: Math.max(haut, bas - leve.ligne.offsetHeight) };
  };
  const suivre = () => {
    const z = zone();
    // Où le doigt veut l'emmener, et où l'image s'arrête : la place suit le
    // doigt, l'image reste dans sa zone.
    leve.voulu = leve.haut0 + (leve.y - leve.y0);
    leve.ligne.style.top = Math.min(z.max, Math.max(z.min, leve.voulu)) + "px";
  };
  const deplacer = (y) => {
    leve.y = y;
    if (Math.abs(y - leve.y0) > TOLERANCE) leve.bouge = true;
    suivre();
    placer();
  };

  // Près du bord, la page défile d'elle-même : un devis de dix lignes ne
  // tient pas dans l'écran.
  const defiler = () => {
    if (!leve) return;
    const z = zone();
    let v = 0;
    if (leve.y < BORD && z.haut < BORD) v = -Math.ceil((BORD - leve.y) / 5);
    else if (leve.y > innerHeight - BORD && z.bas > innerHeight - BORD) v = Math.ceil((leve.y - (innerHeight - BORD)) / 5);
    if (v) { scrollBy(0, v); suivre(); placer(); }
    leve.raf = requestAnimationFrame(defiler);
  };

  const poser = () => {
    const { ligne, place, etat, bouge, styleDOrigine, origine, raf } = leve;
    cancelAnimationFrame(raf);
    leve = null;
    const cible = place.getBoundingClientRect();
    ligne.classList.remove("gl-leve");
    ligne.style.transition = "top 200ms cubic-bezier(0.2, 0.7, 0.2, 1), box-shadow 200ms ease";
    ligne.style.top = cible.top + "px";
    setTimeout(() => {
      place.replaceWith(ligne);
      ligne.setAttribute("style", styleDOrigine);
      const changeDeTva = ligne.parentElement !== origine;
      recompter(etat);
      if (changeDeTva) {
        marquerArrivee(ligne);
        dire("La ligne passe à la TVA " + tauxLisible(tauxDu(ligne.parentElement)) + " %.");
      }
      if (!bouge && blocs(etat).length > 1) ouvrirFeuille(etat, ligne);
    }, 210);
  };

  const commencer = (cible, x, y) => {
    if (leve || enFeuille) return false;
    const ligne = cible.closest("[data-variante] .atlas-ligne");
    if (!ligne || cible.closest("button, a")) return false;
    const etat = ligne.closest("[data-planche]");
    const grille = ligne.querySelector(".grid");
    // Le retour de l'appui d'aujourd'hui, pendant qu'il tient : la ligne se teinte.
    Object.assign(grille.style, { backgroundColor: "var(--atlas-rustTint, #ece9e1)", transform: "scale(0.99)", borderRadius: "6px" });
    presse = { ligne, etat, grille, x, y, minuteur: setTimeout(lever, DELAI) };
    return true;
  };
  const bouger = (x, y, ev) => {
    if (presse && Math.hypot(x - presse.x, y - presse.y) > TOLERANCE) { finPression(); return; }
    if (leve) { if (ev.cancelable) ev.preventDefault(); deplacer(y); }
  };
  const lacher = (court) => {
    if (presse) { const p = presse; finPression(); if (court) dire("Un appui court écrit dans la ligne, comme aujourd’hui."); return; }
    if (leve) poser();
  };

  document.addEventListener("touchstart", (ev) => {
    if (ev.touches.length !== 1) { finPression(); return; }
    const t = ev.touches[0];
    commencer(ev.target, t.clientX, t.clientY);
  }, { passive: true });
  document.addEventListener("touchmove", (ev) => { const t = ev.touches[0]; if (t) bouger(t.clientX, t.clientY, ev); }, { passive: false });
  document.addEventListener("touchend", () => lacher(true));
  document.addEventListener("touchcancel", () => lacher(false));
  document.addEventListener("contextmenu", (ev) => { if (presse || leve) ev.preventDefault(); });

  let toucher = false;
  document.addEventListener("touchstart", () => { toucher = true; }, { passive: true, capture: true });
  document.addEventListener("mousedown", (ev) => { if (!toucher && ev.button === 0 && commencer(ev.target, ev.clientX, ev.clientY)) ev.preventDefault(); });
  document.addEventListener("mousemove", (ev) => { if (!toucher) bouger(ev.clientX, ev.clientY, ev); });
  document.addEventListener("mouseup", () => { if (!toucher) lacher(true); });

  // En changeant de proposition, on arrive sur les lignes, pas sur l'en-tête.
  document.querySelectorAll(".planche-etapes button").forEach((b) => b.addEventListener("click", () => {
    setTimeout(() => {
      const e = document.querySelector("[data-planche]:not([hidden]) [data-arrivee^='tva:']");
      if (e) scrollTo({ top: e.getBoundingClientRect().top + scrollY - 140 });
    }, 30);
  }));
})();
`;

const taille = await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  etats,
  etapes: ETAPES,
  titre: "Glisser une ligne du devis",
  surtitre: "Le devis",
  retouches,
  scriptEnPlus: GESTE,
  sortie: SORTIE,
});
console.log(`${SORTIE} : ${Math.round(taille / 1024)} Ko`);
