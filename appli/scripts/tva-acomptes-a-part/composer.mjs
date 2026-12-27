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
//           rangées par taux restent celles d'aujourd'hui ;
//       C : sa version, le même jour : le total, puis chaque règlement avec
//           ses taux et sa TVA ;
//       D : sa méthode, choisie le même jour : les règlements paient d'abord
//           la part au taux le plus haut.
//   • Les acomptes, D : *« pour les accompte je veux que tu fasse aussi la
//     D »* : l'acompte paie d'abord la part du devis au taux le plus haut.
//   • Le réglage : la méthode D devient un choix de « Mon entreprise », sous
//     « Je reverse ma TVA aux impôts » ; la proportion reste celle des autres
//     artisans (`CLAUDE.md` § 3 : une règle qui dépend de la situation devient
//     un réglage).
// Et *« Met tout les montant en gras »* : dans les deux D, chaque montant.
// Les règlements et leur TVA sont ceux du relevé (`lire-les-reglements.mjs`).
//
// Usage :
//   node appli/scripts/tva-acomptes-a-part/composer.mjs <dossier de figer.mjs> appli/soignee/tva-acomptes-a-part.html
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, sortieDonnee] = process.argv.slice(2);
if (!D || !sortieDonnee) throw new Error("Usage : node composer.mjs <dossier figé> <planche.html>");
const corps = JSON.parse(readFileSync(`${D}/collectee.json`, "utf8"));
const corpsReglages = JSON.parse(readFileSync(`${D}/reglages.json`, "utf8"));
const { factures: reglements, acomptes } = JSON.parse(readFileSync(`${D}/reglements.json`, "utf8"));
// Ce que la méthode D ajoute à la TVA du mois, par les acomptes : la facture
// finale en déclarera autant de moins. Lu sur le cas, pas écrit à la main.
const centimes = (t) => Math.round(Number(t) * 100);
const deplaceParLesAcomptes = Object.values(acomptes)
  .flatMap((a) => a.liste)
  .reduce((s, r) => s + r.dAbord.reduce((a, x) => a + centimes(x.tva), 0) - r.parts.reduce((a, x) => a + centimes(x.tva), 0), 0);
