// Compose la planche `appli/soignee/factures-cause.html` : sa demande du
// 28 décembre 2026, « il faudrais un endroit où je range les facture de mes
// client du coup elle iront ou ? Et les facture en attente pas partie il faut
// que je puisse les voir, et qu'on crée des relance. J'aimerais que tout soit
// automatisé ».
// Aujourd'hui, chaque facture Cause part par e-mail aux patrons de l'abonné
// (`envoyerAuxPatrons`, `src/server/repositories/factures-atlas.ts`) ; aucun
// écran ne lit `factures_atlas` ni sa file, et rien ne relance. La seule porte
// réservée à l'éditeur est « Les idées reçues » (`src/server/editeur.ts`) :
// A pose la sienne à côté, sur le même dessin, et son écran reprend celui des
// idées (ses onglets, ses cartes). B range tout dans sa boîte, par e-mail.
// Usage : node appli/scripts/factures-cause/composer.mjs <dossier>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
const D = process.argv[2];
if (!D) throw new Error("Usage : node composer.mjs <dossier>");
const figes = JSON.parse(readFileSync(`${D}/figes.json`, "utf8"));

// Un e-mail se dessine comme sur la planche de l'essai avec la carte
// (`appli/scripts/essai-avec-carte/composer.mjs`) : une colonne, des cartes.
const mail = (cartes) => ({ ...figes.reglages, html: `<main class="ml"><div class="ml-col">${cartes.join("")}</div></main>` });
const carte = ({ quand, de = "Cause", a, objet, corps, joint, puis, suite }) =>
  `<p class="ml-quand">${quand}</p>` +
  `<div class="ml-carte">` +
  `<p class="ml-de">${de}${a ? ` <span class="ml-a">à ${a}</span>` : ""}</p>` +
  `<p class="ml-objet">${objet}</p>` +
  corps.map((p) => `<p>${p}</p>`).join("") +
  (joint ? `<p class="ml-joint">${joint}</p>` : "") +
  `</div>` +
  (puis ? `<p class="ml-puis">${puis}</p>` : "") +
  (suite ? `<button type="button" class="ml-suite" data-va="${suite.va}">${suite.mot}</button>` : "");
const lien = (mot, dit) => `<a class="ml-lien" href="#" data-dit="${dit}">${mot}</a>`;

const RELANCE = {
  objet: "Votre facture Cause attend votre SIRET",
  corps: [
    "Bonjour Lucien,",
    "Votre abonnement Cause du 6 décembre est payé. Sa facture attend votre SIRET pour partir.",
    lien("Ouvrir Mon entreprise", "Dans l'appli : Mon entreprise s'ouvre, la case SIRET attend ses chiffres. Rempli, la facture part seule."),
    "Florian, pour Cause",
  ],
};

