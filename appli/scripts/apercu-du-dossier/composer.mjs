// Compose la planche de l'aperçu du dossier (`appli/soignee/apercu-du-dossier.html`)
// sur les VRAIS écrans figés par `figer.mjs` : la feuille « Arrêter mon dossier
// ici » de Pour mon comptable, puis la visionneuse de Cause. Seul change ce qui
// est proposé : le bouton de la feuille devient « Voir le dossier » (à la même
// place), et la visionneuse montre le dossier composé SANS être rangé, avec
// « Arrêter et ranger » sous le pouce et « Corriger » pour revenir. Usage :
//   node appli/scripts/apercu-du-dossier/composer.mjs <dossier de figer.mjs> <dossier de exemple.ts> <sortie.html>
//
// Le dossier est TROIS fichiers, et l'aperçu les montre tous, chacun avec sa
// tête : le PDF en pages, l'Excel en classeur à quatre onglets, le FEC en
// texte à colonnes (`exemple.ts`, par le même chemin que le rangement). Sa
// remarque du 1er décembre 2026 : *« ils sont où les autres documents ? Il y
// en avait 3. Et ils ont pas tous la même tête. »* La tête de l'Excel et du
// FEC est celle de sa planche validée `comptable-trois-fichiers.html`.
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
const excel = JSON.parse(readFileSync(`${PAGES}/excel.json`, "utf8"));
const fec = { nom: JSON.parse(readFileSync(`${PAGES}/noms.json`, "utf8")).fec, lignes: readFileSync(`${PAGES}/fec.txt`, "utf8").trim().split("\n").map((l) => l.split("\t")) };
const ONGLETS = excel.feuilles.map((f) => f.nom);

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
    ...ONGLETS.map((o) => ({ nom: `excel-${o}`, etape: "apercu", corps: lire("2-visionneuse.json") })),
    { nom: "fec", etape: "apercu", corps: lire("2-visionneuse.json") },
  ],
  retouches: (etat, { pages, excel, fec, ONGLETS }) => {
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
    ranger.dataset.dit = "Le PDF, l'Excel et le FEC se composent pour que vous les relisiez. Rien n'est encore rangé.";
    const annuler = [...f.querySelectorAll("button")].find((b) => b.textContent.trim() === "Annuler");
    annuler.dataset.dit = "Dans l'appli : la feuille se referme, rien n'est rangé.";
    f.querySelectorAll("a, button, label").forEach((b) => {
      if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) + " ».";
    });

    // ─── L'aperçu : la visionneuse de Cause, les TROIS fichiers, rien de rangé ───
    // La tête de l'Excel et du FEC, reprise de `comptable-trois-fichiers.html`.
    const style = document.createElement("style");
    style.textContent = `
.classeur { display: inline-block; min-width: 100%; background: #fff; font: 400 12px/1.3 "Segoe UI", system-ui, sans-serif; color: #1c1c1a; box-shadow: 0 6px 18px -6px rgba(28,28,26,0.4); }
.classeur-barre { display: flex; align-items: center; gap: 8px; padding: 7px 10px; background: #1f6e43; color: #fff; font-size: 12px; font-weight: 600; white-space: nowrap; }
.classeur-barre svg { width: 16px; height: 16px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.75; }
.grille { border-collapse: collapse; white-space: nowrap; }
.grille th, .grille td { border: 1px solid #d6d6d6; padding: 3px 8px; height: 20px; }
.grille thead th { background: #f0f0f0; font-weight: 400; text-align: center; }
.grille tbody th { background: #f0f0f0; font-weight: 400; text-align: center; min-width: 26px; }
.grille tr.entete td { font-weight: 700; background: #f2f0ea; }
.grille td.n { text-align: right; font-variant-numeric: tabular-nums; }
.grille td.f { color: #1f6e43; }
.grille tr.total td { font-weight: 700; border-top: 2px solid #1c1c1a; }
.feuilles-du-classeur { display: flex; gap: 2px; padding: 0 10px; background: #f0f0f0; border-top: 1px solid #d6d6d6; }
.feuilles-du-classeur button { min-height: 40px; padding: 0 14px; font: inherit; font-size: 12.5px; color: #1c1c1a; background: transparent; border: 0; cursor: pointer; }
.feuilles-du-classeur button[aria-pressed="true"] { background: #fff; color: #1f6e43; font-weight: 700; box-shadow: inset 0 -2px 0 #1f6e43; }
.fichier-texte { display: inline-block; min-width: 100%; background: #fff; box-shadow: 0 6px 18px -6px rgba(28,28,26,0.4); }
.fichier-texte .nom-fichier { display: flex; flex-wrap: wrap; gap: 4px 12px; padding: 7px 10px; background: #ecebe6; font: 600 12px/1.3 system-ui, sans-serif; color: #1c1c1a; }
.fichier-texte .nom-fichier span { font-weight: 400; }
.fec-col { border-collapse: collapse; font: 400 11.5px/1.4 system-ui, sans-serif; white-space: nowrap; color: #1c1c1a; }
.fec-col th, .fec-col td { padding: 4px 9px; border-bottom: 1px solid #efece5; text-align: left; }
.fec-col th { font-weight: 700; border-bottom: 1px solid #1c1c1a; background: #faf9f5; }
.fec-col td.n { text-align: right; font-variant-numeric: tabular-nums; }
.fec-col td.c { color: #8b6835; font-weight: 700; font-variant-numeric: tabular-nums; }
.fec-col tr.debut-ecriture td { border-top: 1px solid #c9c4b8; }
.defile-fichier { overflow-x: auto; -webkit-overflow-scrolling: touch; margin: 0 -16px; padding: 4px 16px 16px; }`;
    document.head.append(style);

    const xml = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const fr = (v) => v.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const jour = (iso) => iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4);
    const valeur = (c) => (c.t === "nombre" || c.t === "formule" ? fr(c.v) : c.t === "date" ? jour(c.v) : c.t === "vide" ? "" : c.v);
    const LETTRES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const classeur = (nomVu) => {
      const f = excel.feuilles.find((x) => x.nom === nomVu);
      const n = f.lignes[0].length;
      return `<div class="classeur"><div class="classeur-barre"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9h17M3.5 14.5h17M9 3.5v17"/></svg>${xml(excel.nom)}</div>` +
        `<table class="grille"><thead><tr><th></th>${LETTRES.slice(0, n).split("").map((l) => `<th>${l}</th>`).join("")}</tr></thead><tbody>` +
        f.lignes.map((r, i) => `<tr class="${i === 0 ? "entete" : r[0] && r[0].v === "Total" ? "total" : ""}"><th>${i + 1}</th>` +
          r.map((c) => `<td class="${c.t === "nombre" || c.t === "formule" ? "n" + (c.t === "formule" ? " f" : "") : ""}">${xml(valeur(c))}</td>`).join("") + "</tr>").join("") +
        `</tbody></table><div class="feuilles-du-classeur" role="group" aria-label="Les onglets">` +
        excel.feuilles.map((o) => `<button type="button" data-va="excel-${o.nom}" aria-pressed="${o.nom === nomVu}">${o.nom}</button>`).join("") + "</div></div>";
    };
    const MONTREES = [0, 2, 3, 4, 5, 8, 10, 11, 12];
    const texteFec = () => {
      const [tete, ...corps] = fec.lignes;
      let avant = null;
      return `<div class="fichier-texte"><div class="nom-fichier">${xml(fec.nom)}<span>${corps.length} lignes, ${tete.length} colonnes</span></div>` +
        `<table class="fec-col"><thead><tr>${MONTREES.map((i) => `<th>${tete[i]}</th>`).join("")}</tr></thead><tbody>` +
        corps.map((r) => {
          const cls = r[2] !== avant ? "debut-ecriture" : "";
          avant = r[2];
          return `<tr class="${cls}">${MONTREES.map((i) => `<td class="${i === 4 ? "c" : i === 11 || i === 12 ? "n" : ""}">${xml(r[i] ?? "")}</td>`).join("")}</tr>`;
        }).join("") + "</tbody></table></div>";
    };

    // Le choix entre les trois, dessiné comme `ChoixEnMots` (Réglages) : une
    // pastille claire sous le mot pris, aux bouts ronds.
    const choix = (pris) => html(`<div role="group" aria-label="Les trois fichiers" class="flex gap-1 rounded-full p-1" style="background-color:color-mix(in srgb, var(--atlas-ink, #1c1c1a) 6%, transparent);margin:4px 0 14px">
      ${[["apercu", "PDF"], ["excel-Ventes", "Excel"], ["fec", "FEC"]].map(([va, mot]) => {
        const oui = va === pris || (va === "excel-Ventes" && pris.startsWith("excel-"));
        return `<button type="button" aria-pressed="${oui}" data-va="${va}" class="min-h-[44px] min-w-0 flex-1 rounded-full px-1.5 text-[15px] font-semibold leading-tight" style="background-color:${oui ? "var(--atlas-card, #faf9f5)" : "transparent"};color:${oui ? "var(--atlas-ink, #1c1c1a)" : "var(--atlas-inkSoft, #4a4a44)"};box-shadow:${oui ? "0 1px 2px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 14%, transparent)" : "none"}">${mot}</button>`;
      }).join("")}
    </div>`);

    for (const nom of ["apercu", ...ONGLETS.map((o) => `excel-${o}`), "fec"]) {
      const a = etat(nom);
      a.querySelector("h1").textContent = "Du 1ᵉʳ au 30 novembre";
      const pile = a.querySelector('[data-atlas="page-pdf"]').closest(".flex.flex-col");
      if (nom === "apercu") {
        pile.replaceChildren(...pages.map((src, i) => html(`<img src="${src}" alt="Page ${i + 1} sur ${pages.length}" data-atlas="page-pdf" style="width:100%;height:auto;display:block;background:#fff">`)));
      } else {
        const d = html(`<div class="defile-fichier"></div>`);
        d.innerHTML = nom === "fec" ? texteFec() : classeur(nom.slice(6));
        pile.replaceChildren(d);
      }
      pile.before(choix(nom));
      // La capsule flottante de la visionneuse, recopiée de `VisionneusePdf.tsx`
      // (« action-saut-de-page ») : un plein et un cerclé côte à côte, posés
      // au-dessus des onglets. Elle range les trois fichiers ensemble.
      const bas = html(`<div class="atlas-colonne-fixe z-[19] px-4" style="bottom:calc(var(--atlas-barre) + 12px)">
        <div class="flex items-center gap-1.5 rounded-full p-2" style="background:var(--atlas-card, #faf9f5);box-shadow:0 6px 24px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 22%, transparent), 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12))">
          <button type="button" class="atlas-plein min-h-12 min-w-0 flex-[1.3] rounded-full px-2 text-[15px] font-semibold leading-tight" style="background-color:var(--atlas-plein, #7d9a6d);color:var(--atlas-card, #faf9f5)" data-atlas="arreter-et-ranger" data-dit="Rangé : le PDF, l'Excel et le FEC partent dans Mes dossiers tels que vous venez de les voir, et ne changent plus.">Arrêter et ranger</button>
          <button type="button" class="min-h-12 min-w-0 flex-1 rounded-full px-2 text-[15px] font-semibold leading-tight" style="color:var(--atlas-ink, #1c1c1a);box-shadow:inset 0 0 0 1.5px var(--atlas-line, rgba(28,28,26,0.12))" data-va="feuille" data-dit="Retour au Check up : corrigez la ligne, puis revoyez le dossier.">Corriger</button>
        </div>
      </div>`);
      a.querySelector("main > div > div").append(html('<div aria-hidden="true" style="height:96px"></div>'), bas);
      const retour = a.querySelector('a[aria-label="Retour"]');
      retour.dataset.va = "feuille";
      a.querySelectorAll("a, button").forEach((b) => {
        if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) + " ».";
      });
    }
  },
  donnees: { pages, excel, fec, ONGLETS },
  sortie: SORTIE,
});
