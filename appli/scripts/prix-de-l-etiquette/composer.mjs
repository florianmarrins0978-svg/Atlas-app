// Compose la planche « Le prix de l'étiquette »
// (`appli/soignee/prix-de-l-etiquette.html`) sur la VRAIE feuille figée par
// `figer.mjs`. Seul s'ajoute ce qu'il a demandé le 29 décembre 2026 : toucher
// « Sur l'étiquette : 35,90 € TTC, prix public. » pour qu'il devienne son prix.
//
// La case de la feuille est son prix HORS TAXES (`nomDeLaCase`,
// `FournisseursPartenaires.tsx`), l'étiquette imprime un prix TTC : deux
// façons de le poser, à son choix.
//   A : la case reste hors taxes ; toucher le prix y pose 35,90 € ramené à sa
//       TVA (32,64 à 10 %), et la ligne dessous redit 35,90 € TTC.
//   B : la case passe en TTC et prend 35,90 ; le hors taxes se dit dessous.
// Sans TVA touchée, le TTC ne se ramène à rien : les deux l'attendent.
//
// Usage :
//   node appli/scripts/prix-de-l-etiquette/composer.mjs <dossier de figer.mjs> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
if (!SORTIE) throw new Error("Usage : node appli/scripts/prix-de-l-etiquette/composer.mjs <dossier> <sortie.html>");
const etiquette = JSON.parse(readFileSync(`${S}/1-etiquette.json`, "utf8"));

