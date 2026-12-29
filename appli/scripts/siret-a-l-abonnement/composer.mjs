// Compose la planche `appli/soignee/siret-a-l-abonnement.html` : sa réponse du
// 27 décembre 2026, « tu peux me dessiner la facture d'abonnement ». La facture
// que Cause adresse à l'artisan lit son SIRET dans Mon entreprise
// (`src/server/repositories/factures-atlas.ts`) ; au 1er septembre 2027, elle
// doit le porter. Or la question du SIRET se passe à la création du compte
// (`src/lib/creation-compte.ts`, elle n'est pas requise), la carte se pose
// juste après, et le premier prélèvement part seul à la fin de l'essai, sans
// geste : aucun bouton « S'abonner » ne vient le redemander.
// Sur les vrais écrans figés par `figer.mjs`, deux façons de le demander : A,
// dans le relevé de « Votre essai. », avec la carte ; B, à l'accueil, sous le
// ruban de l'essai, tant qu'il manque.
// Usage : node appli/scripts/siret-a-l-abonnement/composer.mjs <dossier>
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";
const D = process.argv[2];
if (!D) throw new Error("Usage : node composer.mjs <dossier>");
const carte = JSON.parse(readFileSync(`${D}/figes-carte.json`, "utf8"));
const essai = JSON.parse(readFileSync(`${D}/figes-essai.json`, "utf8"));

// La racine de la planche prend le style du premier état. « Votre essai. » n'a
// pas de barre d'onglets, l'accueil en a une : sans sa hauteur
// (`--atlas-barre`), la barre de l'accueil figé couvrirait le bas de l'écran.
// Les deux écrans publient la même couleur de porte.
const votreEssai = { ...carte.votreEssai, styleHtml: essai.accueil.styleHtml };

// Chaque état est un vrai écran figé ; « a » reçoit la ligne du SIRET dans son
// relevé, « b-accueil » la ligne sous le ruban.
const etats = [
  { nom: "auj", corps: votreEssai },
  { nom: "auj-accueil", etape: "auj", corps: essai.accueil },
  { nom: "a", etape: "auj", corps: votreEssai },
  { nom: "b", etape: "auj", corps: votreEssai },
  { nom: "b-accueil", etape: "auj", corps: essai.accueil },
  { nom: "b-identite", etape: "auj", corps: essai.identite },
];

const sujets = [
  {
    cle: "siret",
    mot: "Le SIRET de votre facture Cause",
    variantes: [
      {
        va: "auj",
        mot: "Aujourd'hui",
        dit: "Le SIRET passé à la création du compte, plus rien ne le demande : la facture Cause du premier prélèvement part sans. Touchez « Ajouter ma carte ».",
        sous: ["auj-accueil"],
      },
      {
        va: "a",
        mot: "A",
        dit: "Le SIRET se demande avec la carte, dans le relevé de l'essai. Laissé vide, la carte s'ajoute quand même.",
      },
      {
        va: "b",
        mot: "B",
        dit: "Rien ne change à la carte. Ensuite, à l'accueil, une ligne sous le ruban le demande tant qu'il manque. Touchez « Ajouter ma carte ».",
        sous: ["b-accueil", "b-identite"],
      },
    ],
  },
];

