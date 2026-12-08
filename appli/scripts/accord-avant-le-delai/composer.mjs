// La planche « Commencer avant la fin du délai », posée sur les vrais écrans
// figés par `figer.mjs`. Seul le changement proposé s'y ajoute : la feuille qui
// s'ouvre quand le patron pose un chantier dans le délai de rétractation de son
// client, la ligne « Attend l'accord » au planning, et la question sur la page
// du client. Usage :
//   node appli/scripts/accord-avant-le-delai/composer.mjs <dossier de figer.mjs> appli/soignee/accord-avant-le-delai.html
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
const lu = JSON.parse(readFileSync(`${D}/donnees.json`, "utf8"));

// Les dates se lisent comme l'appli les écrit ; la fin du délai suit L221-19 :
// le jour de l'accord ne compte pas, quatorze jours ensuite (`dansDelaiRetractation`).
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const lire = (iso) => {
  const d = new Date(`${iso}T12:00:00Z`);
  const n = d.getUTCDate();
  return { jour: JOURS[d.getUTCDay()], numero: n === 1 ? "1er" : String(n), mois: MOIS[d.getUTCMonth()] };
};
const finIso = new Date(Date.parse(`${lu.signe}T12:00:00Z`) + 14 * 86400_000).toISOString().slice(0, 10);
const pose = lire(lu.jour);
const fin = lire(finIso);
const donnees = {
  ...lu,
  poseLong: `${pose.jour} ${pose.numero} ${pose.mois}`,
  poseCourt: `${pose.jour} ${pose.numero}`,
  finLong: `${fin.jour} ${fin.numero} ${fin.mois}`,
  finCourt: `${fin.numero} ${fin.mois}`,
};

const SMS =
  `Le SMS s'ouvre, prêt à partir : « Bonjour ${lu.client}, je peux commencer vos travaux le ${donnees.poseLong}, ` +
  `avant la fin de votre délai de rétractation. Si cela vous convient, confirmez-le sur cette page. »`;

