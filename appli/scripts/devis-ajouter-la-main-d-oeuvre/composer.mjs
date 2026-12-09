// Compose la planche « Ajouter la main d'œuvre »
// (`appli/soignee/devis-ajouter-la-main-d-oeuvre.html`) sur le vrai devis, sa
// vraie feuille et le vrai devis d'après, figés par `figer.mjs`. Sa demande du
// 9 décembre 2026 : *« un truc simple, un bouton, on clique, ajouter la main
// d'œuvre »*.
//
// Rien n'est redessiné : c'est l'écran de l'appli corrigée, où « Ajouter la
// main d'œuvre » reste au bas de la feuille. La planche fait vivre ses
// compteurs et son prix, et le devis d'après prend le calcul choisi.
//   node appli/scripts/devis-ajouter-la-main-d-oeuvre/composer.mjs <dossier figé> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [F, sortie] = process.argv.slice(2);
const lire = (nom) => JSON.parse(readFileSync(`${F}/${nom}.json`, "utf8"));

const SCRIPT_EN_PLUS = `
(() => {
  const DUREES = [{ l: "½ journée", j: 0.5 }, { l: "1 journée", j: 1 }];
  for (let i = 2; i <= 200; i++) DUREES.push({ l: i + " jours", j: i });
  // Deux cas, chacun sa feuille et son devis d'après : « » sans main
  // d'œuvre, « 2 » avec sa ligne déjà là.
  let cas = "";
  const f = () => document.querySelector('[data-planche="feuille' + cas + '"]');
  const a = () => document.querySelector('[data-planche="apres' + cas + '"]');
  const q = (racine, repere) => racine.querySelector('[data-atlas="' + repere + '"]');
  const euros = (n) => n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\\u202f/g, "\\u00a0") + "\\u00a0€";
  const virgule = (n) => String(n).replace(".", ",");
  let hommes = 2, rang = 2;
  const tarif = () => {
    const v = Number(String(q(f(), "mo-tarif").value).replace(/\\s/g, "").replace(",", "."));
    return q(f(), "mo-tarif").value.trim() === "" || !(v > 0) ? null : v;
  };
  const montant = () => (tarif() === null ? null : Math.round(hommes * DUREES[rang].j * tarif() * 100) / 100);
  const peindre = () => {
    const r = f();
    q(r, "mo-hommes").textContent = String(hommes);
    q(r, "mo-duree").textContent = DUREES[rang].l;
    q(r, "mo-hommes-moins").disabled = hommes <= 1;
    q(r, "mo-hommes-plus").disabled = hommes >= 20;
    q(r, "mo-duree-moins").disabled = rang <= 0;
    const t = tarif(), m = montant();
    q(r, "mo-calcul").textContent = t === null
      ? "Sans prix du jour par homme, la ligne arrivera à chiffrer."
      : hommes + (hommes > 1 ? " hommes" : " homme") + " × " + DUREES[rang].l + " × " + virgule(t) + " €";
    const total = q(r, "mo-total");
    total.firstChild.textContent = m === null ? "à chiffrer" : euros(m);
  };
  const ajouter = () => {
    const r = a(), m = montant(), t = tarif();
    const ligne = r.querySelector("[data-la-ligne]");
    const champ = (nom) => ligne.querySelector('input[aria-label^="' + nom + '"]');
    const jh = Math.round(hommes * DUREES[rang].j * 100) / 100;
    champ("Quantité").value = virgule(jh); champ("Quantité").setAttribute("value", virgule(jh));
    champ("Prix unitaire").value = t === null ? "" : virgule(t); champ("Prix unitaire").setAttribute("value", t === null ? "" : virgule(t));
    ligne.querySelector("[data-montant-de-la-ligne]").textContent = m === null ? "à chiffrer" : euros(m);
    // « dont main d'œuvre » : la sienne d'avant, plus celle qu'il ajoute.
    const mo = q(r, "montant-main-doeuvre");
    mo.value = virgule(Number(mo.dataset.moAvant) + (m ?? 0)); mo.setAttribute("value", mo.value);
    // Les totaux suivent la main d'œuvre, la TVA comprise : chacun vaut ce
    // qu'il valait sans elle, plus sa part du montant choisi.
    r.querySelectorAll("[data-sans]").forEach((e) => {
      const sans = Number(e.dataset.sans), avec = Number(e.dataset.avec);
      e.textContent = euros(sans + ((avec - sans) * (m ?? 0)) / Number(e.dataset.montantFige));
    });
    setTimeout(() => ligne.scrollIntoView({ block: "center" }), 30);
  };
  document.addEventListener("input", (ev) => { if (ev.target.closest('[data-atlas="mo-tarif"]')) peindre(); });
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    const repere = b.dataset.atlas || "";
    const stop = () => { ev.preventDefault(); ev.stopPropagation(); };
    const feuille = b.closest('[data-planche^="feuille"]');
    if (feuille) {
      cas = feuille.dataset.planche.slice("feuille".length);
      if (repere === "mo-hommes-plus") { stop(); hommes = Math.min(20, hommes + 1); peindre(); return; }
      if (repere === "mo-hommes-moins") { stop(); hommes = Math.max(1, hommes - 1); peindre(); return; }
      if (repere === "mo-duree-plus") { stop(); rang = Math.min(DUREES.length - 1, rang + 1); peindre(); return; }
      if (repere === "mo-duree-moins") { stop(); rang = Math.max(0, rang - 1); peindre(); return; }
      if (repere === "mo-valider") { ajouter(); return; }
    }
    const recommencer = b.closest('nav button[data-va^="devis"]');
    if (recommencer) {
      cas = recommencer.dataset.va.slice("devis".length);
      hommes = 2; rang = 2; q(f(), "mo-tarif").value = "280"; peindre();
    }
  }, true);
})();
`;