function retouches(etat) {
  // Ce que fait chaque bouton de « Votre essai. », dans chaque variante.
  for (const nom of ["auj", "a", "b"]) {
    const s = etat(nom);
    s.querySelector('[data-atlas="ajouter-ma-carte"]').dataset.dit = "Dans l'appli : la page de la carte s'ouvre.";
    const plusTard = [...s.querySelectorAll("button")].find((b) => b.textContent.trim() === "Plus tard");
    plusTard.dataset.dit = "Dans l'appli : la session se ferme, la carte se redemande à la prochaine ouverture.";
  }
  const carteAuj = etat("auj").querySelector('[data-atlas="ajouter-ma-carte"]');
  carteAuj.dataset.va = "auj-accueil";
  carteAuj.dataset.dit = "Quinze jours plus tard : rien n'a demandé le SIRET, la facture Cause partira sans.";
  const carteB = etat("b").querySelector('[data-atlas="ajouter-ma-carte"]');
  carteB.dataset.va = "b-accueil";
  carteB.dataset.dit = "Dans l'appli : la carte s'ajoute. Ensuite, à l'accueil :";
  etat("a").querySelector('[data-atlas="ajouter-ma-carte"]').dataset.dit =
    "Dans l'appli : le SIRET tapé s'écrit dans Mon entreprise, puis la page de la carte s'ouvre. Vide, elle s'ouvre quand même.";

  // A : une ligne de plus au relevé, du même dessin que « Premier
  // prélèvement » ; la case tape ses chiffres comme celle de Mon entreprise.
  const releve = etat("a").querySelector('[data-atlas="releve-essai"]');
  const modele = releve.lastElementChild;
  const ligne = modele.cloneNode(true);
  ligne.querySelector("dt").textContent = "Votre SIRET";
  const [valeur, sous] = ligne.querySelectorAll("dd > span");
  const champ = document.createElement("input");
  champ.type = "text";
  champ.inputMode = "numeric";
  champ.autocomplete = "off";
  champ.placeholder = "14 chiffres";
  champ.setAttribute("aria-label", "Votre SIRET");
  champ.className = valeur.className;
  champ.setAttribute(
    "style",
    `${valeur.getAttribute("style")};width:100%;border:0;padding:0;background:transparent;color:inherit;outline:none`
  );
  valeur.replaceWith(champ);
  sous.textContent = "Il figure sur votre facture Cause.";
  releve.append(ligne);

  // L'accueil d'aujourd'hui : le ruban seul. Le voile de l'assistant, caché
  // tant qu'il est fermé, est figé avec l'écran : il dit ce qu'il fait.
  for (const nom of ["auj-accueil", "b-accueil"]) {
    const accueil = etat(nom);
    // Le vrai accueil porte la ligne depuis qu'elle est codée
    // (`RubanFactureCause`, 27 décembre 2026) : la planche montre l'écran
    // d'avant, et B la sienne, plus bas.
    accueil.querySelector('[data-atlas="ruban-facture-cause"]')?.remove();
    accueil.querySelector('[data-atlas="ruban-essai-sabonner"]').dataset.dit = "Dans l'appli : ouvre Réglages, Abonnement.";
    accueil.querySelectorAll('button[aria-hidden="true"].fixed.inset-0').forEach((v) => (v.dataset.dit = "Dans l'appli : referme l'assistant."));
  }

  // B : sous le ruban de l'essai, une ligne du même dessin, au ton calme du
  // ruban (`RubanEssai`, l'or quand rien ne presse) : elle ne compte pas les
  // jours, elle demande une case.
  const ruban = etat("b-accueil").querySelector('[data-atlas="ruban-essai"]');
  const siret = ruban.cloneNode(true);
  siret.dataset.atlas = "ruban-siret";
  siret.removeAttribute("data-etat");
  siret.dataset.ton = "calme";
  const calme = (el) => el.setAttribute("style", el.getAttribute("style").replace(/var\(--atlas-alerte[^)]*\)/g, "var(--atlas-or, #B98B47)"));
  calme(siret);
  siret.querySelector("span").textContent = "Votre facture Cause attend votre SIRET";
  const lien = siret.querySelector("a");
  calme(lien);
  lien.dataset.atlas = "ruban-siret-completer";
  lien.textContent = "Compléter";
  lien.setAttribute("href", "/reglages/identite");
  lien.dataset.va = "b-identite";
  lien.dataset.dit = "Mon entreprise : la case SIRET y attend ses chiffres. La ligne part quand elle est remplie.";
  ruban.after(siret);

  // Mon entreprise : la flèche ramène à l'accueil d'où l'on vient.
  const identite = etat("b-identite");
  const retour = identite.querySelector('a[aria-label^="Retour"], button[aria-label^="Retour"]');
  retour.dataset.va = "b-accueil";
}

const taille = await composer({
  css: essai.css,
  etats,
  sujets,
  titre: "Le SIRET de votre facture Cause",
  surtitre: "L'abonnement",
  retouches,
  sortie: new URL("../../soignee/siret-a-l-abonnement.html", import.meta.url).pathname,
});
console.log("octets", taille);
