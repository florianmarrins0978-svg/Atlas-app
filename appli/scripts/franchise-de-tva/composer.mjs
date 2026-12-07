// Compose la planche de la franchise de TVA (`appli/soignee/franchise-de-tva.html`)
// sur les VRAIS écrans d'un artisan en franchise, figés par `figer.mts` : le
// devis, la facture, et leur papier. Seul s'ajoute ce qui est proposé. Usage :
//   node appli/scripts/franchise-de-tva/composer.mjs <dossier de figer.mts> <dossier du papier proposé> <sortie.html>
//
// Sa question du 6 décembre 2026 : « si on est en franchise de TVA, normalement
// ça doit être des prix hors taxe qui partent, c'est ça ? ». Aujourd'hui,
// Réglages dit « Pas de TVA », et le devis comme la facture ajoutent 20 %.
//   A : la grammaire de la sous-traitance, qu'il a choisie le 3 octobre 2026
//       (5B : ni ligne de TVA sur le papier, « Total à payer », la mention).
//       Corrigée le 6 décembre, après lecture de la loi
//       (`docs/franchise-tva-ce-que-dit-la-loi.md`) : le papier perd aussi les
//       colonnes « TVA % » et « TOTAL TTC », le « HT » reste.
//   B : un seul prix, sans « HT » ni colonne de TVA.
// Le papier proposé sort d'un prototype jetable de la correction, joué hors du
// dépôt sur la même base : ce sont les vrais PDF qu'elle produirait.
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, PAPIER, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}`, "utf8"));
const image = (chemin) => `data:image/jpeg;base64,${readFileSync(chemin).toString("base64")}`;

const OPTIONS = [
  { cle: "aujourdhui", mot: "Aujourd'hui", dit: "Réglages dit « Pas de TVA », et Cause ajoute 20\u00a0%." },
  { cle: "a", mot: "A", dit: "La TVA se dit non applicable, et le papier n'a plus aucune colonne de TVA." },
  { cle: "b", mot: "B", dit: "Un seul prix : ni HT, ni ligne de TVA, la mention sous le total." },
];
const ECRANS = [
  { suffixe: "", mot: "Le devis" },
  { suffixe: "-facture", mot: "La facture" },
  { suffixe: "-papier", mot: "Le papier" },
];

/** Le papier : la première page du devis, puis de la facture, comme le client les reçoit. */
const papier = (cle) => {
  const devis = cle === "aujourdhui" ? `${S}/papier-devis.jpg` : `${PAPIER}/papier-devis-${cle.toUpperCase()}.jpg`;
  const facture = cle === "aujourdhui" ? `${S}/papier-facture.jpg` : `${PAPIER}/papier-facture-${cle.toUpperCase()}.jpg`;
  const feuille = (titre, src) => `
    <p style="margin: 22px 4px 8px; font-size: 11px; font-weight: 600; letter-spacing: 0.24em; text-transform: uppercase; color: var(--atlas-muted, #8a8578);">${titre}</p>
    <img src="${image(src)}" alt="${titre}, première page" style="display: block; width: 100%; height: auto; border-radius: 6px; box-shadow: 0 1px 3px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 16%, transparent);">`;
  return { html: `<main style="padding: 0 16px 40px;">${feuille("Le devis", devis)}${feuille("La facture", facture)}</main>` };
};

const etats = [];
for (const o of OPTIONS) {
  etats.push({ nom: o.cle, corps: lire("1-devis.json") });
  etats.push({ nom: `${o.cle}-facture`, etape: o.cle, corps: lire("2-facture.json") });
  etats.push({ nom: `${o.cle}-papier`, etape: o.cle, corps: papier(o.cle) });
}

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "La franchise de TVA",
  surtitre: "Le devis et la facture",
  etapes: OPTIONS.map((o) => ({ va: o.cle, mot: o.mot })),
  etats,
  donnees: { OPTIONS, ECRANS },
  retouches: (etat, { OPTIONS, ECRANS }) => {
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    const MENTION = "TVA non applicable, art. 293 B du CGI.";
    // À l'écran, la phrase entière sur la ligne de la TVA ; la référence ne se
    // coupe pas (« art. 293 B du CGI » d'un seul tenant).
    const SUR_LA_LIGNE = "TVA non applicable, art.\u00a0293\u00a0B\u00a0du\u00a0CGI";
    const parTexte = (racine, selecteur, texte) =>
      [...racine.querySelectorAll(selecteur)].find((e) => e.textContent.replace(/\s+/g, " ").trim() === texte);
    // Ce qui change se lit d'un coup d'œil : un fond d'ambre sous ce que Cause
    // écrit à tort, un fond d'or pâle sous ce qui est proposé.
    const FAUX = "background-color: color-mix(in srgb, var(--atlas-alerte, #b4533c) 15%, transparent); border-radius: 6px; margin-left: -8px; margin-right: -8px; padding-left: 8px; padding-right: 8px;";
    const NEUF = "background-color: color-mix(in srgb, var(--atlas-or, #B98B47) 14%, transparent); border-radius: 6px; margin-left: -8px; margin-right: -8px; padding-left: 8px; padding-right: 8px;";
    // Le préchargement d'une image de l'appli n'a pas de sens dans une page figée.
    document.querySelectorAll('link[rel="preload"]').forEach((n) => n.remove());
    const marquer = (n, style) => n.setAttribute("style", `${n.getAttribute("style") ?? ""};${style}`);

    // ─── En tête de chaque état : l'option, en une ligne, et ses trois écrans ──
    for (const o of OPTIONS) {
      ECRANS.forEach((e, i) => {
        const bloc = etat(`${o.cle}${e.suffixe}`);
        const pastilles = ECRANS.map((x, j) => {
          const ici = j === i;
          return `<button type="button" data-va="${o.cle}${x.suffixe}" style="min-height: 38px; padding: 0 13px; border-radius: 999px; border: 0; font: inherit; font-size: 13.5px; font-weight: 600; cursor: pointer; background: ${ici ? "var(--atlas-ink, #1c1c1a)" : "var(--atlas-rustTint, #ece9e1)"}; color: ${ici ? "var(--atlas-cream, #f5f3ee)" : "var(--atlas-inkSoft, #4a4a44)"};"${ici ? ' aria-current="true"' : ""}>${x.mot}</button>`;
        }).join("");
        bloc.prepend(
          html(`<div style="padding: 14px 22px 12px; background: var(--atlas-cream, #f5f3ee); border-bottom: 1px solid var(--atlas-line, rgba(28,28,26,0.12));">
            <p style="margin: 0 0 10px; font-size: 15px; line-height: 1.35; color: var(--atlas-ink, #1c1c1a);">${o.dit}</p>
            <nav style="display: flex; flex-wrap: wrap; gap: 6px;" aria-label="Écrans">${pastilles}</nav></div>`)
        );
      });
    }

    // ─── Le devis ────────────────────────────────────────────────────────
    const devis = (d, cle) => {
      const taux = d.querySelector('input[aria-label="Taux de TVA"]');
      const ligneTva = taux.closest("div.flex.items-center.justify-between");
      const ligneHt = ligneTva.previousElementSibling;
      const ligneTotal = ligneTva.nextElementSibling;
      const [motTotal, montantTotal] = ligneTotal.children;
      const ajouterTva = parTexte(d, "button", "+ Ajouter une TVA");
      if (cle === "aujourdhui") {
        marquer(ligneTva, FAUX);
        marquer(ligneTotal, FAUX);
        ligneTva.dataset.dit = "20\u00a0% ajoutés à un artisan en franchise : une TVA écrite sur une facture est due.";
        ligneTotal.dataset.dit = "Son client paierait 1\u00a0440\u00a0€ pour 1\u00a0200\u00a0€ de travaux.";
        return;
      }
      ajouterTva.remove();
      motTotal.textContent = "Total à payer";
      montantTotal.textContent = "1 200,00 €";
      marquer(ligneTotal, NEUF);
      if (cle === "a") {
        // La phrase entière, article compris : sa remarque du 6 décembre, « sur la
        // facture il n'y a pas l'article ».
        ligneTva.replaceChildren(html(`<span class="text-[15px]">${SUR_LA_LIGNE}</span>`), html('<span class="text-[15px]">0,00 €</span>'));
        marquer(ligneTva, NEUF);
      } else {
        ligneHt.remove();
        ligneTva.remove();
        ligneTotal.after(html(`<p class="pt-1.5 text-[12.5px]" style="color: var(--atlas-muted, #8a8578); text-align: right;">${MENTION}</p>`));
        // Chaque ligne porte ses intitulés, en plus de l'en-tête du tableau.
        const renommer = { "Prix unitaire HT": "Prix unitaire", "Montant HT": "Montant" };
        [...d.querySelectorAll("*")]
          .filter((n) => n.children.length === 0 && renommer[n.textContent.trim()])
          .forEach((n) => { n.textContent = renommer[n.textContent.trim()]; });
      }
    };

    // ─── La facture ──────────────────────────────────────────────────────
    const facture = (f, cle) => {
      const totaux = f.querySelector('[data-atlas="totaux-facture"]');
      const ligneHt = parTexte(totaux, "span", "Total HT").parentElement;
      const ligneTva = parTexte(totaux, "span", "TVA 20 %").parentElement;
      const total = f.querySelector('[data-atlas="total-ttc-facture"]');
      const motTotal = total.previousElementSibling;
      const net = f.querySelector('[data-atlas="net-a-payer"]');
      const envoi = [...f.querySelectorAll("p")].find((p) => p.textContent.includes("relevé de TVA"));
      if (cle === "aujourdhui") {
        marquer(ligneTva, FAUX);
        marquer(total.parentElement, FAUX);
        marquer(envoi, FAUX);
        ligneTva.dataset.dit = "20\u00a0% ajoutés à un artisan en franchise : une TVA écrite sur une facture est due.";
        total.parentElement.dataset.dit = "Sa cliente paierait 720\u00a0€ pour 600\u00a0€ de travaux.";
        envoi.dataset.dit = "En franchise, il n'y a pas de relevé de TVA.";
        return;
      }
      motTotal.textContent = "Total à payer";
      total.textContent = "600,00 €";
      net.textContent = "600,00 €";
      marquer(total.parentElement, NEUF);
      envoi.replaceChildren("En l'envoyant, vous l'arrêtez : elle ne se modifie plus.");
      marquer(envoi, NEUF);
      if (cle === "a") {
        ligneTva.firstElementChild.textContent = SUR_LA_LIGNE;
        ligneTva.lastElementChild.textContent = "0,00 €";
        marquer(ligneTva, NEUF);
      } else {
        ligneHt.remove();
        ligneTva.remove();
        total.after(html(`<p class="mt-2.5 text-[12.5px]" style="color: var(--atlas-muted, #8a8578);">${MENTION}</p>`));
      }
    };

    for (const o of OPTIONS) {
      devis(etat(o.cle), o.cle);
      facture(etat(`${o.cle}-facture`), o.cle);
    }
  },
  sortie: SORTIE,
});
