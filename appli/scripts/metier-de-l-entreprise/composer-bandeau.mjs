// La planche « Votre métier, en bandeau déroulant », posée sur les vrais écrans
// figés par `figer.mjs`. Sa réponse du 27 décembre 2026, devant la première
// planche (`composer.mjs`, les quatre cases, qui reste : elle raconte le
// chemin) : « Mets-le à la création du compte et mets un bandeau déroulant avec
// paysagiste, élagueur, jardinier et tu mets tous les autres métiers artisans.
// Tu les nommes tous. »
//
// LE BANDEAU est celui que l'appli a déjà, celui de la forme juridique dans Mon
// entreprise (sa demande du 14 août 2026, `ChampFormeJuridique.tsx`) : figé
// ouvert par `figer.mjs`, il est recopié tel quel, et seules ses lignes
// changent. Un seul choix : un bandeau n'en prend qu'un, et pour la ligne de
// l'hivernage il suffit de savoir si le métier principal est l'un des trois.
//
// LES MÉTIERS : ceux de l'appli (`src/lib/metiers.ts`, la seule liste depuis
// qu'il a fait coder cette planche), tirés de la nomenclature officielle des
// activités de l'artisanat (NAFA). En tête, sans titre : paysagiste, élagueur,
// jardinier ; puis les quatre familles des chambres de métiers ; « Autre
// métier » en dernier.
//
// DEUX PLACES, rien d'autre ne bouge :
//   • à la création du compte, juste après le nom de l'entreprise ;
//   • dans Mon entreprise, sous le nom : sans elle, un compte d'aujourd'hui (le
//     sien compris) ne pourrait jamais répondre, ni corriger un mauvais choix
//     (sa règle du 24 décembre 2026 : « Il faut pouvoir faire marche arrière à
//     chaque fois »).
//
// Usage :
//   node appli/scripts/metier-de-l-entreprise/composer-bandeau.mjs <dossier de figer.mjs> appli/soignee/metier-en-bandeau.html
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { FAMILLES, METIERS_DU_JARDIN, AUTRE_METIER } from "../../../src/lib/metiers.ts";

const [D, sortie] = process.argv.slice(2);
if (!D || !sortie) throw new Error("Usage : node composer-bandeau.mjs <dossier figé> <planche.html>");
const lire = (nom) => JSON.parse(readFileSync(`${D}/${nom}.json`, "utf8"));
const texte = (nom) => readFileSync(`${D}/${nom}.txt`, "utf8");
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

// Un bloc HTML pris tel quel dans un écran figé, de sa balise ouvrante à la
// fermante qui lui répond.
const bloc = (html, debut, balise = "div") => {
  if (debut < 0) throw new Error(`Bloc <${balise}> introuvable dans l'écran figé.`);
  let profondeur = 0;
  for (let i = debut; i < html.length; i++) {
    if (html.startsWith(`<${balise}`, i)) profondeur++;
    else if (html.startsWith(`</${balise}>`, i) && --profondeur === 0) return html.slice(debut, i + balise.length + 3);
  }
  throw new Error(`Le bloc <${balise}> ne se ferme pas.`);
};
const basAvecPasser = bloc(avecPasser.html, avecPasser.html.indexOf('<div class="flex-shrink-0 pb-1 pt-2"'));

// Le bandeau de la forme juridique, ouvert, tel que Mon entreprise le montre.
const ouvert = lire("mon-entreprise-deroulant").html;
const iBouton = ouvert.indexOf('<button type="button" aria-expanded="true"');
const boutonModele = bloc(ouvert, iBouton, "button");
const listeModele = bloc(ouvert, iBouton + boutonModele.length);
if (!/aria-pressed="false"/.test(listeModele)) throw new Error("La liste ouverte de la forme juridique n'a pas de ligne libre à recopier.");
// Le titre d'une section (« Qui vous êtes »), pour le nom de chaque famille.
const titreModele = bloc(lire("mon-entreprise").html, lire("mon-entreprise").html.indexOf('<h2 class="mb-2.5 text-[13px]'), "h2");

const LISTE = [
  { metiers: METIERS_DU_JARDIN },
  ...FAMILLES.map((f) => ({ famille: f.famille, metiers: f.metiers.map(([nom]) => nom) })),
  { metiers: [AUTRE_METIER] },
];
const NOMBRE = LISTE.reduce((n, g) => n + g.metiers.length, 0);
const VIDE = "Paysagiste, élagueur, jardinier…";

