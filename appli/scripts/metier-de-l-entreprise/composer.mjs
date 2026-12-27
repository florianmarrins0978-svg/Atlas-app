// La planche « Le métier de votre entreprise », posée sur les vrais écrans figés
// par `figer.mjs`. Sa réponse du 27 décembre 2026, devant la ligne « Ajouter son
// hivernage » qui paraît sur la fiche de chaque client, chez tout artisan :
// « Faut la réserver au paysagiste et élagueur mais comment faire ? », puis,
// aux deux questions posées : « Oui pour le jardinier 2 oui ».
//
// CE QUI MANQUE, lu dans le code : aucune colonne ne dit le métier d'une
// entreprise (`git grep -n -i "metier" -- src/server/db/schema.ts` : seulement
// `termes_metier`, le vocabulaire partagé) ; `METIER_ATLAS` ne parle qu'aux IA ;
// le module des outils de paysage est un abonnement, vide pendant l'essai.
//
// Une seule proposition, à deux places qui existent déjà ; rien d'autre ne bouge :
//   • à la création du compte, une question après le nom de l'entreprise,
//     dans le même chapitre ; plusieurs réponses, parce qu'une entreprise fait
//     souvent le paysage ET l'élagage (la sienne la première) ; « Passer » ne
//     note rien ;
//   • dans Mon entreprise, « Qui vous êtes », sous le nom : les mêmes quatre
//     cases, rien de coché pour un compte d'aujourd'hui.
// Les cases sont la pastille ronde dorée que l'appli coche déjà
// (`CocheRonde`, la case « Arrosage automatique » de ses coordonnées), et la
// liste de la création du compte est celle qu'elle a déjà (`LigneDeChoix`).
// Sur ses fiches : la ligne pour un paysagiste, un élagueur ou un jardinier,
// même avec « Autre métier » coché ; rien pour « Autre métier » seul ; la
// ligne, comme aujourd'hui, tant que rien n'est coché (sa réponse « 2 oui »).
//
// Les compteurs de la création du compte prennent la question de plus : le nom
// de l'entreprise passe de « 5 sur 20 » à « 5 sur 21 », la forme juridique de
// « 6 sur 20 » à « 7 sur 21 ».
//
// Usage :
//   node appli/scripts/metier-de-l-entreprise/composer.mjs <dossier de figer.mjs> appli/soignee/metier-de-l-entreprise.html
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, sortie] = process.argv.slice(2);
if (!D || !sortie) throw new Error("Usage : node composer.mjs <dossier figé> <planche.html>");
const lire = (nom) => JSON.parse(readFileSync(`${D}/${nom}.json`, "utf8"));
const texte = (nom) => readFileSync(`${D}/${nom}.txt`, "utf8");
// Les écrans de la création du compte se retrouvent par leur question, pas par
// leur rang : une question de plus ou de moins ailleurs ne décale rien ici.
const parQuestion = (motif) => {
  for (let n = 0; n < 30; n++) {
    const nom = `creation-${String(n).padStart(2, "0")}`;
    try {
      if (motif.test(texte(nom))) return lire(nom);
    } catch {
      break;
    }
  }
  throw new Error(`Aucun écran figé ne pose ${motif}.`);
};
const nomEntreprise = parQuestion(/Le nom de votre entreprise\s\?/);
const forme = parQuestion(/Sa forme juridique\s\?/);
const avecPasser = parQuestion(/Votre SIRET\s\?/);

// Le bas d'un écran qui porte « Continuer » et « Passer », pris tel quel.
const basAvecPasser = (() => {
  const html = avecPasser.html;
  const debut = html.indexOf('<div class="flex-shrink-0 pb-1 pt-2"');
  if (debut < 0) throw new Error("Le bas de l'écran du SIRET n'est pas dans l'écran figé.");
  let profondeur = 0;
  for (let i = debut; i < html.length; i++) {
    if (html.startsWith("<div", i)) profondeur++;
    else if (html.startsWith("</div>", i) && --profondeur === 0) return html.slice(debut, i + 6);
  }
  throw new Error("Le bas de l'écran du SIRET ne se ferme pas.");
})();

const METIERS = ["Paysagiste", "Élagueur", "Jardinier", "Autre métier"];
const VERTS = "Paysagiste, élagueur ou jardinier";

