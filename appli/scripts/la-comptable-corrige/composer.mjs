// Compose la planche « La comptable corrige une ligne »
// (`appli/soignee/la-comptable-corrige.html`) sur les VRAIS écrans figés par
// `figer.mts`. Seul s'ajoute ce qui est proposé :
//   1. corriger : A, chaque valeur du ticket se touche, la photo reste sous les
//      yeux ; B, un bouton « Corriger » et une feuille qui porte tout ;
//      et A sur les lignes qui ne sont pas un ticket entré seul (sa question du
//      23 décembre 2026), figées par `figer-les-autres-lignes.mts` ;
//   2. chez le patron : A, c'est fait et il l'apprend ; B, le montant attend
//      son accord ;
//   3. la fois d'après : le ticket suivant du même garage, et la liste de ce
//      que Cause retient, dans Numéros de compte ;
//   4. les trois fichiers : refaits tant que personne ne les a pris, sinon la
//      correction part dans le dossier suivant.
// Usage :
//   node appli/scripts/la-comptable-corrige/composer.mjs <figé (les deux figer)> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (f) => JSON.parse(readFileSync(`${S}/${f}.json`, "utf8"));

/**
 * Ce qu'elle peut toucher sur chaque sorte de ligne. Un montant lu à la banque
 * ne se corrige pas ; l'argent d'une facture va toujours au client
 * (`categorieDeLaLigneComptable`) ; « Toujours » vise celui que la ligne nomme.
 */
const AUTRES = {
  perso: { ligne: "VIR COMPTE PERSO", quand: "4 novembre, +500,00\u00a0€", cle: "apport", pour: "Compte perso", feuille: "entree", suivante: "loyer" },
  loyer: { ligne: "PRLV SCI DES TILLEULS", quand: "5 novembre, −350,00\u00a0€", cle: "loyer", pour: "SCI des Tilleuls", feuille: "sortie", suivante: "carburant" },
  carburant: { ligne: "CB STATION DU VAL", quand: "12 novembre, −60,00\u00a0€", cle: "carburant", pour: "Station du Val", feuille: "sortie", tva: 1000, ttc: 6000, suivante: "client" },
  client: { ligne: "VIR MME DURAND", quand: "26 novembre, +960,00\u00a0€", cle: "clients", pour: null, feuille: null },
};
const DES_AUTRES = Object.keys(AUTRES).map((nom) => `corriger-autres-${nom}-ticket`);

const SUJETS = [
  {
    cle: "corriger",
    mot: "Corriger",
    variantes: [
      { va: "corriger-aujourdhui", mot: "Aujourd’hui", dit: "Touchez le ticket du garage. L’appli a lu 148,00 €, la photo dit 48,00 €. Elle ne peut que valider ou rejeter.", sous: ["corriger-aujourdhui-ticket"] },
      { va: "corriger-a", mot: "A", dit: "A : touchez le ticket du garage, puis le montant ou la catégorie. La photo reste sous les yeux.", sous: ["corriger-a-ticket"] },
      { va: "corriger-b", mot: "B", dit: "B : touchez le ticket du garage, puis « Corriger ». Tout est dans une feuille, mais elle cache la photo.", sous: ["corriger-b-ticket"] },
      { va: "corriger-autres", mot: "Les autres lignes", dit: "A, partout pareil. Ouvrez une ligne : ce qui porte un crayon se change, le montant de la banque jamais.", sous: DES_AUTRES },
    ],
  },
  {
    cle: "patron",
    mot: "Chez vous",
    variantes: [
      { va: "patron-a", mot: "A", dit: "A : c’est fait, vous l’apprenez. Un geste remet comme avant." },
      { va: "patron-b", mot: "B", dit: "B : le montant attend votre accord. Le compte, lui, est déjà changé." },
    ],
  },
  {
    cle: "apres",
    mot: "Ensuite",
    variantes: [
      { va: "apres-ticket", mot: "Le ticket suivant", dit: "Elle a choisi « Toujours » : le ticket du 14 décembre, du même garage, se range tout seul en 6155." },
      { va: "apres-retenu", mot: "Ce qui est retenu", dit: "Dans vos Réglages, « Numéros de compte ». Touchez le garage pour ne plus le retenir." },
    ],
  },
  {
    cle: "fichiers",
    mot: "Fichiers",
    variantes: [
      { va: "fichiers-refaits", mot: "Pas encore téléchargés", dit: "Personne n’a encore les fichiers : le PDF, l’Excel et le FEC se refont avec sa correction." },
      { va: "fichiers-suivant", mot: "Déjà téléchargés", dit: "Elle a peut-être déjà importé le FEC : ce dossier ne bouge plus, la correction part dans le suivant." },
    ],
  },
];

const liste = lire("liste");
const ticket = lire("ticket");
const dossiers = lire("mes-dossiers");
const etat = (nom, corps) => ({ nom, etape: SUJETS.find((s) => nom.startsWith(s.cle)).variantes[0].va, corps });

/** Sur un téléphone, la pièce couvre l'écran : ici elle prend sa place dans la page, sous la tête de la planche. */
const STYLE = `
.planche-tete .planche-etapes { gap: 6px; }
.planche-tete .planche-etapes button { padding: 0 11px; }
@media (max-width: 1023px) {
  [data-planche$="-ticket"] main[data-atlas="verification-comptable"] { display: none; }
  [data-planche$="-ticket"] aside { position: static; width: 100%; min-height: calc(100dvh - var(--planche-tete, 0px)); }
  [data-planche$="-ticket"] aside > div:last-child { position: sticky; bottom: 0; z-index: 10; background: var(--atlas-card, #faf9f5); }
}
@media (min-width: 1024px) {
  [data-planche$="-ticket"] aside { top: var(--planche-tete, 0px); height: calc(100dvh - var(--planche-tete, 0px)); }
  .planche-tete { position: sticky; top: 0; z-index: 30; }
  [data-planche] .atlas-nav-basse { top: var(--planche-tete, 0px) !important; }
}
.planche-feuille { top: var(--planche-tete, 0px) !important; }
.planche-feuille .atlas-feuille { max-height: 100% !important; }
.planche-feuille[hidden] { display: none; }
`;

