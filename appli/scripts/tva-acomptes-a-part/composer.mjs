// La planche « Les acomptes à part », posée sur la vraie page « TVA collectée »
// figée par `figer.mjs`.
//
// SA DEMANDE du 27 décembre 2026 : « les accompte ne doivent pas apparaître
// dans le calcule de tva et […] seulement une fois la facture entièrement
// payer la on la rentre dans le calcule de tva […] et du coup les accompte
// doivent rentrer dans une catégorie apart dans le document comptable. »
//
// LE CALCUL NE BOUGE PAS : la TVA d'un acompte et celle de chaque règlement
// sont dues le mois où l'argent entre (art. 269, 2, c du CGI ; BOFiP
// BOI-TVA-BASE-20-20 § 30 et § 70). Le total et « Par taux » restent ceux
// d'aujourd'hui, au centime. Ce qui change, c'est la lecture :
//   • Les acomptes : un acompte reçu sur le devis, avant la facture, passe dans
//     son propre bloc « Acomptes reçus », comme la rubrique du même nom du
//     dossier comptable (`categories-comptables.ts`, compte 4191).
//   • Une facture à deux taux : sa capture du 27 décembre (« Tu marque 3
//     règlement mais je n'en vois que 2 ») lisait les deux rangées de ses TAUX
//     comme deux règlements.
//       A : la ligne de la facture porte son total encaissé, puis « dont à
//           20 % », « dont à 5,5 % » en dessous ;
//       B : ses règlements s'écrivent sous le numéro, un par ligne, et les
//           rangées par taux restent celles d'aujourd'hui.
// Les montants des règlements sont lus dans la base (`reglements.json`).
//
// Usage :
//   node appli/scripts/tva-acomptes-a-part/composer.mjs <dossier de figer.mjs> appli/soignee/tva-acomptes-a-part.html
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, sortieDonnee] = process.argv.slice(2);
if (!D || !sortieDonnee) throw new Error("Usage : node composer.mjs <dossier figé> <planche.html>");
const corps = JSON.parse(readFileSync(`${D}/collectee.json`, "utf8"));
const reglements = JSON.parse(readFileSync(`${D}/reglements.json`, "utf8"));

