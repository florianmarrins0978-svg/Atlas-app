// La planche « Envoyer un devis sans date », posée sur les vrais écrans figés
// par `figer.mjs`. Seul le changement proposé s'y ajoute ; tout le reste est
// l'écran tel que l'appli le peint. Usage :
//   node appli/scripts/devis-sans-date/composer.mjs <dossier de figer.mjs> appli/soignee/devis-sans-date.html
// puis, pour la parcourir comme lui :
//   node scripts/planche-figee/parcourir.mjs <planche absolue> <dossier des images> …
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, sortieDonnee] = process.argv.slice(2);
if (!D || !sortieDonnee) throw new Error("Usage : node composer.mjs <dossier figé> <planche.html>");
const sortie = resolve(sortieDonnee);
const etats = JSON.parse(readFileSync(`${D}/etats.json`, "utf8"));
const css = readFileSync(`${D}/css.txt`, "utf8");
const jour = readFileSync(`${D}/jour.txt`, "utf8").trim();
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const [, mm, jj] = jour.split("-").map(Number);
const donnees = { jour, numero: String(jj), enLettres: `${jj === 1 ? "1er" : jj} ${MOIS[mm - 1]}` };

const SMS = {
  oui: "Le SMS dira : « Voici votre devis. Vous pouvez le consulter et choisir votre date d'intervention. Tout se fait sur cette page. »",
  non: "Le SMS dira : « Voici votre devis. Vous pouvez le consulter et l'accepter. Tout se fait sur cette page. »",
};

// Ce qui pilote la planche : l'interrupteur « Votre client peut proposer une
// date » commande la page du client, l'écran du devis parti et le planning.
const PILOTE = `
(() => {
  const racine = document.documentElement;
  racine.dataset.autre = "oui";
  const mesurer = () => racine.style.setProperty("--haut-planche", document.querySelector(".planche-tete").offsetHeight + "px");
  mesurer();
  addEventListener("resize", mesurer);
  const dit = () => document.querySelector(".planche-dit");
  let minuteur = null;
  const direLong = (t) => { const d = dit(); d.textContent = t; d.classList.add("visible"); clearTimeout(minuteur); minuteur = setTimeout(() => d.classList.remove("visible"), 7000); };
  const SMS = ${JSON.stringify(SMS)};
  const poser = (v) => {
    racine.dataset.autre = v;
    document.querySelectorAll("[data-pilote-autre]").forEach((b) => {
      const oui = v === "oui";
      b.setAttribute("aria-checked", String(oui));
      b.style.backgroundColor = oui ? "var(--atlas-rust, #2f3b2f)" : "var(--atlas-line, rgba(28,28,26,0.12))";
      b.style.boxShadow = oui ? "none" : "inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12))";
      const rond = b.querySelector("span");
      if (rond) rond.style.left = oui ? "23px" : "3px";
    });
  };
  document.addEventListener("submit", (ev) => ev.preventDefault(), true);
  document.addEventListener("click", (ev) => {
    const bascule = ev.target.closest("[data-pilote-autre]");
    if (bascule) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      poser(racine.dataset.autre === "oui" ? "non" : "oui");
      return;
    }
    const sms = ev.target.closest("[data-sms]");
    if (sms) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      if (sms.dataset.sms === "partir") document.querySelector('.planche-etapes [data-va="parti"]').click();
      direLong(SMS[racine.dataset.autre]);
      return;
    }
  }, true);
})();
`;

