import assert from "node:assert/strict";
import { questionsDesVirements, virementsParFacture, type VirementAQuestionner } from "../src/lib/virement-en-mots";
import { accordEnMots, PREVENIR_JOURS_AVANT } from "../src/lib/accord-bancaire";
import type { AcompteARapprocher, CiblesDuVirement, FactureARapprocher } from "../src/lib/rapprochement-bancaire";

// Un virement reçu mis en mots, pour l'accueil ET pour Ma TVA — ses choix du
// 23 octobre 2026. Une seule mise en mots pour les deux écrans : c'est ce qui
// fait qu'ils disent la même chose du même virement.
//
// Ni point médian ni tiret dans ce qui s'affiche (sa règle du 22 septembre) :
// un contrôle le vérifie sur chaque phrase rendue.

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

const LALA: FactureARapprocher = { id: "f28", numero: "F2026-000028", clientNom: "Lala", reste: "120.00", dateEmission: "2026-10-20" };
const MARTINS: FactureARapprocher = { id: "f25", numero: "F2026-000025", clientNom: "Martins", reste: "120.00", dateEmission: "2026-10-08" };
const FRED: FactureARapprocher = { id: "f20", numero: "F2026-000020", clientNom: "Frédéric Durand", reste: "780.00", dateEmission: "2026-09-27" };
/** Les factures parties seules : ce que la banque reconnaissait avant l'acompte du devis. */
const f = (factures: FactureARapprocher[], acomptes: AcompteARapprocher[] = []): CiblesDuVirement => ({ factures, acomptes });
const v = (id: string, libelle: string, montant: string, etat: VirementAQuestionner["etat"] = "nouveau", payeur: string | null = null): VirementAQuestionner => ({
  id,
  date: "2026-10-21",
  montant,
  payeur,
  libelle,
  etat,
});

function sansTypographieDeRapport(texte: string) {
  assert.ok(!/[·—]/.test(texte), `« ${texte} » porte un point médian ou un tiret`);
}

test("le numéro écrit sur le virement : la question le dit, et nomme la facture", () => {
  const [q] = questionsDesVirements([v("v1", "VIR F2026-000028", "120.00")], f([LALA, MARTINS]));
  assert.equal(q.raison, "Le numéro de la facture est écrit sur le virement.");
  assert.equal(q.question, "C'est la facture F2026-000028 ?");
  assert.equal(q.oui, "Oui");
  assert.deepEqual(q.choix.map((c) => c.id), ["f28"]);
  assert.equal(q.qui, "Sans nom");
  for (const t of [q.raison, q.question, q.quandEtLibelle]) sansTypographieDeRapport(t);
});

test("un acompte : « Oui, une partie », et ce que la facture attend encore", () => {
  const [q] = questionsDesVirements([v("v1", "VIR F2026000020 ACOMPTE", "400.00")], f([FRED]));
  assert.equal(q.oui, "Oui, une partie");
  assert.match(q.question, /^Une partie de la facture F2026-000020, qui attend 780,00/);
});

test("deux factures du même montant : la liste des deux", () => {
  const [q] = questionsDesVirements([v("v1", "VIREMENT SEPA RECU", "120.00")], f([LALA, MARTINS]));
  assert.equal(q.genre, "plusieurs");
  assert.equal(q.choix.length, 2);
  assert.match(q.question, /^2 factures font 120,00/);
});

test("un virement sans facture possible ne devient PAS une question", () => {
  // Son salaire et la MSA arrivent aussi sur le compte : une carte pour chacun
  // noierait les vrais paiements.
  assert.equal(questionsDesVirements([v("v1", "VIR SALAIRE SEPTEMBRE", "1650.00")], f([LALA])).length, 0);
});

test("un virement déjà répondu, oui ou non, ne redevient pas une question", () => {
  assert.equal(questionsDesVirements([v("v1", "VIR F2026-000028", "120.00", "confirme")], f([LALA])).length, 0);
  assert.equal(questionsDesVirements([v("v1", "VIR F2026-000028", "120.00", "ecarte")], f([LALA])).length, 0);
});

