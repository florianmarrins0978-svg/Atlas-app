// L'ACCESSOIRE DIT LUI-MÊME LE TRAVAIL QU'IL SERT — 8 décembre 2026.
//
// Sa capture : « Évacuation des déchets de l'arrachage de l'olivier » rangée
// sous la haie de cyprès. Le premier correctif retrouvait le travail par ses
// MOTS ; une phrase sans mot commun (« on emporte tout ce qui vient du grand
// arbre au fond ») retombait encore sur la première ligne. Le modèle, lui,
// comprend la phrase : il nomme désormais le travail (`accompagne`), le lien est
// gardé en base (migration 0218), et le découpage le suit d'abord.

import assert from "node:assert/strict";
import { liensDAccompagnement } from "../src/lib/accessoire-et-son-travail";
import { lignesVendables } from "../src/lib/lignes-vendables";

let echecs = 0;
function cas(nom: string, verifier: () => void): void {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const DICTEE = [
  { libelle: "Taille de réduction d'une haie de cyprès", nature: "haie" },
  { libelle: "Abattage du grand arbre au fond", nature: "abattage" },
  { libelle: "Évacuation", nature: "evacuation", accompagne: "Abattage du grand arbre au fond" },
];

console.log("Le lien se lit dans la dictée, par le libellé que le modèle a écrit");

cas("l'évacuation reçoit l'identifiant du travail qu'elle nomme", () => {
  const liens = liensDAccompagnement(DICTEE, ["p1", "p2", "p3"]);
  assert.deepEqual([...liens], [[2, "p2"]]);
});

cas("la casse et les espaces ne comptent pas, le reste si", () => {
  const liens = liensDAccompagnement(
    [DICTEE[0], DICTEE[1], { ...DICTEE[2], accompagne: "  abattage du GRAND arbre au fond " }],
    ["p1", "p2", "p3"]
  );
  assert.equal(liens.get(2), "p2");
});

cas("un nom qui ne désigne aucun travail de la dictée ne lie rien", () => {
  const liens = liensDAccompagnement([DICTEE[0], { ...DICTEE[2], accompagne: "Abattage d'un chêne" }], ["p1", "p3"]);
  assert.equal(liens.size, 0);
});

cas("deux travaux au même nom : le modèle ne dit pas lequel, rien n'est lié", () => {
  const liens = liensDAccompagnement(
    [DICTEE[1], DICTEE[1], DICTEE[2]],
    ["p1", "p2", "p3"]
  );
  assert.equal(liens.size, 0);
});

cas("seul un accessoire se lie, et jamais à lui-même ni à un autre accessoire", () => {
  const liens = liensDAccompagnement(
    [
      { libelle: "Taille d'un pin", nature: "elagage", accompagne: "Plantation" },
      { libelle: "Plantation", nature: "plantation" },
      { libelle: "Broyage", nature: "broyage", accompagne: "Évacuation" },
      { libelle: "Évacuation", nature: "evacuation", accompagne: "Évacuation" },
    ],
    ["p1", "p2", "p3", "p4"]
  );
  assert.equal(liens.size, 0);
});

cas("une ligne qui n'a pas d'identifiant (non écrite) ne lie rien", () => {
  const liens = liensDAccompagnement(DICTEE, ["p1", null, "p3"]);
  assert.equal(liens.size, 0);
});

console.log("\nLe découpage suit le lien avant les mots");

cas("sans un mot commun, l'évacuation rejoint le travail que le lien désigne", () => {
  const { lignes } = lignesVendables([
    { id: "p1", libelle: "Taille de réduction d'une haie de cyprès", nature: "haie" },
    { id: "p2", libelle: "Arrachage d'un olivier", nature: "dessouchage" },
    { id: "p3", libelle: "Évacuation", nature: "evacuation", detail: "On emporte tout ce qui vient du fond.", accompagneId: "p2" },
  ]);
  const arrachage = lignes.find((l) => l.membres.includes("Arrachage d'un olivier"))!;
  assert.deepEqual(arrachage.membres, ["Arrachage d'un olivier", "Évacuation"]);
});

cas("le lien l'emporte sur les mots", () => {
  // Les mots désigneraient la haie ; le modèle, qui a lu la phrase, dit l'olivier.
  const { lignes } = lignesVendables([
    { id: "p1", libelle: "Taille d'une haie", nature: "haie" },
    { id: "p2", libelle: "Arrachage d'un olivier", nature: "dessouchage" },
    { id: "p3", libelle: "Évacuation de la haie", nature: "evacuation", accompagneId: "p2" },
  ]);
  assert.deepEqual(lignes.find((l) => l.membres.includes("Arrachage d'un olivier"))!.membres, [
    "Arrachage d'un olivier",
    "Évacuation de la haie",
  ]);
});

cas("un lien vers un travail absent du devis : les mots, puis la ligne principale", () => {
  const { lignes } = lignesVendables([
    { id: "p1", libelle: "Taille d'une haie", nature: "haie" },
    { id: "p3", libelle: "Évacuation", nature: "evacuation", accompagneId: "disparu" },
  ]);
  assert.deepEqual(lignes[0].membres, ["Taille d'une haie", "Évacuation"]);
});

console.log(`\n${echecs === 0 ? "✅ Toutes les vérifications passent." : `❌ ${echecs} échec(s).`}`);
process.exit(echecs === 0 ? 0 : 1);
