// Compose la planche « Les acomptes : Terminés et le quatrième »
// (`appli/soignee/acomptes-termines-et-quatrieme.html`) sur les vrais écrans
// figés par `figer.mjs`. Ses réponses du 20 décembre 2026 :
//
//   · *« 3 oui dessine »* : un chantier déjà rangé dans Terminés s'ouvre sur sa
//     facture, où « Les acomptes » n'est pas (`ListeTermines.tsx:823`). Proposé :
//     la même pièce que dans la feuille du chantier au planning, posée sur la
//     facture tant qu'elle n'est pas créée, au-dessus de « Créer la facture ».
//   · *« Le 4eme accompte pq il est pas fait ? »* : le devis nomme chaque
//     acompte par son moment, et il n'en a que trois (`MOMENTS_ACOMPTE`). Trois
//     façons de nommer le quatrième et les suivants : A le même mot, le taux
//     les distingue ; B son mot à lui ; C une date.
//   node appli/scripts/acomptes-termines-et-quatrieme/composer.mjs <dossier figé> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [F, sortie] = process.argv.slice(2);
const lire = (nom) => JSON.parse(readFileSync(`${F}/${nom}.json`, "utf8"));

const STYLE = `
[data-feuille-planche][hidden] { display: none !important; }
[data-feuille-planche] .atlas-feuille { animation: planche-monte 340ms cubic-bezier(0.16, 1, 0.3, 1); }
@keyframes planche-monte { from { transform: translateY(100%); } to { transform: none; } }
[data-atlas="acompte-montant"][data-manque] { animation: planche-manque 360ms ease; }
@keyframes planche-manque { 25% { transform: translateX(-6px); } 50% { transform: translateX(5px); } 75% { transform: translateX(-3px); } }
[data-planche-neuf] { background: var(--atlas-rustTint, #ece9e1); transition: background-color 900ms ease; }
.moment-a-ecrire { display: block; width: 100%; margin-top: 6px; padding: 10px 12px; border: 0; border-radius: 10px; font: inherit; font-size: 16px;
  color: var(--atlas-ink, #1c1c1a); background: var(--atlas-card, #fff); box-shadow: inset 0 0 0 1.5px var(--atlas-line, rgba(28,28,26,0.12)); outline: none; }
.moment-a-ecrire::placeholder { color: var(--atlas-muted, #8a8578); opacity: 0.55; }
.moment-a-ecrire[data-manque] { animation: planche-manque 360ms ease; box-shadow: inset 0 0 0 2px var(--atlas-carteAmbreTexte, #8a5a00); }
@media (prefers-reduced-motion: reduce) {
  [data-feuille-planche] .atlas-feuille, [data-atlas="acompte-montant"], .moment-a-ecrire, [data-planche-neuf] { animation: none; transition: none; }
}
`;

