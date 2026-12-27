// Compose la planche « La facture d'acompte, pour tous vos clients »
// (`appli/soignee/facture-d-acompte-pour-tous.html`) sur les VRAIS écrans et
// papiers figés par `figer.mts`.
//
// Sa demande du 27 décembre 2026, devant sa facture en brouillon : *« quand
// j'arrive sur cette page-là, je puisse cliquer sur faire une facture
// d'acompte »*. Son idée de retirer les lignes pas encore faites n'est pas
// dessinée : un chantier n'a qu'une facture, figée une fois partie
// (`docs/lot-planche-facture-d-acompte-pour-tous.md`) ; la facture d'acompte
// couvre l'argent reçu sans toucher aux lignes. Seul s'ajoute le changement
// (`CLAUDE.md` §3 bis) :
//   1. sur sa facture : A, « Facture d'acompte » sous « Règlements reçus » ;
//      B, la feuille de « Règlement reçu » qui demande le montant et la fait ;
//      puis la vraie page de la facture d'acompte faite, où elle s'envoie ;
//   2. le papier, pour une facture faite sans devis, puis avec un devis ;
//   3. la facture des travaux, à la fin : l'acompte déduit.
// Usage :
//   node appli/scripts/facture-d-acompte-pour-tous/composer.mjs <figé (figer.mts)> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (nom) => JSON.parse(readFileSync(`${S}/${nom}.json`, "utf8"));
const facture = lire("facture");
const remplir = lire("remplir");
const feuille = lire("feuille");
const remplirNote = lire("remplir-note");
const factureFaite = lire("facture-faite");
const remplirFaite = lire("remplir-faite");
const pageAcompte = lire("acompte");
const donnees = lire("donnees");
const image = (f) => `data:image/png;base64,${readFileSync(`${S}/${f}.png`).toString("base64")}`;
const euros = (n) => Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\u202f/g, "\u00a0") + "\u00a0€";
const tva = donnees.parts.reduce((s, p) => s + Number(p.tva), 0);

// Un papier A4 à la largeur où il se lit sur un téléphone : il se fait glisser.
const papier = (f, legende) => ({
  html: `<main class="px-4 pb-24 pt-4"><div style="overflow-x:auto;padding:2px 2px 6px"><img src="${image(f)}" alt="${legende}" style="width:700px;max-width:none;display:block;border-radius:6px;box-shadow:0 1px 3px rgba(28,28,26,0.18)"></div><p class="mt-2 text-center text-[13px]" style="color:var(--atlas-inkSoft, #4a4a44)">${legende}. Faites glisser.</p></main>`,
  classeBody: facture.classeBody,
  styleHtml: facture.styleHtml,
});

const SUJETS = [
  {
    cle: "facture",
    mot: "Sur sa facture",
    variantes: [
      {
        va: "auj",
        mot: "Aujourd’hui",
        dit: "Mme Durand est une particulière, et sa facture est née sans devis : aucune facture d’acompte possible. Suivez un acompte par « Remplir la facture ».",
        sous: ["auj-remplir", "auj-feuille", "auj-note"],
      },
      {
        va: "a",
        mot: "A",
        dit: "A, votre bouton : « Facture d’acompte » sur la facture, le montant, le moyen. Les lignes restent toutes : une facture partie ne se change plus, la facture d’acompte couvre l’argent reçu.",
        sous: ["a-feuille", "a-faite", "a-page", "a-papier"],
      },
      {
        va: "b",
        mot: "B",
        dit: "B : rien de neuf sur la facture. Dans « Remplir la facture », « Règlement reçu » demande le montant et fait la facture d’acompte.",
        sous: ["b-remplir", "b-feuille", "b-faite", "b-page", "b-papier"],
      },
    ],
  },
  {
    cle: "papier",
    mot: "Le papier",
    variantes: [
      {
        va: "papier-sans",
        mot: "Sans devis",
        dit: `Sans devis, la ligne nomme le chantier ; la TVA se tire des lignes de la facture : ${euros(tva)} sur ${euros(donnees.montant)}.`,
      },
      { va: "papier-avec", mot: "Avec un devis", dit: "Avec un devis parti, la ligne nomme le devis, comme aujourd’hui pour un client professionnel." },
    ],
  },
  {
    cle: "fin",
    mot: "À la fin",
    variantes: [
      {
        va: "fin",
        mot: "La facture des travaux",
        dit: `Toutes ses lignes restent. Les ${euros(donnees.montant)} se déduisent, nommés par leur facture d’acompte : ${euros(Number(donnees.totalTtc) - Number(donnees.montant))} à payer.`,
      },
    ],
  },
];

