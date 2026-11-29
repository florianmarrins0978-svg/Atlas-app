// Compose la planche du journal des paiements (`appli/soignee/journal-des-paiements.html`)
// sur les VRAIS écrans figés par `figer.mts` : la carte d'une facture en
// attente dans Ma TVA, la saisie d'une partie, l'acompte, l'acompte retiré,
// puis Mes données. Usage :
//   node appli/scripts/journal-des-paiements/composer.mjs <dossier de figer.mts> <sortie.html>
//
// Ce qui est proposé, et pourquoi (docs/coins-du-ticket-et-fec.md, section 6) :
// un logiciel qui note les paiements de particuliers doit les rendre
// inaltérables (BOI-TVA-DECLA-30-10-30) ; une correction s'écrit EN PLUS,
// jamais à la place. Le point 1 se joue pour de vrai, autant de fois qu'il
// veut : noter, retirer, remettre, et rien ne disparaît.
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}`, "utf8"));
const donnees = lire("6-donnees.json");

// Le journal se joue dans la page : chaque geste ajoute une ligne, aucune ne part.
const GESTES = `
(() => {
  let journal = [];
  let minute = 12;
  const heure = () => { const m = minute++; return "10 h " + String(m).padStart(2, "0"); };
  const etats = [...document.querySelectorAll("[data-planche]")];
  const etapes = [...document.querySelectorAll(".planche-etapes button")];
  const dit = document.querySelector(".planche-dit");
  const dire = (t) => { dit.textContent = t; dit.classList.add("visible"); clearTimeout(dire.m); dire.m = setTimeout(() => dit.classList.remove("visible"), 3400); };
  // Changer d'état SANS remonter en haut : la carte est au milieu de l'écran.
  const aller = (nom) => {
    etats.forEach((e) => (e.hidden = e.dataset.planche !== nom));
    const cible = etats.find((e) => e.dataset.planche === nom);
    etapes.forEach((b) => b.setAttribute("aria-current", String(b.dataset.va === nom || b.dataset.va === cible.dataset.etape)));
  };
  const MOTS = { note: "Noté", retire: "Retiré", remis: "Remis" };
  const peindre = () => document.querySelectorAll("[data-historique]").forEach((h) => {
    h.hidden = journal.length < 2;
    h.innerHTML = journal.map((e) => '<li>' + MOTS[e.quoi] + " le 29/11 à " + e.heure + (e.quoi === "note" ? ", 500,00 € en espèces." : ".") + "</li>").join("");
  });
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-geste]");
    if (!b) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const g = b.dataset.geste;
    if (g === "partie") { aller("saisie"); return; }
    if (g === "enregistrer") { journal = [{ quoi: "note", heure: heure() }]; aller("acompte"); peindre(); dire("L'acompte est noté, avec son heure."); return; }
    if (g === "retirer") { journal.push({ quoi: "retire", heure: heure() }); aller("retire"); peindre(); dire("Retiré : la ligne reste, et le retrait s'écrit dessous."); return; }
    if (g === "remettre") { journal.push({ quoi: "remis", heure: heure() }); aller("acompte"); peindre(); dire("Remis : le retrait reste écrit. Rien ne s'efface."); return; }
  }, true);
  peindre();
})();
`;

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8") + "\n" + readFileSync(`${S}/css-donnees.txt`, "utf8"),
  titre: "Rien ne s'efface",
  surtitre: "Les paiements",
  etapes: [
    { va: "attente", mot: "La facture" },
    { va: "donnees", mot: "Mes données" },
    { va: "touche", mot: "S'il était touché" },
    { va: "attestation", mot: "L'attestation" },
  ],
  etats: [
    { nom: "attente", corps: lire("1-attente.json") },
    { nom: "saisie", etape: "attente", corps: lire("2-saisie.json") },
    { nom: "acompte", etape: "attente", corps: lire("3-acompte.json") },
    { nom: "retire", etape: "attente", corps: lire("4-retire.json") },
    { nom: "donnees", corps: donnees },
    { nom: "touche", corps: donnees },
    { nom: "attestation", corps: donnees },
    { nom: "signee", etape: "attestation", corps: donnees },
  ],
  scriptEnPlus: GESTES,
  retouches: (etat) => {
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    const carteDe = (e) => [...e.querySelectorAll("li")].find((li) => li.querySelector('[data-atlas="noter-un-reglement"]') && li.textContent.includes("M. Lefèvre"));
    const HISTORIQUE =
      '<ol data-historique hidden class="mt-1.5 flex flex-col gap-1 pl-3 text-[13.5px] leading-[1.4] tabular-nums" style="border-left: 2px solid var(--atlas-line, rgba(28,28,26,0.12)); color: var(--atlas-muted, #8a8578);"></ol>';

    // ─── Ma TVA : la carte de M. Lefèvre ──────────────────────────────────
    for (const nom of ["attente", "saisie", "acompte", "retire"]) {
      const e = etat(nom);
      const carte = carteDe(e);
      const partie = carte.querySelector('[data-atlas="noter-un-reglement"]');
      if (nom === "attente") partie.dataset.geste = "partie";
      else partie.dataset.dit = "Dans la planche, la saisie est derrière vous.";
      carte.querySelector('[data-atlas="solder-la-facture"]').dataset.dit = "Dans l'appli : la facture est soldée. Ce paiement-là aussi resterait au journal.";
      // Les autres gestes de l'écran disent ce qu'ils font, sans quitter la planche.
      e.querySelectorAll("a, button, select").forEach((b) => {
        if (!b.dataset.geste && !b.dataset.dit && !b.dataset.va) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) + " ».";
      });
    }
    const saisie = carteDe(etat("saisie"));
    const enregistrer = [...saisie.querySelectorAll("button")].find((b) => b.textContent.includes("Enregistrer ce règlement"));
    enregistrer.dataset.geste = "enregistrer";
    delete enregistrer.dataset.dit;
    const montant = saisie.querySelector('input[aria-label="Montant reçu, en euros"]');
    montant.setAttribute("readonly", "");
    montant.parentElement.dataset.dit = "Dans la planche, 500 € ; dans l'appli, le montant que vous tapez.";

    const acompte = carteDe(etat("acompte"));
    const croix = acompte.querySelector('button[aria-label^="Retirer le règlement"]');
    croix.dataset.geste = "retirer";
    delete croix.dataset.dit;
    acompte.querySelector("ul").after(html(HISTORIQUE));

    const retire = carteDe(etat("retire"));
    const remettre = retire.querySelector('[data-atlas="remettre-le-reglement"]');
    remettre.dataset.geste = "remettre";
    delete remettre.dataset.dit;
    retire.querySelector("ul").after(html(HISTORIQUE));

    // ─── Mes données : les paiements ──────────────────────────────────────
    const ICONE = {
      bouclier: '<path d="M12 3.5l7 3v5.2c0 4.3-2.9 7.6-7 8.8-4.1-1.2-7-4.5-7-8.8V6.5z"></path><path d="M8.8 12.2l2.2 2.2 4.2-4.4"></path>',
      alerte: '<path d="M12 3.5l7 3v5.2c0 4.3-2.9 7.6-7 8.8-4.1-1.2-7-4.5-7-8.8V6.5z"></path><path d="M12 8.5v4.5M12 16.2v.3"></path>',
      boite: '<path d="M12 3.5l8 4.2v8.6l-8 4.2-8-4.2V7.7z"></path><path d="M4 7.7l8 4.3 8-4.3M12 12v8.5"></path>',
      page: '<path d="M7 3.5h7l4 4v13H7z"></path><path d="M14 3.5v4h4M9.5 12.5h6M9.5 16h4"></path>',
    };
    const svg = (n) => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" style="flex:none">${ICONE[n]}</svg>`;
    const titre2 = (t) => `<h2 class="mb-2.5 text-[13px] font-semibold uppercase" style="color:var(--atlas-or, #B98B47);letter-spacing:0.12em;font-family:var(--font-body);font-weight:600">${t}</h2>`;
    const carte = (icone, fond, encre, titre, sous, attrs = "") =>
      `<div class="mt-2.5 flex items-center gap-3.5 rounded-[6px] px-[18px] py-4" style="background-color:${fond}" ${attrs}><span aria-hidden="true" class="grid h-10 w-10 flex-none place-items-center rounded-[12px]" style="background-color:${encre[0]};color:${encre[1]}">${svg(icone)}</span><span class="min-w-0 flex-1"><span class="block text-[17px] leading-[1.3]" style="font-family:var(--font-display)">${titre}</span><span class="mt-[5px] block text-[15px] leading-[1.4]" style="color:var(--atlas-inkSoft, #4a4a44)">${sous}</span></span></div>`;
    const CARTE = "var(--atlas-card, #faf9f5)";
    const VERT = ["var(--atlas-carteVertFond, #e1e8da)", "var(--atlas-carteVertTexte, #506f44)"];
    const ROUGE = ["var(--atlas-carteRougeFond, #edded9)", "var(--atlas-carteRougeTexte, #9c3b2e)"];
    const intacts = carte("bouclier", CARTE, VERT, "Paiements intacts", "Vérifiés ce matin.",
      `data-dit="Chaque paiement porte une empreinte liée à la précédente. Une seule modifiée hors de Cause, et la chaîne casse."`);
    const touches = `<div class="mt-2.5 rounded-[6px] px-[18px] py-4" style="background-color:var(--atlas-carteRougeFond, #edded9)" data-dit="Dans l'appli : le paiement d'origine reste lisible, et nous sommes prévenus."><span class="flex items-center gap-3.5"><span aria-hidden="true" class="grid h-10 w-10 flex-none place-items-center rounded-[12px]" style="background-color:var(--atlas-card, #faf9f5);color:var(--atlas-carteRougeTexte, #9c3b2e)">${svg("alerte")}</span><span class="block text-[17px] font-semibold leading-[1.3]" style="color:var(--atlas-carteRougeTexte, #9c3b2e)">Un paiement a été touché</span></span><span class="mt-2.5 block text-[15px] leading-[1.45]" style="color:var(--atlas-ink, #1c1c1a)">Hors de Cause : l'acompte de M. Lefèvre du 29/11, 500,00 € devenu 300,00 €. Nous sommes prévenus.</span></div>`;
    const archive = carte("boite", CARTE, VERT, "Archive 2026", "Les paiements de l'année et leur notice. À garder six ans.",
      `data-dit="Dans l'appli : paiements-2026.zip se télécharge, un tableur et sa notice. Il se prépare tout seul chaque 1er janvier."`);
    const attestation = carte("page", CARTE, ["var(--atlas-carteAmbreFond, #ede3d2)", "var(--atlas-carteAmbreTexte, #806031)"], "Attestation de caisse", "À montrer en cas de contrôle des impôts.",
      `data-va="attestation"`);
    for (const nom of ["donnees", "touche"]) {
      const e = etat(nom);
      const section = e.querySelector("section");
      section.after(html(`<section class="mx-[22px] mt-7">${titre2("Les paiements")}${nom === "touche" ? touches : intacts}${archive}${attestation}</section>`));
      e.querySelectorAll("a, button").forEach((b) => {
        if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) + " ».";
      });
    }

    // ─── L'attestation, un écran neuf, dans le moule de Mes données ───────
    for (const nom of ["attestation", "signee"]) {
      const e = etat(nom);
      e.querySelector("h1").textContent = "Attestation de caisse";
      const section = e.querySelector("section");
      const signee = nom === "signee";
      section.replaceWith(
        html(`<div>
          <section class="mx-[22px] mt-7">${titre2("Ce que Cause atteste")}
            <div class="rounded-[6px] px-[18px] py-4" style="background-color:${CARTE}">
              <p class="text-[15.5px] leading-[1.5]" style="color:var(--atlas-ink, #1c1c1a)">Les paiements que vous notez ne s'effacent pas et ne se modifient pas sans trace. Ils sont gardés six ans et archivés chaque année.</p>
              <p class="mt-3 text-[14.5px] leading-[1.45]" style="color:var(--atlas-inkSoft, #4a4a44)">Signé par Florian Martins, éditeur de Cause, pour la version 2026.12.</p>
            </div>
          </section>
          <section class="mx-[22px] mt-7">${titre2("Votre partie")}
            <div class="rounded-[6px] px-[18px] py-4" style="background-color:${CARTE}">
              <p class="text-[15.5px] leading-[1.5]" style="color:var(--atlas-ink, #1c1c1a)">Atelier Démo utilise Cause pour ses clients particuliers depuis le 17/11/2026.</p>
              <p class="mt-3 text-[14.5px] font-semibold leading-[1.45]" style="color:${signee ? "var(--atlas-carteVertTexte, #506f44)" : "var(--atlas-inkSoft, #4a4a44)"}">${signee ? "Signé le 29/11/2026." : "À signer."}</p>
            </div>
          </section>
          <div class="mx-[22px] mt-3 rounded-[6px] px-4 py-[13px] text-[14.5px] leading-[1.45]" style="background-color:var(--atlas-carteAmbreFond, #ede3d2);color:var(--atlas-carteAmbreTexte, #806031)">Sans elle, l'amende est de 7 500 €.</div>
        </div>`)
      );
      e.querySelector('[data-atlas="vers-fermer-mon-compte"]')?.parentElement.remove();
      const bas = e.querySelector('[data-atlas="telecharger-mes-donnees"]');
      bas.removeAttribute("href");
      bas.removeAttribute("download");
      bas.lastChild.textContent = signee ? "Télécharger l'attestation" : "Signer";
      // Signer prend une plume ; seul le téléchargement garde sa flèche.
      if (!signee) bas.querySelector("svg").innerHTML = '<path d="M4 20h4L19 9l-4-4L4 16z"></path><path d="M13.5 6.5l4 4"></path>';
      if (signee) bas.dataset.dit = "Dans l'appli : le PDF au modèle des impôts, vos deux parties signées.";
      else {
        bas.dataset.va = "signee";
        bas.dataset.dit = "Signé : l'attestation est prête à montrer.";
      }
      const retour = e.querySelector("header button, header a");
      if (retour) { retour.dataset.va = "donnees"; delete retour.dataset.dit; }
      e.querySelectorAll("a, button").forEach((b) => {
        if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) + " ».";
      });
    }
  },
  sortie: SORTIE,
});