const SCRIPT_EN_PLUS = `
(() => {
  const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  const lu = (texte) => Number(String(texte).replace(/[\\s\\u202f\\u00a0€]/g, "").replace(",", "."));
  const MOTS = { cheque: "chèque", virement: "virement", especes: "espèces", carte: "carte" };
  const marquer = (el) => { el.dataset.plancheNeuf = ""; setTimeout(() => delete el.dataset.plancheNeuf, 1200); };
  const stop = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
  const fermer = (feuille) => { feuille.hidden = true; };

  // ── La facture à créer : « Les acomptes », comme au planning ──────────────
  const facture = document.querySelector('[data-planche="facture"]');
  const porte = facture.querySelector('[data-atlas="porte-acomptes"]');
  const liste = facture.querySelector('[data-atlas="acomptes-du-chantier"]');
  const feuilleNoter = facture.querySelector("[data-feuille-planche]");
  const somme = feuilleNoter.querySelector('[data-atlas="acompte-montant"]');
  const champ = somme.querySelector("input");
  const jour = feuilleNoter.querySelector('[data-atlas="acompte-jour"] input');
  const titre = feuilleNoter.querySelector('[data-atlas="feuille-du-moyen"] > p');
  const notes = () => liste.querySelectorAll('[data-atlas="acompte-note"]');
  const modele = liste.querySelector('[data-atlas="acompte-note"]');
  const recompter = () => {
    const total = [...notes()].reduce((s, n) => s + Number(n.dataset.montant), 0);
    const t = porte.querySelector('[data-atlas="total-des-acomptes"]');
    if (t) t.textContent = euros.format(total);
  };
  document.addEventListener("click", (ev) => {
    if (!ev.target.closest('[data-planche="facture"]')) return;
    const cible = ev.target;
    if (cible.closest('[data-atlas="porte-acomptes"]')) {
      stop(ev);
      liste.hidden = !liste.hidden;
      porte.setAttribute("aria-expanded", String(!liste.hidden));
      return;
    }
    if (cible.closest('[data-atlas="noter-un-acompte"]')) {
      stop(ev);
      champ.value = "";
      if (titre) titre.textContent = "Acompte " + (notes().length + 1);
      feuilleNoter.querySelectorAll('[data-atlas="tuile-moyen"]').forEach((t) => t.setAttribute("aria-pressed", "false"));
      feuilleNoter.hidden = false;
      setTimeout(() => champ.focus(), 360);
      return;
    }
    if (cible.closest('[data-atlas="acompte-note"]')) {
      stop(ev);
      const dit = document.querySelector(".planche-dit");
      dit.textContent = "Dans l'appli : la même feuille, pour le corriger ou le retirer.";
      dit.classList.add("visible");
      setTimeout(() => dit.classList.remove("visible"), 2600);
      return;
    }
    if (!cible.closest("[data-feuille-planche]")) return;
    if (cible.closest("input, label")) { ev.stopPropagation(); return; }
    stop(ev);
    const tuile = cible.closest('[data-atlas="tuile-moyen"]');
    if (tuile) {
      const montant = lu(champ.value);
      if (!(montant > 0)) {
        delete somme.dataset.manque; void somme.offsetWidth; somme.dataset.manque = "";
        champ.focus();
        return;
      }
      tuile.setAttribute("aria-pressed", "true");
      setTimeout(() => {
        const note = modele.cloneNode(true);
        note.dataset.montant = String(montant);
        const morceaux = note.querySelectorAll("span");
        const le = jour && jour.value ? new Date(jour.value + "T12:00") : new Date();
        if (morceaux[0]) morceaux[0].textContent = le.toLocaleDateString("fr-FR");
        const moyen = note.querySelector("[data-moyen-planche]");
        if (moyen) {
          // L'icône de la tuile touchée, à la taille de la ligne, puis son mot.
          const icone = tuile.querySelector("svg").cloneNode(true);
          icone.setAttribute("width", "17");
          icone.setAttribute("height", "17");
          moyen.querySelector("svg")?.replaceWith(icone);
          [...moyen.childNodes].filter((n) => n.nodeType === 3).forEach((n) => n.remove());
          moyen.append(MOTS[tuile.dataset.moyen]);
        }
        const chiffre = note.querySelector("[data-montant-planche]");
        if (chiffre) chiffre.textContent = euros.format(montant);
        liste.querySelector('[data-atlas="noter-un-acompte"]').before(note);
        fermer(feuilleNoter);
        recompter();
        marquer(note);
      }, 260);
      return;
    }
    if (cible.closest('[aria-label="Refermer"]') || /^Annuler$/.test(cible.closest("button")?.textContent.trim() ?? "") || cible.classList.contains("fixed")) fermer(feuilleNoter);
  }, true);

  // ── Le devis : le quatrième acompte, A, B ou C ────────────────────────────
  for (const choix of ["a", "b", "c"]) {
    const devis = document.querySelector('[data-planche="devis-' + choix + '"]');
    const feuille = devis.querySelector("[data-feuille-planche]");
    const ajout = devis.querySelector('[data-atlas="ajouter-acompte"]');
    const quatrieme = devis.querySelector("[data-quatrieme]");
    const conditions = devis.querySelector('[data-atlas="conditions-imprimees"]');
    const moment = feuille.querySelector(".moment-a-ecrire");
    const resteMontant = devis.querySelector("span[data-avant]");
    const ouvrir = () => {
      if (moment) { moment.value = ""; delete moment.dataset.manque; }
      feuille.hidden = false;
      if (moment) setTimeout(() => moment.focus(), 360);
    };
    document.addEventListener("click", (ev) => {
      if (!ev.target.closest('[data-planche="devis-' + choix + '"]')) return;
      const cible = ev.target;
      if (cible.closest('[data-atlas="ajouter-acompte"]')) { stop(ev); ouvrir(); return; }
      if (cible.closest('[data-atlas="retirer-acompte"]') && cible.closest("[data-quatrieme]")) {
        stop(ev);
        quatrieme.hidden = true;
        conditions.textContent = conditions.dataset.avant;
        if (resteMontant) resteMontant.textContent = resteMontant.dataset.avant;
        ajout.hidden = false;
        return;
      }
      if (!cible.closest("[data-feuille-planche]")) return;
      if (cible.closest("input, label")) { ev.stopPropagation(); return; }
      stop(ev);
      if (cible.closest('[data-atlas="feuille-acompte-valider"]')) {
        let mot = quatrieme.dataset.mot;
        if (moment) {
          const ecrit = moment.value.trim();
          if (!ecrit) {
            delete moment.dataset.manque; void moment.offsetWidth; moment.dataset.manque = "";
            moment.focus();
            return;
          }
          mot = moment.type === "date"
            ? "au " + new Date(moment.value + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" })
            : ecrit;
        }
        quatrieme.querySelector("[data-mot]").textContent = "Acompte " + mot;
        conditions.textContent = conditions.dataset.apres.replaceAll("{mot}", mot);
        if (resteMontant) resteMontant.textContent = quatrieme.dataset.reste;
        quatrieme.hidden = false;
        fermer(feuille);
        marquer(quatrieme);
        marquer(conditions);
        return;
      }
      if (cible.closest('[aria-label="Refermer"]') || /^Annuler$/.test(cible.closest("button")?.textContent.trim() ?? "") || cible.classList.contains("fixed")) fermer(feuille);
    }, true);
  }
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") document.querySelectorAll("[data-feuille-planche]").forEach((f) => (f.hidden = true));
  });
})();
`;

