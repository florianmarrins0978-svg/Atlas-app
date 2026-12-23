// Compose la planche « Les annulations chez ta comptable »
// (`appli/soignee/annulations-chez-la-comptable.html`) sur les VRAIS écrans
// figés par `figer.mts`. Seul s'ajoute le règlement annulé, dans les mots du
// PDF (`src/lib/annulations-au-registre.ts`) :
//   1. le dossier arrêté, ligne à ligne : A, un bloc sous les lignes, rien à
//      valider ; B, une ligne parmi les autres, à valider ou à rejeter ;
//   2. le dossier en cours : A, dans Ventes, sous les factures ; B, une
//      quatrième rangée, « Annulations ».
// Usage :
//   node appli/scripts/annulations-chez-la-comptable/composer.mjs <figé (figer.mts)> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}.json`, "utf8"));
const verifier = lire("verifier");
const enCours = lire("en-cours");
const ventes = lire("ventes");

const SUJETS = [
  {
    cle: "arrete",
    mot: "Dossier arrêté",
    variantes: [
      { va: "arrete-aujourdhui", mot: "Aujourd’hui", dit: "L’acompte de Mme Durand, retiré après l’arrêt de novembre, n’apparaît nulle part." },
      { va: "arrete-a", mot: "A", dit: "A : « Les annulations », sous les lignes. Elle les lit, rien à valider." },
      { va: "arrete-b", mot: "B", dit: "B : une ligne parmi les autres, qu’elle valide ou rejette. Sans elle, elle ne peut pas signer." },
    ],
  },
  {
    cle: "encours",
    mot: "Dossier en cours",
    variantes: [
      { va: "encours-aujourdhui", mot: "Aujourd’hui", dit: "Touchez « Ventes » : l’acompte annulé n’y est pas.", sous: ["encours-aujourdhui-ventes"] },
      { va: "encours-a", mot: "A", dit: "A : dans « Ventes », sous les factures. Touchez « Ventes ».", sous: ["encours-a-ventes"] },
      { va: "encours-b", mot: "B", dit: "B : sa propre rangée. Touchez « Annulations ».", sous: ["encours-b-annulations", "encours-b-ventes"] },
    ],
  },
];
const etat = (nom, sujet, corps) => ({ nom, etape: `${sujet}-aujourdhui`, corps });

