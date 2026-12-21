// La planche « Les heures des rappels », posée sur le vrai écran Réglages,
// Notifications figé par `figer.mjs`. Seul le réglage s'y ajoute : une ligne
// « Heures des rappels » au bas de « Ce que vous réglez », sous les quatre
// rappels qu'elle fait taire, et au-dessus des deux alertes toujours
// signalées (la réponse d'un client sonne à toute heure ; le lien de devis
// expiré, lui, passe par la même tournée et attend les mêmes heures). Aucune
// ligne existante ne bouge ni ne change de mots.
//
// Ce qui est tranché, et que la planche montre :
//   · la ligne n'existe que si au moins un rappel sonne sur le téléphone
//     (rappel allumé ET sa Notification allumée) ; sinon elle s'efface,
//     comme le délai d'un rappel éteint ;
//   · aucune limite d'heure : sa décision du 20 décembre 2026, « je veux pas
//     de limite de temps pour les rappels, les utilisateurs choisiront d'eux
//     même ». Chaque heure fait le tour du cadran (23 h, puis 0 h) ; une fin
//     avant le début franchit minuit ; une fin égale au début, c'est toute
//     la journée ;
//   · un rappel né hors de ces heures attend l'heure de début.
//
// Usage :
//   node appli/scripts/heures-des-rappels/composer.mjs <dossier de figer.mjs> appli/heures-des-rappels.html
// puis, pour la parcourir comme lui :
//   node scripts/planche-figee/parcourir.mjs <planche absolue> <dossier des images> …
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, sortieDonnee] = process.argv.slice(2);
if (!D || !sortieDonnee) throw new Error("Usage : node composer.mjs <dossier figé> <planche.html>");
const sortie = resolve(sortieDonnee);
const etats = JSON.parse(readFileSync(`${D}/etats.json`, "utf8"));
const css = readFileSync(`${D}/css.txt`, "utf8");