// Les gestes qui répondent pour de vrai : chaque TVA, la case tapée, le prix
// de l'étiquette touché, et les deux boutons, qui disent ce qui entrerait.
// Les calculs sont ceux de l'appli, au centime : le hors taxes se garde au
// centime (`prix_achat.prix_ht`), et ce qu'il paie se recalcule depuis lui
// (`ceQuIlPaieraEnMots`, `ttcAuTaux`).
const GESTES = `
(() => {
  const parLeCadre = (cle, valeur) => { const b = document.createElement("button"); b.dataset[cle] = valeur; document.body.append(b); b.click(); b.remove(); };
  const dire = (t) => parLeCadre("dit", t);
  const NBSP = "\\u00a0";
  const centimes = (t) => { const n = Number(String(t).replace(/[^0-9,.]/g, "").replace(",", ".")); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null; };
  const euros = (c) => (c / 100).toFixed(2).replace(".", ",") + NBSP + "€";
  // Ce que la case montre d'un montant : « 35,9 », « 32,64 », « 30 » (\`chiffreLisible\`).
  const enCase = (c) => String(c / 100).replace(".", ",");
  const tauxEnMots = (t) => String(t).replace(".", ",") + NBSP + "%";
  const ttc = (ht, t) => Math.round((ht * (100 + t)) / 100);
  const htDe = (ttcC, t) => Math.round((ttcC * 100) / (100 + t));
  const OR = "var(--atlas-orTexte, #8b6835)";
  const ENCRE = "var(--atlas-ink, #1c1c1a)";
  const TRAIT = "var(--atlas-line, rgba(28,28,26,0.12))";

  const lire = (f) => {
    const caseP = f.querySelector('[data-atlas="feuille-etiquette-case"]');
    const choisi = f.querySelector("[data-taux][aria-pressed=true]");
    return { caseP, c: centimes(caseP.value), t: choisi ? Number(choisi.dataset.taux) : null, pris: f.dataset.pris === "1", mode: f.dataset.mode };
  };

  const peindre = (f) => {
    const { c, t, pris, mode } = lire(f);
    f.querySelectorAll("[data-taux]").forEach((b) => {
      const oui = b.getAttribute("aria-pressed") === "true";
      b.style.boxShadow = "inset 0 0 0 " + (oui ? 2 : 1.5) + "px " + (oui ? ENCRE : TRAIT);
    });
    const etiq = f.querySelector("[data-prendre]");
    if (etiq) {
      etiq.style.boxShadow = pris ? "inset 0 0 0 2px " + ENCRE : "none";
      etiq.querySelector("[data-prendre-mot]").textContent = pris ? "Pris" : "Prendre ce prix";
    }
    const signe = f.querySelector("[data-signe]");
    if (signe) signe.textContent = mode === "b" && pris ? "€ TTC" : mode === "aujourdhui" ? "€" : "€ HT";
    // Les deux boutons ont l'allure de l'appli (\`PrimaryButton\`) : éteints sans prix, et en B sans TVA ;
    // la planche les laisse répondre, pour dire pourquoi.
    const actif = c !== null && !(mode === "b" && pris && t === null);
    const suivante = f.querySelector('[data-geste="suivante"]');
    const terminer = f.querySelector('[data-geste="terminer"]');
    suivante.style.backgroundColor = actif ? "var(--atlas-plein, #7d9a6d)" : TRAIT;
    suivante.style.color = actif ? "var(--atlas-card, #faf9f5)" : "var(--atlas-muted, #8a8578)";
    terminer.style.color = actif ? ENCRE : "var(--atlas-muted, #8a8578)";
    const l = f.querySelector('[data-atlas="feuille-etiquette-ttc"]');
    const dire_ = (texte, couleur) => { l.textContent = texte; l.style.color = couleur; };
    if (mode === "b" && pris) {
      if (t === null) return dire_("Sa TVA : un toucher, pour en tirer le hors taxes.", OR);
      if (c === null) return dire_("", ENCRE);
      return dire_(t === 0 ? "Sans TVA : " + euros(c) + " hors taxes." : "Soit " + euros(htDe(c, t)) + " HT, TVA " + tauxEnMots(t) + ".", ENCRE);
    }
    if (t === null) return dire_(mode === "a" && pris ? "Sa TVA, et le prix de l’étiquette se pose hors taxes : un toucher." : "Sa TVA, imprimée sur la facture : un toucher.", OR);
    if (c === null) return dire_("", ENCRE);
    dire_(t === 0 ? "Sans TVA : vous payez " + euros(c) + "." : "Vous payez " + euros(ttc(c, t)) + " TTC, TVA " + tauxEnMots(t) + " comprise.", ENCRE);
  };

  // A : le TTC de l'étiquette ramené à la TVA touchée, dans la case hors taxes.
  // B : le TTC tel quel, dans la case passée en TTC.
  const poser = (f) => {
    const { caseP, t, mode } = lire(f);
    const ttcC = Number(f.dataset.ttcEtiquette);
    if (mode === "b") caseP.value = enCase(ttcC);
    else if (t !== null) caseP.value = enCase(htDe(ttcC, t));
    else caseP.value = "";
  };

  document.querySelectorAll("[data-feuille-planche]").forEach(peindre);

  document.addEventListener("click", (ev) => {
    const f = ev.target.closest("[data-feuille-planche]");
    if (!f) return;
    const b = ev.target.closest("[data-taux]");
    if (b) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      f.querySelectorAll("[data-taux]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      // Le prix de l'étiquette pris se recalcule à la TVA nouvelle, tant qu'il n'a rien tapé par dessus.
      if (f.dataset.pris === "1" && f.dataset.mode === "a") poser(f);
      peindre(f);
      return;
    }
    if (ev.target.closest("[data-prendre]")) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      f.dataset.pris = "1";
      poser(f);
      peindre(f);
      return;
    }
    const g = ev.target.closest("[data-geste]");
    if (!g) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const { c, t, pris, mode } = lire(f);
    if (c === null) { dire(mode === "aujourdhui" ? "Tapez votre prix hors taxes." : "Tapez votre prix hors taxes, ou touchez celui de l’étiquette."); return; }
    if (mode === "b" && pris && t === null) { dire("Sa TVA d’abord : le prix de l’étiquette est TTC, le hors taxes se tire d’elle."); return; }
    const ht = mode === "b" && pris ? (t === 0 ? c : htDe(c, t)) : c;
    const paye = t === null ? "sa TVA à donner" : t === 0 ? "sans TVA" : "vous payez " + euros(ttc(ht, t)) + " TTC";
    dire("Le photinia entre chez Pépinière du Val à " + euros(ht) + " HT, " + paye + "." + (g.dataset.geste === "suivante" ? " L’appareil se rouvre, la TVA reste choisie." : ""));
  }, true);
  document.addEventListener("input", (ev) => {
    const f = ev.target.closest("[data-feuille-planche]");
    if (!f) return;
    // Tapé à la main : ce n'est plus le prix de l'étiquette. En B, la case reste en TTC jusqu'à la fermeture.
    if (f.dataset.mode === "a") f.dataset.pris = "0";
    peindre(f);
  });
})();
`;

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Le prix de l'étiquette",
  surtitre: "Mes fournisseurs",
  sujets: [
    {
      cle: "prix",
      mot: "Toucher le prix de l'étiquette",
      variantes: [
        { va: "aujourdhui", mot: "Aujourd'hui", dit: "Le prix de l'étiquette est une note." },
        {
          va: "a",
          mot: "A",
          dit: "La case reste hors taxes : 35,90 € TTC s'y pose ramené à sa TVA.",
        },
        {
          va: "b",
          mot: "B",
          dit: "La case passe en TTC et prend 35,90. Le hors taxes se dit dessous.",
        },
      ],
    },
  ],
  etats: [
    { nom: "aujourdhui", corps: etiquette },
    { nom: "a", etape: "aujourdhui", corps: etiquette },
    { nom: "b", etape: "aujourdhui", corps: etiquette },
  ],
  scriptEnPlus: GESTES,
  retouches: (etat) => {
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    const OR = "var(--atlas-orTexte, #8b6835)";
    const TAUX = { "5,5 %": "5.5", "10 %": "10", "20 %": "20", "Sans TVA": "0" };

    for (const nom of ["aujourdhui", "a", "b"]) {
      const e = etat(nom);
      const f = e.querySelector('[data-atlas="feuille-etiquette"]');
      f.dataset.feuillePlanche = "";
      f.dataset.mode = nom;
      f.querySelectorAll('[data-atlas="pastille-tva"]').forEach((b) => (b.dataset.taux = TAUX[b.textContent.trim()]));
      f.querySelector('[data-atlas="feuille-etiquette-case"]').nextElementSibling.dataset.signe = "";
      const note = [...f.querySelectorAll("p")].find((p) => p.textContent.startsWith("Sur l’étiquette"));
      // Le montant devant « € », pas toute la phrase : sa virgule d'après « TTC » n'est pas une décimale.
      const [, montant] = note.textContent.match(/(\d+(?:,\d+)?)\s*€/);
      f.dataset.ttcEtiquette = String(Math.round(Number(montant.replace(",", ".")) * 100));
      const boite = note.parentElement;
      if (nom === "aujourdhui") {
        note.dataset.dit = "Aujourd’hui : une note, rien ne se passe. Vous tapez votre prix hors taxes.";
      } else {
        // La note devient un bouton, à sa place : la même boîte, le même texte, et ce que le toucher fait.
        const bouton = html(
          `<button type="button" data-prendre class="${boite.className} block w-full text-left" style="${boite.getAttribute("style")}"></button>`
        );
        bouton.append(note, html(`<span data-prendre-mot class="mt-1 block text-[14.5px] font-semibold" style="color:${OR}">Prendre ce prix</span>`));
        boite.replaceWith(bouton);
      }
      // Ses deux boutons répondent : la planche ne bloque pas un prix vide, elle le dit ; leur allure suit la case (`peindre`).
      for (const [repere, geste] of [["feuille-etiquette-valider", "suivante"], ["etiquette-terminer", "terminer"]]) {
        const b = f.querySelector(`[data-atlas="${repere}"]`);
        b.removeAttribute("disabled");
        b.removeAttribute("aria-disabled");
        b.dataset.geste = geste;
      }
      const annuler = [...e.querySelectorAll("button")].find((b) => b.textContent.trim() === "Annuler" && !b.getAttribute("aria-label"));
      annuler.dataset.dit = "Dans l’appli : la feuille se referme, rien n’entre.";
    }

    // Un dernier passage : tout bouton que la planche ne fait pas répondre dit ce qu'il fait.
    document.querySelectorAll("[data-planche] button, [data-planche] a").forEach((b) => {
      if (b.dataset.va || b.dataset.dit || b.dataset.geste || b.dataset.taux || b.dataset.prendre !== undefined) return;
      const mot = (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim();
      b.dataset.dit = mot ? `Dans l'appli : « ${mot} », comme aujourd'hui.` : "Dans l'appli : comme aujourd'hui.";
    });
  },
  sortie: SORTIE,
});
