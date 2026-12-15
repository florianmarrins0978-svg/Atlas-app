import assert from "node:assert/strict";
import { intituleDeLaLigne, tarifDepuisLaLigne, type TarifConnu } from "../src/lib/tarif-depuis-devis";
import { prixDUneLigneDictee } from "../src/lib/prix-achat";
import { tarifsDUneLigne } from "../src/lib/tarifs-correspondants";

// **Une tâche qu'elle ne connaît pas devient un tarif — sa demande du
// 15 décembre 2026.**
//
// *« Admettons qu'on fasse de la pose de pavé. Je fais un devis, pose de pavé,
// et je mets 50 € du mètre carré. C'est pareil, ça serait bien qu'elle crée
// des catégories à chaque fois. À chaque fois qu'il y a une tâche qu'elle ne
// connaît pas, elle crée une catégorie avec un prix. »*
//
// Ce que cette suite tient :
//
//   1. **le prix qu'il écrit devient un tarif**, à l'unité de la ligne : 50 € le
//      m², jamais 1 500 € pour 30 m² ;
//   2. **un tarif qu'il a posé lui-même ne bouge jamais** ; un tarif né d'un
//      devis suit son dernier prix ; un tarif qu'il a retiré ne revient pas ;
//   3. **ce qui a déjà sa mémoire n'en prend pas une seconde** : les travaux à
//      grille (abattage, haie…), la main d'œuvre, une ligne chiffrée par un
//      prix d'achat, un forfait de plusieurs lignes ;
//   4. **un tarif plus précis l'emporte sur celui qu'il contient** : sans quoi
//      « Pose de pavé granit » né d'un changement de prix rendrait toute ligne
//      de granit « à chiffrer ».