const legendeAcompte = `La facture d’acompte ${donnees.numeroAcompte}`;
const etats = [
  { nom: "auj", etape: "auj", corps: facture },
  { nom: "auj-remplir", etape: "auj", corps: remplir },
  { nom: "auj-feuille", etape: "auj", corps: feuille },
  { nom: "auj-note", etape: "auj", corps: remplirNote },
  { nom: "a", etape: "auj", corps: facture },
  { nom: "a-feuille", etape: "auj", corps: facture },
  { nom: "a-faite", etape: "auj", corps: factureFaite },
  { nom: "a-page", etape: "auj", corps: pageAcompte },
  { nom: "a-papier", etape: "auj", corps: papier("papier-sans-devis", legendeAcompte) },
  { nom: "b", etape: "auj", corps: facture },
  { nom: "b-remplir", etape: "auj", corps: remplir },
  { nom: "b-feuille", etape: "auj", corps: feuille },
  { nom: "b-faite", etape: "auj", corps: remplirFaite },
  { nom: "b-page", etape: "auj", corps: pageAcompte },
  { nom: "b-papier", etape: "auj", corps: papier("papier-sans-devis", legendeAcompte) },
  { nom: "papier-sans", etape: "papier-sans", corps: papier("papier-sans-devis", legendeAcompte) },
  { nom: "papier-avec", etape: "papier-sans", corps: papier("papier-avec-devis", legendeAcompte) },
  { nom: "fin", etape: "fin", corps: papier("papier-travaux", `La facture des travaux ${donnees.numeroFacture}`) },
];

// Le script commun remonte en haut à chaque état ; celui-ci descend ensuite
// jusqu'à ce que l'état montre de neuf (`data-defiler`).
const DEFILER = `
(() => {
  new MutationObserver(() => {
    const vu = document.querySelector("[data-planche]:not([hidden])");
    const cible = vu && vu.querySelector("[data-defiler]");
    if (cible) setTimeout(() => cible.scrollIntoView({ block: "center" }), 60);
  }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ["hidden"] });
})();
`;

