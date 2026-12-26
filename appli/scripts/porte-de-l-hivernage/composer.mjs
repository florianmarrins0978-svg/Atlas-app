// La planche « Une porte pour son hivernage », posée sur la vraie fiche figée
// par `figer.mjs`. Sa demande du 26 décembre 2026 : « Je trouve que la manière
// d'ajouter un hivernage à un client est un peu compliquée. Il faut savoir
// qu'il faut cliquer sur modifier les coordonnées pour ensuite ajouter le
// contrat d'hivernage. Est-ce qu'on peut pas faire une porte plus simple, plus
// visible ? »
//
// CE QUI REND LA PORTE INTROUVABLE, lu dans le code : sur la fiche,
// `ArrosageDuClient` ne paraît que si une pièce parle d'arrosage ou qu'il a un
// contrat d'entretien (`ceQueLaFicheDit`, `src/lib/hivernage.ts`) ; pour tout
// autre client, les deux cases vivent dans « Modifier ses coordonnées »
// (`SesCoordonnees.tsx`), la seconde n'apparaissant qu'une fois la première
// cochée. Quatre gestes, dont le premier ne dit pas qu'il mène là.
//
// Deux portes, chacune à une place qui existe déjà ; rien d'autre ne bouge :
//   • A : un quatrième geste à côté de « Contrat d'entretien »
//     (`RepartirDeCeClient.tsx`), la goutte au-dessus du mot ;
//   • B : une ligne de sa plage sous son téléphone, la goutte dorée comme le
//     lieu et le téléphone ; elle reste et dit ensuite « Vous faites son
//     hivernage », ce qui répond aussi hors saison, quand aucune carte ne paraît.
// Les deux ouvrent la MÊME carte, celle que la fiche pose déjà
// (`question-hivernage`, figée telle quelle), dont seule la ligne bleue change.
// **Son « Oui » y note les DEUX faits** : il a un arrosage automatique, vous
// faites son hivernage. Avec le seul second, ni goutte ni carte ne
// paraîtraient pour un client dont rien ne dit l'arrosage (`aHiverner` exige
// `sonArrosage === true`), et la porte promettrait ce qu'elle ne tient pas.
// Après « Oui », la carte de la saison est la vraie : le 26 décembre est en
// saison.
//
// Le nom : le jeu de démonstration écrit la civilité dans le nom (« M.
// Faucher ») et l'enregistrement des coordonnées la range à part, si bien que
// les écrans figés après « Enregistrer » titrent « Faucher ». C'est le même
// client ; la planche lui rend son titre pour qu'on ne cherche pas la
// différence là. Ce n'est pas le sujet, et c'est noté dans le document du lot.
//
// Usage :
//   node appli/scripts/porte-de-l-hivernage/composer.mjs <dossier de figer.mjs> appli/soignee/porte-de-l-hivernage.html
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, sortie] = process.argv.slice(2);
if (!D || !sortie) throw new Error("Usage : node composer.mjs <dossier figé> <planche.html>");
const lire = (nom) => JSON.parse(readFileSync(`${D}/${nom}.json`, "utf8"));
const fiche = lire("fiche");
const notee = lire("fiche-notee");
const question = lire("fiche-question");

// La carte réelle, prise sur la fiche qui la pose.
const carte = (() => {
  const html = question.html;
  const debut = html.lastIndexOf("<div", html.indexOf('data-atlas="question-hivernage"'));
  let profondeur = 0;
  for (let i = debut; i < html.length; i++) {
    if (html.startsWith("<div", i)) profondeur++;
    else if (html.startsWith("</div>", i) && --profondeur === 0) return html.slice(debut, i + 6);
  }
  throw new Error("La carte de la question n'est pas dans la fiche figée.");
})();

