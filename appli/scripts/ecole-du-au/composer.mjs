// La planche « Du, Au : un seul calendrier », posée sur la vraie fiche d'un
// apprenti figée par `figer.mjs` (sa demande du 25 décembre 2026 : « quand je
// clique sur le calendrier je dois pouvoir sur le même calendrier sélectionner
// les dates de début et si je clique sur une autre date plus loin ça définit la
// date de fin, comme quand on sélectionne ses dates pour prendre un billet
// d'avion aller retour ou un séjour à l'hôtel »).
//
// Seul le geste change, jamais la place (`CLAUDE.md` §3) :
//   • « Par périodes », A : « Du » et « Au » ne sont plus deux calendriers du
//     téléphone. Toucher l'un ou l'autre ouvre, sous la ligne, le mois de
//     « Sur le calendrier » (la même grille) : le premier jour touché écrit
//     « Du », le suivant plus loin écrit « Au », les jours entre s'allument, le
//     mois se referme. Un jour avant « Du » le remplace ; le même jour deux
//     fois fait un seul jour. Ouvert par « Au » quand « Du » est écrit, le
//     premier toucher écrit « Au ».
//   • « Sur le calendrier », B : A, plus le même geste sur la grille : un jour
//     libre ouvre une période, un second plus loin la ferme ; un jour pris,
//     touché, s'en retire comme aujourd'hui.
//
// Tout est VIVANT : les deux vues partagent le même brouillon, chaque jour se
// touche, les mois défilent (`CLAUDE.md` §3 bis).
//
// Usage :
//   node appli/scripts/ecole-du-au/composer.mjs <dossier de figer.mjs> appli/soignee/ecole-du-au.html
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, sortieDonnee] = process.argv.slice(2);
if (!D || !sortieDonnee) throw new Error("Usage : node composer.mjs <dossier figé> <planche.html>");
const sortie = resolve(sortieDonnee);
const etats = JSON.parse(readFileSync(`${D}/etats.json`, "utf8"));
const css = readFileSync(`${D}/css.txt`, "utf8");

