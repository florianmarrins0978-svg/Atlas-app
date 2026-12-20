import assert from "node:assert/strict";
import { prixSansQuantite, quantiteLue, structureDeLaPrestation, structureDepuisPrecisions } from "../src/lib/prestation-structuree";
import { membresDuLibelle } from "../src/lib/lignes-vendables";

// **Du JSON du modèle vers les colonnes — sans rien inventer en chemin.**
//
// Le modèle lit bien la dictée : sur celle du 26 août 2026 il rendait
// `quantite: "800"` et `unite: "ml"`. Ce qui manquait, c'était un endroit où
// les poser. Ce module fait la traduction ; ces contrôles tiennent qu'elle ne
// fabrique aucune valeur au passage.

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

const ligne = (p: Partial<{ libelle: string; quantite: string | null; unite: string | null; aConfirmer: boolean }>) => ({
  libelle: p.libelle ?? "Haie (tout genre)",
  description: null,
  quantite: p.quantite ?? null,
  unite: p.unite ?? null,
  aConfirmer: p.aConfirmer ?? false,
});

console.log("\n=== Lire un nombre écrit par un modèle ===\n");

cas("un entier", () => assert.equal(quantiteLue("800"), "800.00"));
cas("une virgule — un artisan écrit 12,5", () => assert.equal(quantiteLue("12,5"), "12.50"));
cas("un point — un clavier de téléphone le propose d'abord", () => assert.equal(quantiteLue("12.5"), "12.50"));
cas("des espaces", () => assert.equal(quantiteLue(" 1 200 "), "1200.00"));
// « deux trois hommes » s'écrit « 2 3 hommes » : seul le blanc des milliers se
// retire, sans quoi il faisait 23 hommes (19 décembre 2026).
cas("deux nombres séparés d'un blanc ne se collent pas", () => {
  assert.equal(quantiteLue("2 3 hommes"), "2.00");
  assert.equal(quantiteLue("1 234 567,5"), "1234567.50");
});

cas("un moins séparé de son nombre reste un négatif, refusé", () => {
  // Coller tous les blancs le gardait ; n'ôter que celui des milliers le
  // perdait : « - 5 » se lisait 5 (la revue de la réouverture).
  assert.equal(quantiteLue("- 5"), null);
  assert.equal(quantiteLue("-  12,5 m"), null);
});

cas("ce qui ne se lit pas ne se devine pas", () => {
  // Une quantité fausse se multiplie par un prix, et le produit part chez un
  // client. Mieux vaut rien.
  for (const brut of ["environ", "à mesurer", "beaucoup", "", "  "]) {
    assert.equal(quantiteLue(brut), null, `« ${brut} » a produit une quantité`);
  }
});

cas("zéro et négatif ne sont pas des quantités", () => {
  assert.equal(quantiteLue("0"), null);
  assert.equal(quantiteLue("-5"), null);
});

console.log("\n=== Le détail dicté se garde, pour la ligne du devis (4 novembre 2026) ===\n");

cas("la phrase du modèle se garde, ses espaces en trop partent", () => {
  const s = structureDeLaPrestation({
    ...ligne({ libelle: "Élagage d'un frêne" }),
    detail: "  Suppression du bois mort,   allègement,\n rétention des grosses charpentières qui partent vers le voisin. ",
  });
  assert.equal(s.detail, "Suppression du bois mort, allègement, rétention des grosses charpentières qui partent vers le voisin.");
});

cas("sans détail dicté, rien ne s'invente", () => {
  assert.equal(structureDeLaPrestation(ligne({})).detail, null);
  assert.equal(structureDeLaPrestation({ ...ligne({}), detail: "   " }).detail, null);
});

cas("un détail démesuré est borné : ce n'est plus un détail, c'est la dictée", () => {
  const s = structureDeLaPrestation({ ...ligne({}), detail: "mot ".repeat(200) });
  assert.ok(s.detail && s.detail.length <= 300, `détail de ${s.detail?.length} caractères`);
});

