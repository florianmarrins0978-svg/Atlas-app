import assert from "node:assert/strict";
import {
  CELLULE_HAIE,
  GRILLES_PAR_DEFAUT,
  casesDeHaieAApprendre,
  celluleDeNature,
  celluleEssence,
  cleEssence,
  essenceDeCase,
  essenceDesPrestations,
  prixDeHaie,
} from "../src/lib/grille-prix";

// **Un prix de haie par essence — sa demande du 15 décembre 2026.**
//
// *« Une taille de haie de Photinia et une taille de haie de cyprès ou de
// thuya ou de laurier ne sera sûrement pas le même prix. Donc ce qui serait
// bien, c'est qu'à chaque fois, il crée une catégorie. Photinia, 15 € du mètre
// linéaire. Et puis si un jour je fais un devis avec une haie de thuya, il peut
// me proposer le prix de Photinia. Mais si moi je change et que je mets 20 €,
// il recréera une catégorie, thuya c'est 20 € le mètre linéaire. »*
//
// Ce que cette suite tient :
//
//   1. **une essence a SA case**, et son prix ne vient jamais d'une autre ;
//   2. **une essence sans prix emprunte le prix général**, et le dit — le
//      général est le dernier prix de haie qu'il a écrit sur un devis ;
//   3. **« Thuyas » et « thuya » sont la même haie** : une catégorie par
//      essence, jamais deux pour une faute d'accord ;
//   4. **une clé fabriquée depuis un navigateur n'écrit rien** qui ne soit pas
//      la case d'une essence bien formée.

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

console.log("\n=== Une case par essence ===");

cas("la case d'une essence se nomme par l'essence, en tête de ligne", () => {
  const c = celluleEssence("photinia");
  assert.ok(c, "photinia ne fait pas de case");
  assert.equal(c.cle, `${CELLULE_HAIE}|Photinia`);
  assert.equal(c.libelle, "Photinia");
  assert.equal(essenceDeCase(c.cle), "Photinia");
  // La case générale n'est celle d'aucune essence.
  assert.equal(essenceDeCase(CELLULE_HAIE), null);
});

cas("le pluriel, la casse et les accents ne font pas une seconde essence", () => {
  assert.equal(cleEssence("Thuyas"), cleEssence("thuya"));
  assert.equal(cleEssence("Cyprès"), cleEssence("cypres"));
  assert.equal(cleEssence("lauriers palmes"), cleEssence("Laurier palme"));
  assert.equal(cleEssence("laurier-cerise"), cleEssence("Lauriers cerises"));
  assert.equal(cleEssence("ifs"), cleEssence("if"));
  // Deux essences voisines restent deux essences.
  assert.notEqual(cleEssence("laurier"), cleEssence("laurier palme"));
  assert.notEqual(cleEssence("thuya"), cleEssence("photinia"));
});

cas("un mot qui ne nomme rien ne fait pas de case", () => {
  assert.equal(celluleEssence(""), null);
  assert.equal(celluleEssence("   "), null);
  assert.equal(celluleEssence("—"), null);
});

cas("une case d'essence est reconnue par la grille de la haie, et par elle seule", () => {
  // C'est la garde de `poserPrixGrille` : une case que la grille ne reconnaît
  // pas n'écrit nulle part.
  assert.ok(celluleDeNature("haie", `${CELLULE_HAIE}|Photinia`, GRILLES_PAR_DEFAUT));
  assert.ok(celluleDeNature("haie", CELLULE_HAIE, GRILLES_PAR_DEFAUT), "la case générale a disparu");
  assert.equal(celluleDeNature("grumes", `${CELLULE_HAIE}|Photinia`, GRILLES_PAR_DEFAUT), null);
  assert.equal(celluleDeNature("abattage", `${CELLULE_HAIE}|Photinia`, GRILLES_PAR_DEFAUT), null);
});

cas("une clé d'essence mal formée n'écrit nulle part", () => {
  // Elle doit être EXACTEMENT celle que la règle fabrique : sans quoi deux
  // lignes « ml|photinia » et « ml|Photinia » se partageraient une essence.
  assert.equal(celluleDeNature("haie", `${CELLULE_HAIE}|photinia`, GRILLES_PAR_DEFAUT), null);
  assert.equal(celluleDeNature("haie", `${CELLULE_HAIE}|`, GRILLES_PAR_DEFAUT), null);
  assert.equal(celluleDeNature("haie", `${CELLULE_HAIE}| Photinia`, GRILLES_PAR_DEFAUT), null);
  assert.equal(celluleDeNature("haie", `${CELLULE_HAIE}|${"A".repeat(200)}`, GRILLES_PAR_DEFAUT), null);
  assert.equal(celluleDeNature("haie", `${CELLULE_HAIE}|Thuya|Laurier`, GRILLES_PAR_DEFAUT), null);
});

