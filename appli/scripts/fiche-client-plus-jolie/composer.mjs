// Compose la planche « La fiche client, plus jolie » (`appli/soignee/fiche-client-plus-jolie.html`).
// Sa demande du 6 décembre 2026, capture de son téléphone à l'appui :
// « Propose-moi quelque chose de plus joli pour cette page-là. Faut l'améliorer. »
//
// Posée sur le VRAI écran (`CLAUDE.md` §3 bis, 2 quinquies) : la fiche client
// figée par la visite guidée (`appli/visite-guidee.html`, écrans 01, 04, 05 et
// 06), remise dans la feuille qui monte de l'accueil, comme il la voit
// (`EcranChantiers.tsx` : la feuille à 60 px du haut, l'accueil qui recule).
// Aucun serveur n'est lancé : les écrans figés suffisent, et sa règle du
// 5 novembre en demande l'accord.
//
// Trois états : l'écran d'aujourd'hui, A (mêmes cases, mêmes places, remises
// d'aplomb) et B (A, et le devis posé en bas de la feuille). Usage :
//   node appli/scripts/fiche-client-plus-jolie/composer.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const ici = (chemin) => fileURLToPath(new URL(chemin, import.meta.url));
const visite = readFileSync(ici("../../visite-guidee.html"), "utf8");

// La première feuille de style de la visite est celle de l'appli, telle que
// figée ; la suivante est celle du guide, qui n'a rien à faire ici.
const css = visite.slice(visite.indexOf("<style>") + "<style>".length, visite.indexOf("</style>"));

const ecran = (nom) => {
  const ligne = visite.split("\n").find((l) => l.startsWith(`<div class="visite-ecran" data-ecran="${nom}"`));
  if (!ligne) throw new Error(`Écran figé introuvable dans la visite : ${nom}`);
  return ligne.slice(ligne.indexOf(">") + 1, ligne.lastIndexOf("</div>"));
};

const STYLE = `
.planche-tete p:empty { display: none; }
.fc-legende { margin: 0; padding: 12px 22px 14px; font-size: 14px; line-height: 1.4; color: var(--atlas-inkSoft, #4a4a44); background: var(--atlas-cream, #f5f3ee); }

/* Le téléphone : ce qui est « fixe » dans l'appli se pose sur lui. */
.fc-telephone { position: relative; height: 100svh; min-height: 640px; overflow: hidden; transform: translateZ(0); background: var(--atlas-cream, #f5f3ee); }
.fc-defile textarea.atlas-case { display: block; resize: none; overflow: hidden; line-height: 1.35; }
::selection { background: color-mix(in srgb, var(--atlas-or, #B98B47) 30%, transparent); }

/* ── A et B : les mêmes cases, remises d'aplomb ───────────────────────── */
/* Le titre reste au milieu, que la dictée ait parlé ou non : la phrase passe
   dessous, sur une ligne, au lieu de pousser le titre à gauche. */
.fc-soigne .fc-entete { padding-top: 14px; }
.fc-soigne .fc-reprise { display: flex; align-items: center; justify-content: center; gap: 7px; margin: 4px 0 0; padding: 0 24px; font-size: 13px; line-height: 1.35; color: var(--atlas-inkSoft, #4a4a44); }
.fc-soigne .fc-reprise svg { flex: none; color: var(--atlas-or, #B98B47); }
.fc-soigne form { gap: 0; padding-top: 14px; padding-bottom: 16px; }
.fc-soigne form > * + * { margin-top: 12px; }
.fc-soigne form > .fc-civilite + * { margin-top: 16px; }
.fc-soigne form > .fc-champs { margin-top: 6px; }
.fc-soigne form .mb-1 { margin-bottom: 5px; }

/* La civilité : un seul rail, au ton des cases, et le choix qui se lève. */
.fc-soigne .fc-rail { display: grid; grid-template-columns: repeat(4, minmax(max-content, 1fr)); gap: 2px; padding: 3px; border-radius: 999px; background: var(--atlas-rustTint, #ece9e1); }
.fc-soigne .fc-rail button { min-height: 38px; padding: 0 10px; border-radius: 999px; font-size: 15px; background: transparent; color: var(--atlas-inkSoft, #4a4a44); box-shadow: none;
  transition: background-color 220ms cubic-bezier(0.22, 0.61, 0.36, 1), box-shadow 220ms cubic-bezier(0.22, 0.61, 0.36, 1), color 220ms; }
.fc-soigne .fc-rail button[aria-pressed="true"] { background: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a);
  box-shadow: 0 1px 3px color-mix(in srgb, var(--atlas-ink, #1c1c1a) 12%, transparent), inset 0 0 0 1px var(--atlas-or, #B98B47); }

.fc-soigne [data-atlas="envoi-canal"] { margin-top: 18px; padding-top: 8px; }
.fc-soigne [aria-label="Photos du chantier"] { margin-top: 8px; }
.fc-soigne .fc-voix { margin-top: 18px; }
.fc-soigne .fc-voix > p { margin: 0 0 8px; }
.fc-soigne .atlas-indice { margin-top: 6px; font-size: 12.5px; }
.fc-soigne .fc-ecrire { margin-top: 14px; display: flex; justify-content: center; }
.fc-soigne .fc-ecrire button { min-height: 50px; }

/* ── B : le devis a son socle, en bas de la feuille ───────────────────── */
/* Deux temps qui se voient : le client en haut, sur le fond de la feuille ;
   le devis en bas, sur un socle plus clair, bord à bord, qui touche le bas
   de l'écran. La place libre, s'il y en a, passe entre les deux. */
.fc-b .fc-env1 { min-height: 100%; display: flex; flex-direction: column; }
.fc-b .fc-env2, .fc-b .fc-env3 { flex: 1 0 auto; display: flex; flex-direction: column; }
.fc-b form { flex: 1 0 auto; padding-bottom: 0; }
.fc-b .fc-socle { margin: auto -24px 0; padding: 12px 24px max(12px, env(safe-area-inset-bottom));
  background: var(--atlas-card, #faf9f5); border-top: 1px solid var(--atlas-lineSoft, rgba(28,28,26,0.07)); }
.fc-b form > .fc-socle { margin-top: auto; }
.fc-b [aria-label="Photos du chantier"] { margin-bottom: 12px; }
.fc-b .fc-socle .fc-voix { margin-top: 0; }
.fc-b .fc-socle .fc-voix > p { margin-bottom: 6px; }
.fc-b .fc-socle .fc-ecrire { margin-top: 12px; }
`;

