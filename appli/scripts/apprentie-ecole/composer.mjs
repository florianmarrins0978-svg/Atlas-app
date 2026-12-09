// La planche « Une apprentie dans l'équipe », posée sur les vrais écrans figés
// par `figer.mjs` (sa demande du 9 décembre 2026 : « J'ai une apprentie, il
// faudrait pouvoir dans les équipes cocher apprentie quand c'en est un et
// rentrer ses dates pour que sur le planning elle s'affiche d'une certaine
// couleur comme les jours fériés. Fais une planche »).
//
// Seul le changement proposé s'ajoute aux écrans figés :
//   • la fiche de Léa (son rond, dans Réglages, Équipe) gagne « En
//     apprentissage » et ses jours d'école, par périodes ou chaque semaine ;
//   • sous son nom, la ligne dit quand elle est à l'école ;
//   • au planning, ses jours d'école peignent la case comme le férié, dans une
//     couleur à elle (violet pâle), nommée sous le mois et réglable dans
//     « Couleurs » comme le férié ;
//   • la fiche du jour et la liste de la semaine la nomment (« Léa à
//     l'école »), et son prénom se grise dans les salariés à cocher.
//   • ses dates s'importent aussi du calendrier du CFA (sa demande du même
//     jour : « soit en l'important avec les fichiers, soit en le prenant en
//     photo […] un PDF ou manuellement ») : la vraie feuille d'ajout de
//     document, « Cause lit le document », puis ce qu'il a lu, à vérifier.
//
// Tout est VIVANT : décocher l'apprentissage, changer de mode, toucher un jour
// de la semaine, modifier une date, ajouter ou retirer une période, choisir
// une autre couleur repeint le mois, la pastille, la liste et la ligne de
// Léa (`CLAUDE.md` §3 bis, 2 quater).
//
// Usage :
//   node appli/scripts/apprentie-ecole/composer.mjs <dossier de figer.mjs> appli/soignee/apprentie-ecole.html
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