console.log("\n=== Le prix proposé ===");

const prix = (paires: [string, string][]) => new Map(paires);

cas("son essence a un prix : c'est lui, même si le général est autre", () => {
  const connus = prix([
    [CELLULE_HAIE, "20.00"],
    [`${CELLULE_HAIE}|Photinia`, "15.00"],
    [`${CELLULE_HAIE}|Thuya`, "20.00"],
  ]);
  assert.deepEqual(prixDeHaie("photinia", connus), { prix: "15.00", essence: "Photinia" });
  assert.deepEqual(prixDeHaie("Thuyas", connus), { prix: "20.00", essence: "Thuya" });
});

cas("une essence sans prix emprunte le général, et le dit par essence: null", () => {
  // C'est son exemple : Photinia à 15 €, puis une haie de thuya.
  const connus = prix([
    [CELLULE_HAIE, "15.00"],
    [`${CELLULE_HAIE}|Photinia`, "15.00"],
  ]);
  assert.deepEqual(prixDeHaie("thuya", connus), { prix: "15.00", essence: null });
});

cas("une haie dont l'essence n'est pas dite prend le général", () => {
  const connus = prix([
    [CELLULE_HAIE, "17.50"],
    [`${CELLULE_HAIE}|Photinia`, "15.00"],
  ]);
  assert.deepEqual(prixDeHaie(null, connus), { prix: "17.50", essence: null });
});

cas("sans prix général ni prix de son essence : aucun prix, jamais celui d'une autre essence", () => {
  // Choisir « une » des essences connues serait deviner laquelle lui ressemble.
  const connus = prix([[`${CELLULE_HAIE}|Photinia`, "15.00"]]);
  assert.equal(prixDeHaie("thuya", connus), null);
  assert.equal(prixDeHaie(null, connus), null);
  assert.deepEqual(prixDeHaie("photinia", connus), { prix: "15.00", essence: "Photinia" });
});

console.log("\n=== Ce qu'un devis apprend ===");

cas("un prix écrit sur une haie de photinia range Photinia ET le général", () => {
  // Le général est ce que la prochaine essence inconnue empruntera : son
  // « il peut me proposer le prix de Photinia ».
  assert.deepEqual(casesDeHaieAApprendre("photinia", []), [`${CELLULE_HAIE}|Photinia`, CELLULE_HAIE]);
});

cas("une essence déjà rangée garde sa case, même dite autrement", () => {
  // « Thuyas » ne crée pas une seconde catégorie à côté de « Thuya ».
  assert.deepEqual(
    casesDeHaieAApprendre("thuyas", [CELLULE_HAIE, `${CELLULE_HAIE}|Thuya`, `${CELLULE_HAIE}|Photinia`]),
    [`${CELLULE_HAIE}|Thuya`, CELLULE_HAIE]
  );
});

cas("sans essence dite, seul le général apprend", () => {
  assert.deepEqual(casesDeHaieAApprendre(null, [`${CELLULE_HAIE}|Photinia`]), [CELLULE_HAIE]);
});

console.log("\n=== L'essence d'une ligne de haie ===");

cas("une seule essence dite : c'est elle", () => {
  assert.equal(essenceDesPrestations([{ espece: "photinia" }]), "photinia");
  assert.equal(essenceDesPrestations([{ espece: "Thuya" }, { espece: "thuyas" }]), "Thuya");
  assert.equal(essenceDesPrestations([{ espece: "photinia" }, { espece: null }]), "photinia");
});

cas("deux essences sur la même ligne : aucune, le prix est celui des deux haies", () => {
  // Ranger ce prix chez l'une ferait facturer l'autre au même tarif sans
  // qu'il l'ait décidé.
  assert.equal(essenceDesPrestations([{ espece: "thuya" }, { espece: "laurier" }]), null);
});

cas("un accessoire de la ligne ne décide pas de l'essence de la haie", () => {
  assert.equal(
    essenceDesPrestations([
      { espece: "photinia", nature: "haie" },
      { espece: "laurier", nature: "evacuation" },
    ]),
    "photinia"
  );
  // Un travail d'avant la colonne `nature` compte : la ligne est une haie.
  assert.equal(essenceDesPrestations([{ espece: "photinia", nature: null }]), "photinia");
});

cas("rien de dit : aucune", () => {
  assert.equal(essenceDesPrestations([]), null);
  assert.equal(essenceDesPrestations([{ espece: null }, { espece: "  " }]), null);
});

console.log(`\n${echecs === 0 ? "✅ Toutes les vérifications passent." : `❌ ${echecs} échec(s).`}`);
process.exit(echecs === 0 ? 0 : 1);