// **Sa B du 28 octobre 2026** (`appli/banque-numero-et-termines.html`, « A ou
// B, dans Terminés ») : la ligne garde « J'ai reçu le paiement » et « J'ai reçu
// une partie », déjà remplis avec la date et le montant de la banque. Plus de
// question à cet endroit : ce qu'il faut à l'écran, c'est ce que la banque a vu.
test("Ma TVA : la ligne porte ce que la banque a vu, le jour et le montant reçus", () => {
  const qs = questionsDesVirements([v("v1", "VIR F2026-000028", "120.00", "nouveau", "M LALA")], f([LALA]));
  const parFacture = virementsParFacture(qs);
  assert.match(parFacture.f28?.vu ?? "", /^Vu sur votre banque le 21 octobre, VIR F2026-000028, 120,00/);
  assert.equal(parFacture.f28?.jour, "2026-10-21");
  assert.equal(parFacture.f28?.montantRecu, "120.00");
  assert.equal(parFacture.f28?.enUneFois, true, "le virement paie la facture : « J'ai reçu le paiement » doit le ranger");
  sansTypographieDeRapport(parFacture.f28?.vu ?? "");
});

test("Ma TVA : un virement qui n'en paie qu'une partie ne se range pas d'un appui", () => {
  const parFacture = virementsParFacture(questionsDesVirements([v("v1", "VIR F2026-000020", "300.00")], f([FRED])));
  assert.equal(parFacture.f20?.enUneFois, false, "« J'ai reçu le paiement » solderait 780 € sur un virement de 300 €");
  assert.equal(parFacture.f20?.montantRecu, "300.00");
});

test("Ma TVA : deux factures pareilles, la question est posée sur les DEUX lignes", () => {
  const parFacture = virementsParFacture(questionsDesVirements([v("v1", "VIREMENT SEPA RECU", "120.00")], f([LALA, MARTINS])));
  assert.ok(parFacture.f28 && parFacture.f25, "une des deux lignes n'a pas sa question");
  assert.equal(parFacture.f28.virementId, parFacture.f25.virementId);
});

// ─── L'acompte d'un devis parti — sa demande du 17 décembre 2026 ────────────
// La carte de sa planche (`appli/soignee/facture-acompte-a-cocher.html`) :
// « C'est l'acompte 30 % du devis n° 2026-000035 ? », puis Oui ou Non.

const GROSPIRON: AcompteARapprocher = {
  id: "a35",
  numero: "2026-000035",
  clientNom: "Mme Grospiron",
  reste: "573.12",
  dateEmission: "2026-12-10",
  nom: "Acompte 30 %",
  devisId: "d35",
  rang: 1,
  dejaNote: null,
};
const BERNARD: AcompteARapprocher = { ...GROSPIRON, id: "a41", devisId: "d41", numero: "2026-000041", clientNom: "M. Bernard" };
// Le deuxième acompte du même devis, au même numéro.
const GROSPIRON_SUITE: AcompteARapprocher = { ...GROSPIRON, id: "a35b", rang: 2, nom: "Acompte 50 %", reste: "955.20" };
const enDecembre = (libelle: string, montant: string, payeur: string | null = null): VirementAQuestionner => ({
  ...v("v9", libelle, montant, "nouveau", payeur),
  date: "2026-12-19",
});

test("le virement de l'acompte : la question de sa planche, mot pour mot", () => {
  const [q] = questionsDesVirements([enDecembre("VIR SEPA MME GROSPIRON", "573.12")], f([], [GROSPIRON]));
  assert.equal(q.cible, "acompte");
  assert.equal(q.question, "C'est l'acompte 30 % du devis n° 2026-000035 ?");
  assert.equal(q.raison, "Pas de numéro sur le virement, mais le montant et le nom correspondent.");
  assert.equal(q.oui, "Oui");
  assert.deepEqual(q.choix.map((c) => c.id), ["a35"]);
  for (const t of [q.raison, q.question]) sansTypographieDeRapport(t);
});

test("le numéro du devis écrit sur le virement : la raison le dit", () => {
  const [q] = questionsDesVirements([enDecembre("VIR DEVIS 2026 000035", "573.12")], f([], [GROSPIRON, BERNARD]));
  assert.equal(q.raison, "Le numéro du devis est écrit sur le virement.");
  assert.deepEqual(q.choix.map((c) => c.id), ["a35"]);
});

test("la facture partie passe avant l'acompte : ce que la banque trouvait, elle le trouve toujours", () => {
  const [q] = questionsDesVirements([enDecembre("VIREMENT SEPA RECU", "120.00")], f([LALA], [{ ...GROSPIRON, reste: "120.00" }]));
  assert.equal(q.cible, "facture");
  assert.deepEqual(q.choix.map((c) => c.id), ["f28"]);
});