const etats = [
  { nom: "ou-auj", corps: figes.reglages },
  { nom: "ou-a", etape: "ou-auj", corps: figes.reglages },
  { nom: "ou-a-attente", etape: "ou-auj", corps: figes.idees },
  { nom: "ou-a-emises", etape: "ou-auj", corps: figes.idees },
  {
    nom: "ou-b",
    etape: "ou-auj",
    corps: mail([
      carte({
        quand: "Reçu le 27 décembre, le jour où la facture part",
        a: "contact@cause.fr",
        objet: "Copie : facture Cause AT2026-000014, Jardins Lefort",
        corps: ["Facture d'abonnement AT2026-000014, 46,80 € TTC, envoyée à Jardins Lefort."],
        joint: "AT2026-000014.pdf",
      }),
      carte({
        quand: "Reçu le lundi 14 décembre",
        a: "contact@cause.fr",
        objet: "2 factures Cause attendent",
        corps: ["Jardins Vidal, payée le 6 décembre : attend son SIRET.", "Paysages Morel, payée le 11 décembre : attend le registre."],
      }),
    ]),
  },
  {
    nom: "rel-auj",
    corps: mail([
      carte({
        quand: "Reçu le jour où la facture part, et rien avant",
        objet: "Votre facture Cause AT2026-000012",
        corps: ["Votre facture d'abonnement Cause AT2026-000012, 46,80 € TTC, est jointe."],
        joint: "AT2026-000012.pdf",
      }),
    ]),
  },
  {
    nom: "rel-a",
    etape: "rel-auj",
    corps: mail([
      carte({
        quand: "Reçu le 9 décembre, trois jours après le paiement",
        ...RELANCE,
        puis: "Puis le 16 décembre, puis le 6 de chaque mois, tant qu'elle attend.",
        suite: { va: "rel-a-inconnu", mot: "Si le registre ne connaît pas son SIRET" },
      }),
    ]),
  },
  {
    nom: "rel-b",
    etape: "rel-auj",
    corps: mail([
      carte({
        quand: "Reçu le lundi 7 décembre",
        ...RELANCE,
        puis: "Puis chaque lundi, tant qu'elle attend.",
        suite: { va: "rel-b-inconnu", mot: "Si le registre ne connaît pas son SIRET" },
      }),
    ]),
  },
  ...["rel-a-inconnu", "rel-b-inconnu"].map((nom) => ({
    nom,
    etape: "rel-auj",
    corps: mail([
      carte({
        quand: "Reçu le jour où le registre répond qu'il ne le connaît pas",
        objet: "Le registre ne connaît pas votre SIRET",
        corps: [
          "Bonjour Paul,",
          "Le registre des entreprises ne connaît pas le SIRET 732 829 320 00074. Votre facture Cause l'attend.",
          lien("Vérifier dans Mon entreprise", "Dans l'appli : Mon entreprise s'ouvre sur le SIRET tapé. Corrigé, le registre est redemandé aussitôt."),
          "Florian, pour Cause",
        ],
        suite: { va: nom.slice(0, 5), mot: "Revenir à la relance" },
      }),
    ]),
  })),
];

const sujets = [
  {
    cle: "ou",
    mot: "Où vous les voyez",
    variantes: [
      {
        va: "ou-auj",
        mot: "Aujourd'hui",
        dit: "Chaque facture part à l'abonné seul, par e-mail. Rien ne vous en reste ici ; Stripe ne montre que les paiements.",
      },
      {
        va: "ou-a",
        mot: "A",
        dit: "Dans Réglages, à côté des idées reçues, une porte pour vous seul. Touchez « Les factures Cause ».",
        sous: ["ou-a-attente", "ou-a-emises"],
      },
      {
        va: "ou-b",
        mot: "B",
        dit: "Rien dans l'appli : une copie de chaque facture dans votre boîte, et chaque lundi celles qui attendent.",
      },
    ],
  },
  {
    cle: "relances",
    mot: "Les relances",
    variantes: [
      {
        va: "rel-auj",
        mot: "Aujourd'hui",
        dit: "Aucune relance. Tant qu'elle attend, seule la ligne de l'accueil le dit, quand l'abonné ouvre l'appli.",
      },
      {
        va: "rel-a",
        mot: "A",
        dit: "Un e-mail trois jours après le paiement, puis une semaine plus tard, puis chaque mois. Le registre est redemandé chaque jour, sans e-mail.",
        sous: ["rel-a-inconnu"],
      },
      {
        va: "rel-b",
        mot: "B",
        dit: "Un e-mail chaque lundi, tant qu'elle attend. Le registre est redemandé chaque jour, sans e-mail.",
        sous: ["rel-b-inconnu"],
      },
    ],
  },
];

