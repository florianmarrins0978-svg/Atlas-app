// Compose la planche de l'autoliquidation (`appli/soignee/autoliquidation.html`)
// sur les VRAIS écrans de Ma TVA, figés par `figer.mjs` : la feuille de l'achat
// d'une facture de sous-traitant, puis Ma TVA. Seul s'ajoute ce qui est
// proposé : l'interrupteur « Autoliquidation », son taux, et ce qu'il change
// dans les chiffres. Usage :
//   node appli/scripts/autoliquidation/composer.mjs <dossier de figer.mjs> <sortie.html>
//
// Ce qui est décidé, et pourquoi (docs/coins-du-ticket-et-fec.md) : la facture
// du sous-traitant porte la mention « Autoliquidation » (BOI-TVA-DECLA-10-10-20
// § 536), elle fait donc foi ; la TVA se compte le jour du paiement (rescrit
// BOI-RES-TVA-000269, 8.4), à 20 % (le 10 % ne vaut plus en sous-traitance).
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}`, "utf8"));

// Le geste de l'interrupteur et du taux : la planche répond pour de vrai.
const GESTES = `
(() => {
  const montant = { "20": "480,00\u00a0€", "5.5": "132,00\u00a0€" };
  let allume = true, taux = "20";
  const peindre = () => {
    document.querySelectorAll('[data-atlas="bascule-autoliquidation"]').forEach((b) => {
      b.setAttribute("aria-checked", String(allume));
      b.style.backgroundColor = allume ? "var(--atlas-plein, #7d9a6d)" : "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 18%, transparent)";
      b.firstElementChild.style.transform = allume ? "translateX(20px)" : "none";
    });
    document.querySelectorAll("[data-si-auto]").forEach((e) => { e.hidden = !allume; });
    document.querySelectorAll("[data-si-pas-auto]").forEach((e) => { e.hidden = allume; });
    document.querySelectorAll("[data-montant-auto]").forEach((e) => { e.textContent = montant[taux]; });
    document.querySelectorAll("[data-taux-auto]").forEach((b) => {
      const oui = b.dataset.tauxAuto === taux;
      b.setAttribute("aria-pressed", String(oui));
      b.style.backgroundColor = oui ? "var(--atlas-ink, #1c1c1a)" : "";
      b.style.color = oui ? "var(--atlas-cream, #f5f3ee)" : "var(--atlas-inkSoft, #4a4a44)";
      b.style.border = "1px solid " + (oui ? "var(--atlas-ink, #1c1c1a)" : "var(--atlas-line, rgba(28,28,26,0.12))");
    });
  };
  const dire = (t) => { const d = document.querySelector(".planche-dit"); d.textContent = t; d.classList.add("visible"); clearTimeout(dire.m); dire.m = setTimeout(() => d.classList.remove("visible"), 3200); };
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest('[data-atlas="bascule-autoliquidation"], [data-taux-auto]');
    if (!b) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (b.dataset.tauxAuto) {
      taux = b.dataset.tauxAuto;
      dire(taux === "20" ? "20 % : le taux d'une sous-traitance." : "5,5 % seulement si vous avez certifié, sur le devis ou la facture, une rénovation énergétique qui y a droit.");
    } else {
      allume = !allume;
      const franchise = b.closest('[data-planche="franchise"]');
      dire(!allume ? "Éteint : la facture reste hors taxe, sans TVA. Pour l'élagage seul, par exemple." : franchise ? "Allumé : en franchise, vous la payez sans la déduire." : "Allumé : la TVA est due et déduite du même montant, elle se déclare.");
    }
    peindre();
  }, true);
  peindre();
  // La feuille s'ouvre sous l'en-tête de la planche, pas par-dessus : ses deux
  // étapes restent à portée du doigt.
  const tete = document.querySelector(".planche-tete");
  const caler = () => document.querySelectorAll("[data-planche] .fixed.inset-0.z-40").forEach((o) => {
    o.style.top = tete.offsetHeight + "px";
    const f = o.querySelector(".atlas-feuille");
    if (f) f.style.maxHeight = "100%";
  });
  caler();
  addEventListener("resize", caler);
})();
`;

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "L'autoliquidation",
  surtitre: "Pour mon comptable",
  etapes: [
    { va: "facture", mot: "La facture lue" },
    { va: "ma-tva", mot: "Ma TVA" },
    { va: "suivante", mot: "La suivante" },
    { va: "franchise", mot: "En franchise" },
  ],
  etats: [
    { nom: "facture", corps: lire("1-feuille.json") },
    { nom: "ma-tva", corps: lire("2-ma-tva.json") },
    { nom: "suivante", corps: lire("1-feuille.json") },
    { nom: "franchise", corps: lire("1-feuille.json") },
    { nom: "ma-tva-franchise", etape: "franchise", corps: lire("2-ma-tva.json") },
  ],
  scriptEnPlus: GESTES,
  retouches: (etat) => {
    const MUET = "color: var(--atlas-muted, #8a8578);";
    const CARTE = "background-color: var(--atlas-card, #faf9f5);";
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    const parTexte = (racine, selecteur, texte) => [...racine.querySelectorAll(selecteur)].find((e) => e.textContent.trim() === texte);

    // ─── La feuille de l'achat ───────────────────────────────────────────
    // La même feuille deux fois : la facture où « Autoliquidation » est lu, et
    // la suivante du même fournisseur, allumée parce que la dernière l'était.
    // `franchise` : l'artisan en franchise la paie sans pouvoir la déduire
    // (BOI-TVA-DECLA-10-10-20 § 140 et § 537, confiance moyenne) ; « elle ne
    // coûte rien » serait faux pour lui, la planche le disait le 29 novembre.
    const feuille = (f, lu, franchise = false) => {
    // Allumé, la date est celle du paiement : c'est ce jour-là que la TVA se compte.
    const date = parTexte(f, "label > span", "Date");
    date.replaceChildren(html('<span data-si-auto>Payée le</span>'), html('<span data-si-pas-auto hidden>Date</span>'));
    const quoi = f.querySelector('[data-atlas="nature-achat"]').parentElement;
    quoi.querySelectorAll("[data-nature]").forEach((b) => (b.dataset.dit = "Dans l'appli : la nature de l'achat change."));
    quoi.after(
      html(`<div class="flex items-center justify-between gap-3 px-[15px] py-[10px]" style="${CARTE}">
        <span class="flex-shrink-0 text-[13px]" style="${MUET}">Autoliquidation</span>
        <button type="button" role="switch" aria-checked="true" aria-label="Autoliquidation" data-atlas="bascule-autoliquidation"
          style="position: relative; height: 32px; width: 52px; flex: none; border-radius: 999px; background-color: var(--atlas-plein, #7d9a6d); transition: background-color .22s cubic-bezier(.22,.61,.36,1);">
          <span aria-hidden="true" style="position: absolute; left: 3px; top: 3px; height: 26px; width: 26px; border-radius: 999px; background-color: var(--atlas-card, #faf9f5); box-shadow: 0 1px 2px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 20%, transparent); transform: translateX(20px); transition: transform .24s cubic-bezier(.34,1.4,.5,1);"></span>
        </button></div>`)
    );
    quoi.nextElementSibling.after(
      html(`<div class="flex items-center justify-between gap-3 px-[15px] py-[10px]" style="${CARTE}" data-si-auto>
        <span class="flex-shrink-0 text-[13px]" style="${MUET}">Son taux</span>
        <span class="flex gap-1.5">
          <button type="button" data-taux-auto="20" class="min-h-10 rounded-full px-[13px] py-2 text-[13.5px]">20 %</button>
          <button type="button" data-taux-auto="5.5" class="min-h-10 rounded-full px-[13px] py-2 text-[13.5px]">5,5 %</button>
        </span></div>`)
    );
    const recup = f.querySelector('[data-atlas="tva-recuperee"]');
    const [mot, valeur] = recup.children;
    mot.replaceChildren(html("<span data-si-auto>TVA autoliquidée</span>"), html("<span data-si-pas-auto hidden>TVA récupérée</span>"));
    valeur.replaceChildren(
      html('<span data-si-auto data-montant-auto style="color: var(--atlas-or, #B98B47); font-family: var(--font-display);">480,00 €</span>'),
      html("<span data-si-pas-auto hidden>Non récupérable</span>")
    );
    recup.parentElement.after(
      html(
        franchise
          ? `<p class="mt-2.5 rounded-xl px-3.5 py-3 text-[12.5px] leading-[1.5]" style="background-color: var(--atlas-carteAmbreFond, #ede3d2); color: var(--atlas-carteAmbreTexte, #806031);" data-si-auto>En franchise, vous la payez sans pouvoir la déduire : elle vous coûte <span data-montant-auto>480,00 €</span>.</p>`
          : `<p class="mt-2.5 rounded-xl px-3.5 py-3 text-[12.5px] leading-[1.5]" style="background-color: var(--atlas-rustTint, #ece9e1); color: var(--atlas-inkSoft, #4a4a44);" data-si-auto>Due et déduite du même montant : elle se déclare, elle ne coûte rien.</p>`
      )
    );
    const bandeau = [...f.querySelectorAll("p")].find((p) => p.textContent.includes("Gardez le papier"));
    bandeau.replaceChildren(
      html(`<span data-si-auto>${lu} Gardez le papier, la photo ne le remplace pas.</span>`),
      html("<span data-si-pas-auto hidden>Gardez le papier, la photo ne le remplace pas.</span>")
    );
    f.querySelectorAll("label").forEach((l) => (l.dataset.dit = "Dans l'appli : le champ s'écrit."));
    const ajouter = f.querySelector('[data-atlas="ajouter-aux-achats"]');
    // En franchise, Ma TVA la dit due et ne la déduit pas : la planche
    // montrait 480 € des deux côtés, sa remarque du 30 novembre 2026.
    ajouter.dataset.va = franchise ? "ma-tva-franchise" : "ma-tva";
    ajouter.dataset.dit = franchise ? "L'achat est rangé : la TVA autoliquidée est due, et ne se déduit pas." : "L'achat est rangé : la TVA autoliquidée compte des deux côtés.";
    const annuler = parTexte(f, "button", "Annuler");
    if (annuler) annuler.dataset.dit = "Dans l'appli : la feuille se ferme, rien n'est rangé.";
    };
    feuille(etat("facture"), "« Autoliquidation » lu sur la facture.");
    feuille(etat("suivante"), "Autoliquidée sur sa dernière facture : vérifiez que celle-ci porte la mention.");
    feuille(etat("franchise"), "« Autoliquidation » lu sur la facture.", true);

    // ─── Ma TVA ──────────────────────────────────────────────────────────
    const maTva = (m, franchise) => {
    const remplacerMontant = (repere, texte) => {
      const ligne = m.querySelector(`[data-atlas="${repere}"]`);
      const span = [...ligne.querySelectorAll("span")].find((s) => s.textContent.includes("0,00"));
      const dernier = [...span.childNodes].reverse().find((n) => n.nodeType === 3 && n.textContent.includes("0,00"));
      dernier.textContent = dernier.textContent.replace("0,00", texte);
      return ligne;
    };
    const collectee = remplacerMontant("montant-collectee", "480,00");
    collectee.after(
      html(`<p class="-mt-1 pb-1 text-[13.5px]" style="color: var(--atlas-inkSoft, #4a4a44);" data-si-auto>Dont <span data-montant-auto>480,00 €</span> autoliquidée, sur une base de 2&nbsp;400,00&nbsp;€.</p>`)
    );
    // Déduite au même montant ; en franchise, rien ne se déduit et elle reste à payer.
    if (franchise) remplacerMontant("montant-reste", "480,00").querySelectorAll("span").forEach((x) => { if (x.textContent.includes("480,00")) x.dataset.montantAuto = ""; });
    else remplacerMontant("montant-deductible", "480,00");
    // La TVA autoliquidée est due : elle se range avec la TVA collectée, au jour du paiement.
    const vide = parTexte(m, "p", "Aucun règlement reçu sur cette période.");
    const paire = (quoi, combien, couleur) =>
      `<p class="mt-[7px] flex items-baseline justify-between gap-2.5 text-[15px]"><span style="${MUET}">${quoi}</span><span class="whitespace-nowrap text-[17px]" style="color:${couleur};font-family:var(--font-display);font-variant-numeric:tabular-nums">${combien}</span></p>`;
    vide.replaceWith(
      html(`<ul class="mt-2 flex flex-col"><li class="py-3" style="border-top:1px solid var(--atlas-lineSoft, rgba(28,28,26,0.07))">
        <p class="truncate text-[18px]" style="color:var(--atlas-ink, #1c1c1a);font-family:var(--font-display)">TERRASSEMENT MARTIN</p>
        <p class="mt-0.5 text-[14px]" style="color:var(--atlas-inkSoft, #4a4a44)">Autoliquidation, payée le 29 novembre.</p>
        ${paire("Facture reçue", "2 400,00 € HT", "var(--atlas-ink, #1c1c1a)")}
        ${paire("TVA due", '<span data-montant-auto>480,00 €</span>', "var(--atlas-carteBleuTexte, #35608d)")}
      </li><li class="flex items-baseline justify-end gap-3.5 pt-3" style="border-top:1px solid var(--atlas-line, rgba(28,28,26,0.12))"><span class="text-[13px] font-bold uppercase tracking-[0.1em]" style="color:var(--atlas-ink, #1c1c1a)">Total collectée</span><span class="whitespace-nowrap text-[21px] font-bold" style="color:var(--atlas-or, #B98B47);font-family:var(--font-display);font-variant-numeric:tabular-nums" data-montant-auto>480,00 €</span></li></ul>`)
    );
    const achat = m.querySelector('[data-atlas="ligne-achat"]');
    const [, quand] = achat.querySelectorAll("p");
    quand.textContent = "Payée le 29 novembre. Autre, autoliquidée.";
    const montant = [...achat.querySelectorAll("span")].find((s) => s.textContent.includes("TTC"));
    montant.textContent = "2 400,00 € HT";
    const nonComptee = achat.querySelector('[data-atlas="tva-non-comptee"]');
    nonComptee.replaceWith(
      html(
        franchise
          ? paire("TVA autoliquidée, non déductible", '<span data-montant-auto>480,00 €</span>', "var(--atlas-muted, #8a8578)")
          : paire("TVA autoliquidée", '<span data-montant-auto>480,00 €</span>', "var(--atlas-carteVertTexte, #506f44)")
      )
    );
    if (!franchise) {
      const total = m.querySelector('[data-atlas="total-deductible"]').lastElementChild;
      total.textContent = "480,00 €";
      total.dataset.montantAuto = "";
    }
    m.querySelectorAll('button[aria-label^="Copier"]').forEach((b) => (b.dataset.dit = "Dans l'appli : le montant se copie, pour votre déclaration."));
    m.querySelectorAll("a, button").forEach((b) => {
      if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim() + " ».";
    });
    };
    maTva(etat("ma-tva"), false);
    maTva(etat("ma-tva-franchise"), true);
  },
  sortie: SORTIE,
});