// Ce qui fait vivre la planche. L'état de Léa tient dans `etat` ; `peindre()`
// le répercute partout où l'appli le montrerait.
const PILOTE = `
(() => {
  const AUJOURDHUI = "2026-12-09";
  const MOIS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
  const JOURS = ["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"];
  const etat = {
    apprentie: true,
    mode: "periodes",
    jours: [1, 2],
    du: "2026-09-01",
    au: "2027-08-31",
    periodes: [["2026-12-14", "2026-12-18"], ["2027-01-11", "2027-01-15"], ["2027-02-01", "2027-02-05"]],
    lues: [],
  };
  // Ce que Cause lirait sur le calendrier du CFA : une semaine par mois,
  // dont les trois déjà saisies à la main (elles ne se doublent pas).
  const LUES = [
    ["2026-12-14", "2026-12-18"], ["2027-01-11", "2027-01-15"], ["2027-02-01", "2027-02-05"], ["2027-03-08", "2027-03-12"],
    ["2027-03-22", "2027-03-26"], ["2027-05-10", "2027-05-14"], ["2027-05-31", "2027-06-04"], ["2027-06-21", "2027-06-25"],
  ];
  const jourDeSemaine = (iso) => new Date(iso + "T12:00:00").getDay();
  const estEcole = (iso) => {
    if (!etat.apprentie) return false;
    const js = jourDeSemaine(iso);
    if (js === 0 || js === 6) return false;
    if (etat.mode === "periodes") return etat.periodes.some(([a, b]) => a && b && a <= iso && iso <= b);
    return etat.du <= iso && iso <= etat.au && etat.jours.includes(js);
  };
  const jourMois = (iso) => { const [, m, j] = iso.split("-").map(Number); return (j === 1 ? "1er" : j) + " " + MOIS[m - 1]; };
  const duAu = ([a, b]) => "Du " + (a.slice(0, 7) === b.slice(0, 7) ? (Number(a.slice(8)) === 1 ? "1er" : Number(a.slice(8))) : jourMois(a)) + " au " + jourMois(b);
  const ensemble = (mots) => mots.length < 2 ? mots.join("") : mots.slice(0, -1).join(", ") + " et " + mots[mots.length - 1];
  const phraseDeLea = () => {
    if (etat.mode === "periodes") {
      const prochaine = etat.periodes.filter(([a, b]) => a && b && b >= AUJOURDHUI).sort((x, y) => (x[0] < y[0] ? -1 : 1))[0];
      if (!prochaine) return "Aucune date d'école";
      return "À l'école d" + duAu(prochaine).slice(1);
    }
    if (!etat.jours.length) return "Aucun jour d'école";
    return "À l'école " + ensemble([...etat.jours].sort().map((j) => "le " + JOURS[j]));
  };

  const peindre = () => {
    document.querySelectorAll('[data-atlas="grille-mois"] button[data-jour]').forEach((b) => {
      const num = b.querySelector("span.text-\\\\[17px\\\\]");
      if (!("fondInitial" in b.dataset)) {
        b.dataset.fondInitial = b.style.background;
        b.dataset.labelInitial = b.getAttribute("aria-label") || "";
        if (num) { b.dataset.numCouleur = num.style.color; b.dataset.numPoids = num.style.fontWeight; }
      }
      const iso = b.dataset.jour;
      const ecole = estEcole(iso) && !b.dataset.ferie && b.getAttribute("aria-pressed") !== "true";
      b.toggleAttribute("data-ecole", ecole);
      b.style.background = ecole ? "var(--atlas-etat-ecole)" : b.dataset.fondInitial;
      b.setAttribute("aria-label", b.dataset.labelInitial.replace(/(décembre)/, ecole ? "$1, Léa à l'école" : "$1"));
      if (num && iso !== AUJOURDHUI) {
        num.style.color = ecole ? "var(--atlas-etat-ecole-texte)" : b.dataset.numCouleur;
        num.style.fontWeight = ecole ? "600" : b.dataset.numPoids;
      }
    });
    document.querySelectorAll("[data-pastille-ecole]").forEach((p) => { p.hidden = !estEcole(p.dataset.pastilleEcole); });
    document.querySelectorAll("[data-legende-ecole]").forEach((l) => { l.hidden = !etat.apprentie; });
    document.querySelectorAll("[data-ligne-de-lea]").forEach((l) => {
      l.hidden = !etat.apprentie;
      l.querySelector("[data-phrase]").textContent = phraseDeLea();
    });
    document.querySelectorAll('[data-choix="3"]').forEach((c) => {
      const absente = estEcole("2026-12-15");
      c.dataset.absente = absente ? "1" : "";
      c.style.color = absente ? "var(--atlas-muted, #8a8578)" : (c.getAttribute("aria-pressed") === "true" ? "var(--atlas-ink, #1c1c1a)" : "var(--atlas-or, #B98B47)");
      c.style.cursor = absente ? "not-allowed" : "pointer";
      const mot = c.querySelector("[data-a-l-ecole]");
      if (mot) mot.hidden = !absente;
    });
    document.querySelectorAll("[data-apprentissage]").forEach((bloc) => {
      const bascule = bloc.querySelector("[data-bascule-apprentie]");
      bascule.setAttribute("aria-checked", String(etat.apprentie));
      bascule.style.backgroundColor = etat.apprentie ? "var(--atlas-plein, #7d9a6d)" : "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent)";
      bascule.firstElementChild.style.transform = etat.apprentie ? "translateX(20px)" : "none";
      bloc.querySelector("[data-panneau-ecole]").hidden = !etat.apprentie;
      bloc.querySelectorAll("[data-mode]").forEach((m) => {
        const oui = m.dataset.mode === etat.mode;
        m.setAttribute("aria-pressed", String(oui));
        m.style.boxShadow = oui ? "inset 0 0 0 2px var(--atlas-rust, #2f3b2f)" : "inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12))";
      });
      bloc.querySelectorAll("[data-panneau]").forEach((p) => { p.hidden = p.dataset.panneau !== etat.mode; });
      bloc.querySelectorAll("[data-jour-ecole]").forEach((j) => {
        const oui = etat.jours.includes(Number(j.dataset.jourEcole));
        j.setAttribute("aria-pressed", String(oui));
        j.style.boxShadow = oui ? "inset 0 0 0 2px var(--atlas-rust, #2f3b2f)" : "inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12))";
      });
    });
  };

  // Les périodes se redessinent à chaque ajout ou retrait, dans la fiche.
  const LIGNE = document.querySelector("template[data-modele-periode]");
  const dessinerPeriodes = () => {
    document.querySelectorAll("[data-liste-periodes]").forEach((liste) => {
      liste.replaceChildren();
      etat.periodes.forEach(([a, b], i) => {
        const l = LIGNE.content.firstElementChild.cloneNode(true);
        l.dataset.index = i;
        const [du, au] = l.querySelectorAll("input");
        du.value = a; au.value = b; au.min = a;
        liste.appendChild(l);
      });
    });
  };

  // Ce que Cause a lu, à vérifier avant de l'ajouter : chaque ligne se retire.
  const LUE = document.querySelector("template[data-modele-lue]");
  const dessinerLues = () => {
    const n = etat.lues.length;
    document.querySelectorAll("[data-titre-lues]").forEach((t) => {
      t.textContent = n ? "Cause a lu " + n + (n > 1 ? " périodes" : " période") : "Aucune période gardée";
    });
    document.querySelectorAll("[data-ajouter-lues]").forEach((b) => { b.style.opacity = n ? "1" : "0.4"; });
    document.querySelectorAll("[data-liste-lues]").forEach((liste) => {
      liste.replaceChildren();
      etat.lues.forEach((p, i) => {
        const l = LUE.content.firstElementChild.cloneNode(true);
        l.dataset.lue = i;
        l.querySelector("[data-texte-lue]").textContent = duAu(p);
        liste.appendChild(l);
      });
    });
  };

  const couleur = (fond, texte) => {
    const r = document.documentElement.style;
    r.setProperty("--atlas-etat-ecole", fond);
    r.setProperty("--atlas-etat-ecole-texte", texte || "color-mix(in srgb, " + fond + " 38%, #1c1c1a)");
    document.querySelectorAll('[data-atlas="couleur-planning-ecole-valeur"]').forEach((v) => (v.textContent = fond.toUpperCase()));
    document.querySelectorAll('[data-atlas="couleur-planning-ecole"]').forEach((v) => (v.value = fond));
    document.querySelectorAll("[data-raccourci-ecole]").forEach((b) => {
      const oui = b.dataset.raccourciEcole === fond.toLowerCase();
      b.setAttribute("aria-pressed", String(oui));
      b.style.boxShadow = oui ? "0 0 0 2px var(--atlas-cream, #f5f3ee), 0 0 0 4px var(--atlas-or, #B98B47)" : "inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12))";
    });
  };

  document.addEventListener("click", (ev) => {
    const t = ev.target;
    const stop = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    // Vers Équipe : l'écran s'ouvre sur ses salariés, là où vit Léa.
    const va = t.closest("[data-va]");
    if (va && va.dataset.va === "equipe") {
      setTimeout(() => document.querySelector('[data-planche="equipe"] [data-atlas="vos-salaries"]')?.scrollIntoView(), 30);
      return;
    }
    // Une source choisie : Cause lit, puis montre ce qu'il a lu.
    if (t.closest("[data-source-calendrier]")) {
      etat.lues = LUES.map((p) => [...p]);
      dessinerLues();
      setTimeout(() => {
        if (!document.querySelector('[data-planche="lecture"]').hidden) document.querySelector("[data-lecture-finie]").click();
      }, 1900);
      return;
    }
    const retirerLue = t.closest("[data-retirer-lue]");
    if (retirerLue) { stop(); etat.lues.splice(Number(retirerLue.closest("[data-lue]").dataset.lue), 1); dessinerLues(); return; }
    const ajouter = t.closest("[data-ajouter-lues]");
    if (ajouter) {
      if (!etat.lues.length) { stop(); const d = document.querySelector(".planche-dit"); d.textContent = "Aucune période à ajouter."; d.classList.add("visible"); setTimeout(() => d.classList.remove("visible"), 2600); return; }
      const deja = new Set(etat.periodes.map(([a, b]) => a + b));
      const neuves = etat.lues.filter(([a, b]) => !deja.has(a + b));
      etat.periodes = [...etat.periodes, ...neuves.map((p) => [...p])].sort((x, y) => ((x[0] || "9") < (y[0] || "9") ? -1 : 1));
      etat.mode = "periodes";
      dessinerPeriodes();
      peindre();
      ajouter.dataset.dit = neuves.length === 0 ? "Elles y sont déjà." : neuves.length === 1 ? "1 période ajoutée." : neuves.length + " périodes ajoutées.";
      return;
    }
    if (t.closest("[data-bascule-apprentie]")) { stop(); etat.apprentie = !etat.apprentie; peindre(); return; }
    const mode = t.closest("[data-mode]");
    if (mode) { stop(); etat.mode = mode.dataset.mode; peindre(); return; }
    const jour = t.closest("[data-jour-ecole]");
    if (jour) {
      stop();
      const n = Number(jour.dataset.jourEcole);
      etat.jours = etat.jours.includes(n) ? etat.jours.filter((j) => j !== n) : [...etat.jours, n];
      peindre();
      return;
    }
    if (t.closest("[data-ajouter-periode]")) { stop(); etat.periodes.push(["", ""]); dessinerPeriodes(); peindre(); return; }
    const retirer = t.closest("[data-retirer-periode]");
    if (retirer) { stop(); etat.periodes.splice(Number(retirer.closest("[data-index]").dataset.index), 1); dessinerPeriodes(); peindre(); return; }
    const raccourci = t.closest("[data-raccourci-ecole]");
    if (raccourci) { stop(); couleur(raccourci.dataset.raccourciEcole, raccourci.dataset.texte); return; }
    const lea = t.closest('[data-choix="3"]');
    if (lea) {
      stop();
      if (lea.dataset.absente) { const d = document.querySelector(".planche-dit"); d.textContent = "Léa est à l'école ce jour-là."; d.classList.add("visible"); setTimeout(() => d.classList.remove("visible"), 2600); return; }
      const oui = lea.getAttribute("aria-pressed") !== "true";
      lea.setAttribute("aria-pressed", String(oui));
      lea.style.textDecoration = oui ? "underline" : "none";
      peindre();
      return;
    }
    const caseDuMois = t.closest('[data-atlas="grille-mois"] button[data-jour]');
    if (caseDuMois && !caseDuMois.dataset.va) {
      stop();
      const d = document.querySelector(".planche-dit");
      d.textContent = caseDuMois.hasAttribute("data-ecole") ? "Léa à l'école ce jour-là." : caseDuMois.dataset.ferie ? "Férié, " + caseDuMois.dataset.ferie + "." : "Comme aujourd'hui.";
      d.classList.add("visible");
      setTimeout(() => d.classList.remove("visible"), 2600);
    }
  }, true);

  // Les dates se tapent pour de vrai : le mois suit.
  document.addEventListener("change", (ev) => {
    const t = ev.target;
    const ligne = t.closest("[data-index]");
    if (ligne) {
      const [du, au] = ligne.querySelectorAll("input");
      etat.periodes[Number(ligne.dataset.index)] = [du.value, au.value];
      au.min = du.value;
    } else if (t.matches("[data-borne]")) {
      etat[t.dataset.borne] = t.value;
    } else return;
    peindre();
  }, true);
  document.addEventListener("input", (ev) => {
    if (ev.target.matches('[data-atlas="couleur-planning-ecole"]')) couleur(ev.target.value);
  }, true);

  couleur("#e1cdf0", "#6a4a8c");
  dessinerPeriodes();
  dessinerLues();
  peindre();
})();
`;