let echecs = 0;
function cas(nom: string, verifier: () => void): void {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const ligne = (l: Partial<Parameters<typeof tarifDepuisLaLigne>[0]> = {}) => ({
  libelle: "Pose de pavé",
  quantite: "30.00",
  unite: "m²" as string | null,
  prixUnitaire: "50.00",
  montant: "1500.00",
  mainDoeuvre: false,
  achatRetenu: null as string | null,
  lignesDuForfait: null as unknown,
  ...l,
});

const aucunTarif: TarifConnu[] = [];

console.log("\n=== Le tarif qui naît ===");

cas("50 € le m² sur une pose de pavé : le tarif « Pose de pavé », 50 € le m²", () => {
  assert.deepEqual(tarifDepuisLaLigne(ligne(), [], aucunTarif), {
    geste: "creer",
    intitule: "Pose de pavé",
    prix: "50.00",
    unite: "m²",
  });
});

// 15 décembre 2026 : 1 000 € pour 30 m² ne tombe pas au centime, la ligne
// reste au forfait ; le tarif, lui, vendrait 1 000 € la prochaine allée de 80 m².
cas("un forfait qui vend UN travail mesuré : le tarif naît à son unité", () => {
  assert.deepEqual(
    tarifDepuisLaLigne(
      ligne({ libelle: "Pose de dalles", quantite: "1.00", unite: null, prixUnitaire: "1000.00", montant: "1000.00" }),
      [{ nature: null, quantite: "30.00", unite: "m²" }],
      aucunTarif
    ),
    { geste: "creer", intitule: "Pose de dalles", prix: "33.33", unite: "m²" }
  );
});

cas("un forfait dont le travail n'a pas de mesure : un tarif au forfait", () => {
  assert.deepEqual(
    tarifDepuisLaLigne(
      ligne({ libelle: "Nettoyage du chantier", quantite: "1.00", unite: null, prixUnitaire: "150.00", montant: "150.00" }),
      [{ nature: null, quantite: null, unite: null }],
      aucunTarif
    ),
    { geste: "creer", intitule: "Nettoyage du chantier", prix: "150.00", unite: null }
  );
});

cas("une ligne qui porte déjà son unité garde la sienne, pas celle du travail", () => {
  assert.deepEqual(
    tarifDepuisLaLigne(ligne(), [{ nature: null, quantite: "12.00", unite: "ml" }], aucunTarif),
    { geste: "creer", intitule: "Pose de pavé", prix: "50.00", unite: "m²" }
  );
});

cas("une ligne d'une seule chose, sans unité : un forfait", () => {
  assert.deepEqual(
    tarifDepuisLaLigne(ligne({ libelle: "Nettoyage du chantier", quantite: "1.00", unite: null, prixUnitaire: "150.00", montant: "150.00" }), [], aucunTarif),
    { geste: "creer", intitule: "Nettoyage du chantier", prix: "150.00", unite: null }
  );
});

cas("des choses comptées sans unité : un prix à l'unité, jamais le total", () => {
  // Cinq arbustes à 40 € : le tarif est 40 € l'unité. Un forfait de 200 €
  // reviendrait tel quel sur un chantier de deux arbustes.
  assert.deepEqual(
    tarifDepuisLaLigne(ligne({ libelle: "Plantation d'arbustes", quantite: "5.00", unite: null, prixUnitaire: "40.00", montant: "200.00" }), [], aucunTarif),
    { geste: "creer", intitule: "Plantation d'arbustes", prix: "40.00", unite: "unité" }
  );
});

cas("la quantité écrite dans le libellé ne fait pas partie du nom", () => {
  assert.equal(intituleDeLaLigne("Pose de pavé (30 m²)"), "Pose de pavé");
  assert.equal(intituleDeLaLigne("  Pose   de pavé  "), "Pose de pavé");
  assert.equal(intituleDeLaLigne("Pose de bordures (12,5 ml)"), "Pose de bordures");
  // Une parenthèse sans chiffre est du nom.
  assert.equal(intituleDeLaLigne("Pose de pavé (granit)"), "Pose de pavé (granit)");
});

console.log("\n=== Ce qu'il a décidé ne bouge pas ===");

cas("un tarif du même nom posé à la main : rien ne change", () => {
  const siens: TarifConnu[] = [{ id: "t1", intitule: "pose de pave", prix: "45.00", unite: "m²", origine: null, retire: false }];
  assert.equal(tarifDepuisLaLigne(ligne(), [], siens).geste, "rien");
});

cas("un tarif du même nom né d'un devis : il prend le dernier prix écrit", () => {
  const appris: TarifConnu[] = [{ id: "t1", intitule: "Pose de pavé", prix: "45.00", unite: "m²", origine: "devis", retire: false }];
  assert.deepEqual(tarifDepuisLaLigne(ligne(), [], appris), { geste: "corriger", tarifId: "t1", prix: "50.00", unite: "m²" });
});

cas("le même prix, à la même unité : rien à écrire", () => {
  const appris: TarifConnu[] = [{ id: "t1", intitule: "Pose de pavé", prix: "50.00", unite: "m²", origine: "devis", retire: false }];
  assert.equal(tarifDepuisLaLigne(ligne(), [], appris).geste, "rien");
});

cas("un tarif qu'il a retiré ne revient pas", () => {
  const retire: TarifConnu[] = [{ id: "t1", intitule: "Pose de pavé", prix: "45.00", unite: "m²", origine: "devis", retire: true }];
  assert.equal(tarifDepuisLaLigne(ligne(), [], retire).geste, "rien");
});

cas("un nom voisin mais plus précis fait son propre tarif", () => {
  // Son « si je change, il recrée une catégorie » : la ligne de granit a pu
  // être proposée au prix de « Pose de pavé » ; s'il écrit 80 €, le granit a
  // le sien, et « Pose de pavé » garde 50 €.
  const siens: TarifConnu[] = [{ id: "t1", intitule: "Pose de pavé", prix: "50.00", unite: "m²", origine: "devis", retire: false }];
  assert.deepEqual(
    tarifDepuisLaLigne(ligne({ libelle: "Pose de pavé granit", prixUnitaire: "80.00", montant: "2400.00" }), [], siens),
    { geste: "creer", intitule: "Pose de pavé granit", prix: "80.00", unite: "m²" }
  );
});

console.log("\n=== Ce qui a déjà sa mémoire ===");

cas("un travail à grille s'apprend dans sa grille, pas dans les tarifs", () => {
  assert.equal(tarifDepuisLaLigne(ligne({ libelle: "Taille de haie de photinia" }), [{ nature: "haie" }], aucunTarif).geste, "rien");
  assert.equal(tarifDepuisLaLigne(ligne({ libelle: "Abattage d'un chêne" }), [], aucunTarif).geste, "rien");
  assert.equal(tarifDepuisLaLigne(ligne({ libelle: "Dessouchage" }), [{ nature: null }], aucunTarif).geste, "rien");
});

cas("un travail reconnu sans grille, lui, devient un tarif", () => {
  // La tonte n'a pas de grille : sans tarif, elle restait « à chiffrer ».
  assert.equal(
    tarifDepuisLaLigne(ligne({ libelle: "Tonte de la pelouse", unite: "m²", prixUnitaire: "0.20", montant: "240.00", quantite: "1200.00" }), [{ nature: "tonte" }], aucunTarif).geste,
    "creer"
  );
});

cas("la main d'œuvre, un prix d'achat, un forfait de lignes : rien", () => {
  assert.equal(tarifDepuisLaLigne(ligne({ mainDoeuvre: true }), [], aucunTarif).geste, "rien");
  assert.equal(tarifDepuisLaLigne(ligne({ libelle: "Main d'œuvre", unite: null, quantite: "1.00" }), [], aucunTarif).geste, "rien");
  assert.equal(tarifDepuisLaLigne(ligne({ libelle: "Intervention", unite: "jour/homme" }), [], aucunTarif).geste, "rien");
  // Chiffré par son fournisseur × sa marge : un tarif figerait le prix d'achat
  // d'aujourd'hui devant celui de demain.
  assert.equal(tarifDepuisLaLigne(ligne({ achatRetenu: "Point P, 8,00 € HT le sac" }), [], aucunTarif).geste, "rien");
  assert.equal(tarifDepuisLaLigne(ligne({ lignesDuForfait: [{ libelle: "a" }] }), [], aucunTarif).geste, "rien");
});

cas("une ligne qui vend plusieurs travaux : rien, le prix est celui de l'ensemble", () => {
  assert.equal(tarifDepuisLaLigne(ligne(), [{ nature: null }, { nature: null }], aucunTarif).geste, "rien");
});

cas("un prix nul, un nom vide, une liste, une phrase : rien", () => {
  assert.equal(tarifDepuisLaLigne(ligne({ montant: "0.00", prixUnitaire: "0.00" }), [], aucunTarif).geste, "rien");
  assert.equal(tarifDepuisLaLigne(ligne({ libelle: "  " }), [], aucunTarif).geste, "rien");
  assert.equal(tarifDepuisLaLigne(ligne({ libelle: "Remise en état :\nfauchage\nnettoyage" }), [], aucunTarif).geste, "rien");
  assert.equal(tarifDepuisLaLigne(ligne({ libelle: "Pose de pavé ".repeat(10) }), [], aucunTarif).geste, "rien");
  assert.equal(tarifDepuisLaLigne(ligne({ montant: "-50.00", prixUnitaire: "-50.00", quantite: "1.00", unite: null }), [], aucunTarif).geste, "rien");
});

console.log("\n=== Le plus précis l'emporte, sur le prix de la ligne ===");

// Éprouvé sur le prix que la ligne reçoit (`prixDUneLigneDictee`), pas sur la
// seule règle des noms : c'est ce chiffre qu'il lit sur son devis.
const v = (id: string, intitule: string, prix: string, unite: string | null) => ({ tarifId: id, intitule, prix, unite });
const pave = [v("a", "Pose de pavé", "50", "m²"), v("b", "Pose de pavé granit", "80", "m²")];
const prixDe = (texte: string, q: number, tarifs: ReturnType<typeof v>[], unite: string | null, hommes: boolean | null = null) =>
  prixDUneLigneDictee(texte, q, { tarifs, achats: [], marges: { materiel: null, mainOeuvre: null } }, unite, hommes);

cas("une ligne de granit prend « Pose de pavé granit » : 10 m² × 80 €", () => {
  assert.equal(prixDe("Pose de pavé granit", 10, pave, "m²").montant, "800.00");
});

cas("une ligne de pavé tout court garde « Pose de pavé », même quand le granit existe : 12 m² × 50 €", () => {
  // Le granit dit un mot que la ligne n'a pas dit : ce n'est pas ce travail-là.
  // Sa règle des haies, le même jour : sans le sien, le prix général.
  assert.equal(prixDe("Pose de pavé", 12, pave, "m²").montant, "600.00");
  assert.equal(prixDe("Pose de pavé béton", 12, pave, "m²").montant, "600.00");
});

cas("une variante apprise n'ôte pas son prix à la ligne générique qui l'avait", () => {
  // « Évacuation » posé par lui à 150 € ; « Évacuation des déchets verts » né
  // d'un devis à 200 €. Avant cette règle, la ligne « Évacuation » devenait
  // « à chiffrer » : le lot lui aurait retiré un prix qu'il avait.
  const evac = [v("a", "Évacuation", "150", null), v("b", "Évacuation des déchets verts", "200", null)];
  assert.equal(prixDe("Évacuation", 1, evac, null).montant, "150.00");
  assert.equal(prixDe("Évacuation des déchets verts", 1, evac, null).montant, "200.00");
});

cas("« pavé » seul ne dit ni l'un ni l'autre : à chiffrer", () => {
  assert.equal(prixDe("pavé", 12, pave, "m²").origine, "a_chiffrer");
});

cas("deux tarifs qui ne s'emboîtent pas restent deux : il choisit", () => {
  const p = prixDe("Pose de pavé et bordures", 1, [v("a", "Pose de pavé", "50", "m²"), v("b", "Bordures", "20", "m")], null);
  assert.equal(p.origine, "a_chiffrer");
});

cas("deux travaux, chacun son tarif appris : chaque ligne trouve le sien, aucune ne bloque l'autre", () => {
  // La garde « plusieurs tarifs » du devis dicté pose la question LIGNE par
  // ligne : « Pose de pavé » et « Pose de bordures » ne sont pas en concurrence.
  const appris = [
    { id: "a", intitule: "Pose de pavé", prix: "50", unite: "m²" },
    { id: "b", intitule: "Pose de bordures", prix: "30", unite: "m" },
  ];
  assert.deepEqual(tarifsDUneLigne(appris, "Pose de pavé").map((x) => x.tarifId), ["a"]);
  assert.deepEqual(tarifsDUneLigne(appris, "Pose de bordures").map((x) => x.tarifId), ["b"]);
  assert.deepEqual(
    tarifsDUneLigne([...appris, { id: "c", intitule: "Pose de pavé granit", prix: "80", unite: "m²" }], "Pose de pavé granit").map((x) => x.tarifId),
    ["c"]
  );
});

cas("la mini pelle reste à SA règle des hommes : à chiffrer sans savoir, 500 € avec un homme, 400 € sans", () => {
  const pelle = [v("a", "Mini pelle", "400", "forfait"), v("b", "Mains d'œuvre plus mini pelle", "500", "forfait")];
  assert.equal(prixDe("Mini pelle", 1, pelle, null).origine, "a_chiffrer");
  assert.equal(prixDe("Mini pelle", 1, pelle, null, true).montant, "500.00");
  assert.equal(prixDe("Mini pelle", 1, pelle, null, false).montant, "400.00");
});

console.log(`\n${echecs === 0 ? "✅ Toutes les vérifications passent." : `❌ ${echecs} échec(s).`}`);
process.exit(echecs === 0 ? 0 : 1);
