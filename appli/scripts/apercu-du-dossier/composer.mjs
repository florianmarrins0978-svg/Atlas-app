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
    const CADENAS = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="flex-none"><rect x="5" y="10.5" width="14" height="10" rx="2"></rect><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"></path></svg>';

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
    a.querySelector("h1").nextElementSibling.textContent = "Aperçu, rien n'est rangé";
    const pile = a.querySelector('[data-atlas="page-pdf"]').closest(".flex.flex-col");
    pile.replaceChildren(...pages.map((src, i) => html(`<img src="${src}" alt="Page ${i + 1} sur ${pages.length}" data-atlas="page-pdf" style="width:100%;height:auto;display:block;background:#fff">`)));
    pile.parentElement.after(
      html(`<div class="mx-6 mt-4 rounded-[12px] px-4 py-[13px] text-[14.5px] leading-[1.45]" style="background-color:var(--atlas-carteAmbreFond, #ede3d2);color:var(--atlas-carteAmbreTexte, #806031)">Une erreur se corrige sur sa ligne, dans le Check up, puis le dossier se revoit.</div>`)
    );
    // La barre du bas de l'appli, recopiée d'`ActionBas` : sa classe et sa
    // place, sous la colonne, au-dessus des onglets.
    const bas = html(`<div class="atlas-colonne-fixe z-10 px-[22px] pb-3 pt-3" style="bottom:var(--atlas-barre);background:linear-gradient(to top, var(--atlas-cream, #f5f3ee) 72%, transparent)">
      <button type="button" class="atlas-plein flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full px-[22px] text-[17px] font-semibold" style="background-color:var(--atlas-plein, #7d9a6d);color:var(--atlas-card, #faf9f5)" data-atlas="arreter-et-ranger" data-dit="Rangé : le dossier part dans Mes dossiers tel que vous venez de le voir, et ne change plus.">${CADENAS}Arrêter et ranger</button>
      <button type="button" class="mt-1 flex min-h-[48px] w-full items-center justify-center text-[16px] font-semibold" style="color:var(--atlas-orTexte, #8b6835)" data-va="feuille" data-dit="Retour au Check up : corrigez la ligne, puis revoyez le dossier.">Corriger</button>
    </div>`);
    a.querySelector("main > div > div").append(html('<div aria-hidden="true" style="height:150px"></div>'), bas);
    const retour = a.querySelector('a[aria-label="Retour"]');
    retour.dataset.va = "feuille";
    a.querySelectorAll("a, button").forEach((b) => {
      if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) + " ».";
    });
  },
  donnees: { pages },
  sortie: SORTIE,
});
