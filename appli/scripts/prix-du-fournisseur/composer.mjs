// Compose la planche « Les prix d'un fournisseur »
// (`appli/soignee/prix-du-fournisseur.html`) sur la VRAIE fiche figée par
// `figer.mjs`. Seul s'ajoute ce qu'il a demandé le 26 décembre 2026 :
//   - « le scan et la possibilité d'importer un fichier » à l'endroit où l'on
//     ajoute un prix, « Importer un fichier » ouvrant « prendre une photo, la
//     photothèque ou le PDF » ;
//   - scanner les étiquettes en pépinière, l'une après l'autre ;
//   - toucher une ligne pour changer son prix ; en retirer plusieurs ;
//   - « en haut », augmenter tous les prix de 5, 10, 15 % ou d'un pourcentage
//     tapé, « comme pour le devis » (la feuille de `FeuilleDuTaux.tsx`).
//
// Ce que la planche fait trancher : le prix d'une étiquette. La sienne imprime
// « PV Public TTC », le prix de vente au public, pas ce qu'il paie. A : il tape
// son prix, le prix public reste en note. B : son prix se calcule sur le prix
// public, TVA des végétaux ôtée, moins SA remise chez ce fournisseur.
//
// Usage :
//   node appli/scripts/prix-du-fournisseur/composer.mjs <dossier de figer.mjs> <étiquette.jpg> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, ETIQUETTE, SORTIE] = process.argv.slice(2);
if (!SORTIE) throw new Error("Usage : node appli/scripts/prix-du-fournisseur/composer.mjs <dossier> <étiquette.jpg> <sortie.html>");
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}`, "utf8"));
const fiche = lire("1-prix.json");
const devis = lire("2-devis.json");
const photoEtiquette = `data:image/jpeg;base64,${readFileSync(ETIQUETTE).toString("base64")}`;

// Les gestes qui changent la liste pour de vrai : un prix changé, des prix
// retirés puis rendus, une hausse appliquée, une étiquette ajoutée. Ils
// écrivent dans l'état « propose », que les autres états recouvrent.
const GESTES = `
(() => {
  const P = () => document.querySelector('[data-planche="propose"]');
  const aller = (nom) => { const b = document.createElement("button"); b.dataset.va = nom; document.body.append(b); b.click(); b.remove(); };
  const dire = (t) => { const d = document.querySelector(".planche-dit"); d.textContent = t; d.classList.add("visible"); clearTimeout(dire.m); dire.m = setTimeout(() => d.classList.remove("visible"), 3400); };
  const centimes = (t) => { const c = String(t).replace(/[^0-9,.]/g, "").replace(",", "."); const n = Number(c); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null; };
  const euros = (c) => (c / 100).toFixed(2).replace(".", ",").replace(/\\B(?=(\\d{3})+(?!\\d))/g, "\\u00a0") + "\\u00a0€";
  const pourcent = (t) => { const n = Number(String(t).replace(",", ".").replace(/[\\s%]/g, "")); return Number.isFinite(n) && n > 0 && n <= 100 ? n : null; };
  // « propose » est caché pendant qu'une feuille est ouverte : seul un prix
  // retiré (son groupe caché) sort de la liste, pas l'état lui-même.
  const lignes = () => [...P().querySelectorAll('[data-atlas="prix-achat"]')].filter((l) => { const h = l.closest("[hidden]"); return !h || h === P(); });
  const prixDe = (l) => l.querySelector("[data-prix]");

  // ── Changer un prix ─────────────────────────────────────────────────────
  let enCours = null;
  const ouvrirChanger = (l) => {
    enCours = l;
    const f = document.querySelector('[data-planche="changer"]');
    f.querySelector("[data-nom-change]").textContent = l.querySelector("[data-nom]").textContent;
    f.querySelector("[data-unite-change]").textContent = l.querySelector("[data-unite]").textContent;
    const c = f.querySelector("[data-case-change]");
    c.value = euros(Number(prixDe(l).dataset.prix)).replace(/\\u00a0€$/, "");
    aller("changer");
  };
  const enregistrer = () => {
    const f = document.querySelector('[data-planche="changer"]');
    const c = centimes(f.querySelector("[data-case-change]").value);
    if (c === null) { dire("Tapez son prix hors taxes."); return; }
    const p = prixDe(enCours);
    const avant = Number(p.dataset.prix);
    if (c !== avant) { p.dataset.avant = String(avant); p.dataset.prix = String(c); }
    peindrePrix(enCours);
    aller("propose");
    dire(c === avant ? "Prix inchangé." : "Prix changé : l'ancien se lit barré, comme après une facture.");
  };
  const peindrePrix = (l) => {
    const p = prixDe(l);
    const barre = p.dataset.avant ? '<s class="mr-1.5 text-[14px] font-normal" style="color:var(--atlas-inkSoft, #4a4a44)">' + euros(Number(p.dataset.avant)) + "</s>" : "";
    p.innerHTML = barre + euros(Number(p.dataset.prix));
  };

  // ── Choisir plusieurs, les retirer, les rendre ──────────────────────────
  const choisis = new Set();
  const peindreChoix = () => {
    const f = document.querySelector('[data-planche="plusieurs"]');
    f.querySelectorAll("[data-coche]").forEach((c) => {
      const oui = choisis.has(c.dataset.coche);
      c.setAttribute("aria-checked", String(oui));
      c.style.backgroundColor = oui ? "var(--atlas-ink, #1c1c1a)" : "transparent";
      c.style.boxShadow = oui ? "none" : "inset 0 0 0 1.5px var(--atlas-muted, #8a8578)";
      c.firstElementChild.style.opacity = oui ? "1" : "0";
    });
    const n = choisis.size;
    const b = f.querySelector("[data-retirer-choisis]");
    b.textContent = n === 0 ? "Choisissez des prix" : n === 1 ? "Retirer ce prix" : "Retirer les " + n + " prix";
    b.style.opacity = n === 0 ? "0.45" : "1";
    f.querySelector("[data-compte-choisis]").textContent = n === 0 ? "Aucun prix choisi" : n === 1 ? "1 prix choisi" : n + " prix choisis";
  };
  const ouvrirPlusieurs = () => {
    choisis.clear();
    const f = document.querySelector('[data-planche="plusieurs"]');
    // La liste de « plusieurs » suit celle du moment : un prix changé, une étiquette ajoutée.
    const liste = f.querySelector("[data-liste-choix]");
    liste.innerHTML = "";
    lignes().forEach((l) => {
      const nom = l.querySelector("[data-nom]").textContent;
      const ligne = document.createElement("button");
      ligne.type = "button";
      ligne.dataset.choix = nom;
      ligne.className = "flex w-full items-center gap-3 py-3 text-left";
      ligne.style.borderTop = "1px solid var(--atlas-lineSoft, rgba(28,28,26,0.07))";
      ligne.innerHTML = '<span data-coche="' + nom.replace(/"/g, "&quot;") + '" role="checkbox" aria-checked="false" class="flex h-[26px] w-[26px] flex-none items-center justify-center rounded-full"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--atlas-cream, #f5f3ee)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="opacity:0"><path d="M2.5 7.5l3 3 6-7"/></svg></span>'
        + '<span class="min-w-0 flex-1 text-[17px] leading-[1.3]" style="font-family:var(--font-display);color:var(--atlas-ink, #1c1c1a)">' + nom + '</span>'
        + '<span class="whitespace-nowrap text-[16px] font-bold" style="color:var(--atlas-ink, #1c1c1a);font-variant-numeric:tabular-nums">' + euros(Number(prixDe(l).dataset.prix)) + "</span>";
      liste.append(ligne);
    });
    peindreChoix();
    aller("plusieurs");
  };
  let derniersRetires = [];
  // Comme la liste de l'appli, rebâtie sans les retirés : une lettre dont
  // tous les prix sont retirés part avec eux.
  const peindreLettres = () => new Set([...P().querySelectorAll("[data-groupe]")].map((g) => g.parentElement)).forEach((s) => {
    s.hidden = [...s.querySelectorAll(":scope > [data-groupe]")].every((g) => g.hidden);
  });
  const retirerChoisis = () => {
    if (choisis.size === 0) { dire("Touchez les prix à retirer."); return; }
    derniersRetires = lignes().filter((l) => choisis.has(l.querySelector("[data-nom]").textContent));
    derniersRetires.forEach((l) => { l.closest("[data-groupe]").hidden = true; });
    peindreLettres();
    const t = P().querySelector(".atlas-tiroir");
    t.dataset.ouvert = "oui";
    t.firstElementChild.textContent = derniersRetires.length === 1 ? "1 prix retiré" : derniersRetires.length + " prix retirés";
    aller("propose");
    dire("Le geste de tous les retraits : rien ne s'écrit tant que « Annuler » est là.");
  };
  const annulerRetrait = () => {
    derniersRetires.forEach((l) => { l.closest("[data-groupe]").hidden = false; });
    peindreLettres();
    derniersRetires = [];
    P().querySelector(".atlas-tiroir").dataset.ouvert = "non";
    dire("Les prix reviennent.");
  };

  // ── Augmenter tous les prix ─────────────────────────────────────────────
  const feuilleHausse = () => document.querySelector('[data-planche="augmenter"]');
  const peindreHausse = () => {
    const f = feuilleHausse();
    const t = pourcent(f.querySelector("[data-case-hausse]").value);
    f.querySelectorAll("[data-raccourci]").forEach((b) => {
      const oui = t !== null && Number(b.dataset.raccourci) === t;
      b.setAttribute("aria-pressed", String(oui));
      b.style.boxShadow = "inset 0 0 0 " + (oui ? 2 : 1.5) + "px " + (oui ? "var(--atlas-ink, #1c1c1a)" : "var(--atlas-line, rgba(28,28,26,0.12))");
    });
    const n = lignes().length;
    const exemple = lignes()[0];
    const apercu = f.querySelector("[data-apercu-hausse]");
    const bouton = f.querySelector("[data-appliquer-hausse]");
    if (t === null || !exemple) { apercu.hidden = true; bouton.style.opacity = "0.45"; bouton.textContent = "Augmenter les prix"; return; }
    apercu.hidden = false;
    const avant = Number(prixDe(exemple).dataset.prix);
    f.querySelector("[data-calcul-hausse]").textContent = exemple.querySelector("[data-nom]").textContent + ", " + euros(avant) + " devient";
    f.querySelector("[data-montant-hausse]").textContent = euros(Math.round(avant * (100 + t) / 100 + 1e-9));
    f.querySelector("[data-dessous-hausse]").textContent = "Et ainsi de ses " + n + " prix, au centime le plus proche.";
    bouton.style.opacity = "1";
    bouton.textContent = "Augmenter les " + n + " prix de " + String(t).replace(".", ",") + " %";
  };
  const appliquerHausse = () => {
    const t = pourcent(feuilleHausse().querySelector("[data-case-hausse]").value);
    if (t === null) { dire("Tapez un pourcentage, de 0,1 à 100."); return; }
    lignes().forEach((l) => {
      const p = prixDe(l);
      const avant = Number(p.dataset.prix);
      p.dataset.avant = String(avant);
      p.dataset.prix = String(Math.round(avant * (100 + t) / 100 + 1e-9));
      peindrePrix(l);
      l.querySelector("small").textContent = "Augmenté de " + String(t).replace(".", ",") + " % le 26/12/2026";
    });
    aller("propose");
    dire("Chaque prix augmenté, l'ancien barré. Un devis ou une facture plus récents le remplaceront.");
  };

  // ── L'étiquette scannée ─────────────────────────────────────────────────
  let scannees = 0;
  const remise = () => { const f = document.querySelector('[data-planche="lue-b"]'); return pourcent(f.querySelector("[data-case-remise]").value); };
  const peindreB = () => {
    const f = document.querySelector('[data-planche="lue-b"]');
    const r = remise();
    const ht = Math.round(2990 / 1.1);
    f.querySelector("[data-prix-b]").textContent = r === null ? "Tapez votre remise" : euros(Math.round(ht * (100 - r) / 100 + 1e-9)) + " HT";
  };
  const prixDeLEtiquette = (quelle) => {
    if (quelle === "a") return centimes(document.querySelector('[data-planche="lue-a"] [data-case-a]').value);
    const r = remise();
    return r === null ? null : Math.round(Math.round(2990 / 1.1) * (100 - r) / 100 + 1e-9);
  };
  const ajouterEtiquette = (quelle, suivante) => {
    const c = prixDeLEtiquette(quelle);
    if (c === null) { dire(quelle === "a" ? "Tapez votre prix hors taxes." : "Tapez votre remise chez ce fournisseur."); return; }
    scannees++;
    const modele = P().querySelector('[data-groupe="Photinia x fraseri \\'Red Robin\\' C10L 060/080"]');
    if (!P().querySelector('[data-groupe="scannee-' + scannees + '"]')) {
      const copie = modele.cloneNode(true);
      copie.dataset.groupe = "scannee-" + scannees;
      copie.hidden = false;
      copie.querySelector("[data-nom]").textContent = "Photinia x fraseri 'Red Robin' C10L 080/100" + (scannees > 1 ? " (" + scannees + ")" : "");
      copie.querySelector("small").textContent = "Étiquette scannée le 26/12/2026, réf. 3760187452319";
      const p = prixDe(copie);
      p.dataset.prix = String(c);
      delete p.dataset.avant;
      peindrePrix(copie);
      modele.after(copie);
    }
    document.querySelectorAll("[data-compte-scan]").forEach((e) => { e.textContent = scannees === 1 ? "1 étiquette ajoutée" : scannees + " étiquettes ajoutées"; });
    if (suivante) { aller(quelle === "a" ? "scanner-a" : "scanner-b"); dire("Ajoutée à ses prix. Visez la suivante."); }
    else { aller("propose"); dire("Ses prix, avec l'étiquette scannée. Rien d'autre n'est gardé : ni photo, ni devis."); }
  };

  // ── Retirer un devis reçu (codé) : le geste de tous les retraits ────────
  const D = () => document.querySelector('[data-planche="devis-code"]');
  let devisRetires = [];
  let minuteur = null;
  const peindreDevis = () => {
    const lignesDevis = [...D().querySelectorAll('[data-atlas="devis-recu"]')];
    new Set(lignesDevis.map((l) => l.parentElement.parentElement)).forEach((s) => {
      s.hidden = [...s.children].filter((c) => c.querySelector('[data-atlas="devis-recu"]')).every((c) => c.hidden);
    });
    const vide = lignesDevis.every((l) => l.parentElement.hidden);
    D().querySelector("[data-liste-devis]").hidden = vide;
    D().querySelector("[data-aucun-devis]").hidden = !vide;
  };
  const fermerTiroirDevis = () => { D().querySelector('[data-tiroir-devis]').dataset.ouvert = "non"; };
  const retirerDevis = (b) => {
    const l = b.closest('[data-atlas="devis-recu"]');
    l.parentElement.hidden = true;
    devisRetires.push(l);
    peindreDevis();
    D().querySelector('[data-tiroir-devis]').dataset.ouvert = "oui";
    clearTimeout(minuteur);
    minuteur = setTimeout(() => {
      fermerTiroirDevis();
      devisRetires = [];
      dire("Six secondes passées : le devis est retiré. Son fichier reste dans votre sauvegarde.");
    }, 6000);
    dire("Rien n'est écrit tant que « Annuler » est là.");
  };
  const annulerDevis = () => {
    clearTimeout(minuteur);
    devisRetires.forEach((l) => { l.parentElement.hidden = false; });
    devisRetires = [];
    peindreDevis();
    fermerTiroirDevis();
    dire("Le devis revient.");
  };

  document.addEventListener("input", (ev) => {
    if (ev.target.matches("[data-case-hausse]")) peindreHausse();
    if (ev.target.matches("[data-case-remise]")) peindreB();
  });
  document.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-geste], [data-ligne-prix], [data-choix], [data-raccourci]");
    if (!el) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (el.dataset.lignePrix !== undefined) return ouvrirChanger(el.closest('[data-atlas="prix-achat"]'));
    if (el.dataset.choix !== undefined) { const n = el.dataset.choix; choisis.has(n) ? choisis.delete(n) : choisis.add(n); return peindreChoix(); }
    if (el.dataset.raccourci) { feuilleHausse().querySelector("[data-case-hausse]").value = el.dataset.raccourci.replace(".", ","); return peindreHausse(); }
    const g = el.dataset.geste;
    if (g === "enregistrer") return enregistrer();
    if (g === "plusieurs") return ouvrirPlusieurs();
    if (g === "retirer-choisis") return retirerChoisis();
    if (g === "annuler-retrait") return annulerRetrait();
    if (g === "augmenter") { feuilleHausse().querySelector("[data-case-hausse]").value = "5"; peindreHausse(); return aller("augmenter"); }
    if (g === "appliquer-hausse") return appliquerHausse();
    if (g === "ajouter-a") return ajouterEtiquette("a", true);
    if (g === "terminer-a") return ajouterEtiquette("a", false);
    if (g === "ajouter-b") return ajouterEtiquette("b", true);
    if (g === "terminer-b") return ajouterEtiquette("b", false);
    if (g === "retirer-devis") return retirerDevis(el);
    if (g === "annuler-devis") return annulerDevis();
  }, true);
  peindreB();

  // L'appareil se cale sous la tête de la planche, comme ses feuilles ; et la
  // fiche s'ouvre descendue sur « Prix », là où se joue la planche ; sur
  // « Devis », à la phrase qui suit le dépôt.
  const tete = document.querySelector(".planche-tete");
  const caler = () => document.querySelectorAll("[data-appareil]").forEach((a) => { a.style.top = tete.offsetHeight + "px"; });
  caler();
  addEventListener("resize", caler);
  new ResizeObserver(caler).observe(tete);
  const descendre = () => {
    const vu = document.querySelector("[data-planche]:not([hidden])");
    if (!vu || vu.dataset.descendue) return;
    const f = vu.querySelector('[data-atlas="fiche-societe"]')?.closest(".atlas-feuille");
    const cible = vu.querySelector('[data-atlas="garde-sans-prix"]') || vu.querySelector('[data-atlas="partie-prix"]');
    if (!f || !cible) return;
    vu.dataset.descendue = "oui";
    f.scrollTop += cible.getBoundingClientRect().top - f.getBoundingClientRect().top - 12;
  };
  new MutationObserver(() => requestAnimationFrame(descendre)).observe(document.body, { attributes: true, subtree: true, attributeFilter: ["hidden"] });
  requestAnimationFrame(descendre);
})();
`;

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Les prix d'un fournisseur",
  surtitre: "Mes fournisseurs",
  sujets: [
    {
      cle: "prix",
      mot: "La partie Prix",
      variantes: [
        { va: "aujourdhui", mot: "Aujourd'hui", dit: "Ajouter un prix se tape à la main ; une photo ou un fichier passent par « Devis »." },
        {
          va: "propose",
          mot: "Proposé",
          dit: "Touchez une ligne pour changer son prix. « Choisir » en retire plusieurs. « Augmenter les prix » en haut. « Scanner une étiquette » et « Importer un fichier » en bas, sous « Ajouter ce prix ».",
          sous: ["importer", "changer", "plusieurs", "augmenter"],
        },
      ],
    },
    {
      cle: "scan",
      mot: "Le prix d'une étiquette",
      variantes: [
        { va: "scanner-a", mot: "A. Vous tapez votre prix", dit: "L'étiquette donne le nom, le pot, la taille et la référence ; vous tapez ce que vous payez. Le prix public reste en note.", sous: ["lue-a"] },
        { va: "scanner-b", mot: "B. Calculé sur le prix public", dit: "Le prix public, sans la TVA des végétaux (10 %), moins VOTRE remise chez ce fournisseur, réglée une fois sur sa fiche.", sous: ["lue-b"] },
      ],
    },
    {
      cle: "devis",
      mot: "Les devis reçus",
      variantes: [
        { va: "devis-aujourdhui", mot: "Aujourd'hui", dit: "Votre capture : deux photos sous « Devis », rien pour les enlever, et une phrase qui ne dit pas pourquoi aucun prix n'est proposé." },
        {
          va: "devis-code",
          mot: "Codé",
          dit: "La phrase dit pourquoi : votre étiquette n'imprime qu'un prix public TTC, pas votre prix d'achat. Une panne de lecture dirait la sienne. « Retirer » sous chaque devis, « Annuler » le rend pendant six secondes. Codé, pas encore dans votre appli.",
        },
      ],
    },
  ],
  etats: [
    { nom: "aujourdhui", corps: fiche },
    { nom: "propose", etape: "aujourdhui", corps: fiche },
    { nom: "importer", etape: "aujourdhui", corps: fiche },
    { nom: "changer", etape: "aujourdhui", corps: fiche },
    { nom: "plusieurs", etape: "aujourdhui", corps: fiche },
    { nom: "augmenter", etape: "aujourdhui", corps: fiche },
    { nom: "scanner-a", corps: fiche },
    { nom: "scanner-b", etape: "scanner-a", corps: fiche },
    { nom: "lue-a", etape: "scanner-a", corps: fiche },
    { nom: "lue-b", etape: "scanner-a", corps: fiche },
    { nom: "devis-aujourdhui", corps: devis },
    { nom: "devis-code", etape: "devis-aujourdhui", corps: devis },
  ],
  donnees: { photoEtiquette },
  scriptEnPlus: GESTES,
  retouches: (etat, { photoEtiquette }) => {
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    const ENCRE = "var(--atlas-ink, #1c1c1a)";
    const DOUX = "var(--atlas-inkSoft, #4a4a44)";
    const OR = "var(--atlas-or, #B98B47)";
    const CARTE = "var(--atlas-card, #faf9f5)";
    const TRAIT = "var(--atlas-line, rgba(28,28,26,0.12))";
    const ALERTE = "var(--atlas-alerte, #9C3B2E)";
    const PICTO = {
      photo: '<rect x="3.5" y="6.5" width="17" height="13" rx="2"></rect><path d="M8.5 6.5L10 4h4l1.5 2.5"></path><circle cx="12" cy="13" r="3.5"></circle>',
      document: '<path d="M6.5 3.5H14l4 4v13H6.5z"></path><path d="M14 3.5v4h4M9.5 12.5h5M9.5 16h5"></path>',
      etiquette: '<path d="M3.5 12.5V4.5h8l9 9-8 8z"></path><circle cx="8" cy="8.5" r="1.5"></circle>',
      images: '<rect x="3.5" y="5.5" width="17" height="14" rx="2"></rect><path d="M3.5 16l4.5-4.5 4 4 3-3 5.5 5.5"></path><circle cx="15.5" cy="9.5" r="1.5"></circle>',
    };
    const picto = (n, t = 24) =>
      `<svg aria-hidden="true" focusable="false" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" style="flex:none">${PICTO[n]}</svg>`;
    // Les deux boutons de l'appli, recopiés de la fiche figée (« Prendre un devis en photo », « PDF, photo ou Excel »).
    const plein = (mot, icone, attrs) =>
      `<button type="button" ${attrs} class="atlas-plein flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full px-[22px] text-[17px] font-semibold" style="background-color:var(--atlas-plein, #7d9a6d);color:${CARTE}">${icone ? picto(icone) : ""}${mot}</button>`;
    const creux = (mot, icone, attrs) =>
      `<button type="button" ${attrs} class="w-full flex min-h-[52px] items-center justify-center gap-2.5 rounded-full px-5 text-[17px] font-semibold" style="color:${ENCRE};box-shadow:inset 0 0 0 1.5px ${TRAIT}">${icone ? picto(icone) : ""}${mot}</button>`;
    // La feuille de l'appli (`BottomSheet`), telle que la fiche figée la peint.
    const feuille = (contenu, retour) =>
      html(`<div class="fixed inset-0 z-40 flex items-end" style="background-color:rgba(0,0,0,0.35);z-index:45" data-planche-retour="${retour}"><div class="atlas-feuille w-full overflow-y-auto rounded-t-[26px] px-6 pb-9 pt-3" style="background-color:var(--atlas-cream, #f5f3ee);max-height:88svh"><span aria-hidden="true" class="mx-auto mb-3 flex h-7 w-full items-center justify-center"><span class="h-1 w-10 rounded-full" style="background-color:${TRAIT}"></span></span>${contenu}</div></div>`);
    const annuler = (va) => `<button type="button" data-va="${va}" class="mt-2 block min-h-[44px] w-full text-center text-[15px] font-semibold" style="color:${DOUX}">Annuler</button>`;

    // ── La partie Prix, proposée : sur chaque copie de la fiche sauf « Aujourd'hui »
    const proposer = (e) => {
      const f = e.querySelector('[data-atlas="fiche-societe"]');
      // Chaque groupe (la lettre et ses lignes) se nomme, pour qu'un retrait le masque.
      f.querySelectorAll('[data-atlas="prix-achat"]').forEach((l) => {
        const nom = l.querySelector("span > span > span").textContent;
        l.closest(".relative").dataset.groupe = nom;
        l.querySelector("span > span > span").dataset.nom = "";
        const [prix, unite, retirer] = l.querySelector(".flex-none").children;
        prix.dataset.prix = String(Math.round(Number(prix.textContent.replace(/[^0-9,]/g, "").replace(",", ".")) * 100));
        unite.dataset.unite = "";
        // Toucher la ligne ouvre la feuille du prix ; « Retirer » reste tel qu'il est.
        l.firstElementChild.dataset.lignePrix = "";
        prix.dataset.lignePrix = "";
        l.style.cursor = "pointer";
        retirer.dataset.dit = "Dans l'appli : le prix se retire, « Annuler » le rend. C'est le geste d'aujourd'hui, pour une ligne.";
      });
      // En haut : la hausse de tous les prix, à la manière de « Remise » sur le devis, et « Choisir ».
      const recherche = f.querySelector('[data-atlas="chercher-fiche"]').parentElement;
      recherche.after(
        html(`<div class="mt-3 flex items-center justify-between gap-3">
          <button type="button" data-geste="augmenter" class="inline-flex min-h-[44px] items-center gap-1.5 rounded-full pl-3 pr-4 text-[14.5px] font-semibold" style="color:${OR};box-shadow:inset 0 0 0 1.5px color-mix(in srgb, ${OR} 60%, transparent)">${picto("etiquette", 20)}Augmenter les prix</button>
          <button type="button" data-geste="plusieurs" class="min-h-[44px] pl-3 text-[15.5px] font-semibold" style="color:${OR}">Choisir</button>
        </div>`)
      );
      // En bas, où l'on ajoute un prix : scanner et importer.
      const ajouter = f.querySelector('[data-atlas="ajouter-prix"]');
      ajouter.dataset.dit = "Dans l'appli : le prix tapé s'ajoute, comme aujourd'hui.";
      ajouter.after(
        html(`<div class="mt-2.5 flex flex-col gap-2.5">
          ${plein("Scanner une étiquette", "photo", 'data-va="scanner-a" data-dit="L\'appareil s\'ouvre : visez l\'étiquette."')}
          ${creux("Importer un fichier", "document", 'data-va="importer"')}
        </div>`)
      );
      // Le tiroir des retirés de la fiche, fermé : « Choisir » l'ouvre.
      const tiroir = f.querySelector(".atlas-tiroir");
      tiroir.querySelector("button").dataset.geste = "annuler-retrait";
      tiroir.querySelector("button").setAttribute("tabindex", "0");
    };
    for (const n of ["propose", "importer", "changer", "plusieurs", "augmenter"]) proposer(etat(n));
    etat("aujourdhui").querySelector('[data-atlas="ajouter-prix"]').dataset.dit = "Aujourd'hui : un prix se tape à la main, ici.";

    // ── Importer un fichier : les trois portes qu'il a nommées
    etat("importer").querySelector("main").append(
      feuille(
        `<p class="mb-4 text-[26px] leading-tight" style="font-family:var(--font-display);color:${ENCRE}">Importer un fichier</p>
        <div class="flex flex-col gap-2.5">
          ${creux("Prendre une photo", "photo", 'data-dit="Dans l\'appli : l\'appareil photo s\'ouvre. Les prix lus s\'affichent ici, à cocher, comme pour un devis ; la photo se range dans « Devis »."')}
          ${creux("Photothèque", "images", 'data-dit="Dans l\'appli : vos photos s\'ouvrent. Une capture d\'un devis reçu par message se lit de la même façon."')}
          ${creux("PDF", "document", 'data-dit="Dans l\'appli : vos fichiers s\'ouvrent. Un PDF, et aussi un tableau Excel, comme aujourd\'hui sous « Devis »."')}
        </div>${annuler("propose")}`,
        "propose"
      )
    );

    // ── Changer un prix : la feuille, remplie au toucher de la ligne
    etat("changer").querySelector("main").append(
      feuille(
        `<p data-nom-change class="text-[24px] leading-tight" style="font-family:var(--font-display);color:${ENCRE}"></p>
        <p class="mt-1 text-[14.5px]" style="color:${DOUX}">Son prix hors taxes, <span data-unite-change></span></p>
        <label class="mt-4 flex h-[68px] items-baseline justify-end gap-2 rounded-[14px] px-[18px]" style="background-color:${CARTE};box-shadow:inset 0 0 0 1.5px ${TRAIT}">
          <input data-case-change inputmode="decimal" autocomplete="off" aria-label="Son prix hors taxes" class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-right outline-none" style="font-family:var(--font-display);font-size:40px;line-height:68px;color:${ENCRE}">
          <span class="text-[26px]" style="font-family:var(--font-display);color:${DOUX}">€</span>
        </label>
        <div class="mt-5">${plein("Enregistrer", null, 'data-geste="enregistrer"')}</div>${annuler("propose")}`,
        "propose"
      )
    );

    // ── Choisir plusieurs prix : la liste à cocher, et le retrait d'un coup
    etat("plusieurs").querySelector("main").append(
      feuille(
        `<div class="flex items-baseline justify-between gap-3"><p class="text-[26px] leading-tight" style="font-family:var(--font-display);color:${ENCRE}">Choisir</p><p data-compte-choisis class="text-[14.5px]" style="color:${DOUX}"></p></div>
        <div data-liste-choix class="mt-3"></div>
        <button type="button" data-geste="retirer-choisis" data-retirer-choisis class="mt-4 flex min-h-[52px] w-full items-center justify-center rounded-full px-5 text-[17px] font-semibold" style="color:${ALERTE};box-shadow:inset 0 0 0 1.5px color-mix(in srgb, ${ALERTE} 55%, transparent)"></button>${annuler("propose")}`,
        "propose"
      )
    );

    // ── Augmenter les prix : la feuille du pourcentage du devis (`FeuilleDuTaux`)
    etat("augmenter").querySelector("main").append(
      feuille(
        `<div data-atlas="feuille-hausse"><p class="mb-4 text-[26px] leading-tight" style="font-family:var(--font-display);color:${ENCRE}">Augmenter les prix</p>
        <label class="flex h-[68px] items-baseline justify-end gap-2 rounded-[14px] px-[18px]" style="background-color:${CARTE};box-shadow:inset 0 0 0 1.5px ${TRAIT}">
          <input data-case-hausse inputmode="decimal" autocomplete="off" value="5" aria-label="Hausse à poser, en pourcentage de chaque prix" class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-right outline-none" style="font-family:var(--font-display);font-size:40px;line-height:68px;color:${ENCRE}">
          <span class="text-[26px]" style="font-family:var(--font-display);color:${DOUX}">%</span>
        </label>
        <div class="mt-3 flex flex-wrap gap-2.5">${["5", "10", "15"].map((r) => `<button type="button" data-raccourci="${r}" aria-pressed="false" class="min-h-[44px] rounded-full px-4 text-[15px] font-semibold" style="color:${ENCRE};box-shadow:inset 0 0 0 1.5px ${TRAIT}">${r} %</button>`).join("")}</div>
        <div data-apercu-hausse class="mt-4 rounded-[10px] px-4 py-3.5" style="background-color:color-mix(in srgb, ${OR} 13%, transparent)">
          <p data-calcul-hausse class="text-[14.5px]" style="color:${DOUX}"></p>
          <p data-montant-hausse class="mt-1 text-[28px] leading-tight" style="font-family:var(--font-display);color:${ENCRE};font-variant-numeric:tabular-nums lining-nums"></p>
          <p data-dessous-hausse class="mt-1 text-[14.5px]" style="color:${DOUX}"></p>
        </div>
        <div class="mt-5">${plein("Augmenter les prix", null, 'data-geste="appliquer-hausse" data-appliquer-hausse')}</div>${annuler("propose")}</div>`,
        "propose"
      )
    );

    // ── Scanner une étiquette : l'appareil, puis ce qu'il a lu
    const appareil = (e, lue) => {
      e.querySelector("main").append(
        html(`<div data-appareil class="fixed inset-x-0 bottom-0 flex flex-col" style="top:0;z-index:44;background:#0d0d0c">
          <div class="flex items-center justify-between px-5 pb-3 pt-4">
            <button type="button" data-va="propose" class="min-h-[44px] text-[16px] font-semibold" style="color:#f5f3ee">Terminer</button>
            <span data-compte-scan class="text-[14.5px]" style="color:rgba(245,243,238,0.75)">Aucune étiquette</span>
          </div>
          <div class="relative mx-5 flex-1 overflow-hidden rounded-[18px]" style="background:url('${photoEtiquette}') center/cover no-repeat">
            <span aria-hidden="true" class="absolute rounded-[14px]" style="left:30%;right:30%;top:9%;bottom:9%;box-shadow:0 0 0 2px rgba(245,243,238,0.95), 0 0 0 9999px rgba(0,0,0,0.38)"></span>
            <p class="absolute inset-x-0 text-center text-[15px]" style="bottom:16px;color:#f5f3ee">Visez l'étiquette, couchée ou debout</p>
          </div>
          <div class="flex items-center justify-center py-6">
            <button type="button" data-va="${lue}" aria-label="Prendre l'étiquette" class="rounded-full" style="height:74px;width:74px;background:#f5f3ee;box-shadow:0 0 0 5px #0d0d0c, 0 0 0 8px rgba(245,243,238,0.85)"></button>
          </div>
        </div>`)
      );
    };
    appareil(etat("scanner-a"), "lue-a");
    appareil(etat("scanner-b"), "lue-b");
    const lu = `<p class="text-[11px] font-semibold uppercase tracking-[0.24em]" style="color:${OR}">Étiquette lue</p>
      <p class="mt-1.5 text-[24px] leading-tight" style="font-family:var(--font-display);color:${ENCRE}">Photinia x fraseri 'Red Robin'</p>
      <p class="mt-1 text-[15px]" style="color:${DOUX}">Pot de 10 L, 80 à 100 cm. Réf. 3760187452319</p>`;
    const boutonsScan = (q) =>
      `<div class="mt-5 flex flex-col gap-2.5">${plein("Ajouter, étiquette suivante", "photo", `data-geste="ajouter-${q}"`)}${creux("Ajouter et terminer", null, `data-geste="terminer-${q}"`)}</div>${annuler("scanner-" + q)}`;
    for (const q of ["a", "b"]) appareil(etat("lue-" + q), "lue-" + q);
    etat("lue-a").querySelector("main").append(
      feuille(
        `${lu}
        <p class="mt-4 text-[14.5px]" style="color:${DOUX}">Votre prix hors taxes, par pièce</p>
        <label class="mt-1.5 flex h-[68px] items-baseline justify-end gap-2 rounded-[14px] px-[18px]" style="background-color:${CARTE};box-shadow:inset 0 0 0 1.5px ${TRAIT}">
          <input data-case-a inputmode="decimal" autocomplete="off" placeholder="0,00" aria-label="Votre prix hors taxes" class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-right outline-none" style="font-family:var(--font-display);font-size:40px;line-height:68px;color:${ENCRE}">
          <span class="text-[26px]" style="font-family:var(--font-display);color:${DOUX}">€</span>
        </label>
        <p class="mt-2 text-[14.5px]" style="color:${DOUX}">Sur l'étiquette : 29,90 € TTC, prix public.</p>
        ${boutonsScan("a")}`,
        "scanner-a"
      )
    );
    etat("lue-b").querySelector("main").append(
      feuille(
        `${lu}
        <div class="mt-4 rounded-[10px] px-4 py-3.5" style="background-color:color-mix(in srgb, ${OR} 13%, transparent)">
          <p class="text-[14.5px]" style="color:${DOUX}">Prix public 29,90 € TTC, soit 27,18 € sans la TVA des végétaux (10 %)</p>
          <p class="mt-3 flex items-center justify-between gap-3 text-[14.5px]" style="color:${DOUX}">Votre remise chez Pépinière du Val
            <span class="flex items-baseline gap-1"><input data-case-remise inputmode="decimal" autocomplete="off" value="30" aria-label="Votre remise chez ce fournisseur, en pourcentage" class="w-[64px] rounded-[8px] border-0 px-2 py-1.5 text-right text-[17px]" style="background-color:${CARTE};color:${ENCRE};box-shadow:inset 0 0 0 1.5px ${TRAIT}"><span style="color:${DOUX}">%</span></span></p>
          <p class="mt-3 text-[14.5px]" style="color:${DOUX}">Votre prix, par pièce</p>
          <p data-prix-b class="mt-1 text-[28px] leading-tight" style="font-family:var(--font-display);color:${ENCRE};font-variant-numeric:tabular-nums lining-nums"></p>
        </div>
        ${boutonsScan("b")}`,
        "scanner-b"
      )
    );

    // ── Les devis reçus. Aujourd'hui : l'écran de sa capture, sans « Retirer »,
    // avec la phrase qu'il a lue. Codé : la phrase de `prixAProposer` pour son
    // étiquette (une ligne lue, sans prix hors taxes), et « Retirer ».
    const auj = etat("devis-aujourdhui");
    auj.querySelector('[data-atlas="garde-sans-prix"]').textContent = "Devis gardé. Cause n’a pas pu en lire les prix : tapez-les dans « Prix ».";
    auj.querySelectorAll('[data-atlas="retirer-le-devis"]').forEach((b) => b.remove());
    auj.querySelector(".atlas-tiroir").remove();
    const code = etat("devis-code");
    code.querySelector('[data-atlas="garde-sans-prix"]').textContent = "Devis gardé. Une ligne laissée de côté : sans nom ou sans prix hors taxes. Tapez les prix dans « Prix ».";
    code.querySelectorAll('[data-atlas="retirer-le-devis"]').forEach((b) => { b.dataset.geste = "retirer-devis"; });
    const tiroirDevis = code.querySelector(".atlas-tiroir");
    tiroirDevis.dataset.tiroirDevis = "";
    const annulerLeDevis = tiroirDevis.querySelector("button");
    annulerLeDevis.dataset.geste = "annuler-devis";
    annulerLeDevis.setAttribute("tabindex", "0");
    annulerLeDevis.setAttribute("aria-label", "Annuler le retrait du devis");
    const liste = code.querySelector('[data-atlas="devis-recu"]').closest(".rounded-\\[6px\\]");
    liste.dataset.listeDevis = "";
    liste.after(html(`<p data-aucun-devis hidden class="px-1 py-[22px] text-center text-[15px] leading-[1.45]" style="color:${DOUX}">Aucun devis reçu de Pépinière du Val.</p>`));

    // Un dernier passage : tout bouton de la fiche que la planche ne fait pas répondre dit ce qu'il fait.
    document.querySelectorAll("[data-planche] button, [data-planche] a").forEach((b) => {
      if (b.dataset.va || b.dataset.dit || b.dataset.geste || b.dataset.lignePrix !== undefined || b.dataset.raccourci) return;
      const mot = (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim();
      b.dataset.dit = mot ? `Dans l'appli : « ${mot} », comme aujourd'hui.` : "Dans l'appli : comme aujourd'hui.";
    });
  },
  sortie: SORTIE,
});
