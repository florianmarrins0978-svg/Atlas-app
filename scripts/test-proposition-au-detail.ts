import assert from "node:assert/strict";
import { ligneDejaAuDetail } from "../src/lib/proposition-au-detail";

// Le devis qui doublait tout seul.
//
// Le patron : « lorsque je clique sur la touche retour de mon navigateur et que
// je reviens sur la page, ça me compte deux prestations, donc le prix du devis
// a fait ×2 tout seul ». Reproduit à l'identique : 1 674 € HT devenus 3 348 €,
// soit les 4 017,60 € TTC de sa capture.
//
// La cause n'était pas un calcul faux — c'était un bouton sans mémoire.
// « Ajouté au détail » vivait dans le navigateur ; un retour arrière le
// réinitialisait, l'écran reproposait la même ligne, et un seul appui la
// dédoublait. L'application avait invité l'erreur, puis l'avait exécutée
// sans un mot.
//
// La règle est ici, pure, et sert à la fois l'écran et le serveur
// (`CLAUDE.md` §3).

let echecs = 0;
function cas(nom: string, verifier: () => void) {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

console.log("=== Une proposition déjà au détail ne s'ajoute pas deux fois ===");

cas("le cas du patron : la ligne est retrouvée, donc refusée", () => {
  const detail = [{ libelle: "Élagage", montant: "1674.00" }];
  const deja = ligneDejaAuDetail({ libelle: "Élagage" }, detail);
  assert.ok(deja, "La ligne déjà présente n'a pas été reconnue : le devis doublerait.");
  assert.equal(deja.montant, "1674.00");
});

cas("le montant ne compte pas — un tarif révisé reste un doublon", () => {
  // Comparer les montants laisserait passer le doublon au centime près
  // différent : précisément le cas où le patron ne verrait rien.
  const detail = [{ libelle: "Élagage", montant: "1674.00" }];
  assert.ok(ligneDejaAuDetail({ libelle: "Élagage" }, detail), "Un tarif révisé doit rester un doublon.");
});

cas("la casse, les accents d'espacement et les espaces en trop ne trompent pas", () => {
  const detail = [{ libelle: "  élagage   d'un tilleul ", montant: "800.00" }];
  assert.ok(
    ligneDejaAuDetail({ libelle: "Élagage d'un tilleul" }, detail),
    "Un même libellé écrit différemment a échappé au rapprochement."
  );
});

cas("une prestation réellement différente passe", () => {
  const detail = [{ libelle: "Élagage", montant: "1674.00" }];
  assert.equal(ligneDejaAuDetail({ libelle: "Abattage" }, detail), null, "Une autre prestation a été bloquée à tort.");
});

cas("une ligne encore anonyme ne bloque rien", () => {
  // L'écran crée une ligne vide qu'on nomme ensuite. Si le vide rapprochait le
  // vide, la proposition serait bloquée par une ligne que le patron vient
  // d'ouvrir — un blocage incompréhensible.
  const detail = [{ libelle: "", montant: "0.00" }];
  assert.equal(ligneDejaAuDetail({ libelle: "Élagage" }, detail), null);
  assert.equal(ligneDejaAuDetail({ libelle: "" }, detail), null, "Deux libellés vides ne sont pas un doublon.");
  assert.equal(ligneDejaAuDetail({ libelle: null }, detail), null, "Une proposition sans libellé ne bloque rien.");
});

cas("un détail vide n'empêche jamais le premier ajout", () => {
  assert.equal(ligneDejaAuDetail({ libelle: "Élagage" }, []), null, "Le premier ajout a été refusé.");
});

cas("le doublon est retrouvé où qu'il soit dans le détail", () => {
  const detail = [
    { libelle: "Déplacement", montant: "60.00" },
    { libelle: "Broyage", montant: "200.00" },
    { libelle: "Élagage", montant: "1674.00" },
  ];
  assert.ok(ligneDejaAuDetail({ libelle: "élagage" }, detail), "Un doublon en fin de liste est passé au travers.");
});

cas("la ligne de son équipe, renommée au doigt, reste un doublon de la main d'œuvre proposée", () => {
  // Le 19 novembre 2026 : « Main d’œuvre » renommée « Main d’œuvre de
  // l’équipe », et la dictée rejouée en posait une seconde. Elle se reconnaît
  // à ce qu'elle est (`mainDoeuvre`), pas à son nom.
  const detail = [
    { libelle: "Taille de photinias", montant: "750.00" },
    { libelle: "Main d’œuvre de l’équipe", montant: "2400.00", mainDoeuvre: true },
  ];
  const proposee = { libelle: "Main d’œuvre", mainDoeuvre: true };
  assert.equal(ligneDejaAuDetail(proposee, detail)?.libelle, "Main d’œuvre de l’équipe", "une seconde ligne de son équipe passerait");
});

// **Sa main d'œuvre n'a plus qu'une ligne** (sa demande du 25 décembre 2026) :
// ses partenaires s'y additionnent, et une heure mêlée à ses jours la passe au
// forfait. Rejouée, la dictée n'en pose donc jamais une seconde à côté : elle
// compterait deux fois ce que la ligne porte déjà. Ce qui manque s'ajoute par
// la feuille, qui l'additionne.
cas("sa ligne de main d'œuvre, partenaires additionnés ou passée au forfait, reste un doublon de la sienne", () => {
  const proposee = { libelle: "Main d’œuvre", mainDoeuvre: true };
  const detail = [{ libelle: "Main d’œuvre du chantier", montant: "1880.00", mainDoeuvre: true }];
  assert.equal(ligneDejaAuDetail(proposee, detail)?.libelle, "Main d’œuvre du chantier", "une seconde ligne de main d'œuvre passerait à côté de la sienne");
  assert.equal(ligneDejaAuDetail(proposee, [{ libelle: "Taille", montant: "750.00", mainDoeuvre: false }]), null, "un travail n'est pas sa main d'œuvre");
});

// La revue du 25 décembre 2026 : la main d'œuvre d'un partenaire dictée porte
// SON libellé et SON unité (`proposition-prix.ts`, `ligneDeSonPartenaire`) ;
// gardée sur le seul jour d'homme, elle passait et posait une seconde ligne.
cas("la main d'œuvre d'un partenaire dictée retrouve sa ligne de main d'œuvre", () => {
  const detail = [{ libelle: "Main d’œuvre", montant: "1600.00", mainDoeuvre: true }];
  const duPartenaire = { libelle: "Main d’œuvre Morin", mainDoeuvre: true };
  assert.equal(ligneDejaAuDetail(duPartenaire, detail)?.libelle, "Main d’œuvre", "le partenaire dicté poserait une seconde ligne de main d'œuvre");
});

if (echecs > 0) {
  console.error(`\n${echecs} contrôle(s) en échec.`);
  process.exit(1);
}
console.log("Tous les contrôles du doublon de proposition sont passés.");
