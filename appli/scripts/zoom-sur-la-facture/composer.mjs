// Compose la planche « Zoomer sur la facture » (`appli/soignee/zoom-sur-la-facture.html`).
// Sa capture du 7 décembre 2026, sur « Voir un exemple » des Réglages : « Dans
// voir un exemple je peux pas zoomer », puis « Fais-moi une planche d'abord ».
//
// L'écran est le VRAI : la visionneuse figée par la visite guidée
// (`appli/visite-guidee.html`, écran 12), retitrée comme l'appli la titre pour
// l'exemple (« La facture », « Exemple »). Ce qui ne s'y montre pas pour une
// facture part : l'astuce et les lignes à toucher du devis.
//
// La page est la VRAIE facture d'exemple : `genererPdfFacture` sur
// `factureDExemple("assujettie")`, avec l'identité de l'entreprise de
// démonstration du seed (« Atelier Démo »), puis `pdftoppm -scale-to-x 2736`.
// 2736 points, c'est quatre fois la largeur de la page sur un écran de deux
// points par pixel : le texte reste net au zoom le plus fort.
//
// Ce qui est proposé : deux doigts agrandissent la facture, et elle seule.
// L'en-tête et la barre du bas gardent leur taille, comme partout ailleurs.
//
// Usage : node appli/scripts/zoom-sur-la-facture/composer.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const ici = (chemin) => fileURLToPath(new URL(chemin, import.meta.url));
const visite = readFileSync(ici("../../visite-guidee.html"), "utf8");
const css = visite.slice(visite.indexOf("<style>") + "<style>".length, visite.indexOf("</style>"));

const ligne = visite.split("\n").find((l) => l.startsWith('<div class="visite-ecran" data-ecran="12-apercu-pdf"'));
if (!ligne) throw new Error("La visionneuse figée est introuvable dans la visite (écran 12).");
// Le contenu de l'écran, sans l'enveloppe de la visite.
const ecran = ligne.slice(ligne.indexOf(">") + 1, ligne.lastIndexOf("</div>"));

const facture = `data:image/jpeg;base64,${readFileSync(ici("facture-d-exemple.jpg")).toString("base64")}`;

const STYLE = `
.planche-tete { padding-bottom: 12px; }
.planche-tete p:empty { display: none; }
.zf-legende { margin: 0; padding: 12px 22px 0; font-size: 14px; line-height: 1.4; color: var(--atlas-inkSoft, #4a4a44); background: var(--atlas-cream, #f5f3ee); }

/* La facture vit dans un cadre qui défile de côté quand elle est agrandie. Il
   va d'un bord de l'écran à l'autre : agrandie, elle ne s'arrête pas aux
   marges. À sa taille normale, rien ne change à l'œil. */
.zf-cadre { display: flex; margin: 0 -24px; padding: 0 24px; overflow-x: auto; overflow-y: hidden;
  touch-action: pan-x pan-y; overscroll-behavior-x: contain; scrollbar-width: none; }
.zf-cadre::-webkit-scrollbar { display: none; }
.zf-cadre > .zf-doc { flex: none; width: 100%; }
.zf-doc img { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }

.zf-entiere { position: fixed; right: 16px; bottom: calc(96px + env(safe-area-inset-bottom)); z-index: 30;
  min-height: 44px; padding: 0 20px; border: 0; border-radius: 999px; font: inherit; font-size: 14.5px; font-weight: 600;
  background: var(--atlas-ink, #1c1c1a); color: var(--atlas-cream, #f5f3ee); cursor: pointer;
  opacity: 0; transform: translateY(8px); pointer-events: none;
  transition: opacity 200ms cubic-bezier(0.22, 0.61, 0.36, 1), transform 260ms cubic-bezier(0.22, 0.61, 0.36, 1); }
.zf-entiere.visible { opacity: 1; transform: none; pointer-events: auto; }
[data-planche][hidden] .zf-entiere { display: none; }
@media (prefers-reduced-motion: reduce) { .zf-entiere { transition: none; } }
`;

