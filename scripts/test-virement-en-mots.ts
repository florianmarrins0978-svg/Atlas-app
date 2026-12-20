import assert from "node:assert/strict";
import { faitPourLAcompte, questionsDesVirements, virementsParFacture, type VirementAQuestionner } from "../src/lib/virement-en-mots";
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
// La carte de sa planche (`appli/soignee/facture-acompte-a-cocher.html`), puis
// sa planche du 19 décembre 2026 (`appli/soignee/acomptes-au-fil-du-chantier.html`) :
// « C'est l'acompte 30 % du devis de M. Aubert ? ». Le nom vient du devis tel
// qu'il est en base, sans civilité ; la civilité vient de sa pastille.

const GROSPIRON: AcompteARapprocher = {
  id: "a35",
  numero: "2026-000035",
  clientNom: "Grospiron",
  clientCivilite: "mme",
  reste: "573.12",
  dateEmission: "2026-12-10",
  nom: "Acompte 30 %",
  devisId: "d35",
  rang: 1,
  dejaNote: null,
};
const BERNARD: AcompteARapprocher = { ...GROSPIRON, id: "a41", devisId: "d41", numero: "2026-000041", clientNom: "Bernard", clientCivilite: "mr" };
// Le deuxième acompte du même devis, au même numéro.
const GROSPIRON_SUITE: AcompteARapprocher = { ...GROSPIRON, id: "a35b", rang: 2, nom: "Acompte 50 %", reste: "955.20" };
const enDecembre = (libelle: string, montant: string, payeur: string | null = null): VirementAQuestionner => ({
  ...v("v9", libelle, montant, "nouveau", payeur),
  date: "2026-12-19",
});

