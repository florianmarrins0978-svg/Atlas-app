// Compose la planche « Le SIRET remplit la fiche client » à partir des écrans
// figés par `figer.mjs`. La fiche du registre reprend le dessin d'`AuRegistre`,
// celui de Réglages : une seule fiche pour les écrans qui en montrent une.
import { readFileSync } from "node:fs";
import { composer } from "../../../scripts/planche-figee/composer.mjs";

const fige = JSON.parse(readFileSync(process.argv[2], "utf8"));
const E = fige.entreprise, P = fige.public;

await composer({
  css: fige.css,
  titre: "Le SIRET remplit la fiche",
  surtitre: "Fiche client",
  sortie: process.argv[3],
  sujets: [
    {
      cle: "entreprise",
      mot: "Entreprise",
      variantes: [
        { va: "e-avant", mot: "Aujourd’hui", dit: "Le SIRET tapé, il ne se passe rien : le nom, l’adresse et le n° TVA se tapent à la main." },
        { va: "e-a", mot: "A, une fiche à reprendre", sous: ["e-a-repris"], dit: "Au quatorzième chiffre, la fiche du registre s’affiche sous la case, comme dans Réglages. Rien ne s’écrit sans « Reprendre »." },
        { va: "e-b", mot: "B, les cases se remplissent", sous: ["e-b-vide"], dit: "Au quatorzième chiffre, les cases vides se remplissent seules. « Annuler » les vide. Une case déjà tapée n’est jamais remplacée." },
      ],
    },
    {
      cle: "public",
      mot: "Public",
      variantes: [
        { va: "p-avant", mot: "Aujourd’hui", dit: "Une mairie a un SIRET comme une entreprise : aujourd’hui, rien ne se passe non plus." },
        { va: "p-a", mot: "A, une fiche à reprendre", sous: ["p-a-repris"], dit: "Le nom et l’adresse viennent du registre. Le code service, non : il n’est que sur sa commande." },
        { va: "p-b", mot: "B, les cases se remplissent", sous: ["p-b-vide"], dit: "Le nom et l’adresse se remplissent seuls ; le code service reste à taper." },
        { va: "p-c", mot: "Tapé sous Entreprise", sous: ["p-c-repris"], dit: "Le registre sait que c’est une mairie : la fiche le dit, et « Reprendre » passe la pastille sur Public." },
      ],
    },
  ],
  etats: [
    { nom: "e-avant", corps: E },
    { nom: "e-a", corps: E },
    { nom: "e-a-repris", etape: "e-avant", corps: E },
    { nom: "e-b", corps: E },
    { nom: "e-b-vide", etape: "e-avant", corps: E },
    { nom: "p-avant", corps: P },
    { nom: "p-a", corps: P },
    { nom: "p-a-repris", etape: "p-avant", corps: P },
    { nom: "p-b", corps: P },
    { nom: "p-b-vide", etape: "p-avant", corps: P },
    { nom: "p-c", corps: E },
    { nom: "p-c-repris", etape: "p-avant", corps: P },
  ],
  donnees: {
    entreprise: { nom: "LEROY ET FILS", adresse: "4 Rue des Tanneurs 44000 Nantes", forme: "SARL", tva: "FR25812345678" },
    mairie: { nom: "COMMUNE DE VALCOURT", adresse: "1 Place de la Mairie 44190 Valcourt", siret: "214 409 876 00012" },
  },
  retouches: (etat, d) => {
    const champ = (bloc, libelle) => bloc.querySelector(`[aria-label="${libelle}"]`);
    const ecrire = (bloc, libelle, valeur) => {
      const c = champ(bloc, libelle);
      c.setAttribute("value", valeur);
      c.value = valeur;
    };
    const ecrireAdresse = (bloc, valeur) => {
      const t = bloc.querySelector('textarea[placeholder^="12 rue"]');
      t.textContent = valeur;
    };
    /** Le bloc du SIRET (sa rangée et ce qui la suit), où la fiche se pose. */
    const sousLeSiret = (bloc) => champ(bloc, "SIRET").closest(".flex.gap-3").parentElement;

    // La fiche du registre : le dessin d'`AuRegistre` (src/components/atlas/AuRegistre.tsx), mot pour mot.
    const fiche = (lignes, bouton) => {
      const f = document.createElement("div");
      f.className = "mt-3 rounded-[18px] px-[18px] py-[14px]";
      f.setAttribute("role", "status");
      f.setAttribute("data-defiler", "");
      f.style.cssText = "background: var(--atlas-card, #faf9f5); box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12));";
      f.innerHTML =
        `<p class="text-[13px] font-semibold" style="color: var(--atlas-muted, #8a8578)">Au registre des entreprises</p>` +
        `<p class="mt-1 text-[17px] font-semibold leading-[1.35]" style="color: var(--atlas-ink, #1c1c1a)">${lignes[0]}</p>` +
        lignes.slice(1).map((l) => `<p class="mt-[2px] text-[15px] leading-[1.45]" style="color: var(--atlas-inkSoft, #4a4a44)">${l}</p>`).join("");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mt-3 inline-flex min-h-[48px] w-full items-center justify-center rounded-full px-5 text-[16px] font-medium";
      b.style.cssText = "background-color: var(--atlas-card, #faf9f5); color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 0 0 1.5px var(--atlas-line, rgba(28,28,26,0.12));";
      b.textContent = "Reprendre ces informations";
      b.dataset.va = bouton;
      f.append(b);
      return f;
    };
    // La ligne verte d'après, celle de Réglages (« … repris du registre. »).
    const ligne = (texte, annuler) => {
      const p = document.createElement("p");
      p.className = "mt-2 flex items-center justify-between gap-3 text-[14px] font-semibold";
      p.setAttribute("data-defiler", "");
      p.style.color = "var(--atlas-carteVertTexte, #506f44)";
      p.innerHTML = `<span>${texte}</span>`;
      if (annuler) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "min-h-[40px] rounded-full px-4 text-[14px] font-semibold";
        b.style.cssText = "color: var(--atlas-ink, #1c1c1a); box-shadow: inset 0 0 0 1px var(--atlas-line, rgba(28,28,26,0.12));";
        b.textContent = "Annuler";
        b.dataset.va = annuler;
        b.dataset.dit = "Les cases reprises se vident ; le SIRET reste.";
        p.append(b);
      }
      return p;
    };
    const remplirEntreprise = (bloc) => {
      ecrire(bloc, "Nom du client", d.entreprise.nom);
      ecrire(bloc, "N° TVA intracommunautaire", d.entreprise.tva);
      ecrireAdresse(bloc, d.entreprise.adresse);
    };
    const remplirMairie = (bloc) => {
      ecrire(bloc, "Nom du client", d.mairie.nom);
      ecrireAdresse(bloc, d.mairie.adresse);
    };

    // ENTREPRISE
    sousLeSiret(etat("e-a")).append(
      fiche([d.entreprise.nom, d.entreprise.adresse, `${d.entreprise.forme}, TVA ${d.entreprise.tva}`], "e-a-repris")
    );
    remplirEntreprise(etat("e-a-repris"));
    sousLeSiret(etat("e-a-repris")).append(ligne("Nom, adresse et n° TVA repris du registre."));
    remplirEntreprise(etat("e-b"));
    sousLeSiret(etat("e-b")).append(ligne("Repris du registre.", "e-b-vide"));

    // PUBLIC
    sousLeSiret(etat("p-a")).append(fiche([d.mairie.nom, d.mairie.adresse], "p-a-repris"));
    remplirMairie(etat("p-a-repris"));
    sousLeSiret(etat("p-a-repris")).append(ligne("Nom et adresse repris du registre."));
    remplirMairie(etat("p-b"));
    sousLeSiret(etat("p-b")).append(ligne("Repris du registre.", "p-b-vide"));

    // Une mairie tapée sous Entreprise : le registre la reconnaît.
    const c = etat("p-c");
    ecrire(c, "SIRET", d.mairie.siret);
    sousLeSiret(c).append(fiche([d.mairie.nom, d.mairie.adresse, "Client public"], "p-c-repris"));
    const cr = etat("p-c-repris");
    remplirMairie(cr);
    sousLeSiret(cr).append(ligne("Nom et adresse repris du registre. Client public."));
  },
});
console.log("planche écrite :", process.argv[3]);