await composer({
  sortie: SORTIE,
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Les annulations chez ta comptable",
  surtitre: "Pour mon comptable",
  sujets: SUJETS,
  etats: [
    etat("arrete-aujourdhui", "arrete", verifier),
    etat("arrete-a", "arrete", verifier),
    etat("arrete-b", "arrete", verifier),
    etat("encours-aujourdhui", "encours", enCours),
    etat("encours-aujourdhui-ventes", "encours", ventes),
    etat("encours-a", "encours", enCours),
    etat("encours-a-ventes", "encours", ventes),
    etat("encours-b", "encours", enCours),
    etat("encours-b-annulations", "encours", ventes),
    etat("encours-b-ventes", "encours", ventes),
  ],
  retouches: (etat) => {
    const QUOI = "Acompte par chèque, dossier de novembre";
    const MONTANT = "\u2212600,00\u00a0€";
    const RESTE = "Reste dû 1\u00a0200,00\u00a0€";
    const OUVRE = "Dans l’appli : ouvre la facture de Mme Durand.";
    const un = (racine, selecteur) => {
      const e = racine.querySelector(selecteur);
      if (!e) throw new Error(`${selecteur} est introuvable dans ${racine.dataset?.planche ?? racine.tagName}`);
      return e;
    };
    const texte = (racine, avant, apres) => {
      const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
      for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
        if (n.nodeValue.includes(avant)) return void (n.nodeValue = n.nodeValue.replace(avant, apres));
      }
      throw new Error(`« ${avant} » est introuvable dans ${racine.dataset?.planche ?? racine.tagName}`);
    };

    // ─── 1. Le dossier arrêté : la ligne d'un ticket, reprise pour l'annulation ───
    const annulee = (racine) => {
      const l = [...racine.querySelectorAll('[data-atlas="ligne-du-comptable"]')].at(-1).cloneNode(true);
      un(l, '[data-atlas="date-de-la-ligne"]').textContent = "22/12";
      const [nom, categorie] = l.children[1].children;
      nom.textContent = "Mme Durand";
      categorie.textContent = `${QUOI}. ${RESTE}.`;
      un(l, '[data-atlas="montant-de-la-ligne"]').textContent = MONTANT;
      const piece = un(l, '[data-atlas="ouvrir-justificatif"]');
      texte(piece, "Ticket", "Facture");
      piece.dataset.dit = OUVRE;
      return l;
    };
    const a = etat("arrete-a");
    const tableau = un(a, '[data-atlas="lignes-du-comptable"]');
    const sousLesLignes = tableau.cloneNode(true);
    const ligneA = annulee(a);
    un(ligneA, '[data-atlas="rond-valider"]').parentElement.remove();
    un(sousLesLignes, "tbody").replaceChildren(ligneA);
    un(sousLesLignes, "thead").remove();
    const titre = document.createElement("h2");
    titre.textContent = "Les annulations";
    titre.className = "text-[20px] leading-[1.2]";
    titre.style.cssText = "font-family:var(--font-display);margin:30px 0 0";
    sousLesLignes.style.marginTop = "4px";
    tableau.after(titre, sousLesLignes);

    const b = etat("arrete-b");
    un(b, '[data-atlas="lignes-du-comptable"] tbody').append(annulee(b));
    // Une ligne de plus à vérifier : les deux comptes le disent.
    un(b, '[data-atlas="avancement"] b').textContent = "0 sur 4";
    un(b, '[aria-label="Mois"] button span:last-child').textContent = "0 sur 4";

    // ─── 2. Le dossier en cours ───
    const rang = (racine) => {
      const liste = un(racine, '[data-atlas="rangee-ventes"]');
      const li = un(liste, '[data-atlas="rang"]').cloneNode(true);
      const [nom, situation] = un(li, "span").children;
      nom.textContent = "Acompte par chèque annulé";
      situation.textContent = `Le 22 décembre, Mme Durand. Dossier de novembre, r${RESTE.slice(1)}.`;
      un(li, "a").lastElementChild.textContent = MONTANT;
      un(li, "a").dataset.dit = OUVRE;
      return { liste, li };
    };
    const ventesA = rang(etat("encours-a-ventes"));
    ventesA.li.style.borderTop = "1px solid var(--atlas-line, rgba(28,28,26,0.12))";
    ventesA.liste.append(ventesA.li);
    texte(etat("encours-a"), "1 facture.", "1 facture, 1 annulation.");

    const annulations = rang(etat("encours-b-annulations"));
    annulations.liste.replaceChildren(annulations.li);
    un(etat("encours-b-annulations"), "h1").textContent = "Annulations";
    const rangees = un(etat("encours-b"), '[data-atlas="rangees"]');
    const quatrieme = un(rangees, "li:nth-child(2)").cloneNode(true);
    texte(quatrieme, "Achats et frais", "Annulations");
    texte(quatrieme, "3 pièces.", "1 règlement.");
    un(quatrieme, "svg").innerHTML = '<path d="M9 6.5L4.5 11 9 15.5"></path><path d="M4.5 11H15a5 5 0 0 1 0 10h-2.5"></path>';
    un(quatrieme, "a").dataset.atlas = "ouvrir-annulations";
    un(quatrieme, "a").dataset.va = "encours-b-annulations";
    rangees.append(quatrieme);

    // Les gestes : « Ventes » s'ouvre, le retour revient.
    for (const v of ["aujourdhui", "a", "b"]) {
      un(etat(`encours-${v}`), '[data-atlas="ouvrir-ventes"]').dataset.va = `encours-${v}-ventes`;
      un(etat(`encours-${v}-ventes`), "[data-geste-retour]").dataset.va = `encours-${v}`;
    }
    un(etat("encours-b-annulations"), "[data-geste-retour]").dataset.va = "encours-b";
  },
});
console.log(`Composé : ${SORTIE}`);