function retouches(etat) {
  const OR = "var(--atlas-or, #B98B47)";
  const INK = "var(--atlas-ink, #1c1c1a)";
  const DOUX = "var(--atlas-inkSoft, #4a4a44)";
  const html = (s) => {
    const t = document.createElement("template");
    t.innerHTML = s.trim();
    return t.content.firstElementChild;
  };
  // `EtatEcrit` tel qu'il se peint (`src/components/atlas/reglages/EtatEcrit.tsx`).
  const etatEcrit = (mot, ton) =>
    `<span class="inline-flex min-h-[28px] items-center gap-[7px] whitespace-nowrap rounded-full px-[11px] text-[13.5px] font-semibold leading-none" style="${
      ton === "or"
        ? `color:${OR};box-shadow:inset 0 0 0 1px color-mix(in srgb, ${OR} 60%, transparent)`
        : `background-color:color-mix(in srgb, ${INK} 6%, transparent);color:${DOUX}`
    }"><span aria-hidden="true" class="h-[7px] w-[7px] flex-none rounded-full" style="background-color:currentColor"></span>${mot}</span>`;
  // La carte d'une idée reçue (`IdeesRecues.tsx`), son titre, sa ligne, son état.
  const fiche = ({ titre, ligne, etat: e, dit, atlas }) =>
    html(
      `<article class="rounded-[6px] px-[18px] py-4" style="background-color:var(--atlas-card, #faf9f5)" data-atlas="${atlas}"${dit ? ` data-dit="${dit}"` : ""}>` +
        `<p class="text-[19px] leading-[1.32] [overflow-wrap:anywhere]" style="font-family:var(--font-display);color:${INK}">${titre}</p>` +
        `<p class="mt-[9px] text-[14.5px] leading-[1.45]" style="color:${DOUX}">${ligne}</p>` +
        (e ? `<div class="mt-2">${etatEcrit(e.mot, e.ton)}</div>` : "") +
        `</article>`
    );

  // Les Réglages : chaque porte figée dit ce qu'elle fait.
  for (const nom of ["ou-auj", "ou-a"]) {
    const r = etat(nom);
    r.querySelectorAll("a, button").forEach((b) => {
      if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre cette rubrique. La planche s'arrête aux Réglages.";
    });
  }

  // A : la porte des factures Cause, du dessin de celle des idées reçues,
  // juste au-dessus d'elle ; ce qui attend s'y lit à l'or, comme les idées
  // nouvelles.
  const idees = etat("ou-a").querySelector('[data-atlas="porte-idees-recues"]');
  const porte = idees.cloneNode(true);
  porte.dataset.atlas = "porte-factures-cause";
  porte.setAttribute("href", "/reglages/factures-cause");
  porte.dataset.va = "ou-a-attente";
  delete porte.dataset.dit;
  porte.querySelector("svg").outerHTML =
    '<svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><path d="M6.5 3.5h8l3 3v14h-11z"></path><path d="M9 10h6M9 13.5h6M9 17h4"></path></svg>';
  const nomPorte = porte.querySelector(".min-w-0.flex-1");
  nomPorte.innerHTML = `<span class="block text-[19px] leading-[1.25]" style="font-family:var(--font-display);color:${INK}">Les factures Cause</span><span class="mt-1.5 block">${etatEcrit("2 en attente", "or")}</span>`;
  idees.before(porte);

  // L'écran des factures Cause : celui des idées reçues, ses onglets et ses
  // cartes, avec deux onglets.
  for (const nom of ["ou-a-attente", "ou-a-emises"]) {
    const e = etat(nom);
    e.querySelector("h1").textContent = "Les factures Cause";
    const retour = e.querySelector('a[aria-label^="Retour"], button[aria-label^="Retour"]');
    if (retour) retour.dataset.va = "ou-a";
    e.querySelectorAll("header a, header button").forEach((b) => {
      if (!b.dataset.va && !b.dataset.dit) b.dataset.dit = "Dans l'appli : ouvre cet outil. La planche reste sur les factures.";
    });
    const groupe = e.querySelector('[role="group"][aria-label="Quelles idées"]');
    groupe.setAttribute("aria-label", "Quelles factures");
    const [b1, b2, b3] = groupe.querySelectorAll("button");
    b3.remove();
    const pris = b1.getAttribute("style");
    const libre = b2.getAttribute("style");
    const attente = nom === "ou-a-attente";
    b1.textContent = "En attente 2";
    b1.dataset.atlas = "onglet-en-attente";
    b2.textContent = "Émises 14";
    b2.dataset.atlas = "onglet-emises";
    b1.setAttribute("aria-pressed", String(attente));
    b2.setAttribute("aria-pressed", String(!attente));
    b1.setAttribute("style", attente ? pris : libre);
    b2.setAttribute("style", attente ? libre : pris);
    b1.dataset.va = "ou-a-attente";
    b2.dataset.va = "ou-a-emises";
    const liste = e.querySelector('[data-atlas="idees-nouvelles"]');
    liste.dataset.atlas = attente ? "factures-en-attente" : "factures-emises";
    liste.replaceChildren();
    e.querySelector(".atlas-tiroir")?.remove();
    if (attente) {
      liste.append(
        fiche({
          atlas: "facture-en-attente",
          titre: "Jardins Vidal",
          ligne: "46,80 € payés le 6 décembre. Relancé le 9, puis le 16 décembre.",
          etat: { mot: "Attend son SIRET", ton: "or" },
          dit: "Elle part seule dès qu'il le donne. Les relances partent seules aussi.",
        }),
        fiche({
          atlas: "facture-en-attente",
          titre: "Paysages Morel",
          ligne: "46,80 € payés le 11 décembre. Le registre est redemandé chaque jour.",
          etat: { mot: "Attend le registre", ton: "or" },
          dit: "Elle part seule le jour où le registre confirme son SIRET.",
        })
      );
    } else {
      liste.append(
        html(`<p class="px-1 text-[14.5px] leading-[1.45]" style="color:${DOUX}">Décembre 2026 : 3 factures, 140,40 €.</p>`),
        ...[
          ["Jardins Lefort", "AT2026-000014", "27 décembre"],
          ["Atelier Brun", "AT2026-000013", "21 décembre"],
          ["Jardins Morin", "AT2026-000012", "6 décembre"],
        ].map(([titre, numero, jour]) =>
          fiche({
            atlas: "facture-emise",
            titre,
            ligne: `${numero}, 46,80 €, le ${jour}.`,
            dit: "Dans l'appli : la facture s'ouvre dans la visionneuse, avec sa flèche.",
          })
        ),
        html(
          `<button type="button" data-atlas="factures-cause-mois" class="flex min-h-[56px] w-full items-center justify-between rounded-[6px] px-[18px] text-left text-[16px] font-semibold" style="background-color:var(--atlas-card, #faf9f5);color:${INK}" data-dit="Dans l'appli : le mois s'ouvre, ses 11 factures.">Novembre 2026 : 11 factures, 514,80 €<span aria-hidden="true" class="h-2 w-2 rotate-45" style="flex:none;border-right:1.5px solid ${OR};border-top:1.5px solid ${OR}"></span></button>`
        ),
        html(
          `<button type="button" data-atlas="factures-cause-comptable" class="mt-2 flex min-h-[56px] w-full items-center justify-center rounded-full text-[16px] font-semibold" style="background-color:${INK};color:var(--atlas-cream, #f5f3ee)" data-dit="Dans l'appli : la liste de l'année et ses PDF, en un fichier, rangé par la feuille de partage.">Pour votre comptable</button>`
        )
      );
    }
  }
}