const PILOTE = `
(() => {
  const JARDIN = ${JSON.stringify(METIERS_DU_JARDIN)};
  const PRIS = "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 6%, transparent)";
  const guide = document.createElement("button");
  guide.type = "button";
  guide.hidden = true;
  document.body.appendChild(guide);
  const dire = (t) => { delete guide.dataset.va; guide.dataset.dit = t; guide.click(); };
  document.addEventListener("click", (ev) => {
    const bandeau = ev.target.closest("[data-bandeau-metier]");
    if (bandeau) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const liste = bandeau.closest("[data-champ-metier]").querySelector("[data-liste-metier]");
      const ouvrir = liste.hidden;
      liste.hidden = !ouvrir;
      bandeau.setAttribute("aria-expanded", String(ouvrir));
      return;
    }
    const ligne = ev.target.closest("[data-choix-metier]");
    if (ligne) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const champ = ligne.closest("[data-champ-metier]");
      for (const l of champ.querySelectorAll("[data-choix-metier]")) {
        const oui = l === ligne;
        l.setAttribute("aria-pressed", String(oui));
        l.style.backgroundColor = oui ? PRIS : "transparent";
      }
      const valeur = champ.querySelector("[data-valeur-metier]");
      valeur.textContent = ligne.dataset.choixMetier;
      valeur.style.color = "var(--atlas-ink, #1c1c1a)";
      champ.dataset.choisi = ligne.dataset.choixMetier;
      champ.querySelector("[data-liste-metier]").hidden = true;
      champ.querySelector("[data-bandeau-metier]").setAttribute("aria-expanded", "false");
      champ.scrollIntoView({ block: "center" });
      if (champ.dataset.champMetier === "reglages") {
        dire("Dans l’appli : enregistré dès qu’il est choisi, comme la forme juridique.");
      }
      return;
    }
    // « Passer » ne note rien, même après un choix : la question repart vide.
    const passer = ev.target.closest("[data-passer-metier]");
    if (passer) {
      const champ = passer.closest("[data-planche]").querySelector("[data-champ-metier]");
      delete champ.dataset.choisi;
      const valeur = champ.querySelector("[data-valeur-metier]");
      valeur.textContent = valeur.dataset.vide;
      valeur.style.color = "var(--atlas-muted, #8a8578)";
      for (const l of champ.querySelectorAll("[data-choix-metier]")) {
        l.setAttribute("aria-pressed", "false");
        l.style.backgroundColor = "transparent";
      }
      return;
    }
    const suite = ev.target.closest("[data-suite-metier]");
    if (suite) {
      const choisi = suite.closest("[data-planche]").querySelector("[data-champ-metier]").dataset.choisi;
      suite.dataset.dit = !choisi
        ? ${JSON.stringify("Rien n’est noté : la ligne de l’hivernage reste sur ses fiches, comme aujourd’hui.")}
        : "Noté : " + choisi + (JARDIN.includes(choisi) ? ". La ligne de l’hivernage est sur ses fiches." : ". Pas de ligne de l’hivernage sur ses fiches.");
    }
  }, true);
})();
`;

