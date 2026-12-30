import assert from "node:assert/strict";
import { baseDuTotal, datesDesPrix, lesPrixDe, prixDesFournisseurs, sansPrixEnMots, sousLePrix, type PieceDuPlan } from "../src/lib/arrosage/prix-du-plan";
import { coutDAchat } from "../src/lib/prix-achat";
import { prixDeLigne, totalDeLaListe } from "../src/lib/arrosage/prix-de-la-liste";

// Quel prix d'achat va à quelle pièce de la liste du plan (`prix-du-plan.ts`) :
// par la référence, jamais par un nom voisin ; l'unité concorde ; les prix d'UN
// fournisseur, celui de la pastille, jamais « le moins cher » (sa règle du
// 20 octobre 2026). La colonne et le total sont ceux de la liste
// (`prix-de-la-liste.ts`), éprouvés ici sur ce qu'on leur donne.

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

const pieces: PieceDuPlan[] = [
  { ref: "RA3504", nom: "Turbine 3504", q: 13, u: "u", reference: "RA3504" },
  { ref: "te-taraude-25-34-25", nom: "Plasson Té 90° taraudé 25×3/4\"×25", q: 14, u: "u", reference: "OPL71402520" },
  { ref: "pe25", nom: "PEHD Ø25", q: 83, u: "ml", reference: null },
];
const fournisseurs = [
  { id: "a", nom: "Aqua Plus" },
  { id: "f", nom: "France Bonhomme" },
];
/** Un prix d'achat chez un assujetti, qui récupère la TVA : il lui coûte son hors taxes. */
const achat = (societeId: string, nom: string, reference: string | null, prixHt: string, unite = "pièce") => ({
  societeId, societeNom: societeId, reference, nom, cout: coutDAchat({ prixHt, tauxTva: "20.00", prixTtc: null }, "assujettie"), unite, releveLe: "2026-10-19",
});
const achats = [
  achat("a", "Turbine Rain Bird", "RA 3504", "12.40"),
  achat("f", "3504", "RA3504", "11.90"),
  achat("a", "pehd ø25", null, "0.80", "m"),
  // Un nom voisin, sans référence : il ne doit PAS prendre le prix du té taraudé.
  achat("a", "Plasson Té 90° 25×25×25", null, "2.10"),
];

test("par référence (espaces et casse mis à part), sinon par nom identique, jamais par un nom voisin", () => {
  const [a] = prixDesFournisseurs(pieces, achats, fournisseurs);
  assert.deepEqual(Object.keys(a.prix).sort(), ["RA3504", "pe25"]);
});

test("les prix d'UN fournisseur, jamais le moins cher des deux", () => {
  const [a, f] = prixDesFournisseurs(pieces, achats, fournisseurs);
  assert.deepEqual(lesPrixDe(a), { RA3504: 12.4, pe25: 0.8 });
  // France Bonhomme vend la turbine moins cher, mais pas le tube : la pastille Aqua Plus garde 12,40.
  assert.deepEqual(lesPrixDe(f), { RA3504: 11.9 });
});

test("sous chaque prix, de qui il vient et la date de son devis", () => {
  assert.equal(sousLePrix("Aqua Plus", "12.40", "u", "2026-10-12"), "Aqua Plus, 12,40 € pièce, devis du 12/10/2026");
  assert.equal(sousLePrix("Aqua Plus", "0.80", "ml", "2026-10-12"), "Aqua Plus, 0,80 € le m, devis du 12/10/2026");
});

test("sous le total, la date de ses prix, la plus ancienne, et qu'ils ont pu changer", () => {
  const vieux = [achat("a", "Turbine", "RA3504", "12.40"), { ...achat("a", "pehd ø25", null, "0.80", "m"), releveLe: "2026-09-02" }];
  const [a, f] = prixDesFournisseurs(pieces, vieux, fournisseurs);
  assert.equal(datesDesPrix(a), "Prix Aqua Plus du 02/09/2026. Ils ont pu changer.");
  assert.equal(datesDesPrix(f), "Aucun prix encore.");
});