const PILOTE = `
(() => {
  // Le jour où il ouvre la planche : les jours passés ne se touchent pas.
  const ici = new Date();
  const AUJOURDHUI = new Date(Date.UTC(ici.getFullYear(), ici.getMonth(), ici.getDate())).toISOString().slice(0, 10);
  const FERIES = new Set(["2026-12-25", "2027-01-01", "2027-03-29", "2027-05-01", "2027-05-06", "2027-05-08", "2027-05-17", "2027-07-14", "2027-08-15", "2027-11-01", "2027-11-11", "2027-12-25"]);
  const MOIS = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
  const FOND = "var(--atlas-etat-ecole-3)", TEXTE = "var(--atlas-etat-ecole-texte-3)";
  const js = (iso) => new Date(iso + "T12:00:00Z").getUTCDay();
  const ouvre = (iso) => js(iso) !== 0 && js(iso) !== 6 && !FERIES.has(iso);
  const lendemain = (iso) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
  const moisDecale = (m, n) => { const [a, mm] = m.split("-").map(Number); return new Date(Date.UTC(a, mm - 1 + n, 1)).toISOString().slice(0, 7); };
  const PREMIER_MOIS = AUJOURDHUI.slice(0, 7), DERNIER_MOIS = moisDecale(PREMIER_MOIS, 12);
  const numerique = (iso) => iso ? iso.slice(8) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) : "";

  // Le brouillon, commun aux deux vues : [premier, dernier] ; une date peut manquer.
  const brouillons = { aujourdhui: [["", ""]], propose: [["", ""]], plusieurs: [] };
  const joursDe = (periodes) => {
    const tous = new Set();
    periodes.forEach(([a, b]) => { if (!a || !b || b < a) return; for (let j = a; j <= b; j = lendemain(j)) if (ouvre(j)) tous.add(j); });
    return tous;
  };
  const periodesDe = (jours) => {
    const sortie = [];
    [...jours].sort().forEach((j) => {
      const der = sortie[sortie.length - 1];
      if (der) { let k = lendemain(der[1]); while (k < j && !ouvre(k)) k = lendemain(k); if (k === j) { der[1] = j; return; } }
      sortie.push([j, j]);
    });
    return sortie;
  };
  const enCours = (periodes) => periodes.filter(([a, b]) => !(a && b && b >= a));

  // ─── La grille d'un mois, celle de « Sur le calendrier » ───────────────
  // Le modèle est la vraie grille figée ; seuls les jours se redessinent.
  const modele = document.querySelector('[data-planche="calendrier-aujourdhui"] [data-atlas="grille-jours-d-ecole"]').parentElement.cloneNode(true);
  const grille = (hote, etat) => {
    // etat : { mois, peint(jour) -> "pris"|"bout"|"entre"|"", toucher(jour) }
    hote.innerHTML = "";
    const c = modele.cloneNode(true);
    const [av, ap] = c.querySelectorAll('[data-atlas^="mois-ecole-"]');
    const titre = c.querySelector("span.text-center");
    const [a, m] = etat.mois.split("-").map(Number);
    titre.textContent = MOIS[m - 1] + " " + a;
    const bord = (b, eteint) => { b.disabled = eteint; b.style.color = eteint ? "color-mix(in srgb, var(--atlas-or, #B98B47) 28%, transparent)" : "var(--atlas-or, #B98B47)"; };
    bord(av, etat.mois <= PREMIER_MOIS); bord(ap, etat.mois >= DERNIER_MOIS);
    av.dataset.dit = ap.dataset.dit = "";
    av.onclick = (e) => { e.stopPropagation(); etat.mois = moisDecale(etat.mois, -1); grille(hote, etat); };
    ap.onclick = (e) => { e.stopPropagation(); etat.mois = moisDecale(etat.mois, 1); grille(hote, etat); };
    const g = c.querySelector('[data-atlas="grille-jours-d-ecole"]');
    g.querySelectorAll("button").forEach((b) => b.remove());
    const debut = new Date(Date.UTC(a, m - 1, 1));
    const avant = (debut.getUTCDay() + 6) % 7;
    const nb = new Date(Date.UTC(a, m, 0)).getUTCDate();
    const cases = Math.ceil((avant + nb) / 7) * 7;
    for (let i = 0; i < cases; i++) {
      const d = new Date(Date.UTC(a, m - 1, 1 - avant + i));
      const jour = d.toISOString().slice(0, 10);
      const duMois = d.getUTCMonth() === m - 1;
      const touchable = duMois && ouvre(jour) && jour >= AUJOURDHUI;
      const p = duMois ? etat.peint(jour) : "";
      const b = document.createElement("button");
      b.type = "button";
      b.className = "flex h-11 items-center justify-center rounded-full text-[15px] transition-colors";
      b.textContent = d.getUTCDate();
      b.disabled = !touchable;
      b.dataset.jourEcole = jour;
      b.dataset.dit = "";
      const s = b.style;
      if (!duMois) s.opacity = "0.18";
      else if (p === "pris" || p === "bout") { s.backgroundColor = FOND; s.color = TEXTE; s.fontWeight = "600"; if (p === "bout") s.boxShadow = "inset 0 0 0 2px " + TEXTE; }
      else if (p === "entre") { s.backgroundColor = "color-mix(in srgb, " + FOND + " 55%, transparent)"; s.color = TEXTE; }
      else if (!touchable) s.opacity = "0.22";
      else if (jour === AUJOURDHUI) { s.boxShadow = "inset 0 0 0 1.5px var(--atlas-or, #B98B47)"; s.fontWeight = "600"; }
      else s.backgroundColor = "color-mix(in srgb, var(--atlas-ink, #1c1c1a) 3.5%, transparent)";
      b.onclick = (e) => { e.stopPropagation(); if (touchable) etat.toucher(jour); };
      g.append(b);
    }
    hote.append(c);
  };

  // ─── « Par périodes », aujourd'hui et A ────────────────────────────────
  // \`plusieurs\` (sa réponse du 25 décembre) : « Ajouter une période » ouvre le
  // mois, qui reste ouvert ; chaque paire de touchers fait une période, et
  // « Ajouter » les pose toutes d'un coup.
  const blocPeriodes = (nom, propose, cle = propose ? "propose" : "aujourdhui", plusieurs = false) => {
    const racine = document.querySelector('[data-planche="' + nom + '"] [data-atlas="jours-d-ecole"]');
    const liste = racine.querySelector('[data-atlas="periode-ecole"]').parentElement;
    const modeleLigne = liste.querySelector('[data-atlas="periode-ecole"]').cloneNode(true);
    liste.querySelector('[data-atlas="periode-ecole"]').remove();
    const ajouter = liste.querySelector('[data-atlas="ajouter-periode-ecole"]');
    ajouter.dataset.dit = "";
    let ouverte = -1, attend = "du", mois = PREMIER_MOIS;
    const periodes = () => brouillons[cle];
    let lot = null, moisLot = PREMIER_MOIS;
    const dansLot = (j) => lot.findIndex(([a, b]) => j === a || (b && j >= a && j <= b));
    const dessiner = () => {
      liste.querySelectorAll('[data-atlas="periode-ecole"], [data-planche-mois]').forEach((n) => n.remove());
      periodes().sort((x, y) => ((x[0] || "9") < (y[0] || "9") ? -1 : 1));
      periodes().forEach((p, i) => {
        const l = modeleLigne.cloneNode(true);
        const [du, au] = l.querySelectorAll("input");
        if (!propose) {
          du.value = p[0]; au.value = p[1];
          du.oninput = () => { p[0] = du.value; }; au.oninput = () => { p[1] = au.value; };
        } else {
          // La valeur garde la place et l'écriture du champ ; seul le geste change.
          [[du, 0, "du"], [au, 1, "au"]].forEach(([champ, k, quoi]) => {
            const b = document.createElement("button");
            b.type = "button";
            b.setAttribute("style", champ.getAttribute("style"));
            b.className = champ.className + " text-left";
            b.style.minHeight = "27px";
            b.setAttribute("aria-label", champ.getAttribute("aria-label"));
            b.dataset.dit = "";
            b.textContent = p[k] ? numerique(p[k]) : "jj/mm/aaaa";
            if (!p[k]) b.style.color = "var(--atlas-muted, #8a8578)";
            const ici = ouverte === i && attend === quoi;
            if (ici) { b.style.boxShadow = "0 2px 0 var(--atlas-or, #B98B47)"; }
            b.onclick = (e) => {
              e.preventDefault(); e.stopPropagation();
              attend = quoi === "au" && !p[0] ? "du" : quoi;
              ouverte = ouverte === i && attend === quoi ? -1 : i;
              lot = null;
              mois = (p[k] || p[0] || AUJOURDHUI).slice(0, 7);
              if (mois < PREMIER_MOIS) mois = PREMIER_MOIS;
              dessiner();
            };
            champ.replaceWith(b);
          });
        }
        l.querySelector('[aria-label="Retirer cette période"]').onclick = (e) => {
          e.stopPropagation(); periodes().splice(i, 1); if (ouverte === i) ouverte = -1; else if (ouverte > i) ouverte--; dessiner();
        };
        l.querySelector('[aria-label="Retirer cette période"]').dataset.dit = "";
        ajouter.parentElement.before(l);
        if (propose && ouverte === i) {
          const hote = document.createElement("div");
          hote.setAttribute("data-planche-mois", "");
          hote.className = "pb-3";
          ajouter.parentElement.before(hote);
          const etat = {
            mois,
            peint: (j) => (j === p[0] || j === p[1]) ? "bout" : (p[0] && p[1] && j > p[0] && j < p[1] && ouvre(j)) ? "entre" : "",
            toucher: (j) => {
              mois = etat.mois;
              if (attend === "du" || !p[0] || j < p[0]) { p[0] = j; p[1] = ""; attend = "au"; dessiner(); return; }
              p[1] = j; attend = "fini"; dessiner();
              setTimeout(() => { if (ouverte === i) { ouverte = -1; dessiner(); } }, 650);
            },
          };
          grille(hote, etat);
        }
      });
      if (lot) {
        const hote = document.createElement("div");
        hote.setAttribute("data-planche-mois", "");
        hote.className = "pb-3 pt-3";
        ajouter.parentElement.after(hote);
        const deja = joursDe(periodes());
        const etat = {
          mois: moisLot,
          peint: (j) => {
            const k = dansLot(j);
            if (k >= 0) return j === lot[k][0] || j === lot[k][1] ? "bout" : ouvre(j) ? "entre" : "";
            return deja.has(j) ? "pris" : "";
          },
          toucher: (j) => {
            moisLot = etat.mois;
            if (deja.has(j)) return;
            const k = dansLot(j);
            const der = lot[lot.length - 1];
            if (k >= 0) lot.splice(k, 1);
            else if (der && !der[1] && j >= der[0]) der[1] = j;
            else if (der && !der[1]) der[0] = j;
            else lot.push([j, ""]);
            dessiner();
          },
        };
        // Le mois dans sa propre boîte : changer de mois ne doit pas emporter « Ajouter ».
        const boite = document.createElement("div");
        hote.append(boite);
        grille(boite, etat);
        const n = lot.length;
        const poser = document.createElement("button");
        poser.type = "button";
        poser.dataset.atlas = "ajouter-les-periodes";
        poser.dataset.dit = "";
        poser.className = "mt-3 flex min-h-[52px] w-full items-center justify-center rounded-full border-0 text-[16px] font-semibold";
        poser.setAttribute("style", "font-family: var(--font-body); background-color: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 0 0 2px var(--atlas-rust, #2f3b2f);");
        poser.textContent = n === 0 ? "Fermer" : n === 1 ? "Ajouter la période" : "Ajouter les " + n + " périodes";
        poser.onclick = (e) => {
          e.stopPropagation();
          lot.forEach(([a, b]) => periodes().push([a, b || a]));
          lot = null;
          dessiner();
        };
        hote.append(poser);
      }
    };
    ajouter.onclick = (e) => {
      e.stopPropagation();
      if (plusieurs) { if (lot) { lot = null; } else { lot = []; ouverte = -1; moisLot = PREMIER_MOIS; } dessiner(); return; }
      periodes().push(["", ""]);
      if (propose) { ouverte = periodes().length - 1; attend = "du"; mois = PREMIER_MOIS; }
      dessiner();
    };
    return dessiner;
  };

  // ─── « Sur le calendrier », aujourd'hui et B ───────────────────────────
  const blocCalendrier = (nom, propose, cle = propose ? "propose" : "aujourdhui") => {
    const racine = document.querySelector('[data-planche="' + nom + '"] [data-atlas="jours-d-ecole"]');
    const hote = racine.querySelector('[data-atlas="grille-jours-d-ecole"]').parentElement;
    let depart = null;
    const etat = { mois: PREMIER_MOIS };
    const periodes = () => brouillons[cle];
    const remplacer = (nouvelles) => { const b = periodes(); const reste = enCours(b); b.length = 0; b.push(...nouvelles, ...reste); };
    etat.peint = (j) => j === depart ? "bout" : joursDe(periodes()).has(j) ? "pris" : "";
    etat.toucher = (j) => {
      const jours = joursDe(periodes());
      if (!propose) {
        if (jours.has(j)) jours.delete(j); else jours.add(j);
      } else if (depart) {
        // Le second toucher ferme la période ; un jour avant le départ en devient un nouveau.
        if (j < depart) { depart = j; return grille(hote, etat); }
        for (let k = depart; k <= j; k = lendemain(k)) if (ouvre(k)) jours.add(k);
        depart = null;
      } else if (jours.has(j)) jours.delete(j);
      else { depart = j; return grille(hote, etat); }
      remplacer(periodesDe(jours));
      grille(hote, etat);
    };
    return () => { depart = null; grille(hote, etat); };
  };

  const dessins = {
    "periodes-aujourdhui": blocPeriodes("periodes-aujourdhui", false),
    "periodes-a": blocPeriodes("periodes-a", true),
    "periodes-a2": blocPeriodes("periodes-a2", true, "plusieurs", true),
    "calendrier-a2": blocCalendrier("calendrier-a2", false, "plusieurs"),
    "calendrier-aujourdhui": blocCalendrier("calendrier-aujourdhui", false),
    "calendrier-b": blocCalendrier("calendrier-b", true),
  };
  Object.values(dessins).forEach((f) => f());
  // Les deux vues de la même fiche : changer de vue redessine le même brouillon.
  new MutationObserver(() => {
    const vu = document.querySelector("[data-planche]:not([hidden])");
    if (vu && dessins[vu.dataset.planche]) dessins[vu.dataset.planche]();
  }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ["hidden"] });
})();
`;

