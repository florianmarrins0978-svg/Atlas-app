// Compose « Ajouter au jour » sur le VRAI planning, figé par `figer.mjs`
// (`CLAUDE.md` §3 bis, 2 quinquies). Sa demande du 7 décembre 2026 : *« fais-moi
// aussi quelque chose de mieux à partir du moment où je clique sur ajouter
// pour choisir un client ou autre chose »*, et le même mot que pour la durée :
// que ça fasse professionnel.
//
// CE QUI NE VA PAS AUJOURD'HUI, relevé sur les écrans figés :
//   - « Ajouter » ouvre trois mots en or sur une ligne (« Client en attente »,
//     « Un client », « Autre chose ») : un pas de plus, et rien ne dit ce que
//     chacun ouvre ;
//   - « Client en attente » montre le nom du CHANTIER (« Reprise de toiture »),
//     jamais celui du client ;
//   - une fois dedans, plus rien ne dit où l'on est, et l'on ne passe de « Un
//     client » à « Autre chose » qu'en revenant en arrière ;
//   - les boutons changent de forme d'un écran à l'autre (capsules
//     « Annuler », « Ajouter », « Poser » sur des lignes séparées).
//
// LES DEUX PROPOSITIONS ont le même contenu, seul le contenant change :
//   - deux onglets en haut, « Un client » et « Autre chose » (le trait d'or
//     sous l'onglet pris, comme la barre du bas) : on arrive directement sur
//     « Un client », le cas le plus courant, et l'on change d'onglet sans
//     revenir en arrière ;
//   - « Client en attente » devient une liste SOUS la recherche, avant même
//     de taper : le client, puis son chantier, puis « Poser » ;
//   - un nom tapé : les clients connus en lignes, ou « Nouveau client » et
//     les trois cases de sa fiche ;
//   - la durée de la B, en cases (en attente de son choix de couleur sur
//     `duree-sans-noir.html`), puis Annuler et Poser sur une seule ligne.
//   DANS LA CARTE : tout s'ouvre à la place d'« Ajouter », comme aujourd'hui.
//   EN FEUILLE : une feuille monte du bas (le dessin de `BottomSheet.tsx`),
//   et « Annuler » et « Poser » restent en bas, toujours visibles, même
//   clavier ouvert.
//
// Le tiroir « À poser sur… » est retiré des écrans, comme sur les planches de
// la durée : ses captures n'en ont pas. Usage :
//   node appli/scripts/ajouter-au-jour/composer.mjs <dossier de figer.mjs> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
import { enHauteurStable } from "../_hauteur-stable.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (f) => {
  const c = JSON.parse(readFileSync(`${S}/${f}.json`, "utf8"));
  return { ...c, html: enHauteurStable(c.html) };
};

// Les clients de la base de démonstration (inventés), et le chantier qui
// attend un jour : c'est ce que la vraie recherche aurait rendu.
const DONNEES = {
  jour: "mardi 15 décembre",
  clients: [
    { nom: "M. Bernard", sous: "06 12 34 56 78" },
    { nom: "M. Faucher", sous: "07 11 22 33 44" },
    { nom: "M. Garnier", sous: "4 rue des Tilleuls, 78200 Buchelay" },
    { nom: "Mme Aubry", sous: "06 55 44 33 22" },
    { nom: "Mme Costa", sous: "06 98 76 54 32" },
  ],
  attente: [{ nom: "M. Faucher", chantier: "Reprise de toiture" }],
};

const AUJ = ["ajout-voies", "ajout-attente", "ajout-client", "ajout-connu", "ajout-inconnu", "ajout-temps"];
const etats = [
  { nom: "auj", corps: lire("ajout-ferme") },
  ...AUJ.map((f) => ({ nom: `auj-${f.slice(6)}`, etape: "auj", corps: lire(f) })),
  { nom: "carte", corps: lire("ajout-ferme") },
  { nom: "feuille", corps: lire("ajout-ferme") },
  { nom: "modele-connu", corps: lire("ajout-connu") },
];

const ETAPES = [
  { va: "auj", mot: "Aujourd’hui" },
  { va: "carte", mot: "Dans la carte" },
  { va: "feuille", mot: "En feuille" },
];