// Tout ce qui se touche répond (`CLAUDE.md` §3 bis, 2 quater) : la civilité
// ouvre les cases de l'entreprise ou de la mairie, l'envoi change de canal,
// « + Client » ouvre l'adresse du client.
const GESTES = `
(() => {
  const dit = document.querySelector(".planche-dit");
  let minuteur = null;
  const dire = (t) => { dit.textContent = t; dit.classList.add("visible"); clearTimeout(minuteur); minuteur = setTimeout(() => dit.classList.remove("visible"), 2600); };
  const ajuster = () => document.querySelectorAll("[data-planche]:not([hidden]) textarea.atlas-case").forEach((t) => {
    t.style.height = "auto";
    t.style.height = t.scrollHeight + "px";
  });
  const STYLE_CHOISI = "background-color: var(--atlas-rustTint, #ece9e1); color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 0 0 1px var(--atlas-or, #B98B47);";
  const STYLE_LIBRE = "background-color: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12));";
  const CANAL_CHOISI = "background: none; color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 -1.5px 0 var(--atlas-or, #B98B47);";
  const CANAL_LIBRE = "background: none; color: var(--atlas-inkSoft, #4a4a44); box-shadow: none;";

  document.addEventListener("input", (ev) => { if (ev.target.matches("textarea.atlas-case")) ajuster(); });
  document.addEventListener("click", (ev) => {
    if (ev.target.closest(".planche-etapes button")) { setTimeout(ajuster, 0); return; }
    const etat = ev.target.closest("[data-planche]");
    if (!etat) return;
    // Une case se touche pour écrire : rien à dire.
    if (ev.target.closest("input, textarea, label")) { ev.stopImmediatePropagation(); return; }
    const civ = ev.target.closest('[data-atlas^="civilite-"]');
    if (civ) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const soigne = !!etat.querySelector(".fc-soigne");
      civ.parentElement.querySelectorAll("button").forEach((b) => {
        const oui = b === civ;
        b.setAttribute("aria-pressed", String(oui));
        if (!soigne) b.setAttribute("style", oui ? STYLE_CHOISI : STYLE_LIBRE);
      });
      const quoi = civ.dataset.atlas.replace("civilite-", "");
      etat.querySelectorAll("[data-pour]").forEach((r) => { r.hidden = r.dataset.pour !== quoi; });
      return;
    }
    const canal = ev.target.closest('[data-atlas^="canal-"]');
    if (canal) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      canal.parentElement.querySelectorAll("button").forEach((b) => {
        b.setAttribute("aria-pressed", String(b === canal));
        b.setAttribute("style", b === canal ? CANAL_CHOISI : CANAL_LIBRE);
      });
      dire(canal.dataset.atlas === "canal-sms" ? "Le devis partira par SMS." : "Le devis partira par e-mail.");
      return;
    }
    const client = ev.target.closest('[data-atlas="adresse-client"]');
    if (client) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      client.hidden = true;
      const bloc = etat.querySelector("[data-adresse-client]");
      bloc.hidden = false;
      bloc.querySelector("textarea, input").focus();
      ajuster();
      return;
    }
    const plus = ev.target.closest(".atlas-ajouter");
    if (plus) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      dire("Dans l'appli : l'appareil photo s'ouvre, et la photo se range ici.");
      return;
    }
  }, true);
  window.addEventListener("load", ajuster);
  setTimeout(ajuster, 50);
})();
`;