await composer({
  css: readFileSync(`${D}/css.txt`, "utf8"),
  titre: "Une porte pour son hivernage",
  surtitre: "Sa fiche",
  donnees: { carte },
  // Un seul sujet : chaque état porte son étape, la première variante.
  etats: [
    { nom: "aujourdhui", corps: fiche },
    { nom: "auj-coordonnees", etape: "aujourdhui", corps: lire("coordonnees") },
    { nom: "auj-arrosage", etape: "aujourdhui", corps: lire("coordonnees-arrosage") },
    { nom: "auj-les-deux", etape: "aujourdhui", corps: lire("coordonnees-les-deux") },
    { nom: "auj-notee", etape: "aujourdhui", corps: notee },
    { nom: "a", etape: "aujourdhui", corps: fiche },
    { nom: "a-question", etape: "aujourdhui", corps: fiche },
    { nom: "a-notee", etape: "aujourdhui", corps: notee },
    { nom: "b", etape: "aujourdhui", corps: fiche },
    { nom: "b-question", etape: "aujourdhui", corps: fiche },
    { nom: "b-notee", etape: "aujourdhui", corps: notee },
  ],
  sujets: [
    {
      cle: "porte",
      mot: "La porte",
      variantes: [
        {
          va: "aujourdhui",
          mot: "Aujourd’hui",
          sous: ["auj-coordonnees", "auj-arrosage", "auj-les-deux", "auj-notee"],
          dit: "Quatre gestes, et rien ne dit qu’ils sont là : Modifier ses coordonnées, Arrosage automatique, Vous faites son hivernage, Enregistrer.",
        },
        {
          va: "a",
          mot: "A",
          sous: ["a-question", "a-notee"],
          dit: "Un quatrième geste à côté de Contrat d’entretien. Deux touches : Hivernage, puis Oui. Ensuite il dit « Hivernage noté », en toute saison.",
        },
        {
          va: "b",
          mot: "B",
          sous: ["b-question", "b-notee"],
          dit: "Une ligne sous son téléphone, avec la goutte. Deux touches : la ligne, puis Oui. Ensuite elle dit « Vous faites son hivernage », en toute saison.",
        },
      ],
    },
  ],
  retouches: (etat, { carte }) => {
    const GOUTTE = "M12 3.5s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z";
    const svg = (taille, trait, couleur) =>
      `<svg class="flex-none" width="${taille}" height="${taille}" viewBox="0 0 24 24" fill="none" stroke="${couleur}" stroke-width="${trait}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${GOUTTE}"></path></svg>`;
    const vers = (el, nom, dit) => {
      el.dataset.va = nom;
      if (dit) el.dataset.dit = dit;
      el.removeAttribute("href");
    };
    const plage = (b) => b.querySelector('[data-atlas="modifier-le-client"]').closest(".rounded-\\[6px\\]");

    for (const nom of ["aujourdhui", "auj-coordonnees", "auj-arrosage", "auj-les-deux", "auj-notee", "a", "a-question", "a-notee", "b", "b-question", "b-notee"]) {
      const b = etat(nom);
      const titre = b.querySelector("h1");
      if (titre) titre.textContent = "M. Faucher";
    }

    // Aujourd'hui : le chemin, joué case après case.
    vers(etat("aujourdhui").querySelector('[data-atlas="modifier-le-client"]'), "auj-coordonnees");
    for (const [nom, arrosage, hivernage] of [
      ["auj-coordonnees", "auj-arrosage", null],
      ["auj-arrosage", "auj-coordonnees", "auj-les-deux"],
      ["auj-les-deux", "auj-coordonnees", "auj-arrosage"],
    ]) {
      const b = etat(nom);
      vers(b.querySelector('[data-atlas="case-arrosage"]'), arrosage);
      if (hivernage) vers(b.querySelector('[data-atlas="case-hivernage"]'), hivernage);
      vers(b.querySelector('[aria-label="Retour"]'), "aujourdhui");
      const enregistrer = b.querySelector('[data-atlas="enregistrer-coordonnees"]');
      if (nom === "auj-les-deux") vers(enregistrer, "auj-notee", "Enregistré. Il fallait savoir que c’était là.");
      else vers(enregistrer, "aujourdhui", "Enregistré, sans son hivernage.");
    }

    // A : le quatrième geste.
    const geste = (b, mot, va, dit) => {
      const contrat = b.querySelector('[data-atlas="geste-contrat"]');
      // La classe de l'écran se change, elle ne s'écrase pas : quatre colonnes
      // égales, comme `grid-cols-3` en fait trois.
      contrat.parentElement.classList.remove("grid-cols-3");
      contrat.parentElement.style.gridTemplateColumns = "repeat(4, minmax(0, 1fr))";
      const g = contrat.cloneNode(true);
      g.removeAttribute("data-atlas");
      g.innerHTML = svg(26, 1.6, "currentColor") + mot;
      vers(g, va, dit);
      contrat.after(g);
      return g;
    };
    // B : la ligne de sa plage.
    const ligne = (b, mot, va, dit) => {
      const tel = b.querySelector('[data-atlas="appeler-le-client"]');
      const l = tel.cloneNode(false);
      l.removeAttribute("data-atlas");
      l.innerHTML = svg(22, 1.75, "var(--atlas-or, #B98B47)") + `<span>${mot}</span>`;
      vers(l, va, dit);
      tel.after(l);
      return l;
    };
    // La carte, sous la plage, là où la fiche la pose déjà.
    const poserLaCarte = (b, oui, non) => {
      const p = plage(b);
      p.insertAdjacentHTML("afterend", carte);
      const c = p.nextElementSibling;
      c.querySelector("strong").textContent = "Arrosage automatique";
      vers(c.querySelector('[data-atlas="repondre-oui"]'), oui, "Noté : son arrosage automatique et son hivernage. De novembre à février, sa fiche et Vos clients vous le proposent.");
      vers(c.querySelector('[data-atlas="repondre-non"]'), non, "Rien n’est noté.");
    };

    geste(etat("a"), "Hivernage", "a-question");
    geste(etat("a-question"), "Hivernage", "a");
    poserLaCarte(etat("a-question"), "a-notee", "a");
    geste(etat("a-notee"), "Hivernage noté", "a-notee", "Dans l’appli : la même carte, où « Non » le retire.");

    ligne(etat("b"), "Ajouter son hivernage", "b-question");
    ligne(etat("b-question"), "Ajouter son hivernage", "b");
    poserLaCarte(etat("b-question"), "b-notee", "b");
    ligne(etat("b-notee"), "Vous faites son hivernage", "b-notee", "Dans l’appli : la même carte, où « Non » le retire.");
  },
  sortie,
});
console.log(`Planche écrite : ${sortie}`);
