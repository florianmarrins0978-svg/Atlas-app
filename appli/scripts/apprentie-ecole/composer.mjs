// La planche « Une apprentie dans l'équipe », posée sur les vrais écrans figés
// par `figer.mjs` (sa demande du 9 décembre 2026 : « J'ai une apprentie, il
// faudrait pouvoir dans les équipes cocher apprentie quand c'en est un et
// rentrer ses dates pour que sur le planning elle s'affiche d'une certaine
// couleur comme les jours fériés. Fais une planche »).
//
// Seul le changement proposé s'ajoute aux écrans figés :
//   • dans Réglages, Équipe, chaque salarié a son interrupteur « En
//     apprentissage » sur sa ligne (sa seconde demande du même jour : « un
//     petit bouton on-off […] au niveau de chaque salarié ») ; allumée, une
//     ligne de plus dit ses jours d'école, et TOUTE la ligne ouvre sa fiche ;
//   • sa fiche (celle de la photo) porte alors ses jours d'école sous son
//     nom, par périodes ou chaque semaine, et l'import du calendrier du CFA
//     (« soit en l'important avec les fichiers, soit en le prenant en photo
//     […] un PDF ou manuellement ») : la vraie feuille d'ajout de document,
//     « Cause lit le document », puis ce qu'il a lu, à vérifier ; un
//     calendrier où toucher ses jours un à un ; et « Valider », sans quoi
//     rien n'entre au planning (« Annuler » jette le brouillon) ;
//   • au planning, les jours d'école peignent la case comme le férié, dans
//     une couleur à eux (violet pâle), nommée sous le mois et réglable dans
//     « Couleurs » comme le férié ;
//   • la fiche du jour et la liste de la semaine les nomment (« Léa à
//     l'école »), et le prénom se grise dans les salariés à cocher.
//
// Tout est VIVANT, pour chacun des trois salariés : allumer, changer de mode,
// toucher un jour, modifier une date, ajouter ou retirer une période, importer,
// choisir une autre couleur repeint le mois, la pastille, la liste et les
// lignes d'Équipe (`CLAUDE.md` §3 bis, 2 quater).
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