test("le virement de l'acompte : la question de sa planche, mot pour mot", () => {
  const [q] = questionsDesVirements([enDecembre("VIR SEPA MME GROSPIRON", "573.12")], f([], [GROSPIRON]));
  assert.equal(q.cible, "acompte");
  assert.equal(q.question, "C'est l'acompte 30 % du devis de Mme Grospiron ?");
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
  assert.match(partie.question, /^Une partie de l'acompte 30 % du devis de Mme Grospiron, qui attend 573,12\s€ \?$/);
  assert.equal(partie.oui, "Oui, une partie");
  const [trop] = questionsDesVirements([enDecembre("VIR 2026-000035", "600.00")], f([], [GROSPIRON]));
  assert.match(trop.question, /^C'est l'acompte 30 % du devis de Mme Grospiron \? Il attend 573,12\s€, le virement fait 600,00\s€\.$/);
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
  assert.equal(parLeNom.question, "C'est l'acompte 50 % du devis de Mme Grospiron ?");
  assert.deepEqual(parLeNom.choix.map((c) => c.id), ["a35b"]);
  const [parLeNumero] = questionsDesVirements([enDecembre("VIR 2026-000035", "955.20")], f([], [GROSPIRON_SUITE, GROSPIRON]));
  assert.equal(parLeNumero.raison, "Le numéro du devis est écrit sur le virement.");
  assert.deepEqual(parLeNumero.choix.map((c) => c.id), ["a35b"]);
});

test("aucun acompte du devis à ce montant : le premier dans l'ordre du devis, qui dit ce qu'il attend", () => {
  const [q] = questionsDesVirements([enDecembre("VIR 2026-000035", "300.00")], f([], [GROSPIRON_SUITE, GROSPIRON]));
  assert.match(q.question, /^Une partie de l'acompte 30 % du devis de Mme Grospiron, qui attend 573,12\s€ \?$/);
  assert.deepEqual(q.choix.map((c) => c.id), ["a35"]);
});

test("sans nom de client, le devis se nomme par son numéro", () => {
  const [q] = questionsDesVirements([enDecembre("VIR DEVIS 2026 000035", "573.12")], f([], [{ ...GROSPIRON, clientNom: "" }]));
  assert.equal(q.question, "C'est l'acompte 30 % du devis n° 2026-000035 ?");
});

test("un client dont le nom commence par une voyelle : « du devis d'Mr. » ne s'écrit jamais", () => {
  const [q] = questionsDesVirements([enDecembre("VIR SEPA SCI OLIVIER", "573.12")], f([], [{ ...GROSPIRON, clientNom: "SCI Olivier", clientCivilite: "entreprise" }]));
  assert.equal(q.question, "C'est l'acompte 30 % du devis de SCI Olivier ?");
  const [a] = questionsDesVirements([enDecembre("VIR SEPA ARNAUD", "573.12")], f([], [{ ...GROSPIRON, clientNom: "Arnaud", clientCivilite: "entreprise" }]));
  assert.equal(a.question, "C'est l'acompte 30 % du devis d'Arnaud ?");
});

// ─── Sa planche du 19 décembre 2026 : la remise de chèque ───────────────────
// « Chèque déposé » quand la banque l'écrit ; le moyen se lit dans le libellé,
// sinon le « Oui » le demande par ses tuiles.

test("une remise de chèque : la carte s'appelle « Chèque déposé » et porte le chèque", () => {
  for (const libelle of ["REMISE CHEQUE 0001234", "REM CHQ 3 CHQS", "REMISE DE CHEQUES N 12"]) {
    const [q] = questionsDesVirements([enDecembre(libelle, "573.12")], f([], [GROSPIRON]));
    assert.equal(q.titre, "Chèque déposé", libelle);
    assert.equal(q.moyenLu, "cheque", libelle);
    // Une remise n'est pas un virement : la raison la nomme comme le titre.
    assert.equal(q.raison, "Pas de numéro ni de nom sur la remise, seulement le montant.", libelle);
  }
  const [parLeNom] = questionsDesVirements([enDecembre("REMISE CHEQUE MME GROSPIRON", "573.12")], f([], [GROSPIRON]));
  assert.equal(parLeNom.raison, "Pas de numéro sur la remise, mais le montant et le nom correspondent.");
});

test("un virement : « Virement reçu », et le moyen lu ; un libellé muet ne suppose rien", () => {
  const [vir] = questionsDesVirements([enDecembre("VIR SEPA MME GROSPIRON", "573.12")], f([], [GROSPIRON]));
  assert.equal(vir.titre, "Virement reçu");
  assert.equal(vir.moyenLu, "virement");
  const [muet] = questionsDesVirements([enDecembre("MME GROSPIRON 2026-000035", "573.12")], f([], [GROSPIRON]));
  assert.equal(muet.titre, "Virement reçu");
  assert.equal(muet.moyenLu, null, "le « Oui » doit demander le moyen");
  const [especes] = questionsDesVirements([enDecembre("VERSEMENT ESPECES", "120.00")], f([LALA]));
  assert.equal(especes.moyenLu, "especes");
  const [carte] = questionsDesVirements([enDecembre("REMISE CB 4 FACT", "120.00")], f([LALA]));
  assert.equal(carte.moyenLu, "carte");
});

const NOTE_A_LA_MAIN: AcompteARapprocher = {
  ...GROSPIRON,
  id: "p500",
  reste: "500.00",
  rang: null,
  nom: "Acompte de 500,00 €",
  dateEmission: "2026-12-19",
  dejaNote: { id: "p500", jour: "2026-12-19", moyen: "cheque", surLeChantier: true },
};

test("le chèque noté au planning, puis sa remise : la question le nomme, le « oui » relie", () => {
  const [q] = questionsDesVirements([{ ...enDecembre("REM CHQ 1 CHQ", "500.00"), date: "2026-12-21" }], f([], [NOTE_A_LA_MAIN, GROSPIRON]));
  assert.equal(q.question, "C'est le chèque noté le 19 décembre sur son chantier ?");
  assert.equal(q.titre, "Chèque déposé");
  assert.deepEqual(q.choix.map((c) => [c.id, c.relie]), [["p500", true]]);
  sansTypographieDeRapport(q.question);
});

test("deux acomptes du devis au même montant, le premier noté : sa remise s'y relie, elle ne paie pas le second", () => {
  const premierNote: AcompteARapprocher = { ...NOTE_A_LA_MAIN, rang: 1, nom: "Acompte 30 %" };
  const second: AcompteARapprocher = { ...GROSPIRON_SUITE, reste: "500.00" };
  const [q] = questionsDesVirements([{ ...enDecembre("REM CHQ 1 CHQ", "500.00"), date: "2026-12-21" }], f([], [second, premierNote]));
  assert.deepEqual(q.choix.map((c) => [c.id, c.relie]), [["p500", true]]);
});

test("un règlement noté sur la facture en brouillon se nomme par sa facture, et par son moyen", () => {
  const [q] = questionsDesVirements(
    [{ ...enDecembre("VIR SEPA MME GROSPIRON", "500.00"), date: "2026-12-21" }],
    f([], [{ ...NOTE_A_LA_MAIN, dejaNote: { id: "p500", jour: "2026-12-19", moyen: "virement", surLeChantier: false } }])
  );
  assert.equal(q.question, "C'est le virement noté le 19 décembre sur sa facture ?");
});

test("un acompte noté n'est proposé qu'à son montant : la ligne s'y relie, elle ne le complète pas", () => {
  const qs = questionsDesVirements([{ ...enDecembre("REM CHQ 1 CHQ", "300.00"), date: "2026-12-21" }], f([], [NOTE_A_LA_MAIN]));
  assert.equal(qs.length, 0, "« Une partie du chèque noté » poserait une question au « oui » impossible");
});

test("un acompte pas encore noté : le choix ne relie pas, le « oui » note", () => {
  const [q] = questionsDesVirements([enDecembre("REMISE CHEQUE", "573.12")], f([], [GROSPIRON]));
  assert.deepEqual(q.choix.map((c) => c.relie), [false]);
});

// Ce que la carte dit après le « oui » : sa planche, mot pour mot.
test("après le « oui » : « Noté en chèque le 16 juillet, sur le chantier de Mr. Aubert. »", () => {
  const aubert = { reste: "360.00", clientNom: "Aubert", clientCivilite: "mr" as const };
  const juillet = { date: "2026-07-16", montant: "360.00" };
  assert.equal(faitPourLAcompte({ sur: "chantier", rattache: false, moyen: "cheque" }, aubert, juillet), "Noté en chèque le 16 juillet, sur le chantier de Mr. Aubert.");
  assert.equal(faitPourLAcompte({ sur: "facture", rattache: false, moyen: "virement" }, aubert, juillet), "Noté en virement le 16 juillet, sur la facture de Mr. Aubert.");
  assert.equal(faitPourLAcompte({ sur: "chantier", rattache: false, moyen: null }, { ...aubert, clientNom: "" }, juillet), "Noté le 16 juillet, sur son chantier.");
  assert.equal(faitPourLAcompte({ sur: "chantier", rattache: true, moyen: "cheque" }, aubert, juillet), "Relié au chèque noté. Il ne compte pas deux fois.");
  assert.equal(faitPourLAcompte({ sur: "chantier", rattache: true, moyen: "especes" }, aubert, juillet), "Relié à l'acompte noté. Il ne compte pas deux fois.");
  const partie = faitPourLAcompte({ sur: "chantier", rattache: false, moyen: "cheque" }, aubert, { ...juillet, montant: "200.00" });
  assert.match(partie, /^200,00\s€ notés en chèque le 16 juillet, sur le chantier de Mr\. Aubert\.$/);
  const trop = faitPourLAcompte({ sur: "chantier", rattache: false, moyen: "virement" }, aubert, { ...juillet, montant: "400.00" });
  assert.match(trop, /^Noté en virement le 16 juillet, sur le chantier de Mr\. Aubert\. Les 40,00\s€ en trop restent à régler avec Mr\. Aubert\.$/);
  for (const t of [partie, trop]) sansTypographieDeRapport(t);
});

// **Sous deux euros, le singulier**, comme le paiement noté sur une facture
// (`phraseDuPaiementNote`, `phraseDuTropPercu`) : « 1,50 € notés » et « Les
// 1,50 € en trop restent » s'écrivaient ici à part, au pluriel.
test("après le « oui » : « 1,50 € noté », « Le 1,50 € en trop reste à régler »", () => {
  const aubert = { reste: "360.00", clientNom: "Aubert", clientCivilite: "mr" as const };
  const juillet = { date: "2026-07-16", montant: "1.50" };
  assert.match(faitPourLAcompte({ sur: "chantier", rattache: false, moyen: "cheque" }, aubert, juillet), /^1,50\s€ noté en chèque le 16 juillet, sur le chantier de Mr\. Aubert\.$/);
  const trop = faitPourLAcompte({ sur: "chantier", rattache: false, moyen: "virement" }, aubert, { ...juillet, montant: "361.50" });
  assert.match(trop, /^Noté en virement le 16 juillet, sur le chantier de Mr\. Aubert\. Le 1,50\s€ en trop reste à régler avec Mr\. Aubert\.$/);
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