const css =
  figes.css +
  `
.ml{min-height:100svh;background:#f4f3ef;color:#1c1c1a;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;padding:28px 18px 40px}
.ml-col{max-width:440px;margin:0 auto}
.ml-quand{margin:18px 0 12px;font-size:13px;font-weight:600;color:#6a6a62}
.ml-quand:first-child{margin-top:0}
.ml-carte{padding:20px 18px;border-radius:12px;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.06),0 4px 14px rgba(0,0,0,.05);font-size:15.5px;line-height:1.5}
.ml-carte p{margin:0 0 12px}
.ml-carte p:last-child{margin-bottom:0}
.ml-de{font-size:13px;font-weight:600;color:#6a6a62}
.ml-a{font-weight:500}
.ml-objet{font-size:18px;font-weight:700;line-height:1.3}
.ml-lien{color:#1a5fb4;font-weight:600;text-decoration:underline}
.ml-joint{display:inline-flex;align-items:center;min-height:36px;padding:0 12px;border-radius:8px;box-shadow:inset 0 0 0 1px #d8d6cf;font-size:14px;font-weight:600;color:#4a4a44}
.ml-puis{margin:12px 2px 0;font-size:14.5px;line-height:1.45;color:#4a4a44}
.ml-suite{display:inline-flex;align-items:center;min-height:44px;margin-top:10px;padding:0 16px;border:0;border-radius:999px;background:var(--atlas-rustTint,#ece9e1);font:inherit;font-size:14.5px;font-weight:600;color:var(--atlas-ink,#1c1c1a);cursor:pointer}
`;

const taille = await composer({
  css,
  etats,
  sujets,
  titre: "Les factures Cause",
  surtitre: "L'abonnement",
  retouches,
  sortie: new URL("../../soignee/factures-cause.html", import.meta.url).pathname,
});
console.log("octets", taille);
