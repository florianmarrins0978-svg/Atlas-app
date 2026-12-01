import assert from "node:assert/strict";
import {
  JOURS_APRES_MISE_EN_DEMEURE,
  aMettreEnDemeure,
  coupePourImpaye,
  courrielDeMiseEnDemeure,
  dateDeCoupure,
} from "../src/lib/impaye";
import { enLectureSeule, etatDeLAcces, phraseLectureSeule, texteDuRuban } from "../src/lib/abonnements";

/**
 * L'IMPAYÉ : MISE EN DEMEURE, PUIS QUINZE JOURS (CGU version 5, articles 12 et
 * 14.5 ; contre-audit du 30 novembre 2026).
 *
 * Avant ce lot, un impayé n'avait aucun effet dans l'appli, et le prestataire
 * coupait seul, au jour que fixait son tableau de bord. Ce contrôle tient :
 *   · aucune coupure sans mise en demeure partie ;
 *   · la coupure quinze jours PLEINS après elle, pas une minute avant ;
 *   · la lecture seule, par la porte unique (`enLectureSeule`), sans rien supprimer ;
 *   · l'e-mail dit la somme et la date limite, en phrases.
 */
let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : String(e)}`);
  }
}

const MISE = new Date("2026-12-01T09:00:00Z");
const jours = (n: number) => new Date(MISE.getTime() + n * 86_400_000);

console.log("\n=== L'impayé, la mise en demeure et les quinze jours ===\n");

cas("le délai est celui des conditions : quinze jours", () => {
  assert.equal(JOURS_APRES_MISE_EN_DEMEURE, 15);
  assert.equal((dateDeCoupure(MISE).getTime() - MISE.getTime()) / 86_400_000, 15);
});

cas("sans mise en demeure partie, jamais de coupure, même un mois plus tard", () => {
  assert.equal(coupePourImpaye({ statut: "impaye", miseEnDemeureLe: null }, jours(40)), false);
  assert.equal(enLectureSeule({ statut: "impaye", periodeFin: null, miseEnDemeureLe: null }, jours(40)), false);
});

cas("mis en demeure : ouvert jusqu'au quinzième jour, coupé à partir de là", () => {
  const a = { statut: "impaye", miseEnDemeureLe: MISE };
  assert.equal(coupePourImpaye(a, new Date(dateDeCoupure(MISE).getTime() - 1000)), false);
  assert.equal(coupePourImpaye(a, dateDeCoupure(MISE)), true);
});

cas("la coupure passe par la lecture seule, la porte unique de chaque écriture", () => {
  const a = { statut: "impaye" as const, periodeFin: null, miseEnDemeureLe: MISE };
  assert.equal(enLectureSeule(a, jours(14)), false);
  assert.equal(enLectureSeule(a, jours(16)), true);
  assert.equal(etatDeLAcces(a, jours(16))?.statut, "impaye");
  assert.match(texteDuRuban(etatDeLAcces(a, jours(16))!), /lecture seule/);
  assert.match(phraseLectureSeule(etatDeLAcces(a, jours(16))) ?? "", /paiement/);
});

cas("payé de nouveau : le statut n'est plus impayé, rien n'est coupé", () => {
  assert.equal(coupePourImpaye({ statut: "actif", miseEnDemeureLe: MISE }, jours(30)), false);
  assert.equal(enLectureSeule({ statut: "actif", periodeFin: jours(30), miseEnDemeureLe: MISE }, jours(16)), false);
});

cas("seul un impayé pas encore mis en demeure reçoit l'e-mail, une seule fois", () => {
  assert.equal(aMettreEnDemeure({ statut: "impaye", miseEnDemeureLe: null }), true);
  assert.equal(aMettreEnDemeure({ statut: "impaye", miseEnDemeureLe: MISE }), false);
  assert.equal(aMettreEnDemeure({ statut: "actif", miseEnDemeureLe: null }), false);
  assert.equal(aMettreEnDemeure(null), false);
});

cas("l'e-mail dit la somme due et la date limite, à l'heure de Paris", () => {
  const c = courrielDeMiseEnDemeure({ montantTtc: 70.8, miseEnDemeureLe: new Date("2026-12-01T23:30:00Z") });
  assert.match(c.texte, /70,80/);
  assert.match(c.texte, /mise en demeure/);
  assert.match(c.texte, /17 décembre 2026/, "le 1er à 23 h 30 UTC est le 2 à Paris : limite le 17");
  assert.match(c.texte, /Aucune donnée ne sera supprimée/);
  assert.doesNotMatch(c.objet + c.texte, /[—–·]/, "ni tiret ni point médian");
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} ${echecs} échec(s)`);
if (echecs > 0) process.exit(1);
