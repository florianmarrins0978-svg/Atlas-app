import assert from "node:assert/strict";
import { ATTENDU, ATTENDU_DES_PRIX, ATTENDU_DU_6_DECEMBRE, lireLaChaine } from "./verifier-chaine-dictee.mjs";
import { PropositionExtractionSchema, type PropositionExtraction } from "../src/server/ai/schemas/extraction";

// **Le contrôle du contrôle.**
//
// `npm run verifier:chaine-dictee` ne peut pas être joué ici : il appelle un
// vrai modèle, et cet environnement n'a aucune clé (`CLAUDE.md` §1 ter). Sa
// logique ne serait donc vérifiée nulle part — et un mode d'emploi qui plante
// chez le patron est un échec déjà payé trois fois (`AGENTS.md`).
//
// Cette suite joue la partie qui ne dépend d'aucune clé : ce que la chaîne fait
// d'une réponse de modèle, et ce que le verdict dit. **Dans les deux sens** —
// une réponse juste passe, une réponse abîmée est refusée, et le message
// désigne le bon coupable.

let reussites = 0;
let echecs = 0;
function cas(nom: string, verifier: () => void): void {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
    reussites++;
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Ce qu'un modèle DOIT rendre sur sa dictée de référence. */
function reponseJuste(): PropositionExtraction {
  return PropositionExtractionSchema.parse({
    prestations: [
      { libelle: "Taille de haie de laurier", quantite: "800", unite: "ml", nature: "haie", espece: "laurier" },
      {
        libelle: "Démontage d'un érable avec rétention",
        description: "40 cm de diamètre, 12 m de haut",
        nature: "abattage",
        espece: "érable",
      },
      { libelle: "Dessouchage de deux souches", quantite: "2", unite: "souche", nature: "dessouchage" },
      { libelle: "Évacuation des déchets", nature: "evacuation" },
      { libelle: "Tonte de la pelouse", quantite: "1200", unite: "m²", nature: "tonte" },
    ],
    dureePrevue: "1 journée",
    tailleEquipe: "2 hommes",
  });
}

function verdict(p: PropositionExtraction): string[] {
  const lu = lireLaChaine(p);
  return ATTENDU.map(({ quoi, verifier }) => (verifier(lu) ? quoi : null)).filter((x): x is string => x !== null);
}

console.log("\n=== Une réponse juste traverse la chaîne ===\n");

cas("les huit points passent", () => {
  const perdus = verdict(reponseJuste());
  assert.deepEqual(perdus, [], `perdus : ${perdus.join(" · ")}`);
});

cas("et le devis compte au moins quatre lignes", () => {
  // Les cinq travaux, moins l'évacuation qui rejoint l'abattage.
  const lu = lireLaChaine(reponseJuste());
  assert.equal(lu.lignes.length, 4, lu.lignes.map((l) => l.cle).join(", "));
  assert.ok(lu.lignes.some((l) => l.cle === "tonte"), "la tonte n'a pas sa ligne");
});

console.log("\n=== Une réponse abîmée est REFUSÉE, et le motif désigne le coupable ===\n");

cas("une quantité perdue est vue", () => {
  const p = reponseJuste();
  p.prestations[0].quantite = null;
  assert.ok(verdict(p).some((q) => /haie/.test(q)), "800 ml perdus sans que rien ne le dise");
});

cas("une espèce perdue est vue", () => {
  const p = reponseJuste();
  p.prestations[1].espece = null;
  assert.ok(verdict(p).some((q) => /démontage/.test(q)));
});

cas("« deux hommes » devenu une quantité de prestation est vu", () => {
  // Le défaut exact que l'invite interdit : la taille d'équipe transformée en
  // travail à facturer.
  const p = reponseJuste();
  p.prestations.push(
    PropositionExtractionSchema.parse({
      prestations: [{ libelle: "Deux hommes", quantite: "2", unite: "homme" }],
    }).prestations[0]
  );
  assert.ok(verdict(p).some((q) => /équipe/.test(q)));
});

cas("une nature INVENTÉE est vue", () => {
  const p = reponseJuste();
  p.prestations[4].nature = "amenagement_paysager_complet";
  assert.ok(verdict(p).some((q) => /inventée/.test(q)), "une taxonomie inventée est passée");
});

cas("une tonte qui repart avec l'abattage est vue", () => {
  // Le défaut du 26 août. Sans nature, la tonte redevient un travail que le
  // produit ne nomme pas — elle garde sa ligne, mais le contrôle de nature, lui,
  // doit rougir.
  const p = reponseJuste();
  p.prestations[4].nature = null;
  assert.ok(verdict(p).some((q) => /tonte/.test(q)));
});

console.log("\n=== Sa dictée du 6 décembre : un seul travail sur le pin ===\n");

/** Ce que le modèle DOIT rendre depuis la seconde exception de l'invite. */
function reponseDu6Decembre(pin: object[]): PropositionExtraction {
  return PropositionExtractionSchema.parse({
    prestations: [
      { libelle: "Démontage d'un cerisier", description: "50 cm de diamètre", nature: "abattage", espece: "cerisier" },
      { libelle: "Évacuation du bois", nature: "evacuation" },
      {
        libelle: "Taille d'un chêne",
        nature: "elagage",
        espece: "chêne",
        detail: "Taille de cohabitation avec la maison, réduction de la hauteur.",
      },
      { libelle: "Taille d'un charme", nature: "elagage", espece: "charme", detail: "Taille en tête de chat." },
      ...pin,
    ],
    materiel: [{ libelle: "Camion" }, { libelle: "Broyeur" }],
    dureePrevue: "1 journée",
    tailleEquipe: "3 hommes",
  });
}

function verdictDu6Decembre(p: PropositionExtraction): string[] {
  const lu = lireLaChaine(p);
  return ATTENDU_DU_6_DECEMBRE.map(({ quoi, verifier }) => (verifier(lu) ? quoi : null)).filter((x): x is string => x !== null);
}

cas("un seul travail sur le pin, ses deux gestes dans le détail : tout passe", () => {
  const perdus = verdictDu6Decembre(
    reponseDu6Decembre([
      { libelle: "Taille d'un pin", nature: "elagage", espece: "pin", detail: "Suppression du bois mort et des nids de chenilles." },
    ])
  );
  assert.deepEqual(perdus, [], `perdus : ${perdus.join(" · ")}`);
});

cas("sa capture du 6 décembre est REFUSÉE : le pin en deux, et « processionnaires » ajouté", () => {
  const perdus = verdictDu6Decembre(
    reponseDu6Decembre([
      { libelle: "Élagage d'un pin", nature: "elagage", espece: "pin", detail: "Suppression du bois mort." },
      { libelle: "Échenillage d'un pin", detail: "Retrait des nids de chenilles processionnaires." },
    ])
  );
  assert.ok(perdus.some((q) => /le pin : un seul travail/.test(q)), "le pin en deux lignes est passé");
  assert.ok(perdus.some((q) => /processionnaires/.test(q)), "un mot qu'il n'a pas dit est passé");
});

cas("le détail perdu du pin est vu", () => {
  const perdus = verdictDu6Decembre(reponseDu6Decembre([{ libelle: "Taille d'un pin", nature: "elagage", espece: "pin" }]));
  assert.ok(perdus.some((q) => /le pin/.test(q)));
});

cas("le camion pris pour un travail est vu", () => {
  const p = reponseDu6Decembre([
    { libelle: "Taille d'un pin", nature: "elagage", espece: "pin", detail: "Suppression du bois mort et des nids de chenilles." },
  ]);
  p.prestations.push(PropositionExtractionSchema.parse({ prestations: [{ libelle: "Camion" }] }).prestations[0]);
  assert.ok(verdictDu6Decembre(p).some((q) => /camion/.test(q)));
});

console.log("\n=== Sa dictée avec des prix : le prix au mètre reste au mètre ===\n");

/** Ce que le modèle DOIT rendre de sa dictée du 15 décembre. */
function reponseDesPrix(): PropositionExtraction {
  return PropositionExtractionSchema.parse({
    prestations: [
      { libelle: "Pose de pavés", quantite: "30", unite: "m²", prixUnitaire: "50" },
      { libelle: "Pose de bordures", quantite: "12", unite: "ml", prix: "300" },
      { libelle: "Apport de terre végétale", quantite: "8", unite: "m³", prixUnitaire: "45" },
      {
        libelle: "Démontage d'un cyprès",
        description: "45 cm de diamètre",
        quantite: "1",
        unite: "arbre",
        nature: "abattage",
        espece: "cyprès",
        prix: "1200",
      },
      { libelle: "Tonte de la pelouse", quantite: "200", unite: "m²", nature: "tonte" },
    ],
  });
}

function verdictDesPrix(p: PropositionExtraction): string[] {
  const lu = lireLaChaine(p);
  return ATTENDU_DES_PRIX.map(({ quoi, verifier }) => (verifier(lu) ? quoi : null)).filter((x): x is string => x !== null);
}

cas("une réponse juste : les cinq points passent", () => {
  const perdus = verdictDesPrix(reponseDesPrix());
  assert.deepEqual(perdus, [], `perdus : ${perdus.join(", ")}`);
});

cas("le prix au m² recopié comme total (50 € l'allée) est vu", () => {
  const p = reponseDesPrix();
  p.prestations[0].prixUnitaire = null;
  p.prestations[0].prix = "50";
  assert.ok(verdictDesPrix(p).some((q) => /pavé/.test(q)), "une allée à 50 € est passée");
});

cas("un total multiplié de travers par le modèle est vu", () => {
  const p = reponseDesPrix();
  p.prestations[2].prixUnitaire = null;
  p.prestations[2].prix = "450";
  assert.ok(verdictDesPrix(p).some((q) => /terre/.test(q)));
});

cas("le cyprès sans le mot « démontage » est vu : sa case ne saurait pas où s'inscrire", () => {
  const p = reponseDesPrix();
  p.prestations[3].libelle = "Abattage d'un cyprès";
  assert.ok(verdictDesPrix(p).some((q) => /cyprès/.test(q)));
});

cas("un prix inventé sur la tonte est vu", () => {
  const p = reponseDesPrix();
  p.prestations[4].prix = "120";
  assert.ok(verdictDesPrix(p).some((q) => /tonte/.test(q)));
});

console.log(`\n${reussites} réussite(s), ${echecs} échec(s).`);
if (echecs > 0) process.exitCode = 1;