const eurosLus = (c) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(c / 100).replace(/\u202f/g, " ");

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
        { va: "acomptes-d", mot: "D", dit: `Votre méthode, acompte compris : il paie d’abord la part à 20 % du devis. Ce mois, ${eurosLus(deplaceParLesAcomptes)} de TVA en plus ; la facture finale en déclarera autant de moins. Touchez une ligne.` },
      ],
    },
    {
      cle: "taux",
      mot: "Une facture à deux taux",
      variantes: [
        { va: "taux-aujourdhui", mot: "Aujourd’hui", dit: "« 3 règlements », et deux rangées : ce sont ses deux taux, pas deux règlements. Les acomptes sont à part." },
        { va: "taux-a", mot: "A", dit: "Le total encaissé de la facture, puis la part de chaque taux. Les acomptes sont à part." },
        { va: "taux-b", mot: "B", dit: "Ses règlements écrits un par un sous le numéro, ses taux à côté comme aujourd’hui. Les acomptes sont à part." },
        { va: "taux-c", mot: "C", dit: "Votre version : le total, puis chaque règlement avec sa TVA. Touchez un règlement de Roux ou du premier Petit : il paie toute la facture, à proportion de ses taux. C’est ce que fait l’appli aujourd’hui." },
        { va: "taux-d", mot: "D", dit: "Votre choix : les règlements paient d’abord la part à 20 %, puis la suivante. Celui qui passe d’une part à l’autre a deux taux. Tous les montants en gras. Touchez un règlement." },
      ],
    },
    {
      cle: "reglage",
      mot: "Le réglage",
      variantes: [
        { va: "reglage", mot: "Mon entreprise", dit: "Sous « Je reverse ma TVA » : votre méthode devient un choix, la proportion reste celle des autres artisans. Touchez une ligne." },
      ],
    },
  ],
  donnees: { reglements, acomptes },
  etats: [
    { nom: "aujourdhui", etape: "aujourdhui", corps },
    { nom: "a-part", etape: "aujourdhui", corps },
    { nom: "taux-aujourdhui", etape: "taux-aujourdhui", corps },
    { nom: "taux-a", etape: "taux-aujourdhui", corps },
    { nom: "taux-b", etape: "taux-aujourdhui", corps },
    { nom: "taux-c", etape: "taux-aujourdhui", corps },
    { nom: "taux-d", etape: "taux-aujourdhui", corps },
    { nom: "acomptes-d", etape: "aujourdhui", corps },
    { nom: "reglage", etape: "reglage", corps: corpsReglages },
  ],
  retouches: (etat, { reglements, acomptes }) => {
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

    // Les cases d'une ligne de facture : un triplet montant, taux, TVA par taux.
    const partsDe = (tr) => {
      const cases = [...tr.querySelector("td[colspan] > div").children];
      const parts = [];
      for (let i = 0; i < cases.length; i += 3) parts.push({ montant: cases[i], taux: cases[i + 1], tva: cases[i + 2] });
      return parts;
    };

    // Une rangée discrète sous la ligne d'une facture, sur le modèle de cette
    // ligne : son mot à gauche, puis montant, taux et TVA dans ses colonnes.
    const rangee = (tr, r, attribut, { taille = "14px", mot = "12.5px" } = {}) => {
      const parts = partsDe(tr);
      const sous = tr.cloneNode(true);
      sous.setAttribute("data-atlas", attribut);
      sous.removeAttribute("data-acompte-planche");
      sous.style.borderTop = "0";
      const [qui, chiffres] = sous.querySelectorAll(":scope > td");
      qui.replaceChildren();
      const p = sousDe(tr)[1].cloneNode(true);
      p.textContent = r.mot;
      p.style.color = parts[0].taux.style.color;
      p.style.fontSize = mot;
      p.style.whiteSpace = "normal";
      qui.append(p);
      const [pm, pt, pv] = [parts[0].montant.cloneNode(true), parts[0].taux.cloneNode(true), parts[0].tva.cloneNode(true)];
      pm.textContent = r.montant;
      pt.textContent = r.taux;
      pv.textContent = r.tva;
      for (const c of [pm, pv]) c.style.fontSize = taille;
      pm.style.color = parts[0].taux.style.color;
      if (r.taux.includes(" et ")) Object.assign(pt.style, { whiteSpace: "normal", fontSize: "12px", lineHeight: "1.25" });
      else if (r.taux) pt.style.fontSize = "13.5px";
      chiffres.querySelector("div").replaceChildren(pm, pt, pv);
      for (const td of [qui, chiffres]) {
        td.style.paddingTop = "0";
        td.style.paddingBottom = "6px";
      }
      return sous;
    };

    // La ligne de la facture porte son total encaissé et sa TVA, sans taux ;
    // en dessous, une rangée par élément (un taux en A, un règlement en C et
    // D), sans trait entre elles.
    const totalPuisRangees = (tr, rangees, attribut) => {
      const parts = partsDe(tr);
      const somme = (k) => parts.reduce((a, p) => a + enCentimes(p[k].textContent), 0);
      const totalTva = somme("tva");
      const [m, t, v] = [parts[0].montant.cloneNode(true), parts[0].taux.cloneNode(true), parts[0].tva.cloneNode(true)];
      m.textContent = euros(somme("montant"));
      t.textContent = "";
      v.textContent = euros(totalTva);
      tr.querySelector("td[colspan] > div").replaceChildren(m, t, v);
      const faites = rangees.map((r) => rangee(tr, r, attribut));
      faites[0].querySelectorAll(":scope > td").forEach((td) => (td.style.paddingTop = "2px"));
      faites.at(-1).querySelectorAll(":scope > td").forEach((td) => (td.style.paddingBottom = "12px"));
      let apres = tr;
      for (const f of faites) {
        apres.after(f);
        apres = f;
      }
      return { totalTva, faites };
    };

    // A : le total, puis « dont à X % » par taux. Une facture à un seul taux
    // garde sa ligne d'aujourd'hui.
    const totalPuisTaux = (racine) => {
      for (const tr of lignes(racine).filter((l) => !estUnAcompte(l))) {
        const parts = partsDe(tr);
        if (parts.length < 2) continue;
        totalPuisRangees(
          tr,
          parts.map((p) => ({ mot: `dont à ${p.taux.textContent.trim()}`, montant: p.montant.textContent.trim(), taux: "", tva: p.tva.textContent.trim() })),
          "part-du-taux-planche"
        );
      }
    };

    // C, SA VERSION du 27 décembre (« tu laisses le montant total et tu listes
    // les 3 règlements […] et à côté, tu mets le pourcentage de TVA ») : le
    // total, puis chaque règlement, son jour, son montant, ses taux et sa TVA.
    // D, SA PROPOSITION du même jour (« si on fait un acompte a 20 et a la fin
    // l'ensemble de la facture on régule ») : les règlements paient d'abord la
    // part au taux le plus haut. La TVA des règlements doit retomber sur celle
    // de la facture, sinon la planche mentirait.
    //
    // SA DEMANDE : « il faut expliquer pq il y a deux tva sur un paiement ».
    // L'écran montre, il n'explique pas (`CLAUDE.md` § 3) : toucher un
    // règlement d'une facture à plusieurs taux ouvre, sous lui, sa part à
    // chaque taux et une phrase qui dit pourquoi, avec les chiffres de la
    // facture. Le toucher encore la referme.
    const tauxLisible = (t) => `${String(Number(t)).replace(".", ",")} %`;

    // Sous la ligne touchée, cachées jusqu'au toucher : la phrase qui dit
    // pourquoi, puis sa part à chaque taux. `tr` prête son modèle de rangée.
    const ajouterDetails = (tr, ligne, cle, phrase, parts) => {
      ligne.dataset.detailOuvre = cle;
      ligne.style.cursor = "pointer";
      const details = [
        rangee(tr, { mot: phrase, montant: "", taux: "", tva: "" }, "detail-planche", { mot: "12px" }),
        ...parts.map((x) =>
          rangee(tr, { mot: `dont à ${tauxLisible(x.taux)}`, montant: euros(Math.round(Number(x.ttc) * 100)), taux: "", tva: euros(Math.round(Number(x.tva) * 100)) }, "detail-planche", { taille: "13px", mot: "12px" })
        ),
      ];
      // La phrase prend toute la largeur : elle n'a pas de chiffres.
      const td = details[0].querySelector("td");
      details[0].querySelector("td[colspan]").remove();
      td.colSpan = 4;
      td.querySelector("p").style.fontStyle = "italic";
      details.forEach((d) => {
        d.dataset.detailDe = cle;
        d.hidden = true;
        d.querySelectorAll(":scope > td:first-child").forEach((c) => (c.style.paddingLeft = "12px"));
      });
      details.at(-1).querySelectorAll(":scope > td").forEach((c) => (c.style.paddingBottom = "10px"));
      let apres = ligne;
      for (const d of details) {
        apres.after(d);
        apres = d;
      }
    };
    const reglementsEnRangees = (racine, mode) => {
      let n = 0;
      for (const tr of lignes(racine).filter((l) => !estUnAcompte(l))) {
        const ps = sousDe(tr);
        const numero = ps[1].textContent.trim();
        const liste = reglements[numero];
        if (!liste) throw new Error(`Les règlements de ${numero} manquent.`);
        const tauxFacture = partsDe(tr).map((p) => ({ taux: p.taux.textContent.trim(), ttc: enCentimes(p.montant.textContent) }));
        const ttcFacture = tauxFacture.reduce((a, x) => a + x.ttc, 0);
        ps.slice(3).forEach((p) => p.remove());
        const lues = liste.map((r) => ({ r, parts: mode === "prorata" ? r.parts : r.dAbord }));
        const { totalTva, faites } = totalPuisRangees(
          tr,
          lues.map(({ r, parts }) => {
            const tva = parts.reduce((a, x) => a + Math.round(Number(x.tva) * 100), 0);
            return { mot: `le ${jourCourt(r.date)}`, montant: euros(Math.round(Number(r.montant) * 100)), taux: parts.map((x) => tauxLisible(x.taux)).join(" et "), tva: euros(tva) };
          }),
          "reglement-planche"
        );
        const tvaDesReglements = lues.reduce((a, { parts }) => a + parts.reduce((b, x) => b + Math.round(Number(x.tva) * 100), 0), 0);
        if (tvaDesReglements !== totalTva) throw new Error(`${numero} : la TVA des règlements (${tvaDesReglements}) ne retombe pas sur celle de la facture (${totalTva}).`);
        if (tauxFacture.length < 2) continue;

        const [haut] = [...tauxFacture].sort((x, y) => Number(y.taux.replace(",", ".").replace(/[^\d.]/g, "")) - Number(x.taux.replace(",", ".").replace(/[^\d.]/g, "")));
        lues.forEach(({ parts }, k) => {
          const cle = `detail-${++n}`;
          const ligne = faites[k];
          let phrase;
          if (mode === "prorata") {
            const parts100 = tauxFacture.map((x) => `${Math.round((x.ttc / ttcFacture) * 100)} % à ${x.taux}`).join(", ");
            phrase = `Un règlement paie toute la facture, à proportion de ses taux : ${parts100}.`;
          } else if (parts.length > 1) {
            phrase = `Il finit la part à ${haut.taux} de la facture (${euros(haut.ttc)}), payée en premier, puis commence la suivante.`;
          } else if (tauxLisible(parts[0].taux) === haut.taux) {
            phrase = `Il va à la part à ${haut.taux} de la facture (${euros(haut.ttc)}), payée en premier.`;
          } else {
            phrase = `La part à ${haut.taux} de la facture est déjà payée : il va à la part à ${tauxLisible(parts[0].taux)}.`;
          }
          ajouterDetails(tr, ligne, cle, phrase, parts);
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

    // LES ACOMPTES EN D : chaque acompte reçoit ses parts « d'abord le taux le
    // plus haut » à la place de celles du prorata ; « Par taux » et la TVA du
    // total suivent, au centime. Le total encaissé ne bouge pas.
    const acomptesDAbord = (racine) => {
      const ecart = {};
      let n = 0;
      for (const tr of lignes(racine).filter(estUnAcompte)) {
        const numero = sousDe(tr)[1].textContent.trim().replace(/^(Devis|Acompte) /, "");
        const a = acomptes[numero];
        if (!a) throw new Error(`L'acompte de ${numero} manque.`);
        const montant = partsDe(tr).reduce((s, p) => s + enCentimes(p.montant.textContent), 0);
        const r = a.liste.find((x) => Math.round(Number(x.montant) * 100) === montant);
        if (!r) throw new Error(`L'acompte de ${euros(montant)} sur ${numero} manque.`);
        const modele = partsDe(tr)[0];
        const cases = r.dAbord.flatMap((x) => {
          const [m, t, v] = [modele.montant, modele.taux, modele.tva].map((c) => c.cloneNode(true));
          m.textContent = euros(Math.round(Number(x.ttc) * 100));
          t.textContent = tauxLisible(x.taux);
          v.textContent = euros(Math.round(Number(x.tva) * 100));
          return [m, t, v];
        });
        tr.querySelector("td[colspan] > div").replaceChildren(...cases);
        for (const [liste, signe] of [[r.parts, -1], [r.dAbord, 1]]) {
          for (const x of liste) {
            const e = (ecart[tauxLisible(x.taux)] ??= { ttc: 0, tva: 0 });
            e.ttc += signe * Math.round(Number(x.ttc) * 100);
            e.tva += signe * Math.round(Number(x.tva) * 100);
          }
        }
        const [haut] = [...a.devis].sort((x, y) => Number(y.taux) - Number(x.taux));
        const part = `la part à ${tauxLisible(haut.taux)} du devis (${euros(Math.round(Number(haut.ttc) * 100))})`;
        const phrase =
          r.dAbord.length > 1
            ? `Il finit ${part}, payée en premier, puis commence la suivante.`
            : r.dAbord[0].taux === haut.taux
              ? `Il va à ${part}, payée en premier. La facture finale le reprendra à ${tauxLisible(haut.taux)}.`
              : `${part[0].toUpperCase()}${part.slice(1)} est déjà payée : il va à la part à ${tauxLisible(r.dAbord[0].taux)}.`;
        ajouterDetails(tr, tr, `acompte-${++n}`, phrase, r.dAbord);
      }
      const recap = [...racine.querySelectorAll('[data-atlas="recap-taux"]')];
      let tvaEnPlus = 0;
      for (const [taux, e] of Object.entries(ecart)) {
        if (!e.ttc && !e.tva) continue;
        const tr = recap.find((x) => x.querySelector("td").textContent.trim() === `À ${taux}`);
        if (!tr) throw new Error(`« Par taux » n'a pas de rangée à ${taux}.`);
        const [, ttc, , tva] = tr.querySelectorAll("td");
        ttc.textContent = euros(enCentimes(ttc.textContent) + e.ttc);
        tva.textContent = euros(enCentimes(tva.textContent) + e.tva);
        tvaEnPlus += e.tva;
      }
      if (Object.values(ecart).reduce((s, e) => s + e.ttc, 0) !== 0) throw new Error("La méthode D ne change pas ce qui est encaissé.");
      const totalTva = racine.querySelectorAll('[data-atlas="total-calculette"] td')[3].querySelector("span");
      totalTva.textContent = euros(enCentimes(totalTva.textContent) + tvaEnPlus);
    };

    // « Met tout les montant en gras » : chaque montant du tableau, détails
    // compris.
    const enGras = (racine) => {
      for (const el of racine.querySelectorAll('[data-atlas="tableau-calculette"] *')) {
        if (el.children.length === 0 && /€\s*$/.test(el.textContent)) el.style.fontWeight = "700";
      }
    };

    // LE RÉGLAGE, sous « Je reverse ma TVA aux impôts », sur son modèle : la
    // même phrase qui se finit par l'une des deux lignes. Coché : son choix.
    const reglage = (racine) => {
      const label = [...racine.querySelectorAll("p")].find((p) => p.textContent.trim() === "Je reverse ma TVA aux impôts");
      if (!label) throw new Error("« Je reverse ma TVA aux impôts » manque.");
      label.parentElement.querySelectorAll('[role="radio"]').forEach((b) => (b.dataset.dit = "Dans l’appli : ce choix se coche, comme aujourd’hui."));
      const neuf = label.parentElement.cloneNode(true);
      neuf.setAttribute("data-atlas", "methode-des-taux-planche");
      neuf.querySelector('[data-atlas="ecart-des-regimes"]').parentElement.remove();
      neuf.querySelector("p").textContent = "Un acompte ou un règlement paie";
      const groupe = neuf.querySelector('[role="radiogroup"]');
      groupe.setAttribute("aria-label", "Comment un règlement se partage entre les taux");
      const [proportion, dAbord] = groupe.querySelectorAll('[role="radio"]');
      const textes = (b, titre, quoi) => {
        const [t, q] = b.querySelectorAll(".min-w-0 > span");
        t.textContent = titre;
        q.textContent = quoi;
        b.dataset.methodePlanche = "oui";
        b.dataset.dit = "Dans l’appli : les règlements reçus à partir d’aujourd’hui suivent ce choix.";
      };
      textes(proportion, "Chaque taux, à proportion", "Un peu de chaque taux de la facture.");
      textes(dAbord, "D’abord le taux le plus haut", "La part à 20 % d’abord, puis la suivante.");
      const coche = (b) => b.querySelector(".mt-px > span");
      const [pris, libre] = [coche(proportion).style.boxShadow, coche(dAbord).style.boxShadow];
      coche(proportion).style.boxShadow = libre;
      coche(dAbord).style.boxShadow = pris;
      proportion.setAttribute("aria-checked", "false");
      dAbord.setAttribute("aria-checked", "true");
      neuf.querySelector(":scope > p:last-child").textContent = "Les règlements déjà reçus gardent leur TVA. Votre comptable valide ce choix.";
      label.parentElement.after(neuf);
    };

    for (const n of ["a-part", "taux-aujourdhui", "taux-a", "taux-b", "taux-c", "taux-d", "acomptes-d"]) aPart(etat(n));
    totalPuisTaux(etat("taux-a"));
    reglementsEcrits(etat("taux-b"));
    reglementsEnRangees(etat("taux-c"), "prorata");
    reglementsEnRangees(etat("taux-d"), "dAbord");
    reglementsEnRangees(etat("acomptes-d"), "dAbord");
    acomptesDAbord(etat("acomptes-d"));
    for (const n of ["taux-d", "acomptes-d"]) enGras(etat(n));
    reglage(etat("reglage"));

    for (const n of ["aujourdhui", "a-part", "taux-aujourdhui", "taux-a", "taux-b", "taux-c", "taux-d", "acomptes-d"]) {
      const racine = etat(n);
      racine.querySelectorAll('[data-atlas="total-calculette"] button').forEach((b) => (b.dataset.dit = "Dans l’appli : le montant se copie, pour votre déclaration."));
      racine.querySelectorAll('[data-atlas="ouvrir-la-facture"]').forEach((a) => {
        const numero = a.querySelectorAll("p")[1]?.textContent.trim();
        a.dataset.dit = `Dans l’appli : la facture ${numero} s’ouvre, ses lignes TVA surlignées.`;
      });
    }
  },
  // Toucher un règlement ouvre ou referme sa part à chaque taux, avant que
  // la planche n'y voie un geste de l'appli.
  scriptEnPlus: `
document.addEventListener("click", (ev) => {
  const ligne = ev.target.closest("[data-detail-ouvre]");
  if (!ligne) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  ligne.closest("[data-planche]").querySelectorAll('[data-detail-de="' + ligne.dataset.detailOuvre + '"]').forEach((d) => { d.hidden = !d.hidden; });
});
// Le réglage se coche : la pastille passe d'une ligne à l'autre, puis la
// planche dit ce que l'appli en fait.
document.addEventListener("click", (ev) => {
  const choisi = ev.target.closest("[data-methode-planche]");
  if (!choisi || choisi.getAttribute("aria-checked") === "true") return;
  const autre = [...choisi.parentElement.querySelectorAll("[data-methode-planche]")].find((b) => b !== choisi);
  const coche = (b) => b.querySelector(".mt-px > span");
  const pris = coche(autre).style.boxShadow;
  coche(autre).style.boxShadow = coche(choisi).style.boxShadow;
  coche(choisi).style.boxShadow = pris;
  autre.setAttribute("aria-checked", "false");
  choisi.setAttribute("aria-checked", "true");
});
`,
  sortie: resolve(sortieDonnee),
});
