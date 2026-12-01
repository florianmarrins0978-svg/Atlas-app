// Compose la planche de la fin d'exercice (`appli/soignee/fin-d-exercice.html`)
// sur le VRAI écran Réglages, Identité, figé par `figer.mjs`. Seul s'ajoute ce
// qui est proposé : une ligne « Fin de l'exercice » sous la forme juridique,
// dessinée comme elle (la même ligne, la même liste qui s'ouvre), avec les
// douze fins de mois. Usage :
//   node appli/scripts/fin-d-exercice/composer.mjs <dossier de figer.mjs> <sortie.html>
//
// Son « corrige le trou » du 1er décembre 2026 : le journal des paiements se
// clôt par exercice quand l'exercice ne suit pas l'année civile
// (BOI-TVA-DECLA-30-10-30), et Cause ne savait pas où finit le sien.
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}`, "utf8"));

// Quand un mois se touche, la ligne de l'état « choisi » le prend avant d'y mener.
const scriptEnPlus = `
document.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-mois]");
  if (!b) return;
  document.querySelectorAll("[data-valeur-exercice]").forEach((v) => { v.textContent = b.dataset.mois; });
}, true);
`;

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "La fin de votre année comptable",
  surtitre: "Réglages, identité",
  etapes: [
    { va: "ligne", mot: "La ligne" },
    { va: "mois", mot: "Les mois" },
    { va: "choisi", mot: "Choisi" },
  ],
  etats: [
    { nom: "ligne", corps: lire("1-identite.json") },
    { nom: "mois", corps: lire("2-liste.json") },
    { nom: "choisi", corps: lire("1-identite.json") },
  ],
  retouches: (etat) => {
    const MOIS = ["31 janvier", "28 février", "31 mars", "30 avril", "31 mai", "30 juin", "31 juillet", "31 août", "30 septembre", "31 octobre", "30 novembre", "31 décembre"];
    // La ligne de la forme juridique : le plus petit bloc qui porte son
    // libellé et son bouton.
    const ligneForme = (racine) => {
      const libelle = [...racine.querySelectorAll("span")].find((x) => x.textContent.trim() === "Forme juridique");
      const bloc = libelle.parentElement;
      return { bloc, bouton: bloc.querySelector("button[aria-expanded]") };
    };
    const remplacerLibelle = (bloc) => {
      const marche = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT);
      for (let t = marche.nextNode(); t; t = marche.nextNode()) if (t.nodeValue.includes("Forme juridique")) t.nodeValue = t.nodeValue.replace("Forme juridique", "Fin de votre année comptable");
    };
    const valeurDe = (bouton) => bouton.querySelector("span");

    for (const nom of ["ligne", "mois", "choisi"]) {
      const e = etat(nom);
      const { bloc, bouton } = ligneForme(e);
      const liste = bouton.nextElementSibling;
      const neuf = bloc.cloneNode(true);
      // Le bloc copié perd la liste de la forme juridique : elle n'est pas la sienne.
      const sonBouton = neuf.querySelector("button[aria-expanded]");
      while (sonBouton.nextElementSibling) sonBouton.nextElementSibling.remove();
      remplacerLibelle(neuf);
      const v = valeurDe(sonBouton);
      v.textContent = nom === "choisi" ? "30 juin" : "31 décembre";
      v.style.color = "";
      if (nom === "choisi") v.dataset.valeurExercice = "";
      sonBouton.setAttribute("aria-expanded", String(nom === "mois"));
      sonBouton.dataset.va = nom === "mois" ? "ligne" : "mois";
      // Sa remarque du 1er décembre 2026 : « je lis ça, je sais pas pourquoi
      // il y a ça ». Le mot du comptable (« exercice ») part, et une ligne dit
      // ce que c'est, comme le SIREN sous le SIRET.
      const sous = document.createElement("p");
      sous.className = "mt-1 text-[13.5px] leading-[1.4]";
      sous.style.cssText = "color:var(--atlas-inkSoft, #4a4a44);font-weight:400";
      sous.textContent = "Presque toujours le 31 décembre. Si votre comptable arrête vos comptes à une autre date, mettez la sienne.";
      neuf.append(sous);
      bloc.after(neuf);

      if (nom === "mois" && liste) {
        // La liste de la forme juridique se ferme ; la même s'ouvre sous la fin
        // d'exercice, avec les douze fins de mois.
        bouton.setAttribute("aria-expanded", "false");
        const rangs = [...liste.querySelectorAll("button")];
        const modele = rangs[0];
        const rangDe = (mot, i) => {
          const r = modele.cloneNode(true);
          const [gauche, droite] = r.querySelectorAll("span");
          gauche.textContent = mot;
          if (droite) droite.textContent = i === 11 ? "L'année civile" : "";
          r.style.borderTop = i > 0 ? rangs[1].style.borderTop : "";
          r.style.backgroundColor = i === 11 ? rangs.find((x) => x.getAttribute("aria-pressed") === "true")?.style.backgroundColor || "" : "transparent";
          r.setAttribute("aria-pressed", String(i === 11));
          r.dataset.va = "choisi";
          r.dataset.mois = mot;
          r.dataset.dit = `Rangé : votre journal des paiements se fermera chaque ${mot}.`;
          return r;
        };
        liste.replaceChildren(...MOIS.map(rangDe));
        sonBouton.after(liste);
      }
      e.querySelectorAll("a, button, label").forEach((b) => {
        if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) + " ».";
      });
    }
  },
  scriptEnPlus,
  sortie: SORTIE,
});
