// Compose la planche « Corriger un import » (ses réponses du 21 décembre 2026 :
// *« 1 oui, 2 oui, 3 rajouter un bouton cliquable supprimer le client en même
// temps »*) sur les VRAIS écrans figés par `figer.mjs`.
//
// Seuls les trois gestes proposés s'ajoutent :
//   1. sur l'import « Par client », une croix devant chaque pièce la retire
//      avant de ranger (elle devient « Remettre ») ; les comptes et « Ranger N
//      documents » suivent ;
//   2. un crayon au bout de chaque nom lu le change ; l'état du client suit ce
//      qu'il tape (« Déjà client » si le nom est celui d'une fiche), et les
//      fiches qui ressemblent se proposent sous le champ ;
//   3. dans la confirmation de la pièce, « Supprimer aussi <le client> », de la
//      forme de « J'ai sauvegardé ces documents ailleurs », quand cette pièce
//      est tout ce que sa fiche porte.
//
// Usage : node appli/scripts/corriger-un-import/composer.mjs <dossier figé> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [D, SORTIE] = process.argv.slice(2);
const { css, importe, piece, confirmer, liste, nom } = JSON.parse(readFileSync(`${D}/ecrans.json`, "utf8"));

// Les gestes vivants : ils écoutent avant `composer.mjs`, qui dit ensuite la
// phrase posée en `data-dit`.
const SCRIPT_EN_PLUS = `
(() => {
  const imp = document.querySelector('[data-planche="importe"]');
  const connus = JSON.parse(imp.dataset.connus);
  const CIVILITE = /^(m|mr|mme|mlle|monsieur|madame)\\.?\\s+/;
  const normal = (t) => t.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().replace(/\\s+/g, " ").trim().replace(CIVILITE, "");
  const accord = (n, un, plusieurs) => n + " " + (n < 2 ? un : plusieurs);
  const puce = (gabarit, texte) => { const s = document.createElement("span"); s.innerHTML = gabarit; const p = s.firstElementChild; p.lastChild.textContent = texte; return p; };

  // Les comptes du haut, l'état de chaque client et le bouton du bas se
  // recalculent sur ce qui reste à ranger, comme l'écran le ferait.
  const recompter = () => {
    let devis = 0, factures = 0, nouveaux = 0, deja = 0;
    imp.querySelectorAll('[data-atlas="client-lu"]').forEach((c) => {
      const restent = [...c.querySelectorAll('[data-atlas="piece-lue"]')].filter((r) => !("retiree" in r.dataset));
      c.firstElementChild.style.opacity = restent.length ? "" : "0.4";
      restent.forEach((r) => (r.dataset.genre === "devis" ? devis++ : factures++));
      if (restent.length) c.dataset.deja === "1" ? deja++ : nouveaux++;
    });
    const bilan = imp.querySelector('[data-atlas="bilan-tableau"]');
    bilan.replaceChildren(
      puce(imp.dataset.puceGrise, devis + " devis"),
      puce(imp.dataset.puceGrise, accord(factures, "facture", "factures")),
      ...(nouveaux ? [puce(imp.dataset.puceVerte, accord(nouveaux, "nouveau client", "nouveaux clients"))] : []),
      ...(deja ? [puce(imp.dataset.puceGrise, accord(deja, "déjà client", "déjà clients"))] : [])
    );
    const n = devis + factures;
    const ranger = imp.querySelector('[data-atlas="ranger-tableau"]');
    ranger.textContent = "Ranger " + accord(n, "document", "documents");
    ranger.style.opacity = n ? "" : "0.45";
    ranger.dataset.dit = n ? "Dans l’appli : range " + accord(n, "document", "documents") + ". Une pièce retirée n’est pas gardée." : "Rien à ranger : toutes les pièces sont retirées.";
  };

  const etatDuClient = (c, texte) => {
    const deja = connus.some((k) => normal(k) === normal(texte));
    c.dataset.deja = deja ? "1" : "0";
    c.querySelector("[data-etat-client]").replaceChildren(deja ? puce(imp.dataset.puceGrise, "Déjà client, ses pièces s’ajoutent") : puce(imp.dataset.puceVerte, "Nouveau client"));
    const mots = texte.trim().split(/\\s+/).filter(Boolean);
    c.querySelector("[data-initiales]").textContent = ((mots[0] || "?")[0] + ((mots[1] || "")[0] || "")).toUpperCase();
    recompter();
  };

  const proposer = (c, champ) => {
    const lieu = c.querySelector("[data-propositions]");
    const tape = normal(champ.value);
    const voisins = tape.length < 2 ? [] : connus.filter((k) => normal(k) !== tape && (normal(k).includes(tape) || tape.includes(normal(k)))).slice(0, 3);
    lieu.replaceChildren(...voisins.map((k) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.proposition = k;
      b.dataset.atlas = "nom-propose";
      b.textContent = k;
      b.style.cssText = "min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--atlas-line, rgba(28,28,26,0.12));background:transparent;color:var(--atlas-ink, #1c1c1a);font-size:14.5px;font-family:var(--font-display);";
      return b;
    }));
    lieu.hidden = voisins.length === 0;
  };

  const garder = (c) => {
    const champ = c.querySelector("[data-champ-nom]");
    if (!champ) return;
    const nom = c.querySelector("[data-nom-lu]");
    if (champ.value.trim()) nom.textContent = champ.value.trim();
    champ.remove();
    c.querySelector("[data-propositions]").hidden = true;
    nom.hidden = false;
    etatDuClient(c, nom.textContent);
  };

  const changer = (c) => {
    if (c.querySelector("[data-champ-nom]")) return garder(c);
    const nom = c.querySelector("[data-nom-lu]");
    const champ = document.createElement("input");
    champ.dataset.champNom = "";
    champ.dataset.atlas = "nom-change";
    champ.value = nom.textContent;
    champ.setAttribute("aria-label", "Nom du client");
    champ.autocomplete = "off";
    champ.enterKeyHint = "done";
    champ.style.cssText = "display:block;width:100%;min-height:48px;border-radius:6px;padding:11px 13px;font-size:16px;border:0;background:var(--atlas-cream, #f5f3ee);color:var(--atlas-ink, #1c1c1a);";
    nom.hidden = true;
    nom.after(champ);
    champ.addEventListener("input", () => { etatDuClient(c, champ.value); proposer(c, champ); });
    champ.addEventListener("keydown", (e) => { if (e.key === "Enter") garder(c); });
    champ.focus();
    champ.select();
    proposer(c, champ);
  };

  document.addEventListener("click", (ev) => {
    const retirer = ev.target.closest("[data-retirer], [data-remettre]");
    if (retirer) {
      const r = retirer.closest('[data-atlas="piece-lue"]');
      const part = "retirer" in retirer.dataset;
      if (part) r.dataset.retiree = ""; else delete r.dataset.retiree;
      r.querySelector("[data-retirer]").hidden = part;
      r.querySelector("[data-remettre]").hidden = !part;
      [...r.children].filter((e) => !e.matches("button")).forEach((e) => { e.style.opacity = part ? "0.4" : ""; e.style.textDecoration = part ? "line-through" : ""; });
      recompter();
      return;
    }
    const crayon = ev.target.closest("[data-changer-nom]");
    if (crayon) { ev.stopPropagation(); changer(crayon.closest('[data-atlas="client-lu"]')); return; }
    const voisin = ev.target.closest("[data-proposition]");
    if (voisin) {
      ev.stopPropagation();
      const c = voisin.closest('[data-atlas="client-lu"]');
      c.querySelector("[data-champ-nom]").value = voisin.dataset.proposition;
      garder(c);
      return;
    }
    const aussi = ev.target.closest("[data-supprimer-aussi]");
    if (aussi) {
      ev.stopPropagation();
      const oui = aussi.getAttribute("aria-pressed") !== "true";
      aussi.setAttribute("aria-pressed", String(oui));
      aussi.style.background = oui ? "var(--atlas-rustTint, #ece9e1)" : "transparent";
      aussi.style.border = "1px solid " + (oui ? "var(--atlas-rust, #2f3b2f)" : "var(--atlas-line, rgba(28,28,26,0.12))");
      const casse = aussi.querySelector("[data-case]");
      casse.style.background = oui ? "var(--atlas-rust, #2f3b2f)" : "transparent";
      casse.style.border = aussi.style.border;
      casse.innerHTML = oui ? aussi.dataset.coche : "";
      const feuille = aussi.closest("[data-planche]");
      const phrase = feuille.querySelector("[data-phrase]");
      phrase.textContent = oui ? phrase.dataset.avecLaFiche : phrase.dataset.seule;
      const ok = feuille.querySelector('[data-atlas="confirmer-suppression"]');
      ok.dataset.va = oui ? "liste" : "apres";
      ok.dataset.dit = oui ? aussi.dataset.ditAvec : aussi.dataset.ditSeule;
    }
  }, true);
})();
`;

