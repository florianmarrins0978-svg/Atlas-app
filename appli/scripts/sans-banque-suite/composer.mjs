// Compose la planche « Sans banque, la suite » (`appli/soignee/sans-banque-suite.html`)
// sur les VRAIS écrans figés par `figer.mts`, et les VRAIS PDF composés par
// `../apport-sur-le-pdf/exemple.ts`. Son « 2 ok » et son « 1 oui » du
// 21 décembre 2026 : cinq sujets, chacun avec ce qu'il voit aujourd'hui et ce
// qui est proposé. Seul s'ajoute le changement (`CLAUDE.md` §3 bis) :
//   1. « Payé par » sur un ticket déjà saisi : A, les quatre boutons sous le
//      ticket qui ne le dit pas ; B, le ticket se rouvre dans sa feuille ;
//   2. un ticket « Autre » sans banque s'ouvre sur les catégories, comme une
//      ligne de banque ;
//   3. une facture de fournisseur entre au dossier par sa pièce : A, « Payé
//      par » sur sa fiche ; B, elle rejoint aussi ses achats de Ma TVA ;
//   4. un ticket rejeté dans Mes dossiers : sa carte ne lui propose plus de
//      se relier à lui-même, mais sa photo et sa feuille ;
//   5. l'apport sur le PDF : A, la ligne le dit ; B, la ligne le dit et
//      l'apport a sa ligne à la page du 108. Dans les deux, le bandeau ne parle
//      plus des « lignes de la banque » d'un dossier qui n'en a aucune.
// `figer.mts` et `../apport-sur-le-pdf/exemple.ts` lisent ce que seul le lot
// sans banque a (le moyen d'un achat, le verdict sur un ticket, `sansLigne`) :
// ils vivent sur sa branche, `lot/dossier-sans-banque`, et rejoignent `main`
// avec lui. Ce compositeur et `decouper.py` n'en lisent rien.
// Usage :
//   node appli/scripts/sans-banque-suite/composer.mjs <figé (figer.mts)> <PDF découpés (exemple.ts, puis decouper.py)> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, P, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}.json`, "utf8"));
const tva = lire("1-tva");
const feuille = lire("2-feuille");
const releve = lire("3-releve");
const fournisseur = lire("4-fournisseur");
const dossiers = lire("5-dossiers");
const categories = lire("6-categories");
const feuillePointP = lire("7-feuille-point-p");
const image = (f) => `data:image/png;base64,${readFileSync(`${P}/${f}.png`).toString("base64")}`;
// Un morceau de PDF se lit à sa taille de page (110 points par pouce, comme
// `pdftoppm -r 110`) : réduit à l'écran du téléphone, ses lettres faisaient
// cinq pixels. Plus large que l'écran, il se fait glisser.
const largeurLue = (f) => Math.round(readFileSync(`${P}/${f}.png`).readUInt32BE(16) * (110 / 200));

// Le PDF, agrandi là où il change : le bandeau, le sommaire, la ligne, et pour B
// la page du 108 (`exemple.ts`, puis `pdftoppm -r 200` et la découpe).
const pdf = (variante, morceaux) => ({
  html: `<main class="px-4 pb-24 pt-4" data-pdf="${variante}">${morceaux
    .map(([f, page]) => `<figure class="mb-5"><div style="overflow-x:auto;padding:2px 2px 6px"><img src="${image(`${variante}-${f}`)}" alt="${page} du PDF" style="width:${largeurLue(`${variante}-${f}`)}px;max-width:none;display:block;border-radius:6px;background:#fff;box-shadow:0 1px 3px rgba(28,28,26,0.18)"></div><figcaption class="mt-1.5 text-center text-[13px]" style="color:var(--atlas-inkSoft, #4a4a44)">${page}</figcaption></figure>`)
    .join("")}</main>`,
  classeBody: tva.classeBody,
  styleHtml: tva.styleHtml,
});