console.log("\n=== La quantité et l'unité entrent ENSEMBLE ou pas du tout ===\n");

cas("les deux présentes : les deux passent", () => {
  const s = structureDeLaPrestation(ligne({ quantite: "800", unite: "ml" }));
  assert.equal(s.quantite, "800.00");
  assert.equal(s.unite, "ml");
});

cas("une quantité sans unité ne passe pas", () => {
  // « 800 » tout seul se lirait 800 mètres, 800 m² ou 800 heures selon qui
  // regarde. C'est l'ambiguïté qui a produit le devis du 26 août.
  const s = structureDeLaPrestation(ligne({ quantite: "800", unite: null }));
  assert.equal(s.quantite, null);
  assert.equal(s.unite, null);
});

cas("une unité sans quantité ne passe pas non plus", () => {
  const s = structureDeLaPrestation(ligne({ quantite: null, unite: "ml" }));
  assert.equal(s.quantite, null);
  assert.equal(s.unite, null);
});

cas("son unité n'est PAS normalisée à notre convenance", () => {
  // Réécrire « m2 » en « m² », ou « mètres linéaires » en « ml », changerait
  // ses données à son insu — et l'unité décide de la multiplication par une
  // quantité (`src/lib/unites-tarif.ts`).
  for (const u of ["m2", "mètres linéaires", "stère", "arbre"]) {
    assert.equal(structureDeLaPrestation(ligne({ quantite: "3", unite: u })).unite, u);
  }
});

cas("le doute du modèle est recopié tel quel", () => {
  assert.equal(structureDeLaPrestation(ligne({ aConfirmer: true })).aConfirmer, true);
  assert.equal(structureDeLaPrestation(ligne({ aConfirmer: false })).aConfirmer, false);
});

console.log("\n=== Ce que ses réponses à l'arrêt disent de la prestation ===\n");

cas("la technique devient la méthode", () => {
  const s = structureDepuisPrecisions([{ sujet: "abattage.technique#2", valeur: "demontage_retention" }]);
  assert.equal(s.methode, "demontage_retention");
});

cas("le diamètre et la hauteur deviennent des mesures", () => {
  const s = structureDepuisPrecisions([
    { sujet: "abattage.diametre#0", valeur: "45" },
    { sujet: "fendage.hauteur#1", valeur: "12" },
    { sujet: "haie.longueur#2", valeur: "20" },
  ]);
  assert.deepEqual(s.caracteristiques, { diametreCm: 45, hauteurM: 12, longueurMl: 20 });
});

cas("le diamètre est celui de l'ARBRE, quelle que soit la question posée", () => {
  // Il est demandé tantôt pour l'abattage, tantôt pour la fente. C'est le même
  // tronc : la mesure porte le nom de ce qu'elle mesure, pas de la question.
  const a = structureDepuisPrecisions([{ sujet: "abattage.diametre#0", valeur: "45" }]);
  const f = structureDepuisPrecisions([{ sujet: "fendage.diametre#0", valeur: "45" }]);
  assert.deepEqual(a.caracteristiques, f.caracteristiques);
});

cas("rien de mesuré donne NULL, jamais un objet vide", () => {
  // Un objet vide dirait « on a regardé, il n'y a rien à mesurer ». NULL dit
  // « on ne sait pas », et c'est ce qui est vrai.
  assert.equal(structureDepuisPrecisions([]).caracteristiques, null);
  assert.equal(structureDepuisPrecisions([{ sujet: "abattage.technique#0", valeur: "au_pied" }]).caracteristiques, null);
});

cas("une mesure illisible est ignorée, pas convertie en zéro", () => {
  const s = structureDepuisPrecisions([
    { sujet: "abattage.diametre#0", valeur: "à voir sur place" },
    { sujet: "fendage.hauteur#0", valeur: "0" },
  ]);
  assert.equal(s.caracteristiques, null);
});