await composer({
  css: readFileSync(`${D}/css.txt`, "utf8"),
  titre: "Votre métier, en bandeau déroulant",
  surtitre: "Votre entreprise",
  donnees: { basAvecPasser, boutonModele, listeModele, titreModele, LISTE, VIDE },
  etats: [
    { nom: "creation-metier", corps: forme },
    { nom: "creation-nom", etape: "creation-metier", corps: nomEntreprise },
    { nom: "creation-forme", etape: "creation-metier", corps: forme },
    { nom: "reglages", corps: lire("mon-entreprise") },
    { nom: "fiche-jardin", corps: lire("fiche") },
    { nom: "fiche-autre", etape: "fiche-jardin", corps: lire("fiche") },
    { nom: "fiche-sans-reponse", etape: "fiche-jardin", corps: lire("fiche") },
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
          dit: `Juste après le nom de l’entreprise. ${NOMBRE - 1} métiers nommés, puis « Autre métier » ; un seul choix, le principal. Passer ne note rien.`,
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
          dit: "Sous le nom de l’entreprise, pour répondre plus tard ou changer. Pour un compte d’aujourd’hui, le vôtre compris, rien n’est choisi.",
        },
      ],
    },
    {
      cle: "fiches",
      mot: "Sur ses fiches",
      variantes: [
        { va: "fiche-jardin", mot: "Paysagiste, élagueur ou jardinier", dit: "La ligne est sur la fiche de chaque client." },
        {
          va: "fiche-autre",
          mot: "Un autre métier",
          dit: "Pas de ligne. Un devis accepté qui dit « arrosage automatique » lui pose quand même la question.",
        },
        { va: "fiche-sans-reponse", mot: "Rien de choisi", dit: "La ligne reste, comme aujourd’hui (votre réponse du 27 décembre)." },
      ],
    },
  ],
  retouches: (etat, { basAvecPasser, boutonModele, listeModele, titreModele, LISTE, VIDE }) => {
    const depuis = (html) => {
      const t = document.createElement("template");
      t.innerHTML = html.trim();
      return t.content.firstElementChild;
    };
    const vers = (el, nom, dit) => {
      if (nom) el.dataset.va = nom;
      if (dit) el.dataset.dit = dit;
      el.removeAttribute("href");
    };
    const compteur = (b, t) => {
      const s = [...b.querySelectorAll("span")].find((x) => /^\d+ sur \d+$/.test(x.textContent.replace(/\s+/g, " ").trim()));
      if (!s) throw new Error("Le compteur de la création du compte est introuvable.");
      s.textContent = t;
    };
    const retour = (b) => b.querySelector('[aria-label="Revenir en arrière"]');
    const bouton = (b, mot) => [...b.querySelectorAll("button")].find((x) => x.textContent.trim() === mot);

    // Le bandeau, recopié de celui de la forme juridique : son bouton et son
    // chevron d'or, sa liste ; chaque ligne garde le dessin d'une ligne libre,
    // le nom du métier à la place du sigle, sans note à droite.
    const bandeau = (place) => {
      const champ = document.createElement("div");
      champ.dataset.champMetier = place;
      const b = depuis(boutonModele);
      b.setAttribute("aria-expanded", "false");
      b.dataset.bandeauMetier = "";
      const valeur = b.querySelector("span.min-w-0");
      valeur.textContent = VIDE;
      valeur.style.color = "var(--atlas-muted, #8a8578)";
      valeur.dataset.valeurMetier = "";
      valeur.dataset.vide = VIDE;
      const liste = depuis(listeModele);
      liste.dataset.listeMetier = "";
      liste.hidden = true;
      const libre = [...liste.querySelectorAll("button")].find((x) => x.getAttribute("aria-pressed") === "false");
      const filet = libre.style.borderTop;
      liste.replaceChildren();
      let premiere = true;
      for (const g of LISTE) {
        if (g.famille) {
          const t = depuis(titreModele);
          t.textContent = g.famille;
          t.className = "px-3.5 pb-1.5 pt-4 text-[13px] font-semibold uppercase";
          if (!premiere) t.style.borderTop = filet;
          liste.append(t);
        }
        g.metiers.forEach((m, i) => {
          const l = libre.cloneNode(true);
          l.querySelector("span.flex-1")?.remove();
          l.querySelector("span").textContent = m;
          l.dataset.choixMetier = m;
          l.style.borderTop = premiere || (g.famille && i === 0) ? "" : filet;
          premiere = false;
          liste.append(l);
        });
      }
      champ.append(b, liste);
      return champ;
    };

    // LA QUESTION, posée sur l'écran de la forme juridique : même chapitre,
    // même jauge ; la liste fait place au bandeau, dans la même carte.
    {
      const b = etat("creation-metier");
      compteur(b, "6 sur 21");
      b.querySelector("h1").textContent = "Votre métier ?";
      const carte = b.querySelector('[role="group"]');
      carte.removeAttribute("role");
      carte.removeAttribute("aria-label");
      carte.className = "rounded-[14px] px-[18px] py-[16px]";
      const champ = bandeau("creation");
      champ.querySelector("[data-bandeau-metier]").style.minHeight = "30px";
      carte.replaceChildren(champ);
      bouton(b, "Une autre forme")?.remove();
      b.querySelector(".flex-shrink-0.pb-1.pt-2").outerHTML = basAvecPasser;
      const continuer = bouton(b, "Continuer");
      vers(continuer, "creation-forme");
      continuer.dataset.suiteMetier = "";
      bouton(b, "Passer").dataset.passerMetier = "";
      vers(bouton(b, "Passer"), "creation-forme", "Rien n’est noté : la ligne de l’hivernage reste sur ses fiches, comme aujourd’hui. Vous répondrez dans Mon entreprise.");
      vers(retour(b), "creation-nom");
    }
    {
      const b = etat("creation-nom");
      compteur(b, "5 sur 21");
      vers(bouton(b, "Continuer"), "creation-metier");
      vers(retour(b), null, "Dans l’appli : la question d’avant, comme aujourd’hui.");
    }
    {
      const b = etat("creation-forme");
      compteur(b, "7 sur 21");
      vers(retour(b), "creation-metier");
      for (const l of b.querySelectorAll('[role="group"] button')) vers(l, null, "Dans l’appli : la question suivante, comme aujourd’hui.");
      vers(bouton(b, "Une autre forme"), null, "Dans l’appli : la liste des autres formes, comme aujourd’hui.");
    }

    // MON ENTREPRISE : le champ « Votre métier » sous le nom, du même dessin
    // que celui de la forme juridique qui le suit.
    {
      const b = etat("reglages");
      const champForme = [...b.querySelectorAll(".relative.py-3\\.5")].find((d) => /^Forme juridique/.test(d.textContent.trim()));
      if (!champForme) throw new Error("Le champ de la forme juridique est introuvable dans Mon entreprise.");
      const champ = champForme.cloneNode(true);
      champ.querySelector("span.block").textContent = "Votre métier";
      champ.querySelector(".mt-\\[3px\\]").replaceChildren(bandeau("reglages"));
      champForme.before(champ);
    }

    for (const nom of ["fiche-jardin", "fiche-sans-reponse"]) {
      vers(etat(nom).querySelector('[data-atlas="porte-hivernage"]'), null, "Dans l’appli : ouvre « Vous faites son hivernage ? », déjà codé.");
    }
    etat("fiche-autre").querySelector('[data-atlas="porte-hivernage"]').remove();
  },
  scriptEnPlus: PILOTE,
  sortie,
});
console.log(`Planche écrite : ${sortie} (${NOMBRE} métiers)`);
