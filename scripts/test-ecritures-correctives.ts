import assert from "node:assert/strict";
import { attendSaFacture, correctionsDuDossier, especesEncoreEnCaisse, libelleDeLaCorrection, sortiesDeCaisse, type Correction } from "../src/lib/ecritures-correctives";
import { ecrituresDuDossier, ecrituresEquilibrees, type ComptesDuDossier, type EntreeDuFec } from "../src/lib/fec-import";
import type { FenetreDuDossier } from "../src/lib/pour-mon-comptable";

// Ce que cette suite fixe, sans base : la décision du 15 décembre 2026. Un
// règlement retiré après l'arrêt du dossier qui l'a rangé s'annule au dossier
// suivant, au jour du retrait. Les écritures doivent tomber juste, dans le bon
// dossier, et la caisse de ce dossier doit repartir de ce qu'elle a vraiment.
// La suite base (`test-dossiers-comptables-db.ts`) joue le geste entier.

let reussis = 0;
let echoues = 0;
function test(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
    reussis++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    echoues++;
  }
}

const ARRET_OCTOBRE = new Date("2026-11-03T10:00:00Z");
// Novembre, dont octobre a été arrêté le 3 novembre.
const NOVEMBRE: FenetreDuDossier = { du: "2026-11-01", au: "2026-11-30", debut: "2026-10-01", apres: ARRET_OCTOBRE, jusqua: null };
const COMPTES: ComptesDuDossier = { clients: "411", fournisseurs: "401", banque: "512", caisse: "530", ventes: "706", tvaCollectee: "44571", tvaEnAttente: "44574", tvaDeductible: "44566", tvaAutoliquidee: "4452", attente: "471" };

const correction = (c: Partial<Correction> & Pick<Correction, "genre">): Correction => ({
  jour: "2026-11-10",
  saisieLe: new Date("2026-11-10T09:00:00Z"),
  facture: "F-2026-012",
  client: "Mme Rendu",
  montant: 6000,
  tva: 1000,
  jourDOrigine: "2026-10-20",
  saisieDOrigine: new Date("2026-10-20T09:00:00Z"),
  cleVirement: c.genre === "especes-annulees" ? null : "VIR-1",
  ...c,
});

const entree = (corrections: Correction[], autour: Partial<EntreeDuFec> = {}): EntreeDuFec => ({
  du: NOVEMBRE.du,
  au: NOVEMBRE.au,
  exigibilite: "encaissements",
  franchise: false,
  comptes: COMPTES,
  ventes: [],
  lignes: [],
  especes: [],
  corrections,
  ...autour,
});

test("chaque genre dit ce qu'il corrige, et de quand", () => {
  assert.equal(libelleDeLaCorrection(correction({ genre: "especes-annulees" })), "Annulation du règlement en espèces du 20/10/2026, Mme Rendu");
  assert.equal(libelleDeLaCorrection(correction({ genre: "virement-retire" })), "Virement du 20/10/2026 retiré de la facture F-2026-012, Mme Rendu");
  assert.equal(libelleDeLaCorrection(correction({ genre: "virement-note" })), "Virement du 20/10/2026 noté sur la facture F-2026-012, Mme Rendu");
});

test("une correction entre au dossier où elle est saisie, comme toute saisie", () => {
  const novembre = correction({ genre: "especes-annulees" });
  const decembre = correction({ genre: "especes-annulees", jour: "2026-12-02", saisieLe: new Date("2026-12-02T09:00:00Z") });
  assert.deepEqual(correctionsDuDossier([novembre, decembre], NOVEMBRE), [novembre]);
  // Novembre arrêté le 30 à midi : ce qui vient après n'y entre plus.
  const arrete: FenetreDuDossier = { ...NOVEMBRE, jusqua: new Date("2026-11-30T12:00:00Z") };
  const tard = correction({ genre: "especes-annulees", jour: "2026-11-30", saisieLe: new Date("2026-11-30T15:00:00Z") });
  assert.deepEqual(correctionsDuDossier([tard], arrete), []);
});

