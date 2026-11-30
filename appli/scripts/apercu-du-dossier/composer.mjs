// Compose la planche de l'aperçu du dossier (`appli/soignee/apercu-du-dossier.html`)
// sur les VRAIS écrans figés par `figer.mjs` : la feuille « Arrêter mon dossier
// ici » de Pour mon comptable, puis la visionneuse de Cause. Seul change ce qui
// est proposé : le bouton de la feuille devient « Voir le dossier » (à la même
// place), et la visionneuse montre le dossier composé SANS être rangé, avec
// « Arrêter et ranger » sous le pouce et « Corriger » pour revenir. Usage :
//   node appli/scripts/apercu-du-dossier/composer.mjs <dossier de figer.mjs> <dossier des pages png> <sortie.html>
//
// Les pages sont celles d'un vrai dossier, composé par `composerDossierComptable`
// sur des lignes d'exemple (le relevé de démonstration de ce poste est vide).
// Sa demande du 30 novembre 2026 : *« ça serait bien de pouvoir voir le
// document comptable avant de l'arrêter et de l'envoyer au comptable, car s'il
// y a une erreur, comment on la corrige ? »*
import { readFileSync, readdirSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, PAGES, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}`, "utf8"));
const pages = readdirSync(PAGES)
  .filter((f) => /^page-\d+\.png$/.test(f))
  .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]))
  .map((f) => `data:image/png;base64,${readFileSync(`${PAGES}/${f}`).toString("base64")}`);

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Voir le dossier avant de l'arrêter",
  surtitre: "Pour mon comptable",
  etapes: [
    { va: "feuille", mot: "Arrêter mon dossier" },
    { va: "apercu", mot: "L'aperçu" },
  ],
  etats: [
    { nom: "feuille", corps: lire("1-feuille.json") },
    { nom: "apercu", corps: lire("2-visionneuse.json") },
  ],
  retouches: (etat, { pages }) => {
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    const OEIL = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="flex-none"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"></path><circle cx="12" cy="12" r="3"></circle></svg>';

    // ─── La feuille : le même bouton, à la même place, qui mène à l'aperçu ───
    const f = etat("feuille");
    const ranger = f.querySelector('[data-atlas="arreter-et-ranger"]');
    ranger.innerHTML = `${OEIL}Voir le dossier`;
    ranger.dataset.va = "apercu";
    ranger.dataset.dit = "Le dossier se compose pour que vous le relisiez. Rien n'est encore rangé.";
    const annuler = [...f.querySelectorAll("button")].find((b) => b.textContent.trim() === "Annuler");
    annuler.dataset.dit = "Dans l'appli : la feuille se referme, rien n'est rangé.";
    f.querySelectorAll("a, button, label").forEach((b) => {
      if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) + " ».";
    });

    // ─── L'aperçu : la visionneuse de Cause, le dossier dedans, rien de rangé ───
    const a = etat("apercu");
    a.querySelector("h1").textContent = "Du 1ᵉʳ au 30 novembre";
    const pile = a.querySelector('[data-atlas="page-pdf"]').closest(".flex.flex-col");
    pile.replaceChildren(...pages.map((src, i) => html(`<img src="${src}" alt="Page ${i + 1} sur ${pages.length}" data-atlas="page-pdf" style="width:100%;height:auto;display:block;background:#fff">`)));
    // La capsule flottante de la visionneuse, recopiée de `VisionneusePdf.tsx`
    // (« action-saut-de-page ») : un plein et un cerclé côte à côte, posés
    // au-dessus des onglets. Sa direction, et non la barre des réglages.
    const bas = html(`<div class="atlas-colonne-fixe z-[19] px-4" style="bottom:calc(var(--atlas-barre) + 12px)">
      <div class="flex items-center gap-1.5 rounded-full p-2" style="background:var(--atlas-card, #faf9f5);box-shadow:0 6px 24px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 22%, transparent), 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12))">
        <button type="button" class="atlas-plein min-h-12 min-w-0 flex-[1.3] rounded-full px-2 text-[15px] font-semibold leading-tight" style="background-color:var(--atlas-plein, #7d9a6d);color:var(--atlas-card, #faf9f5)" data-atlas="arreter-et-ranger" data-dit="Rangé : le dossier part dans Mes dossiers tel que vous venez de le voir, et ne change plus.">Arrêter et ranger</button>
        <button type="button" class="min-h-12 min-w-0 flex-1 rounded-full px-2 text-[15px] font-semibold leading-tight" style="color:var(--atlas-ink, #1c1c1a);box-shadow:inset 0 0 0 1.5px var(--atlas-line, rgba(28,28,26,0.12))" data-va="feuille" data-dit="Retour au Check up : corrigez la ligne, puis revoyez le dossier.">Corriger</button>
      </div>
    </div>`);
    a.querySelector("main > div > div").append(html('<div aria-hidden="true" style="height:96px"></div>'), bas);
    const retour = a.querySelector('a[aria-label="Retour"]');
    retour.dataset.va = "feuille";
    a.querySelectorAll("a, button").forEach((b) => {
      if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) + " ».";
    });
  },
  donnees: { pages },
  sortie: SORTIE,
});