await composer({
  css: readFileSync(`${D}/css.txt`, "utf8"),
  titre: "Les acomptes à part",
  surtitre: "TVA collectée",
  sujets: [
    {
      cle: "acomptes",
      mot: "Les acomptes",
      variantes: [
        { va: "aujourdhui", mot: "Aujourd’hui", dit: "L’acompte reçu sur le devis se mêle aux factures." },
        { va: "a-part", mot: "À part", dit: "Les acomptes reçus avant la facture ont leur bloc, comme dans le dossier comptable. Ils comptent dans le mois où ils sont reçus : le total ne change pas." },
      ],
    },
    {
      cle: "taux",
      mot: "Une facture à deux taux",
      variantes: [
        { va: "taux-aujourdhui", mot: "Aujourd’hui", dit: "« 3 règlements », et deux rangées : ce sont ses deux taux, pas deux règlements. Les acomptes sont à part." },
        { va: "taux-a", mot: "A", dit: "Le total encaissé de la facture, puis la part de chaque taux. Les acomptes sont à part." },
        { va: "taux-b", mot: "B", dit: "Ses règlements écrits un par un sous le numéro, ses taux à côté comme aujourd’hui. Les acomptes sont à part." },
      ],
    },
  ],
  donnees: { reglements },
  etats: [
    { nom: "aujourdhui", etape: "aujourdhui", corps },
    { nom: "a-part", etape: "aujourdhui", corps },
    { nom: "taux-aujourdhui", etape: "taux-aujourdhui", corps },
    { nom: "taux-a", etape: "taux-aujourdhui", corps },
    { nom: "taux-b", etape: "taux-aujourdhui", corps },
  ],
  retouches: (etat, { reglements }) => {
    const euros = (centimes) =>
      new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(centimes / 100).replace(/\u202f/g, " ");
    const enCentimes = (texte) => Math.round(Number(texte.replace(/[^\d,-]/g, "").replace(",", ".")) * 100);
    const jourCourt = (iso) => iso.slice(8, 10) + "/" + iso.slice(5, 7);

    const lignes = (racine) => [...racine.querySelectorAll('[data-atlas="ligne-calculette"]')];
    const sousDe = (tr) => [...tr.querySelector("td").querySelectorAll("p")];
    // Une fois à part, l'acompte ne porte plus son mot : sa marque le retrouve.
    const estUnAcompte = (tr) => tr.dataset.acomptePlanche === "oui" || sousDe(tr)[1]?.textContent.trim().startsWith("Acompte ");

    // Un intertitre du tableau, sur le modèle de « Par taux » : son style est
    // celui de l'appli, il n'est pas redessiné.
    const intertitre = (racine, texte, haut) => {
      const modele = [...racine.querySelectorAll("tr")].find((tr) => tr.textContent.trim() === "Par taux");
      const tr = modele.cloneNode(true);
      tr.querySelector("td").textContent = texte;
      tr.querySelector("td").style.paddingTop = haut;
      tr.setAttribute("data-atlas", "intertitre-planche");
      return tr;
    };

    // LES ACOMPTES À PART : sous les factures, sous leur intertitre. Le mot
    // « Acompte » monte dans l'intertitre ; reste le devis qui le justifie.
    const aPart = (racine) => {
      const tbody = racine.querySelector('[data-atlas="tableau-calculette"] tbody');
      const total = tbody.querySelector('[data-atlas="total-calculette"]');
      const acomptes = lignes(racine).filter(estUnAcompte);
      const factures = lignes(racine).filter((tr) => !estUnAcompte(tr));
      if (!acomptes.length || !factures.length) throw new Error("Le cas doit porter des factures et un acompte.");
      tbody.insertBefore(intertitre(racine, "Factures", "6px"), factures[0]);
      tbody.insertBefore(intertitre(racine, "Acomptes reçus", "26px"), total);
      for (const tr of acomptes) {
        const numero = sousDe(tr)[1];
        numero.textContent = numero.textContent.replace(/^Acompte /, "Devis ");
        tr.dataset.acomptePlanche = "oui";
        tbody.insertBefore(tr, total);
      }
    };

    // A : le total encaissé de la facture sur sa ligne, puis une rangée « dont
    // à X % » par taux, plus discrète, sans trait entre elles.
    const totalPuisTaux = (racine) => {
      for (const tr of lignes(racine).filter((l) => !estUnAcompte(l))) {
        const grille = tr.querySelector("td[colspan] > div");
        const cases = [...grille.children];
        if (cases.length <= 3) continue;
        const parts = [];
        for (let i = 0; i < cases.length; i += 3) parts.push({ montant: cases[i], taux: cases[i + 1], tva: cases[i + 2] });
        const somme = (k) => parts.reduce((a, p) => a + enCentimes(p[k].textContent), 0);
        const [m, t, v] = [parts[0].montant.cloneNode(true), parts[0].taux.cloneNode(true), parts[0].tva.cloneNode(true)];
        m.textContent = euros(somme("montant"));
        t.textContent = "";
        v.textContent = euros(somme("tva"));
        grille.replaceChildren(m, t, v);

        let apres = tr;
        parts.forEach((p, k) => {
          const sous = tr.cloneNode(true);
          sous.removeAttribute("data-atlas");
          sous.setAttribute("data-atlas", "part-du-taux-planche");
          sous.style.borderTop = "0";
          const [qui, chiffres] = sous.querySelectorAll(":scope > td");
          qui.replaceChildren();
          const mot = sousDe(tr)[1].cloneNode(true);
          mot.textContent = `dont à ${p.taux.textContent.trim()}`;
          mot.style.color = p.taux.style.color;
          mot.style.fontSize = "12.5px";
          qui.append(mot);
          const g = chiffres.querySelector("div");
          const [pm, pt, pv] = [p.montant.cloneNode(true), p.taux.cloneNode(true), p.tva.cloneNode(true)];
          pt.textContent = "";
          for (const c of [pm, pv]) c.style.fontSize = "14px";
          pm.style.color = p.taux.style.color;
          g.replaceChildren(pm, pt, pv);
          for (const td of [qui, chiffres]) {
            td.style.paddingTop = k === 0 ? "2px" : "0";
            td.style.paddingBottom = k === parts.length - 1 ? "12px" : "4px";
          }
          apres.after(sous);
          apres = sous;
        });
      }
    };

    // B : chaque règlement sous le numéro, son montant et son jour, à la
    // place de « N règlements » et de leurs dates.
    const reglementsEcrits = (racine) => {
      for (const tr of lignes(racine).filter((l) => !estUnAcompte(l))) {
        const ps = sousDe(tr);
        const numero = ps[1].textContent.trim();
        const liste = reglements[numero];
        if (!liste) throw new Error(`Les règlements de ${numero} manquent.`);
        ps.slice(2).forEach((p) => p.remove());
        for (const r of liste) {
          const p = ps[1].cloneNode(true);
          p.textContent = `${euros(enCentimes(r.montant.replace(".", ",")))} le ${jourCourt(r.date)}`;
          p.setAttribute("data-atlas", "reglement-planche");
          ps[1].parentElement.append(p);
        }
      }
    };

    for (const n of ["a-part", "taux-aujourdhui", "taux-a", "taux-b"]) aPart(etat(n));
    totalPuisTaux(etat("taux-a"));
    reglementsEcrits(etat("taux-b"));

    for (const n of ["aujourdhui", "a-part", "taux-aujourdhui", "taux-a", "taux-b"]) {
      const racine = etat(n);
      racine.querySelectorAll('[data-atlas="total-calculette"] button').forEach((b) => (b.dataset.dit = "Dans l’appli : le montant se copie, pour votre déclaration."));
      racine.querySelectorAll('[data-atlas="ouvrir-la-facture"]').forEach((a) => {
        const numero = a.querySelectorAll("p")[1]?.textContent.trim();
        a.dataset.dit = `Dans l’appli : la facture ${numero} s’ouvre, ses lignes TVA surlignées.`;
      });
    }
  },
  sortie: resolve(sortieDonnee),
});