// Les gestes du document. Le pincement se lit aux événements tactiles, pas
// aux pointeurs : un défilement qui démarre annule les pointeurs, et le
// second doigt serait perdu.
const GESTES = `
(() => {
  const ZOOM_MAX = 4;
  const ZOOM_DOUBLE = 2.5;
  const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dit = document.querySelector(".planche-dit");
  let minuteur = null;
  const dire = (t) => { dit.textContent = t; dit.classList.add("visible"); clearTimeout(minuteur); minuteur = setTimeout(() => dit.classList.remove("visible"), 2600); };

  // L'image de la facture n'est écrite qu'une fois dans la planche.
  const source = document.querySelector("img[data-zf-source]");
  document.querySelectorAll("img[data-zf-meme]").forEach((i) => { i.src = source.src; });

  const ecart = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const milieu = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });

  // Deux touches rapides au même endroit, sans glisser.
  const doubleToucher = (cadre, quand) => {
    let dernier = null, depart = null, plusieurs = false;
    cadre.addEventListener("pointerdown", (e) => { if (!e.isPrimary) { plusieurs = true; return; } plusieurs = false; depart = { x: e.clientX, y: e.clientY, t: e.timeStamp }; });
    cadre.addEventListener("pointerup", (e) => {
      if (!e.isPrimary || !depart || plusieurs) return;
      if (Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 10 || e.timeStamp - depart.t > 300) { dernier = null; return; }
      if (dernier && e.timeStamp - dernier.t < 320 && Math.hypot(e.clientX - dernier.x, e.clientY - dernier.y) < 30) { dernier = null; quand(e.clientX, e.clientY); return; }
      dernier = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    });
  };

  // Aujourd'hui : rien ne grandit. Le geste se DIT, pour qu'on sache qu'il a été essayé.
  document.querySelectorAll('[data-planche="aujourdhui"] .zf-cadre').forEach((cadre) => {
    cadre.addEventListener("touchstart", (e) => { if (e.touches.length === 2) dire("Aujourd'hui, la facture ne grandit pas."); }, { passive: true });
    doubleToucher(cadre, () => dire("Aujourd'hui, la facture ne grandit pas."));
    cadre.addEventListener("wheel", (e) => { if (e.ctrlKey) { e.preventDefault(); dire("Aujourd'hui, la facture ne grandit pas."); } }, { passive: false });
  });

  document.querySelectorAll('[data-planche="zoom"] .zf-cadre').forEach((cadre) => {
    const doc = cadre.querySelector(".zf-doc");
    const bouton = cadre.closest("[data-planche]").querySelector(".zf-entiere");
    let z = 1, anim = null;
    const base = () => cadre.clientWidth - 48;

    // Le point de la facture sous le doigt reste sous le doigt : on le note
    // en coordonnées de la facture à sa taille normale, puis on replace le
    // défilement (de côté dans le cadre, en hauteur dans la page) après chaque
    // nouvelle largeur.
    // La page elle-même sert de repère : l'espace au-dessus d'elle, dans le
    // cadre, ne grandit pas avec elle.
    const feuille = doc.querySelector("img");
    const ancre = (x, y) => {
      const r = feuille.getBoundingClientRect();
      return { dx: (x - r.left) / z, dy: (y - r.top) / z, haut: r.top + window.scrollY };
    };
    const poser = (nz, a, x, y) => {
      z = nz;
      doc.style.width = (z <= 1.001 && z >= 0.999 ? "100%" : base() * z + "px");
      const gauche = cadre.getBoundingClientRect().left + 24;
      cadre.scrollLeft = gauche + a.dx * z - x;
      window.scrollTo(0, Math.max(0, a.haut + a.dy * z - y));
      bouton.classList.toggle("visible", z > 1.02);
    };
    const animer = (vers, x, y) => {
      cancelAnimationFrame(anim);
      const a = ancre(x, y), de = z;
      if (reduit) { poser(vers, a, x, y); return; }
      const t0 = performance.now(), duree = 280;
      const pas = (t) => {
        const p = Math.min(1, (t - t0) / duree), e = 1 - Math.pow(1 - p, 4);
        poser(de + (vers - de) * e, a, x, y);
        if (p < 1) anim = requestAnimationFrame(pas);
      };
      anim = requestAnimationFrame(pas);
    };
    const borne = (v) => Math.min(ZOOM_MAX, Math.max(1, v));

    // Deux doigts. Un peu de souplesse au-delà des bornes, puis retour.
    let pince = null;
    cadre.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 2) return;
      cancelAnimationFrame(anim);
      const m = milieu(e.touches);
      pince = { e0: ecart(e.touches), z0: z, a: ancre(m.x, m.y), m };
    }, { passive: true });
    cadre.addEventListener("touchmove", (e) => {
      if (!pince || e.touches.length !== 2) return;
      e.preventDefault();
      const m = milieu(e.touches);
      const voulu = pince.z0 * ecart(e.touches) / pince.e0;
      const souple = voulu < 1 ? 1 - (1 - voulu) * 0.35 : voulu > ZOOM_MAX ? ZOOM_MAX + (voulu - ZOOM_MAX) * 0.2 : voulu;
      pince.m = m;
      poser(souple, pince.a, m.x, m.y);
    }, { passive: false });
    const fin = (e) => {
      if (!pince || e.touches.length >= 2) return;
      const m = pince.m;
      pince = null;
      if (z !== borne(z)) animer(borne(z), m.x, m.y);
    };
    cadre.addEventListener("touchend", fin);
    cadre.addEventListener("touchcancel", fin);

    // Deux touches rapides : agrandir là, ou revenir à la page entière.
    doubleToucher(cadre, (x, y) => animer(z > 1.02 ? 1 : ZOOM_DOUBLE, x, y));

    // Sur l'ordinateur : Ctrl et la molette, ou le pincement du pavé tactile.
    // Un cran de molette vaut cent points, un pincement du pavé quelques-uns :
    // borné, le cran agrandit d'une fois et demie au plus.
    cadre.addEventListener("wheel", (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      cancelAnimationFrame(anim);
      const pas = Math.max(-40, Math.min(40, e.deltaY));
      poser(borne(z * Math.exp(-pas * 0.01)), ancre(e.clientX, e.clientY), e.clientX, e.clientY);
    }, { passive: false });

    bouton.addEventListener("click", (e) => {
      e.stopPropagation();
      const r = cadre.getBoundingClientRect();
      animer(1, r.left + r.width / 2, Math.max(r.top, 0) + 1);
    }, true);
    window.addEventListener("resize", () => { if (z > 1.001) doc.style.width = base() * z + "px"; });
  });
})();
`;

