// Compose la planche « Envoyer par WhatsApp » (`appli/envoyer-par-whatsapp.html`)
// sur les VRAIS écrans figés par `figer.mts`. Seul s'ajoute ce qui est
// proposé (sa demande du 15 décembre 2026) :
//   1. une troisième capsule « WhatsApp » à côté de « SMS » et « E-mail », au
//      même dessin, sur le chantier et sur la facture ; « Envoyer le devis »
//      ouvre alors WhatsApp, et le devis se range dans la fiche du client au
//      même appui, comme aujourd'hui ;
//   2. sur une facture pas encore envoyée, « Télécharger » devient
//      « Envoyer en PDF », à la même place : l'appui l'envoie (elle se fige et
//      se range chez le client), puis ouvre le partage du téléphone.
// Usage :
//   node appli/scripts/envoyer-par-whatsapp/composer.mjs <dossier de figer.mts> <sortie.html>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const [S, SORTIE] = process.argv.slice(2);
const lire = (nom) => JSON.parse(readFileSync(`${S}/${nom}.json`, "utf8"));

// Exécutée dans la page : écrite en JavaScript simple, sans annotation, pour
// que rien d'un compilateur ne s'y glisse.
function retouches(etat) {
  // La capsule « WhatsApp » se pose après « E-mail », au dessin d'une capsule
  // éteinte. Elle se choisit comme les deux autres (le script des gestes).
  const ajouterWhatsapp = (e, piece) => {
    const champ = e.querySelector('[data-atlas="envoi-canal"]');
    if (!champ) return;
    const sms = champ.querySelector('[data-atlas="canal-sms"]');
    const mail = champ.querySelector('[data-atlas="canal-email"]');
    const wa = sms.cloneNode(true);
    wa.textContent = "WhatsApp";
    wa.dataset.atlas = "canal-whatsapp";
    wa.setAttribute("style", mail.getAttribute("style") ?? "");
    wa.setAttribute("aria-pressed", "false");
    const mot = piece === "devis" ? "Le devis partira" : "La facture partira";
    for (const [b, canal, par] of [[sms, "SMS", "par SMS"], [wa, "WhatsApp", "par WhatsApp"]]) {
      b.dataset.canal = canal;
      b.dataset.piece = piece;
      b.dataset.dit = `${mot} ${par}.`;
    }
    mail.after(wa);
  };
  // Un préchargement de l'appli vise une image du serveur, absente ici : rien
  // ne l'affiche, il ne ferait qu'une erreur dans la page.
  for (const nom of ["nouveau", "feuille", "facture", "facture-envoyee"]) {
    etat(nom).querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
  }
  ajouterWhatsapp(etat("nouveau"), "devis");
  ajouterWhatsapp(etat("facture"), "facture");

  const ecrire = etat("nouveau").querySelector('[data-atlas="action-ecrire"]');
  ecrire.dataset.va = "feuille";

  // La feuille de date : « Envoyer le devis » dit ce qui s'ouvrirait, puis
  // passe à la facture ; « Refermer » et « Annuler » rendent l'écran d'avant.
  {
    const e = etat("feuille");
    const boutons = [...e.querySelectorAll("button")];
    const envoyer = boutons.find((b) => b.textContent.trim() === "Envoyer le devis");
    envoyer.dataset.envoyerDevis = "1";
    envoyer.dataset.va = "facture";
    for (const b of boutons.filter((b) => b.getAttribute("aria-label") === "Refermer" || b.textContent.trim() === "Annuler")) {
      b.dataset.va = "nouveau";
    }
  }
  {
    const e = etat("facture");
    const pastille = e.querySelector('[data-atlas="telecharger-facture"]');
    const texte = [...pastille.querySelectorAll("*"), pastille]
      .flatMap((n) => [...n.childNodes])
      .find((n) => n.nodeType === 3 && n.textContent.trim() === "Télécharger");
    texte.textContent = texte.textContent.replace("Télécharger", "Envoyer en PDF");
    pastille.dataset.va = "facture-envoyee";
    pastille.dataset.dit = "La facture est envoyée et rangée chez Ludovic. Le partage s'ouvre : WhatsApp, Mail, Fichiers.";
    const envoyer = e.querySelector('[data-atlas="envoyer-la-facture"]');
    envoyer.dataset.va = "facture-envoyee";
    envoyer.dataset.envoyerFacture = "1";
  }
}

// Une capsule touchée s'allume et éteint ses voisines ; « Envoyer le devis »
// et « Envoyer la facture » disent ce qui s'ouvrirait, selon celle choisie.
const GESTES = `
(() => {
  const canal = { devis: "SMS", facture: "SMS" };
  const allume = document.querySelector('[data-canal][aria-pressed="true"]').getAttribute("style");
  const eteint = document.querySelector('[data-canal="WhatsApp"]').getAttribute("style");
  const ouvre = (c, quoi) => c === "WhatsApp"
    ? "WhatsApp s'ouvre sur la conversation de Ludovic, le message et le lien " + quoi + " écrits."
    : "Le SMS s'ouvre, comme aujourd'hui.";
  document.addEventListener("click", (ev) => {
    const capsule = ev.target.closest("[data-canal]");
    if (capsule) {
      capsule.parentElement.querySelectorAll("[data-canal]").forEach((b) => {
        b.setAttribute("style", b === capsule ? allume : eteint);
        b.setAttribute("aria-pressed", String(b === capsule));
      });
      canal[capsule.dataset.piece] = capsule.dataset.canal;
    }
    const devis = ev.target.closest("[data-envoyer-devis]");
    if (devis) devis.dataset.dit = ouvre(canal.devis, "du devis") + " Le devis est rangé dans sa fiche.";
    const facture = ev.target.closest("[data-envoyer-facture]");
    if (facture) facture.dataset.dit = "La facture est envoyée et rangée chez Ludovic. " + ouvre(canal.facture, "de la facture");
  }, true);
})();
`;

const taille = await composer({
  css: readFileSync(`${S}/css.txt`, "utf8"),
  etats: [
    { nom: "nouveau", etape: "nouveau", corps: lire("nouveau") },
    { nom: "feuille", etape: "nouveau", corps: lire("feuille") },
    { nom: "facture", etape: "facture", corps: lire("facture") },
    { nom: "facture-envoyee", etape: "facture", corps: lire("facture-envoyee") },
  ],
  etapes: [
    { va: "nouveau", mot: "Le devis" },
    { va: "facture", mot: "La facture" },
  ],
  titre: "Envoyer par WhatsApp",
  surtitre: "Planche du 15 décembre",
  retouches,
  scriptEnPlus: GESTES,
  sortie: SORTIE,
});
console.log(`Planche : ${SORTIE} (${taille} octets)`);