// Les sujets, leurs variantes, et la phrase qui dit ce qu'on regarde.
const SUJETS = [
  {
    cle: "paye",
    mot: "Payé par",
    variantes: [
      { va: "paye-aujourdhui", mot: "Aujourd’hui", dit: "Un ticket saisi sans « Payé par » ne se complète plus." },
      { va: "paye-a", mot: "A", dit: "A : « Payé par » sous le ticket qui ne le dit pas." },
      { va: "paye-b", mot: "B", dit: "B : le ticket se rouvre dans sa feuille.", sous: ["paye-b-feuille"] },
    ],
  },
  {
    cle: "autre",
    mot: "Autre",
    variantes: [
      { va: "autre-aujourdhui", mot: "Aujourd’hui", dit: "Un ticket « Autre » reste à classer, au 471." },
      { va: "autre-propose", mot: "Proposé", dit: "Touchez le ticket Bricoman : il se range comme une ligne de banque.", sous: ["autre-categories", "autre-choisi"] },
    ],
  },
  {
    cle: "fournisseur",
    mot: "Fournisseurs",
    variantes: [
      { va: "fournisseur-aujourdhui", mot: "Aujourd’hui", dit: "Sans banque, sa facture n’entre pas au dossier." },
      { va: "fournisseur-a", mot: "A", dit: "A : « Payé par » sur sa fiche." },
      { va: "fournisseur-b", mot: "B", dit: "B : elle rejoint vos achats, et sa TVA compte." },
      { va: "fournisseur-dossier", mot: "Au dossier", dit: "A ou B : elle entre au dossier de sa date." },
    ],
  },
  {
    cle: "rejet",
    mot: "Rejeté",
    variantes: [
      { va: "rejet-aujourdhui", mot: "Aujourd’hui", dit: "Le ticket rejeté se propose de se relier à lui-même." },
      { va: "rejet-propose", mot: "Proposé", dit: "Sa photo, ou sa feuille.", sous: ["rejet-feuille"] },
    ],
  },
  {
    cle: "apport",
    mot: "Apport",
    variantes: [
      { va: "apport-aujourdhui", mot: "Aujourd’hui", dit: "380,00 € en espèces, la caisse n’avait que 362,00 €. Le PDF ne dit pas les 18,00 € d’apport." },
      { va: "apport-a", mot: "A", dit: "A : la ligne le dit." },
      { va: "apport-b", mot: "B", dit: "B : la ligne le dit, et l’apport a sa ligne au 108." },
    ],
  },
];

const etat = (nom, sujet, corps) => ({ nom, etape: `${sujet}-aujourdhui`, corps });
const etats = [
  etat("paye-aujourdhui", "paye", tva),
  etat("paye-a", "paye", tva),
  etat("paye-b", "paye", tva),
  etat("paye-b-feuille", "paye", feuille),
  etat("autre-aujourdhui", "autre", releve),
  etat("autre-propose", "autre", releve),
  etat("autre-categories", "autre", categories),
  etat("autre-choisi", "autre", releve),
  etat("fournisseur-aujourdhui", "fournisseur", fournisseur),
  etat("fournisseur-a", "fournisseur", fournisseur),
  etat("fournisseur-b", "fournisseur", tva),
  etat("fournisseur-dossier", "fournisseur", releve),
  etat("rejet-aujourdhui", "rejet", dossiers),
  etat("rejet-propose", "rejet", dossiers),
  etat("rejet-feuille", "rejet", feuillePointP),
  etat("apport-aujourdhui", "apport", pdf("aujourdhui", [["bandeau", "Page 1"], ["ligne", "Page 3"]])),
  etat("apport-a", "apport", pdf("a", [["bandeau", "Page 1"], ["ligne", "Page 3"]])),
  etat("apport-b", "apport", pdf("b", [["bandeau", "Page 1"], ["sommaire", "Page 1"], ["ligne", "Page 3"], ["108", "Page 5"]])),
];