// Ce qui pilote la planche, état par état. Chaque geste répond : les
// interrupteurs basculent pour de vrai, les délais et le rythme changent,
// les heures se règlent et la phrase dessous les suit ; ce que la planche
// ne propose pas de changer dit « Comme aujourd'hui. ».
const PILOTE = `
(() => {
  const VERT = "var(--atlas-plein, #7d9a6d)";
  const GRIS = "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent)";
  const ENCRE = "var(--atlas-ink, #1c1c1a)";
  const ENCRE_DOUCE = "var(--atlas-inkSoft, #4a4a44)";
  const ETEINT = "var(--atlas-chevron, rgba(28,28,26,0.28))";
  const TUILE_ETEINTE = "background-color: color-mix(in srgb, var(--atlas-ink, #1c1c1a) 6%, transparent); color: var(--atlas-inkSoft, #4a4a44)";
  const h = (n) => n + "\\u00a0h";

  let minuteur = null;
  const dire = (t) => {
    const d = document.querySelector(".planche-dit");
    d.textContent = t; d.classList.add("visible");
    clearTimeout(minuteur); minuteur = setTimeout(() => d.classList.remove("visible"), 3200);
  };

  const basculer = (b, allume) => {
    b.setAttribute("aria-checked", String(allume));
    b.style.backgroundColor = allume ? VERT : GRIS;
    b.firstElementChild.style.left = allume ? "23px" : "3px";
  };

  const rangees = (portee) => [...portee.querySelectorAll('[data-atlas="rappel-nom"]')].map((n) => n.closest(".relative"));
  const sonne = (portee) => rangees(portee).some((r) => {
    const principal = r.querySelector(':scope > div > button[role="switch"]');
    const notif = r.querySelector('[data-atlas="notification-du-type"] button[role="switch"]');
    return principal.getAttribute("aria-checked") === "true" && notif && notif.getAttribute("aria-checked") === "true";
  });
  const majHeures = (portee, parler) => {
    const ligne = portee.querySelector("[data-heures]");
    const avant = !ligne.hidden;
    ligne.hidden = !sonne(portee);
    if (!parler || avant === !ligne.hidden) return;
    dire(ligne.hidden ? "Plus aucun rappel ne sonne sur le téléphone : Heures des rappels s'efface." : "Heures des rappels apparaît, en bas de Ce que vous réglez.");
  };

  const peindreHeures = (ligne) => {
    const debut = Number(ligne.dataset.debut), fin = Number(ligne.dataset.fin);
    ligne.querySelector("[data-valeur=debut]").textContent = h(debut);
    ligne.querySelector("[data-valeur=fin]").textContent = h(fin);
    ligne.querySelector("[data-attend]").textContent = h(debut);
    ligne.querySelector("[data-hors]").hidden = debut === fin;
    ligne.querySelector("[data-toute]").hidden = debut !== fin;
  };

  const depuis = (n) => (n <= 1 ? "depuis hier" : "depuis " + n + " jours");
  const peindreDelai = (rangee, n) => {
    const champ = rangee.querySelector('input[inputmode="numeric"]');
    champ.value = String(n); champ.setAttribute("value", String(n));
    const [moins, plus] = rangee.querySelectorAll('button[aria-label="Un jour de moins"], button[aria-label="Un jour de plus"]');
    moins.style.color = n <= 1 ? ETEINT : ENCRE;
    plus.style.color = n >= 90 ? ETEINT : ENCRE;
    const unite = rangee.querySelector('[data-atlas="rappel-unite"]');
    unite.textContent = (n === 1 ? "jour" : "jours") + unite.textContent.replace(/^jours?/, "");
    const carte = rangee.querySelector('[data-atlas="apercu-rappel"]');
    const marche = document.createTreeWalker(carte, NodeFilter.SHOW_TEXT);
    for (let t = marche.nextNode(); t; t = marche.nextNode()) t.nodeValue = t.nodeValue.replace(/depuis (hier|\\d+ jours)/, depuis(n));
  };

  document.addEventListener("submit", (ev) => ev.preventDefault(), true);
  document.addEventListener("input", (ev) => {
    const champ = ev.target.closest('input[inputmode="numeric"]');
    if (!champ) return;
    const n = Number(champ.value);
    if (Number.isInteger(n) && n >= 1 && n <= 90) peindreDelai(champ.closest(".relative"), n);
  }, true);

  document.addEventListener("click", (ev) => {
    const t = ev.target;
    const portee = t.closest("[data-planche]");
    if (!portee) return;
    const arreter = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };

    const pas = t.closest("[data-heure]");
    if (pas) {
      arreter();
      const ligne = pas.closest("[data-heures]");
      const [borne, sens] = pas.dataset.heure.split("-");
      ligne.dataset[borne] = String((Number(ligne.dataset[borne]) + (sens === "plus" ? 1 : 23)) % 24);
      peindreHeures(ligne);
      return;
    }

    const jour = t.closest('button[aria-label="Un jour de moins"], button[aria-label="Un jour de plus"]');
    if (jour) {
      arreter();
      const rangee = jour.closest(".relative");
      const champ = rangee.querySelector('input[inputmode="numeric"]');
      const n = Number(champ.value) + (jour.getAttribute("aria-label").endsWith("plus") ? 1 : -1);
      if (n < 1 || n > 90) { dire(n < 1 ? "Un jour au moins." : "Quatre-vingt-dix jours au plus."); return; }
      peindreDelai(rangee, n);
      return;
    }

    const rythme = t.closest("[data-rythme]");
    if (rythme) {
      arreter();
      const freres = [...rythme.parentElement.children];
      const pris = freres.find((b) => b.getAttribute("aria-pressed") === "true");
      if (pris === rythme) return;
      const stylePris = pris.getAttribute("style");
      pris.setAttribute("style", rythme.getAttribute("style"));
      pris.setAttribute("aria-pressed", "false");
      rythme.setAttribute("style", stylePris);
      rythme.setAttribute("aria-pressed", "true");
      return;
    }

    const notif = t.closest('[data-atlas="notification-du-type"] button[role="switch"]');
    if (notif) {
      arreter();
      basculer(notif, notif.getAttribute("aria-checked") !== "true");
      majHeures(portee, true);
      return;
    }

    const principal = t.closest('button[role="switch"]');
    if (principal && principal.parentElement.closest(".relative")?.querySelector('[data-atlas="rappel-nom"]')) {
      arreter();
      const allume = principal.getAttribute("aria-checked") !== "true";
      const tete = principal.parentElement;
      const [tuile, nom] = tete.children;
      if (!tuile.dataset.styleAllume) tuile.dataset.styleAllume = tuile.getAttribute("style");
      basculer(principal, allume);
      tuile.setAttribute("style", allume ? tuile.dataset.styleAllume : TUILE_ETEINTE);
      nom.style.color = allume ? ENCRE : ENCRE_DOUCE;
      for (let suite = tete.nextElementSibling; suite; suite = suite.nextElementSibling) suite.hidden = !allume;
      majHeures(portee, true);
      return;
    }
  }, true);

  document.querySelectorAll("[data-planche]").forEach((portee) => {
    portee.querySelectorAll("[data-heures]").forEach(peindreHeures);
    majHeures(portee, false);
  });
})();
`;