function retouches(etat, d) {
  const lire = (html) => {
    const t = document.createElement("template");
    t.innerHTML = html;
    return t.content;
  };
  const ADRESSE = "12 chemin des Hauts Prés, 44800 Saint-Herblain";
  const REPRISE = "4 informations reprises. Relisez avant de créer.";
  const style = document.createElement("style");
  style.textContent = d.style;
  document.head.append(style);

  // Les cases de l'entreprise et de la mairie, prises telles que l'appli les peint.
  const rangee = (html, pour) => {
    const r = lire(html).querySelector('input[aria-label="SIRET"]').closest("form > div");
    r.dataset.pour = pour;
    r.hidden = true;
    return r;
  };

  for (const nom of ["aujourdhui", "a", "b"]) {
    const tel = etat(nom).querySelector(".fc-telephone");
    const soigne = nom !== "aujourdhui";

    // L'accueil figé porte déjà sa feuille et son voile, fermés : on les ouvre
    // comme l'appli les ouvre (`EcranChantiers.tsx`, `ouvert`).
    tel.append(lire(d.accueil));
    const ecranDessous = tel.querySelector(".atlas-ecran > div");
    ecranDessous.style.transform = "scale(0.93) translateY(-10px)";
    ecranDessous.style.filter = "brightness(0.78)";
    ecranDessous.setAttribute("aria-hidden", "true");
    ecranDessous.inert = true;
    const voile = tel.querySelector(".atlas-ecran > button.fixed");
    voile.style.opacity = "1";
    voile.style.visibility = "visible";
    voile.dataset.dit = "Dans l'appli : la feuille se referme.";
    const feuille = tel.querySelector('[role="dialog"][aria-label="Créer un devis"]');
    feuille.style.transform = "translateY(0)";
    feuille.style.visibility = "visible";
    feuille.removeAttribute("inert");
    const defile = feuille.querySelector(".overflow-y-auto");
    defile.classList.add("fc-defile");

    // La fiche, telle qu'elle se monte « en feuille » : ni hauteur imposée, ni centrage.
    const page = lire(d.rempli);
    const centre = page.querySelector(".my-auto.w-full");
    const env1 = document.createElement("div");
    env1.className = "fc-env1";
    env1.setAttribute("style", "background-color: transparent; color: var(--atlas-ink, #1c1c1a); font-family: var(--font-body);");
    const env2 = document.createElement("div");
    env2.className = "fc-env2";
    const env3 = document.createElement("div");
    env3.className = "fc-env3";
    env3.append(...centre.childNodes);
    env2.append(env3);
    env1.append(env2);
    defile.append(env1);

    const entete = env3.firstElementChild;
    const form = env3.querySelector("form");
    entete.classList.add("fc-entete");

    // Ce que sa capture montre : la dictée vient de reprendre quatre informations.
    const colonne = entete.lastElementChild;
    const reprise = document.createElement("p");
    reprise.setAttribute("role", "status");
    reprise.className = "mt-2 max-w-[190px] text-right text-[12px] leading-snug";
    reprise.setAttribute("style", "color: var(--atlas-muted, #8a8578);");
    reprise.textContent = REPRISE;
    colonne.append(reprise);

    // Une adresse de la longueur de la sienne, celle qui se coupe aujourd'hui.
    const adresse = form.querySelector('input[aria-label="Adresse du chantier"]');
    adresse.setAttribute("value", ADRESSE);

    // Les cases de l'entreprise et de la mairie, sous le nom et le numéro.
    const champs = form.querySelector(".-mt-\\[3px\\]");
    champs.classList.add("fc-champs");
    champs.after(rangee(d.entreprise, "entreprise"), rangee(d.public, "public"));

    // L'adresse du client, que « + Client » ouvre (même dessin que les autres cases).
    const groupeAdresse = adresse.closest("form > div");
    const groupeClient = form.querySelector('input[aria-label="E-mail"]').closest("form > div").cloneNode(true);
    groupeClient.dataset.adresseClient = "";
    groupeClient.hidden = true;
    groupeClient.querySelector(".mb-1").textContent = "Client";
    const caseClient = groupeClient.querySelector("input");
    caseClient.setAttribute("type", "text");
    caseClient.setAttribute("aria-label", "Adresse du client");
    caseClient.setAttribute("placeholder", "Si différente de l'adresse du chantier");
    caseClient.setAttribute("value", "");
    groupeAdresse.after(groupeClient);
    form.querySelector('[aria-label="Photos du chantier"] .atlas-tiroir')?.remove();

    // Ce que chaque geste ferait dans l'appli.
    entete.querySelector("[data-geste-retour]").dataset.dit = "Dans l'appli : la feuille se referme.";
    entete.querySelector('[aria-label="Dicter les informations du client"]').dataset.dit =
      "Dans l'appli : vous dictez ses coordonnées, les cases se remplissent.";
    form.querySelector(".atlas-micro").dataset.dit = "Dans l'appli : vous décrivez le chantier, le devis se prépare.";
    form.querySelector('[data-atlas="action-ecrire"]').dataset.dit = "Dans l'appli : le devis s'ouvre, à remplir à la main.";

    if (!soigne) continue;

    // ── A et B ──
    tel.classList.add("fc-soigne");
    if (nom === "b") tel.classList.add("fc-b");

    // La phrase de la dictée quitte la colonne du micro, où elle se brisait
    // en deux et faisait descendre le titre : une ligne, sous le titre.
    reprise.remove();
    const ligne = document.createElement("p");
    ligne.setAttribute("role", "status");
    ligne.className = "fc-reprise";
    ligne.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
    ligne.append(REPRISE);
    entete.after(ligne);

    // La civilité devient un rail : le style est celui de la planche, pas celui figé.
    const fieldset = form.querySelector('fieldset[aria-label="Civilité du client"]');
    fieldset.classList.add("fc-civilite");
    const rail = fieldset.firstElementChild;
    rail.classList.add("fc-rail");
    rail.querySelectorAll("button").forEach((b) => b.removeAttribute("style"));

    // L'adresse se lit en entier : la case grandit avec ce qu'elle porte.
    for (const champ of form.querySelectorAll('input[aria-label="Adresse du chantier"], input[aria-label="Adresse du client"]')) {
      const zone = document.createElement("textarea");
      for (const { name, value } of champ.attributes) if (name !== "type" && name !== "value") zone.setAttribute(name, value);
      zone.setAttribute("rows", "1");
      zone.textContent = champ.getAttribute("value") ?? "";
      champ.replaceWith(zone);
    }

    // Le bloc de la voix, et « Je rédige à la main » enfin au milieu.
    form.querySelector('[data-atlas="devis-a-la-voix"]').parentElement.classList.add("fc-voix");
    const ecrire = form.querySelector('[data-atlas="action-ecrire"]');
    ecrire.parentElement.classList.add("fc-ecrire");
    if (nom === "b") {
      const voix = form.querySelector(".fc-voix");
      const socle = document.createElement("div");
      socle.className = "fc-socle";
      voix.before(socle);
      socle.append(voix, ecrire.parentElement);
    }
  }
}