/** Ce que la planche fait vivre : ce qu'on tape se retrouve sur la ligne, dans la feuille et dans la liste. */
function vivre(COMPTES, COULEURS, AUTRES) {
  const vu = () => document.querySelector("[data-planche]:not([hidden])");
  const un = (racine, s) => racine.querySelector(s);
  const parLaPlanche = (attrs) => {
    const b = document.createElement("button");
    Object.assign(b.dataset, attrs);
    document.body.append(b);
    b.click();
    b.remove();
  };
  const dire = (t) => parLaPlanche({ dit: t });
  const tete = document.querySelector(".planche-tete");
  const caler = () => document.documentElement.style.setProperty("--planche-tete", `${tete.offsetHeight}px`);
  new ResizeObserver(caler).observe(tete);
  caler();

  const euros = (c) => `${(c / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\s/g, "\u00a0")}\u00a0€`;
  const enCents = (t) => {
    const n = Number(String(t).replace(/[\s\u00a0€]/g, "").replace(",", "."));
    return t.trim() !== "" && Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
  };
  const enCase = (c) => (c / 100).toFixed(2).replace(".", ",");
  const DEPART = { nom: "Garage du Pont", ttc: 14800, tva: 2467, cle: "materiaux", retenu: false };
  let comptes, l, x4;
  const neuf = () => {
    comptes = JSON.parse(JSON.stringify(COMPTES));
    l = { a: { ...DEPART }, b: { ...DEPART } };
    x4 = JSON.parse(JSON.stringify(AUTRES));
  };
  neuf();
  const lettre = () => (vu().dataset.planche.startsWith("corriger-b") ? "b" : "a");
  const ecran = (v) => document.querySelector(`[data-planche="corriger-${v}-ticket"]`);
  const enListe = (v) => document.querySelector(`[data-planche="corriger-${v}"]`);
  /** Ce qui a changé, en une phrase chacun ; rien si la ligne est comme avant. */
  const changements = (x) => {
    const d = [];
    if (x.nom !== DEPART.nom) d.push(`${x.nom} au lieu de ${DEPART.nom}`);
    if (x.ttc !== DEPART.ttc) d.push(`${euros(x.ttc)} au lieu de ${euros(DEPART.ttc)}`);
    if (x.tva !== DEPART.tva && x.ttc === DEPART.ttc) d.push(`TVA ${euros(x.tva)} au lieu de ${euros(DEPART.tva)}`);
    if (x.cle !== DEPART.cle) d.push(`${comptes[x.cle].nom} au lieu de ${COMPTES[DEPART.cle].nom}`);
    const n = comptes[x.cle].numero;
    if (n !== COMPTES[x.cle].numero) d.push(`compte ${n} au lieu de ${COMPTES[x.cle].numero}`);
    return d;
  };
  const poser = (racine, cle, texte) => racine.querySelectorAll(`[data-lu="${cle}"]`).forEach((e) => (e.textContent = texte));
  const verdir = (ligne, oui) => {
    const rond = un(ligne, '[data-atlas="rond-valider"]');
    rond.setAttribute("aria-pressed", String(oui));
    rond.style.backgroundColor = oui ? "var(--atlas-montantEntree, #1f7a45)" : "var(--atlas-card, #faf9f5)";
    rond.style.color = oui ? "var(--atlas-card, #faf9f5)" : "var(--atlas-inkSoft, #4a4a44)";
  };
  const avancer = (r, faites, sur) => {
    un(r, '[data-atlas="avancement"] b').textContent = `${faites} sur ${sur}`;
    un(r, '[data-atlas="avancement"]').parentElement.nextElementSibling.firstElementChild.style.width = `${(faites / sur) * 100}%`;
    un(r, '[aria-label="Mois"] button span:last-child').textContent = `${faites} sur ${sur}`;
  };
  const cocher = (feuille, cle) => feuille.querySelectorAll('[data-atlas^="categorie-"]').forEach((b) => {
    const oui = b.dataset.atlas === `categorie-${cle}`;
    b.setAttribute("aria-pressed", String(oui));
    b.classList.toggle("font-semibold", oui);
    const c = un(b, "svg");
    if (c) c.style.display = oui ? "" : "none";
  });
  const rendre = (v) => {
    const x = l[v];
    const c = comptes[x.cle];
    const d = changements(x);
    for (const r of [ecran(v), enListe(v)]) {
      poser(r, "titre", `Ticket ${x.nom}, payé par carte`);
      poser(r, "nom", x.nom);
      poser(r, "montant", `\u2212${euros(x.ttc)}`);
      poser(r, "tva", euros(x.tva));
      poser(r, "categorie", c.nom);
      poser(r, "compte", `${c.numero}, ${c.intitule}`);
      poser(r, "numero", c.numero);
      poser(r, "ticket-nom", x.nom);
      poser(r, "ticket-ttc", euros(x.ttc));
      r.querySelectorAll('[data-lu="point"]').forEach((e) => (e.style.backgroundColor = COULEURS[x.cle]));
      r.querySelectorAll("[data-corrigee]").forEach((e) => {
        e.hidden = d.length === 0;
        const t = un(e, "[data-corrigee-texte]") ?? e;
        t.textContent = `Corrigée : ${d.join(", ")}.${x.retenu ? ` Retenu pour ${x.nom}.` : ""}`;
      });
    }
    for (const r of [ecran(v), enListe(v)]) {
      verdir(un(r, "[data-garage]"), d.length > 0);
      avancer(r, d.length ? 1 : 0, 3);
    }
    un(enListe(v), "[data-garage]").style.backgroundColor = d.length ? "color-mix(in srgb, var(--atlas-montantEntree, #1f7a45) 7%, transparent)" : "";
    ecran(v).querySelectorAll("[data-fichiers-refaits]").forEach((e) => (e.hidden = d.length === 0));
    cocher(un(ecran(v), '[data-feuille="categories"]'), x.cle);
  };
  /** Le bas de la pièce : ses boutons, ou la case qu'on corrige. */
  const bas = (nom) => {
    ecran(lettre()).querySelectorAll("[data-bas]").forEach((e) => (e.hidden = e.dataset.bas !== nom));
    const montant = nom === "montant";
    if (montant) voir("origine");
    ecran(lettre()).querySelectorAll("[data-s-efface]").forEach((e) => (e.hidden = montant || (e.dataset.corrigee !== undefined && changements(l[lettre()]).length === 0)));
    un(ecran(lettre()), '[data-atlas="onglets-de-la-piece"]').style.display = montant ? "none" : "";
    if (montant) un(ecran(lettre()), "aside").scrollIntoView({ block: "end" });
  };
  const voir = (vue) => {
    const r = vu();
    const [rec, ori] = [un(r, '[data-atlas="onglet-reconstitue"]'), un(r, '[data-atlas="onglet-origine"]')];
    const choisi = vue === "origine" ? ori : rec;
    if (choisi.getAttribute("aria-pressed") !== "true") {
      const [s1, s2] = [rec.getAttribute("style"), ori.getAttribute("style")];
      rec.setAttribute("style", s2);
      ori.setAttribute("style", s1);
    }
    rec.setAttribute("aria-pressed", String(vue !== "origine"));
    ori.setAttribute("aria-pressed", String(vue === "origine"));
    un(r, '[data-atlas="reconstituee"]').parentElement.hidden = vue === "origine";
    un(r, '[data-atlas="original"]').parentElement.parentElement.hidden = vue !== "origine";
  };
  const feuille = (nom) => vu().querySelectorAll("[data-feuille]").forEach((f) => { f.hidden = f.dataset.feuille !== nom; if (!f.hidden) un(f, ".atlas-feuille").scrollTop = 0; });
  const lireLesCases = (racine) => {
    const ttc = enCents(un(racine, '[data-case="ttc"]').value);
    const tva = enCents(un(racine, '[data-case="tva"]').value);
    if (ttc === null || tva === null) return void dire("Dans l’appli : un montant se lit en euros, 48,00.");
    if (tva >= ttc) return void dire("Dans l’appli : la TVA ne dépasse pas le total.");
    return { ttc, tva };
  };
  const remplir = (racine) => {
    const x = l[lettre()];
    racine.querySelectorAll("[data-case]").forEach((c) => {
      if (c.dataset.case === "ttc") c.value = enCase(x.ttc);
      if (c.dataset.case === "tva") c.value = enCase(x.tva);
      if (c.dataset.case === "nom") c.value = x.nom;
      if (c.dataset.case === "numero") c.value = comptes[x.cle].numero;
      if (c.dataset.case === "intitule") c.value = comptes[x.cle].intitule;
      delete c.dataset.ecrite;
    });
  };
  // B garde sa feuille ouverte derrière la liste des catégories : ce qu'elle a tapé y reste.
  let essai = null;
  const montrerEssai = () => {
    const f = un(vu(), '[data-feuille="tout"]');
    const c = comptes[essai.cle];
    un(f, "[data-essai-categorie]").textContent = c.nom;
    un(f, "[data-essai-compte]").textContent = `${c.numero}, ${c.intitule}`;
    un(f, "[data-essai-retenir]").hidden = essai.cle === l.b.cle;
    f.querySelectorAll("[data-retenir]").forEach((p) => {
      const oui = (p.dataset.retenir === "toujours") === essai.retenu;
      p.setAttribute("aria-pressed", String(oui));
      p.style.backgroundColor = oui ? "var(--atlas-ink, #1c1c1a)" : "transparent";
      p.style.color = oui ? "var(--atlas-cream, #f5f3ee)" : "var(--atlas-inkSoft, #4a4a44)";
    });
  };
  const ouvrirLeNumero = (cle) => {
    const f = un(vu(), '[data-feuille="numero"]');
    un(f, "h2").textContent = comptes[cle].nom;
    un(f, '[data-case="numero"]').value = comptes[cle].numero;
    un(f, '[data-case="intitule"]').value = comptes[cle].intitule;
    un(f, "[data-propose]").textContent = `Proposé par Cause : ${COMPTES[cle].numero}, ${COMPTES[cle].intitule}. Le vôtre vaut pour tout ce qui est rangé ici, les prochains dossiers compris.`;
    feuille("numero");
  };
  const garderLeNumero = (cle) => {
    const f = un(vu(), '[data-feuille="numero"]');
    const n = un(f, '[data-case="numero"]').value.replace(/\D/g, "");
    if (n.length < 3) return void dire("Un numéro de compte a au moins trois chiffres.");
    comptes[cle].numero = n;
    comptes[cle].intitule = un(f, '[data-case="intitule"]').value.trim() || comptes[cle].intitule;
    return true;
  };
  let choisie = null;
  let numeroPour = null;
  const faits = {
    "onglet-rec": () => voir("reconstituee"),
    "onglet-ori": () => voir("origine"),
    annuler: () => bas("normal"),
    "corriger-montant": () => { remplir(un(vu(), '[data-bas="montant"]')); bas("montant"); const c = un(vu(), '[data-bas="montant"] [data-case="ttc"]'); c.focus({ preventScroll: true }); c.select(); },
    "corriger-nom": () => { remplir(un(vu(), '[data-bas="nom"]')); bas("nom"); const c = un(vu(), '[data-bas="nom"] input'); c.focus({ preventScroll: true }); c.select(); },
    "enregistrer-montant": () => {
      const lu = lireLesCases(un(vu(), '[data-bas="montant"]'));
      if (!lu) return;
      Object.assign(l.a, lu);
      rendre("a");
      bas("normal");
    },
    "enregistrer-nom": () => {
      const nom = un(vu(), '[data-bas="nom"] input').value.trim();
      if (!nom) return dire("Dans l’appli : un ticket garde un fournisseur.");
      l.a.nom = nom;
      rendre("a");
      bas("normal");
    },
    categories: () => feuille("categories"),
    "fermer-feuille": () => { if (numeroPour === "b" || (lettre() === "b" && !un(vu(), '[data-feuille="categories"]').hidden)) { numeroPour = null; return feuille("tout"); } feuille(null); },
    "choisir-categorie": (el) => {
      const cle = el.dataset.atlas.replace("categorie-", "");
      if (lettre() === "b") {
        essai.cle = cle;
        feuille("tout");
        return montrerEssai();
      }
      feuille(null);
      if (cle === l.a.cle) return bas("normal");
      choisie = cle;
      const z = un(vu(), '[data-bas="retenir"]');
      un(z, "[data-choisie]").textContent = `${comptes[cle].nom}, ${comptes[cle].numero}`;
      un(z, '[data-fait="toujours"]').textContent = `Toujours pour ${l.a.nom}`;
      bas("retenir");
    },
    toujours: () => { Object.assign(l.a, { cle: choisie, retenu: true }); rendre("a"); bas("normal"); },
    "cette-fois": () => { Object.assign(l.a, { cle: choisie, retenu: false }); rendre("a"); bas("normal"); },
    numero: () => { numeroPour = lettre(); ouvrirLeNumero(numeroPour === "b" ? essai.cle : l.a.cle); },
    "enregistrer-numero": () => {
      const v = lettre();
      if (!garderLeNumero(v === "b" ? essai.cle : l.a.cle)) return;
      numeroPour = null;
      rendre("a");
      rendre("b");
      if (v === "b") { feuille("tout"); montrerEssai(); } else feuille(null);
    },
    tout: () => { essai = { cle: l.b.cle, retenu: false }; remplir(un(vu(), '[data-feuille="tout"]')); montrerEssai(); feuille("tout"); },
    retenir: (el) => { essai.retenu = el.dataset.retenir === "toujours"; montrerEssai(); },
    "enregistrer-tout": () => {
      const f = un(vu(), '[data-feuille="tout"]');
      const lu = lireLesCases(f);
      if (!lu) return;
      const nom = un(f, '[data-case="nom"]').value.trim() || l.b.nom;
      Object.assign(l.b, lu, { nom, retenu: essai.cle !== l.b.cle ? essai.retenu : l.b.retenu, cle: essai.cle });
      rendre("b");
      feuille(null);
    },
    "comme-avant": () => { const v = lettre(); comptes = JSON.parse(JSON.stringify(COMPTES)); l[v] = { ...DEPART }; rendre("a"); rendre("b"); },
    photo: () => feuille("photo"),
    "ne-plus-retenir": () => { feuille(null); un(vu(), "[data-par-fournisseur]").hidden = true; dire("Garage du Pont n’est plus retenu."); },
    "ouvrir-retenu": () => feuille("retenu"),
    reponse: (el) => { un(vu(), "[data-carte]").hidden = true; vu().querySelectorAll("[data-reponse]").forEach((e) => (e.hidden = e.dataset.reponse !== el.dataset.dite)); },
  };
  // ─── A, sur les autres lignes ───
  const laquelle = () => vu().dataset.planche.replace("corriger-autres-", "").replace("-ticket", "");
  const changee = (nom) => {
    const [x, avant] = [x4[nom], AUTRES[nom]];
    const d = [];
    if (x.tva !== avant.tva) d.push(`TVA ${euros(x.tva)} au lieu de ${euros(avant.tva)}`);
    if (x.cle !== avant.cle) d.push(`${comptes[x.cle].nom} au lieu de ${COMPTES[avant.cle].nom}`);
    if (comptes[x.cle].numero !== COMPTES[x.cle].numero) d.push(`compte ${comptes[x.cle].numero} au lieu de ${COMPTES[x.cle].numero}`);
    return d;
  };
  const rendreLesAutres = () => {
    const noms = Object.keys(AUTRES);
    const faites = noms.filter((nom) => changee(nom).length > 0).length;
    document.querySelectorAll('[data-planche^="corriger-autres"]').forEach((r) => avancer(r, faites, noms.length));
    for (const nom of noms) {
      const [x, d] = [x4[nom], changee(nom)];
      const c = comptes[x.cle];
      document.querySelectorAll(`[data-autre="${nom}"]`).forEach((r) => {
        poser(r, "categorie", c.nom);
        poser(r, "numero", c.numero);
        poser(r, "compte", `${c.numero}, ${c.intitule}`);
        if (x.tva !== undefined) poser(r, "tva", euros(x.tva));
        r.querySelectorAll('[data-lu="point"]').forEach((e) => (e.style.backgroundColor = COULEURS[x.cle]));
        r.querySelectorAll("[data-corrigee], [data-fichiers-refaits]").forEach((e) => (e.hidden = d.length === 0));
        r.querySelectorAll("[data-corrigee]").forEach((e) => ((un(e, "[data-corrigee-texte]") ?? e).textContent = `Corrigée : ${d.join(", ")}.${x.retenu ? ` Retenu pour ${x.pour}.` : ""}`));
        if (r.tagName === "TR") {
          verdir(r, d.length > 0);
          r.style.backgroundColor = d.length ? "color-mix(in srgb, var(--atlas-montantEntree, #1f7a45) 7%, transparent)" : "";
        }
      });
      const f = document.querySelector(`[data-planche="corriger-autres-${nom}-ticket"] [data-feuille="categories"]`);
      if (f) cocher(f, x.cle);
    }
  };
  /** La TVA se tape le ticket sous les yeux : la carte s'efface, comme pour un montant. */
  const basAutre = (nom) => {
    vu().querySelectorAll("[data-bas]").forEach((e) => (e.hidden = e.dataset.bas !== nom));
    vu().querySelectorAll("[data-s-efface]").forEach((e) => (e.hidden = nom === "tva" || (e.dataset.corrigee !== undefined && changee(laquelle()).length === 0)));
  };
  const poserAutre = (quoi) => { Object.assign(x4[laquelle()], quoi); rendreLesAutres(); basAutre("normal"); };
  const autres = {
    annuler: () => basAutre("normal"),
    "fermer-feuille": () => feuille(null),
    categories: () => feuille("categories"),
    "choisir-categorie": (el) => {
      const x = x4[laquelle()];
      choisie = el.dataset.atlas.replace("categorie-", "");
      feuille(null);
      if (choisie === x.cle) return basAutre("normal");
      un(vu(), "[data-choisie]").textContent = `${comptes[choisie].nom}, ${comptes[choisie].numero}`;
      basAutre("retenir");
    },
    toujours: () => poserAutre({ cle: choisie, retenu: true }),
    "cette-fois": () => poserAutre({ cle: choisie, retenu: false }),
    numero: () => ouvrirLeNumero(x4[laquelle()].cle),
    "enregistrer-numero": () => { if (garderLeNumero(x4[laquelle()].cle)) { rendreLesAutres(); feuille(null); } },
    "corriger-tva": () => { basAutre("tva"); const c = un(vu(), '[data-bas="tva"] input'); c.value = enCase(x4[laquelle()].tva); c.focus({ preventScroll: true }); c.select(); },
    "enregistrer-tva": () => {
      const t = un(vu(), '[data-bas="tva"] input').value;
      const tva = Number(t.replace(",", ".")) === 0 && t.trim() !== "" ? 0 : enCents(t);
      if (tva === null) return dire("Dans l’appli : un montant se lit en euros, 10,00.");
      if (tva >= x4[laquelle()].ttc) return dire("Dans l’appli : la TVA ne dépasse pas le total.");
      poserAutre({ tva });
    },
    "comme-avant": () => { comptes = JSON.parse(JSON.stringify(COMPTES)); x4[laquelle()] = { ...AUTRES[laquelle()] }; rendreLesAutres(); },
  };
  /** La TVA suit le total tant qu'elle n'a pas été tapée, comme sur la feuille d'un achat. */
  document.addEventListener("input", (ev) => {
    const c = ev.target;
    if (c.dataset.case === "tva") c.dataset.ecrite = "oui";
    if (c.dataset.case !== "ttc") return;
    const tva = c.closest("[data-bas], [data-feuille]").querySelector('[data-case="tva"]');
    const n = enCents(c.value);
    if (!tva.dataset.ecrite) tva.value = n === null ? "" : enCase(Math.round(n / 6));
  });
  document.addEventListener("click", (ev) => {
    const fond = ev.target.closest(".planche-feuille");
    const el = ev.target.closest("[data-fait]");
    const gestes = vu().dataset.planche.startsWith("corriger-autres") ? autres : faits;
    if (fond && ev.target === fond) { ev.stopImmediatePropagation(); return gestes["fermer-feuille"](); }
    if (el) { ev.preventDefault(); ev.stopImmediatePropagation(); return gestes[el.dataset.fait](el); }
    // Toucher une variante la rend neuve : la planche se rejoue autant qu'on veut.
    if (ev.target.closest(".planche-tete button")) {
      neuf();
      rendre("a");
      rendre("b");
      rendreLesAutres();
      document.querySelectorAll("[data-feuille]").forEach((f) => (f.hidden = true));
      document.querySelectorAll("[data-bas]").forEach((e) => (e.hidden = e.dataset.bas !== "normal"));
      document.querySelectorAll("[data-s-efface]:not([data-corrigee])").forEach((e) => (e.hidden = false));
      document.querySelectorAll("[data-carte], [data-par-fournisseur]").forEach((e) => (e.hidden = false));
      document.querySelectorAll("[data-reponse]").forEach((e) => (e.hidden = true));
    }
  }, true);
  rendre("a");
  rendre("b");
  rendreLesAutres();
}

