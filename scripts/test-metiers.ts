import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { AUTRE_METIER, FAMILLES, METIERS, METIERS_DU_JARDIN, metierEnBase } from "../src/lib/metiers";

// LES MÉTIERS DU BANDEAU, sans base et sans navigateur — sa réponse du
// 27 décembre 2026 : « tu mets tous les autres métiers artisans. Tu les nommes
// tous. »
//
// **Ce que la liste promet se vérifie contre sa source** : chaque code NAFA
// qu'un métier porte existe dans la nomenclature (`scripts/fixtures/nafa-rev2.csv`,
// data.gouv.fr, mis en ligne le 24 octobre 2022). Un métier sans code, un code
// inventé ou un nom écrit deux fois font rougir la suite. Le nombre de
// métiers est celui de la planche qu'il a fait coder (235 lignes) : en ajouter
// ou en retirer est un choix, qui se fait ici en connaissance de cause.

let echecs = 0;
function essai(nom: string, f: () => void) {
  try {
    f();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : e}`);
  }
}

/** Les codes de la NAFA rév. 2 : la deuxième colonne, guillemets compris. */
function codesDeLaNafa(): Set<string> {
  const texte = readFileSync(path.join(__dirname, "fixtures", "nafa-rev2.csv"), "utf8");
  const codes = new Set<string>();
  for (const ligne of texte.split(/\r?\n/).slice(1)) {
    if (!ligne.trim()) continue;
    const code = ligne.split(",")[1];
    assert.match(code, /^\d\d\.\d\d[A-Z]-[A-Z]$/, `ligne illisible dans la NAFA : ${ligne}`);
    codes.add(code);
  }
  return codes;
}

console.log("La liste, contre la NAFA");
const NAFA = codesDeLaNafa();
essai("la NAFA se lit : 490 activités", () => {
  assert.equal(NAFA.size, 490);
});
essai("chaque métier porte au moins un code, et chaque code est dans la NAFA", () => {
  for (const f of FAMILLES)
    for (const [nom, ...codes] of f.metiers) {
      assert.ok(codes.length > 0, `${nom} ne porte aucun code`);
      for (const code of codes) assert.ok(NAFA.has(code), `${nom} : ${code} n'est pas dans la NAFA`);
    }
});
essai("aucun nom deux fois, jardin compris", () => {
  const vus = new Set<string>();
  for (const nom of METIERS) {
    assert.ok(!vus.has(nom), `${nom} est écrit deux fois`);
    vus.add(nom);
  }
});
essai("235 choix : les trois du jardin, 231 métiers nommés, puis « Autre métier »", () => {
  assert.equal(METIERS.length, 235);
  assert.deepEqual(METIERS.slice(0, 3), ["Paysagiste", "Élagueur", "Jardinier"]);
  assert.deepEqual([...METIERS_DU_JARDIN], ["Paysagiste", "Élagueur", "Jardinier"]);
  assert.equal(METIERS[METIERS.length - 1], AUTRE_METIER);
  assert.deepEqual(
    FAMILLES.map((f) => [f.famille, f.metiers.length]),
    [
      ["Alimentation", 29],
      ["Bâtiment", 46],
      ["Fabrication", 110],
      ["Services", 46],
    ]
  );
});
essai("dans chaque famille, l'ordre de l'alphabet, accents compris", () => {
  for (const f of FAMILLES) {
    const noms = f.metiers.map(([nom]) => nom);
    assert.deepEqual(noms, [...noms].sort((a, b) => a.localeCompare(b, "fr")), f.famille);
  }
});
essai("ce que la liste couvre de la NAFA se compte, et ne baisse pas sans qu'on le voie", () => {
  const couverts = new Set(FAMILLES.flatMap((f) => f.metiers.flatMap(([, ...codes]) => codes)));
  console.log(`    ${couverts.size} activités sur ${NAFA.size} portent un nom ; les autres vont sous « ${AUTRE_METIER} »`);
  assert.equal(couverts.size, 376);
});

console.log("Ce qui s'écrit en base (`metierEnBase`)");
essai("un métier de la liste s'écrit tel quel, débarrassé de ses blancs", () => {
  assert.equal(metierEnBase("Élagueur"), "Élagueur");
  assert.equal(metierEnBase("  Plombier "), "Plombier");
  assert.equal(metierEnBase(AUTRE_METIER), AUTRE_METIER);
  for (const nom of METIERS) assert.equal(metierEnBase(nom), nom);
});
essai("rien de choisi : `null`, jamais une chaîne vide en base", () => {
  assert.equal(metierEnBase(""), null);
  assert.equal(metierEnBase("   "), null);
  assert.equal(metierEnBase(null), null);
  assert.equal(metierEnBase(undefined), null);
});
essai("un nom que la liste ignore se refuse, même à une majuscule près", () => {
  assert.equal(metierEnBase("Astronaute"), undefined);
  assert.equal(metierEnBase("paysagiste"), undefined);
  assert.equal(metierEnBase("Jardinier paysagiste"), undefined);
});

if (echecs > 0) {
  console.error(`\n❌ ${echecs} échec(s).`);
  process.exit(1);
}
console.log("\n✓ Les métiers du bandeau tiennent.");