test("une partie, ou trop : la question dit ce que l'acompte attend", () => {
  const [partie] = questionsDesVirements([enDecembre("VIR 2026-000035", "300.00")], f([], [GROSPIRON]));
  // Les montants s'écrivent avec l'espace insécable d'`enEuros` : `\s` la lit.
  assert.match(partie.question, /^Une partie de l'acompte 30 % du devis n° 2026-000035, qui attend 573,12\s€ \?$/);
  assert.equal(partie.oui, "Oui, une partie");
  const [trop] = questionsDesVirements([enDecembre("VIR 2026-000035", "600.00")], f([], [GROSPIRON]));
  assert.match(trop.question, /^C'est l'acompte 30 % du devis n° 2026-000035 \? Il attend 573,12\s€, le virement fait 600,00\s€\.$/);
});

test("deux acomptes du même montant, sans nom ni numéro : « Lequel ? »", () => {
  const [q] = questionsDesVirements([enDecembre("VIREMENT SEPA RECU", "573.12")], f([], [GROSPIRON, BERNARD]));
  assert.equal(q.genre, "plusieurs");
  assert.match(q.question, /^2 acomptes font 573,12\s€\. Lequel \?$/);
});

// Sa demande vaut pour chaque acompte : le premier payé par chèque à la
// signature, le deuxième arrive par la banque. Les deux portent le numéro du
// devis ; le montant du virement dit lequel il paie.
test("le deuxième acompte d'un devis se reconnaît à son montant, numéro écrit ou pas", () => {
  const [parLeNom] = questionsDesVirements([enDecembre("VIR SEPA MME GROSPIRON", "955.20")], f([], [GROSPIRON, GROSPIRON_SUITE]));
  assert.equal(parLeNom.question, "C'est l'acompte 50 % du devis n° 2026-000035 ?");
  assert.deepEqual(parLeNom.choix.map((c) => c.id), ["a35b"]);
  const [parLeNumero] = questionsDesVirements([enDecembre("VIR 2026-000035", "955.20")], f([], [GROSPIRON_SUITE, GROSPIRON]));
  assert.equal(parLeNumero.raison, "Le numéro du devis est écrit sur le virement.");
  assert.deepEqual(parLeNumero.choix.map((c) => c.id), ["a35b"]);
});

test("aucun acompte du devis à ce montant : le premier dans l'ordre du devis, qui dit ce qu'il attend", () => {
  const [q] = questionsDesVirements([enDecembre("VIR 2026-000035", "300.00")], f([], [GROSPIRON_SUITE, GROSPIRON]));
  assert.match(q.question, /^Une partie de l'acompte 30 % du devis n° 2026-000035, qui attend 573,12\s€ \?$/);
  assert.deepEqual(q.choix.map((c) => c.id), ["a35"]);
});

test("Ma TVA ne range pas une question d'acompte sur une ligne de facture", () => {
  const parFacture = virementsParFacture(questionsDesVirements([enDecembre("VIR SEPA MME GROSPIRON", "573.12")], f([], [GROSPIRON])));
  assert.deepEqual(Object.keys(parFacture), [], "l'acompte n'a pas encore de facture : sa question vit sur l'accueil");
});

test("l'accord bancaire : prévenu sept jours avant, pas huit", () => {
  const maintenant = new Date("2026-10-23T10:00:00Z");
  const dans = (jours: number) => new Date(maintenant.getTime() + jours * 24 * 3600 * 1000);
  assert.equal(PREVENIR_JOURS_AVANT, 7);
  assert.equal(accordEnMots(dans(8), maintenant).bientot, false);
  assert.equal(accordEnMots(dans(7), maintenant).bientot, true);
  assert.equal(accordEnMots(dans(7), maintenant).titre, "Votre accord bancaire se termine dans 7 jours");
  assert.equal(accordEnMots(dans(1), maintenant).titre, "Votre accord bancaire se termine demain");
  assert.equal(accordEnMots(dans(-1), maintenant).titre, "L'accord avec votre banque est terminé");
  for (const j of [8, 7, 1, -1]) {
    const a = accordEnMots(dans(j), maintenant);
    for (const t of [a.titre, a.echeance, a.consequence]) sansTypographieDeRapport(t);
  }
});

console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
if (failed > 0) process.exit(1);