await composer({
  sortie: SORTIE,
  scriptEnPlus: DEFILER,
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "La facture d’acompte, pour tous vos clients",
  surtitre: "Sur la facture",
  sujets: SUJETS,
  etats,
  donnees: {
    numero: donnees.numeroAcompte,
    montant: euros(donnees.montant),
    total: euros(donnees.totalTtc),
    sansDevis: donnees.sansDevis,
    chantier: donnees.chantier,
  },
  retouches: (etat, d) => {
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    const un = (racine, sel) => {
      const e = racine.querySelector(sel);
      if (!e) throw new Error(`${sel} absent de ${racine.dataset.planche}`);
      return e;
    };
    const va = (el, cible, phrase) => {
      el.dataset.va = cible;
      if (phrase) el.dataset.dit = phrase;
      else delete el.dataset.dit;
    };
    const dit = (el, phrase) => {
      delete el.dataset.va;
      el.dataset.dit = phrase;
    };

    // ── Les retours : la flèche de l'écran ramène d'où l'on vient. ─────────
    const retour = (nom, cible) => va(un(etat(nom), 'a[aria-label="Retour"]'), cible);
    for (const [nom, cible] of [
      ["auj-remplir", "auj"],
      ["auj-note", "auj"],
      ["a-faite", "a"],
      ["b-remplir", "b"],
      ["b-faite", "b"],
    ])
      retour(nom, cible);
    for (const nom of ["auj", "a", "b"]) dit(un(etat(nom), 'a[aria-label="Retour"]'), "Dans l’appli : revient à l’écran d’avant.");
    for (const [nom, cible] of [["auj-remplir", "auj"], ["auj-note", "auj"], ["b-remplir", "b"], ["b-faite", "b"]])
      va(un(etat(nom), '[data-atlas="revenir-a-la-facture"]'), cible);

    // ── « Remplir la facture » mène à la page où « Règlement reçu » vit. ───
    va(un(etat("auj"), '[data-atlas="ajouter-travaux-supplementaires"]'), "auj-remplir");
    va(un(etat("b"), '[data-atlas="ajouter-travaux-supplementaires"]'), "b-remplir");
    dit(un(etat("a"), '[data-atlas="ajouter-travaux-supplementaires"]'), "Dans l’appli : la page où vous remplissez la facture, comme aujourd’hui.");
    va(un(etat("auj-remplir"), '[data-atlas="poser-reglement"]'), "auj-feuille");
    va(un(etat("b-remplir"), '[data-atlas="poser-reglement"]'), "b-feuille");

    // ── La feuille du moyen : ses tuiles, « Annuler », son voile. ──────────
    const feuilleDe = (racine) => un(racine, ".fixed.inset-0.z-40");
    const tuiles = (racine, cible, phrase) => racine.querySelectorAll('[data-atlas="tuile-moyen"]').forEach((t) => va(t, cible, phrase));
    const fermer = (racine, cible) => {
      feuilleDe(racine).dataset.plancheRetour = cible;
      const annuler = [...racine.querySelectorAll('[data-atlas="feuille-du-moyen"] button')].find((b) => b.textContent.trim() === "Annuler");
      va(annuler, cible);
      va(un(racine, 'button[aria-label="Refermer"]'), cible);
    };
    // Aujourd'hui : la feuille pose tout le reste dû, 3 000 €.
    va(un(etat("auj-note"), '[data-atlas="poser-reglement"]'), "auj-feuille");
    tuiles(etat("auj-feuille"), "auj-note", `La feuille pose ${d.total} : vous corrigez à ${d.montant} sur la ligne. Pour Mme Durand, rien de plus : pas de facture d’acompte.`);
    fermer(etat("auj-feuille"), "auj-remplir");

    // Le montant se tape dans la feuille, sur ce qui reste dû.
    // Styles en ligne : la feuille de style figée ne porte que les classes que
    // l'appli emploie déjà, une classe neuve n'y serait pas.
    const champDuMontant = () =>
      html(`<label style="display:flex;align-items:center;gap:10px;margin:8px 0 20px;font-size:14.5px;color:var(--atlas-inkSoft, #4a4a44)">
        <input inputmode="decimal" value="${d.montant.replace(/\u00a0€$/, "")}" aria-label="Montant reçu" style="width:132px;flex:none;border:0;border-radius:12px;padding:10px 14px;text-align:right;font-size:22px;font-variant-numeric:tabular-nums;outline:none;font-family:var(--font-display);color:var(--atlas-ink, #1c1c1a);background-color:var(--atlas-card, #faf9f5);box-shadow:inset 0 0 0 1.5px var(--atlas-line, rgba(28,28,26,0.12))">
        <span style="line-height:1.3">€ reçus aujourd’hui<small style="display:block;font-size:12.5px;color:var(--atlas-muted, #8a8578)">sur ${d.total}</small></span></label>`);
    const sousLeTitre = (racine) => un(racine, '[data-atlas="feuille-du-moyen"] p.tabular-nums');

    // ── A : « Facture d'acompte » sous les règlements, sur la facture. ─────
    const pastilleSource = un(etat("auj-remplir"), '[data-atlas="poser-reglement"]');
    const pastille = (cible) => {
      const p = pastilleSource.cloneNode(true);
      p.dataset.atlas = "faire-une-facture-d-acompte";
      p.lastChild.textContent = "Facture d’acompte";
      va(p, cible);
      const enveloppe = html(`<div class="mt-3"></div>`);
      enveloppe.append(p);
      return enveloppe;
    };
    const avantLeNet = (racine) => un(racine, '[data-atlas="net-a-payer"]').parentElement;
    for (const [nom, cible] of [["a", "a-feuille"], ["a-feuille", "a-feuille"], ["a-faite", "a-feuille"]]) {
      const p = pastille(cible);
      if (nom === "a-faite") dit(p.firstElementChild, "Dans l’appli : un deuxième acompte, sa feuille, sa facture d’acompte.");
      avantLeNet(etat(nom)).before(p);
    }
    // Sa feuille : celle de « Règlement reçu », titrée, le montant à taper.
    const feuilleA = feuilleDe(etat("auj-feuille")).cloneNode(true);
    etat("a-feuille").append(feuilleA);
    un(feuilleA, '[data-atlas="feuille-du-moyen"] p').textContent = "Facture d’acompte";
    sousLeTitre(etat("a-feuille")).replaceWith(champDuMontant());
    tuiles(etat("a-feuille"), "a-faite", `L’acompte est noté, et sa facture d’acompte ${d.numero} faite, à la suite de vos factures.`);
    fermer(etat("a-feuille"), "a");

    // ── B : la feuille de « Règlement reçu » demande le montant, et la fait. ─
    sousLeTitre(etat("b-feuille")).replaceWith(champDuMontant());
    const interrupteur = html(`<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;padding:12px 14px;border-radius:14px;font-size:15px;box-shadow:0 0 0 1.5px var(--atlas-line, rgba(28,28,26,0.12));color:var(--atlas-ink, #1c1c1a)">
      <span>Faire sa facture d’acompte</span>
      <button type="button" role="switch" aria-checked="true" aria-label="Faire sa facture d’acompte" style="position:relative;flex:none;width:46px;height:28px;border:0;border-radius:999px;background-color:var(--atlas-or, #B98B47)"><span style="position:absolute;top:3px;left:21px;width:22px;height:22px;border-radius:999px;background-color:var(--atlas-card, #faf9f5)"></span></button></div>`);
    dit(interrupteur.querySelector("button"), "Allumé tant que le chantier n’est pas fini. Éteint, le règlement se note sans facture d’acompte.");
    un(etat("b-feuille"), '[data-atlas="feuille-du-moyen"] .grid').before(interrupteur);
    tuiles(etat("b-feuille"), "b-faite", `Le règlement est noté, et sa facture d’acompte ${d.numero} faite, à la suite de vos factures.`);
    fermer(etat("b-feuille"), "b-remplir");
    va(un(etat("b-faite"), '[data-atlas="poser-reglement"]'), "b-feuille");

    // ── Faite : « facture F… » sous l'acompte, tel que l'écran l'écrit, mène
    //    à la vraie page de la facture d'acompte. ───────────────────────────
    for (const [faite, page, papier] of [
      ["a-faite", "a-page", "a-papier"],
      ["b-faite", "b-page", "b-papier"],
    ]) {
      va(un(etat(faite), '[data-atlas="facture-d-acompte-du-reglement"]'), page);
      va(un(etat(page), 'a[aria-label="Retour"]'), faite);
      va(un(etat(page), '[data-atlas="facture-d-acompte-voir-pdf"]'), papier);
      // Sans devis, la page nomme les travaux là où elle nomme le devis.
      const marque = [...etat(page).querySelectorAll("span")].find((e) => e.textContent === d.sansDevis);
      if (!marque) throw new Error(`${d.sansDevis} absent de ${page}`);
      const avant = marque.previousSibling;
      if (!avant || !avant.textContent.endsWith(", devis ")) throw new Error(`« devis » introuvable devant ${d.sansDevis} dans ${page}`);
      avant.textContent = avant.textContent.replace(/, devis $/, ", ");
      marque.textContent = d.chantier;
    }

    // ── Chaque état s'ouvre sur ce qui change, pas en haut de l'écran. ─────
    for (const [nom, sel] of [
      ["auj-remplir", '[data-atlas="poser-reglement"]'],
      ["auj-note", '[data-atlas="reglement-recu"]'],
      ["a", '[data-atlas="faire-une-facture-d-acompte"]'],
      ["a-faite", '[data-atlas="reglement-recu"]'],
      ["b-remplir", '[data-atlas="poser-reglement"]'],
      ["b-faite", '[data-atlas="reglement-recu"]'],
    ])
      un(etat(nom), sel).dataset.defiler = "";

    // ── Le papier : le retour vers la page qui l'a ouvert, d'où il s'envoie. ──
    for (const [nom, cible] of [["a-papier", "a-page"], ["b-papier", "b-page"]]) {
      const r = html(`<button type="button" data-retour-papier style="margin-bottom:12px;border:0;background:none;padding:0;font-size:15px;text-decoration:underline;text-underline-offset:2px;color:var(--atlas-ink, #1c1c1a)">Revenir à la facture d’acompte</button>`);
      va(r, cible);
      un(etat(nom), "main").prepend(r);
    }

    // Aucune marque du figeage ne reste dans ce qu'il lit.
    if (document.body.innerHTML.includes(d.sansDevis)) throw new Error(`${d.sansDevis} reste dans la planche.`);
  },
});
console.log(`Composé : ${SORTIE}`);