// Le seul geste que l'outil commun ne sait pas faire : une case qui se coche et
// se décoche, et « Continuer » qui dit ce qui a été noté.
const PILOTE = `
(() => {
  const PRIS = "inset 0 0 0 7px var(--atlas-or, #B98B47)";
  const LIBRE = "inset 0 0 0 1.5px var(--atlas-chevron, rgba(28,28,26,0.28))";
  const guide = document.createElement("button");
  guide.type = "button";
  guide.hidden = true;
  document.body.appendChild(guide);
  const dire = (t) => { delete guide.dataset.va; guide.dataset.dit = t; guide.click(); };
  document.addEventListener("click", (ev) => {
    const c = ev.target.closest("[data-coche]");
    if (c) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const oui = c.getAttribute("aria-checked") !== "true";
      c.setAttribute("aria-checked", String(oui));
      c.querySelector("[data-rond]").style.boxShadow = oui ? PRIS : LIBRE;
      if (c.dataset.cocheDit) dire(c.dataset.cocheDit);
      return;
    }
    const suite = ev.target.closest("[data-suite-metier]");
    if (suite) {
      const pris = [...suite.closest("[data-planche]").querySelectorAll("[data-coche][aria-checked=true]")].map((b) => b.dataset.metier);
      const vert = pris.some((m) => m !== "Autre métier");
      suite.dataset.dit = pris.length === 0
        ? ${JSON.stringify("Rien n’est noté : la ligne de l’hivernage reste sur ses fiches, comme aujourd’hui.")}
        : "Noté : " + pris.join(", ") + (vert ? ". La ligne de l’hivernage est sur ses fiches." : ". Pas de ligne de l’hivernage sur ses fiches.");
    }
  }, true);
})();
`;

