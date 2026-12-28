// Compose la planche « La facture en cases » sur les VRAIS écrans figés par
// `figer.mjs` : « L'allure de mes devis », onglet Devis (son tableau en cases)
// et onglet Facture (la forme Cause, que le lot 2 lui laisse).
//
// Ce qui s'ajoute aux vrais écrans, et rien d'autre :
//   · A, « Comme le devis » : la facture prend le tableau du devis, colonnes et
//     mesures ; un seul tableau à régler. Sa carte « Le tableau » le dit ;
//   · B, « La sienne » : la facture a son choix et son tableau, réglés à part
//     ou lus sur la photo de sa facture ; « La même chose que le devis » le
//     recopie.
// Dans les deux, l'aperçu collé de la facture est celui que l'appli dessine
// pour le devis en cases (`allure-feuille-tableau`), aux mots d'une facture :
// « FACTURE », « Échéance » à la place de « Validité », « Date des travaux »
// à la place de « Début des travaux », et « Acompte » et « Net à payer » aux
// totaux. Le mot « pareils » d'aujourd'hui est montré tel qu'il est.
//
// Usage : node appli/scripts/facture-en-cases/composer.mjs <dossier figé> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [DOSSIER, SORTIE] = process.argv.slice(2);
if (!SORTIE) throw new Error("Usage : node appli/scripts/facture-en-cases/composer.mjs <dossier figé> <sortie.html>");
const lire = (n) => JSON.parse(readFileSync(`${DOSSIER}/${n}.json`, "utf8"));
const devis = lire("devis");
const facture = lire("facture");

const etats = [
  { nom: "aujourdhui", corps: facture },
  { nom: "devis", etape: "aujourdhui", corps: devis },
  { nom: "facture-a", corps: facture },
  { nom: "devis-a", etape: "facture-a", corps: devis },
  { nom: "facture-b", corps: facture },
  { nom: "devis-b", etape: "facture-b", corps: devis },
];
const ETAPES = [
  { va: "aujourdhui", mot: "Aujourd'hui" },
  { va: "facture-a", mot: "A, comme le devis" },
  { va: "facture-b", mot: "B, la sienne" },
];