// Les gestes de la planche : la variante de la tête suit l'état montré, une
// pastille se choisit, une catégorie choisie s'écrit sur le ticket, et une
// feuille s'ouvre sous la tête, pas par-dessus.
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
  // Seul un état montré ou caché fait suivre : la tête qui se cache elle-même bouclerait.
  new MutationObserver((m) => { if (m.some((r) => r.target.matches("[data-planche]"))) suivre(); }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ["hidden"] });
  document.addEventListener("click", (ev) => {
    if (ev.target.closest("label")?.querySelector("input")) { ev.stopImmediatePropagation(); return; }
    const pastille = ev.target.closest("[data-planche-pastille]");
    if (pastille) {
      pastille.parentElement.querySelectorAll("[data-planche-pastille]").forEach((p) => {
        p.setAttribute("style", p === pastille ? pastille.dataset.choisi : pastille.dataset.libre);
        p.setAttribute("aria-pressed", String(p === pastille));
      });
      // Sa phrase passe par celle de la planche (\`data-dit\`) ; sur la feuille, choisir suffit.
      if (pastille.dataset.planchePastille) pastille.dataset.dit = pastille.dataset.planchePastille.replace("{moyen}", pastille.textContent.trim().toLowerCase());
      else { ev.preventDefault(); ev.stopImmediatePropagation(); }
      return;
    }
    // Le voile autour d'une feuille la referme, comme dans l'appli.
    const voile = ev.target.closest(".fixed.inset-0.z-40");
    if (voile && !ev.target.closest(".atlas-feuille")) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const b = document.createElement("button");
      if (voile.dataset.plancheRetour) b.dataset.va = voile.dataset.plancheRetour;
      else b.dataset.dit = "Dans l’appli : la fiche se referme.";
      document.body.append(b); b.click(); b.remove();
      return;
    }
    const categorie = ev.target.closest("[data-planche-categorie]");
    if (categorie) {
      document.querySelector('[data-planche="autre-choisi"] [data-planche-bricoman]').textContent = categorie.dataset.plancheCategorie;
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
  titre: "Sans banque, la suite",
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
    const ligneAchat = (racine, fournisseur) => {
      const li = [...racine.querySelectorAll('[data-atlas="ligne-achat"]')].find((l) => l.textContent.includes(fournisseur));
      if (!li) throw new Error(`L'achat ${fournisseur} est introuvable dans ${racine.dataset.planche}`);
      return li;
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

    // Les pastilles « Payé par », prises sur la vraie feuille d'un achat.
    const feuilleVraie = etat("rejet-feuille");
    const choisi = un(feuilleVraie, '[data-atlas="moyen-achat"] [data-moyen="carte"]').getAttribute("style");
    const libre = un(feuilleVraie, '[data-atlas="moyen-achat"] [data-moyen="cheque"]').getAttribute("style");
    const payePar = (dit, fond) => {
      const bloc = un(etat("paye-b-feuille"), '[data-atlas="moyen-achat"]').parentElement.cloneNode(true);
      bloc.style.backgroundColor = fond;
      bloc.style.padding = "4px 0 2px";
      bloc.querySelectorAll("[data-moyen]").forEach((b) => {
        b.dataset.planchePastille = dit;
        b.dataset.choisi = choisi;
        b.dataset.libre = libre;
        b.setAttribute("style", libre);
        b.setAttribute("aria-pressed", "false");
      });
      return bloc;
    };
    const pastilles = (racine) =>
      racine.querySelectorAll('[data-atlas="moyen-achat"] [data-moyen]').forEach((b) => {
        b.dataset.planchePastille = "";
        b.dataset.choisi = choisi;
        b.dataset.libre = libre;
      });

    // Une feuille se referme par son voile, sa poignée ou « Fermer » : vers l'état d'où elle s'ouvre.
    const refermer = (nom, retour) => {
      const voile = un(etat(nom), ".fixed.inset-0.z-40");
      if (retour) voile.dataset.plancheRetour = retour;
      voile.querySelectorAll("button").forEach((b) => {
        const mot = (b.getAttribute("aria-label") || b.textContent).trim();
        if (mot !== "Refermer" && mot !== "Fermer") return;
        if (retour) b.dataset.va = retour;
        else b.dataset.dit = "Dans l’appli : la fiche se referme.";
      });
    };

    // ─── 1. « Payé par » sur un ticket déjà saisi ───
    ligneAchat(etat("paye-a"), "Quincaillerie Moreau").append(payePar("Dans l’appli : noté, le dossier en cours écrit son paiement par {moyen}.", "transparent"));
    const ligneB = ligneAchat(etat("paye-b"), "Quincaillerie Moreau");
    ligneB.dataset.va = "paye-b-feuille";
    ligneB.style.cursor = "pointer";
    un(ligneB, "p:nth-of-type(2)").after(
      html(`<p class="mt-0.5 text-[14px] font-semibold" style="color: var(--atlas-carteAmbreTexte, #8a5a1c);">Paiement non dit</p>`)
    );
    const fB = etat("paye-b-feuille");
    texte(fB, "Écrire un achat", "Corriger un achat");
    texte(fB, "À la main", "9 décembre");
    pastilles(fB);
    const enregistrerB = un(fB, '[data-atlas="ajouter-aux-achats"]');
    enregistrerB.textContent = "Enregistrer";
    enregistrerB.dataset.va = "paye-b";
    enregistrerB.dataset.dit = "Dans l’appli : enregistré, le dossier en cours écrit son paiement.";
    enregistrerB.nextElementSibling.dataset.va = "paye-b";

    // ─── 2. Le ticket « Autre » s'ouvre sur les catégories ───
    const bricoman = (racine) => [...racine.querySelectorAll('[data-atlas="ligne-du-releve"]')].find((l) => l.textContent.includes("Ticket Bricoman"));
    const ouvrable = bricoman(etat("autre-propose"));
    ouvrable.dataset.va = "autre-categories";
    ouvrable.style.cursor = "pointer";
    // La feuille des catégories, prise sur une vraie ligne de banque, posée sur SON relevé.
    const cat = etat("autre-categories");
    const feuilleCat = un(cat, ".fixed.inset-0.z-40");
    cat.innerHTML = etat("autre-propose").innerHTML;
    cat.append(feuilleCat);
    texte(feuilleCat, "CB BRICOMAN", "Ticket Bricoman");
    texte(feuilleCat, "11 décembre", "15 décembre");
    feuilleCat.querySelectorAll('[data-atlas^="categorie-"]').forEach((b) => {
      const [nom, numero] = [...b.querySelectorAll(":scope > span")].map((s) => s.textContent.trim());
      b.dataset.va = "autre-choisi";
      b.dataset.plancheCategorie = `${nom}, ${numero}`;
      b.dataset.dit = "Dans l’appli : rangé, le dossier l’écrit à ce compte.";
    });
    texte(feuilleCat, "Fermer", "Fermer").dataset.va = "autre-propose";
    const choisie = bricoman(etat("autre-choisi"));
    choisie.dataset.va = "autre-categories";
    choisie.style.cursor = "pointer";
    un(choisie, '[data-atlas="categorie-de-la-ligne"]').dataset.plancheBricoman = "";
    texte(choisie, "À classer, 471", "Petit outillage, petites fournitures, 6063");

    // ─── 3. La facture d'un fournisseur ───
    const facture = (racine) => un(racine, '[data-atlas="facture-recue"]');
    facture(etat("fournisseur-a")).after(payePar("Dans l’appli : elle entre au dossier de décembre, payée par {moyen}.", "transparent"));
    // B : elle rejoint ses achats de Ma TVA, en tête (la plus récente), et sa TVA compte.
    const fb = etat("fournisseur-b");
    const modele = ligneAchat(fb, "Bricoman");
    const ligneFacture = modele.cloneNode(true);
    texte(ligneFacture, "Bricoman", "Pépinière des Coteaux");
    texte(ligneFacture, "15 décembre", "21 décembre");
    texte(ligneFacture, ". Autre.", ". Facture.");
    texte(ligneFacture, "38,90", "1\u00a0250,00");
    texte(ligneFacture, "6,48", "208,33");
    ligneFacture.style.borderTop = modele.style.borderTop;
    ligneFacture.append(payePar("Dans l’appli : elle entre au dossier de décembre, payée par {moyen}.", "transparent"));
    modele.before(ligneFacture);
    texte(fb, "3 achats", "4 achats");
    texte(un(fb, '[data-atlas="total-deductible"]'), "39,35", "247,68");
    texte(fb, "39,35", "247,68");
    texte(fb, "39,35", "247,68");
    // Au dossier : la facture entre à sa date, sa pièce en tête du relevé.
    const fd = etat("fournisseur-dossier");
    const premiere = un(fd, '[data-atlas="releve"] > li');
    const ligneDossier = premiere.cloneNode(true);
    texte(ligneDossier, "15 décembre", "21 décembre");
    texte(ligneDossier, "Ticket Bricoman", "Facture Pépinière des Coteaux");
    texte(ligneDossier, "À classer, 471", "Matériaux et plants, 601");
    texte(ligneDossier, "Payé par carte", "Payé par virement");
    texte(ligneDossier, "38,90", "1\u00a0250,00");
    un(ligneDossier, "span[style*='atlas-catAutre']").setAttribute("style", un(fd, "span[style*='atlas-catMateriel']").getAttribute("style"));
    // Sa pièce est une facture : l'icône de la facture, prise sur la fiche du fournisseur.
    un(ligneDossier, "[data-genre] svg").replaceWith(un(facture(etat("fournisseur-aujourdhui")), "svg").cloneNode(true));
    un(ligneDossier, "[data-genre] svg").setAttribute("width", "17");
    un(ligneDossier, "[data-genre] svg").setAttribute("height", "17");
    premiere.before(ligneDossier);
    texte(un(fd, '[data-atlas="totaux-du-releve"]'), "236,10", "1\u00a0486,10");

    // ─── 4. Le ticket rejeté dans Mes dossiers ───
    const carte = un(etat("rejet-propose"), '[data-atlas="ligne-a-regarder"]');
    const fiche = etat("fournisseur-aujourdhui");
    const photo = un(fiche, '[data-atlas="photo-facture"]').cloneNode(true);
    texte(photo, "Prendre une facture en photo", "Prendre le ticket en photo");
    photo.removeAttribute("data-atlas");
    photo.dataset.dit = "Dans l’appli : l’appareil s’ouvre, la photo rejoint le ticket, qui revient à votre comptable « corrigé ».";
    const corriger = un(fiche, '[data-atlas="fichier-facture"]').cloneNode(true);
    texte(corriger, "PDF, photo ou Excel", "Corriger le ticket");
    corriger.removeAttribute("data-atlas");
    corriger.dataset.va = "rejet-feuille";
    const gestes = html(`<div class="mt-3 flex flex-col gap-2.5"></div>`);
    gestes.append(photo, corriger);
    [...carte.children].filter((e) => e.matches("ul, button") || e.textContent.includes("Un ticket du même montant")).forEach((e) => e.remove());
    un(carte, '[data-atlas="raison-du-comptable"]').after(gestes);
    const fR = etat("rejet-feuille");
    texte(fR, "Écrire un achat", "Corriger un achat");
    const titreR = texte(fR, "À la main", "12 novembre");
    titreR.after(html(`<p class="mb-3.5 text-center text-[15px]" style="color: var(--atlas-carteRougeTexte, #9c3b2e);">« Il manque la photo du ticket »</p>`));
    titreR.classList.remove("mb-3.5");
    pastilles(fR);
    const enregistrerR = un(fR, '[data-atlas="ajouter-aux-achats"]');
    enregistrerR.textContent = "Enregistrer";
    enregistrerR.dataset.va = "rejet-propose";
    enregistrerR.dataset.dit = "Dans l’appli : le ticket revient à votre comptable « corrigé ».";
    enregistrerR.nextElementSibling.dataset.va = "rejet-propose";

    refermer("paye-b-feuille", "paye-b");
    refermer("autre-categories", "autre-propose");
    refermer("rejet-feuille", "rejet-propose");
    refermer("fournisseur-aujourdhui", null);
    refermer("fournisseur-a", null);
  },
});
console.log(`Composé : ${SORTIE}`);