await composer({
  css: readFileSync(`${D}/css.txt`, "utf8"),
  titre: "Le métier de votre entreprise",
  surtitre: "Votre entreprise",
  donnees: { basAvecPasser, METIERS },
  etats: [
    { nom: "creation-metier", corps: forme },
    { nom: "creation-nom", etape: "creation-metier", corps: nomEntreprise },
    { nom: "creation-forme", etape: "creation-metier", corps: forme },
    { nom: "reglages", corps: lire("mon-entreprise") },
    { nom: "fiche-vert", corps: lire("fiche") },
    { nom: "fiche-autre", etape: "fiche-vert", corps: lire("fiche") },
    { nom: "fiche-sans-reponse", etape: "fiche-vert", corps: lire("fiche") },
  ],
  sujets: [
    {
      cle: "creation",
      mot: "À la création du compte",
      variantes: [
        {
          va: "creation-metier",
          mot: "Votre métier ?",
          sous: ["creation-nom", "creation-forme"],
          dit: "Juste après le nom de l’entreprise. Passer ne note rien.",
        },
      ],
    },
    {
      cle: "reglages",
      mot: "Dans Mon entreprise",
      variantes: [
        {
          va: "reglages",
          mot: "Qui vous êtes",
          dit: "Sous le nom de l’entreprise. Pour un compte d’aujourd’hui, le vôtre compris, rien n’est coché tant que vous n’avez pas répondu.",
        },
      ],
    },
    {
      cle: "fiches",
      mot: "Sur ses fiches",
      variantes: [
        {
          va: "fiche-vert",
          mot: VERTS,
          dit: "L’un des trois coché, même avec Autre métier : la ligne est sur la fiche de chaque client.",
        },
        {
          va: "fiche-autre",
          mot: "Autre métier seul",
          dit: "Pas de ligne. Un devis accepté qui dit « arrosage automatique » lui pose quand même la question.",
        },
        {
          va: "fiche-sans-reponse",
          mot: "Rien de coché",
          dit: "La ligne reste, comme aujourd’hui (votre réponse du 27 décembre).",
        },
      ],
    },
  ],
  retouches: (etat, { basAvecPasser, METIERS }) => {
    const LIBRE = "inset 0 0 0 1.5px var(--atlas-chevron, rgba(28,28,26,0.28))";
    const vers = (el, nom, dit) => {
      if (nom) el.dataset.va = nom;
      if (dit) el.dataset.dit = dit;
      el.removeAttribute("href");
    };
    const compteur = (b, texte) => {
      const s = [...b.querySelectorAll("span")].find((x) => /^\d+ sur \d+$/.test(x.textContent.replace(/\s+/g, " ").trim()));
      if (!s) throw new Error("Le compteur de la création du compte est introuvable.");
      s.textContent = texte;
    };
    const retour = (b) => b.querySelector('[aria-label="Revenir en arrière"]');
    const bouton = (b, mot) => [...b.querySelectorAll("button")].find((x) => x.textContent.trim() === mot);

    // LA QUESTION, posée sur l'écran de la forme juridique : même chapitre, même
    // jauge, même liste ; seuls la question, ses choix et le bas changent.
    {
      const b = etat("creation-metier");
      compteur(b, "6 sur 21");
      const titre = b.querySelector("h1");
      titre.textContent = "Votre métier ?";
      // L'aide, comme l'écran l'écrit (`question.aide`, `creer-un-compte/page.tsx`).
      const aide = document.createElement("p");
      aide.className = "-mt-2 mb-5 text-[15px] leading-[1.45]";
      aide.style.color = "var(--atlas-inkSoft, #4a4a44)";
      aide.textContent = "Plusieurs réponses possibles.";
      titre.after(aide);
      const liste = b.querySelector('[role="group"]');
      liste.setAttribute("aria-label", "Votre métier");
      const modele = liste.querySelector("button");
      liste.replaceChildren(
        ...METIERS.map((m, i) => {
          const l = modele.cloneNode(true);
          l.removeAttribute("aria-pressed");
          l.setAttribute("role", "checkbox");
          l.setAttribute("aria-checked", "false");
          l.dataset.coche = "";
          l.dataset.metier = m;
          // Le filet entre deux lignes, comme `LigneDeChoix` le pose.
          if (i === 0) l.style.boxShadow = "";
          else l.style.boxShadow = modele.nextElementSibling?.style.boxShadow || "inset 0 1px 0 var(--atlas-line, rgba(28,28,26,0.12))";
          const rond = l.querySelector("span[aria-hidden]");
          rond.dataset.rond = "";
          rond.style.boxShadow = LIBRE;
          const mots = l.querySelector(".min-w-0");
          mots.replaceChildren(mots.firstElementChild);
          mots.firstElementChild.textContent = m;
          return l;
        })
      );
      bouton(b, "Une autre forme")?.remove();
      const bas = b.querySelector(".flex-shrink-0.pb-1.pt-2");
      bas.outerHTML = basAvecPasser;
      const continuer = bouton(b, "Continuer");
      vers(continuer, "creation-forme");
      continuer.dataset.suiteMetier = "";
      vers(bouton(b, "Passer"), "creation-forme", "Rien n’est noté : la ligne de l’hivernage reste sur ses fiches, comme aujourd’hui. Vous répondrez dans Mon entreprise.");
      vers(retour(b), "creation-nom");
    }

    // Le nom de l'entreprise, la question d'avant.
    {
      const b = etat("creation-nom");
      compteur(b, "5 sur 21");
      vers(bouton(b, "Continuer"), "creation-metier");
      vers(retour(b), null, "Dans l’appli : la question d’avant, comme aujourd’hui.");
    }

    // La forme juridique, la question d'après.
    {
      const b = etat("creation-forme");
      compteur(b, "7 sur 21");
      vers(retour(b), "creation-metier");
      for (const l of b.querySelectorAll('[role="group"] button')) vers(l, null, "Dans l’appli : la question suivante, comme aujourd’hui.");
      vers(bouton(b, "Une autre forme"), null, "Dans l’appli : la liste des autres formes, comme aujourd’hui.");
    }

    // MON ENTREPRISE : les quatre cases sous le nom, dans « Qui vous êtes ».
    {
      const b = etat("reglages");
      const champForme = [...b.querySelectorAll(".relative.py-3\\.5")].find((d) => /^Forme juridique/.test(d.textContent.trim()));
      if (!champForme) throw new Error("Le champ de la forme juridique est introuvable dans Mon entreprise.");
      const champ = champForme.cloneNode(true);
      champ.querySelector("span.block").textContent = "Votre métier";
      const contenu = champ.querySelector(".mt-\\[3px\\]");
      const cases = document.createElement("div");
      cases.className = "mt-1 flex flex-col";
      cases.setAttribute("role", "group");
      cases.setAttribute("aria-label", "Votre métier");
      for (const m of METIERS) {
        // La case de ses coordonnées (`Coche`, `SesCoordonnees.tsx`) : la pastille
        // ronde dorée, le mot à côté.
        const c = document.createElement("button");
        c.type = "button";
        c.setAttribute("role", "checkbox");
        c.setAttribute("aria-checked", "false");
        c.className = "flex min-h-[48px] items-center gap-3 text-left text-[16px]";
        c.style.color = "var(--atlas-ink, #1c1c1a)";
        c.dataset.coche = "";
        c.dataset.metier = m;
        c.dataset.cocheDit = "Dans l’appli : « Enregistrer » paraît en bas, comme pour tout champ de cet écran.";
        const rond = document.createElement("span");
        rond.setAttribute("aria-hidden", "true");
        rond.className = "block h-[22px] w-[22px] flex-none rounded-full transition-shadow duration-200";
        rond.style.boxShadow = LIBRE;
        rond.dataset.rond = "";
        c.append(rond, m);
        cases.append(c);
      }
      contenu.replaceWith(cases);
      champForme.before(champ);
    }

    // SUR SES FICHES : la ligne, ou rien.
    for (const nom of ["fiche-vert", "fiche-sans-reponse"]) {
      vers(etat(nom).querySelector('[data-atlas="porte-hivernage"]'), null, "Dans l’appli : ouvre « Vous faites son hivernage ? », déjà codé.");
    }
    etat("fiche-autre").querySelector('[data-atlas="porte-hivernage"]').remove();
  },
  scriptEnPlus: PILOTE,
  sortie,
});
console.log(`Planche écrite : ${sortie}`);