// Ce qui fait vivre la planche. L'état de chacun tient dans `gens` ; `peindre()`
// le répercute partout où l'appli le montrerait.
const PILOTE = `
(() => {
  const AUJOURDHUI = "2026-12-09";
  const LE_15 = "2026-12-15";
  const MOIS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
  const JOURS = ["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"];
  // Chaque salarié a son interrupteur et ses jours d'école ; Léa est allumée.
  // Sa demande du 9 décembre : « plusieurs apprentis, une couleur par
  // apprenti ». Allumé, un salarié prend la première couleur libre.
  const PALETTE = [["#e1cdf0", "#6a4a8c", "Violet pâle"], ["#f1e3b5", "#76581a", "Jaune pâle"], ["#cfe6df", "#2f6a5c", "Vert d'eau"], ["#f3d3d8", "#8a3b4a", "Rose pâle"]];
  const vierge = () => ({ apprentie: false, mode: "periodes", jours: [1, 2], du: "2026-09-01", au: "2027-08-31", periodes: [], couleur: null });
  const gens = {
    1: Object.assign(vierge(), { apprentie: true, periodes: [["2026-12-16", "2026-12-18"], ["2027-01-11", "2027-01-15"]], couleur: { fond: "#f1e3b5", texte: "#76581a" } }),
    2: vierge(),
    3: Object.assign(vierge(), { apprentie: true, periodes: [["2026-12-14", "2026-12-18"], ["2027-01-11", "2027-01-15"], ["2027-02-01", "2027-02-05"]], couleur: { fond: "#e1cdf0", texte: "#6a4a8c" } }),
  };
  const couleurLibre = () => {
    const prises = new Set([1, 2, 3].map((n) => gens[n].apprentie && gens[n].couleur && gens[n].couleur.fond).filter(Boolean));
    const libre = PALETTE.find(([f]) => !prises.has(f)) || PALETTE[0];
    return { fond: libre[0], texte: libre[1] };
  };
  let actuel = 3;
  let lues = [];
  // La fiche travaille sur un BROUILLON : rien n'entre au planning avant
  // « Valider » (sa demande du 9 décembre), « Annuler » le jette.
  const copie = (g) => JSON.parse(JSON.stringify(g));
  let brouillon = null;
  const ouvrirLaFiche = (n) => { actuel = n; brouillon = Object.assign(copie(gens[n]), { nom: nom(n) }); appliquerCouleurs(); };
  // Le calendrier où il touche les jours un à un.
  const FERIES = new Set(["2026-11-11", "2026-12-25", "2027-01-01", "2027-03-29", "2027-05-01", "2027-05-06", "2027-05-08", "2027-05-17", "2027-07-14", "2027-08-15"]);
  const PREMIER_MOIS = "2026-09", DERNIER_MOIS = "2027-08";
  let moisJours = "2026-12";
  let joursChoisis = new Set();
  // Ce que Cause lirait sur le calendrier du CFA : une semaine par mois,
  // dont les trois déjà saisies à la main (elles ne se doublent pas).
  const LUES = [
    ["2026-12-14", "2026-12-18"], ["2027-01-11", "2027-01-15"], ["2027-02-01", "2027-02-05"], ["2027-03-08", "2027-03-12"],
    ["2027-03-22", "2027-03-26"], ["2027-05-10", "2027-05-14"], ["2027-05-31", "2027-06-04"], ["2027-06-21", "2027-06-25"],
  ];
  const nom = (n) => (document.querySelector('[data-planche="equipe"] input[aria-label="Nom du salarié ' + n + '"]') || {}).value || "Salarié " + n;
  const jourDeSemaine = (iso) => new Date(iso + "T12:00:00").getDay();
  const aLEcole = (n, iso) => {
    const g = gens[n];
    if (!g.apprentie) return false;
    const js = jourDeSemaine(iso);
    if (js === 0 || js === 6) return false;
    if (g.mode === "periodes") return g.periodes.some(([a, b]) => a && b && a <= iso && iso <= b);
    return g.du <= iso && iso <= g.au && g.jours.includes(js);
  };
  const ouvre = (iso) => { const js = jourDeSemaine(iso); return js !== 0 && js !== 6 && !FERIES.has(iso); };
  const lendemain = (iso) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
  const joursDe = (periodes) => {
    const tous = new Set();
    periodes.forEach(([a, b]) => { if (!a || !b || b < a) return; for (let j = a; j <= b; j = lendemain(j)) if (ouvre(j)) tous.add(j); });
    return tous;
  };
  // Des jours touchés aux périodes : deux jours ne font qu'une période quand
  // rien d'ouvré ne les sépare (le vendredi et le lundi suivant).
  const periodesDe = (jours) => {
    const tries = [...jours].sort();
    const sortie = [];
    tries.forEach((j) => {
      const derniere = sortie[sortie.length - 1];
      if (derniere) {
        let k = lendemain(derniere[1]);
        while (k < j && !ouvre(k)) k = lendemain(k);
        if (k === j) { derniere[1] = j; return; }
      }
      sortie.push([j, j]);
    });
    return sortie;
  };
  const ensemble = (mots) => mots.length < 2 ? mots.join("") : mots.slice(0, -1).join(", ") + " et " + mots[mots.length - 1];
  const quiALEcole = (iso) => { const qui = [1, 2, 3].filter((n) => aLEcole(n, iso)).map(nom); return qui.length ? ensemble(qui) + " à l'école" : ""; };
  const fondDe = (n) => "var(--atlas-etat-ecole-" + n + ")";
  // Plusieurs à l'école le même jour : la case se partage, une bande chacun.
  const fondDuJour = (qui) => qui.length === 1 ? fondDe(qui[0])
    : "linear-gradient(90deg, " + qui.map((n, k) => fondDe(n) + " " + (k * 100 / qui.length) + "% " + ((k + 1) * 100 / qui.length) + "%").join(", ") + ")";
  const jourMois = (iso) => { const [, m, j] = iso.split("-").map(Number); return (j === 1 ? "1er" : j) + " " + MOIS[m - 1]; };
  const duAu = ([a, b]) => "Du " + (a.slice(0, 7) === b.slice(0, 7) ? (Number(a.slice(8)) === 1 ? "1er" : Number(a.slice(8))) : jourMois(a)) + " au " + jourMois(b);
  const phrase = (n) => {
    const g = gens[n];
    if (g.mode === "periodes") {
      const prochaine = g.periodes.filter(([a, b]) => a && b && b >= AUJOURDHUI).sort((x, y) => (x[0] < y[0] ? -1 : 1))[0];
      return prochaine ? "À l'école d" + duAu(prochaine).slice(1) : "";
    }
    return g.jours.length ? "À l'école " + ensemble([...g.jours].sort().map((j) => "le " + JOURS[j])) : "";
  };
  const dire = (texte) => {
    const d = document.querySelector(".planche-dit");
    d.textContent = texte;
    d.classList.add("visible");
    clearTimeout(dire.minuteur);
    dire.minuteur = setTimeout(() => d.classList.remove("visible"), 2600);
  };
  const allumer = (b, oui) => {
    b.setAttribute("aria-checked", String(oui));
    b.style.backgroundColor = oui ? "var(--atlas-plein, #7d9a6d)" : "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent)";
    b.firstElementChild.style.transform = oui ? "translateX(20px)" : "none";
  };
  const choisi = (el, oui) => {
    el.setAttribute("aria-pressed", String(oui));
    el.style.boxShadow = oui ? "inset 0 0 0 2px var(--atlas-rust, #2f3b2f)" : "inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12))";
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
      const lesquels = [1, 2, 3].filter((n) => aLEcole(n, iso));
      const qui = quiALEcole(iso);
      const ecole = !!qui && !b.dataset.ferie && b.getAttribute("aria-pressed") !== "true";
      b.toggleAttribute("data-ecole", ecole);
      b.style.background = ecole ? fondDuJour(lesquels) : b.dataset.fondInitial;
      b.setAttribute("aria-label", b.dataset.labelInitial.replace(/(décembre)/, ecole ? "$1, " + qui : "$1"));
      if (num && iso !== AUJOURDHUI) {
        num.style.color = ecole ? (lesquels.length === 1 ? "var(--atlas-etat-ecole-texte-" + lesquels[0] + ")" : "var(--atlas-ink, #1c1c1a)") : b.dataset.numCouleur;
        num.style.fontWeight = ecole ? "600" : b.dataset.numPoids;
      }
    });
    // Une pastille par apprenti à l'école ce jour-là, chacune à sa couleur.
    document.querySelectorAll("[data-pastille-ecole]").forEach((p) => {
      const n = Number(p.dataset.de);
      p.textContent = nom(n) + " à l'école";
      p.hidden = !aLEcole(n, p.dataset.pastilleEcole);
    });
    // La légende nomme chaque apprenti par sa couleur, avec son premier jour
    // d'école du mois : « 14 Léa », « 16 Jean ».
    document.querySelectorAll("[data-legende-ecole]").forEach((l) => {
      const n = Number(l.dataset.legendeEcole);
      let premier = "";
      for (let j = 1; j <= 31 && !premier; j++) { const iso = "2026-12-" + String(j).padStart(2, "0"); if (aLEcole(n, iso)) premier = String(j); }
      l.hidden = !premier;
      l.querySelector("b").textContent = premier;
      l.querySelector("span").textContent = nom(n);
    });
    // « Couleurs » : une ligne par apprenti.
    document.querySelectorAll("[data-couleur-de]").forEach((r) => {
      const n = Number(r.dataset.couleurDe);
      r.hidden = !gens[n].apprentie;
      r.querySelector("p").textContent = "école de " + nom(n);
    });

    // Les lignes d'Équipe : allumée, toute la ligne ouvre la fiche.
    document.querySelectorAll("[data-ligne-salarie]").forEach((l) => {
      const n = Number(l.dataset.ligneSalarie), g = gens[n];
      allumer(l.querySelector("[data-bascule-apprentie]"), g.apprentie);
      if (g.apprentie) l.dataset.va = "fiche"; else delete l.dataset.va;
      l.style.cursor = g.apprentie ? "pointer" : "";
      const champ = l.querySelector("input");
      champ.readOnly = g.apprentie;
      champ.style.pointerEvents = g.apprentie ? "none" : "";
      const ecole = l.querySelector("[data-ecole-de]");
      ecole.hidden = !g.apprentie;
      const p = phrase(n);
      ecole.querySelector("[data-phrase]").textContent = p || "Ajouter ses jours d'école";
      ecole.querySelector("i").style.display = p ? "" : "none";
      ecole.style.color = p ? "var(--atlas-inkSoft, #4a4a44)" : "var(--atlas-or, #B98B47)";
      ecole.style.fontWeight = p ? "" : "600";
    });

    // La fiche ouverte : celle du salarié touché.
    const g = brouillon;
    document.querySelectorAll("[data-fiche-numero]").forEach((r) => { r.textContent = actuel; });
    document.querySelectorAll("[data-nom-fiche]").forEach((c) => {
      if (document.activeElement !== c) c.value = g.nom;
      c.readOnly = !g.apprentie;
      c.style.pointerEvents = g.apprentie ? "" : "none";
    });
    document.querySelectorAll("[data-apprentissage]").forEach((bloc) => {
      bloc.hidden = !g.apprentie;
      bloc.querySelectorAll("[data-mode]").forEach((m) => choisi(m, m.dataset.mode === g.mode));
      bloc.querySelectorAll("[data-panneau]").forEach((p) => { p.hidden = p.dataset.panneau !== g.mode; });
      bloc.querySelectorAll("[data-jour-ecole]").forEach((j) => choisi(j, g.jours.includes(Number(j.dataset.jourEcole))));
      bloc.querySelectorAll("[data-borne]").forEach((i) => { i.value = g[i.dataset.borne]; });
    });

    // Le mardi 15 : qui est à l'école ne se coche pas.
    document.querySelectorAll('[data-atlas="demi"] [data-choix]').forEach((c) => {
      const n = Number(c.dataset.choix);
      if (!gens[n]) return;
      const absente = aLEcole(n, LE_15);
      c.dataset.absente = absente ? "1" : "";
      c.style.color = absente ? "var(--atlas-muted, #8a8578)" : (c.getAttribute("aria-pressed") === "true" ? "var(--atlas-ink, #1c1c1a)" : "var(--atlas-or, #B98B47)");
      c.style.cursor = absente ? "not-allowed" : "pointer";
      const mot = c.querySelector("[data-a-l-ecole]");
      if (mot) mot.hidden = !absente;
    });
  };

  // Les périodes du salarié ouvert se redessinent à chaque ajout ou retrait.
  const LIGNE = document.querySelector("template[data-modele-periode]");
  const dessinerPeriodes = () => {
    document.querySelectorAll("[data-liste-periodes]").forEach((liste) => {
      liste.replaceChildren();
      brouillon.periodes.forEach(([a, b], i) => {
        const l = LIGNE.content.firstElementChild.cloneNode(true);
        l.dataset.index = i;
        const [du, au] = l.querySelectorAll("input");
        du.value = a; au.value = b; au.min = a;
        liste.appendChild(l);
      });
    });
  };

  // Ce que Cause a lu, à vérifier avant de l'ajouter : chaque ligne s'écarte.
  const LUE = document.querySelector("template[data-modele-lue]");
  const dessinerLues = () => {
    const n = lues.length;
    document.querySelectorAll("[data-titre-lues]").forEach((t) => {
      t.textContent = n ? "Cause a lu " + n + (n > 1 ? " périodes" : " période") : "Aucune période gardée";
    });
    document.querySelectorAll("[data-ajouter-lues]").forEach((b) => { b.style.opacity = n ? "1" : "0.4"; });
    document.querySelectorAll("[data-liste-lues]").forEach((liste) => {
      liste.replaceChildren();
      lues.forEach((p, i) => {
        const l = LUE.content.firstElementChild.cloneNode(true);
        l.dataset.lue = i;
        l.querySelector("[data-texte-lue]").textContent = duAu(p);
        liste.appendChild(l);
      });
    });
  };

  const dessinerJours = () => {
    const [an, mo] = moisJours.split("-").map(Number);
    document.querySelectorAll("[data-titre-jours]").forEach((t) => { t.textContent = "Les jours d'école de " + brouillon.nom; });
    document.querySelectorAll("[data-nom-mois]").forEach((m) => { m.textContent = MOIS[mo - 1][0].toUpperCase() + MOIS[mo - 1].slice(1) + " " + an; });
    document.querySelectorAll("[data-mois-jours]").forEach((b) => {
      const bord = b.dataset.moisJours === "-1" ? moisJours <= PREMIER_MOIS : moisJours >= DERNIER_MOIS;
      b.style.color = bord ? "color-mix(in srgb, var(--atlas-or, #B98B47) 28%, transparent)" : "var(--atlas-or, #B98B47)";
      b.dataset.bord = bord ? "1" : "";
    });
    const premier = new Date(Date.UTC(an, mo - 1, 1));
    const avant = (premier.getUTCDay() + 6) % 7;
    const nbJours = new Date(Date.UTC(an, mo, 0)).getUTCDate();
    const cases = Math.ceil((avant + nbJours) / 7) * 7;
    document.querySelectorAll("[data-grille-jours]").forEach((grille) => {
      grille.querySelectorAll("[data-jour-cal]").forEach((c) => c.remove());
      for (let i = 0; i < cases; i++) {
        const d = new Date(Date.UTC(an, mo - 1, 1 - avant + i));
        const iso = d.toISOString().slice(0, 10);
        const duMois = d.getUTCMonth() === mo - 1;
        const pris = joursChoisis.has(iso);
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.jourCal = iso;
        b.textContent = String(d.getUTCDate());
        b.className = "flex h-11 items-center justify-center rounded-full text-[15px] transition-colors";
        b.disabled = !duMois || !ouvre(iso);
        b.setAttribute("aria-pressed", String(pris));
        if (!duMois) b.setAttribute("aria-hidden", "true");
        b.style.cssText = !duMois ? "opacity:0.18"
          : !ouvre(iso) ? "opacity:0.22"
          : pris ? "background-color:var(--atlas-etat-ecole);color:var(--atlas-etat-ecole-texte);font-weight:600"
          : iso === AUJOURDHUI ? "box-shadow:inset 0 0 0 1.5px var(--atlas-or, #B98B47);font-weight:600"
          : "background-color:color-mix(in srgb, var(--atlas-ink, #1c1c1a) 3.5%, transparent)";
        grille.appendChild(b);
      }
    });
  };

  // Chaque apprenti a ses deux variables ; la fiche, le calendrier et ce que
  // Cause a lu prennent celles du salarié ouvert.
  const appliquerCouleurs = () => {
    const r = document.documentElement.style;
    [1, 2, 3].forEach((n) => {
      const c = gens[n].couleur;
      if (!c) return;
      const texte = c.texte || "color-mix(in srgb, " + c.fond + " 38%, #1c1c1a)";
      r.setProperty("--atlas-etat-ecole-" + n, c.fond);
      r.setProperty("--atlas-etat-ecole-texte-" + n, texte);
      if (n === actuel) { r.setProperty("--atlas-etat-ecole", c.fond); r.setProperty("--atlas-etat-ecole-texte", texte); }
      document.querySelectorAll('[data-couleur-de="' + n + '"]').forEach((ligne) => {
        ligne.querySelector("input").value = c.fond;
        ligne.querySelector("[data-valeur]").textContent = c.fond.toUpperCase();
        ligne.querySelectorAll("[data-raccourci-ecole]").forEach((b) => {
          const oui = b.dataset.raccourciEcole === c.fond.toLowerCase();
          b.setAttribute("aria-pressed", String(oui));
          b.style.boxShadow = oui ? "0 0 0 2px var(--atlas-cream, #f5f3ee), 0 0 0 4px var(--atlas-or, #B98B47)" : "inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12))";
        });
      });
    });
  };

  document.addEventListener("click", (ev) => {
    const t = ev.target;
    const stop = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    // « Valider » : le brouillon se relit, puis entre pour de bon.
    const valider = t.closest("[data-valider-fiche]");
    if (valider) {
      const b = brouillon;
      const gardees = b.periodes.filter(([a, z]) => a || z);
      const refus = b.mode === "periodes"
        ? (gardees.some(([a, z]) => !a || !z) ? "Une période n'a pas ses deux dates." : gardees.some(([a, z]) => z < a) ? "Une période finit avant de commencer." : "")
        : (!b.jours.length ? "Choisissez au moins un jour." : b.au < b.du ? "La fin vient avant le début." : "");
      if (refus) { stop(); dire(refus); return; }
      b.periodes = gardees.sort((x, y) => (x[0] < y[0] ? -1 : 1));
      document.querySelectorAll('input[aria-label="Nom du salarié ' + actuel + '"]').forEach((c) => { c.value = b.nom; });
      // L'interrupteur et la couleur se règlent ailleurs : la fiche ne les écrase pas.
      const { apprentie, couleur } = gens[actuel];
      gens[actuel] = Object.assign(copie(b), { apprentie, couleur });
      delete gens[actuel].nom;
      dessinerPeriodes();
      peindre();
      valider.dataset.dit = "Jours d'école validés.";
    }
    // Vers Équipe : l'écran s'ouvre sur ses salariés.
    const va = t.closest("[data-va]");
    if (va && va.dataset.va === "equipe") {
      setTimeout(() => document.querySelector('[data-planche="equipe"] [data-atlas="vos-salaries"]')?.scrollIntoView(), 30);
      return;
    }
    const interrupteur = t.closest("[data-bascule-apprentie]");
    if (interrupteur) {
      stop();
      const n = Number(interrupteur.dataset.basculeApprentie);
      gens[n].apprentie = !gens[n].apprentie;
      if (gens[n].apprentie && !gens[n].couleur) gens[n].couleur = couleurLibre();
      appliquerCouleurs();
      peindre();
      return;
    }
    // La ligne allumée, ou le rond : la fiche de CE salarié.
    const ligne = t.closest("[data-ligne-salarie]");
    if (ligne && (ligne.dataset.va || t.closest('[data-atlas="ouvrir-fiche-salarie"]'))) {
      ouvrirLaFiche(Number(ligne.dataset.ligneSalarie));
      dessinerPeriodes();
      peindre();
      return;
    }
    // Une source choisie : Cause lit, puis montre ce qu'il a lu.
    if (t.closest("[data-source-calendrier]")) {
      lues = LUES.map((p) => [...p]);
      dessinerLues();
      setTimeout(() => {
        if (!document.querySelector('[data-planche="lecture"]').hidden) document.querySelector("[data-lecture-finie]").click();
      }, 1900);
      return;
    }
    const retirerLue = t.closest("[data-retirer-lue]");
    if (retirerLue) { stop(); lues.splice(Number(retirerLue.closest("[data-lue]").dataset.lue), 1); dessinerLues(); return; }
    const ajouter = t.closest("[data-ajouter-lues]");
    if (ajouter) {
      if (!lues.length) { stop(); dire("Aucune période à ajouter."); return; }
      const g = brouillon;
      const deja = new Set(g.periodes.map(([a, b]) => a + b));
      const neuves = lues.filter(([a, b]) => !deja.has(a + b));
      g.periodes = [...g.periodes, ...neuves.map((p) => [...p])].sort((x, y) => ((x[0] || "9") < (y[0] || "9") ? -1 : 1));
      g.mode = "periodes";
      dessinerPeriodes();
      peindre();
      ajouter.dataset.dit = neuves.length === 0 ? "Elles y sont déjà." : neuves.length === 1 ? "1 période ajoutée." : neuves.length + " périodes ajoutées.";
      return;
    }
    // Le calendrier : il s'ouvre sur ce que la fiche porte déjà.
    if (t.closest("[data-choisir-jours]")) {
      joursChoisis = joursDe(brouillon.periodes);
      moisJours = AUJOURDHUI.slice(0, 7);
      dessinerJours();
      return;
    }
    const versMois = t.closest("[data-mois-jours]");
    if (versMois) {
      stop();
      if (versMois.dataset.bord) return;
      const [an, mo] = moisJours.split("-").map(Number);
      const d = new Date(Date.UTC(an, mo - 1 + Number(versMois.dataset.moisJours), 1));
      moisJours = d.toISOString().slice(0, 7);
      dessinerJours();
      return;
    }
    const caseJour = t.closest("[data-jour-cal]");
    if (caseJour) {
      stop();
      const iso = caseJour.dataset.jourCal;
      if (joursChoisis.has(iso)) joursChoisis.delete(iso); else joursChoisis.add(iso);
      dessinerJours();
      return;
    }
    if (t.closest("[data-valider-jours]")) {
      brouillon.periodes = periodesDe(joursChoisis);
      brouillon.mode = "periodes";
      dessinerPeriodes();
      peindre();
      return;
    }
    const mode = t.closest("[data-mode]");
    if (mode) { stop(); brouillon.mode = mode.dataset.mode; peindre(); return; }
    const jour = t.closest("[data-jour-ecole]");
    if (jour) {
      stop();
      const g = brouillon, n = Number(jour.dataset.jourEcole);
      g.jours = g.jours.includes(n) ? g.jours.filter((j) => j !== n) : [...g.jours, n];
      peindre();
      return;
    }
    if (t.closest("[data-ajouter-periode]")) { stop(); brouillon.periodes.push(["", ""]); dessinerPeriodes(); peindre(); return; }
    const retirer = t.closest("[data-retirer-periode]");
    if (retirer) { stop(); brouillon.periodes.splice(Number(retirer.closest("[data-index]").dataset.index), 1); dessinerPeriodes(); peindre(); return; }
    const raccourci = t.closest("[data-raccourci-ecole]");
    if (raccourci) {
      stop();
      const n = Number(raccourci.closest("[data-couleur-de]").dataset.couleurDe);
      const fond = raccourci.dataset.raccourciEcole;
      // Deux apprentis d'une même couleur ne se distingueraient plus au planning.
      const autre = [1, 2, 3].find((m) => m !== n && gens[m].apprentie && gens[m].couleur && gens[m].couleur.fond === fond);
      if (autre) { dire("C'est déjà la couleur de " + nom(autre) + "."); return; }
      gens[n].couleur = { fond, texte: raccourci.dataset.texte };
      appliquerCouleurs();
      return;
    }
    const choix = t.closest('[data-atlas="demi"] [data-choix]');
    if (choix && gens[choix.dataset.choix]) {
      stop();
      if (choix.dataset.absente) { dire(nom(Number(choix.dataset.choix)) + " est à l'école ce jour-là."); return; }
      const oui = choix.getAttribute("aria-pressed") !== "true";
      choix.setAttribute("aria-pressed", String(oui));
      choix.style.textDecoration = oui ? "underline" : "none";
      peindre();
      return;
    }
    const caseDuMois = t.closest('[data-atlas="grille-mois"] button[data-jour]');
    if (caseDuMois && !caseDuMois.dataset.va) {
      stop();
      dire(caseDuMois.hasAttribute("data-ecole") ? quiALEcole(caseDuMois.dataset.jour) + " ce jour-là." : caseDuMois.dataset.ferie ? "Férié, " + caseDuMois.dataset.ferie + "." : "Comme aujourd'hui.");
    }
  }, true);

  // Les dates se tapent pour de vrai : le mois suit.
  document.addEventListener("change", (ev) => {
    const t = ev.target;
    const g = brouillon;
    const ligne = t.closest("[data-index]");
    if (ligne) {
      const [du, au] = ligne.querySelectorAll("input");
      g.periodes[Number(ligne.dataset.index)] = [du.value, au.value];
      au.min = du.value;
    } else if (t.matches("[data-borne]")) {
      g[t.dataset.borne] = t.value;
    } else return;
    peindre();
  }, true);
  // Un nom changé sur la ligne suit partout ; dans la fiche, il attend « Valider ».
  document.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t.matches("[data-nuancier]")) { gens[Number(t.dataset.nuancier)].couleur = { fond: t.value, texte: null }; appliquerCouleurs(); return; }
    if (t.matches("[data-nom-fiche]")) { brouillon.nom = t.value; return; }
    const etiquette = t.getAttribute("aria-label") || "";
    if (!etiquette.startsWith("Nom du salarié ")) return;
    document.querySelectorAll('input[aria-label="' + etiquette + '"]').forEach((c) => { if (c !== t) c.value = t.value; });
    peindre();
  }, true);

  ouvrirLaFiche(3);
  dessinerPeriodes();
  dessinerJours();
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
  const AGENDA = '<svg aria-hidden="true" viewBox="0 0 24 24" class="h-5 w-5 flex-none" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="2"></rect><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"></path></svg>';
  const CROIX = '<svg aria-hidden="true" viewBox="0 0 24 24" class="h-5 w-5 flex-none" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"></path></svg>';
  // La case violette du mois, en petit : la même que la légende du férié.
  const carre = (taille, rayon, n) =>
    `<i aria-hidden="true" class="block flex-shrink-0" style="width:${taille}px;height:${taille}px;border-radius:${rayon}px;background:var(--atlas-etat-ecole${n ? "-" + n : ""})"></i>`;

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
  // Sa seconde demande du 9 décembre : « un petit bouton on-off pour apprenti,
  // qu'on allume au niveau de chaque salarié ; une fois allumé, cliquer pas
  // que sur le rond, sur toute la ligne ». La ligne prend ce que la ligne
  // « Vous » fait déjà : le nom, une petite ligne dessous, l'interrupteur à
  // droite. Allumée, une ligne de plus dit ses jours d'école.
  const INTERRUPTEUR = (n) =>
    `<button type="button" role="switch" aria-checked="false" aria-label="Salarié ${n} en apprentissage" data-bascule-apprentie="${n}" class="relative h-[32px] w-[52px] flex-none rounded-full" style="background-color:color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent);transition:background-color .22s cubic-bezier(.22,.61,.36,1);-webkit-tap-highlight-color:transparent"><span aria-hidden="true" class="absolute left-[3px] top-[3px] h-[26px] w-[26px] rounded-full" style="background-color:var(--atlas-card, #faf9f5);box-shadow:0 1px 2px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 20%, transparent);transform:none;transition:transform .24s cubic-bezier(.34,1.4,.5,1)"></span></button>`;
  const lignes = (racine) =>
    racine.querySelectorAll('[data-atlas="ouvrir-fiche-salarie"]').forEach((rond, i) => {
      const n = i + 1;
      const ligne = rond.parentElement;
      ligne.setAttribute("data-ligne-salarie", String(n));
      ligne.classList.add("py-3");
      rond.setAttribute("data-va", "fiche");
      const champ = ligne.querySelector("input");
      const col = fabriquer('<span class="min-w-0 flex-1"></span>');
      champ.before(col);
      col.appendChild(champ);
      champ.className = "block w-full border-0 bg-transparent p-0 outline-none";
      col.appendChild(fabriquer('<span class="mt-0.5 block text-[14px] leading-[1.4]" style="color:var(--atlas-inkSoft, #4a4a44)">En apprentissage</span>'));
      ligne.appendChild(fabriquer(INTERRUPTEUR(n)));
      // La ligne des jours d'école passe sous l'interrupteur : à côté, « À
      // l'école du 14 au 18 décembre » se coupait en deux sur un téléphone.
      ligne.style.display = "grid";
      ligne.style.gridTemplateColumns = "44px minmax(0, 1fr) 52px";
      ligne.style.rowGap = "2px";
      ligne.appendChild(
        fabriquer(`<span data-ecole-de="${n}" class="flex items-center gap-[7px] text-[14px] leading-[1.4]" style="grid-column:2 / 4;grid-row:2;color:var(--atlas-inkSoft, #4a4a44)">${carre(10, 3, n)}<span data-phrase></span></span>`)
      );
    });
  const equipe = etat("equipe");
  lignes(equipe);
  commeAujourdhui(equipe);

  // ─── La fiche du salarié (son rond, ou sa ligne allumée) ─────────────────
  // Celle de la photo. Allumée, ses jours d'école viennent sous son nom, avant
  // la photo : c'est pour eux qu'il a touché la ligne. Son nom s'y change,
  // puisque la ligne allumée ne se tape plus.
  const fiche = etat("fiche");
  lignes(fiche);
  const photo = fiche.querySelector('[data-atlas="fiche-photo"]');
  photo.querySelector('[data-atlas="tete-ronde"]').setAttribute("data-fiche-numero", "");
  const nomFiche = photo.querySelector("p");
  const champNom = fabriquer(
    `<input type="text" data-nom-fiche aria-label="Nom" autocomplete="off" spellcheck="false" class="${nomFiche.className} block w-full border-0 bg-transparent p-0 text-center outline-none" style="${nomFiche.getAttribute("style")}">`
  );
  nomFiche.replaceWith(champNom);
  // « Annuler » garde son mot et sa place : il jette ce qui n'est pas validé.
  const annuler = fiche.querySelector('[data-atlas="annuler-photo"]');
  annuler.setAttribute("data-annuler-fiche", "");
  annuler.setAttribute("data-va", "equipe");
  fiche.querySelector('button[aria-label="Refermer"]').setAttribute("data-va", "equipe");
  const JOURS = [["Lun", 1], ["Mar", 2], ["Mer", 3], ["Jeu", 4], ["Ven", 5]];
  champNom.after(
    fabriquer(`
    <div data-apprentissage class="mt-5 w-full text-left">
      <div>
        <p class="mb-2 mt-1 flex items-center gap-[7px] px-0.5 text-[15px] font-semibold" style="color:var(--atlas-inkSoft, #4a4a44)">${carre(10, 3)}À l'école</p>
        <div class="grid grid-cols-2 gap-2" role="group" aria-label="Comment il ou elle va à l'école">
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
            <button type="button" data-va="jours" data-choisir-jours data-atlas="choisir-jours-ecole" class="inline-flex min-h-[52px] cursor-pointer items-center gap-2 border-0 bg-transparent px-0.5 text-[16px] font-semibold" style="color:var(--atlas-or, #B98B47)">${AGENDA}Choisir les jours sur le calendrier</button>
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
      <button type="button" data-valider-fiche data-va="equipe" class="atlas-plein mt-5 flex min-h-[56px] w-full items-center justify-center rounded-full text-[17px] font-semibold" style="background-color:var(--atlas-plein, #7d9a6d);color:var(--atlas-card, #faf9f5)">Valider</button>
      <span aria-hidden="true" class="mt-6 block h-px w-full" style="background-color:${LIGNE}"></span>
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
    lignes(r);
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
      <p class="mb-3.5 mt-2 text-[15px] leading-[1.45]" style="color:var(--atlas-inkSoft, #4a4a44)">Vérifiez-les avant de valider.</p>
      <div data-liste-lues class="overflow-hidden rounded-[6px] px-[18px]" style="background-color:var(--atlas-card, #faf9f5)"></div>
      <button type="button" data-ajouter-lues data-va="fiche" class="atlas-plein mt-6 flex min-h-[56px] w-full items-center justify-center rounded-full text-[17px] font-semibold" style="background-color:var(--atlas-plein, #7d9a6d);color:var(--atlas-card, #faf9f5)">Valider</button>
      <button type="button" data-va="fiche" class="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-full text-[16px] font-semibold" style="color:var(--atlas-inkSoft, #4a4a44)">Annuler</button>
    </div>`)
  );

  // ─── Les jours sur le calendrier ─────────────────────────────────────────
  // Sa demande du 9 décembre : « un bouton où on puisse ouvrir le calendrier
  // et sélectionner les jours à la main ». La grille est celle du calendrier
  // de l'appli (`Calendrier.tsx`, où le client choisit ses dates) ; l'en-tête,
  // celui du mois de « Jours travaillés » juste au-dessus ; un jour touché
  // prend le violet de l'école. Le week-end et le férié ne se touchent pas.
  const chevron = equipe.querySelector('[data-atlas="mois-avant"] svg').outerHTML;
  surLaFiche(
    "jours",
    fabriquer(`<div data-atlas="jours-ecole-au-calendrier">
      <p data-titre-jours class="mt-1.5 text-[26px] leading-[1.15]" style="font-family:var(--font-display);color:var(--atlas-ink, #1c1c1a)"></p>
      <div class="mt-4 flex items-center justify-between gap-2 rounded-[22px] p-1.5" style="background-color:var(--atlas-card, #faf9f5)">
        <button type="button" data-mois-jours="-1" aria-label="Le mois d'avant" class="grid h-14 w-14 flex-none place-items-center rounded-full">${chevron}</button>
        <span data-nom-mois class="text-center text-[26px] leading-[1.1]" style="font-family:var(--font-display)"></span>
        <button type="button" data-mois-jours="1" aria-label="Le mois d'après" class="grid h-14 w-14 flex-none place-items-center rounded-full"><span class="grid" style="transform:scaleX(-1)">${chevron}</span></button>
      </div>
      <div data-grille-jours class="mt-3 grid grid-cols-7 gap-1 text-center select-none">
        ${["L", "M", "M", "J", "V", "S", "D"].map((i) => `<span aria-hidden="true" class="pb-1 text-[11px] uppercase opacity-45">${i}</span>`).join("")}
      </div>
      <button type="button" data-valider-jours data-va="fiche" class="atlas-plein mt-6 flex min-h-[56px] w-full items-center justify-center rounded-full text-[17px] font-semibold" style="background-color:var(--atlas-plein, #7d9a6d);color:var(--atlas-card, #faf9f5)">Valider</button>
      <button type="button" data-va="fiche" class="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-full text-[16px] font-semibold" style="color:var(--atlas-inkSoft, #4a4a44)">Annuler</button>
    </div>`)
  );

  // ─── Le planning ─────────────────────────────────────────────────────────
  // La légende nomme chaque apprenti à côté du férié, comme le férié se nomme
  // (`MoisCharge.tsx`, « 11 férié ») : sans elle, une couleur arriverait dans
  // le mois sans que rien ne dise à qui elle est.
  const legendes = (racine) =>
    racine.querySelectorAll('[data-atlas="legende-ferie"]').forEach((f) => {
      [3, 2, 1].forEach((n) => {
        const l = f.cloneNode(true);
        l.removeAttribute("data-atlas");
        l.setAttribute("data-legende-ecole", String(n));
        const b = l.querySelector("b");
        b.style.background = `var(--atlas-etat-ecole-${n})`;
        b.style.color = `var(--atlas-etat-ecole-texte-${n})`;
        f.after(l);
      });
    });
  // « Léa à l'école », à côté de la date, comme « Férié, Noël »
  // (`PastilleFerie.tsx`), dans la fiche du jour et dans la liste de la
  // semaine : une pastille par apprenti, chacune à sa couleur.
  const pastillesDu = (jour) =>
    fabriquer(
      `<span class="inline-flex flex-wrap gap-1.5">${[1, 2, 3]
        .map(
          (n) =>
            `<span data-pastille-ecole="${jour}" data-de="${n}" class="inline-flex min-h-[28px] items-center whitespace-nowrap rounded-full px-[11px] text-[13.5px] font-semibold leading-none" style="background:var(--atlas-etat-ecole-${n});color:var(--atlas-etat-ecole-texte-${n});font-family:var(--font-body)"></span>`
        )
        .join("")}</span>`
    );
  const pastilles = (racine) => {
    racine.querySelectorAll('[data-atlas="date-planifiee"]').forEach((d) => {
      if (/15 décembre/.test(d.textContent)) d.after(pastillesDu("2026-12-15"));
    });
    racine.querySelectorAll('[data-atlas="carte-jour"] h3').forEach((h) => h.appendChild(pastillesDu(h.closest("[data-jour]").dataset.jour)));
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

  // « Couleurs » : sous « férié », une ligne par apprenti, la même ligne que
  // celle du férié ; quatre couleurs d'un geste, le nuancier pour les autres.
  const couleurs = etat("couleurs");
  const ligneFerie = couleurs.querySelector('[data-atlas="couleur-planning-ferie"]').closest(".mb-5");
  let apres = ligneFerie;
  [1, 2, 3].forEach((n) => {
    const ligne = ligneFerie.cloneNode(true);
    ligne.setAttribute("data-couleur-de", String(n));
    const nuancier = ligne.querySelector("input");
    nuancier.removeAttribute("data-atlas");
    nuancier.setAttribute("data-nuancier", String(n));
    nuancier.setAttribute("aria-label", `Couleur du salarié ${n}`);
    const valeur = ligne.querySelector('[data-atlas="couleur-planning-ferie-valeur"]');
    valeur.removeAttribute("data-atlas");
    valeur.setAttribute("data-valeur", "");
    ligne.querySelector("span.ml-auto").replaceChildren(
      ...[
        ["#e1cdf0", "#6a4a8c", "Violet pâle"],
        ["#f1e3b5", "#76581a", "Jaune pâle"],
        ["#cfe6df", "#2f6a5c", "Vert d'eau"],
        ["#f3d3d8", "#8a3b4a", "Rose pâle"],
      ].map(([fond, texte, mot]) =>
        fabriquer(
          `<button type="button" aria-label="${mot}" data-raccourci-ecole="${fond}" data-texte="${texte}" class="h-[34px] w-[34px] rounded-full" style="background-color:${fond}"></button>`
        )
      )
    );
    apres.after(ligne);
    apres = ligne;
  });
  couleurs.querySelector('[data-atlas="feuille-couleurs"] button[aria-label="Fermer"]').setAttribute("data-va", "planning");
  couleurs.querySelector('[data-atlas="feuille-couleurs"]').previousElementSibling.setAttribute("data-va", "planning");

  // ─── Le mardi 15 : Léa ne se coche pas ───────────────────────────────────
  const jour = etat("jour");
  const ouvrirSalaries = jour.querySelector('[data-atlas="demi"][data-bloc="matin"] [data-atlas="equipe"]');
  ouvrirSalaries.setAttribute("data-va", "jour-salaries");
  const salaries = etat("jour-salaries");
  salaries
    .querySelectorAll('[data-atlas="demi"][data-bloc="matin"] [data-choix]')
    .forEach((c) => c.appendChild(fabriquer('<span data-a-l-ecole hidden class="ml-1 text-[12.5px]" style="color:var(--atlas-muted, #8a8578)">à l\'école</span>')));
  salaries.querySelector('[data-atlas="demi"][data-bloc="matin"] [data-fini="1"]').setAttribute("data-va", "jour");

  for (const nom of ["planning", "couleurs", "jour", "jour-salaries"]) commeAujourdhui(etat(nom));

  // Les feuilles s'arrêtent sous l'en-tête de la planche, qui n'existe pas
  // dans l'appli : sans quoi « Fermer », en haut de « Couleurs », passe dessous.
  document.querySelectorAll(".atlas-feuille").forEach((f) => { f.style.maxHeight = "calc(100svh - 128px)"; });
  document.querySelectorAll('[data-atlas="feuille-couleurs"]').forEach((f) => {
    f.style.maxHeight = "calc(100svh - 128px - var(--atlas-barre, 0px))";
    f.style.overflowY = "auto";
  });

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
    { nom: "jours", etape: "equipe", corps: etats.fiche },
  ],
  retouches,
  donnees: { document: etats.document.html },
  scriptEnPlus: PILOTE,
  sortie,
});
console.log("planche", taille, "octets");