function retouches(etat, d) {
  const style = document.createElement("style");
  style.textContent = `
    html[data-autre="oui"] [data-si-autre="non"], html[data-autre="non"] [data-si-autre="oui"] { display: none !important; }
    .planche-tete h1 { margin-top: 0; }
    .planche-tete p:empty { display: none; }
    .planche-tete { position: relative; z-index: 70; }
    .planche-etapes { flex-wrap: nowrap; }
    [data-planche] .fixed.inset-0.z-40 { top: var(--haut-planche, 118px); }
    [data-planche] .atlas-feuille { max-height: calc(100svh - var(--haut-planche, 118px) - 12px) !important; }
  `;
  document.head.appendChild(style);

  const texte = (racine, mot) =>
    [...racine.querySelectorAll("*")].find((n) => n.childElementCount === 0 && n.textContent.replace(/ /g, " ").trim() === mot);
  const dire = (el, phrase) => el && el.setAttribute("data-dit", phrase);
  const aller = (el, va, phrase) => {
    if (!el) return;
    el.setAttribute("data-va", va);
    if (phrase) el.setAttribute("data-dit", phrase);
  };
  const deuxTextes = (el, oui, non) => {
    if (!el) return;
    el.textContent = "";
    const a = document.createElement("span");
    a.dataset.siAutre = "oui";
    a.textContent = oui;
    const b = document.createElement("span");
    b.dataset.siAutre = "non";
    b.textContent = non;
    el.append(a, b);
  };
  const barreDuBas = (racine) => {
    for (const mot of ["Chantiers", "Planning", "Terminés", "Outils", "Réglages"]) {
      const lien = [...racine.querySelectorAll("a, button")].find((n) => n.textContent.trim() === mot);
      if (lien && !lien.dataset.va) dire(lien, `Dans l'appli : ouvre « ${mot} ».`);
    }
  };

  // ── LA FEUILLE D'ENVOI ────────────────────────────────────────────────
  for (const nom of ["feuille-vide", "feuille-jour"]) {
    const f = etat(nom);
    const vide = nom === "feuille-vide";
    const interrupteur = f.querySelector('[aria-label="Votre client peut proposer une autre date"]');
    interrupteur.setAttribute("data-pilote-autre", "");
    const carte = interrupteur.parentElement;
    const [titre, sous] = carte.querySelectorAll("span.min-w-0 > span");
    if (vide) titre.textContent = "Votre client peut proposer une date";
    deuxTextes(
      sous,
      "Il ne verra que vos jours libres.",
      vide ? "Il signera sans date." : "Il choisira uniquement parmi vos dates, ou demandera une correction."
    );
    dire(f.querySelector('[aria-label="Vous proposez deux dates"]'), "Comme aujourd'hui : touchez d'abord un jour.");
    dire(f.querySelector('[data-atlas="changer-duree"]'), "Comme aujourd'hui : la durée se règle ici.");
    dire(f.querySelector('[aria-label="Mois précédent"]'), "Comme aujourd'hui : le mois d'avant.");
    dire(f.querySelector('[aria-label="Mois suivant"]'), "Comme aujourd'hui : le mois d'après.");
    dire(f.querySelector('[aria-label="Annuler l’envoi"]'), "La feuille se ferme, rien ne part.");
    const bouton = f.querySelector('[data-atlas="pied-envoi"] button.atlas-plein');
    f.querySelectorAll("button[data-jour]").forEach((j) => {
      if (j.getAttribute("data-jour") === d.jour) return;
      dire(j, vide ? `Ce jour se propose, et le bouton redevient « Envoyer le devis ». Essayez le ${d.numero}.` : "Comme aujourd'hui : ce jour se propose aussi.");
    });
    const dix = f.querySelector(`button[data-jour="${d.jour}"]`);
    if (vide) {
      const manque = f.querySelector('[data-atlas="il-manque-un-jour"]');
      if (manque) manque.textContent = "Aucun jour, le devis part sans date.";
      bouton.textContent = "Envoyer sans date";
      bouton.setAttribute("data-sms", "partir");
      aller(dix, "feuille-jour");
    } else {
      aller(dix, "feuille-vide", "Le jour se retire : le bouton dit « Envoyer sans date ».");
      dire(bouton, `Comme aujourd'hui : il part avec le ${d.enLettres}.`);
    }
    barreDuBas(f);
  }

  // ── LE DEVIS PARTI ────────────────────────────────────────────────────
  const parti = etat("parti");
  deuxTextes(
    texte(parti, "Le client choisit sa date. Le chantier attend sa réponse."),
    "Le client choisit sa date. Le chantier attend sa réponse.",
    "Envoyé sans date. Le chantier attend sa réponse."
  );
  const sms = [...parti.querySelectorAll("a, button")].find((n) => n.textContent.trim() === "Rouvrir le SMS");
  if (sms) sms.setAttribute("data-sms", "relire");
  dire([...parti.querySelectorAll("button")].find((n) => n.textContent.trim() === "Plutôt par e-mail"), "Comme aujourd'hui : le même message, par e-mail.");
  dire([...parti.querySelectorAll("button")].find((n) => n.textContent.trim() === "Modifier mon devis"), "Comme aujourd'hui.");
  const retour = parti.querySelector('a[aria-label], button[aria-label="Retour"]');
  if (retour) dire(retour, "Dans l'appli : revient au chantier.");
  const versPlanning = [...parti.querySelectorAll("a, button")].find((n) => n.textContent.trim() === "Planning");
  aller(versPlanning, "planning-attente");
  barreDuBas(parti);

  // ── LE PLANNING, EN ATTENTE ───────────────────────────────────────────
  const attente = etat("planning-attente");
  deuxTextes(texte(attente, "Il choisit sa date"), "Il choisit sa date", "Envoyé sans date");
  aller(attente.querySelector('[aria-label="Ouvrir le chantier Pose de clôture"]'), "parti");
  barreDuBas(attente);
  attente.querySelectorAll("button[data-jour], [data-jour]").forEach((j) => dire(j, "Comme aujourd'hui : la journée s'ouvre."));

  // ── CHEZ LE CLIENT ────────────────────────────────────────────────────
  for (const nom of ["client", "client-calendrier", "client-signature"]) {
    const c = etat(nom);
    const groupe = c.querySelector('[role="radiogroup"][aria-labelledby="question-date"]');
    if (groupe) groupe.remove();
    const h2 = c.querySelector("#question-date");
    deuxTextes(h2, "Quelle date vous arrange ?", "Votre intervention");
    const p = document.createElement("p");
    p.dataset.siAutre = "non";
    p.className = "mt-0.5 text-[15px]";
    p.style.color = "var(--atlas-ink, #1c1c1a)";
    p.textContent = "Date à convenir.";
    h2.after(p);
    const autre = c.querySelector('input[name="choixDate"][value="autre"]');
    if (autre) {
      const etiquette = autre.closest("label");
      etiquette.dataset.siAutre = "oui";
      const mot = etiquette.querySelector("span");
      if (mot) mot.textContent = "Je propose une date";
      if (nom === "client") {
        autre.removeAttribute("checked");
        aller(etiquette, "client-calendrier");
      }
    }
    // Sans date, le délai de rétractation n'a pas de jour où se poser : la case disparaît.
    c.querySelector('input[name="demarrageAnticipe"]')?.closest("label")?.remove();
    dire(texte(c, "Télécharger mon devis"), "Comme aujourd'hui : le devis en PDF.");
    dire(c.querySelector('[data-atlas="ouvrir-le-mot"]'), "Comme aujourd'hui : il écrit à son artisan.");
    dire(c.querySelector('button[value="correction"]'), "Comme aujourd'hui : il demande une correction.");
    dire(c.querySelector('[data-atlas="ne-pas-donner-suite"]'), "Comme aujourd'hui : il refuse le devis.");
    const accepte = [...c.querySelectorAll("button")].find((n) => n.textContent.trim() === "J'accepte ce devis" && !n.closest('[data-atlas="signature-devis"]'));
    aller(accepte, "client-signature");
  }
  const cal = etat("client-calendrier");
  cal.querySelectorAll('button[aria-pressed]').forEach((j) => dire(j, "Il touche son jour, parmi vos jours libres."));
  aller(texte(cal, "Retenir cette date"), "client", "Sa date s'écrit sous la question, comme aujourd'hui.");
  dire(cal.querySelector('[aria-label="Mois précédent"], [aria-label="Mois suivant"]'), "Le mois d'après.");

  const sig = etat("client-signature");
  const signe = sig.querySelector('[data-atlas="signature-devis"]');
  aller([...signe.querySelectorAll("button")].find((n) => n.textContent.trim() === "J'accepte ce devis"), "client-merci");
  [...signe.querySelectorAll("button")].filter((n) => /effacer|recommencer/i.test(n.textContent)).forEach((n) => dire(n, "Le trait s'efface."));

  const merci = etat("client-merci");
  dire(texte(merci, "Télécharger mon devis"), "Comme aujourd'hui : le devis signé en PDF.");

  // ── SIGNÉ, AU PLANNING ────────────────────────────────────────────────
  const signeP = etat("planning-signe");
  dire(signeP.querySelector('[aria-label="Retirer le chantier Pose de clôture"]'), "Comme aujourd'hui.");
  dire(signeP.querySelector('[aria-label="Retirer le chantier Reprise de toiture"]'), "Comme aujourd'hui.");
  signeP.querySelectorAll('[data-atlas="sans-date"]').forEach((l) => dire(l, "Comme aujourd'hui : touchez un jour, puis le chantier, il s'y pose."));
  signeP.querySelectorAll("[data-jour]").forEach((j) => dire(j, "Comme aujourd'hui : le jour s'ouvre, puis le chantier s'y pose."));
  barreDuBas(signeP);
  const poignee = signeP.querySelector('[data-atlas="poignee-tiroir"]');
  dire(poignee, "Comme aujourd'hui : la barre se replie.");

  // Les liens et les formulaires de l'appli ne mènent nulle part ici.
  document.querySelectorAll("a[href]").forEach((a) => a.removeAttribute("href"));
  document.querySelectorAll('button[type="submit"]').forEach((b) => b.setAttribute("type", "button"));
  document.querySelectorAll("form").forEach((f) => f.removeAttribute("action"));
  document.querySelectorAll('link[rel="preload"], link[rel="prefetch"]').forEach((l) => l.remove());
}

const taille = await composer({
  css,
  titre: "Envoyer un devis sans date",
  surtitre: "",
  etapes: [
    { va: "feuille-vide", mot: "Envoi" },
    { va: "parti", mot: "Attente" },
    { va: "client", mot: "Client" },
    { va: "planning-signe", mot: "Signé" },
  ],
  etats: [
    { nom: "feuille-vide", corps: etats.feuilleVide },
    { nom: "feuille-jour", etape: "feuille-vide", corps: etats.feuilleJour },
    { nom: "parti", corps: etats.export },
    { nom: "planning-attente", etape: "parti", corps: etats.planningTiroir },
    { nom: "client", corps: etats.client },
    { nom: "client-calendrier", etape: "client", corps: etats.clientCalendrier },
    { nom: "client-signature", etape: "client", corps: etats.clientSignature },
    { nom: "client-merci", etape: "client", corps: etats.clientMerci },
    { nom: "planning-signe", corps: etats.planningAccorde },
  ],
  retouches,
  donnees,
  scriptEnPlus: PILOTE,
  sortie,
});
console.log("planche", taille, "octets");