// Jouée dans la page : elle ne voit rien de ce fichier, sauf `d` (DONNEES).
const retouches = (etat, d) => {
  const DITS = {
    auj: "Votre écran tel qu’il est. Touchez Ajouter.",
    carte: "Au même endroit. Touchez Ajouter.",
    feuille: "Une feuille qui monte. Touchez Ajouter.",
  };
  document.querySelectorAll(".planche-etapes button").forEach((b) => (b.dataset.dit = DITS[b.dataset.va]));
  const tous = ["auj", "auj-voies", "auj-attente", "auj-client", "auj-connu", "auj-inconnu", "auj-temps", "carte", "feuille"];
  for (const nom of tous) {
    const e = etat(nom);
    e.querySelector('[data-atlas="tiroir-planning"]')?.remove();
    e.querySelectorAll("button, a").forEach((b) => {
      b.dataset.dit = "La planche ne change que le geste Ajouter.";
    });
  }

  // AUJOURD'HUI : les vrais écrans, enchaînés par les vrais gestes.
  const va = (nom, sel, cible) => etat(nom).querySelectorAll(sel).forEach((b) => { b.dataset.va = cible; delete b.dataset.dit; });
  va("auj", '[data-atlas="ajouter"]', "auj-voies");
  va("auj-voies", '[data-atlas="ajouter"]', "auj");
  va("auj-voies", '[data-atlas="voie-chantier"]', "auj-attente");
  va("auj-voies", '[data-atlas="voie-client"]', "auj-client");
  va("auj-voies", '[data-atlas="voie-temps"]', "auj-temps");
  for (const n of ["auj-attente", "auj-client", "auj-connu", "auj-inconnu", "auj-temps"]) va(n, '[data-atlas="annuler-ajout"]', "auj-voies");
  for (const n of ["auj-connu", "auj-inconnu"]) va(n, '[data-atlas="effacer-recherche"]', "auj-client");
  etat("auj-attente").querySelectorAll("[data-qui]").forEach((b) => {
    b.dataset.dit = `Dans l’appli : le chantier ${b.textContent.trim()} est posé le ${d.jour}, sur la durée de son devis.`;
  });
  etat("auj-connu").querySelectorAll('[data-atlas="client-trouve"]').forEach((b) => {
    b.dataset.dit = `Dans l’appli : ${b.textContent.trim()} est retenu, il reste le moment et Poser.`;
  });
  for (const n of ["auj-client", "auj-connu", "auj-inconnu", "auj-temps"]) {
    etat(n).querySelectorAll('[data-atlas="quand-poser"]').forEach((b) => { b.dataset.moment = "1"; delete b.dataset.dit; });
    etat(n).querySelectorAll('[data-atlas="poser-le-client"], [data-atlas="poser-le-temps"]').forEach((b) => { b.classList.add("aj-poser-auj"); delete b.dataset.dit; });
  }
  etat("auj-temps").querySelector('[data-atlas="temps-ajouter-travail"]').dataset.dit = "Dans l’appli : le travail s’ajoute à la liste.";

  // LE MODÈLE : la vraie recherche, avec sa croix ; elle sert aux deux propositions.
  const rechercheVraie = etat("modele-connu").querySelector('[data-atlas="nom-du-client"]').parentElement;
  const STYLE_CHAMP = "box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12)); background: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a); min-height: 48px; font-size: 16px;";
  const CLASSE_CHAMP = "mt-2 w-full rounded-[9px] border-0 px-3 py-3 outline-none";
  const entree = (atlas, quoi, type = "text") =>
    `<input data-atlas="${atlas}" placeholder="${quoi}" aria-label="${quoi}" type="${type}" class="${CLASSE_CHAMP}" style="${STYLE_CHAMP}">`;
  const COCHE = `<svg class="dn-coche" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8.6l3.2 3.2L13 4.9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const duree = () =>
    `<div class="dn-duree"><div class="dn-tete"><span class="dn-titre">Durée du chantier</span>` +
    `<span class="dn-valeur dn-vide" aria-live="polite">À choisir</span></div>` +
    `<div class="dn-choix dn-cases" role="group" aria-label="Durée du chantier">` +
    `<button type="button" aria-pressed="false" data-dn="matin" data-atlas="quand-poser" data-quand="matin"><span class="dn-case" aria-hidden="true">${COCHE}</span><span>Matin</span></button>` +
    `<button type="button" aria-pressed="false" data-dn="apres_midi" data-atlas="quand-poser" data-quand="apres_midi"><span class="dn-case" aria-hidden="true">${COCHE}</span><span>Après-midi</span></button>` +
    `</div></div>`;
  const panneau = (mode) =>
    `<div class="aj-panneau" data-mode="${mode}">` +
    (mode === "feuille"
      ? `<div class="aj-feuille-tete"><button type="button" class="aj-poignee" data-aj="fermer" aria-label="Refermer"><span></span></button>` +
        `<p class="aj-feuille-titre">${d.jour.charAt(0).toUpperCase() + d.jour.slice(1)}</p></div>`
      : "") +
    `<div class="aj-onglets" role="tablist" aria-label="Ajouter">` +
    `<button type="button" role="tab" aria-selected="true" data-aj-onglet="client" data-atlas="voie-client">Un client</button>` +
    `<button type="button" role="tab" aria-selected="false" data-aj-onglet="temps" data-atlas="voie-temps">Autre chose</button></div>` +
    `<div class="aj-corps">` +
    `<section data-aj-vue="client">` +
    `<div class="aj-recherche"></div>` +
    `<div class="aj-attente"><p class="aj-rubrique">En attente d’un jour</p>` +
    d.attente
      .map(
        (a) =>
          `<button type="button" class="aj-ligne" data-atlas="voie-chantier" data-aj-attente="${a.nom}" data-dit="Dans l’appli : ${a.nom} est posé le ${d.jour}, sur la durée de son devis.">` +
          `<span class="aj-texte"><span class="aj-nom">${a.nom}</span><span class="aj-sous">${a.chantier}</span></span><span class="aj-mot">Poser</span></button>`,
      )
      .join("") +
    `</div>` +
    `<div class="aj-trouves" hidden></div>` +
    `<div class="aj-retenu" hidden></div>` +
    `<div class="aj-nouveau" hidden><p class="aj-note" data-atlas="fiche-a-creer">Nouveau client, sa fiche sera créée.</p>` +
    entree("fiche-telephone", "Téléphone", "tel") + entree("fiche-email", "E-mail", "email") + entree("fiche-adresse", "Adresse du chantier") +
    `</div>` +
    duree() +
    `</section>` +
    `<section data-aj-vue="temps" hidden>` +
    entree("quoi-cest", "Un nom, un rendez-vous, une livraison") + entree("temps-adresse", "Adresse") + entree("temps-telephone", "Téléphone", "tel") +
    `<p class="aj-rubrique aj-rubrique-haute">Travaux à faire</p><ul class="aj-travaux"></ul>` +
    `<div class="aj-travail">${entree("temps-travail", "Ajouter un travail")}<button type="button" class="aj-plus" data-atlas="temps-ajouter-travail" aria-label="Ajouter le travail">` +
    `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>` +
    duree() +
    `<p class="aj-note">Sans fiche client : pas de devis ni de facture dans Cause.</p>` +
    `</section></div>` +
    `<div class="aj-pied"><button type="button" class="aj-annuler" data-aj="fermer" data-atlas="annuler-ajout">Annuler</button>` +
    `<button type="button" class="aj-poser" data-atlas="poser-le-client">Poser</button></div>` +
    `</div>`;

  for (const mode of ["carte", "feuille"]) {
    const e = etat(mode);
    e.dataset.ajMode = mode;
    const ajouter = e.querySelector('[data-atlas="ajouter"]');
    delete ajouter.dataset.dit;
    ajouter.dataset.aj = "ouvrir";
    const lieu = ajouter.parentElement;
    const html = panneau(mode);
    if (mode === "carte") {
      lieu.insertAdjacentHTML("afterend", html);
      lieu.nextElementSibling.hidden = true;
    } else {
      e.insertAdjacentHTML("beforeend", `<div class="aj-voile" hidden><div class="aj-feuille">${html}</div></div>`);
    }
    e.querySelectorAll(".aj-recherche").forEach((r) => r.append(rechercheVraie.cloneNode(true)));
    e.querySelectorAll('.aj-recherche [data-atlas="nom-du-client"]').forEach((i) => (i.value = ""));
    e.querySelectorAll('.aj-recherche [data-atlas="effacer-recherche"]').forEach((b) => { b.hidden = true; delete b.dataset.dit; });
    e.dataset.clients = JSON.stringify(d.clients);
  }
  etat("modele-connu").remove();

  // Les étapes restent en haut pendant qu'on fait défiler.
  const ancienne = document.querySelector(".planche-etapes");
  const barre = document.createElement("nav");
  barre.className = "planche-etapes aj-nav";
  barre.setAttribute("aria-label", "Étapes");
  ["auj", "carte", "feuille"].forEach((v) => barre.append(ancienne.querySelector(`button[data-va="${v}"]`)));
  ancienne.remove();
  document.querySelector(".planche-tete").after(barre);
};

// Les gestes : écoutés à la descente pour passer avant le script de la
// planche ; un geste traité ici s'arrête, sauf « Poser » et les lignes qui
// disent ce qu'elles feraient : leur phrase passe par la bulle de la planche.
const SCRIPT = `
(() => {
  const QUAND = { matin: "une demi-journée, le matin", apres_midi: "une demi-journée, l’après-midi", journee: "toute la journée" };
  const VALEUR = { matin: "Une demi-journée", apres_midi: "Une demi-journée", journee: "Une journée" };
  const visible = () => document.querySelector("[data-planche]:not([hidden])");
  const sansAccent = (t) => t.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase();
  const pose = (nom) => (/^Mme /.test(nom) ? "posée" : "posé");
  const momentDe = (racine) => {
    const choix = racine.querySelector(".dn-choix");
    if (choix) {
      const m = choix.querySelector('[data-dn="matin"]').getAttribute("aria-pressed") === "true";
      const a = choix.querySelector('[data-dn="apres_midi"]').getAttribute("aria-pressed") === "true";
      return m && a ? "journee" : m ? "matin" : a ? "apres_midi" : null;
    }
    const b = racine.querySelector('[data-moment][aria-pressed="true"]');
    return b ? b.dataset.quand : null;
  };
  const vue = (p) => p.querySelector("[data-aj-vue]:not([hidden])");
  const nomDuClient = (p) => {
    const r = p.querySelector(".aj-retenu");
    if (!r.hidden) return r.dataset.nom;
    const v = p.querySelector('.aj-recherche [data-atlas="nom-du-client"]').value.trim();
    return v.length >= 2 ? v : null;
  };
  const peindre = (p) => {
    const v = vue(p);
    const moment = momentDe(v);
    const choix = v.querySelector(".dn-choix");
    choix.classList.toggle("dn-entiere", moment === "journee");
    const valeur = v.querySelector(".dn-valeur");
    valeur.textContent = moment ? VALEUR[moment] : "À choisir";
    valeur.classList.toggle("dn-vide", !moment);
    const qui = v.dataset.ajVue === "client" ? nomDuClient(p) : (v.querySelector('[data-atlas="quoi-cest"]').value.trim().length >= 2 ? "x" : null);
    p.querySelector(".aj-poser").classList.toggle("dn-pret", Boolean(moment && qui));
  };
  const chercher = (p) => {
    const e = p.closest("[data-planche]");
    const champ = p.querySelector('.aj-recherche [data-atlas="nom-du-client"]');
    const mot = champ.value.trim();
    p.querySelector('.aj-recherche [data-atlas="effacer-recherche"]').hidden = mot.length === 0;
    const trouves = p.querySelector(".aj-trouves"), nouveau = p.querySelector(".aj-nouveau"), attente = p.querySelector(".aj-attente");
    p.querySelector(".aj-retenu").hidden = true;
    p.querySelector(".aj-recherche").hidden = false;
    attente.hidden = mot.length > 0;
    if (mot.length < 2) { trouves.hidden = true; nouveau.hidden = true; peindre(p); return; }
    const clients = JSON.parse(e.dataset.clients).filter((c) => sansAccent(c.nom).includes(sansAccent(mot)));
    trouves.innerHTML = clients.map((c) =>
      '<button type="button" class="aj-ligne" data-atlas="client-trouve" data-aj-client="' + c.nom + '" data-aj-sous="' + c.sous + '">' +
      '<span class="aj-texte"><span class="aj-nom">' + c.nom + '</span><span class="aj-sous">' + c.sous + '</span></span><span class="aj-mot">Choisir</span></button>').join("");
    trouves.hidden = clients.length === 0;
    nouveau.hidden = clients.length > 0;
    peindre(p);
  };
  const retenir = (p, nom, sous) => {
    const r = p.querySelector(".aj-retenu");
    r.dataset.nom = nom;
    r.innerHTML = '<div class="aj-ligne aj-ligne-prise" data-atlas="client-retenu"><span class="aj-coche-ronde" aria-hidden="true">' +
      '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M3 8.6l3.2 3.2L13 4.9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
      '<span class="aj-texte"><span class="aj-nom">' + nom + '</span><span class="aj-sous">' + sous + '</span></span>' +
      '<button type="button" class="aj-mot" data-aj="changer">Changer</button></div>';
    r.hidden = false;
    p.querySelector(".aj-trouves").hidden = true;
    p.querySelector(".aj-nouveau").hidden = true;
    p.querySelector('.aj-recherche [data-atlas="nom-du-client"]').value = nom;
    // Le nom retenu prend la place de la recherche : il ne s'écrit pas deux fois.
    p.querySelector(".aj-recherche").hidden = true;
    peindre(p);
  };
  const remettre = (p) => {
    p.querySelectorAll("input").forEach((i) => (i.value = ""));
    p.querySelectorAll("[data-dn]").forEach((b) => b.setAttribute("aria-pressed", "false"));
    p.querySelector(".aj-travaux").innerHTML = "";
    p.querySelectorAll("[data-aj-onglet]").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.ajOnglet === "client")));
    p.querySelectorAll("[data-aj-vue]").forEach((v) => (v.hidden = v.dataset.ajVue !== "client"));
    chercher(p);
    p.querySelectorAll("[data-aj-vue]").forEach((v) => { v.querySelector(".dn-valeur").textContent = "À choisir"; v.querySelector(".dn-valeur").classList.add("dn-vide"); v.querySelector(".dn-choix").classList.remove("dn-entiere"); });
  };
  const ouvrir = (e) => {
    const p = e.querySelector(".aj-panneau");
    remettre(p);
    if (e.dataset.ajMode === "carte") {
      e.querySelector('[data-aj="ouvrir"]').parentElement.hidden = true;
      p.hidden = false;
      caler();
    } else {
      const voile = e.querySelector(".aj-voile");
      voile.hidden = false;
      requestAnimationFrame(() => voile.classList.add("aj-ouverte"));
      document.documentElement.classList.add("aj-fige");
    }
  };
  const fermer = (e) => {
    if (e.dataset.ajMode === "carte") {
      e.querySelector(".aj-panneau").hidden = true;
      e.querySelector('[data-aj="ouvrir"]').parentElement.hidden = false;
      caler();
    } else {
      const voile = e.querySelector(".aj-voile");
      voile.classList.remove("aj-ouverte");
      document.documentElement.classList.remove("aj-fige");
      setTimeout(() => (voile.hidden = true), 260);
    }
  };
  // L'écran s'ouvre sur la carte du jour ; un panneau ouvert dans la carte se montre en entier.
  const caler = () => {
    const e = visible();
    const tete = document.querySelector(".aj-nav");
    const barre = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--atlas-barre")) || 48;
    const carte = e.querySelector('[data-atlas="carte-jour"]');
    if (!carte) return;
    const y = (el) => el.getBoundingClientRect().top + window.scrollY;
    const haut = y(carte) - tete.offsetHeight - 6;
    const bas = carte.getBoundingClientRect().bottom + window.scrollY - (window.innerHeight - barre - 14);
    window.scrollTo(0, Math.max(haut, bas));
  };
  const allerA = (nom) => {
    const b = document.createElement("button");
    b.dataset.va = nom;
    b.hidden = true;
    document.body.append(b);
    b.click();
    b.remove();
  };

  document.addEventListener("input", (ev) => {
    const p = ev.target.closest(".aj-panneau");
    if (p) {
      if (ev.target.matches('[data-atlas="nom-du-client"]')) chercher(p);
      else peindre(p);
      return;
    }
    // AUJOURD'HUI : un nom tapé mène au vrai écran qui lui répond.
    const e = ev.target.closest('[data-planche^="auj-"]');
    if (e && ev.target.matches('[data-atlas="nom-du-client"]')) {
      const mot = ev.target.value;
      if (mot.trim().length < 2) return;
      const connu = /ber/i.test(mot) && e.dataset.planche !== "auj-connu";
      const cible = connu ? "auj-connu" : /ber/i.test(mot) ? null : e.dataset.planche !== "auj-inconnu" ? "auj-inconnu" : null;
      if (!cible) return;
      allerA(cible);
      const champ = document.querySelector('[data-planche="' + cible + '"] [data-atlas="nom-du-client"]');
      champ.value = mot;
      champ.focus();
    }
  }, true);

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && ev.target.matches('.aj-panneau [data-atlas="temps-travail"]')) {
      ev.preventDefault();
      ev.target.closest(".aj-travail").querySelector(".aj-plus").click();
    }
  }, true);

  document.addEventListener("click", (ev) => {
    const e = visible();
    // AUJOURD'HUI : ses trois mots se touchent comme dans l'appli, un seul retenu.
    const mot = ev.target.closest("[data-moment]");
    if (mot) {
      ev.stopPropagation();
      mot.parentElement.querySelectorAll("[data-moment]").forEach((b) => {
        const oui = b === mot;
        b.setAttribute("aria-pressed", String(oui));
        b.style.color = oui ? "var(--atlas-ink, #1c1c1a)" : "var(--atlas-or, #B98B47)";
        b.style.textDecorationLine = oui ? "underline" : "none";
      });
      return;
    }
    const posAuj = ev.target.closest(".aj-poser-auj");
    if (posAuj) {
      const m = momentDe(e);
      const nom = e.querySelector('[data-atlas="nom-du-client"]')?.value.trim() || e.querySelector('[data-atlas="quoi-cest"]')?.value.trim() || "";
      posAuj.dataset.dit = nom.length >= 2 && m ? "Dans l’appli : « " + nom + " » prend le " + ${JSON.stringify(DONNEES.jour)} + ", " + QUAND[m] + "." : "Dans l’appli : rien n’est posé tant que le nom manque.";
      return;
    }
    if (ev.target.closest(".planche-etapes button, [data-va]")) { setTimeout(caler, 40); return; }
    if (!e || !e.dataset.ajMode) return;
    const p = e.querySelector(".aj-panneau");
    // Le voile seul referme : un toucher dans la feuille n'y arrive jamais.
    if (ev.target.matches(".aj-voile")) { ev.stopPropagation(); fermer(e); return; }
    // Un client en attente se pose d'un geste, comme dans l'appli : sa phrase passe, puis tout se referme.
    if (ev.target.closest("[data-aj-attente]")) { setTimeout(() => fermer(e), 900); return; }
    const geste = ev.target.closest("[data-aj], [data-aj-onglet], [data-dn], [data-aj-client], .aj-plus, .aj-retirer, .aj-poser, .aj-panneau [data-atlas='effacer-recherche']");
    if (!geste) return;
    if (geste.matches(".aj-poser")) {
      const v = vue(p);
      const m = momentDe(v);
      const qui = v.dataset.ajVue === "client" ? nomDuClient(p) : v.querySelector('[data-atlas="quoi-cest"]').value.trim();
      const jour = ${JSON.stringify(DONNEES.jour)};
      if (!qui || qui.length < 2) geste.dataset.dit = v.dataset.ajVue === "client" ? "Il manque le nom du client." : "Il manque ce que c’est.";
      else if (!m) geste.dataset.dit = "Il manque la durée : le matin, l’après-midi, ou les deux.";
      else if (v.dataset.ajVue === "temps") geste.dataset.dit = "Dans l’appli : « " + qui + " » prend le " + jour + ", " + QUAND[m] + ".";
      else geste.dataset.dit = "Dans l’appli : " + qui + " est " + pose(qui) + " le " + jour + ", " + QUAND[m] + (p.querySelector(".aj-nouveau").hidden ? "." : ", et sa fiche est créée.");
      if (qui && qui.length >= 2 && m) setTimeout(() => fermer(e), 900);
      return;
    }
    ev.stopPropagation();
    ev.preventDefault();
    if (geste.dataset.aj === "ouvrir") return ouvrir(e);
    if (geste.dataset.aj === "fermer") return fermer(e);
    if (geste.dataset.aj === "changer") {
      p.querySelector('.aj-recherche [data-atlas="nom-du-client"]').value = "";
      chercher(p);
      p.querySelector('.aj-recherche [data-atlas="nom-du-client"]').focus();
      return;
    }
    if (geste.matches("[data-atlas='effacer-recherche']")) {
      const c = p.querySelector('.aj-recherche [data-atlas="nom-du-client"]');
      c.value = "";
      chercher(p);
      c.focus();
      return;
    }
    if (geste.dataset.ajOnglet) {
      p.querySelectorAll("[data-aj-onglet]").forEach((t) => t.setAttribute("aria-selected", String(t === geste)));
      p.querySelectorAll("[data-aj-vue]").forEach((v) => (v.hidden = v.dataset.ajVue !== geste.dataset.ajOnglet));
      peindre(p);
      return;
    }
    if (geste.dataset.dn) {
      geste.setAttribute("aria-pressed", String(geste.getAttribute("aria-pressed") !== "true"));
      peindre(p);
      return;
    }
    if (geste.dataset.ajClient) return retenir(p, geste.dataset.ajClient, geste.dataset.ajSous);
    if (geste.matches(".aj-plus")) {
      const champ = geste.closest(".aj-travail").querySelector("input");
      const t = champ.value.trim();
      if (!t) { champ.focus(); return; }
      const li = document.createElement("li");
      li.className = "aj-fait";
      li.innerHTML = '<span class="aj-rond" aria-hidden="true"></span><span class="aj-fait-texte"></span><button type="button" class="aj-retirer" aria-label="Retirer">×</button>';
      li.querySelector(".aj-fait-texte").textContent = t;
      p.querySelector(".aj-travaux").append(li);
      champ.value = "";
      champ.focus();
      return;
    }
    if (geste.matches(".aj-retirer")) geste.closest("li").remove();
  }, true);
  window.addEventListener("load", () => setTimeout(caler, 60));
})();
`;

const css =
  enHauteurStable(readFileSync(`${S}/css.txt`, "utf8")) +
  `