function retouches(etat, donnees) {
  const style = document.createElement("style");
  style.textContent = `
    .planche-tete h1 { margin-top: 0; }
    .planche-tete p:empty { display: none; }
    .planche-tete { position: relative; z-index: 70; }
    .planche-etapes { flex-wrap: nowrap; }
  `;
  document.head.appendChild(style);

  const fabriquer = (html) => {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
  const commeAujourdhui = (racine) =>
    racine.querySelectorAll("a, button").forEach((b) => {
      if (!b.dataset.va && !b.dataset.dit && !b.hidden) b.setAttribute("data-dit", "Comme aujourd'hui.");
    });
  const LIGNE = "var(--atlas-line, rgba(28,28,26,0.12))";
  const choixStyle = "font-family:var(--font-body);background:var(--atlas-card, #faf9f5);color:var(--atlas-ink, #1c1c1a);transition:box-shadow 180ms ease-out;-webkit-tap-highlight-color:transparent";
  // `styleValeurReglage` (`LigneReglage.tsx`), celui des dates d'une absence.
  const styleDate = "font-family:var(--font-display);font-size:18px;line-height:1.3;color:var(--atlas-ink, #1c1c1a);background:transparent;border:0;outline:none;padding:0;width:100%;font-variant-numeric:lining-nums";
  const PLUS = '<svg aria-hidden="true" viewBox="0 0 24 24" class="h-5 w-5 flex-none" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>';
  const FEUILLET = '<svg aria-hidden="true" viewBox="0 0 24 24" class="h-5 w-5 flex-none" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3.5H14l4 4v13H6.5z"></path><path d="M14 3.5v4h4M9.5 12.5h5M9.5 16h5"></path></svg>';
  const CROIX = '<svg aria-hidden="true" viewBox="0 0 24 24" class="h-5 w-5 flex-none" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"></path></svg>';
  // La case violette du mois, en petit : la même que la légende du férié.
  const carre = (taille, rayon) =>
    `<i aria-hidden="true" class="block flex-shrink-0" style="width:${taille}px;height:${taille}px;border-radius:${rayon}px;background:var(--atlas-etat-ecole)"></i>`;

  // Le modèle d'une période, que le pilote recopie : « Du », « Au », et la
  // croix qui la retire. Les dates d'une absence, au pixel près.
  document.body.appendChild(
    fabriquer(`<template data-modele-periode><div class="relative grid items-end gap-[14px] py-3.5" style="grid-template-columns:1fr 1fr 44px">
      <span aria-hidden="true" class="absolute inset-x-0 top-0 h-px" style="background-color:${LIGNE}"></span>
      <label class="block min-w-0"><span class="block text-[14px] font-semibold" style="color:var(--atlas-inkSoft, #4a4a44)">Du</span>
        <input type="date" aria-label="Premier jour d'école" class="mt-[3px] block" style="${styleDate}"></label>
      <label class="block min-w-0"><span class="block text-[14px] font-semibold" style="color:var(--atlas-inkSoft, #4a4a44)">Au</span>
        <input type="date" aria-label="Dernier jour d'école" class="mt-[3px] block" style="${styleDate}"></label>
      <button type="button" data-retirer-periode aria-label="Retirer cette période" class="grid h-11 w-11 place-items-center rounded-full" style="color:var(--atlas-muted, #8a8578)">${CROIX}</button>
    </div></template>`)
  );

  // ─── Réglages, Équipe ────────────────────────────────────────────────────
  // Sous le nom de Léa, ce que la ligne « Vous » fait déjà avec « Sur les
  // chantiers » : le champ et sa petite ligne, dans la même colonne.
  const equipe = etat("equipe");
  const champLea = equipe.querySelector('input[aria-label="Nom du salarié 3"]');
  const colonne = fabriquer('<span class="min-w-0 flex-1"></span>');
  champLea.before(colonne);
  colonne.appendChild(champLea);
  champLea.className = "block w-full border-0 bg-transparent p-0 outline-none";
  colonne.appendChild(
    fabriquer(`<span data-ligne-de-lea class="mt-0.5 flex items-center gap-[7px] text-[14px] leading-[1.4]" style="color:var(--atlas-inkSoft, #4a4a44)">${carre(10, 3)}<span data-phrase></span></span>`)
  );
  equipe.querySelectorAll('[data-atlas="ouvrir-fiche-salarie"]')[2].setAttribute("data-va", "fiche");
  commeAujourdhui(equipe);

  // ─── La fiche de Léa ─────────────────────────────────────────────────────
  const fiche = etat("fiche");
  const champFiche = fiche.querySelector('input[aria-label="Nom du salarié 3"]');
  const colonneFiche = colonne.cloneNode(true);
  champFiche.replaceWith(colonneFiche);
  colonneFiche.querySelector("input").value = "Léa";
  const annuler = fiche.querySelector('[data-atlas="annuler-photo"]');
  // Tout s'enregistre au fur et à mesure, comme « Couleurs » : « Annuler »
  // mentirait. Le mot change, la ligne reste à sa place.
  annuler.textContent = "Fermer";
  annuler.setAttribute("data-va", "equipe");
  fiche.querySelector('button[aria-label="Refermer"]').setAttribute("data-va", "equipe");
  const JOURS = [["Lun", 1], ["Mar", 2], ["Mer", 3], ["Jeu", 4], ["Ven", 5]];
  annuler.before(
    fabriquer(`
    <div data-apprentissage class="relative mt-5 w-full text-left">
      <span aria-hidden="true" class="absolute inset-x-0 top-0 h-px" style="background-color:${LIGNE}"></span>
      <div class="flex min-h-[64px] items-center gap-3.5">
        <span class="min-w-0 flex-1" style="font-family:var(--font-display);font-size:18px;line-height:1.25;color:var(--atlas-ink, #1c1c1a)">En apprentissage</span>
        <button type="button" role="switch" aria-checked="true" aria-label="En apprentissage" data-bascule-apprentie class="relative h-[32px] w-[52px] flex-none rounded-full" style="background-color:var(--atlas-plein, #7d9a6d);transition:background-color .22s cubic-bezier(.22,.61,.36,1);-webkit-tap-highlight-color:transparent"><span aria-hidden="true" class="absolute left-[3px] top-[3px] h-[26px] w-[26px] rounded-full" style="background-color:var(--atlas-card, #faf9f5);box-shadow:0 1px 2px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 20%, transparent);transform:translateX(20px);transition:transform .24s cubic-bezier(.34,1.4,.5,1)"></span></button>
      </div>
      <div data-panneau-ecole>
        <p class="mb-2 mt-1 flex items-center gap-[7px] px-0.5 text-[15px] font-semibold" style="color:var(--atlas-inkSoft, #4a4a44)">${carre(10, 3)}À l'école</p>
        <div class="grid grid-cols-2 gap-2" role="group" aria-label="Comment elle va à l'école">
          <button type="button" data-mode="periodes" class="min-h-[50px] rounded-full border-0 px-2.5 text-[15.5px] font-semibold" style="${choixStyle}">Par périodes</button>
          <button type="button" data-mode="semaine" class="min-h-[50px] rounded-full border-0 px-2.5 text-[15.5px] font-semibold" style="${choixStyle}">Chaque semaine</button>
        </div>
        <div data-panneau="periodes" class="mt-3">
          <div data-liste-periodes></div>
          <div class="relative">
            <span aria-hidden="true" class="absolute inset-x-0 top-0 h-px" style="background-color:${LIGNE}"></span>
            <button type="button" data-ajouter-periode class="inline-flex min-h-[52px] cursor-pointer items-center gap-2 border-0 bg-transparent px-0.5 text-[16px] font-semibold" style="color:var(--atlas-or, #B98B47)">${PLUS}Ajouter une période</button>
          </div>
          <div class="relative">
            <span aria-hidden="true" class="absolute inset-x-0 top-0 h-px" style="background-color:${LIGNE}"></span>
            <button type="button" data-va="calendrier" data-atlas="importer-calendrier-ecole" class="inline-flex min-h-[52px] cursor-pointer items-center gap-2 border-0 bg-transparent px-0.5 text-[16px] font-semibold" style="color:var(--atlas-or, #B98B47)">${FEUILLET}Importer le calendrier de l'école</button>
          </div>
        </div>
        <div data-panneau="semaine" class="mt-3" hidden>
          <div class="grid grid-cols-5 gap-1.5" role="group" aria-label="Ses jours d'école">
            ${JOURS.map(([mot, n]) => `<button type="button" data-jour-ecole="${n}" class="min-h-[46px] rounded-full border-0 px-1 text-[15px] font-semibold" style="${choixStyle}">${mot}</button>`).join("")}
          </div>
          <div class="relative mt-3 grid grid-cols-2 gap-[18px] py-3.5">
            <span aria-hidden="true" class="absolute inset-x-0 top-0 h-px" style="background-color:${LIGNE}"></span>
            <label class="block min-w-0"><span class="block text-[14px] font-semibold" style="color:var(--atlas-inkSoft, #4a4a44)">Du</span>
              <input type="date" data-borne="du" value="2026-09-01" aria-label="Début de l'apprentissage" class="mt-[3px] block" style="${styleDate}"></label>
            <label class="block min-w-0"><span class="block text-[14px] font-semibold" style="color:var(--atlas-inkSoft, #4a4a44)">Au</span>
              <input type="date" data-borne="au" value="2027-08-31" aria-label="Fin de l'apprentissage" class="mt-[3px] block" style="${styleDate}"></label>
          </div>
        </div>
      </div>
    </div>`)
  );
  commeAujourdhui(fiche);

  // ─── Le calendrier de l'école : la VRAIE feuille « Ajouter un document »
  // (`AjoutDocument.tsx`, figée sur les véhicules), dont seuls le titre et la
  // phrase changent, comme `quoi` les change déjà. Ses trois sources, dont le
  // fichier qui prend le PDF ; puis « Cause lit le document », puis ce qu'il a
  // lu, à vérifier avant que rien n'entre dans les dates de Léa.
  const modele = document.createElement("template");
  modele.innerHTML = donnees.document;
  const feuilleDocument = modele.content.querySelector('[data-atlas="ajout-document-vehicule"]');
  const surLaFiche = (nom, contenu) => {
    const r = etat(nom);
    const champ = r.querySelector('input[aria-label="Nom du salarié 3"]');
    const c = colonne.cloneNode(true);
    champ.replaceWith(c);
    c.querySelector("input").value = "Léa";
    const feuille = r.querySelector(".atlas-feuille");
    const poignee = feuille.querySelector('button[aria-label="Refermer"]');
    feuille.replaceChildren(poignee, contenu);
    poignee.setAttribute("data-va", "fiche");
    commeAujourdhui(r);
    return r;
  };

  const calendrier = feuilleDocument.cloneNode(true);
  calendrier.setAttribute("data-atlas", "ajout-calendrier-ecole");
  calendrier.querySelectorAll('input[type="file"]').forEach((i) => i.remove());
  const [titreDoc, sousDoc] = calendrier.querySelectorAll("p");
  titreDoc.textContent = "Ajoutez le calendrier de l'école";
  sousDoc.textContent = "Cause y lit ses jours d'école.";
  calendrier.querySelectorAll(".overflow-hidden button").forEach((b) => {
    b.setAttribute("data-va", "lecture");
    b.setAttribute("data-source-calendrier", "");
  });
  [...calendrier.querySelectorAll("button")].at(-1).setAttribute("data-va", "fiche");
  surLaFiche("calendrier", calendrier);

  const lecture = surLaFiche(
    "lecture",
    fabriquer(`<div data-atlas="ajout-calendrier-ecole">
      <p class="flex flex-col items-center pb-9 pt-7 text-center text-[16px]" style="color:var(--atlas-inkSoft, #4a4a44)" data-atlas="lecture-en-cours">
        <span class="mb-3 motion-safe:animate-spin [animation-duration:1.4s]" style="color:var(--atlas-or, #B98B47)"><svg aria-hidden="true" focusable="false" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" style="flex:0 0 auto"><path d="M11 4l1.7 4.6L17.5 10l-4.8 1.6L11 16.5l-1.7-4.9L4.5 10l4.8-1.4z"></path><path d="M18 14.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"></path></svg></span>
        Cause lit le document
      </p>
      <button type="button" hidden data-va="relu" data-lecture-finie aria-label="Lu"></button>
    </div>`)
  );
  lecture.querySelector('button[aria-label="Refermer"]').removeAttribute("data-va");
  lecture.querySelector('button[aria-label="Refermer"]').setAttribute("data-dit", "Cause lit encore.");

  // Une ligne de ce qu'il a lu : la ligne de la plage (`LigneDeFeuille`), sa
  // case violette, et la croix qui l'écarte.
  document.body.appendChild(
    fabriquer(`<template data-modele-lue><div class="relative flex min-h-[60px] w-full items-center gap-3.5 px-0.5 text-[17px]" style="color:var(--atlas-ink, #1c1c1a)">
      <span aria-hidden="true" class="absolute inset-x-0 -top-px h-px" style="background-color:${LIGNE}"></span>
      ${carre(12, 3)}<span data-texte-lue class="min-w-0 flex-1"></span>
      <button type="button" data-retirer-lue aria-label="Écarter cette période" class="-mr-2.5 grid h-11 w-11 place-items-center rounded-full" style="color:var(--atlas-muted, #8a8578)">${CROIX}</button>
    </div></template>`)
  );
  surLaFiche(
    "relu",
    fabriquer(`<div data-atlas="relu-calendrier-ecole">
      <p data-titre-lues class="mt-1.5 text-[26px] leading-[1.15]" style="font-family:var(--font-display);color:var(--atlas-ink, #1c1c1a)"></p>
      <p class="mb-3.5 mt-2 text-[15px] leading-[1.45]" style="color:var(--atlas-inkSoft, #4a4a44)">Vérifiez-les avant de les ajouter.</p>
      <div data-liste-lues class="overflow-hidden rounded-[6px] px-[18px]" style="background-color:var(--atlas-card, #faf9f5)"></div>
      <button type="button" data-ajouter-lues data-va="fiche" class="atlas-plein mt-6 flex min-h-[56px] w-full items-center justify-center rounded-full text-[17px] font-semibold" style="background-color:var(--atlas-plein, #7d9a6d);color:var(--atlas-card, #faf9f5)">Les ajouter</button>
      <button type="button" data-va="fiche" class="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-full text-[16px] font-semibold" style="color:var(--atlas-inkSoft, #4a4a44)">Annuler</button>
    </div>`)
  );

  // ─── Le planning ─────────────────────────────────────────────────────────
  // La légende nomme la couleur à côté du férié, comme le férié se nomme
  // (`MoisCharge.tsx`, « 11 férié ») : sans elle, un violet arriverait dans le
  // mois sans que rien ne le dise.
  const legendes = (racine) =>
    racine.querySelectorAll('[data-atlas="legende-ferie"]').forEach((f) => {
      const l = f.cloneNode(true);
      l.removeAttribute("data-atlas");
      l.setAttribute("data-legende-ecole", "");
      const b = l.querySelector("b");
      b.textContent = "14";
      b.style.background = "var(--atlas-etat-ecole)";
      b.style.color = "var(--atlas-etat-ecole-texte)";
      l.querySelector("span").textContent = "école";
      f.after(l);
    });
  // « Léa à l'école », à côté de la date, comme « Férié, Noël »
  // (`PastilleFerie.tsx`), dans la fiche du jour et dans la liste de la semaine.
  const pastille = (jour) =>
    fabriquer(
      `<span data-pastille-ecole="${jour}" class="inline-flex min-h-[28px] items-center whitespace-nowrap rounded-full px-[11px] text-[13.5px] font-semibold leading-none" style="background:var(--atlas-etat-ecole);color:var(--atlas-etat-ecole-texte);font-family:var(--font-body)">Léa à l'école</span>`
    );
  const pastilles = (racine) => {
    racine.querySelectorAll('[data-atlas="date-planifiee"]').forEach((d) => {
      if (/15 décembre/.test(d.textContent)) d.after(pastille("2026-12-15"));
    });
    racine.querySelectorAll('[data-atlas="carte-jour"] h3').forEach((h) => h.appendChild(pastille(h.closest("[data-jour]").dataset.jour)));
  };
  const versLePlanning = (racine) => {
    racine.querySelector('[data-atlas="grille-mois"] button[data-jour="2026-12-15"]')?.setAttribute("data-va", "jour");
    racine.querySelector('[data-atlas="ouvrir-couleurs"]')?.setAttribute("data-va", "couleurs");
    racine.querySelectorAll('a[href="/planning"]').forEach((a) => a.setAttribute("data-va", "planning"));
  };

  for (const nom of ["planning", "couleurs", "jour", "jour-salaries"]) {
    const r = etat(nom);
    legendes(r);
    pastilles(r);
    versLePlanning(r);
  }
  // Le jour ouvert se referme en le touchant de nouveau, comme dans l'appli.
  for (const nom of ["jour", "jour-salaries"]) {
    etat(nom).querySelector('[data-atlas="grille-mois"] button[data-jour="2026-12-15"]').setAttribute("data-va", "planning");
  }

  // « Couleurs » : une ligne « école » sous « férié », la même ligne.
  const couleurs = etat("couleurs");
  const ligneFerie = couleurs.querySelector('[data-atlas="couleur-planning-ferie"]').closest(".mb-5");
  const ligneEcole = ligneFerie.cloneNode(true);
  ligneEcole.querySelector("p").textContent = "école";
  const nuancier = ligneEcole.querySelector("input");
  nuancier.setAttribute("data-atlas", "couleur-planning-ecole");
  nuancier.setAttribute("aria-label", "école");
  nuancier.setAttribute("value", "#e1cdf0");
  ligneEcole.querySelector('[data-atlas="couleur-planning-ferie-valeur"]').setAttribute("data-atlas", "couleur-planning-ecole-valeur");
  const rangee = ligneEcole.querySelector("span.ml-auto");
  rangee.replaceChildren(
    ...[
      ["#e1cdf0", "#6a4a8c", "Celle d'aujourd'hui"],
      ["#f1e3b5", "#76581a", "Jaune pâle"],
      ["#cfe6df", "#2f6a5c", "Vert d'eau"],
    ].map(([fond, texte, mot]) =>
      fabriquer(
        `<button type="button" aria-label="${mot}" data-raccourci-ecole="${fond}" data-texte="${texte}" class="h-[34px] w-[34px] rounded-full" style="background-color:${fond}"></button>`
      )
    )
  );
  ligneFerie.after(ligneEcole);
  couleurs.querySelector('[data-atlas="feuille-couleurs"] button[aria-label="Fermer"]').setAttribute("data-va", "planning");
  couleurs.querySelector('[data-atlas="feuille-couleurs"]').previousElementSibling.setAttribute("data-va", "planning");

  // ─── Le mardi 15 : Léa ne se coche pas ───────────────────────────────────
  const jour = etat("jour");
  const ouvrirSalaries = jour.querySelector('[data-atlas="demi"][data-bloc="matin"] [data-atlas="equipe"]');
  ouvrirSalaries.setAttribute("data-va", "jour-salaries");
  const salaries = etat("jour-salaries");
  const lea = salaries.querySelector('[data-atlas="demi"][data-bloc="matin"] [data-choix="3"]');
  lea.appendChild(fabriquer('<span data-a-l-ecole class="ml-1 text-[12.5px]" style="color:var(--atlas-muted, #8a8578)">à l\'école</span>'));
  salaries.querySelector('[data-atlas="demi"][data-bloc="matin"] [data-fini="1"]').setAttribute("data-va", "jour");

  for (const nom of ["planning", "couleurs", "jour", "jour-salaries"]) commeAujourdhui(etat(nom));

  // Les liens et les formulaires de l'appli ne mènent nulle part ici.
  document.querySelectorAll("a[href]").forEach((a) => a.removeAttribute("href"));
  document.querySelectorAll('button[type="submit"]').forEach((b) => b.setAttribute("type", "button"));
  document.querySelectorAll("form").forEach((f) => f.removeAttribute("action"));
  document.querySelectorAll('link[rel="preload"], link[rel="prefetch"]').forEach((l) => l.remove());
}

const taille = await composer({
  css,
  titre: "Une apprentie dans l'équipe",
  surtitre: "",
  etapes: [
    { va: "planning", mot: "Planning" },
    { va: "equipe", mot: "Équipe" },
  ],
  etats: [
    { nom: "planning", corps: etats.planning },
    { nom: "couleurs", etape: "planning", corps: etats.couleurs },
    { nom: "jour", etape: "planning", corps: etats.jour },
    { nom: "jour-salaries", etape: "planning", corps: etats["jour-salaries"] },
    { nom: "equipe", corps: etats.equipe },
    { nom: "fiche", etape: "equipe", corps: etats.fiche },
    { nom: "calendrier", etape: "equipe", corps: etats.fiche },
    { nom: "lecture", etape: "equipe", corps: etats.fiche },
    { nom: "relu", etape: "equipe", corps: etats.fiche },
  ],
  retouches,
  donnees: { document: etats.document.html },
  scriptEnPlus: PILOTE,
  sortie,
});
console.log("planche", taille, "octets");
