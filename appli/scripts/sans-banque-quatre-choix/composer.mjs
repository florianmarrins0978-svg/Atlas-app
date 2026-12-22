// Compose la planche « Sans banque, quatre choix » (`appli/soignee/sans-banque-quatre-choix.html`)
// sur les VRAIS écrans figés par `figer.mts`. Les quatre choix que le lot
// « sans banque, la suite » lui laisse (`docs/lot-sans-banque-la-suite.md`,
// « Ce qui reste ouvert ») ; sa demande du 21 décembre 2026 : « une planche
// d'abord, je choisis, puis tu codes ». Seul s'ajoute le changement
// (`CLAUDE.md` §3 bis) :
//   1. chez sa comptable, la colonne « Ligne de banque » d'un ticket sans
//      banque, qui ne dit pas comment il a été payé : A, « Paiement » en tête et
//      « Payé par carte », ou « Paiement non dit », sous la catégorie ; B, la même tête, et le moyen dans
//      le nom (le tableau ne vit qu'à la largeur d'un ordinateur : il entre en
//      image, prise sur la vraie page et retouchée sur place) ;
//   2. une facture aux totaux non lus : « Taper les totaux » ouvre la feuille
//      d'un achat, réduite à ses totaux ;
//   3. « Sans facture » sous un virement qui n'a pas sa pièce, « Sans ticket »
//      restant sous une carte ;
//   4. la même facture déposée sur la fiche ET prise en photo dans Ma TVA : A, la fiche
//      le demande au dépôt ; B, Ma TVA le demande sur l'achat le plus récent.
// Usage :
//   node appli/scripts/sans-banque-quatre-choix/composer.mjs <figé (figer.mts)> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}.json`, "utf8"));
const tva = lire("4-tva");
const feuille = lire("2-feuille");
const fournisseur = lire("2-fournisseur");
const releve = lire("3-releve");
const image = (f) => `data:image/png;base64,${readFileSync(`${S}/${f}.png`).toString("base64")}`;

// Le tableau de sa comptable, à la largeur de son ordinateur : il se fait glisser sur un téléphone.
const comptable = (f) => ({
  html: `<main class="px-4 pb-24 pt-4"><div style="overflow-x:auto;padding:2px 2px 6px"><img src="${image(f)}" alt="La page de votre comptable, sur son ordinateur" style="width:1180px;max-width:none;display:block;border-radius:8px;box-shadow:0 1px 3px rgba(28,28,26,0.18)"></div><p class="mt-2 text-center text-[13px]" style="color:var(--atlas-inkSoft, #4a4a44)">Sur son ordinateur. Faites glisser.</p></main>`,
  classeBody: tva.classeBody,
  styleHtml: tva.styleHtml,
});

const SUJETS = [
  {
    cle: "comptable",
    mot: "Chez ta comptable",
    variantes: [
      { va: "comptable-aujourdhui", mot: "Aujourd’hui", dit: "Un ticket sans banque, sous « Ligne de banque », ne dit pas comment il a été payé." },
      { va: "comptable-a", mot: "A", dit: "A : « Paiement » en tête, et comment il a été payé sous la catégorie." },
      { va: "comptable-b", mot: "B", dit: "B : « Paiement » en tête, et le moyen dans le nom." },
    ],
  },
  {
    cle: "totaux",
    mot: "Facture illisible",
    variantes: [
      { va: "totaux-aujourdhui", mot: "Aujourd’hui", dit: "Terreau : ses totaux n’ont pas été lus, rien ne permet de les taper." },
      { va: "totaux-propose", mot: "Proposé", dit: "Touchez « Taper les totaux ».", sous: ["totaux-feuille", "totaux-tapes"] },
    ],
  },
  {
    cle: "virement",
    mot: "Sans facture",
    variantes: [
      { va: "virement-aujourdhui", mot: "Aujourd’hui", dit: "Un virement sans pièce dit « Sans ticket »." },
      { va: "virement-propose", mot: "Proposé", dit: "Un virement dit « Sans facture » ; une carte garde « Sans ticket »." },
    ],
  },
  {
    cle: "double",
    mot: "En double",
    variantes: [
      { va: "double-aujourdhui", mot: "Aujourd’hui", dit: "La même facture, prise en photo le 3 et déposée le 22 : sa TVA compte deux fois." },
      { va: "double-a", mot: "A", dit: "A : la fiche du fournisseur le demande au dépôt.", sous: ["double-a-fiche"] },
      { va: "double-b", mot: "B", dit: "B : Ma TVA le demande sur l’achat le plus récent." },
    ],
  },
];