const etat = (nom) => ({
  nom,
  corps: { html: `<p class="zf-legende">${nom === "zoom" ? "Deux doigts sur la facture, ou deux touches rapides." : "L'écran tel qu'il est."}</p>${ecran}`, classeBody: "font-body antialiased", styleHtml: "--atlas-barre: 48px;" },
});

const nb = await composer({
  css,
  titre: "Zoomer sur la facture",
  surtitre: "",
  etapes: [
    { va: "zoom", mot: "Avec le zoom" },
    { va: "aujourdhui", mot: "Aujourd'hui" },
  ],
  etats: [etat("zoom"), etat("aujourdhui")],
  retouches: (etat, d) => {
    const s = document.createElement("style");
    s.textContent = d.style;
    document.head.appendChild(s);
    // L'écran de l'appli ne se zoome pas en entier : la planche non plus.
    document.querySelector('meta[name="viewport"]').setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover");

    for (const nom of ["zoom", "aujourdhui"]) {
      const bloc = etat(nom);
      bloc.querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
      const titre = bloc.querySelector("header h1");
      const surtitre = titre.nextElementSibling;
      if (titre.textContent !== "2026-000004" || surtitre.textContent !== "Devis") throw new Error("L'en-tête figé a changé.");
      titre.textContent = "La facture";
      surtitre.textContent = "Exemple";
      const retour = bloc.querySelector('header a[aria-label="Retour"]');
      retour.setAttribute("href", "/reglages");
      retour.dataset.dit = "Dans l'appli : retour aux Réglages.";
      bloc.querySelector('button[aria-label^="Ouvrir l"]').dataset.dit = "Dans l'appli : l'assistant s'ouvre.";

      // Une facture n'a ni l'astuce ni les lignes à toucher du devis.
      bloc.querySelector('[data-atlas="astuce-saut-de-page"]').remove();
      const pages = bloc.querySelector('[data-atlas="page-pdf"]').closest(".flex.flex-col.gap-3");
      pages.classList.add("zf-doc");
      pages.innerHTML = `<div></div><div style="position: relative;"><img data-atlas="page-pdf" aria-label="Page 1 sur 1" alt="" draggable="false" style="width: 100%; height: auto; display: block;"></div>`;
      const img = pages.querySelector("img");
      if (nom === "zoom") { img.src = d.facture; img.dataset.zfSource = ""; } else img.dataset.zfMeme = "";
      const cadre = document.createElement("div");
      cadre.className = "zf-cadre";
      pages.replaceWith(cadre);
      cadre.appendChild(pages);

      if (nom === "zoom") {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "zf-entiere";
        b.textContent = "Page entière";
        bloc.appendChild(b);
      }
    }
  },
  donnees: { style: STYLE, facture },
  scriptEnPlus: GESTES,
  sortie: ici("../../soignee/zoom-sur-la-facture.html"),
});
console.log(`Planche écrite : ${nb} caractères.`);
