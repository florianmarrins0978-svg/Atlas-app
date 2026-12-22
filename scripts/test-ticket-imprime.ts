import assert from "node:assert/strict";
import { LIGNES_MAX, ligneDuTotal, lignesImprimees, montantEcrit, montantImprime } from "../src/lib/ticket-imprime";

// POUR MON COMPTABLE, LOT 5 — le ticket recopié ligne par ligne. Les lignes
// viennent de son vrai ticket Intermarché du 22 octobre 2026.

let passed = 0;
let failed = 0;
function test(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

const INTERMARCHE = [
  { g: "SAS MAFICAL", d: null },
  { g: "REAL THAI LAIT COCO", d: "1,66 EUR A" },
  { g: "REAL THAI LAIT COCO", d: "1,66 EUR A" },
  { g: "REAL THAI LAIT COCO", d: "1,66 EUR A" },
  { g: "MONTANT DU", d: "30,12 EUR" },
  { g: "ESPECES", d: "50,00 EUR" },
  { g: "TOTAL ELIGIBLE TRD", d: "30,12 EUR" },
  { g: "A RENDRE", d: "19,88 EUR" },
];

test("chaque ligne reste, même les doublons : rien ne se regroupe", () => {
  const l = lignesImprimees(INTERMARCHE);
  assert.ok(l);
  assert.equal(l.length, 8);
  assert.equal(l.filter((x) => x.gauche === "REAL THAI LAIT COCO").length, 3);
});

test("une ligne d'un seul tenant, ou rendue par le formulaire, se lit aussi", () => {
  assert.deepEqual(lignesImprimees(["Merci de votre visite", { gauche: "TOTAL", droite: "12,00" }]), [
    { gauche: "Merci de votre visite", droite: null },
    { gauche: "TOTAL", droite: "12,00" },
  ]);
});

test("ce qui n'est pas une liste de lignes ne rend rien", () => {
  assert.equal(lignesImprimees(null), null);
  assert.equal(lignesImprimees("TOTAL 12,00"), null);
  assert.equal(lignesImprimees([]), null);
  assert.equal(lignesImprimees([{ g: " ", d: "null" }, 42]), null);
});

test("un papier de dix pages garde toutes ses lignes ; au-delà c'est borné, et une ligne trop longue coupée", () => {
  const l = lignesImprimees(Array.from({ length: LIGNES_MAX + 100 }, (_, i) => `ligne ${i}`));
  assert.equal(l?.length, LIGNES_MAX);
  assert.equal(lignesImprimees(["x".repeat(300)])?.[0].gauche.length, 80);
  assert.deepEqual(lignesImprimees(["A\nB\u0007C"]), [{ gauche: "A B C", droite: null }]);
});

test("les montants écrits se lisent au centime", () => {
  assert.equal(montantEcrit("30,12 EUR"), 3012);
  assert.equal(montantEcrit("18,90 €"), 1890);
  assert.equal(montantEcrit("1 194,00"), 119400);
  assert.equal(montantEcrit("-19,88 EUR"), -1988);
  assert.equal(montantEcrit("0,675 kg"), null);
  assert.equal(montantEcrit("TOTAL"), null);
});

// Un « non » fait refuser la lecture entière : chaque façon d'imprimer un total compte.
test("un total est reconnu de toutes les façons dont une caisse l'imprime, et un autre montant ne passe pas pour lui", () => {
  const imprime = (texte: string, montant: number) => montantImprime([{ gauche: "TOTAL", droite: null }, { gauche: texte, droite: null }], montant) && montantImprime([{ gauche: "", droite: texte }], montant);
  const oui: [string, number][] = [["45,30 EUR", 45.3], ["€45.30", 45.3], ["45.3", 45.3], ["45€30", 45.3], ["45 , 30", 45.3], ["45 €", 45], ["CB 45", 45], ["45,00", 45], ["1 234,50 €", 1234.5], ["1'234.50", 1234.5], ["1.234,50", 1234.5], ["1,234.50", 1234.5], ["1234,50", 1234.5], ["12 345 678,90", 12345678.9], ["HT 913,75 TTC 1 096,50 €", 1096.5], ["0,99", 0.99]];
  for (const [texte, montant] of oui) assert.ok(imprime(texte, montant), `« ${texte} » porte ${montant}`);
  const non: [string, number][] = [["145,30", 45.3], ["45,31", 45.3], ["45,305", 45.3], ["45,30", 45], ["450", 45], ["12,45", 45], ["1 234,50", 1234.51], ["", 45], ["TOTAL", 45]];
  for (const [texte, montant] of non) assert.ok(!imprime(texte, montant), `« ${texte} » ne porte pas ${montant}`);
});

test("la ligne du total est celle qui le DIT, pas la première qui tombe juste", () => {
  const l = lignesImprimees([{ g: "SOUS-TOTAL", d: "18,90" }, { g: "Montant payé", d: "18,90 €" }])!;
  assert.equal(ligneDuTotal(l, 18.9), 1);
  assert.equal(ligneDuTotal(lignesImprimees(INTERMARCHE)!, 30.12), 4);
});

test("sans total, ou sans ligne qui tombe juste, rien ne se surligne", () => {
  const l = lignesImprimees(INTERMARCHE)!;
  assert.equal(ligneDuTotal(l, null), -1);
  assert.equal(ligneDuTotal(l, 99.99), -1);
});

console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
if (failed > 0) process.exit(1);
