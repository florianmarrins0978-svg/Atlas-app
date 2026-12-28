// Compose la planche « Le prix d'achat et sa TVA »
// (`appli/soignee/tva-du-prix-d-achat.html`) sur les VRAIS écrans figés par
// `figer.mjs`. Seul s'ajoute ce qu'il a demandé le 28 décembre 2026 :
//   - « on peut marquer le prix HT puis le prix avec la TVA que je vais
//     payer » : chaque prix d'achat dit son hors taxes, puis son TTC ;
//   - la TVA de chaque ligne se lit sur le devis (le sien porte 20 % et
//     5,5 %) ; un prix tapé ou une étiquette la reçoivent d'un toucher ;
//   - « peu importe par quelle porte je passe » : une étiquette déposée depuis
//     la liste, sans fournisseur, se reconnaît et s'enregistre.
//
// Usage :
//   node appli/scripts/tva-du-prix-d-achat/composer.mjs <dossier de figer.mjs> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
if (!SORTIE) throw new Error("Usage : node appli/scripts/tva-du-prix-d-achat/composer.mjs <dossier> <sortie.html>");
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}`, "utf8"));
const fiche = lire("1-prix.json");
const changer = lire("2-changer.json");
const etiquette = lire("3-etiquette.json");
const refus = lire("4-liste-refus.json");
const autres = lire("6-autres.json");

// Les gestes qui répondent pour de vrai : une ligne touchée ouvre son prix et
// sa TVA, un taux choisi calcule le TTC, « Enregistrer » repeint la ligne ; un
// fournisseur choisi depuis la liste ouvre l'étiquette chez lui.
const GESTES = `
(() => {
  // Montrer un état et dire une phrase passent par le cadre commun : une seule
  // bulle, une seule minuterie.
  const parLeCadre = (cle, valeur) => { const b = document.createElement("button"); b.dataset[cle] = valeur; document.body.append(b); b.click(); b.remove(); };
  const aller = (nom) => parLeCadre("va", nom);
  const dire = (t) => parLeCadre("dit", t);
  const centimes = (t) => { const n = Number(String(t).replace(/[^0-9,.]/g, "").replace(",", ".")); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null; };
  const euros = (c) => (c / 100).toFixed(2).replace(".", ",") + "\\u00a0€";
  const taux = (t) => (t === "" ? null : Number(t));
  const tauxEnMots = (t) => String(t).replace(".", ",") + "\\u00a0%";
  const ttc = (c, t) => Math.round(c * (1 + t / 100));
  const etat = (n) => document.querySelector('[data-planche="' + n + '"]');

  // Une feuille : sa case, ses taux, et la ligne du TTC sous la case.
  const peindreFeuille = (f) => {
    const c = centimes(f.querySelector("[data-case]").value);
    const choisi = f.querySelector("[data-taux][aria-pressed=true]");
    f.querySelectorAll("[data-taux]").forEach((b) => {
      const oui = b === choisi;
      b.style.backgroundColor = oui ? "var(--atlas-ink, #1c1c1a)" : "transparent";
      b.style.color = oui ? "var(--atlas-cream, #f5f3ee)" : "var(--atlas-ink, #1c1c1a)";
    });
    const l = f.querySelector("[data-ttc]");
    if (!choisi) { l.textContent = "Sa TVA, imprimée sur la facture : un toucher."; l.style.color = "var(--atlas-or, #B98B47)"; return; }
    l.style.color = "var(--atlas-ink, #1c1c1a)";
    const t = taux(choisi.dataset.taux);
    l.textContent = c === null ? "" : t === 0 ? "Sans TVA : vous payez " + euros(c) + "." : "Vous payez " + euros(ttc(c, t)) + " TTC, TVA " + tauxEnMots(t) + " comprise.";
  };

  // ── Ses prix : la ligne touchée ouvre sa feuille ────────────────────────
  let ligne = null;
  const peindreLigne = (l) => {
    const c = Number(l.dataset.ht);
    const t = taux(l.dataset.tauxLu);
    l.querySelector("[data-ht]").textContent = euros(c) + " HT";
    const dessous = l.querySelector("[data-ttc-ligne]");
    if (t === null) { dessous.textContent = "TVA à donner"; dessous.style.color = "var(--atlas-or, #B98B47)"; dessous.style.fontWeight = "600"; }
    else { dessous.textContent = t === 0 ? "sans TVA" : euros(ttc(c, t)) + " TTC"; dessous.style.color = "var(--atlas-ink, #1c1c1a)"; dessous.style.fontWeight = "600"; }
    const src = l.querySelector("[data-source]");
    src.textContent = src.dataset.source + (t === null || t === 0 ? "" : ", TVA " + tauxEnMots(t));
  };
  document.querySelectorAll("[data-ligne-tva]").forEach(peindreLigne);
  document.querySelectorAll("[data-feuille-tva]").forEach(peindreFeuille);

  document.addEventListener("click", (ev) => {
    const l = ev.target.closest("[data-ligne-tva]");
    if (l && !ev.target.closest("[data-dit]")) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      ligne = l;
      const f = etat("tva-prix").querySelector("[data-feuille-tva]");
      f.querySelector("[data-nom-feuille]").textContent = l.dataset.nom;
      f.querySelector("[data-case]").value = (Number(l.dataset.ht) / 100).toFixed(2).replace(".", ",").replace(",00", "");
      f.querySelectorAll("[data-taux]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.taux === l.dataset.tauxLu)));
      peindreFeuille(f);
      aller("tva-prix");
      return;
    }
    const b = ev.target.closest("[data-taux]");
    if (b) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const f = b.closest("[data-feuille-tva]");
      f.querySelectorAll("[data-taux]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      peindreFeuille(f);
      return;
    }
    const g = ev.target.closest("[data-geste]");
    if (!g) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const f = g.closest("[data-feuille-tva]");
    const c = f ? centimes(f.querySelector("[data-case]").value) : null;
    const choisi = f ? f.querySelector("[data-taux][aria-pressed=true]") : null;
    if (g.dataset.geste === "enregistrer") {
      if (c === null) { dire("Tapez son prix hors taxes."); return; }
      const cible = ligne && etat("prix-propose").querySelector('[data-ligne-tva][data-nom="' + CSS.escape(ligne.dataset.nom) + '"]');
      if (cible) { cible.dataset.ht = String(c); cible.dataset.tauxLu = choisi ? choisi.dataset.taux : ""; peindreLigne(cible); }
      aller("prix-propose");
      dire(choisi ? "Enregistré : la ligne dit son hors taxes, puis ce que vous payez." : "Enregistré. Sa TVA reste à donner.");
      return;
    }
    if (g.dataset.geste === "etiquette-suivante" || g.dataset.geste === "etiquette-terminer") {
      if (c === null) { dire("Tapez votre prix hors taxes."); return; }
      const chez = f.dataset.chez || "ce fournisseur";
      const paye = choisi ? (taux(choisi.dataset.taux) === 0 ? euros(c) + " sans TVA" : euros(ttc(c, taux(choisi.dataset.taux))) + " TTC") : "sa TVA à donner";
      dire("Le photinia entre chez " + chez + " à " + euros(c) + " HT, " + paye + "." + (g.dataset.geste === "etiquette-suivante" ? " L'appareil se rouvre, la TVA reste choisie." : ""));
      return;
    }
    if (g.dataset.geste === "chez") {
      const f2 = etat("liste-prix").querySelector("[data-feuille-tva]");
      f2.dataset.chez = g.dataset.chez;
      etat("liste-prix").querySelector("[data-chez-qui]").textContent = "Chez " + g.dataset.chez;
      aller("liste-prix");
    }
  }, true);
  document.addEventListener("input", (ev) => {
    const f = ev.target.closest("[data-feuille-tva]");
    if (f) peindreFeuille(f);
  });
})();
`;

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Le prix d'achat et sa TVA",
  surtitre: "Mes fournisseurs",
  sujets: [
    {
      cle: "prix",
      mot: "Ses prix",
      variantes: [
        { va: "prix-aujourdhui", mot: "Aujourd'hui", dit: "Un seul prix par ligne, hors taxes. Rien ne dit ce que vous payez." },
        {
          va: "prix-propose",
          mot: "Proposé",
          dit: "Le prix hors taxes, puis ce que vous payez TVA comprise. La TVA de chaque ligne se lit sur le devis. Une étiquette ou un prix tapé : « TVA à donner », touchez la ligne.",
          sous: ["tva-prix"],
        },
      ],
    },
    {
      cle: "tva",
      mot: "Donner sa TVA",
      variantes: [
        { va: "tva-prix", mot: "En touchant un prix", dit: "La feuille du prix porte sa TVA : 5,5, 10 ou 20 %, ou sans TVA. Ce que vous payez se calcule sous la case." },
        { va: "tva-etiquette", mot: "Sur une étiquette", dit: "La même ligne sur l'étiquette lue. Choisie une fois, elle reste choisie pour l'étiquette suivante." },
      ],
    },
    {
      cle: "liste",
      mot: "Une étiquette depuis la liste",
      variantes: [
        { va: "liste-aujourdhui", mot: "Aujourd'hui", dit: "Déposée ici, sans fournisseur, l'étiquette se refuse et vous renvoie à sa fiche." },
        {
          va: "liste-propose",
          mot: "Proposé",
          dit: "Elle se reconnaît ici aussi : vous choisissez chez qui, puis vous tapez votre prix. Rien n'est gardé, comme sur la fiche.",
          sous: ["liste-prix"],
        },
      ],
    },
  ],
  etats: [
    { nom: "prix-aujourdhui", corps: fiche },
    { nom: "prix-propose", etape: "prix-aujourdhui", corps: fiche },
    { nom: "tva-prix", corps: changer },
    { nom: "tva-etiquette", etape: "tva-prix", corps: etiquette },
    { nom: "liste-aujourdhui", corps: refus },
    { nom: "liste-propose", etape: "liste-aujourdhui", corps: autres },
    { nom: "liste-prix", etape: "liste-aujourdhui", corps: etiquette },
  ],
  scriptEnPlus: GESTES,
  retouches: (etat) => {
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    const ENCRE = "var(--atlas-ink, #1c1c1a)";
    const DOUX = "var(--atlas-inkSoft, #4a4a44)";
    const TRAIT = "var(--atlas-line, rgba(28,28,26,0.12))";
    const voile = (e) => e.querySelector(".fixed.inset-0.z-40");
    const annuler = (e) => [...e.querySelectorAll("button")].find((b) => b.textContent.trim() === "Annuler" && !b.getAttribute("aria-label"));

    // ── Ses prix, proposés : le hors taxes, puis le TTC ; la TVA dans la source.
    // Les taux sont ceux de son devis du 28 décembre (5,5 % sur les sapins,
    // 20 % sur les bûches) ; l'étiquette n'en imprime aucun.
    const TAUX = { "Bûches de chêne 50 cm": "20", "Nordmann coupé 150/175": "5.5", "Nordmann coupé 200/250": "5.5" };
    etat("prix-propose").querySelectorAll('[data-atlas="prix-achat"]').forEach((l) => {
      const nom = l.querySelector('[data-atlas="changer-le-prix"]').textContent.trim();
      const [prix, unite] = l.querySelector(".flex-none").children;
      l.dataset.ligneTva = "";
      l.dataset.nom = nom;
      l.dataset.ht = String(Math.round(Number(prix.textContent.replace(/[^0-9,]/g, "").replace(",", ".")) * 100));
      // `tauxLu`, jamais `taux` : `[data-taux]` désigne les boutons de la feuille.
      l.dataset.tauxLu = TAUX[nom] ?? "";
      l.style.cursor = "pointer";
      prix.dataset.ht = "";
      unite.before(html(`<small data-ttc-ligne class="mt-0.5 whitespace-nowrap text-[14.5px]" style="font-variant-numeric:tabular-nums lining-nums"></small>`));
      const src = l.querySelector("small");
      src.dataset.source = src.textContent;
      l.querySelector('[aria-label^="Retirer"]').dataset.dit = "Dans l'appli : le prix se retire, « Annuler » le rend, comme aujourd'hui.";
    });

    // Les deux états de « Ses prix » s'ouvrent sur la liste, là où le prix change.
    for (const n of ["prix-aujourdhui", "prix-propose"]) etat(n).querySelector('[data-atlas="prix-achat"]').dataset.defiler = "";

    // ── Donner sa TVA : la feuille du prix, puis celle de l'étiquette ──────
    const rangeeDesTaux = (choisi) =>
      `<p class="mt-4 text-[14.5px]" style="color:${DOUX}">Sa TVA</p>
      <div class="mt-1.5 flex flex-wrap gap-2.5">${[
        ["5.5", "5,5 %"],
        ["10", "10 %"],
        ["20", "20 %"],
        ["0", "Sans TVA"],
      ]
        .map(([t, mot]) => `<button type="button" data-taux="${t}" aria-pressed="${t === choisi}" class="min-h-[44px] rounded-full px-4 text-[15px] font-semibold" style="color:${ENCRE};box-shadow:inset 0 0 0 1.5px ${TRAIT}">${mot}</button>`)
        .join("")}</div>
      <p data-ttc class="mt-3 text-[15.5px] font-semibold" style="font-variant-numeric:tabular-nums lining-nums"></p>`;
    const prixTouche = etat("tva-prix");
    const feuillePrix = prixTouche.querySelector('[data-atlas="feuille-du-prix"]');
    feuillePrix.dataset.feuilleTva = "";
    feuillePrix.querySelector("p").dataset.nomFeuille = "";
    feuillePrix.querySelector('[data-atlas="feuille-du-prix-case"]').dataset.case = "";
    feuillePrix.querySelector("label").after(html(`<div>${rangeeDesTaux("5.5")}</div>`));
    feuillePrix.querySelector('[data-atlas="feuille-du-prix-valider"]').dataset.geste = "enregistrer";
    annuler(prixTouche).dataset.va = "prix-propose";
    voile(prixTouche).dataset.plancheRetour = "prix-propose";

    // L'étiquette lue : sur la fiche (« Sur une étiquette »), puis depuis la liste.
    const surLEtiquette = (e, retour) => {
      const f = e.querySelector('[data-atlas="feuille-etiquette"]');
      f.dataset.feuilleTva = "";
      f.dataset.chez = "Ferme des Coteaux";
      f.querySelector('[data-atlas="feuille-etiquette-case"]').dataset.case = "";
      f.querySelector("label").after(html(`<div>${rangeeDesTaux("")}</div>`));
      // Ses deux boutons s'allument : la planche ne bloque pas un prix vide, elle le dit.
      for (const [repere, geste] of [["feuille-etiquette-valider", "etiquette-suivante"], ["etiquette-terminer", "etiquette-terminer"]]) {
        const b = f.querySelector(`[data-atlas="${repere}"]`);
        b.removeAttribute("disabled");
        b.removeAttribute("aria-disabled");
        b.classList.remove("cursor-not-allowed");
        b.dataset.geste = geste;
        if (geste === "etiquette-suivante") {
          b.style.backgroundColor = "var(--atlas-plein, #7d9a6d)";
          b.style.color = "var(--atlas-card, #faf9f5)";
        } else b.style.color = ENCRE;
      }
      annuler(e).dataset.va = retour;
      voile(e).dataset.plancheRetour = retour;
      return f;
    };
    surLEtiquette(etat("tva-etiquette"), "prix-propose");

    // ── Une étiquette depuis la liste : chez qui, puis son prix ───────────
    const choix = etat("liste-propose");
    const titre = choix.querySelector('[data-atlas="devis-lu-sans-societe"] h2');
    titre.textContent = "Chez quel fournisseur ?";
    titre.closest(".flex").after(html(`<p class="mt-1 text-[14.5px]" style="color:${DOUX}">Étiquette lue : Photinia x fraseri 'Red Robin', pot de 10 L, 100 à 125 cm.</p>`));
    choix.querySelectorAll('[data-atlas="autres-societes"] button').forEach((b) => {
      b.dataset.geste = "chez";
      b.dataset.chez = b.textContent.trim();
    });
    choix.querySelector('[data-atlas="autres-societes"]').append(
      html(`<button type="button" data-dit="Dans l'appli : son nom se tape, puis votre prix." class="block min-h-[52px] w-full py-3 text-left text-[17.5px] font-semibold" style="color:var(--atlas-or, #B98B47);border-top:1px solid var(--atlas-lineSoft, rgba(28,28,26,0.07))">Un nouveau fournisseur</button>`)
    );
    voile(choix).dataset.plancheRetour = "liste-aujourdhui";
    const listePrix = etat("liste-prix");
    surLEtiquette(listePrix, "liste-propose");
    listePrix
      .querySelector('[data-atlas="feuille-etiquette"]')
      .prepend(html(`<p data-chez-qui class="mb-1 text-[11px] font-semibold uppercase tracking-[0.24em]" style="color:var(--atlas-or, #B98B47)">Chez Ferme des Coteaux</p>`));

    // Un dernier passage : tout bouton que la planche ne fait pas répondre dit ce qu'il fait.
    document.querySelectorAll("[data-planche] button, [data-planche] a").forEach((b) => {
      if (b.dataset.va || b.dataset.dit || b.dataset.geste || b.dataset.taux || b.closest("[data-ligne-tva]")) return;
      const mot = (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim();
      b.dataset.dit = mot ? `Dans l'appli : « ${mot} », comme aujourd'hui.` : "Dans l'appli : comme aujourd'hui.";
    });
  },
  sortie: SORTIE,
});