const nbCaracteres = await composer({
  css,
  titre: "La fiche client, plus jolie",
  surtitre: "",
  etapes: [
    { va: "aujourdhui", mot: "Aujourd'hui" },
    { va: "a", mot: "A" },
    { va: "b", mot: "B" },
  ],
  etats: [
    ["aujourdhui", "L'écran d'aujourd'hui, figé tel que l'appli le peint."],
    ["a", "A : les mêmes cases, aux mêmes places, remises d'aplomb."],
    ["b", "B : comme A, et le devis posé sur son socle, en bas."],
  ].map(([nom, legende]) => ({
    nom,
    corps: {
      html: `<p class="fc-legende">${legende}</p><div class="fc-telephone"></div>`,
      classeBody: "font-body antialiased",
      styleHtml: "",
    },
  })),
  donnees: {
    style: STYLE,
    accueil: ecran("01-accueil"),
    rempli: ecran("06-nouveau-rempli"),
    entreprise: ecran("04-nouveau-entreprise"),
    public: ecran("05-nouveau-public"),
  },
  retouches,
  scriptEnPlus: GESTES,
  sortie: ici("../../soignee/fiche-client-plus-jolie.html"),
});
console.log(`appli/soignee/fiche-client-plus-jolie.html : ${nbCaracteres} caractères`);