test("un prix au mètre ne vaut que pour une longueur, et une couronne n'est pas un mètre", () => {
  const couronne = [achat("a", "PEHD Ø25", null, "45.00", "pièce")];
  assert.deepEqual(lesPrixDe(prixDesFournisseurs(pieces, couronne, fournisseurs)[0]), {});
  const auMetre = [achat("a", "Turbine 3504", "RA3504", "12.00", "m")];
  assert.deepEqual(lesPrixDe(prixDesFournisseurs(pieces, auMetre, fournisseurs)[0]), {});
});

test("un tube vendu « au ml » vaut comme « au m » : c'est le même mètre linéaire", () => {
  // Sa demande du 20 novembre 2026 : « ml » s'ajoute aux unités des pièces, à
  // côté de « m ». Le plan doit retrouver le prix du tube dans les deux cas.
  const enMl = [achat("a", "pehd ø25", null, "0.85", "ml")];
  assert.deepEqual(lesPrixDe(prixDesFournisseurs(pieces, enMl, fournisseurs)[0]), { pe25: 0.85 });
  const turbineEnMl = [achat("a", "Turbine 3504", "RA3504", "12.00", "ml")];
  assert.deepEqual(lesPrixDe(prixDesFournisseurs(pieces, turbineEnMl, fournisseurs)[0]), {});
});

test("la liste le compte : 13 × 12,40 + 83 × 0,80 chez Aqua Plus, la pièce sans prix à part", () => {
  const table = lesPrixDe(prixDesFournisseurs(pieces, achats, fournisseurs)[0]);
  const groupes = [{ titre: "Réseau 1", lignes: Object.fromEntries(pieces.map((p) => [p.ref, { nom: p.nom, q: p.q, u: p.u }])), retirees: {}, barrees: {} }];
  const t = totalDeLaListe(groupes, table);
  assert.equal(t.total, 227.6);
  assert.equal(t.sansPrix, 1);
  assert.equal(prixDeLigne("RA3504", groupes[0].lignes.RA3504, table), 161.2);
});

// Ses demandes du 28 décembre 2026 : « il faut noter prendre le prix ttc lappli
// prend le prix ht » ; puis « La À » : en franchise, un prix sans TVA connue ne
// chiffre rien, et le dit.
test("en franchise, le plan compte ce qu'il paie : TVA comprise, et un prix sans TVA ne compte pas", () => {
  const enFranchise = (prixHt: string, tauxTva: string | null) => coutDAchat({ prixHt, tauxTva, prixTtc: null }, "franchise");
  const sesAchats = [
    { ...achat("a", "Turbine Rain Bird", "RA 3504", "12.40"), cout: enFranchise("12.40", "20.00") },
    { ...achat("a", "pehd ø25", null, "0.80", "m"), cout: enFranchise("0.80", null) },
  ];
  const [a] = prixDesFournisseurs(pieces, sesAchats, fournisseurs);
  assert.deepEqual(lesPrixDe(a), { RA3504: 14.88 });
  assert.equal(baseDuTotal(a), "Total indicatif, TVA comprise");
  assert.equal(sansPrixEnMots("Aqua Plus", a.prix.pe25), "TVA à donner chez Aqua Plus");
  assert.equal(sansPrixEnMots("Aqua Plus", a.prix["te-taraude-25-34-25"]), "pas de prix chez Aqua Plus");
  const groupes = [{ titre: "Réseau 1", lignes: Object.fromEntries(pieces.map((p) => [p.ref, { nom: p.nom, q: p.q, u: p.u }])), retirees: {}, barrees: {} }];
  const t = totalDeLaListe(groupes, lesPrixDe(a));
  assert.equal(t.total, 193.44);
  assert.equal(t.sansPrix, 2);
});

test("assujetti, ou sans prix : le total reste hors taxes", () => {
  assert.equal(baseDuTotal(prixDesFournisseurs(pieces, achats, fournisseurs)[0]), "Total indicatif, hors taxes");
  assert.equal(baseDuTotal(undefined), "Total indicatif, hors taxes");
});

test("sans aucun prix d'achat, aucun prix : jamais un prix inventé", () => {
  assert.deepEqual(prixDesFournisseurs(pieces, [], fournisseurs).map(lesPrixDe), [{}, {}]);
});

console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
if (failed > 0) process.exit(1);