function retouches(etat) {
  const style = document.createElement("style");
  style.textContent = `
    .planche-tete h1 { margin-top: 0; }
    .planche-tete p:empty { display: none; }
    .planche-tete { position: relative; z-index: 70; }
    .planche-etapes { flex-wrap: nowrap; }
    [data-heures] [data-valeur] { min-width: 54px; text-align: center; white-space: nowrap; }
  `;
  document.head.appendChild(style);

  const fabriquer = (html) => {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
  const carteDe = (racine, titre) =>
    [...racine.querySelectorAll("h2")].find((h) => h.textContent.trim() === titre).closest("section").querySelector(":scope > div");

  // Le tracé d'un réveil : l'heure à laquelle quelque chose sonne. Au même
  // trait que les autres pastilles de l'écran (24, 1,6, bouts ronds).
  const REVEIL =
    '<svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><circle cx="12" cy="13" r="7"></circle><path d="M12 9.5V13l2.5 1.5"></path><path d="M4 7.5 7.5 4M20 7.5 16.5 4"></path><path d="M7 19.5 5.5 21M17 19.5 18.5 21"></path></svg>';

  // La ligne neuve est faite des pièces de la page elle-même, prises sur
  // « Facture impayée » et sur les alertes d'en bas : mêmes classes, mêmes
  // tailles, mêmes couleurs. Rien n'est redessiné.
  const poserLesHeures = (racine) => {
    const carte = carteDe(racine, "Ce que vous réglez");
    const modele = [...carte.children].at(-1);
    const ligne = modele.cloneNode(false);
    ligne.setAttribute("data-heures", "");
    ligne.dataset.debut = "8";
    ligne.dataset.fin = "20";
    ligne.appendChild(modele.firstElementChild.cloneNode(true));

    const tete = modele.children[1].cloneNode(false);
    const pastille = carteDe(racine, "Ce qui vous est toujours signalé").querySelector("span.grid.h-10.w-10").cloneNode(false);
    pastille.innerHTML = REVEIL;
    const nom = modele.querySelector('[data-atlas="rappel-nom"]').cloneNode(false);
    nom.removeAttribute("data-atlas");
    nom.textContent = "Heures des rappels";
    tete.append(pastille, nom);
    ligne.appendChild(tete);

    ligne.appendChild(modele.querySelector('[data-atlas="notification-du-type"] > p').cloneNode(true));

    const delai = modele.children[2];
    const grille = delai.cloneNode(false);
    grille.className = "text-[15px]";
    grille.setAttribute(
      "style",
      `${delai.getAttribute("style")};display:grid;grid-template-columns:auto auto;justify-content:start;align-items:center;column-gap:10px;row-gap:6px`
    );
    const capsuleModele = delai.querySelector("span.inline-flex");
    const capsule = (borne, plusTot, plusTard) => {
      const c = capsuleModele.cloneNode(true);
      const [moins, champ, plus] = c.children;
      moins.removeAttribute("disabled");
      plus.removeAttribute("disabled");
      // Le « moins » copié est celui de « Facture impayée », grisé à un jour :
      // sans limite d'heure, aucun bouton ne l'est.
      moins.setAttribute("style", plus.getAttribute("style"));
      moins.setAttribute("aria-label", plusTot);
      plus.setAttribute("aria-label", plusTard);
      moins.dataset.heure = `${borne}-moins`;
      plus.dataset.heure = `${borne}-plus`;
      const valeur = document.createElement("span");
      valeur.setAttribute("style", champ.getAttribute("style"));
      valeur.dataset.valeur = borne;
      champ.replaceWith(valeur);
      return c;
    };
    const mot = (texte) => {
      const s = document.createElement("span");
      s.textContent = texte;
      return s;
    };
    grille.append(
      mot("De"),
      capsule("debut", "Commencer une heure plus tôt", "Commencer une heure plus tard"),
      mot("à"),
      capsule("fin", "Finir une heure plus tôt", "Finir une heure plus tard")
    );
    ligne.appendChild(grille);

    const phrase = [...modele.querySelectorAll("p")].find((p) => p.textContent.startsWith("S'arrête dès que")).cloneNode(true);
    const gras = phrase.querySelector("b");
    gras.setAttribute("data-attend", "");
    const hors = document.createElement("span");
    hors.setAttribute("data-hors", "");
    hors.append("Hors de ces heures, ils attendent ", gras, ".");
    const toute = document.createElement("span");
    toute.setAttribute("data-toute", "");
    toute.textContent = "Toute la journée.";
    toute.hidden = true;
    phrase.replaceChildren(hors, toute);
    ligne.appendChild(phrase);

    carte.appendChild(ligne);
  };

  for (const nom of ["sonne", "rien"]) {
    const racine = etat(nom);
    poserLesHeures(racine);
    // Ce que la planche ne propose pas de changer.
    racine.querySelectorAll("button, a").forEach((b) => {
      const propose =
        b.matches("[data-heure], [data-rythme]") ||
        b.closest('[data-atlas="notification-du-type"]') ||
        /^Un jour de (moins|plus)$/.test(b.getAttribute("aria-label") ?? "") ||
        (b.getAttribute("role") === "switch" && b.parentElement.closest(".relative")?.querySelector('[data-atlas="rappel-nom"]'));
      if (!propose && !b.dataset.dit) b.setAttribute("data-dit", "Comme aujourd'hui.");
      b.removeAttribute("disabled");
    });
  }

  // Les liens et les formulaires de l'appli ne mènent nulle part ici.
  document.querySelectorAll("a[href]").forEach((a) => a.removeAttribute("href"));
  document.querySelectorAll('button[type="submit"]').forEach((b) => b.setAttribute("type", "button"));
  document.querySelectorAll("form").forEach((f) => f.removeAttribute("action"));
  document.querySelectorAll('link[rel="preload"], link[rel="prefetch"]').forEach((l) => l.remove());
}

const taille = await composer({
  css,
  titre: "Les heures des rappels",
  surtitre: "",
  etapes: [
    { va: "sonne", mot: "Deux rappels sonnent" },
    { va: "rien", mot: "Aucun ne sonne" },
  ],
  etats: [
    { nom: "sonne", corps: etats.sonne },
    { nom: "rien", corps: etats.rien },
  ],
  retouches,
  scriptEnPlus: PILOTE,
  sortie,
});
console.log("planche", taille, "octets");