await composer({
  css: readFileSync(`${F}/css.txt`, "utf8"),
  titre: "Ajouter la main d’œuvre",
  surtitre: "Le devis",
  etats: ["", "2"].flatMap((c) => [
    { nom: `devis${c}`, etape: `devis${c}`, corps: lire(`devis${c}`) },
    { nom: `feuille${c}`, etape: `devis${c}`, corps: lire(`feuille${c}`) },
    { nom: `apres${c}`, etape: `devis${c}`, corps: lire(`apres${c}`) },
  ]),
  etapes: [
    { va: "devis", mot: "Sans main d’œuvre" },
    { va: "devis2", mot: "Avec sa ligne" },
  ],
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie,
  retouches: (etat) => {
    document.querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
    ["", "2"].forEach((c) => {
      // Les trois gestes de la planche : ouvrir la feuille, l'ajouter, l'annuler.
      etat("devis" + c).querySelector('[data-atlas="poser-main-doeuvre"]').dataset.va = "feuille" + c;
      etat("feuille" + c).querySelector('[data-atlas="mo-valider"]').dataset.va = "apres" + c;
      const annuler = [...etat("feuille" + c).querySelectorAll("button")].find((b) => b.textContent.trim() === "Annuler");
      annuler.dataset.va = "devis" + c;

      // La ligne ajoutée, dans le devis d'après : celle de la main d'œuvre.
      // Avec sa ligne déjà là, c'est la seconde : la dernière du devis.
      const desc = [...etat("apres" + c).querySelectorAll('[aria-label^="Description"]')]
        .filter((d) => /^Main d.œuvre$/.test(d.textContent.trim()))
        .pop();
      let ligne = desc;
      while (ligne.parentElement && ligne.parentElement.querySelectorAll('[aria-label^="Description"]').length === 1)
        ligne = ligne.parentElement;
      ligne.dataset.laLigne = "";
      ligne.style.backgroundColor = "var(--atlas-rustTint, #ece9e1)";
      ligne.style.borderRadius = "6px";
      const lireEuros = (t) => Number(t.replace(/[^0-9,]/g, "").replace(",", "."));
      const feuilleDeLaLigne = [...ligne.querySelectorAll("*")].filter((e) => e.childElementCount === 0 && /€$/.test(e.textContent.trim()));
      const montantFige = lireEuros(feuilleDeLaLigne[feuilleDeLaLigne.length - 1].textContent);
      feuilleDeLaLigne[feuilleDeLaLigne.length - 1].dataset.montantDeLaLigne = "";

      // Les totaux : leur valeur sans la ligne (le devis d'avant), et avec.
      const totaux = (racine) => {
        const s = [...racine.querySelectorAll("span")].find((x) => x.textContent.trim() === "Total HT").closest("section");
        return [...s.querySelectorAll("span")].filter((e) => e.childElementCount === 0 && /€$/.test(e.textContent.trim()));
      };
      const avant = etat("devis" + c).querySelector('[data-atlas="montant-main-doeuvre"]');
      etat("apres" + c).querySelector('[data-atlas="montant-main-doeuvre"]').dataset.moAvant = avant ? avant.value : "0";
      const sans = totaux(etat("devis" + c));
      totaux(etat("apres" + c)).forEach((e, i) => {
        e.dataset.sans = String(lireEuros(sans[i].textContent));
        e.dataset.avec = String(lireEuros(e.textContent));
        e.dataset.montantFige = String(montantFige);
      });
    });
    // Sa réponse : *« quand c'est sur une ligne main d'œuvre, pourquoi il y
    // a marqué changer ? C'est ajouter. »* Seul changement de l'écran.
    etat("feuille2").querySelector('[data-atlas="mo-valider"]').textContent = "Ajouter la main d’œuvre";

    // Tout autre bouton du devis dit ce qu'il ferait, plutôt que rien.
    ["devis", "apres", "devis2", "apres2"].forEach((n) =>
      etat(n).querySelectorAll("button, a").forEach((b) => {
        if (!b.dataset.va) b.dataset.dit = "Ce bouton fait dans l'appli ce qu'il fait aujourd'hui.";
      })
    );
    [...etat("feuille").querySelectorAll("button"), ...etat("feuille2").querySelectorAll("button")].forEach((b) => {
      const r = b.dataset.atlas || "";
      if (!b.dataset.va && !/^mo-(hommes|duree)-(plus|moins)$/.test(r))
        b.dataset.dit = /partenaires/i.test(b.textContent)
          ? "Mes partenaires : le prix d'un partenaire, avec votre marge."
          : "Ce bouton fait dans l'appli ce qu'il fait aujourd'hui.";
    });
  },
});