test("la caisse du dossier reprend les espèces rangées avant lui et annulées pendant ou après lui", () => {
  const pendant = correction({ genre: "especes-annulees", montant: 5000 });
  const apres = correction({ genre: "especes-annulees", montant: 700, jour: "2026-12-05", saisieLe: new Date("2026-12-05T09:00:00Z") });
  // Rangées en octobre et annulées en octobre : elles ne sont plus en caisse.
  const dejaAnnulees = correction({ genre: "especes-annulees", montant: 300, jour: "2026-10-25", saisieLe: new Date("2026-10-25T09:00:00Z") });
  // Reçues en novembre : elles sont du dossier, pas d'avant lui.
  const recuesPendant = correction({ genre: "especes-annulees", montant: 900, jourDOrigine: "2026-11-05", saisieDOrigine: new Date("2026-11-05T09:00:00Z") });
  // Un virement n'a jamais été en caisse.
  const virement = correction({ genre: "virement-retire", montant: 40000 });
  assert.equal(especesEncoreEnCaisse([pendant, apres, dejaAnnulees, recuesPendant, virement], NOVEMBRE), 5700);
});

test("seules les espèces annulées sortent de la caisse, au jour de l'annulation", () => {
  const sorties = sortiesDeCaisse([correction({ genre: "especes-annulees", montant: 5000 }), correction({ genre: "virement-retire" })]);
  assert.deepEqual(sorties, [{ jour: "2026-11-10", montant: -5000 }]);
});

test("un virement n'attend sa facture que tant qu'il a été retiré plus souvent que noté", () => {
  const retire = correction({ genre: "virement-retire" });
  const note = correction({ genre: "virement-note" });
  assert.equal(attendSaFacture([], "VIR-1"), false);
  assert.equal(attendSaFacture([retire], "VIR-1"), true);
  assert.equal(attendSaFacture([retire, note], "VIR-1"), false);
  assert.equal(attendSaFacture([retire, note, retire], "VIR-1"), true);
  assert.equal(attendSaFacture([retire], "VIR-2"), false);
});

test("des espèces annulées : la caisse les rend, le client les redoit, la TVA repasse en attente", () => {
  const ecr = ecrituresDuDossier(entree([correction({ genre: "especes-annulees" })]));
  assert.deepEqual(
    ecr.map((x) => [x.journal, x.date, x.compte, x.aux, x.debit, x.credit]),
    [
      ["CA", "2026-11-10", "411", ecr[0].aux, 6000, 0],
      ["CA", "2026-11-10", "530", "", 0, 6000],
      ["CA", "2026-11-10", "44571", "", 1000, 0],
      ["CA", "2026-11-10", "44574", "", 0, 1000],
    ]
  );
  assert.notEqual(ecr[0].aux, "");
  assert.ok(ecr.every((x) => x.lettre === ""), "une correction ne se lettre pas : la vente est dans un autre fichier");
  assert.deepEqual(ecrituresEquilibrees(ecr).desequilibrees, []);
});

test("un virement retiré passe au compte d'attente, et revient au client de la facture qu'il paie", () => {
  const retire = correction({ genre: "virement-retire", montant: 50000, tva: 8333 });
  const note = correction({ genre: "virement-note", montant: 50000, tva: 8333, facture: "F-2026-013", client: "M. Juste" });
  const ecr = ecrituresDuDossier(entree([retire, note]));
  assert.ok(ecr.every((x) => x.journal === "OD"));
  const solde = (compte: string, aux?: string) => ecr.filter((x) => x.compte === compte && (aux === undefined || x.auxLib === aux)).reduce((s, x) => s + x.debit - x.credit, 0);
  assert.equal(solde("471"), 0, "le compte d'attente se vide une fois le virement noté");
  assert.equal(solde("411", "Mme Rendu"), 50000);
  assert.equal(solde("411", "M. Juste"), -50000);
  assert.equal(solde("44571"), 0);
  assert.equal(solde("44574"), 0);
  assert.equal(ecr.find((x) => x.compte === "471")?.compteLib, "Compte d'attente");
  assert.deepEqual(ecrituresEquilibrees(ecr).desequilibrees, []);
});

test("aux débits, ou en franchise, la correction ne touche pas la TVA", () => {
  for (const autour of [{ exigibilite: "debits" as const }, { franchise: true }]) {
    const ecr = ecrituresDuDossier(entree([correction({ genre: "especes-annulees" }), correction({ genre: "virement-retire" })], autour));
    assert.deepEqual(
      ecr.filter((x) => x.compte.startsWith("445")),
      [],
      JSON.stringify(autour)
    );
    assert.deepEqual(ecrituresEquilibrees(ecr).desequilibrees, []);
  }
});

console.log(`\n${reussis} réussi(s), ${echoues} échoué(s)`);
if (echoues > 0) process.exit(1);
