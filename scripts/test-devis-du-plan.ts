import assert from "node:assert/strict";
import { messageDuComplement, montageDuDevis, reconnaitreLeDevis } from "../src/lib/arrosage/devis-du-plan";

// L'import d'un devis fournisseur dans l'outil d'arrosage (`devis-du-plan.ts`) :
// reconnu par la référence, jamais par un nom voisin ; la nourrice validée au
// nombre de voies des électrovannes ; ce qui manque se dit.

let passed = 0;
let failed = 0;
function test(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}\n   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

const lu = (designation: string, reference: string | null, quantite: string | null, unite = "pièce") => ({ designation, reference, quantite, unite, prixHt: "1.00", tauxTva: null });

test("par référence, sinon une ligne « pas dans le catalogue », jamais devinée", () => {
  const r = reconnaitreLeDevis([
    lu("Electrovanne 100DV MM 9V", "REV100DVM9V", "2"),
    lu("Électrovanne 100 DV FF", "REV 100DV9V", "1"),
    lu("Turbine", "RA3504", "13"),
    lu("Participation aux frais de port", null, "1"),
    lu("Turbine sans quantité", "RA3504", null),
  ]);
  assert.deepEqual(r.connues.map((c) => [c.cle, c.q]), [["electrovanne-100dv", 2], ["electrovanne-100dv-ff", 1], ["RA3504", 13]]);
  assert.deepEqual(r.inconnues.map((i) => i.lu), ["Participation aux frais de port", "Turbine sans quantité, RA3504"]);
});

test("un tube lu « au m » ou « au ml » se compte en mètres, jamais en pièces", () => {
  // Sa demande du 20 novembre 2026 : « ml » s'ajoute à « m » dans les unités des
  // pièces. Un tube lu au ml ne doit pas devenir des pièces qu'on compte.
  // Le nom que Cause écrit au fournisseur, sans marque depuis sa réponse du 22 novembre 2026.
  const r = reconnaitreLeDevis([lu("PEBD rigide Ø16 (tube de reprise)", null, "50", "m"), lu("tube P.E.B.D. Ø 16mm 6,3 bars (12 x 16)", "UPE1116", "20", "ml")]);
  assert.deepEqual(r.connues.map((c) => [c.cle, c.q, c.u]), [["pebd16", 50, "ml"], ["UPE1116", 20, "ml"]]);
});

test("trois électrovannes dont une FF : la nourrice 3 voies, dont 1 en goutte-à-goutte", () => {
  const { connues } = reconnaitreLeDevis([lu("EV", "REV100DVM9V", "2"), lu("EV FF", "REV100DV9V", "1")]);
  const m = montageDuDevis(connues, false);
  assert.equal(m.titre, "La nourrice 3 voies");
  assert.equal(m.phrase, "3 électrovannes sur le devis, donc 3 réseaux, dont 1 en goutte-à-goutte.");
  assert.equal(m.nourrices.length, 1, "la nourrice validée doit se composer");
  // Le devis n'apporte que les électrovannes : tout le reste de la fiche manque, et se grise.
  assert.ok(m.manque.some((x) => x.cle === "union" && x.q === 4));
  assert.ok(!m.manque.some((x) => x.cle === "electrovanne-100dv"));
  assert.ok(m.nourrices[0].absentes.size > 0);
  const complete = montageDuDevis(connues, true);
  assert.equal(complete.nourrices[0].absentes.size, 0, "ce qui manque ajouté, rien ne reste gris");
});

test("sept électrovannes dont deux FF : deux nourrices de 4 et 3 voies, le goutte-à-goutte sur la seconde", () => {
  // Au-delà de six voies, deux nourrices (sa règle du 23 novembre 2026). Le montage d'un devis
  // n'en composait qu'une : sept électrovannes n'en montraient aucune, et rien ne manquait.
  const { connues } = reconnaitreLeDevis([lu("EV", "REV100DVM9V", "5"), lu("EV FF", "REV100DV9V", "2")]);
  const m = montageDuDevis(connues, false);
  assert.equal(m.titre, "Deux nourrices, 4 et 3 voies");
  assert.equal(m.nourrices.length, 2, "deux nourrices doivent se composer");
  assert.deepEqual(m.nourrices.map((x) => [x.voies, x.goutte]), [[4, 0], [3, 2]]);
  // Ce qui manque se compte sur les deux fiches : deux regards, deux programmateurs.
  assert.ok(m.manque.some((x) => /^regard/.test(x.cle) && x.q >= 1), "les regards manquent");
  assert.ok(!m.manque.some((x) => x.cle === "electrovanne-100dv" || x.cle === "electrovanne-100dv-ff"), "les électrovannes du devis ne manquent pas");
  assert.ok(m.nourrices.every((x) => x.absentes.size > 0), "chaque nourrice grise ce que le devis n'apporte pas");
  const complete = montageDuDevis(connues, true);
  assert.ok(complete.nourrices.every((x) => x.absentes.size === 0), "ce qui manque ajouté, rien ne reste gris sur aucune des deux");
  assert.ok(complete.bac.every((b) => !b.absente));
});

test("treize électrovannes : rien ne se compose, et la phrase le dit", () => {
  const { connues } = reconnaitreLeDevis([lu("EV", "REV100DVM9V", "13")]);
  const m = montageDuDevis(connues, false);
  assert.equal(m.nourrices.length, 0);
  assert.equal(m.manque.length, 0);
});

test("le message au fournisseur dit ce qui manque, marque devant, référence derrière", () => {
  const msg = messageDuComplement([{ cle: "union", nom: "Manchon union 1\" FF", q: 4 }], [{ ref: "RA3504", nom: "Turbine 3504", q: 1 }]);
  assert.match(msg, /^Bonjour,\n\nEn complément de votre devis, merci de m’ajouter :\n\n4x Dura Manchon union 1" FF, réf\. ODU329010\n1x Turbine 3504, réf\. RA3504\n\nMerci\.$/);
});

console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
if (failed > 0) process.exit(1);
