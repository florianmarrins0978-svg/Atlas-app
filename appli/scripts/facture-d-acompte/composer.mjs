// Compose la planche « La facture d'acompte » (`appli/soignee/facture-d-acompte.html`)
// sur les VRAIS écran et papiers figés par `figer.mts`. Sa réponse du
// 20 décembre 2026 (« 4. Oui ») : à un client professionnel, chaque acompte
// reçu veut sa facture (CGI art. 289, I-1-c). Seul s'ajoute le changement
// (`CLAUDE.md` §3 bis) :
//   1. où elle se fait, dans « Les acomptes » du chantier : A, toute seule
//      quand l'acompte se note ; B, à la demande, ligne par ligne ;
//   2. le papier, tiré du vrai moteur de la facture, son titre changé ;
//   3. la facture des travaux : chaque acompte déduit nomme sa facture
//      d'acompte.
// Usage :
//   node appli/scripts/facture-d-acompte/composer.mjs <figé (figer.mts)> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const planning = JSON.parse(readFileSync(`${S}/planning.json`, "utf8"));
const image = (f) => `data:image/png;base64,${readFileSync(`${S}/${f}.png`).toString("base64")}`;

// Un papier A4 à la largeur où il se lit sur un téléphone : il se fait glisser.
const papier = (f, legende) => ({
  html: `<main class="px-4 pb-24 pt-4"><div style="overflow-x:auto;padding:2px 2px 6px"><img src="${image(f)}" alt="${legende}" style="width:700px;max-width:none;display:block;border-radius:6px;box-shadow:0 1px 3px rgba(28,28,26,0.18)"></div><p class="mt-2 text-center text-[13px]" style="color:var(--atlas-inkSoft, #4a4a44)">${legende}. Faites glisser.</p></main>`,
  classeBody: planning.classeBody,
  styleHtml: planning.styleHtml,
});

const SUJETS = [
  {
    cle: "ou",
    mot: "Où elle se fait",
    variantes: [
      { va: "ou-aujourdhui", mot: "Aujourd’hui", dit: "SARL Bâtir Ouest, un client professionnel : ses deux acomptes notés n’ont aucune facture." },
      { va: "ou-a", mot: "A", dit: "A : noter l’acompte fait sa facture d’acompte, numérotée à la suite de vos factures. Touchez-en une.", sous: ["papier-depuis-a"] },
      { va: "ou-b", mot: "B", dit: "B : chaque acompte a son bouton ; la facture se fait quand vous le touchez.", sous: ["ou-b-faite", "papier-depuis-b"] },
    ],
  },
  {
    cle: "papier",
    mot: "Le papier",
    variantes: [{ va: "papier-propose", mot: "Proposé", dit: "Le papier de votre facture, titré « Facture d’acompte » : le devis, la TVA de l’acompte, acquittée le jour reçu." }],
  },
  {
    cle: "finale",
    mot: "La facture des travaux",
    variantes: [
      { va: "finale-aujourdhui", mot: "Aujourd’hui", dit: "Sous le total, chaque acompte dit « Acompte »." },
      { va: "finale-propose", mot: "Proposé", dit: "Chaque acompte nomme sa facture d’acompte : votre comptable relie les deux." },
    ],
  },
];

const etats = [
  { nom: "ou-aujourdhui", etape: "ou-aujourdhui", corps: planning },
  { nom: "ou-a", etape: "ou-aujourdhui", corps: planning },
  { nom: "papier-depuis-a", etape: "ou-aujourdhui", corps: papier("papier-acompte", "La facture d’acompte F-2026-031") },
  { nom: "ou-b", etape: "ou-aujourdhui", corps: planning },
  { nom: "ou-b-faite", etape: "ou-aujourdhui", corps: planning },
  { nom: "papier-depuis-b", etape: "ou-aujourdhui", corps: papier("papier-acompte", "La facture d’acompte F-2026-031") },
  { nom: "papier-propose", etape: "papier-propose", corps: papier("papier-acompte", "La facture d’acompte F-2026-031") },
  { nom: "finale-aujourdhui", etape: "finale-aujourdhui", corps: papier("papier-finale", "La facture des travaux F-2026-044") },
  { nom: "finale-propose", etape: "finale-aujourdhui", corps: papier("papier-finale-proposee", "La facture des travaux F-2026-044") },
];