const taille = await composer({
  css,
  titre: "Corriger un import",
  surtitre: "Une pièce qui n’est pas à lui",
  etats: [
    { nom: "importe", corps: importe },
    { nom: "fiche", etape: "piece", corps: piece },
    { nom: "piece", corps: piece },
    { nom: "confirmer", etape: "piece", corps: confirmer },
    { nom: "apres", etape: "piece", corps: piece },
    { nom: "liste", etape: "piece", corps: liste },
  ],
  etapes: [
    { va: "importe", mot: "À l’import" },
    { va: "piece", mot: "Sur sa fiche" },
  ],
  donnees: { nom },
  retouches: (etat, d) => {
    const imp = etat("importe");
    const pce = etat("piece");
    const conf = etat("confirmer");
    const fiche = etat("fiche");
    const apres = etat("apres");
    const lst = etat("liste");

    const croix = pce.querySelector('[data-atlas="supprimer-piece"] svg').outerHTML;
    const crayon = pce.querySelector('[data-atlas="modifier-le-client"] svg').outerHTML;
    const noms = [...lst.querySelectorAll('[data-atlas="nom-client"]')].map((e) => e.textContent.trim());
    const affiche = noms.find((n) => n.endsWith(" " + d.nom));

    // ── 1 et 2 : l'import « Par client ». Les gabarits des puces viennent de
    // l'écran lui-même : une grise (« 0 devis »), une verte (« Nouveau client »).
    const bilan = imp.querySelector('[data-atlas="bilan-tableau"]');
    imp.dataset.connus = JSON.stringify(noms);
    imp.dataset.puceGrise = bilan.children[0].outerHTML;
    imp.dataset.puceVerte = [...bilan.children].find((p) => p.textContent.includes("nouveau")).outerHTML;

    imp.querySelectorAll('[data-atlas="client-lu"]').forEach((c) => {
      const tete = c.firstElementChild;
      const [initiales, texte] = tete.children;
      initiales.dataset.initiales = "";
      texte.children[0].dataset.nomLu = "";
      texte.lastElementChild.dataset.etatClient = "";
      c.dataset.deja = texte.lastElementChild.textContent.includes("Déjà") ? "1" : "0";
      const propositions = document.createElement("div");
      propositions.dataset.propositions = "";
      propositions.hidden = true;
      propositions.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 2px;";
      texte.children[0].after(propositions);

      // LE GESTE 2 : un crayon au bout du nom, de l'or de « Modifier ses coordonnées ».
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.atlas = "changer-nom";
      b.dataset.changerNom = "";
      b.setAttribute("aria-label", "Changer le nom");
      b.innerHTML = crayon;
      b.style.cssText = "display:grid;place-items:center;flex:none;width:44px;height:44px;margin-right:-10px;align-self:flex-start;color:var(--atlas-or, #B98B47);background:transparent;border:0;";
      tete.append(b);

      // LE GESTE 1 : une croix devant chaque pièce, discrète tant qu'elle ne
      // détruit rien : la pièce n'est pas encore rangée.
      c.querySelectorAll('[data-atlas="piece-lue"]').forEach((r) => {
        r.dataset.genre = /^\s*Devis/.test(r.textContent) ? "devis" : "facture";
        r.style.position = "relative";
        const x = document.createElement("button");
        x.type = "button";
        x.dataset.atlas = "retirer-piece";
        x.dataset.retirer = "";
        x.dataset.dit = "Retirée : elle ne se rangera pas.";
        x.setAttribute("aria-label", "Retirer cette pièce");
        x.innerHTML = croix;
        // Dans la marge de gauche, sous l'initiale, où rien n'est posé : à
        // droite, elle repoussait le numéro sur deux lignes.
        x.style.cssText = "position:absolute;left:-56px;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:44px;height:44px;color:var(--atlas-muted, #8a8578);background:transparent;border:0;";
        // Retirée, la pièce rend sa place à son numéro : « Remettre » passe dessous.
        const remettre = document.createElement("button");
        remettre.type = "button";
        remettre.dataset.atlas = "remettre-piece";
        remettre.dataset.remettre = "";
        remettre.dataset.dit = "Remise : elle se rangera.";
        remettre.hidden = true;
        remettre.textContent = "Remettre";
        remettre.style.cssText = "grid-column:1 / -1;justify-self:start;min-height:44px;font-size:14.5px;font-weight:600;color:var(--atlas-or, #B98B47);background:transparent;border:0;padding:0;";
        r.append(x, remettre);
      });
    });
    const ranger = imp.querySelector('[data-atlas="ranger-tableau"]');
    ranger.dataset.dit = `Dans l’appli : range ${ranger.textContent.replace(/^Ranger /, "")}.`;

    // ── 3 : la pièce rangée, sur la fiche de son client.
    // Les chemins qui existent déjà mènent où ils mènent dans l'appli.
    const fermer = (el, va) => [...el.querySelectorAll("button")].filter((b) => /^(Annuler)$/.test(b.textContent.trim()) || b.getAttribute("aria-label") === "Refermer").forEach((b) => (b.dataset.va = va));
    pce.querySelector('[data-atlas="supprimer-piece"]').dataset.va = "confirmer";
    fermer(pce, "fiche");
    fermer(conf, "piece");
    for (const f of [fiche, apres]) f.querySelector('[data-atlas="piece"]').nextElementSibling.remove();
    fiche.querySelector('[data-atlas="piece"]').dataset.va = "piece";
    const vide = apres.querySelector("#registre-devis p").cloneNode(true);
    vide.textContent = "Aucune facture émise";
    apres.querySelector('[data-atlas="piece"]').replaceWith(vide);

    // LE GESTE 3 : la bascule, de la forme exacte de « J'ai sauvegardé ces
    // documents ailleurs » (`FeuilleSuppressionClients.tsx`), décochée.
    const phrase = [...conf.querySelectorAll("p")].find((p) => p.textContent.includes("C’est définitif"));
    phrase.dataset.phrase = "";
    phrase.dataset.seule = phrase.textContent;
    phrase.dataset.avecLaFiche = "Elle part avec sa fiche et ne compte plus dans Mon année. C’est définitif.";
    const aussi = document.createElement("button");
    aussi.type = "button";
    aussi.dataset.atlas = "supprimer-aussi-le-client";
    aussi.dataset.supprimerAussi = "";
    aussi.setAttribute("aria-pressed", "false");
    aussi.dataset.coche = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--atlas-card, #faf9f5)" stroke-width="3"><path d="M4 12l6 6L20 6" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
    aussi.dataset.ditAvec = `${affiche} et sa facture sont supprimés.`;
    aussi.dataset.ditSeule = "Facture supprimée. Sa fiche reste.";
    aussi.style.cssText = "margin-top:16px;display:flex;width:100%;cursor:pointer;align-items:center;gap:12px;border-radius:999px;padding:13px 18px;text-align:left;background:transparent;border:1px solid var(--atlas-line, rgba(28,28,26,0.12));-webkit-tap-highlight-color:transparent;";
    aussi.innerHTML = `<span data-case aria-hidden="true" style="display:flex;width:22px;height:22px;flex-shrink:0;align-items:center;justify-content:center;border-radius:999px;background:transparent;border:1px solid var(--atlas-line, rgba(28,28,26,0.12))"></span><span style="font-size:14px;line-height:1.4;color:var(--atlas-ink, #1c1c1a)">Supprimer aussi ${affiche}</span>`;
    phrase.after(aussi);
    const ok = conf.querySelector('[data-atlas="confirmer-suppression"]');
    ok.dataset.va = "apres";
    ok.dataset.dit = aussi.dataset.ditSeule;

    // ── Vos clients, après : sa lettre part avec lui s'il était seul dessous.
    const ligne = [...lst.querySelectorAll('[data-atlas="nom-client"]')].find((e) => e.textContent.trim() === affiche).closest("li");
    const lettre = ligne.closest("section");
    if (lettre.querySelectorAll("li").length === 1) lettre.remove();
    else ligne.remove();
    const compte = lst.querySelector('[data-atlas="compte-clients"]');
    const n = Number(compte.textContent.replace(/\D/g, "")) - 1;
    compte.textContent = `${n} client${n > 1 ? "s" : ""}`;
  },
  scriptEnPlus: SCRIPT_EN_PLUS,
  sortie: SORTIE,
});

console.log(`${SORTIE} : ${Math.round(taille / 1024)} Ko`);