const etat = (nom, sujet, corps) => ({ nom, etape: `${sujet}-aujourdhui`, corps });
const etats = [
  etat("comptable-aujourdhui", "comptable", comptable("1-aujourdhui")),
  etat("comptable-a", "comptable", comptable("1-a")),
  etat("comptable-b", "comptable", comptable("1-b")),
  etat("totaux-aujourdhui", "totaux", fournisseur),
  etat("totaux-propose", "totaux", fournisseur),
  etat("totaux-feuille", "totaux", feuille),
  etat("totaux-tapes", "totaux", fournisseur),
  etat("virement-aujourdhui", "virement", releve),
  etat("virement-propose", "virement", releve),
  etat("double-aujourdhui", "double", tva),
  etat("double-a", "double", tva),
  etat("double-a-fiche", "double", fournisseur),
  etat("double-b", "double", tva),
];

// La variante de la tête suit l'état montré ; une feuille s'ouvre sous la tête.
const GESTES = `
(() => {
  document.addEventListener("submit", (ev) => ev.preventDefault(), true);
  const tete = document.querySelector(".planche-tete");
  const barres = [...tete.querySelectorAll("[data-sujet]")];
  const suivre = () => {
    const vu = document.querySelector("[data-planche]:not([hidden])");
    if (!vu) return;
    const sujet = (vu.dataset.etape || vu.dataset.planche).replace(/-aujourdhui$/, "");
    barres.forEach((b) => { if (b.hidden !== (b.dataset.sujet !== sujet)) b.hidden = !b.hidden; });
    tete.querySelectorAll("[data-variante]").forEach((x) => {
      const oui = x.dataset.va === vu.dataset.planche || (x.dataset.sous || "").split(" ").includes(vu.dataset.planche);
      x.setAttribute("aria-current", String(oui));
      if (oui) x.closest("[data-sujet]").querySelector(".planche-variante-dit").textContent = x.dataset.phrase;
    });
  };
  new MutationObserver((m) => { if (m.some((r) => r.target.matches("[data-planche]"))) suivre(); }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ["hidden"] });
  document.addEventListener("click", (ev) => {
    if (ev.target.closest("label")?.querySelector("input")) { ev.stopImmediatePropagation(); return; }
    const voile = ev.target.closest(".fixed.inset-0.z-40");
    if (voile && !ev.target.closest(".atlas-feuille")) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const b = document.createElement("button");
      if (voile.dataset.plancheRetour) b.dataset.va = voile.dataset.plancheRetour;
      else b.dataset.dit = "Dans l’appli : la fiche se referme.";
      document.body.append(b); b.click(); b.remove();
    }
  }, true);
  const caler = () => document.querySelectorAll("[data-planche] .fixed.inset-0.z-40").forEach((o) => {
    o.style.top = tete.offsetHeight + "px";
    const f = o.querySelector(".atlas-feuille");
    if (f) f.style.maxHeight = "100%";
  });
  caler();
  addEventListener("resize", caler);
  new ResizeObserver(caler).observe(tete);
  suivre();
})();
`;