const retouches = (etat) => {
  const DITS = {
    aujourdhui: "Aujourd'hui : la facture garde la forme Cause quand le devis est en cases, et l'écran dit pourtant « pareils ».",
    "facture-a": "A : la facture prend le tableau du devis, colonnes et mesures. Un seul tableau à régler.",
    "facture-b": "B : la facture a son tableau, réglé à part ou lu sur la photo de votre facture.",
  };
  document.querySelectorAll(".planche-etapes button").forEach((b) => (b.dataset.dit = DITS[b.dataset.va]));
  const dans = (nom, sel) => {
    const el = etat(nom).querySelector(sel);
    if (!el) throw new Error(`L'état ${nom} n'a pas ${sel}.`);
    return el;
  };

  // Les onglets Devis et Facture passent d'un état à l'autre de la même variante.
  for (const [f, d] of [["aujourdhui", "devis"], ["facture-a", "devis-a"], ["facture-b", "devis-b"]]) {
    dans(f, '[data-atlas="allure-document-devis"]').dataset.va = d;
    dans(d, '[data-atlas="allure-document-facture"]').dataset.va = f;
  }

  // L'aperçu de la facture en cases : celui du devis, aux mots d'une facture.
  const enFacture = (nom, sansRef) => {
    const feuille = dans("devis", '[data-atlas="allure-feuille-tableau"]').cloneNode(true);
    feuille.querySelector("p > span").textContent = "FACTURE";
    const mots = { Validité: "Échéance", "Début des travaux": "Date des travaux" };
    feuille.querySelectorAll('[data-atlas="allure-feuille-cases"] span > span').forEach((s) => {
      if (mots[s.textContent]) s.textContent = mots[s.textContent];
    });
    // Deux totaux de plus, la bande des totaux élargie et la TVA rapetissée.
    const totaux = feuille.querySelector('[data-atlas="allure-feuille-totaux"]');
    totaux.style.width = "62%";
    feuille.querySelector('[data-atlas="allure-feuille-tva"]').style.width = "34%";
    const LARGEURS = ["19%", "16%", "21%", "20%", "24%"];
    totaux.querySelectorAll(":scope > div").forEach((rang, r) => {
      for (const mot of ["Acompte", "Net à payer"]) {
        const c = rang.lastElementChild.cloneNode(true);
        // Le corps de l'appli : son mot le plus long tient dans la case (0,62 par lettre).
        const texte = r === 0 ? mot : "–";
        const lettres = Math.max(...texte.split(" ").map((m) => m.length));
        c.querySelector("span").textContent = texte;
        c.querySelector("span").style.fontSize = `min(7.5px, calc((100cqi - 4px) / ${(0.62 * lettres).toFixed(2)}))`;
        rang.append(c);
      }
      [...rang.children].forEach((c, i) => (c.style.width = LARGEURS[i]));
    });
    // B : la sienne, sans la colonne « Réf. » du devis, sa largeur rendue à la désignation.
    if (sansRef) {
      feuille.querySelectorAll('[data-atlas="allure-feuille-lignes"] > div').forEach((rang) => {
        const [ref, designation] = rang.children;
        designation.style.width = `${parseFloat(designation.style.width) + parseFloat(ref.style.width)}%`;
        designation.style.borderLeft = "0";
        ref.remove();
      });
    }
    const cible = dans(nom, '[data-atlas="allure-feuille"]');
    cible.replaceChildren(feuille);
    cible.setAttribute("style", dans("devis", '[data-atlas="allure-feuille"]').getAttribute("style"));
  };
  enFacture("facture-a", false);
  enFacture("facture-b", true);

  // La carte « Le tableau », prise à l'onglet Devis, posée sous « pareils ».
  const carte = (nom, titre, detail, dit) => {
    const section = dans("devis", '[data-atlas="forme-tableau"]').closest("section").cloneNode(true);
    const pris = section.querySelector('[data-atlas="forme-tableau"]');
    pris.querySelector("span.text-\\[17\\.5px\\]").textContent = titre;
    pris.querySelector("span.text-\\[13\\.5px\\]").textContent = detail;
    pris.dataset.dit = dit;
    section.querySelector('[data-atlas="forme-cause"]').dataset.dit = "Dans l'appli : la facture reprend la forme Cause.";
    return section;
  };
  dans("facture-a", '[data-atlas="allure-pareils"]').after(
    carte("facture-a", "Comme le devis", "Son tableau, ses mesures.", "Dans l'appli : ouvre « Votre tableau », le même pour le devis et la facture.")
  );
  // B : la sienne n'est plus celle du devis, et le bouton de toujours le recopie.
  const pareils = dans("facture-b", '[data-atlas="allure-pareils"]');
  const bouton = document.createElement("div");
  bouton.className = "mx-[22px] mt-[18px]";
  bouton.innerHTML = `<button type="button" data-atlas="allure-meme-chose" class="min-h-[52px] w-full rounded-full text-[16px] font-semibold" style="color:var(--atlas-or, #B98B47);box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--atlas-or, #B98B47) 70%, transparent)">La même chose que le devis</button>`;
  bouton.firstElementChild.dataset.dit = "Dans l'appli : la facture reprend tout le devis, son tableau compris.";
  pareils.replaceWith(bouton);
  bouton.after(carte("facture-b", "Un tableau en cases", "Vos colonnes, à vos mesures.", "Dans l'appli : ouvre « Votre tableau » de la facture."));
  // Ce que sa photo prend : en B, le tableau de sa facture aussi.
  const prend = [...etat("facture-b").querySelectorAll("p")].find((p) => p.textContent.startsWith("Le logo, les couleurs et la police."));
  if (!prend) throw new Error("La phrase de ce que prend la photo manque.");
  prend.textContent = "Le logo, les couleurs, la police et le tableau. Les mentions, du devis seulement. Ni les lignes, ni les prix.";
  dans("facture-b", '[data-atlas="photo-facture"]').dataset.dit = "Dans l'appli : lit le tableau de votre facture, comme celui du devis.";
  dans("facture-a", '[data-atlas="photo-facture"]').dataset.dit = "Dans l'appli : prend le logo, les couleurs et la police de votre facture ; le tableau reste celui du devis.";
  document.querySelectorAll("[data-planche] link").forEach((l) => l.remove());
};

const taille = await composer({
  css: readFileSync(`${DOSSIER}/css.txt`, "utf8"),
  etats,
  etapes: ETAPES,
  titre: "La facture en cases",
  surtitre: "L'allure de mes devis",
  retouches,
  sortie: SORTIE,
});
console.log(`${SORTIE} : ${taille} octets`);