const ids = JSON.parse(readFileSync(`${F}/ids.json`, "utf8"));

await composer({
  css: readFileSync(`${F}/css.txt`, "utf8") + STYLE,
  titre: "Les acomptes : Terminés et le quatrième",
  surtitre: "Terminés et le devis",
  etats: [
    { nom: "termines", corps: lire("termines") },
    { nom: "facture", corps: lire("facture-a-creer") },
    { nom: "nee", corps: lire("facture-nee"), etape: "facture" },
    { nom: "devis-a", corps: lire("devis-trois") },
    { nom: "devis-b", corps: lire("devis-trois") },
    { nom: "devis-c", corps: lire("devis-trois") },
  ],
  etapes: [
    { va: "termines", mot: "Terminés" },
    { va: "facture", mot: "Sa facture" },
    { va: "devis-a", mot: "4e acompte A" },
    { va: "devis-b", mot: "B" },
    { va: "devis-c", mot: "C" },
  ],
  donnees: {
    ids,
    blocAcomptes: lire("planning-acomptes").html,
    feuilleNoter: lire("planning-noter").html,
    feuilleTaux: lire("devis-feuille-acompte").html,
  },
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie,
  retouches: (etat, d) => {
    document.querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
    const lu = (html) => new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
    const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
    const nombre = (texte) => Number(String(texte).replace(/[\s\u202f\u00a0€]/g, "").replace(",", "."));
    const feuilleDe = (html, repere) => {
      const vraie = [...lu(html).querySelectorAll("div.fixed")].find((n) => n.querySelector(`[data-atlas="${repere}"]`));
      const f = document.importNode(vraie, true);
      f.dataset.feuillePlanche = "";
      f.hidden = true;
      f.style.zIndex = "60";
      return f;
    };

    // ── Terminés : sa ligne mène à sa facture ───────────────────────────────
    const ligne = etat("termines").querySelector(`#chantier-${d.ids.chantier}`);
    ligne.dataset.va = "facture";
    ligne.dataset.dit = "Sa facture : « Les acomptes » y est, tant qu'elle n'est pas créée.";

    // ── Sa facture : la pièce du planning, posée au-dessus de « Créer la facture »
    const facture = etat("facture");
    const planning = lu(d.blocAcomptes);
    const porte = document.importNode(planning.querySelector('[data-atlas="porte-acomptes"]'), true);
    const liste = document.importNode(planning.querySelector('[data-atlas="acomptes-du-chantier"]'), true);
    porte.setAttribute("aria-expanded", "true");
    const creer = [...facture.querySelectorAll("button")].find((b) => b.textContent.trim() === "Créer la facture");
    const bloc = document.createElement("div");
    bloc.append(porte, liste);
    creer.parentElement.prepend(bloc);
    // Chaque acompte noté garde son montant, pour le total que la planche recompte.
    for (const n of liste.querySelectorAll('[data-atlas="acompte-note"]')) {
      const spans = [...n.querySelectorAll("span")];
      const dernier = spans.at(-1);
      n.dataset.montant = String(nombre(dernier.textContent));
      dernier.dataset.montantPlanche = "";
      const moyen = n.querySelector(":scope > span:nth-child(2)");
      if (moyen) moyen.dataset.moyenPlanche = "";
    }
    // La feuille de « Noter un acompte » : celle du planning, telle quelle.
    facture.appendChild(feuilleDe(d.feuilleNoter, "feuille-du-moyen"));
    creer.dataset.va = "nee";
    creer.dataset.dit = "La facture naît avec les acomptes notés, cochés.";

    // ── Le devis : trois acomptes, l'ajout qui reste, et le quatrième ──────────
    const feuilleTaux = lu(d.feuilleTaux);
    const pastilleVraie = feuilleTaux.querySelector('[data-atlas="ajouter-acompte"]');
    const MOTS = {
      a: { mot: "à l'avancement", ecrire: null },
      b: { mot: null, ecrire: { type: "text", placeholder: "à la pose des fenêtres", etiquette: "Versé" } },
      c: { mot: null, ecrire: { type: "date", placeholder: "", etiquette: "Versé le" } },
    };
    for (const choix of ["a", "b", "c"]) {
      const devis = etat("devis-" + choix);
      const taux = [...devis.querySelectorAll('[data-atlas="taux-acompte"]')];
      const troisieme = taux.at(-1).closest("div.flex");
      // Le TTC se lit sur le premier acompte : 30 % du total.
      const montantDe = (rangee) => nombre([...rangee.querySelectorAll(":scope > span")].at(-1).textContent);
      const premier = montantDe(taux[0].closest("div.flex"));
      const ttc = Math.round((premier / 0.3) * 100) / 100;
      const cumul = (t) => Math.round(ttc * t) / 100;
      const montants = [cumul(30), cumul(50) - cumul(30), cumul(75) - cumul(50), cumul(90) - cumul(75)];
      const reste = ttc - cumul(90);

      // Le quatrième : la rangée du troisième, recopiée, cachée jusqu'à l'ajout.
      const quatrieme = troisieme.cloneNode(true);
      quatrieme.dataset.quatrieme = "";
      quatrieme.dataset.mot = MOTS[choix].mot ?? "";
      quatrieme.hidden = true;
      const libelle = [...quatrieme.querySelectorAll(":scope > span:first-child")][0];
      const texte = [...libelle.childNodes].find((n) => n.nodeType === 3 && n.textContent.includes("Acompte"));
      const mot = document.createElement("span");
      mot.dataset.mot = "";
      mot.textContent = texte.textContent;
      texte.replaceWith(mot);
      const caseTaux = quatrieme.querySelector('[data-atlas="taux-acompte"]');
      caseTaux.setAttribute("value", "90");
      caseTaux.setAttribute("aria-label", "Quatrième acompte, taux cumulé en pourcentage");
      quatrieme.querySelector('[data-atlas="retirer-acompte"]').setAttribute("aria-label", "Retirer le quatrième acompte");
      [...quatrieme.querySelectorAll(":scope > span")].at(-1).textContent = euros.format(montants[3]);
      troisieme.after(quatrieme);
      // Le reste à régler suit, une fois le quatrième posé.
      const rangeeReste = [...devis.querySelectorAll("div.flex")].find((r) => /^Reste à régler/.test(r.textContent.trim()));
      if (rangeeReste) {
        const m = [...rangeeReste.querySelectorAll(":scope > span")].at(-1);
        m.dataset.avant = m.textContent;
        quatrieme.dataset.reste = euros.format(reste);
      }

      // L'ajout reste offert après trois : la vraie pastille, à la place où elle était.
      if (!devis.querySelector('[data-atlas="ajouter-acompte"]') && pastilleVraie) {
        const voisine = devis.querySelector('[data-atlas="poser-prix-accorde"]');
        const pastille = document.importNode(pastilleVraie, true);
        if (voisine) voisine.before(pastille);
        else rangeeReste?.after(pastille);
      }

      // La feuille « Un acompte », ouverte sur le quatrième.
      const feuille = feuilleDe(d.feuilleTaux, "feuille-acompte");
      const caseF = feuille.querySelector('[data-atlas="feuille-acompte-case"]');
      caseF.setAttribute("value", "90");
      const precision = [...feuille.querySelectorAll("p")].find((p) => /^Versé/.test(p.textContent.trim()));
      if (MOTS[choix].ecrire) {
        const e = MOTS[choix].ecrire;
        precision.textContent = e.etiquette;
        const champ = document.createElement("input");
        champ.className = "moment-a-ecrire";
        champ.type = e.type;
        if (e.placeholder) champ.placeholder = e.placeholder;
        champ.setAttribute("aria-label", e.etiquette);
        precision.after(champ);
      } else {
        precision.textContent = "Versé " + MOTS[choix].mot;
      }
      const calcul = feuille.querySelector('[data-atlas="feuille-acompte-montant"]');
      if (calcul) {
        calcul.textContent = euros.format(montants[3]);
        const avant = calcul.previousElementSibling;
        if (avant) avant.textContent = avant.textContent.replace(/^\d+ %/, "90 %");
        const apres = calcul.nextElementSibling;
        if (apres) apres.textContent = `Reste à régler : ${euros.format(reste)}`;
      }
      devis.appendChild(feuille);

      // Les conditions imprimées : la phrase de l'échéancier, avant et après.
      const conditions = devis.querySelector('[data-atlas="conditions-imprimees"]');
      const avant = conditions.textContent;
      const debut = avant.indexOf("Mode de règlement");
      const finSolde = avant.indexOf("Solde restant à régler");
      const fin = finSolde >= 0 ? avant.indexOf("€", finSolde) + 1 : avant.length;
      const e = euros.format;
      const momentQuatre = choix === "a" ? "à l'avancement" : "{mot}";
      const phrases =
        choix === "a"
          ? [
              "Mode de règlement : 30 % à la signature, 50 % à mi-parcours, 75 % puis 90 % à l'avancement, solde à réception de la facture.",
              `Montant à régler à la signature : ${e(montants[0])}`,
              `Montant à régler à mi-parcours : ${e(montants[1])}`,
              `Montant à régler à l'avancement, 75 % : ${e(montants[2])}`,
              `Montant à régler à l'avancement, 90 % : ${e(montants[3])}`,
              `Solde restant à régler : ${e(reste)}`,
            ]
          : [
              `Mode de règlement : 30 % à la signature, 50 % à mi-parcours, 75 % à l'avancement, 90 % ${momentQuatre}, solde à réception de la facture.`,
              `Montant à régler à la signature : ${e(montants[0])}`,
              `Montant à régler à mi-parcours : ${e(montants[1])}`,
              `Montant à régler à l'avancement : ${e(montants[2])}`,
              `Montant à régler ${momentQuatre} : ${e(montants[3])}`,
              `Solde restant à régler : ${e(reste)}`,
            ];
      conditions.dataset.avant = avant;
      conditions.dataset.apres = (debut >= 0 ? avant.slice(0, debut) : "") + phrases.join(" ") + (debut >= 0 ? avant.slice(fin) : "");
    }
  },
});
console.log("planche écrite :", sortie);