.aj-nav{position:sticky;top:0;z-index:80;display:flex;gap:8px;padding:10px 22px 11px;background:var(--atlas-cream,#f5f3ee);
  border-bottom:1px solid var(--atlas-line,rgba(28,28,26,.12))}
.aj-nav button{min-height:36px}
.planche-tete{border-bottom:0}
html.aj-fige{overflow:hidden}

/* LE PANNEAU, le même dans la carte et dans la feuille. */
.aj-panneau{margin-top:10px}
.aj-onglets{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid var(--atlas-line,rgba(28,28,26,.12))}
.aj-onglets button{position:relative;min-height:46px;border:0;background:none;font:inherit;font-size:15.5px;color:var(--atlas-inkSoft,#4a4a44);cursor:pointer;-webkit-tap-highlight-color:transparent}
.aj-onglets button[aria-selected="true"]{color:var(--atlas-ink,#1c1c1a);font-weight:600}
.aj-onglets button[aria-selected="true"]::after{content:"";position:absolute;left:24%;right:24%;bottom:-1px;height:2px;border-radius:2px;background:var(--atlas-or,#B98B47)}
.aj-recherche{margin-top:6px}
.aj-recherche[hidden],.aj-retenu[hidden],.aj-trouves[hidden],.aj-nouveau[hidden],.aj-attente[hidden]{display:none}
.aj-retenu{margin-top:6px}
.aj-rubrique{margin:18px 0 2px;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--atlas-inkSoft,#4a4a44)}
.aj-rubrique-haute{margin-top:16px}
.aj-ligne{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:8px 0;border:0;border-bottom:1px solid var(--atlas-line,rgba(28,28,26,.12));
  background:none;font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
.aj-texte{display:flex;flex-direction:column;min-width:0;flex:1}
.aj-nom{font-size:16px;color:var(--atlas-ink,#1c1c1a)}
.aj-sous{margin-top:2px;font-size:13.5px;color:var(--atlas-inkSoft,#4a4a44);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.aj-mot{flex:none;min-height:44px;padding:0;border:0;background:none;font:inherit;font-size:15px;font-weight:600;color:var(--atlas-or,#B98B47);cursor:pointer}
.aj-trouves{margin-top:4px}
.aj-ligne-prise{cursor:default}
.aj-coche-ronde{display:flex;align-items:center;justify-content:center;flex:none;width:24px;height:24px;border-radius:999px;background:var(--atlas-or,#B98B47);color:var(--atlas-card,#faf9f5)}
.aj-note{margin:14px 0 0;font-size:13.5px;color:var(--atlas-inkSoft,#4a4a44)}
.aj-nouveau .aj-note{margin:12px 0 2px}
.aj-travaux{margin:2px 0 0;padding:0;list-style:none}
.aj-fait{display:flex;align-items:center;gap:10px;min-height:44px;font-size:15px;color:var(--atlas-ink,#1c1c1a)}
.aj-rond{flex:none;width:20px;height:20px;border-radius:999px;box-shadow:inset 0 0 0 1.5px var(--atlas-muted,#8a8578)}
.aj-fait-texte{flex:1;min-width:0}
.aj-retirer{flex:none;width:44px;height:44px;border:0;background:none;font-size:20px;line-height:1;color:var(--atlas-muted,#8a8578);cursor:pointer}
.aj-travail{display:flex;align-items:flex-end;gap:8px}
.aj-travail input{flex:1;min-width:0}
.aj-plus{display:flex;align-items:center;justify-content:center;flex:none;width:48px;height:48px;border:0;border-radius:9px;
  background:var(--atlas-card,#faf9f5);box-shadow:inset 0 0 0 1px var(--atlas-line,rgba(28,28,26,.12));color:var(--atlas-or,#B98B47);cursor:pointer}
.aj-pied{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:20px;padding-top:14px;border-top:1px solid var(--atlas-line,rgba(28,28,26,.12))}
.aj-annuler{min-height:44px;padding:0 4px;border:0;background:none;font:inherit;font-size:15px;color:var(--atlas-inkSoft,#4a4a44);cursor:pointer;-webkit-tap-highlight-color:transparent}
.aj-poser{min-height:44px;min-width:124px;padding:0 26px;border-radius:999px;border:1px solid var(--atlas-line,rgba(28,28,26,.12));background:var(--atlas-card,#faf9f5);
  font:inherit;font-size:15px;font-weight:600;color:var(--atlas-muted,#8a8578);cursor:pointer;-webkit-tap-highlight-color:transparent;
  transition:background-color 200ms ease,color 200ms ease,border-color 200ms ease}
.aj-poser.dn-pret{border-color:var(--atlas-plein,#7d9a6d);background:var(--atlas-plein,#7d9a6d);color:var(--atlas-card,#faf9f5)}
.aj-panneau button:focus-visible{outline:2px solid var(--atlas-or,#B98B47);outline-offset:2px;border-radius:8px}

/* EN FEUILLE : le dessin de BottomSheet.tsx (voile, crème, 26 px en haut, poignée). */
.aj-voile{position:fixed;inset:0;z-index:70;display:flex;align-items:flex-end;background:rgba(0,0,0,0);transition:background-color 240ms ease}
.aj-voile.aj-ouverte{background:rgba(0,0,0,.35)}
.aj-feuille{width:100%;max-width:var(--atlas-largeur,448px);margin-inline:auto;max-height:calc(100svh - 74px);min-height:min(660px,calc(100svh - 74px));display:flex;flex-direction:column;
  border-radius:26px 26px 0 0;background:var(--atlas-cream,#f5f3ee);transform:translateY(100%);transition:transform 320ms cubic-bezier(.16,1,.3,1)}
.aj-ouverte .aj-feuille{transform:none}
.aj-feuille .aj-panneau{flex:1;display:flex;flex-direction:column;min-height:0;margin:0}
.aj-feuille-tete{padding:12px 24px 0}
.aj-poignee{display:flex;align-items:center;justify-content:center;width:100%;height:28px;margin-bottom:4px;border:0;background:none;cursor:pointer}
.aj-poignee span{width:40px;height:4px;border-radius:999px;background:var(--atlas-line,rgba(28,28,26,.12))}
.aj-feuille-titre{margin:0 0 6px;font-family:var(--font-display);font-size:24px;line-height:1.15;color:var(--atlas-ink,#1c1c1a)}
.aj-feuille .aj-onglets{margin:0 24px}
.aj-feuille .aj-corps{flex:1;min-height:0;overflow-y:auto;padding:0 24px 18px;overscroll-behavior:contain}
.aj-feuille .aj-pied{margin:0;padding:12px 24px calc(14px + env(safe-area-inset-bottom));background:var(--atlas-cream,#f5f3ee)}

/* LA DURÉE : la B, en cases (en attente de son choix de couleur). */
.dn-duree{margin-top:20px}
.dn-tete{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:8px}
.dn-titre{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--atlas-inkSoft,#4a4a44)}
.dn-valeur{font-size:14px;color:var(--atlas-ink,#1c1c1a)}
.dn-valeur.dn-vide{color:var(--atlas-inkSoft,#4a4a44)}
.dn-choix button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.dn-coche{display:block}
.dn-cases{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.dn-cases button{display:flex;align-items:center;gap:10px;min-height:48px;padding:0 12px;border:0;border-radius:9px;
  background:var(--atlas-card,#faf9f5);box-shadow:inset 0 0 0 1px var(--atlas-line,rgba(28,28,26,.12));
  font-size:16px;color:var(--atlas-inkSoft,#4a4a44);transition:box-shadow 180ms ease,background-color 180ms ease,color 180ms ease}
.dn-case{display:flex;align-items:center;justify-content:center;flex:none;width:20px;height:20px;border-radius:5px;
  box-shadow:inset 0 0 0 1.5px var(--atlas-line,rgba(28,28,26,.12));color:transparent;transition:background-color 180ms ease,box-shadow 180ms ease,color 180ms ease}
.dn-cases button[aria-pressed="true"]{background:color-mix(in srgb, var(--atlas-or, #B98B47) 10%, var(--atlas-card, #faf9f5));box-shadow:inset 0 0 0 1.5px var(--atlas-or,#B98B47);color:var(--atlas-ink,#1c1c1a);font-weight:600}
.dn-cases button[aria-pressed="true"] .dn-case{background:var(--atlas-or,#B98B47);box-shadow:none;color:var(--atlas-card,#faf9f5)}
@media (prefers-reduced-motion:reduce){.aj-voile,.aj-feuille,.aj-poser,.dn-cases button,.dn-case{transition:none}}
`;

const taille = await composer({
  css,
  etats,
  etapes: ETAPES,
  titre: "Ajouter au jour",
  surtitre: "Planche, le vrai écran",
  retouches,
  donnees: DONNEES,
  scriptEnPlus: SCRIPT,
  sortie: SORTIE,
});
console.log("écrit", SORTIE, taille);
