// La planche « TVA collectée : une ligne par facture », posée sur la vraie page
// figée par `figer.mjs` (sa capture et sa demande du 26 décembre 2026 : « Là, à
// cet endroit-là, c'est hyper brouillon. On sait pas trop comment ça se passe.
// Parce qu'en fait, là, il y a des TVA qui sont liés à des acomptes. Je pense
// qu'on peut faire plus simple. »).
//
// CE QUI REND LA PAGE BROUILLONNE, lu dans le code :
//   • une rangée par RÈGLEMENT (`releveTvaCollectee`, une ligne par paiement) :
//     une facture payée en trois fois revient trois fois, nom et numéro compris ;
//   • et, dans chaque règlement, une rangée par TAUX (`TableauCalculette`, un
//     `<tr>` par part) : la seconde part tombe sous le bloc du nom, loin de la
//     première, et se lit comme une ligne orpheline ;
//   • les montants de ces parts (19,96 €, 24,69 €) ne sont écrits sur aucune
//     pièce : c'est un règlement de 44,65 € réparti au prorata de la facture.
// Les chiffres, eux, sont justes : chaque part retombe au centime sur son
// règlement, et le total est celui de Ma TVA.
//
// Seul le contenu du tableau change ; le total et « Par taux » ne bougent pas
// d'un centime (`CLAUDE.md` §3, le texte change, jamais la place) :
//   • A : une ligne par facture, les règlements du mois additionnés ; ses taux
//     l'un sous l'autre DANS la ligne, à côté du nom.
//   • B : une ligne par facture, un seul montant et une seule TVA ; le détail
//     par taux ne vit plus que dans « Par taux ».
//
// SA SECONDE DEMANDE, le même jour : « lorsque je clique sur, par exemple,
// Ludovic, facture, nanana, ce qui serait bien, c'est que ça ouvre du coup la
// facture avec la ligne surlignée de ce qui correspond à l'encaissé et à la
// TVA. » Sur la vraie facture figée, les rangées « TVA 20 % », « TVA 5,5 % »
// et « Total TTC » se surlignent de l'or de la colonne TVA. Leur place est lue
// dans le PDF archivé par pdf.js (`figer.mjs`, `bandes.json`), comme l'appli le
// fera : une facture émise est un fichier figé, on ne recalcule pas sa mise en
// page. Payée en partie dans le mois, le « Total TTC » n'est pas l'encaissé :
// il ne se surligne pas, et une ligne dit ce qui est entré (montant d'exemple).
//
// Usage :
//   node appli/scripts/tva-collectee-par-facture/composer.mjs <dossier de figer.mjs> appli/soignee/tva-collectee-par-facture.html
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, sortieDonnee] = process.argv.slice(2);
if (!D || !sortieDonnee) throw new Error("Usage : node composer.mjs <dossier figé> <planche.html>");
const corps = JSON.parse(readFileSync(`${D}/collectee.json`, "utf8"));
const visionneuse = JSON.parse(readFileSync(`${D}/visionneuse.json`, "utf8"));
const bandes = JSON.parse(readFileSync(`${D}/bandes.json`, "utf8"));

