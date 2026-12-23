import assert from "node:assert/strict";
import { cartesDuComptable } from "../src/lib/cartes-du-comptable";
import { corrigeesAuChoix, dernieresMains, estDansLArrete, memeEtat, type EtatEcrit, type Rectification } from "../src/lib/rectifications";
import { tvaDeLaPeriodeDAchats, type AchatEnBase } from "../src/lib/tva-des-achats";

/**
 * LES RÈGLES D'UNE LIGNE CORRIGÉE APRÈS L'ARRÊT, sans base : qui a corrigé en
 * dernier, où ça s'écrit encore, ce que la carte du patron en dit, et le mois
 * où sa TVA se compte. Leurs portes : `test-rectifications-db` et
 * `test-corriger-chez-la-comptable-db`.
 */
let echecs = 0;
function cas(nom: string, f: () => void) {
  try {
    f();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

console.log("=== Une ligne corrigée après l'arrêt ===\n");

const NOVEMBRE = { du: "2026-11-01", au: "2026-11-30", arreteLe: new Date("2026-12-02T10:00:00Z") };
const MOIS = { novembre: { debut: "2026-11-01", fin: "2026-11-30" }, decembre: { debut: "2026-12-01", fin: "2026-12-31" }, janvier: { debut: "2027-01-01", fin: "2027-01-31" } };

/** Un ticket payé par carte, tel que son dossier l'écrit ; `ttc` et `tva` en centimes. */
const etat = (id: string, ttc: number, tva: number, plus: Partial<EtatEcrit> = {}): EtatEcrit => ({
  ref: "A 001",
  jour: "2026-11-20",
  pieceDate: "2026-11-20",
  libelle: "Payé par carte",
  sens: "sortie",
  tiers: "Garage du Pont",
  cle: "materiaux",
  compte: "601",
  intitule: "Achats",
  ttc,
  ht: ttc - tva,
  tva,
  autoliquidee: 0,
  sansLigne: { paiement: "banque" },
  comptes: [{ compte: "601", lib: "Achats", aux: "", auxLib: "", montant: ttc - tva }],
  caisse: { compte: "531", achat: 0, depot: 0 },
  achat: { id, jour: "2026-11-20" },
  saisi: { categorie: null, tvaLue: null, ticket: { fournisseur: "Garage du Pont", totalTtc: (ttc / 100).toFixed(2), tauxTva: "20.00", tvaTicket: (tva / 100).toFixed(2), tvaDeductible: (tva / 100).toFixed(2), tvaAutoliquidee: null } },
  ...plus,
});
let numero = 0;
const geste = (achatId: string, avant: EtatEcrit | null, apres: EtatEcrit | null, jour: string, plus: Partial<Rectification> = {}): Rectification => ({
  id: String(++numero),
  dossierId: "novembre",
  mouvementId: null,
  achatId,
  avant,
  apres,
  comptable: null,
  ailleursLe: null,
  dansLArrete: false,
  jour,
  saisieLe: new Date(`${jour}T12:00:00Z`),
  ...plus,
});
const enBase = (id: string, ttc: number, tva: number, plus: Partial<AchatEnBase> = {}): AchatEnBase => ({ ...etat(id, ttc, tva).saisi.ticket!, id, dateAchat: "2026-11-20", nature: "materiel", autoliquidation: false, entreLe: new Date("2026-11-20T09:00:00Z"), deletedAt: null, ...plus });
const tva = (achats: AchatEnBase[], gestes: Rectification[], mois: keyof typeof MOIS) => {
  const t = tvaDeLaPeriodeDAchats(achats, gestes, [NOVEMBRE], MOIS[mois]);
  return { deductible: t.deductible, achats: t.achats.map((a) => [a.id, a.tvaDeductible, a.ensuite && [a.ensuite.jour, a.ensuite.retire]]), corrections: t.corrections.map((c) => [c.achatId, c.jour, c.retire, c.parts.map((p) => p.deductible)]) };
};

cas("jamais corrigé, un achat ne se dit pas corrigé", () => {
  assert.deepEqual(tva([enBase("a", 14800, 2467)], [], "novembre"), { deductible: 2467, achats: [["a", "24.67", null]], corrections: [] });
});

cas("corrigé deux fois, en décembre puis en janvier : chaque mois ne reprend que ce qui a changé chez lui", () => {
  const gestes = [geste("a", etat("a", 14800, 2467), etat("a", 4800, 800), "2026-12-23"), geste("a", etat("a", 4800, 800), etat("a", 6000, 1000), "2027-01-05")];
  const achats = [enBase("a", 6000, 1000)];
  assert.deepEqual(tva(achats, gestes, "novembre"), { deductible: 2467, achats: [["a", "24.67", ["2027-01-05", false]]], corrections: [] });
  assert.deepEqual(tva(achats, gestes, "decembre"), { deductible: -1667, achats: [], corrections: [["a", "2026-12-23", false, [-1667]]] });
  assert.deepEqual(tva(achats, gestes, "janvier"), { deductible: 200, achats: [], corrections: [["a", "2027-01-05", false, [200]]] });
});

cas("retiré sans TVA, il se dit retiré ; corrigé puis remis le même mois, plus rien ne bouge", () => {
  assert.deepEqual(tva([enBase("a", 5000, 0, { deletedAt: new Date() })], [geste("a", etat("a", 5000, 0), null, "2026-12-23")], "novembre").achats, [["a", "0.00", ["2026-12-23", true]]]);
  const remis = [geste("a", etat("a", 14800, 2467), etat("a", 4800, 800), "2026-12-23"), geste("a", etat("a", 4800, 800), etat("a", 14800, 2467), "2026-12-24")];
  assert.deepEqual(tva([enBase("a", 14800, 2467)], remis, "novembre").achats, [["a", "24.67", null]]);
  assert.deepEqual(tva([enBase("a", 14800, 2467)], remis, "decembre"), { deductible: 0, achats: [], corrections: [] });
});

cas("passé d'une entrée arrêtée à une autre dans le même geste, il compte une fois ; ajouté après l'arrêt, au jour où il entre", () => {
  const passe = [geste("a", etat("a", 6000, 1000), null, "2026-12-23"), geste("x", null, etat("a", 6000, 1000), "2026-12-23", { mouvementId: "ligne", achatId: null })];
  assert.deepEqual([tva([enBase("a", 6000, 1000)], passe, "novembre").deductible, tva([enBase("a", 6000, 1000)], passe, "decembre").deductible], [1000, 0]);
  const tard = [enBase("b", 6000, 1000, { entreLe: new Date("2026-12-23T09:00:00Z") })];
  assert.deepEqual([tva(tard, [], "novembre").deductible, tva(tard, [], "decembre").achats], [0, [["b", "10.00", null]]]);
});

cas("dans l'arrêté tant que personne n'a rien emporté, et ensuite seulement si la version refaite l'a lue", () => {
  const [sorti, geste] = [new Date("2026-12-10T10:00:00Z"), new Date("2026-12-09T10:00:00Z")];
  assert.equal(estDansLArrete({ sortiLe: null, composeLe: null }, geste), true);
  assert.equal(estDansLArrete({ sortiLe: sorti, composeLe: null }, geste), false);
  assert.equal(estDansLArrete({ sortiLe: sorti, composeLe: sorti }, geste), true);
  assert.equal(estDansLArrete({ sortiLe: sorti, composeLe: geste }, sorti), false);
});

cas("le dernier qui corrige se lit seul, avec ce que l'autre disait avant lui ; remise comme avant, la correction s'efface", () => {
  const elle = geste("a", etat("a", 14800, 2467), etat("a", 4800, 800), "2026-12-20", { comptable: "Claire Martin" });
  const lui = geste("a", etat("a", 4800, 800), etat("a", 6000, 1000), "2026-12-21");
  assert.deepEqual(dernieresMains([lui, elle]).map((m) => [m.comptable, m.avant?.ttc, m.apres?.ttc]), [[null, 4800, 6000]]);
  assert.deepEqual(dernieresMains([elle, { ...lui, apres: etat("a", 4800, 800) }]), []);
  assert.equal(memeEtat(etat("a", 4800, 800), etat("a", 4800, 800, { compte: "6068" })), false);
});

cas("une correction ne se choisit plus une fois le dossier suivant arrêté, ni quand elle est dans l'arrêté", () => {
  const g = geste("a", etat("a", 14800, 2467), etat("a", 4800, 800), "2026-12-23");
  assert.deepEqual([...corrigeesAuChoix([g], NOVEMBRE.arreteLe)], [["novembre:a", { ids: [g.id], ailleurs: false }]]);
  assert.equal(corrigeesAuChoix([g], new Date("2027-01-02T10:00:00Z")).size, 0);
  assert.equal(corrigeesAuChoix([{ ...g, dansLArrete: true }], NOVEMBRE.arreteLe).size, 0);
});

cas("la carte du patron : ses corrections à elle, jamais les siennes, et « ligne » dès qu'une n'a pas de pièce", () => {
  const elle = { comptable: "Claire Martin" };
  const gestes = [geste("a", etat("a", 14800, 2467), etat("a", 4800, 800), "2026-12-20", elle), geste("b", etat("b", 6000, 1000), etat("b", 5000, 833), "2026-12-21")];
  const pieces = new Map([["a", { facture: false, fichier: "photo" as const }]]);
  const [carte] = cartesDuComptable(gestes, NOVEMBRE.arreteLe, pieces);
  assert.equal(carte!.titre, "Claire Martin a corrigé 1 ticket");
  assert.deepEqual(carte!.corrections.map((c) => [c.ligneId, c.titre, c.remise.replace(/\s/g, " ")]), [["a", "Garage du Pont, 20 novembre", "Remis à 148,00 €."]]);
  const deux = [...gestes, geste("c", etat("c", 6000, 1000), etat("c", 5000, 833), "2026-12-22", elle)];
  assert.equal(cartesDuComptable(deux, NOVEMBRE.arreteLe, pieces)[0]!.titre, "Claire Martin a corrigé 2 lignes");
  assert.deepEqual(cartesDuComptable(gestes, new Date("2027-01-02T10:00:00Z"), pieces), []);
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} Une ligne corrigée après l'arrêt — ${echecs} échec(s).`);
process.exitCode = echecs === 0 ? 0 : 1;