await composer({
  sortie: SORTIE,
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Sans banque, quatre choix",
  surtitre: "Pour mon comptable",
  etapes: SUJETS.map((s) => ({ va: `${s.cle}-aujourdhui`, mot: s.mot })),
  etats,
  donnees: { SUJETS },
  scriptEnPlus: GESTES,
  retouches: (etat, { SUJETS }) => {
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    const texte = (racine, avant, apres) => {
      const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
      for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
        if (n.nodeValue.includes(avant)) {
          n.nodeValue = n.nodeValue.replace(avant, apres);
          return n.parentElement;
        }
      }
      throw new Error(`« ${avant} » est introuvable dans ${racine.dataset.planche ?? racine.tagName}`);
    };
    const un = (racine, selecteur) => {
      const e = racine.querySelector(selecteur);
      if (!e) throw new Error(`${selecteur} est introuvable dans ${racine.dataset.planche}`);
      return e;
    };
    const parTexte = (racine, selecteur, mot) => {
      const e = [...racine.querySelectorAll(selecteur)].find((x) => x.textContent.includes(mot));
      if (!e) throw new Error(`${selecteur} « ${mot} » est introuvable dans ${racine.dataset.planche}`);
      return e;
    };

    // ─── La tête : sous les sujets, leurs variantes et la phrase de chacune ───
    const style = document.createElement("style");
    style.textContent = `
      .planche-variantes { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
      .planche-variantes button { min-height: 36px; padding: 0 13px; border-radius: 999px; border: 0; font: inherit; font-size: 13.5px; font-weight: 600;
        background: transparent; box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)); color: var(--atlas-inkSoft, #4a4a44); cursor: pointer; }
      .planche-variantes button[aria-current="true"] { box-shadow: inset 0 0 0 2px var(--atlas-ink, #1c1c1a); color: var(--atlas-ink, #1c1c1a); }
      .planche-variante-dit { margin: 8px 0 0; font-size: 14px; line-height: 1.4; color: var(--atlas-inkSoft, #4a4a44); letter-spacing: 0; text-transform: none; font-weight: 400; }
      [data-sujet][hidden] { display: none; }
    `;
    document.head.append(style);
    const tete = document.querySelector(".planche-tete");
    for (const s of SUJETS) {
      tete.append(
        html(`<div data-sujet="${s.cle}" hidden><nav class="planche-variantes" aria-label="${s.mot}">${s.variantes
          .map((v) => `<button type="button" data-variante data-va="${v.va}" data-sous="${(v.sous ?? []).join(" ")}" data-phrase="${v.dit}">${v.mot}</button>`)
          .join("")}</nav><div class="planche-variante-dit" role="note"></div></div>`)
      );
    }

    // Le bouton bordé de la fiche (« PDF, photo ou Excel »), repris pour chaque geste ajouté.
    const boutonBorde = (mot) => {
      const b = un(etat("totaux-aujourdhui"), '[data-atlas="fichier-facture"]').cloneNode(true);
      b.removeAttribute("data-atlas");
      b.querySelector("svg")?.remove();
      texte(b, "PDF, photo ou Excel", mot);
      return b;
    };
    // La question ambrée, posée sous ce qu'elle concerne.
    const question = (titre, phrase, gestes) => {
      const q = html(`<div class="mb-2 mt-1 rounded-[14px] px-3.5 py-3" style="background-color:var(--atlas-carteAmbreFond, #f6ecd9);color:var(--atlas-carteAmbreTexte, #8a5a1c)">
        <p class="text-[15px] font-semibold">${titre}</p><p class="mt-0.5 text-[14px] leading-[1.35]">${phrase}</p><div class="mt-2.5 grid grid-cols-2 gap-2"></div></div>`);
      for (const [mot, dit, va] of gestes) {
        const b = boutonBorde(mot);
        b.dataset.dit = dit;
        if (va) b.dataset.va = va;
        b.style.minHeight = "44px";
        b.style.fontSize = "15px";
        q.lastElementChild.append(b);
      }
      return q;
    };
    const facture = (racine, nom) => parTexte(racine, '[data-atlas="facture-recue"]', nom);

    // ─── 2. La facture aux totaux non lus ───
    const terreau = facture(etat("totaux-propose"), "Terreau");
    texte(terreau, "Reçue le 22/12/2026", "Reçue le 22/12/2026. Totaux non lus.");
    const taper = boutonBorde("Taper les totaux");
    taper.dataset.va = "totaux-feuille";
    taper.style.margin = "0 0 10px";
    terreau.after(taper);
    // La feuille d'un achat, réduite à ce qu'une facture n'a pas pu dire : son total et son taux.
    const f2 = etat("totaux-feuille");
    texte(f2, "Écrire un achat", "Pépinière des Coteaux");
    texte(f2, "À la main", "Terreau, chantier Moreau");
    for (const mot of ["Où", "Date", "Quoi", "Autoliquidation", "Payé par"]) {
      const titre = [...f2.querySelectorAll(".atlas-feuille span")].find((s) => s.children.length === 0 && s.textContent.trim() === mot);
      if (!titre) throw new Error(`Le champ « ${mot} » est introuvable dans la feuille d'un achat`);
      titre.parentElement.remove();
    }
    texte(f2, "Total payé", "Total TTC");
    texte(f2, "TVA du ticket", "TVA de la facture");
    texte(f2, "Si votre ticket en affiche une autre", "Si votre facture en affiche une autre");
    const enregistrer = un(f2, '[data-atlas="ajouter-aux-achats"]');
    enregistrer.textContent = "Enregistrer";
    enregistrer.removeAttribute("disabled");
    // Remplie comme il la remplirait : 312,00 € à 20 %, la TVA se calcule.
    un(f2, 'input[placeholder="0,00 €"]').setAttribute("value", "312,00\u00a0€");
    un(f2, '[data-atlas="tva-recuperee"] span:last-child').textContent = "52,00\u00a0€";
    enregistrer.style.opacity = "1";
    enregistrer.dataset.va = "totaux-tapes";
    enregistrer.dataset.dit = "Dans l’appli : la facture entre dans Ma TVA et au dossier de décembre, comme une facture lue.";
    enregistrer.nextElementSibling.dataset.va = "totaux-propose";
    un(f2, ".fixed.inset-0.z-40").dataset.plancheRetour = "totaux-propose";
    un(f2, 'button[aria-label="Refermer"]').dataset.va = "totaux-propose";
    // Tapés : la facture se lit comme l'autre.
    texte(facture(etat("totaux-tapes"), "Terreau"), "Reçue le 22/12/2026", "Reçue le 22/12/2026, 312,00\u00a0€ TTC");

    // ─── 3. « Sans facture » sous un virement ───
    const vir = parTexte(etat("virement-propose"), '[data-atlas="ligne-du-releve"]', "VIR SEPA");
    texte(vir, "Sans ticket", "Sans facture");

    // ─── 4. La même facture, deux fois ───
    const ligneAchat = (racine, mot) => parTexte(racine, '[data-atlas="ligne-achat"]', mot);
    const memeOui = "Dans l’appli : la facture garde sa place, l’achat du 3 décembre se retire. Sa TVA ne compte plus qu’une fois.";
    const memeNon = "Dans l’appli : les deux achats restent, et la question ne revient plus.";
    // A : au dépôt, sur la fiche du fournisseur.
    const depot = ligneAchat(etat("double-a"), "22 décembre");
    depot.dataset.va = "double-a-fiche";
    depot.style.cursor = "pointer";
    depot.dataset.dit = "La facture vient de la fiche du fournisseur : c’est là qu’elle a été déposée.";
    facture(etat("double-a-fiche"), "Arbustes").after(
      question("Déjà dans Ma TVA ?", "Pépinière des Coteaux, 1\u00a0250,00\u00a0€, pris en photo le 3 décembre.", [
        ["La même", memeOui, null],
        ["Une autre", memeNon, null],
      ])
    );
    // B : dans Ma TVA, sur l'achat le plus récent.
    const recent = ligneAchat(etat("double-b"), "22 décembre");
    un(recent, '[data-atlas="moyen-achat"]').parentElement.before(
      question("En double ?", "Le même montant que l’achat du 3 décembre.", [
        ["La même", memeOui, null],
        ["Une autre", memeNon, null],
      ])
    );
  },
});
console.log(`Composé : ${SORTIE}`);