await composer({
  sortie: SORTIE,
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "La facture d’acompte",
  surtitre: "Pour un client professionnel",
  sujets: SUJETS,
  etats,
  retouches: (etat) => {
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    const lignes = (racine) => {
      const l = [...racine.querySelectorAll('[data-atlas="acompte-note"]')];
      if (l.length !== 2) throw new Error(`${l.length} acomptes notés dans ${racine.dataset.planche}, deux attendus`);
      return l;
    };
    // Sous la ligne d'un acompte, en petit et en gris, comme l'état d'une porte.
    const sousLaLigne = (ligne, contenu) => {
      const d = html(`<div class="-mt-1.5 flex items-center justify-between gap-3 px-1 pb-3 text-[13px]" style="color:var(--atlas-muted, #8a877e)"></div>`);
      d.append(...contenu);
      ligne.after(d);
      return d;
    };
    const numero = (n, va) => {
      const b = html(`<button type="button" class="underline underline-offset-2" style="color:var(--atlas-ink, #1c1c1a)">Facture d’acompte ${n}</button>`);
      b.dataset.va = va;
      return b;
    };
    const NUMEROS = ["F-2026-031", "F-2026-039"];
    // L'appli ouvre la feuille d'un acompte quand on touche sa ligne.
    for (const nom of ["ou-aujourdhui", "ou-a", "ou-b", "ou-b-faite"]) {
      for (const l of lignes(etat(nom))) l.dataset.dit = "Dans l’appli : la feuille de l’acompte s’ouvre, pour le corriger.";
      const noter = etat(nom).querySelector('[data-atlas="noter-un-acompte"]');
      noter.dataset.dit =
        nom === "ou-a" ? "Dans l’appli : l’acompte se note, et sa facture d’acompte se fait avec lui." : "Dans l’appli : la feuille du moyen s’ouvre.";
    }
    // La planche n'a figé que le papier de la première ; la seconde le dit.
    const sansPapier = (b, n) => {
      delete b.dataset.va;
      b.dataset.dit = `Dans l’appli : la facture d’acompte ${n} s’ouvre, comme la première.`;
      return b;
    };
    // A : toute seule.
    const [a1, a2] = lignes(etat("ou-a"));
    sousLaLigne(a1, [numero(NUMEROS[0], "papier-depuis-a")]);
    sousLaLigne(a2, [sansPapier(numero(NUMEROS[1], "papier-depuis-a"), NUMEROS[1])]);
    // B : à la demande ; la première faite, la seconde encore à faire.
    const bouton = (mot, va) => {
      const b = html(`<button type="button" class="min-h-[34px] rounded-full px-3.5 text-[13.5px] font-medium" style="color:var(--atlas-ink, #1c1c1a);box-shadow:inset 0 0 0 1.5px var(--atlas-ink, #1c1c1a)">${mot}</button>`);
      b.dataset.va = va;
      return b;
    };
    lignes(etat("ou-b")).forEach((l) => sousLaLigne(l, [html("<span>Pas de facture d’acompte</span>"), bouton("La faire", "ou-b-faite")]));
    const [premiere, seconde] = lignes(etat("ou-b-faite"));
    sousLaLigne(premiere, [numero(NUMEROS[0], "papier-depuis-b")]);
    const faire = bouton("La faire", "ou-b-faite");
    delete faire.dataset.va;
    faire.dataset.dit = `Dans l’appli : sa facture d’acompte se fait, ${NUMEROS[1]}, à la suite de vos factures.`;
    sousLaLigne(seconde, [html("<span>Pas de facture d’acompte</span>"), faire]);
    // Le papier : un retour vers ce qui l'a ouvert.
    for (const [nom, va] of [["papier-depuis-a", "ou-a"], ["papier-depuis-b", "ou-b-faite"]]) {
      const r = html(`<button type="button" class="mb-3 text-[15px] underline underline-offset-2" style="color:var(--atlas-ink, #1c1c1a)">Revenir au chantier</button>`);
      r.dataset.va = va;
      etat(nom).querySelector("main").prepend(r);
    }
  },
});
console.log(`Composé : ${SORTIE}`);