// Ce qui pilote la planche : la case de sa page, sa réponse, qui décide de ce
// que montre l'onglet « Réponse », et le tiroir du planning, qui se replie pour
// de vrai.
const PILOTE = `
(() => {
  const racine = document.documentElement;
  const mesurer = () => racine.style.setProperty("--haut-planche", document.querySelector(".planche-tete").offsetHeight + "px");
  mesurer();
  addEventListener("resize", mesurer);
  const dit = () => document.querySelector(".planche-dit");
  let minuteur = null;
  const direLong = (t) => { const d = dit(); d.textContent = t; d.classList.add("visible"); clearTimeout(minuteur); minuteur = setTimeout(() => d.classList.remove("visible"), 8000); };
  const guide = document.createElement("button");
  guide.type = "button";
  guide.hidden = true;
  document.body.appendChild(guide);
  const aller = (va, phrase) => {
    guide.dataset.va = va;
    if (phrase) guide.dataset.dit = phrase; else delete guide.dataset.dit;
    guide.click();
  };
  const REPONSES = ${JSON.stringify({
    oui: `${lu.client} confirme le ${donnees.poseLong}.`,
    attendre: `${lu.client} préfère attendre la fin de son délai. Le chantier revient dans « Sans date ».`,
    rien: `${lu.client} n'a pas encore répondu. Répondez à sa place.`,
  })};
  document.addEventListener("submit", (ev) => ev.preventDefault(), true);
  document.addEventListener("change", (ev) => {
    if (!ev.target.matches("[data-case-accord] input")) return;
    const carte = ev.target.closest("[data-carte-accord]");
    carte.querySelector("[data-faut-cocher]").hidden = true;
  }, true);
  document.addEventListener("click", (ev) => {
    // Un message long encore affiché ne doit pas effacer, huit secondes plus
    // tard, celui que ce geste va poser : son minuteur reprend la durée courte.
    if (minuteur) { clearTimeout(minuteur); minuteur = setTimeout(() => dit().classList.remove("visible"), 2600); }
    const t = ev.target;
    // La case se coche pour de vrai ; rien d'autre ne doit répondre au geste.
    if (t.closest("[data-case-accord]")) { ev.stopImmediatePropagation(); return; }
    // Le fond de la feuille la referme, son panneau ne fait rien.
    if (t.matches("[data-fond-feuille]")) { ev.preventDefault(); ev.stopImmediatePropagation(); aller("poser"); return; }
    if (t.closest("[data-panneau]") && !t.closest("button, a, label")) { ev.stopImmediatePropagation(); return; }

    const confirmer = t.closest("[data-confirmer]");
    if (confirmer) {
      const carte = confirmer.closest("[data-carte-accord]");
      if (!carte.querySelector("[data-case-accord] input").checked) {
        ev.preventDefault(); ev.stopImmediatePropagation();
        carte.querySelector("[data-faut-cocher]").hidden = false;
        return;
      }
      racine.dataset.reponse = "oui";
      return;
    }
    if (t.closest("[data-attendre]")) { racine.dataset.reponse = "attendre"; return; }

    const onglet = t.closest('.planche-etapes [data-va="reponse-oui"]');
    if (onglet) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const r = racine.dataset.reponse;
      if (r === "oui") aller("reponse-oui", REPONSES.oui);
      else if (r === "attendre") aller("reponse-attendre", REPONSES.attendre);
      else aller("client", REPONSES.rien);
      return;
    }

    const long = t.closest("[data-long]");
    if (long) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      if (long.dataset.va) aller(long.dataset.va);
      direLong(long.dataset.long);
      return;
    }

    const poignee = t.closest('[data-atlas="poignee-tiroir"]');
    if (poignee) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const ouvert = poignee.getAttribute("aria-expanded") === "true";
      poignee.setAttribute("aria-expanded", String(!ouvert));
      const fleche = poignee.querySelector("svg");
      if (fleche) fleche.style.transform = ouvert ? "none" : "rotate(180deg)";
      const tiroir = poignee.closest("[data-planche]").querySelector("#tiroir-du-bas");
      if (tiroir) { tiroir.style.maxHeight = ouvert ? "0px" : "352px"; tiroir.style.visibility = ouvert ? "hidden" : "visible"; }
    }
  }, true);
})();
`;

function retouches(etat, d) {
  const style = document.createElement("style");
  style.textContent = `
    .planche-tete h1 { margin-top: 0; }
    .planche-tete p:empty { display: none; }
    .planche-tete { position: relative; z-index: 70; }
    .planche-etapes { flex-wrap: nowrap; }
    [data-planche] .fixed.inset-0.z-40 { top: var(--haut-planche, 118px); }
    [data-planche] .atlas-feuille { max-height: calc(100svh - var(--haut-planche, 118px) - 12px) !important; }
    [data-faut-cocher][hidden] { display: none; }
  `;
  document.head.appendChild(style);

  const fabriquer = (html) => {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
  const texte = (racine, mot) =>
    [...racine.querySelectorAll("*")].find((n) => n.childElementCount === 0 && n.textContent.replace(/ /g, " ").trim() === mot);
  const dire = (el, phrase) => el && !el.dataset.va && !el.dataset.long && el.setAttribute("data-dit", phrase);
  const aller = (el, va, phrase) => {
    if (!el) return;
    el.setAttribute("data-va", va);
    if (phrase) el.setAttribute("data-dit", phrase);
  };
  const barreDuBas = (racine) => {
    for (const mot of ["Chantiers", "Planning", "Terminés", "Outils", "Réglages"]) {
      const lien = [...racine.querySelectorAll("a, button")].find((n) => n.textContent.trim() === mot);
      if (lien && !lien.dataset.va) dire(lien, `Dans l'appli : ouvre « ${mot} ».`);
    }
  };
  // Ce que la proposition ne touche pas se dit comme tel, plutôt que de
  // répondre « ouvre … » sur un geste qui n'ouvre rien.
  const commeAujourdhui = (racine) =>
    racine.querySelectorAll("a, button").forEach((b) => {
      if (!b.dataset.va && !b.dataset.dit && !b.dataset.long && !b.hidden) b.setAttribute("data-dit", "Comme aujourd'hui.");
    });
  const QUESTION_PLUS_TARD = `Avant le ${d.finCourt}, la même question. Après, il se pose sans rien demander.`;

  const lePlanning = (p) => {
    barreDuBas(p);
    dire(p.querySelector('[aria-label="Mois précédent"]'), "Comme aujourd'hui : le mois d'avant.");
    dire(p.querySelector('[aria-label="Mois suivant"]'), "Comme aujourd'hui : le mois d'après.");
    p.querySelectorAll('[aria-label^="Retirer le chantier"]').forEach((b) => dire(b, "Comme aujourd'hui : il quitte la liste."));
  };

  // ── POSER : il a touché le jour, il touche le chantier ────────────────
  const poser = etat("poser");
  aller(poser.querySelector(`[data-poser="1"][aria-label^="Poser Pose de clôture"]`), "feuille");
  poser.querySelectorAll('[data-poser="1"]').forEach((b) => {
    if (!b.dataset.va) b.setAttribute("data-long", "Hors de son délai, ou pour un client professionnel, il se pose comme aujourd'hui, sans rien demander.");
  });
  poser.querySelectorAll("[data-jour]").forEach((j) => {
    if (j.getAttribute("data-jour") === d.jour) dire(j, "Le jour est choisi. Touchez Pose de clôture, en bas.");
    else dire(j, QUESTION_PLUS_TARD);
  });
  lePlanning(poser);

  // ── LA FEUILLE : le délai court encore ────────────────────────────────
  const feuille = etat("feuille");
  feuille.querySelectorAll("[data-jour]").forEach((j) => dire(j, QUESTION_PLUS_TARD));
  lePlanning(feuille);
  feuille.appendChild(
    fabriquer(`
<div data-fond-feuille class="fixed inset-0 z-40 flex items-end" style="background-color: rgba(0,0,0,0.35)">
  <div data-panneau data-atlas="feuille-delai" class="atlas-feuille overflow-y-auto rounded-t-[26px] px-6 pb-9 pt-3" style="background-color: var(--atlas-cream, #f5f3ee); max-height: 88svh">
    <button type="button" aria-label="Refermer" data-va="poser" class="mx-auto mb-3 flex h-7 w-full items-center justify-center">
      <span class="h-1 w-10 rounded-full" style="background-color: var(--atlas-line, rgba(28,28,26,0.12))"></span>
    </button>
    <h2 class="mb-2 text-[26px] leading-[1.15]" style="font-family: var(--font-display); color: var(--atlas-ink, #1c1c1a)">Commencer le ${d.poseCourt} ?</h2>
    <p class="mb-6 text-[15px] leading-[1.5]" style="color: var(--atlas-inkSoft, #4a4a44)">${d.client} peut se rétracter jusqu'au ${d.finLong}. Pour commencer avant, elle doit vous le demander.</p>
    <button type="button" data-atlas="demander-accord" data-va="attente" class="atlas-plein h-[52px] w-full cursor-pointer rounded-full text-[15px] font-semibold" style="background-color: var(--atlas-plein, #7d9a6d); color: var(--atlas-card, #faf9f5)">Lui demander son accord</button>
    <button type="button" data-va="poser" data-dit="Après le ${d.finLong}, il se pose sans rien demander." class="mt-4 block w-full cursor-pointer text-center text-[13px]" style="color: var(--atlas-muted, #8a8578)">Choisir un autre jour</button>
  </div>
</div>`)
  );

  // Le message part de son téléphone, comme l'envoi du devis : la planche le lit.
  feuille.querySelector('[data-atlas="demander-accord"]').setAttribute("data-long", d.sms);

  // ── ATTENTE : posé, en attendant son accord ───────────────────────────
  const ligneAttente = (p) => {
    const bloc = p.querySelector('[data-atlas="bloc-chantier"]');
    bloc.querySelector('[data-atlas="nom-du-jour"]').after(
      fabriquer(`<button type="button" data-atlas="attend-accord" data-long="Sans son accord, pas de travaux avant le ${d.finLong}." class="mt-1.5 block cursor-pointer border-0 bg-transparent p-0 text-left text-[14.5px] font-semibold" style="color: var(--atlas-carteAmbreTexte, #806031); font-family: var(--font-body)">Attend l'accord de ${d.client}</button>`)
    );
    return bloc;
  };
  const attente = etat("attente");
  const bloc = ligneAttente(attente);
  bloc.querySelector('[data-atlas="deplacer"]').setAttribute("data-long", `Avant le ${d.finCourt}, la même feuille s'ouvre. Après, il se déplace sans rien demander.`);
  bloc.querySelector('[data-atlas="retirer"]').setAttribute("data-long", "Il revient dans « Sans date », et sa page ne pose plus la question.");
  attente.querySelector('[data-atlas="defaire-la-pose"]')?.setAttribute("data-long", "Il revient dans « Sans date », et sa page ne pose plus la question.");
  attente.querySelectorAll("[data-jour]").forEach((j) => dire(j, "Comme aujourd'hui : le jour s'ouvre."));
  lePlanning(attente);

  // ── CHEZ LE CLIENT : la question, sur sa page de devis ────────────────
  const carte = (contenu) =>
    fabriquer(`
<section data-carte-accord data-atlas="accord-delai" class="mt-6 rounded-md px-3 py-[9px] text-left" style="background-color: var(--atlas-card, #faf9f5)">
  <h2 class="text-[18px] leading-tight" style="font-family: var(--font-display); color: var(--atlas-ink, #1c1c1a)">Votre intervention</h2>
  ${contenu}
</section>`);
  const leClient = (nom, contenu) => {
    const c = etat(nom);
    texte(c, "Votre réponse a bien été enregistrée.").after(carte(contenu));
    dire(c.querySelector('[data-atlas="telecharger-devis"]'), "Comme aujourd'hui : le devis signé en PDF.");
    return c;
  };
  leClient(
    "client",
    `<p class="mt-0.5 text-[15px]" style="color: var(--atlas-ink, #1c1c1a)">Votre artisan peut commencer le ${d.poseLong}.</p>
  <label data-case-accord class="mt-1.5 flex cursor-pointer items-start gap-2.5 rounded-[10px] px-2.5 py-2 text-[13px] leading-[1.32]" style="background-color: var(--atlas-carteAmbreFond, #ede3d2); color: var(--atlas-carteAmbreTexte, #806031)">
    <input type="checkbox" name="demarrageAnticipe" value="oui" class="mt-px h-5 w-5 shrink-0" style="accent-color: var(--atlas-carteAmbreTexte, #806031)">
    <span>Cette date se situe dans mon délai de rétractation de 14 jours.<strong class="font-semibold"> Je demande expressément que les travaux commencent avant sa fin.</strong></span>
  </label>
  <p data-faut-cocher hidden role="alert" class="mx-0.5 mt-1 text-[14px] font-semibold" style="color: var(--atlas-alerte, #9C3B2E)">Cochez la case pour confirmer.</p>
  <div class="mt-2 flex flex-col gap-1.5">
    <button type="button" data-confirmer data-va="client-oui" data-dit="Touchez « Réponse » : c'est ce que voit votre planning." class="atlas-plein min-h-12 rounded-full text-[19px]" style="background-color: var(--atlas-plein, #7d9a6d); color: var(--atlas-card, #faf9f5); font-family: var(--font-display)">Je confirme cette date</button>
    <button type="button" data-attendre data-va="client-attendre" data-dit="Touchez « Réponse » : c'est ce que voit votre planning." class="min-h-[50px] rounded-full px-3 py-1 text-[14.5px] font-medium leading-tight" style="color: var(--atlas-inkSoft, #4a4a44); box-shadow: inset 0 0 0 1.5px var(--atlas-line, rgba(28,28,26,0.12))">Je préfère attendre</button>
  </div>`
  );
  leClient(
    "client-oui",
    `<p class="mt-0.5 text-[15px]" style="color: var(--atlas-ink, #1c1c1a)">${d.poseLong.charAt(0).toUpperCase() + d.poseLong.slice(1)}.</p>
  <p class="mt-1 text-[13px] leading-[1.36]" style="color: var(--atlas-inkSoft, #4a4a44)">Vous avez demandé que les travaux commencent avant la fin de votre délai.</p>`
  );
  leClient(
    "client-attendre",
    `<p class="mt-0.5 text-[15px]" style="color: var(--atlas-ink, #1c1c1a)">Date à convenir.</p>
  <p class="mt-1 text-[13px] leading-[1.36]" style="color: var(--atlas-inkSoft, #4a4a44)">Votre artisan vous proposera un jour après le ${d.finLong}.</p>`
  );

  // ── SA RÉPONSE, au planning ───────────────────────────────────────────
  const oui = etat("reponse-oui");
  oui.querySelector('[data-atlas="pose-a-defaire"]')?.remove();
  lePlanning(oui);
  oui.querySelectorAll("[data-jour]").forEach((j) => dire(j, "Comme aujourd'hui : le jour s'ouvre."));

  const attendre = etat("reponse-attendre");
  const ligne = [...attendre.querySelectorAll('[data-atlas="sans-date"]')].find((l) => l.textContent.includes("Pose de clôture"));
  const quand = ligne && texte(ligne, "en attente d’un jour");
  if (quand) quand.textContent = `après le ${d.finCourt}`;
  attendre.querySelectorAll("[data-jour]").forEach((j) => {
    const apres = j.getAttribute("data-jour") > d.signeFin;
    dire(j, apres ? "Ce jour, puis Pose de clôture : il se pose sans rien demander." : QUESTION_PLUS_TARD);
  });
  lePlanning(attendre);

  for (const nom of ["poser", "feuille", "attente", "reponse-oui", "reponse-attendre", "client", "client-oui", "client-attendre"]) commeAujourdhui(etat(nom));

  // Les liens et les formulaires de l'appli ne mènent nulle part ici.
  document.querySelectorAll("a[href]").forEach((a) => a.removeAttribute("href"));
  document.querySelectorAll('button[type="submit"]').forEach((b) => b.setAttribute("type", "button"));
  document.querySelectorAll("form").forEach((f) => f.removeAttribute("action"));
  document.querySelectorAll('link[rel="preload"], link[rel="prefetch"]').forEach((l) => l.remove());
}

const taille = await composer({
  css,
  titre: "Commencer avant la fin du délai",
  surtitre: "",
  etapes: [
    { va: "poser", mot: "Poser" },
    { va: "attente", mot: "Attente" },
    { va: "client", mot: "Client" },
    { va: "reponse-oui", mot: "Réponse" },
  ],
  etats: [
    { nom: "poser", corps: etats.planningPoser },
    { nom: "feuille", etape: "poser", corps: etats.planningPoser },
    { nom: "attente", corps: etats.planningPose },
    { nom: "client", corps: etats.clientApres },
    { nom: "client-oui", etape: "client", corps: etats.clientApres },
    { nom: "client-attendre", etape: "client", corps: etats.clientApres },
    { nom: "reponse-oui", corps: etats.planningPose },
    { nom: "reponse-attendre", etape: "reponse-oui", corps: etats.planningSansJour },
  ],
  retouches,
  donnees: { ...donnees, signeFin: finIso, sms: SMS },
  scriptEnPlus: PILOTE,
  sortie,
});
console.log("planche", taille, "octets");