console.log("\n=== Un prix dit à l'unité : le total se calcule ici, jamais par le modèle ===\n");

// Sa demande du 15 décembre 2026 : « pose de pavé, 30 m², 50 € le m² ». Un
// modèle qui recopiait 50 en guise de total vendait l'allée 50 €.
const dite = (l: Partial<Parameters<typeof structureDeLaPrestation>[0]>) => ({
  libelle: "Pose de pavé",
  description: null,
  quantite: "30",
  unite: "m²",
  nature: null,
  espece: null,
  aConfirmer: false,
  ...l,
});

cas("30 m² à 50 € le m² : 1 500 € dictés", () => {
  assert.equal(structureDeLaPrestation(dite({ prixUnitaire: "50" })).prixDicte, "1500.00");
});

cas("12,5 m² à 8,40 € : 105 €, la virgule des deux côtés", () => {
  assert.equal(structureDeLaPrestation(dite({ quantite: "12,5", prixUnitaire: "8,40" })).prixDicte, "105.00");
});

cas("3,33 m² à 7,77 € : arrondi au centime, comme une ligne tapée", () => {
  assert.equal(structureDeLaPrestation(dite({ quantite: "3,33", prixUnitaire: "7,77" })).prixDicte, "25.87");
});

cas("un total ET un prix à l'unité : son total l'emporte", () => {
  assert.equal(structureDeLaPrestation(dite({ prix: "1400", prixUnitaire: "50" })).prixDicte, "1400.00");
});

cas("un prix à l'unité sans quantité : aucun total inventé", () => {
  assert.equal(structureDeLaPrestation(dite({ quantite: null, prixUnitaire: "50" })).prixDicte, null);
});

cas("« environ 50 » n'est pas un prix", () => {
  assert.equal(structureDeLaPrestation(dite({ prixUnitaire: "environ 50" })).prixDicte, null);
});

// Vague 2 des doublons (17 décembre 2026) : arrondi en virgule flottante,
// « 1,005 » perdait son centime (`Number("1.005").toFixed(2)` rend « 1.00 »).
cas("un prix dicté s'arrondit au centime le plus proche, en décimal exact", () => {
  assert.equal(structureDeLaPrestation(dite({ prix: "1,005" })).prixDicte, "1.01");
  assert.equal(structureDeLaPrestation(dite({ quantite: "1", prixUnitaire: "1,005" })).prixDicte, "1.01");
});

cas("un prix à l'unité sans quantité se dit dans le rapport, et lui seul", () => {
  assert.deepEqual(
    prixSansQuantite([
      dite({ quantite: null, prixUnitaire: "50" }),
      dite({ libelle: "Pose de bordures", unite: "ml", prixUnitaire: "25" }),
      dite({ libelle: "Nettoyage", quantite: null, unite: null, prix: "150" }),
      dite({ libelle: "Plantation", quantite: null, unite: null, prixUnitaire: "40" }),
    ]),
    [
      "Pose de pavé : 50 € par m² dit sans la quantité, à donner sur le devis.",
      "Plantation : 40 € par unité dit sans la quantité, à donner sur le devis.",
    ]
  );
});

console.log("\n=== Les travaux réunis dans une ligne se relisent d'un seul endroit ===\n");

cas("le séparateur est le retour à la ligne — sa demande du 8 août", () => {
  assert.deepEqual(membresDuLibelle("Abattage d'un chêne\nBroyage des branches"), [
    "Abattage d'un chêne",
    "Broyage des branches",
  ]);
});

cas("une ligne d'un seul travail rend un seul membre", () => {
  assert.deepEqual(membresDuLibelle("Taille de haie (20 ml)"), ["Taille de haie (20 ml)"]);
});

cas("le vide ne rend rien", () => assert.deepEqual(membresDuLibelle("  \n \n"), []));

console.log(`\n${reussites} réussite(s), ${echecs} échec(s).`);
if (echecs > 0) process.exitCode = 1;
