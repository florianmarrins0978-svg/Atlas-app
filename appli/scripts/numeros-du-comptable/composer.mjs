// Compose la planche « Les numéros de votre comptable »
// (`appli/soignee/numeros-du-comptable.html`) sur le VRAI écran « Numéros de
// compte » des Réglages, figé par `figer.mts`. Seul s'ajoute ce qui est
// proposé : reprendre les numéros du FEC du comptable. Usage :
//   node appli/scripts/numeros-du-comptable/composer.mjs <dossier de figer.mts> <sortie.html>
//
// La règle proposée, et pourquoi elle ne devine rien : une catégorie prend le
// compte de son fichier quand il n'y en a qu'UN sous la racine que Cause
// propose (6061 devient 60610000) ; deux comptes sous la même racine, et
// l'artisan choisit ; aucun, et le numéro de Cause reste. Le nom du compte
// aide à choisir, il ne choisit jamais.
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}`, "utf8"));
const ecran = lire("1-comptes.json");

// Le FEC d'exemple d'un cabinet : ses comptes à huit chiffres.
const REPRIS = [
  ["materiaux", "Matériaux et plants", "601", "60100000", "Achats de matières et fournitures"],
  ["outillage", "Petit outillage, petites fournitures", "6063", "60630000", "Fournitures d'entretien et petit équipement"],
  ["vetements", "Vêtements de travail, protection", "6063", "60630000", "Fournitures d'entretien et petit équipement"],
  ["soustraitance", "Sous-traitance", "604", "60400000", "Achats d'études et prestations"],
  ["location", "Location de matériel", "6135", "61350000", "Locations mobilières"],
  ["logiciels", "Logiciels et abonnements", "6135", "61350000", "Locations mobilières"],
  ["assurances", "Assurances", "616", "61600000", "Primes d'assurances"],
  ["telephone", "Téléphone, internet, timbres", "626", "62600000", "Frais postaux et de télécommunications"],
  ["honoraires", "Honoraires", "6226", "62260000", "Honoraires"],
  ["frais", "Frais de banque", "627", "62700000", "Services bancaires"],
  ["cotisationsPatron", "Vos cotisations à vous", "646", "64600000", "Cotisations sociales de l'exploitant"],
  ["prelevement", "Prélèvement personnel", "108", "10800000", "Compte de l'exploitant"],
  ["apport", "Apport personnel", "108", "10800000", "Compte de l'exploitant"],
  ["ventes", "Ventes, travaux et prestations", "706", "70600000", "Prestations de services"],
  ["clients", "Clients", "411", "41100000", "Clients"],
  ["fournisseurs", "Fournisseurs", "401", "40100000", "Fournisseurs"],
  ["banque", "Banque", "512", "51210000", "Crédit Agricole"],
  ["tvaCollectee", "TVA due", "44571", "44571000", "TVA collectée"],
  ["tvaDeductible", "TVA déductible", "44566", "44566000", "TVA déductible sur autres biens et services"],
];
const A_CHOISIR = [
  ["carburant", "Carburant", "6061"],
  ["energie", "Électricité, eau, gaz", "6061"],
];
const CHOIX = [
  ["60610000", "Carburants"],
  ["60611000", "Eau, électricité"],
];

const GESTES = `
(() => {
  const choix = {};
  const dire = (t) => { const d = document.querySelector(".planche-dit"); d.textContent = t; d.classList.add("visible"); clearTimeout(dire.m); dire.m = setTimeout(() => d.classList.remove("visible"), 3200); };
  const peindre = () => {
    document.querySelectorAll("[data-choix-de]").forEach((b) => {
      const oui = choix[b.dataset.choixDe] === b.dataset.numero;
      b.setAttribute("aria-pressed", String(oui));
      b.style.backgroundColor = oui ? "var(--atlas-ink, #1c1c1a)" : "";
      b.style.color = oui ? "var(--atlas-cream, #f5f3ee)" : "var(--atlas-inkSoft, #4a4a44)";
      b.style.border = "1px solid " + (oui ? "var(--atlas-ink, #1c1c1a)" : "var(--atlas-line, rgba(28,28,26,0.12))");
    });
    document.querySelectorAll("[data-numero-choisi]").forEach((s) => { s.textContent = choix[s.dataset.numeroChoisi] || "6061"; });
  };
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-choix-de]");
    if (b) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      choix[b.dataset.choixDe] = b.dataset.numero;
      dire(b.dataset.numero + " : " + b.dataset.intitule + ".");
      peindre();
      return;
    }
    const prendre = ev.target.closest('[data-atlas="prendre-les-numeros"]');
    if (prendre && !(choix.carburant && choix.energie)) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      dire("Choisissez d'abord le compte du carburant et celui de l'électricité.");
    }
  }, true);
  peindre();
})();
`;

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "Les numéros de votre comptable",
  surtitre: "Pour mon comptable",
  etapes: [
    { va: "comptes", mot: "Les numéros" },
    { va: "lu", mot: "Son fichier lu" },
    { va: "pris", mot: "Repris" },
  ],
  etats: [
    { nom: "comptes", corps: ecran },
    { nom: "lu", corps: lire("2-feuille.json") },
    { nom: "pris", corps: ecran },
  ],
  scriptEnPlus: GESTES,
  donnees: { REPRIS, A_CHOISIR, CHOIX },
  retouches: (etat, { REPRIS, A_CHOISIR, CHOIX }) => {
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
    const DOUX = "color: var(--atlas-inkSoft, #4a4a44);";
    const OR = "color: var(--atlas-orTexte, #8b6835);";
    const dire = (racine) =>
      racine.querySelectorAll("a, button").forEach((b) => {
        if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) + " ».";
      });

    // ─── L'écran : la porte vers le fichier du comptable ──────────────────
    const c = etat("comptes");
    c.querySelector('[data-atlas="comptes-situation"]').after(
      html(`<button type="button" data-va="lu" data-dit="Dans l'appli : vous choisissez son fichier, Cause le lit dans le téléphone." class="mx-[22px] mt-4 flex w-[calc(100%-44px)] items-center gap-3.5 rounded-[6px] px-[18px] py-4 text-left" style="background-color: var(--atlas-card, #faf9f5);" data-atlas="reprendre-du-comptable">
        <span aria-hidden="true" class="grid h-10 w-10 flex-none place-items-center rounded-[12px]" style="background-color: var(--atlas-carteAmbreFond, #ede3d2); color: var(--atlas-carteAmbreTexte, #806031);"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.5h7l4 4v13H7z"></path><path d="M14 3.5v4h4M9.5 12.5h6M9.5 16h4"></path></svg></span>
        <span class="min-w-0 flex-1"><span class="block text-[17px] leading-[1.3]" style="font-family: var(--font-display);">Reprendre ceux de mon comptable</span><span class="mt-[5px] block text-[15px] leading-[1.4]" style="${DOUX}">Depuis son FEC, un fichier qu'il sort en un clic.</span></span>
      </button>`)
    );
    dire(c);

    // ─── La feuille : ce que son fichier dit ──────────────────────────────
    const l = etat("lu");
    const feuille = l.querySelector('[data-atlas="feuille-compte"]');
    const rang = (nom, sous, numero, premier) =>
      `<li class="flex items-center gap-3 py-2.5"${premier ? "" : ' style="box-shadow: inset 0 1px 0 var(--atlas-line, rgba(28,28,26,0.12));"'}><span class="min-w-0 flex-1"><span class="block text-[16px] leading-[1.3]" style="font-family: var(--font-display);">${nom}</span><span class="mt-0.5 block text-[13.5px]" style="${DOUX}">${sous}</span></span><span class="flex-none text-[16px] font-bold tabular-nums" style="${OR}">${numero}</span></li>`;
    const pastille = (cle, [numero, intitule]) =>
      `<button type="button" data-choix-de="${cle}" data-numero="${numero}" data-intitule="${intitule}" aria-pressed="false" class="min-h-10 rounded-full px-[13px] py-2 text-left text-[13.5px] leading-[1.3]"><b class="tabular-nums">${numero}</b> ${intitule}</button>`;
    feuille.innerHTML = `
      <h2 class="text-[26px] leading-[1.15]" style="font-family: var(--font-display);">Le FEC de votre comptable</h2>
      <p class="mt-2 text-[15px] leading-[1.45]" style="${DOUX}">${REPRIS.length} numéros repris, ${A_CHOISIR.length} à choisir. Les autres restent ceux de Cause : son fichier ne les emploie pas.</p>
      <p class="mt-5 text-[13px] font-semibold uppercase tracking-[0.12em]" style="color: var(--atlas-or, #B98B47);">À choisir</p>
      ${A_CHOISIR.map(([cle, nom, racine]) => `<div class="mt-2 rounded-lg px-4 py-3" style="background-color: var(--atlas-card, #faf9f5);"><p class="text-[16px]" style="font-family: var(--font-display);">${nom}</p><p class="mt-0.5 text-[13.5px]" style="${DOUX}">Deux comptes sous ${racine} dans son fichier.</p><div class="mt-2.5 flex flex-col gap-1.5">${CHOIX.map((x) => pastille(cle, x)).join("")}</div></div>`).join("")}
      <p class="mt-5 text-[13px] font-semibold uppercase tracking-[0.12em]" style="color: var(--atlas-or, #B98B47);">Repris</p>
      <ul class="mt-1 rounded-lg px-4" style="background-color: var(--atlas-card, #faf9f5);">${REPRIS.map(([, nom, , numero, intitule], i) => rang(nom, intitule, numero, i === 0)).join("")}</ul>
      <div class="mt-5 grid gap-1">
        <button type="button" data-atlas="prendre-les-numeros" data-va="pris" data-dit="Repris : le PDF, l'Excel et le FEC les emploient." class="flex w-full items-center justify-center gap-2 px-9 py-[13px] text-[17px] atlas-plein" style="border-radius: 9999px; font-family: var(--font-display); background-color: var(--atlas-plein, #7d9a6d); color: var(--atlas-card, #faf9f5);">Prendre ces numéros</button>
        <button type="button" data-va="comptes" data-dit="Rien ne change : les numéros restent ceux de Cause." class="min-h-[48px] text-[15.5px] font-semibold" style="${OR}">Garder ceux de Cause</button>
      </div>`;
    dire(l);

    // ─── L'écran après : chaque numéro changé dit celui que Cause proposait ─
    const p = etat("pris");
    const changer = (cle, propose, numero, choisi) => {
      const ligne = p.querySelector(`[data-atlas="compte-${cle}"]`);
      const num = ligne.querySelector('[data-atlas="numero-du-compte"]');
      num.textContent = numero;
      if (choisi) num.dataset.numeroChoisi = cle;
      ligne.querySelector(".min-w-0.flex-1").append(html(`<span class="mt-0.5 block text-[14px]" style="${DOUX}">Proposé : ${propose}</span>`));
    };
    for (const [cle, , propose, numero] of REPRIS) changer(cle, propose, numero, false);
    for (const [cle, , racine] of A_CHOISIR) changer(cle, racine, racine, true);
    const n = REPRIS.length + A_CHOISIR.length;
    const situation = p.querySelector('[data-atlas="comptes-situation"]');
    situation.textContent = `${n} numéros changés, repris dans le PDF, l'Excel et le FEC.`;
    situation.after(html(`<p class="mx-[22px] mt-3 text-[15px] font-semibold" style="color: var(--atlas-ink, #1c1c1a);" role="status" data-atlas="comptes-dit">Repris du FEC de votre comptable.</p>`));
    const paquets = p.querySelectorAll('[data-atlas^="comptes-"]');
    paquets[paquets.length - 1].after(
      html(`<div class="mx-[22px] mt-6"><button type="button" data-va="comptes" data-dit="Dans l'appli : les numéros que Cause propose reviennent." class="min-h-[48px] text-[15.5px] font-semibold" style="${OR}" data-atlas="rendre-les-numeros">Revenir aux numéros proposés</button></div>`)
    );
    dire(p);
  },
  sortie: SORTIE,
});
