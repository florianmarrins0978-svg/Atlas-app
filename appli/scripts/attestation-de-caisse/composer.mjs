// Compose la planche de l'attestation de caisse (`appli/soignee/attestation-de-caisse.html`)
// sur le VRAI écran « Mes données », figé par `figer.mjs`. Ce qui s'ajoute :
// les paiements (intacts ou touchés), l'archive de l'année, et l'écran de
// l'attestation, au modèle BOI-LETTRE-000242 (volet 1 l'éditeur, volet 2
// l'artisan). Usage :
//   node appli/scripts/attestation-de-caisse/composer.mjs <dossier de figer.mjs> <sortie.html>
//
// Reprise de la planche « Rien ne s'efface » (`journal-des-paiements.html`),
// SANS l'historique sous la carte : sa remarque du 29 novembre 2026, *« je vois
// pas pourquoi il faudrait garder en mémoire »*, et la réponse retenue, la trace
// en coulisse, pas à l'écran. Chaque phrase dit ce que le code fait depuis le
// 30 novembre (migrations 0202 et 0204), rien de plus : il la signe.
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const donnees = JSON.parse(readFileSync(`${S}/donnees.json`, "utf8"));

await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  titre: "L'attestation de caisse",
  surtitre: "Mes données",
  etapes: [
    { va: "donnees", mot: "Mes données" },
    { va: "touche", mot: "S'il était touché" },
    { va: "attestation", mot: "L'attestation" },
  ],
  etats: [
    { nom: "donnees", corps: donnees },
    { nom: "touche", corps: donnees },
    { nom: "attestation", corps: donnees },
    { nom: "signee", etape: "attestation", corps: donnees },
  ],
  retouches: (etat) => {
    const html = (h) => {
      const t = document.createElement("template");
      t.innerHTML = h.trim();
      return t.content.firstElementChild;
    };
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
    const AMBRE = ["var(--atlas-carteAmbreFond, #ede3d2)", "var(--atlas-carteAmbreTexte, #806031)"];
    const intacts = carte("bouclier", CARTE, VERT, "Paiements intacts", "Vérifiés à l'ouverture de cet écran.",
      `data-dit="Chaque paiement porte une empreinte liée à la précédente. Un seul modifié hors de Cause, et la chaîne casse."`);
    const touches = `<div class="mt-2.5 rounded-[6px] px-[18px] py-4" style="background-color:var(--atlas-carteRougeFond, #edded9)" data-dit="Dans l'appli : le paiement d'origine reste lisible, dans le fichier de vos données."><span class="flex items-center gap-3.5"><span aria-hidden="true" class="grid h-10 w-10 flex-none place-items-center rounded-[12px]" style="background-color:var(--atlas-card, #faf9f5);color:var(--atlas-carteRougeTexte, #9c3b2e)">${svg("alerte")}</span><span class="block text-[17px] font-semibold leading-[1.3]" style="color:var(--atlas-carteRougeTexte, #9c3b2e)">Un paiement a été touché</span></span><span class="mt-2.5 block text-[15px] leading-[1.45]" style="color:var(--atlas-ink, #1c1c1a)">Hors de Cause, le paiement n° 12. Son original reste dans vos données.</span></div>`;
    const archive = carte("boite", CARTE, VERT, "Archive 2026", "Close au premier paiement de 2027. Elle part avec vos données.",
      `data-dit="Dans l'appli : chaque année se ferme avec son nombre de paiements et sa dernière empreinte, dans le fichier ci-dessus."`);
    const attestation = carte("page", CARTE, AMBRE, "Attestation de caisse", "À montrer en cas de contrôle des impôts.", `data-va="attestation"`);
    const generique = (e) =>
      e.querySelectorAll("a, button").forEach((b) => {
        if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre « " + (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) + " ».";
      });

    for (const nom of ["donnees", "touche"]) {
      const e = etat(nom);
      e.querySelector("section").after(html(`<section class="mx-[22px] mt-7">${titre2("Les paiements")}${nom === "touche" ? touches : intacts}${archive}${attestation}</section>`));
      generique(e);
    }

    // ─── L'attestation : un écran neuf, dans le moule de Mes données ───────
    const ligne = (t, s) => `<li class="py-2.5" style="border-top:1px solid var(--atlas-lineSoft, rgba(28,28,26,0.07))"><span class="block text-[15.5px]" style="color:var(--atlas-ink, #1c1c1a)">${t}</span><span class="mt-0.5 block text-[14px] leading-[1.4]" style="color:var(--atlas-inkSoft, #4a4a44)">${s}</span></li>`;
    for (const nom of ["attestation", "signee"]) {
      const e = etat(nom);
      const signee = nom === "signee";
      e.querySelector("h1").textContent = "Attestation de caisse";
      e.querySelector("section").replaceWith(
        html(`<div>
          <section class="mx-[22px] mt-7">${titre2("Ce que Cause atteste")}
            <ul class="rounded-[6px] px-[18px] pb-1 pt-1.5" style="background-color:${CARTE}">
              ${ligne("Inaltérable", "Un paiement noté ne s'efface pas et ne change pas sans trace.")}
              ${ligne("Sécurisé", "Chaque paiement porte une empreinte liée à la précédente.")}
              ${ligne("Conservé", "Gardé six ans, même compte fermé.")}
              ${ligne("Archivé", "Chaque année se ferme, et part avec vos données.")}
            </ul>
            <p class="mt-2.5 text-[14.5px] leading-[1.45]" style="color:var(--atlas-inkSoft, #4a4a44)">Signé par Florian Martins, éditeur de Cause, pour la version de décembre 2026.</p>
          </section>
          <section class="mx-[22px] mt-7">${titre2("Votre partie")}
            <div class="rounded-[6px] px-[18px] py-4" style="background-color:${CARTE}">
              <p class="text-[15.5px] leading-[1.5]" style="color:var(--atlas-ink, #1c1c1a)">Atelier Démo utilise Cause pour ses clients particuliers depuis le 17/11/2026.</p>
              <p class="mt-3 text-[14.5px] font-semibold leading-[1.45]" style="color:${signee ? "var(--atlas-carteVertTexte, #506f44)" : "var(--atlas-inkSoft, #4a4a44)"}">${signee ? "Signé le 30/11/2026." : "À signer."}</p>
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
      if (!signee) bas.querySelector("svg").innerHTML = '<path d="M4 20h4L19 9l-4-4L4 16z"></path><path d="M13.5 6.5l4 4"></path>';
      if (signee) bas.dataset.dit = "Dans l'appli : le PDF au modèle des impôts, les deux parties signées.";
      else {
        bas.dataset.va = "signee";
        bas.dataset.dit = "Signé : l'attestation est prête à montrer.";
      }
      const retour = e.querySelector("header button, header a");
      if (retour) {
        retour.dataset.va = "donnees";
        delete retour.dataset.dit;
      }
      e.querySelectorAll("li").forEach((li) => (li.dataset.dit = "Ce que le code fait depuis le 30 novembre 2026."));
      e.querySelector("ul li").style.borderTop = "none";
      generique(e);
    }
  },
  sortie: SORTIE,
});