await composer({
  css: readFileSync(`${D}/css.txt`, "utf8"),
  titre: "Une ligne par facture",
  surtitre: "TVA collectée",
  sujets: [
    {
      cle: "lignes",
      mot: "Le tableau",
      variantes: [
        { va: "aujourdhui", mot: "Aujourd’hui", dit: "Une ligne par règlement et par taux : 12 lignes pour 3 factures, et des montants qu’aucune facture ne porte." },
        { va: "a", mot: "A", dit: "Une ligne par facture : ses règlements du mois additionnés, ses taux l’un sous l’autre à côté du nom. Le total ne change pas." },
        { va: "b", mot: "B", dit: "Une ligne par facture, un seul montant, une seule TVA. Le détail par taux se lit dans « Par taux », en bas. Le total ne change pas." },
      ],
    },
    {
      cle: "facture",
      mot: "Toucher la facture",
      variantes: [
        { va: "facture", mot: "Payée dans le mois", dit: "La facture s’ouvre, ses lignes TVA et son Total TTC surlignés : ce sont les chiffres de la ligne touchée." },
        { va: "facture-partie", mot: "Payée en partie", dit: "Le reste arrive le mois suivant : le Total TTC n’est pas l’encaissé, il ne se surligne pas. Une ligne dit ce qui est entré. Montant d’exemple." },
      ],
    },
  ],
  donnees: { bandes },
  etats: [
    { nom: "aujourdhui", etape: "aujourdhui", corps },
    { nom: "a", etape: "aujourdhui", corps },
    { nom: "b", etape: "aujourdhui", corps },
    { nom: "facture", etape: "facture", corps: visionneuse },
    { nom: "facture-partie", etape: "facture", corps: visionneuse },
  ],
  retouches: (etat, { bandes }) => {
    const euros = (centimes) =>
      new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(centimes / 100).replace(/\u202f/g, " ");
    const enCentimes = (texte) => Math.round(Number(texte.replace(/[^\d,-]/g, "").replace(",", ".")) * 100);

    // Les rangées figées, regroupées par facture (nom et numéro), dans l'ordre
    // où la facture apparaît : celle qui a reçu le dernier règlement en tête,
    // comme aujourd'hui.
    const regrouper = (racine) => {
      const factures = new Map();
      let courante = null;
      for (const tr of racine.querySelectorAll('[data-atlas="ligne-calculette"]')) {
        const [qui, montant, taux, tva] = tr.querySelectorAll("td");
        const lien = qui.querySelector("a");
        if (lien) {
          const [nom, numero, date] = [...lien.querySelectorAll("p")].map((p) => p.textContent.trim());
          const cle = `${nom}|${numero}`;
          if (!factures.has(cle)) factures.set(cle, { tr, lien, nom, numero, dates: [], parts: new Map(), rangees: [] });
          courante = factures.get(cle);
          courante.dates.push(date.replace(/^le /, ""));
        }
        const t = taux.textContent.trim();
        const p = courante.parts.get(t) ?? { montant: 0, tva: 0 };
        p.montant += enCentimes(montant.textContent);
        p.tva += enCentimes(tva.textContent);
        courante.parts.set(t, p);
        courante.rangees.push(tr);
      }
      return [...factures.values()];
    };

    // Sous le numéro : combien de règlements, et quand. « Le moins de mots » :
    // un seul règlement garde sa date seule, comme aujourd'hui.
    const sousLeNumero = (f) => {
      const jours = [...new Set(f.dates)].sort((x, y) => (x.split("/").reverse().join("") < y.split("/").reverse().join("") ? -1 : 1));
      const quand = jours.length === 1 ? `le ${jours[0]}` : `du ${jours[0]} au ${jours[jours.length - 1]}`;
      return f.dates.length === 1 ? [quand] : [`${f.dates.length} règlements`, quand];
    };

    const poser = (nom, unSeulChiffre) => {
      const racine = etat(nom);
      const tbody = racine.querySelector('[data-atlas="tableau-calculette"] tbody');
      const total = tbody.querySelector('[data-atlas="total-calculette"]');
      for (const f of regrouper(racine)) {
        const tr = f.tr.cloneNode(true);
        const [qui, montant, taux, tva] = tr.querySelectorAll("td");
        const lignes = [...qui.querySelectorAll("p")];
        const modele = lignes[1];
        lignes.slice(1).forEach((p) => p.remove());
        const lien = qui.querySelector("a");
        for (const texte of [f.numero, ...sousLeNumero(f)]) {
          const p = modele.cloneNode(true);
          p.textContent = texte;
          lien.append(p);
        }
        const parts = [...f.parts.entries()];
        const empiler = (td, valeurs) => {
          td.textContent = "";
          valeurs.forEach((v, i) => {
            const s = document.createElement("span");
            s.className = "block";
            s.style.lineHeight = "1.25";
            if (i > 0) s.style.marginTop = "6px";
            s.textContent = v;
            td.append(s);
          });
        };
        if (unSeulChiffre) {
          const somme = (k) => parts.reduce((a, [, p]) => a + p[k], 0);
          empiler(montant, [euros(somme("montant"))]);
          empiler(tva, [euros(somme("tva"))]);
          // Les taux d'une facture mixte se nomment, plus petits : le chiffre
          // de chacun est dans « Par taux ».
          empiler(taux, parts.length === 1 ? [parts[0][0]] : [parts.map(([t]) => t).join(" et ")]);
          if (parts.length > 1) {
            taux.style.whiteSpace = "normal";
            taux.style.fontSize = "12px";
            taux.style.lineHeight = "1.3";
          }
        } else {
          empiler(montant, parts.map(([, p]) => euros(p.montant)));
          empiler(taux, parts.map(([t]) => t));
          empiler(tva, parts.map(([, p]) => euros(p.tva)));
        }
        tbody.insertBefore(tr, total);
        f.rangees.forEach((r) => r.remove());
      }
    };
    poser("a", false);
    poser("b", true);

    for (const n of ["aujourdhui", "a", "b"]) {
      const racine = etat(n);
      racine.querySelectorAll('[data-atlas="total-calculette"] button').forEach((b) => (b.dataset.dit = "Dans l’appli : le montant se copie, pour votre déclaration."));
      racine.querySelectorAll('[data-atlas="ouvrir-la-facture"]').forEach((a) => {
        const numero = a.querySelectorAll("p")[1]?.textContent.trim();
        if (n === "aujourdhui") a.dataset.dit = `Aujourd’hui : la facture ${numero} s’ouvre, sans rien de surligné.`;
        else if (numero === "F2026-000003") a.dataset.va = "facture";
        else a.dataset.dit = `Dans l’appli : la facture ${numero} s’ouvre, ses lignes TVA et son Total TTC surlignés.`;
      });
    }

    // La facture : chaque rangée surlignée de l'or de la colonne TVA, posée
    // par-dessus la page à la place que le PDF donne.
    for (const [n, partie] of [["facture", false], ["facture-partie", true]]) {
      const racine = etat(n);
      const page1 = racine.querySelector('[data-atlas="page-pdf"]').parentElement;
      for (const b of bandes) {
        if (partie && b.libelle === "Total TTC") continue;
        const d = document.createElement("div");
        d.setAttribute("data-atlas", "ligne-surlignee");
        d.setAttribute(
          "style",
          `position:absolute;left:${b.gauche}%;top:${b.haut}%;width:${b.largeur}%;height:${b.hauteur}%;border-radius:2px;` +
            "background:color-mix(in srgb, var(--atlas-or, #B98B47) 30%, transparent);mix-blend-mode:multiply;pointer-events:none"
        );
        page1.append(d);
      }
      if (partie) {
        const p = document.createElement("p");
        p.className = "mb-3 text-[14px]";
        p.setAttribute("style", "color: var(--atlas-inkSoft, #4a4a44)");
        p.setAttribute("data-atlas", "recu-dans-le-mois");
        p.textContent = "Reçu en décembre : 529,35 € sur 1 074,00 €";
        racine.querySelector('[data-atlas="zoom-du-document"]').before(p);
      }
      racine.querySelector('a[aria-label="Retour"]').dataset.va = "a";
      racine.querySelector('a[aria-label="Retour"]').dataset.dit = "";
    }
  },
  sortie: resolve(sortieDonnee),
});