await composer({
  css,
  titre: "Du, Au : un seul calendrier",
  surtitre: "La fiche d’un apprenti",
  sortie,
  etats: [
    { nom: "periodes-a2", etape: "periodes-aujourdhui", corps: etats.periodes },
    { nom: "periodes-aujourdhui", corps: etats.periodes },
    { nom: "periodes-a", etape: "periodes-aujourdhui", corps: etats.periodes },
    { nom: "calendrier-a2", etape: "periodes-aujourdhui", corps: etats.calendrier },
    { nom: "calendrier-aujourdhui", corps: etats.calendrier },
    { nom: "calendrier-b", etape: "calendrier-aujourdhui", corps: etats.calendrier },
  ],
  sujets: [
    {
      cle: "periodes",
      mot: "Par périodes",
      variantes: [
        { va: "periodes-aujourdhui", mot: "Aujourd’hui", dit: "« Du » et « Au » ouvrent chacun le calendrier du téléphone : deux calendriers pour une période." },
        {
          va: "periodes-a",
          mot: "A, un seul calendrier",
          dit: "« Du » ou « Au » ouvre le mois sous la ligne. Le premier jour touché est « Du », le suivant plus loin est « Au », et le mois se referme. Un jour avant « Du » le remplace ; le même jour deux fois : un seul jour.",
        },
        {
          va: "periodes-a2",
          mot: "A, plusieurs d’un coup",
          sous: ["calendrier-a2"],
          dit: "Votre choix, avec votre réponse : « Ajouter une période » ouvre le mois, qui reste ouvert. En janvier, touchez le 8 puis le 15, le 25 puis le 29 : deux périodes. « Ajouter les 2 périodes » les pose d’un coup. Un jour d’une période en attente, touché, la retire. « Du » ou « Au » d’une ligne corrige ses deux dates. « Sur le calendrier » ne change pas.",
        },
      ],
    },
    {
      cle: "calendrier",
      mot: "Sur le calendrier",
      variantes: [
        { va: "calendrier-aujourdhui", mot: "Aujourd’hui", dit: "Chaque jour se touche un à un." },
        {
          va: "calendrier-b",
          mot: "B, A et ici aussi",
          dit: "A, et le même geste ici : un jour libre ouvre une période, un second plus loin la ferme. Un jour pris, touché, s’en retire. Un seul jour : le toucher deux fois.",
        },
      ],
    },
  ],
  retouches: (etat) => {
    // Les boutons de vue mènent à l'autre vue de la même variante.
    const vues = { "periodes-a2": "calendrier-a2", "calendrier-a2": "periodes-a2", "periodes-aujourdhui": "calendrier-aujourdhui", "periodes-a": "calendrier-b", "calendrier-aujourdhui": "periodes-aujourdhui", "calendrier-b": "periodes-a" };
    for (const [nom, autre] of Object.entries(vues)) {
      const e = etat(nom);
      const bouton = e.querySelector(nom.startsWith("periodes") ? '[data-atlas="vue-calendrier"]' : '[data-atlas="vue-periodes"]');
      bouton.dataset.va = autre;
      const ici = e.querySelector(nom.startsWith("periodes") ? '[data-atlas="vue-periodes"]' : '[data-atlas="vue-calendrier"]');
      ici.dataset.dit = "C’est la vue montrée.";
      // Le reste de la fiche ne change pas : chaque geste le dit.
      const valider = e.querySelector('[data-atlas="valider-fiche-apprenti"]');
      if (valider) valider.dataset.dit = "Dans l’appli : les périodes entrent au planning.";
      const importer = e.querySelector('[data-atlas="importer-calendrier-ecole"]');
      if (importer) importer.dataset.dit = "Dans l’appli : l’import du calendrier de l’école, inchangé.";
    }
  },
  scriptEnPlus: PILOTE,
});
console.log("planche écrite :", sortie);