const COMPTES = JSON.parse(readFileSync(`${S}/comptes.data.json`, "utf8"));
/** La couleur de chaque catégorie, lue sur le vrai écran « Numéros de compte ». */
const COULEURS = Object.fromEntries([...lire("comptes").html.matchAll(/data-atlas="compte-(\w+)"><i [^>]*background-color:([^"]+)"/g)].map((m) => [m[1], m[2]]));
if (Object.keys(COULEURS).length !== Object.keys(COMPTES).length) throw new Error(`${Object.keys(COULEURS).length} couleurs lues pour ${Object.keys(COMPTES).length} catégories`);

await composer({
  sortie: SORTIE,
  css: readFileSync(`${S}/css.txt`, "utf8") + STYLE,
  titre: "La comptable corrige une ligne",
  surtitre: "Pour mon comptable",
  sujets: SUJETS,
  etats: [
    etat("corriger-aujourdhui", liste),
    etat("corriger-aujourdhui-ticket", ticket),
    etat("corriger-a", liste),
    etat("corriger-a-ticket", ticket),
    etat("corriger-b", liste),
    etat("corriger-b-ticket", ticket),
    etat("corriger-autres", lire("autres")),
    ...Object.keys(AUTRES).map((nom) => etat(`corriger-autres-${nom}-ticket`, lire(`autres-${nom}`))),
    etat("patron-a", dossiers),
    etat("patron-b", dossiers),
    etat("apres-ticket", lire("releve")),
    etat("apres-retenu", lire("comptes")),
    etat("fichiers-refaits", liste),
    etat("fichiers-suivant", liste),
    // Deux feuilles de l'appli, reprises puis retirées par les retouches.
    { nom: "modele-categories", corps: lire("feuille-categories") },
    { nom: "modele-categories-entree", corps: lire("feuille-categories-entree") },
    { nom: "modele-numero", corps: lire("feuille-numero") },
  ],
  donnees: { COMPTES, COULEURS, AUTRES },
  scriptEnPlus: `(${vivre.toString()})(${JSON.stringify(COMPTES)}, ${JSON.stringify(COULEURS)}, ${JSON.stringify(AUTRES)});`,
  retouches: (etat, { COULEURS, AUTRES }) => {
    const un = (racine, selecteur) => {
      const e = racine.querySelector(selecteur);
      if (!e) throw new Error(`${selecteur} est introuvable dans ${racine.dataset?.planche ?? racine.tagName}`);
      return e;
    };
    const el = (html) => {
      const t = document.createElement("template");
      t.innerHTML = html.trim();
      return t.content.firstElementChild;
    };
    const DOUX = "color:var(--atlas-inkSoft, #4a4a44)";
    const TRAIT = "var(--atlas-line, rgba(28,28,26,0.12))";
    const TITRE = "font-family:var(--font-display)";
    const PLEIN = "background-color:var(--atlas-plein, #7d9a6d);color:var(--atlas-card, #faf9f5)";
    const CREUX = `box-shadow:inset 0 0 0 1.5px ${TRAIT};background-color:var(--atlas-card, #faf9f5);color:var(--atlas-ink, #1c1c1a)`;
    const BOUTON = "min-h-[50px] min-w-0 flex-1 basis-0 rounded-full px-2 text-center text-[15.5px] font-semibold";
    const LARGE = "flex min-h-[52px] w-full items-center justify-center rounded-full px-5 text-[16px] font-semibold";
    const MOT = "min-h-[48px] w-full text-[15.5px] font-semibold";
    const CASE = "mt-1.5 block min-h-[50px] w-full rounded-xl px-3 text-[17px] font-semibold tabular-nums outline-none";
    const FOND_CASE = `box-shadow:inset 0 0 0 1.5px ${TRAIT};background-color:var(--atlas-cream, #f5f3ee);color:var(--atlas-ink, #1c1c1a)`;
    const CRAYON = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="flex-none" style="color:var(--atlas-or, #B98B47)"><path d="M4.5 19.5l1-4.3L15.6 5.1a2.1 2.1 0 0 1 3 3L8.5 18.5z"></path><path d="M13.5 7.2l3 3"></path></svg>`;
    const champ = (nom, cle, attrs = 'inputmode="decimal"') => `<label class="block text-[14px] font-semibold" style="${DOUX}">${nom}<input data-case="${cle}" ${attrs} autocomplete="off" class="${CASE}" style="${FOND_CASE}"></label>`;

    /** Une rangée de la carte : un crayon quand elle se change, rien sinon. */
    const rang = (fait, dedans, haut) =>
      el(`<${fait ? `button type="button" data-fait="${fait}"` : "div"} class="flex min-h-[52px] w-full items-center gap-3 py-2 text-left"${haut ? ` style="border-top:1px solid ${TRAIT}"` : ""}><span class="min-w-0 flex-1">${dedans}</span>${fait ? CRAYON : ""}</${fait ? "button" : "div"}>`);
    const CATEGORIE = `<span class="flex items-center gap-2 text-[15px] font-semibold"><i class="h-2.5 w-2.5 flex-none rounded-full" data-lu="point"></i><span data-lu="categorie"></span></span>`;
    const COMPTE = `<span class="block text-[14.5px] tabular-nums" data-lu="compte"></span>`;
    const deux = (ok) => `<div class="mt-3 flex gap-2"><button type="button" data-fait="${ok}" class="${BOUTON}" style="${PLEIN}">Enregistrer</button><button type="button" data-fait="annuler" class="${BOUTON}" style="${CREUX}">Annuler</button></div>`;
    const retenir = (pour) =>
      el(`<div data-bas="retenir" hidden><p class="mb-3 text-[17px]" style="${TITRE}" data-choisie></p><div class="grid gap-2"><button type="button" data-fait="toujours" class="${LARGE}" style="${PLEIN}">Toujours pour ${pour}</button><button type="button" data-fait="cette-fois" class="${LARGE}" style="${CREUX}">Cette fois</button><button type="button" data-fait="annuler" class="${MOT}" style="${DOUX}">Annuler</button></div></div>`);
    /** Ce qui a changé, sous la carte, avec le geste qui défait. */
    const ceQuiAChange = () =>
      el(`<div data-corrigee data-s-efface hidden class="mt-3"><p data-corrigee-texte class="text-[14.5px] font-semibold leading-[1.45]" style="color:var(--atlas-montantEntree, #1f7a45)"></p><button type="button" data-fait="comme-avant" class="min-h-[44px] text-[15px] font-semibold" style="color:var(--atlas-orTexte, #8b6835)">Remettre comme avant</button></div>`);
    const corrigeeEnListe = () => el(`<span class="col-start-2 col-end-4 row-start-3 mt-1 block text-[13.5px]" style="color:var(--atlas-montantEntree, #1f7a45)" data-corrigee hidden></span>`);
    const basNormal = (normal) => {
      const bas = el(`<div data-bas="normal"><p class="mb-2.5 rounded-lg px-3 py-2.5 text-[14px]" style="background-color:var(--atlas-carteVertFond, #e1e8da);color:var(--atlas-carteVertTexte, #506f44)" data-fichiers-refaits hidden>Le PDF, l’Excel et le FEC sont refaits.</p></div>`);
      normal.replaceWith(bas);
      bas.append(normal);
    };

    // ─── Les feuilles de l'appli, prêtes à se poser ailleurs ───
    const coquille = (nom, dedans) => {
      const f = un(etat("modele-numero"), ".fixed.inset-0.z-40").cloneNode(true);
      f.className = "planche-feuille fixed inset-0 z-50 flex items-end";
      f.dataset.feuille = nom;
      f.hidden = true;
      un(f, '[aria-label="Refermer"]').dataset.fait = "fermer-feuille";
      un(f, ".atlas-feuille").lastElementChild.replaceWith(typeof dedans === "string" ? el(dedans) : dedans);
      return f;
    };
    const feuilleDesCategories = (modele = "modele-categories", titre = "Ticket Garage du Pont", quand = "28 novembre", cochee = "materiaux") => {
      const c = un(etat(modele), '[data-atlas="feuille-categories"]').cloneNode(true);
      un(c, "p").textContent = titre;
      un(c, "p + p").textContent = quand;
      c.querySelectorAll('[data-atlas^="categorie-"]').forEach((b) => {
        b.dataset.fait = "choisir-categorie";
        if (!b.querySelector("svg")) un(b, "span").prepend(un(c, `[data-atlas="categorie-${cochee}"] svg`).cloneNode(true));
      });
      [...c.querySelectorAll("button")].at(-1).dataset.fait = "fermer-feuille";
      return coquille("categories", c);
    };
    const feuilleDuNumero = () => {
      const c = un(etat("modele-numero"), '[data-atlas="feuille-compte"]').cloneNode(true);
      const numero = un(c, '[data-atlas="saisie-du-compte"]');
      numero.dataset.case = "numero";
      const intitule = un(c, '[data-atlas="intitule-du-compte"]');
      intitule.replaceWith(el(`<div class="mt-3">${champ("Intitulé", "intitule", 'type="text"')}</div>`));
      const propose = [...c.querySelectorAll("p")].at(-1);
      propose.dataset.propose = "";
      un(c, '[data-atlas="enregistrer-le-compte"]').dataset.fait = "enregistrer-numero";
      return coquille("numero", c);
    };

    // ─── 1. Corriger une ligne ───
    for (const v of ["aujourdhui", "a", "b"]) {
      const l = etat(`corriger-${v}`);
      const t = etat(`corriger-${v}-ticket`);
      const lignes = [l, t].flatMap((r) => [...r.querySelectorAll('[data-atlas="ligne-du-comptable"]')]);
      lignes.forEach((ligne) => {
        const garage = ligne.textContent.includes("Garage du Pont");
        const ouvrir = un(ligne, '[data-atlas="ouvrir-justificatif"]');
        if (garage) {
          ligne.dataset.garage = "";
          ouvrir.dataset.va = `corriger-${v}-ticket`;
        } else ouvrir.dataset.dit = "Dans l’appli : ouvre ce ticket. L’exemple est celui du garage.";
        un(ligne, '[data-atlas="rond-valider"]').dataset.dit = "Comme aujourd’hui : la ligne est validée.";
        un(ligne, '[data-atlas="rond-rejeter"]').dataset.dit = "Comme aujourd’hui : elle dit pourquoi, et vous la reprenez.";
        if (v === "aujourdhui") return;
        // Le numéro de compte se voit dès la liste : c'est lui qu'elle vérifie.
        const point = un(ligne, "td span i");
        const mot = point.parentElement;
        const cle = garage ? "materiaux" : ligne.textContent.includes("Station") ? "carburant" : "materiaux";
        mot.replaceChildren(point);
        point.style.backgroundColor = COULEURS[cle];
        mot.append(el(garage ? `<span><span data-lu="categorie"></span>, <span data-lu="numero"></span></span>` : `<span>${cle === "carburant" ? "Carburant, 6061" : "Matériaux et plants, 601"}</span>`));
        if (!garage) return;
        point.dataset.lu = "point";
        mot.previousElementSibling.dataset.lu = "titre";
        un(ligne, '[data-atlas="montant-de-la-ligne"]').dataset.lu = "montant";
        mot.after(corrigeeEnListe());
      });
      for (const r of [l, t]) un(r, '[data-atlas="fermer-apercu"]').dataset.dit = "Dans l’appli : revient à son client.";

      const piece = un(t, "aside");
      un(piece, "button").dataset.va = `corriger-${v}`;
      un(piece, '[data-atlas="onglet-reconstitue"]').dataset.fait = "onglet-rec";
      un(piece, '[data-atlas="onglet-origine"]').dataset.fait = "onglet-ori";
      const valider = un(piece, '[data-atlas="valider"]');
      valider.dataset.va = `corriger-${v}`;
      valider.dataset.dit = "Validée, comme aujourd’hui.";
      un(piece, '[data-atlas="rejeter"]').dataset.dit = "Comme aujourd’hui : elle dit pourquoi, et vous reprenez le ticket.";
      const normal = valider.parentElement;
      if (v === "aujourdhui") continue;

      const papier = un(piece, '[data-atlas="reconstituee"]');
      papier.firstElementChild.dataset.lu = "ticket-nom";
      papier.children[3].lastElementChild.dataset.lu = "ticket-ttc";
      papier.children[4].lastElementChild.dataset.lu = "tva";

      const zone = normal.parentElement;
      basNormal(normal);
      const defile = un(piece, '[data-atlas="onglets-de-la-piece"]').parentElement;
      const carte = defile.firstElementChild;
      carte.dataset.sEfface = "";
      carte.after(ceQuiAChange());
      const [nom, montant, jour] = carte.children;
      nom.dataset.lu = "titre";
      montant.dataset.lu = "montant";
      if (v === "a") {
        carte.className = "rounded-xl px-4 py-1";
        jour.textContent = "28 novembre 2026";
        const rangNom = rang("corriger-nom", "", false);
        rangNom.firstElementChild.append(nom, jour);
        const rangMontant = rang("corriger-montant", "", true);
        montant.classList.remove("mt-1");
        rangMontant.firstElementChild.append(montant, el(`<span class="mt-1 block text-[13.5px]" style="${DOUX}">dont TVA <span data-lu="tva"></span></span>`));
        carte.replaceChildren(
          rangNom,
          rangMontant,
          rang("categories", CATEGORIE, true),
          rang("numero", COMPTE, true)
        );
        zone.append(
          el(`<div data-bas="montant" hidden><div class="grid grid-cols-2 gap-2.5">${champ("Total TTC", "ttc")}${champ("dont TVA", "tva")}</div>${deux("enregistrer-montant")}</div>`),
          el(`<div data-bas="nom" hidden>${champ("Fournisseur", "nom", 'type="text"')}${deux("enregistrer-nom")}</div>`),
          retenir("Garage du Pont")
        );
      } else {
        jour.textContent = "";
        jour.append("28 novembre 2026, ", el(`<span><span data-lu="categorie"></span>, <span data-lu="numero"></span></span>`));
        const corriger = valider.cloneNode(true);
        corriger.textContent = "Corriger";
        corriger.dataset.atlas = "corriger";
        corriger.setAttribute("style", CREUX);
        delete corriger.dataset.va;
        delete corriger.dataset.dit;
        corriger.dataset.fait = "tout";
        valider.after(corriger);
        const PUCE = `min-h-[44px] rounded-full px-4 text-[14.5px] font-semibold`;
        t.append(
          coquille(
            "tout",
            `<div><h2 class="text-[26px] leading-[1.15]" style="${TITRE}">Corriger</h2>
              <div class="mt-4">${champ("Fournisseur", "nom", 'type="text"')}</div>
              <div class="mt-3 grid grid-cols-2 gap-2.5">${champ("Total TTC", "ttc")}${champ("dont TVA", "tva")}</div>
              <div class="mt-4 rounded-xl px-4" style="background-color:var(--atlas-card, #faf9f5)">
                <button type="button" data-fait="categories" class="flex min-h-[52px] w-full items-center gap-3 py-2 text-left"><span class="min-w-0 flex-1 text-[16px]" style="${TITRE}" data-essai-categorie></span>${CRAYON}</button>
                <button type="button" data-fait="numero" class="flex min-h-[52px] w-full items-center gap-3 py-2 text-left" style="border-top:1px solid ${TRAIT}"><span class="min-w-0 flex-1 text-[14.5px] tabular-nums" data-essai-compte></span>${CRAYON}</button>
              </div>
              <div class="mt-3 flex flex-wrap gap-2" data-essai-retenir hidden><button type="button" data-fait="retenir" data-retenir="toujours" class="${PUCE}" style="box-shadow:inset 0 0 0 1px ${TRAIT}">Toujours pour Garage du Pont</button><button type="button" data-fait="retenir" data-retenir="fois" class="${PUCE}" style="box-shadow:inset 0 0 0 1px ${TRAIT}">Cette fois</button></div>
              <div class="mt-5 grid gap-1"><button type="button" data-fait="enregistrer-tout" class="${LARGE}" style="${PLEIN}">Enregistrer</button><button type="button" data-fait="fermer-feuille" class="${MOT}" style="${DOUX}">Annuler</button></div></div>`
          )
        );
      }
      t.append(feuilleDesCategories(), feuilleDuNumero());
    }

    // ─── 1 bis. A, sur les autres lignes : un crayon là où ça se change, et là seulement ───
    const FIXE = "Dans l’appli : rien. Ce montant est celui de la banque.";
    for (const ou of ["", ...Object.keys(AUTRES).map((nom) => `-${nom}-ticket`)]) {
      const t = etat(`corriger-autres${ou}`);
      un(t, '[data-atlas="fermer-apercu"]').dataset.dit = "Dans l’appli : revient à son client.";
      t.querySelectorAll('[data-atlas="ligne-du-comptable"]').forEach((ligne) => {
        const nom = Object.keys(AUTRES).find((n) => ligne.textContent.includes(AUTRES[n].ligne));
        ligne.dataset.autre = nom;
        un(ligne, '[data-atlas="ouvrir-justificatif"]').dataset.va = `corriger-autres-${nom}-ticket`;
        un(ligne, '[data-atlas="rond-valider"]').dataset.dit = "Comme aujourd’hui : la ligne est validée.";
        un(ligne, '[data-atlas="rond-rejeter"]').dataset.dit = "Comme aujourd’hui : elle dit pourquoi, et vous la reprenez.";
        const point = un(ligne, "td span i");
        const mot = point.parentElement;
        point.dataset.lu = "point";
        mot.replaceChildren(point, el(`<span><span data-lu="categorie"></span>, <span data-lu="numero"></span></span>`));
        mot.after(corrigeeEnListe());
      });
    }
    for (const [nom, x] of Object.entries(AUTRES)) {
      const t = etat(`corriger-autres-${nom}-ticket`);
      const piece = un(t, "aside");
      piece.dataset.autre = nom;
      un(piece, "button").dataset.va = "corriger-autres";
      const valider = un(piece, '[data-atlas="valider"]');
      valider.dataset.va = "corriger-autres";
      valider.dataset.dit = "Validée, comme aujourd’hui.";
      un(piece, '[data-atlas="rejeter"]').dataset.dit = "Comme aujourd’hui : elle dit pourquoi, et vous reprenez la ligne.";
      if (x.suivante) un(piece, '[data-atlas="suivant"]').dataset.va = `corriger-autres-${x.suivante}-ticket`;
      const zone = valider.parentElement.parentElement;
      basNormal(valider.parentElement);
      const carte = un(piece, ".overflow-y-auto").firstElementChild.firstElementChild;
      const [titre, montant, jour] = carte.children;
      jour.textContent = jour.textContent.replace(/, .*/, "");
      montant.classList.remove("mt-1");
      const rangTitre = rang(null, "", false);
      rangTitre.firstElementChild.append(titre, jour);
      const rangMontant = rang(null, "", true);
      rangMontant.firstElementChild.append(montant);
      rangMontant.dataset.dit = FIXE;
      const rangCategorie = rang(x.feuille ? "categories" : null, CATEGORIE, true);
      if (!x.feuille) rangCategorie.dataset.dit = "Dans l’appli : rien. L’argent d’une facture va au client.";
      carte.className = "rounded-xl px-4 py-1";
      carte.dataset.sEfface = "";
      carte.replaceChildren(rangTitre, rangMontant, ...(x.tva === undefined ? [] : [rang("corriger-tva", `<span class="block text-[15px]">dont TVA <span class="tabular-nums" data-lu="tva"></span></span>`, true)]), rangCategorie, rang("numero", COMPTE, true));
      carte.after(ceQuiAChange());
      if (x.tva !== undefined) {
        zone.append(el(`<div data-bas="tva" hidden>${champ("dont TVA", "tva")}${deux("enregistrer-tva")}</div>`));
        un(piece, '[data-atlas="reconstituee"]').lastElementChild.lastElementChild.dataset.lu = "tva";
      }
      if (x.feuille) {
        zone.append(retenir(x.pour));
        t.append(x.feuille === "entree" ? feuilleDesCategories("modele-categories-entree", x.ligne, x.quand, x.cle) : feuilleDesCategories("modele-categories", x.ligne, x.quand));
      }
      t.append(feuilleDuNumero());
    }

    // ─── 2. Chez le patron : la carte en tête de Mes dossiers, là où vit déjà l'échéance d'un dossier ───
    const photo = un(etat("corriger-aujourdhui-ticket"), '[data-atlas="original"]').getAttribute("src");
    const quoi = (compte) => `
      <p class="mt-2 text-[15.5px] font-semibold">Garage du Pont, 28 novembre</p>
      <p class="mt-1 text-[15px] leading-[1.45]">48,00\u00a0€ au lieu de 148,00\u00a0€</p>
      <p class="text-[15px] leading-[1.45]">TVA 8,00\u00a0€ au lieu de 24,67\u00a0€</p>
      ${compte ? `<p class="text-[15px] leading-[1.45]">Entretien et réparations, 6155, au lieu de Matériaux et plants, 601</p>` : ""}`;
    const VERT = "background-color:var(--atlas-carteVertFond, #e1e8da);color:var(--atlas-carteVertTexte, #506f44)";
    const AMBRE = "background-color:var(--atlas-carteAmbreFond, #ede3d2);color:var(--atlas-carteAmbreTexte, #806031)";
    const carteDuPatron = (nom, style, titre, compte, gestes, reponses) => {
      const range = [...etat(nom).querySelectorAll("p, h2")].find((e) => e.textContent.trim() === "Rangés");
      const carte = el(`<div class="mx-6 mt-5 rounded-[18px] px-[18px] py-4" style="${style}" data-carte><p class="text-[19px] leading-[1.25]" style="${TITRE}">${titre}</p>${quoi(compte)}<div class="mt-3.5 grid gap-2">${gestes}</div></div>`);
      range.before(carte, ...Object.entries(reponses).map(([cle, t]) => el(`<p class="mx-6 mt-5 rounded-[14px] px-4 py-3 text-[15px] leading-[1.45]" style="${CREUX}" data-reponse="${cle}" hidden>${t}</p>`)));
      etat(nom).append(coquille("photo", `<div><img src="${photo}" alt="Le ticket du garage" class="mx-auto rounded-lg" style="max-height:60dvh;max-width:100%"><button type="button" data-fait="fermer-feuille" class="mt-2 ${MOT}" style="${DOUX}">Fermer</button></div>`));
    };
    const VOIR = `<button type="button" data-fait="photo" class="${LARGE}" style="${CREUX}">Voir le ticket</button>`;
    carteDuPatron(
      "patron-a", VERT, "Claire Martin a corrigé 1 ticket", true,
      `${VOIR}<button type="button" data-fait="reponse" data-dite="avant" class="${MOT}">Remettre comme avant</button>`,
      { avant: "Remis à 148,00\u00a0€. Claire Martin le voit sur sa ligne." }
    );
    carteDuPatron(
      "patron-b", AMBRE, "Claire Martin veut corriger 1 ticket", false,
      `<button type="button" data-fait="reponse" data-dite="oui" class="${LARGE}" style="${PLEIN}">Accepter</button>${VOIR}<button type="button" data-fait="reponse" data-dite="non" class="${MOT}">Refuser</button>`,
      { oui: "48,00\u00a0€, c’est noté. Claire Martin le voit sur sa ligne.", non: "Resté à 148,00\u00a0€. Claire Martin le voit sur sa ligne." }
    );

    // ─── 3. La fois d'après ───
    const suivant = [...etat("apres-ticket").querySelectorAll('[data-atlas="ligne-du-releve"]')].find((l) => l.textContent.includes("Garage du Pont"));
    un(suivant, '[data-atlas="categorie-de-la-ligne"]').textContent = "Entretien et réparations, 6155";
    un(suivant, "span").style.backgroundColor = COULEURS.entretien;
    const reglage = etat("apres-retenu");
    const parFournisseur = un(reglage, '[data-atlas="comptes-chantier"]').cloneNode(true);
    parFournisseur.dataset.atlas = "comptes-par-fournisseur";
    parFournisseur.dataset.parFournisseur = "";
    un(parFournisseur, "h2").textContent = "Par fournisseur";
    const retenu = un(parFournisseur, "li").cloneNode(true);
    un(retenu, "button").dataset.atlas = "retenu-garage";
    un(retenu, "button").dataset.fait = "ouvrir-retenu";
    un(retenu, "i").style.backgroundColor = COULEURS.entretien;
    un(retenu, "span span").textContent = "Garage du Pont";
    un(retenu, "span span").after(el(`<span class="mt-0.5 block text-[14px]" style="${DOUX}">Entretien et réparations</span>`));
    un(retenu, '[data-atlas="numero-du-compte"]').textContent = "6155";
    un(parFournisseur, "ul").replaceChildren(retenu);
    un(reglage, '[data-atlas="comptes-chantier"]').before(parFournisseur);
    reglage.append(
      coquille(
        "retenu",
        `<div><h2 class="text-[26px] leading-[1.15]" style="${TITRE}">Garage du Pont</h2><p class="mt-2 text-[15.5px] leading-[1.45]">Entretien et réparations, 6155</p><p class="mt-1 text-[15px]" style="${DOUX}">Retenu par Claire Martin le 23 décembre.</p><div class="mt-5 grid gap-1"><button type="button" data-fait="ne-plus-retenir" class="${LARGE}" style="${CREUX}">Ne plus retenir</button><button type="button" data-fait="fermer-feuille" class="${MOT}" style="${DOUX}">Fermer</button></div></div>`
      )
    );

    // ─── 4. Les trois fichiers ───
    const corrigee = (nom, style, titre, dit) => {
      const e = etat(nom);
      e.querySelectorAll('[data-atlas="ligne-du-comptable"]').forEach((ligne) => {
        const garage = ligne.textContent.includes("Garage du Pont");
        const point = un(ligne, "td span i");
        const mot = point.parentElement;
        const cle = garage ? "entretien" : ligne.textContent.includes("Station") ? "carburant" : "materiaux";
        point.style.backgroundColor = COULEURS[cle];
        mot.replaceChildren(point, { entretien: "Entretien et réparations, 6155", carburant: "Carburant, 6061", materiaux: "Matériaux et plants, 601" }[cle]);
        const rond = un(ligne, '[data-atlas="rond-valider"]');
        rond.setAttribute("aria-pressed", "true");
        rond.dataset.dit = "Comme aujourd’hui : un second appui l’enlève.";
        un(ligne, '[data-atlas="rond-rejeter"]').dataset.dit = "Comme aujourd’hui : elle dit pourquoi, et vous la reprenez.";
        un(ligne, '[data-atlas="ouvrir-justificatif"]').dataset.dit = "Dans l’appli : ouvre ce ticket.";
        rond.setAttribute("style", "background-color:var(--atlas-montantEntree, #1f7a45);color:var(--atlas-card, #faf9f5)");
        ligne.style.backgroundColor = "color-mix(in srgb, var(--atlas-montantEntree, #1f7a45) 7%, transparent)";
        if (!garage) return;
        un(ligne, '[data-atlas="montant-de-la-ligne"]').textContent = "\u221248,00\u00a0€";
        mot.after(el(`<span class="col-start-2 col-end-4 row-start-3 mt-1 block text-[13.5px]" style="color:var(--atlas-montantEntree, #1f7a45)">Corrigée : 48,00\u00a0€ au lieu de 148,00\u00a0€, Entretien et réparations au lieu de Matériaux et plants.</span>`));
      });
      un(e, '[data-atlas="avancement"] b').textContent = "3 sur 3";
      un(e, '[data-atlas="avancement"]').parentElement.nextElementSibling.firstElementChild.style.width = "100%";
      un(e, '[aria-label="Mois"] button span:last-child').textContent = "3 sur 3";
      un(e, '[aria-label="Mois"]').before(el(`<div class="mt-4 rounded-xl px-3.5 py-3 text-[14.5px] leading-[1.45]" style="${style}"><b class="block text-[15.5px] font-bold">${titre}</b>${dit}</div>`));
    };
    corrigee("fichiers-refaits", VERT, "Les trois fichiers sont refaits", "PDF, Excel et FEC, avec votre correction.");
    corrigee("fichiers-suivant", AMBRE, "Dossier déjà téléchargé", "La correction s’écrit dans celui de décembre. Ne la refaites pas dans votre logiciel.");

    document.querySelectorAll('[aria-label="Mois"] button').forEach((b) => (b.dataset.dit = "Dans l’appli : les lignes de ce mois. Ce dossier n’a que novembre."));

    etat("modele-categories").remove();
    etat("modele-categories-entree").remove();
    etat("modele-numero").remove();
  },
});
console.log(`Composé : ${SORTIE}`);
