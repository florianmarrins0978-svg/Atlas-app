import assert from "node:assert/strict";
import {
  compteDuPaiement,
  ecritureDeLaLigne,
  ecritureDuTicket,
  entreeSeuleDuTicket,
  etaitAPayer,
  ouLePaiementEstEcrit,
  paiementEnMots,
  paiementQuiPasse,
  payeHorsDeSonDossier,
  payeParADemander,
  resteAPayer,
  ticketDuDossier,
  achatTenu,
  ouLAchatEstEcrit,
  type ArretDesAchats,
  type TicketAPlacer,
} from "../src/lib/achats-par-la-piece";
import { fenetreDuDossierEnCours, fenetreDuDossierRange, type FenetreDuDossier } from "../src/lib/pour-mon-comptable";
import { ecrituresDuDossier, ecrituresEquilibrees, type EcritureFec } from "../src/lib/fec-import";
import { feuillesDuDossier } from "../src/lib/excel-du-dossier";
import type { LigneComptable } from "../src/lib/dossier-du-comptable";

// UN ACHAT ENTRE AU DOSSIER PAR SA PIÈCE, ET LA BANQUE NE FAIT QUE LE PAYER —
// sa règle du 20 décembre 2026 (« le dossier comptable doit pouvoir se remplir
// manuellement ») et son choix B du 21 (« Payé par » sur chaque ticket).
// Ce que la suite défend :
//   · un ticket s'écrit une fois, dans le dossier de sa date, avec ou sans
//     banque ; son paiement une fois, par le premier qui le dit ;
//   · un ticket qu'un dossier rangé avant la règle n'a pas écrit entre au
//     premier dossier rangé sous elle, et celui que sa ligne y a porté jamais ;
//   · le FEC d'un ticket seul : 6xx et 44566 contre 401 au journal des achats,
//     puis 401 contre 512 ou 530 d'après « Payé par », lettrés ; rien de dit,
//     la dette reste ouverte et non lettrée ;
//   · une ligne qui paie un ticket d'un autre dossier n'est pas une charge ;
//   · « Payé par » se demande après coup sous le ticket qui ne le dit pas
//     (son choix A du 21 décembre), tant que rien d'autre ne le dit ;
//   · « Pas encore payé » (sa demande du 23 décembre 2026) : la facture entre
//     au dossier de sa date comme une somme due ; dite payée plus tard, son
//     paiement s'écrit une fois, dans le dossier de ce jour-là, et l'ancien,
//     relu, ne bouge pas.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

const jour = (iso: string, heure = "12:00") => new Date(`${iso}T${heure}:00Z`);
const ticket = (t: Partial<TicketAPlacer> & Pick<TicketAPlacer, "dateAchat">): TicketAPlacer => ({
  saisiLe: jour(t.dateAchat),
  aUnTotal: true,
  moyen: null,
  aPayer: false,
  regle: null,
  ligne: null,
  ...t,
});

// Novembre arrêté le 2 décembre ; décembre en cours.
const novembreAncien: ArretDesAchats = { du: "2026-11-01", au: "2026-11-30", arreteLe: jour("2026-12-02"), parLaPiece: false };
const novembreNeuf: ArretDesAchats = { ...novembreAncien, parLaPiece: true };
const decembre = (arrets: ArretDesAchats[]): FenetreDuDossier => fenetreDuDossierEnCours(jour("2026-12-21"), arrets);

const COMPTES = { clients: "411", acomptesRecus: "4191", fournisseurs: "401", banque: "512", caisse: "530", chequesAEncaisser: "5112", cartesAEncaisser: "5115", aClasser: "471", apport: "108", ventes: "706", tvaCollectee: "44571", tvaEnAttente: "44574", tvaDeductible: "44566", tvaAutoliquidee: "4452" };

const achat = (l: Partial<LigneComptable>): LigneComptable => ({
  ref: "A 001",
  jour: "2026-12-14",
  libelle: "Payé par carte",
  sens: "sortie",
  ttc: 12000,
  ht: 10000,
  tva: 2000,
  tvaNonLue: false,
  cle: "materiaux",
  compte: "601",
  compteTva: "44566",
  tiers: "LEROY MERLIN",
  pieceDate: "2026-12-14",
  achat: true,
  facture: null,
  justificatif: "ticket",
  pieceEnMots: "Ticket LEROY MERLIN",
  ...l,
});

const fec = (lignes: LigneComptable[]): EcritureFec[] =>
  ecrituresDuDossier({ du: "2026-12-01", au: "2026-12-31", exigibilite: "encaissements", franchise: false, comptes: COMPTES, ventes: [], lignes, reglements: [], corrections: [], rectifications: [], facturesDAcompte: new Map() });

const solde = (e: readonly EcritureFec[], compte: string) => e.filter((x) => x.compte === compte).reduce((s, x) => s + x.debit - x.credit, 0);

async function main() {
  await test("« Payé par » : la banque pour la carte, le chèque et le virement, la caisse pour les espèces, rien sans réponse", () => {
    assert.equal(compteDuPaiement("carte"), "banque");
    assert.equal(compteDuPaiement("cheque"), "banque");
    assert.equal(compteDuPaiement("virement"), "banque");
    assert.equal(compteDuPaiement("especes"), "caisse");
    assert.equal(compteDuPaiement(null), null);
  });

  await test("Sans banque, le ticket de décembre entre au dossier de décembre, payé d'après « Payé par »", () => {
    const t = ticket({ dateAchat: "2026-12-14", moyen: "carte" });
    const f = decembre([novembreNeuf]);
    assert.equal(ticketDuDossier(t, f, [novembreNeuf]), true);
    assert.deepEqual(ecritureDuTicket(t, f), { avecSaLigne: false, paiement: "banque" });
    assert.equal(paiementEnMots(t, f), "Payé par carte");
  });

  await test("« Payé par » se demande sous le ticket qui ne le dit pas, ni payé par sa ligne, ni figé", () => {
    assert.equal(payeParADemander(ticket({ dateAchat: "2026-12-14" }), false), true);
    assert.equal(payeParADemander(ticket({ dateAchat: "2026-12-14", moyen: "especes" }), false), false);
    assert.equal(payeParADemander(ticket({ dateAchat: "2026-12-14", ligne: { jour: "2026-12-16", saisiLe: jour("2026-12-17") } }), false), false);
    assert.equal(payeParADemander(ticket({ dateAchat: "2026-12-14" }), true), false);
  });

  await test("Un ticket de novembre saisi avant l'arrêt n'est pas de décembre ; saisi après, il y entre", () => {
    const f = decembre([novembreNeuf]);
    assert.equal(ticketDuDossier(ticket({ dateAchat: "2026-11-20" }), f, [novembreNeuf]), false);
    assert.equal(ticketDuDossier(ticket({ dateAchat: "2026-11-20", saisiLe: jour("2026-12-05") }), f, [novembreNeuf]), true);
  });

  await test("Avec sa ligne dans le même dossier, le ticket s'écrit avec elle : la ligne le paie", () => {
    const t = ticket({ dateAchat: "2026-12-14", moyen: "carte", ligne: { jour: "2026-12-16", saisiLe: jour("2026-12-17") } });
    const f = decembre([novembreNeuf]);
    assert.deepEqual(ecritureDuTicket(t, f), { avecSaLigne: true });
    assert.equal(ecritureDeLaLigne(t, f, [novembreNeuf]), "avec-sa-piece");
  });

  await test("Sa ligne rangée avant lui l'a payé : le ticket s'écrit sans paiement, et le dit", () => {
    // Une ligne du 28 novembre, un ticket daté du 2 décembre.
    const t = ticket({ dateAchat: "2026-12-02", moyen: "carte", ligne: { jour: "2026-11-28", saisiLe: jour("2026-11-29") } });
    const f = decembre([novembreNeuf]);
    assert.equal(ticketDuDossier(t, f, [novembreNeuf]), true);
    assert.deepEqual(ecritureDuTicket(t, f), { avecSaLigne: false, paiement: null });
    assert.equal(paiementEnMots(t, f), "Payé à la banque le 28/11/2026");
    // Et dans le dossier de novembre, la ligne payait un ticket à venir.
    assert.equal(ecritureDeLaLigne(t, fenetreDuDossierRange(novembreNeuf, [novembreNeuf]), [novembreNeuf]), "paiement");
  });

  await test("Un ticket rangé en novembre par « Payé par carte » : sa ligne de décembre n'écrit rien", () => {
    const t = ticket({ dateAchat: "2026-11-27", moyen: "carte", ligne: { jour: "2026-12-01", saisiLe: jour("2026-12-03") } });
    assert.equal(ecritureDeLaLigne(t, decembre([novembreNeuf]), [novembreNeuf]), "deja-paye");
    // Rien de dit en novembre : la ligne solde le fournisseur.
    assert.equal(ecritureDeLaLigne({ ...t, moyen: null }, decembre([novembreNeuf]), [novembreNeuf]), "paiement");
  });

  await test("Sans total, ou d'avant le premier dossier, le ticket ne s'écrit pas seul : sa ligne le porte, comme avant", () => {
    const f = decembre([novembreNeuf]);
    const sansTotal = ticket({ dateAchat: "2026-12-14", aUnTotal: false, ligne: { jour: "2026-12-16", saisiLe: jour("2026-12-17") } });
    assert.equal(ticketDuDossier(sansTotal, f, [novembreNeuf]), false);
    assert.equal(ecritureDeLaLigne(sansTotal, f, [novembreNeuf]), "charge");
    const davant = ticket({ dateAchat: "2026-10-20", ligne: { jour: "2026-12-16", saisiLe: jour("2026-12-17") } });
    assert.equal(ticketDuDossier(davant, f, [novembreNeuf]), false);
    assert.equal(ecritureDeLaLigne(davant, f, [novembreNeuf]), "charge");
  });

  await test("Rangé avant la règle sans sa ligne, le ticket entre au premier dossier rangé sous elle, et à lui seul", () => {
    const t = ticket({ dateAchat: "2026-11-20", moyen: "especes" });
    assert.equal(ticketDuDossier(t, decembre([novembreAncien]), [novembreAncien]), true);
    // Décembre rangé sous la règle : janvier ne le reprend pas.
    const decembreRange: ArretDesAchats = { du: "2026-12-01", au: "2026-12-31", arreteLe: jour("2027-01-03"), parLaPiece: true };
    const arrets = [novembreAncien, decembreRange];
    assert.equal(ticketDuDossier(t, fenetreDuDossierRange(decembreRange, arrets), arrets), true);
    assert.equal(ticketDuDossier(t, fenetreDuDossierEnCours(jour("2027-01-20"), arrets), arrets), false);
  });

  await test("Porté par sa ligne dans un dossier rangé avant la règle, le ticket n'est jamais écrit une seconde fois", () => {
    const t = ticket({ dateAchat: "2026-11-20", moyen: "carte", ligne: { jour: "2026-11-22", saisiLe: jour("2026-11-23") } });
    assert.equal(ticketDuDossier(t, decembre([novembreAncien]), [novembreAncien]), false);
    // Même daté après ce dossier : sa ligne l'y a déjà écrit.
    const apres = ticket({ dateAchat: "2026-12-02", ligne: { jour: "2026-11-28", saisiLe: jour("2026-11-29") } });
    assert.equal(ticketDuDossier(apres, decembre([novembreAncien]), [novembreAncien]), false);
  });

  await test("Un achat est tenu par sa ligne de banque, sinon par le dossier arrêté qui l'a écrit ; un ticket du dossier en cours, par rien", () => {
    const fenetreDe = (a: ArretDesAchats) => fenetreDuDossierRange(a, [novembreNeuf]);
    assert.equal(achatTenu(ticket({ dateAchat: "2026-11-20" }), [novembreNeuf], fenetreDe), "arrete");
    assert.equal(achatTenu(ticket({ dateAchat: "2026-12-14" }), [novembreNeuf], fenetreDe), null);
    assert.equal(achatTenu(ticket({ dateAchat: "2026-12-02", ligne: { jour: "2026-11-28", saisiLe: jour("2026-11-29") } }), [novembreNeuf], fenetreDe), "ligne");
    // Rangé avant la règle sans sa ligne : aucun FEC ne le porte encore.
    assert.equal(achatTenu(ticket({ dateAchat: "2026-11-20" }), [novembreAncien], (a) => fenetreDuDossierRange(a, [novembreAncien])), null);
  });

  await test("L'achat est écrit par le dossier qui l'a reçu, seul ou avec sa ligne ; une ligne qui n'a fait que le payer ne l'écrit pas", () => {
    const fenetreDe = (a: ArretDesAchats) => fenetreDuDossierRange(a, [novembreNeuf]);
    assert.equal(ouLAchatEstEcrit(ticket({ dateAchat: "2026-11-20" }), [novembreNeuf], fenetreDe)?.vise, "ticket");
    const avecSaLigne = ticket({ dateAchat: "2026-11-20", ligne: { jour: "2026-11-22", saisiLe: jour("2026-11-23") } });
    assert.equal(ouLAchatEstEcrit(avecSaLigne, [novembreNeuf], fenetreDe)?.vise, "ligne");
    // Rangé avant la règle, c'est sa ligne qui l'a écrit.
    assert.equal(ouLAchatEstEcrit(avecSaLigne, [novembreAncien], (a) => fenetreDuDossierRange(a, [novembreAncien]))?.vise, "ligne");
    // Sa ligne, rangée, n'a fait que le payer : l'achat viendra avec son dossier.
    const payeSeulement = ticket({ dateAchat: "2026-12-02", ligne: { jour: "2026-11-28", saisiLe: jour("2026-11-29") } });
    assert.equal(ouLAchatEstEcrit(payeSeulement, [novembreNeuf], fenetreDe), null);
    assert.equal(achatTenu(payeSeulement, [novembreNeuf], fenetreDe), "ligne", "la ligne rangée qui le paie le laisse se retirer comme un double");
  });

  // Décembre arrêté le 3 janvier ; janvier en cours.
  const decembreRange: ArretDesAchats = { du: "2026-12-01", au: "2026-12-31", arreteLe: jour("2027-01-03"), parLaPiece: true };
  const deux = [novembreNeuf, decembreRange];
  const janvier = fenetreDuDossierEnCours(jour("2027-01-20"), deux);
  const decembreRelu = fenetreDuDossierRange(decembreRange, deux);
  const fenetreDesDeux = (a: ArretDesAchats) => fenetreDuDossierRange(a, deux);

  await test("« Pas encore payé » : la facture entre au dossier comme une somme due, et la question ne revient pas", () => {
    const t = ticket({ dateAchat: "2026-12-10", aPayer: true });
    const f = decembre([novembreNeuf]);
    assert.deepEqual(entreeSeuleDuTicket(t, f, [novembreNeuf]), { jour: "2026-12-10", ecrit: "achat", paiement: null });
    assert.equal(payeParADemander(t, false), false);
    assert.equal(resteAPayer(t), true);
    assert.equal(etaitAPayer(t, f), true);
    assert.equal(paiementEnMots(t, f), "Pas encore payé");
    // Sa ligne de banque la paie sans qu'il dise rien.
    assert.equal(resteAPayer({ ...t, ligne: { jour: "2026-12-15", saisiLe: jour("2026-12-16") } }), false);
  });

  await test("Payée après l'arrêt : l'achat reste en décembre, dû ; le paiement s'écrit en janvier, et nulle part ailleurs", () => {
    const t = ticket({ dateAchat: "2026-12-10", moyen: "virement", regle: { jour: "2027-01-15", saisiLe: jour("2027-01-15") } });
    assert.deepEqual(entreeSeuleDuTicket(t, decembreRelu, deux), { jour: "2026-12-10", ecrit: "achat", paiement: null });
    assert.equal(paiementEnMots(t, decembreRelu), "Pas encore payé", "le dossier arrêté, relu, ne dit plus ce que son PDF disait");
    assert.deepEqual(entreeSeuleDuTicket(t, janvier, deux), { jour: "2027-01-15", ecrit: "paiement", paiement: "banque" });
    assert.equal(paiementEnMots(t, janvier), "Payé par virement, achat du 10/12/2026");
    assert.equal(etaitAPayer(t, janvier), false);
    assert.equal(ouLAchatEstEcrit(t, deux, fenetreDesDeux)?.arret, decembreRange);
    assert.equal(ouLePaiementEstEcrit(t, deux, fenetreDesDeux), null, "janvier n'est pas arrêté");
    // Janvier arrêté à son tour : février ne la reprend pas.
    const janvierRange: ArretDesAchats = { du: "2027-01-01", au: "2027-01-31", arreteLe: jour("2027-02-02"), parLaPiece: true };
    const trois = [...deux, janvierRange];
    assert.equal(entreeSeuleDuTicket(t, fenetreDuDossierEnCours(jour("2027-02-10"), trois), trois), null);
    assert.equal(ouLePaiementEstEcrit(t, trois, (a) => fenetreDuDossierRange(a, trois)), janvierRange);
    assert.equal(ouLAchatEstEcrit(t, trois, (a) => fenetreDuDossierRange(a, trois))?.arret, decembreRange, "le dossier du paiement passe pour celui de l'achat");
  });

  await test("Payée fin décembre mais dite après l'arrêt : le paiement va au dossier suivant, à son jour", () => {
    const t = ticket({ dateAchat: "2026-12-10", moyen: "especes", regle: { jour: "2026-12-28", saisiLe: jour("2027-01-08") } });
    assert.equal(entreeSeuleDuTicket(t, decembreRelu, deux)?.paiement, null);
    assert.deepEqual(entreeSeuleDuTicket(t, janvier, deux), { jour: "2026-12-28", ecrit: "paiement", paiement: "caisse" });
  });

  await test("Payée dans le même dossier : une seule entrée, au jour du paiement", () => {
    const t = ticket({ dateAchat: "2026-12-10", moyen: "cheque", regle: { jour: "2026-12-18", saisiLe: jour("2026-12-18") } });
    const f = decembre([novembreNeuf]);
    assert.deepEqual(entreeSeuleDuTicket(t, f, [novembreNeuf]), { jour: "2026-12-18", ecrit: "achat", paiement: "banque" });
    assert.equal(paiementEnMots(t, f), "Payé par chèque");
  });

  await test("Hors de tout dossier, un paiement se sait d'un achat déjà rangé, dit à la main ou lu à la banque", () => {
    const regle = (j: string) => ({ jour: j, saisiLe: jour(j) });
    const ailleurs = (t: TicketAPlacer) => payeHorsDeSonDossier(t, deux, fenetreDesDeux);
    // Rangé en décembre, payé en janvier.
    assert.equal(ailleurs(ticket({ dateAchat: "2026-12-10", moyen: "virement", regle: regle("2027-01-05") })), true);
    assert.equal(ailleurs(ticket({ dateAchat: "2026-12-10", moyen: null, aPayer: true, ligne: { jour: "2027-01-05", saisiLe: jour("2027-01-05") } })), true);
    // Payé dans le dossier qui l'a écrit, encore dû, ou dans le dossier en cours : il garde sa catégorie.
    assert.equal(ailleurs(ticket({ dateAchat: "2026-12-10", moyen: "virement", regle: regle("2026-12-18") })), false);
    assert.equal(ailleurs(ticket({ dateAchat: "2026-12-10", moyen: "carte", ligne: { jour: "2026-12-11", saisiLe: jour("2026-12-11") } })), false);
    assert.equal(ailleurs(ticket({ dateAchat: "2026-12-10", moyen: null, aPayer: true })), false);
    assert.equal(ailleurs(ticket({ dateAchat: "2027-01-03", moyen: "virement", regle: regle("2027-01-05") })), false);
  });

  await test("D'avant le tout premier dossier et payée dans celui-ci : le paiement porte l'achat, que personne n'écrira", () => {
    const t = ticket({ dateAchat: "2026-10-20", moyen: "virement", regle: { jour: "2026-12-12", saisiLe: jour("2026-12-12") } });
    const f = decembre([novembreNeuf]);
    assert.deepEqual(entreeSeuleDuTicket(t, f, [novembreNeuf]), { jour: "2026-12-12", ecrit: "charge", paiement: "banque" });
    const e = fec([achat({ achat: false, pieceDate: "2026-10-20", sansLigne: { paiement: "caisse", apport: 2000 } })]);
    assert.ok(ecrituresEquilibrees(e).ok);
    assert.equal(solde(e, "601"), 10000);
    assert.equal(solde(e, "530"), -10000);
    assert.equal(solde(e, "108"), -2000);
    assert.equal(solde(e, "401"), 0);
  });

  await test("Sa ligne de banque après « Je l'ai payée » : elle paie si le dossier est encore ouvert, elle n'écrit rien s'il est arrêté", () => {
    const t = ticket({ dateAchat: "2026-12-10", moyen: "virement", regle: { jour: "2027-01-15", saisiLe: jour("2027-01-15") }, ligne: { jour: "2027-01-16", saisiLe: jour("2027-01-17") } });
    assert.equal(entreeSeuleDuTicket(t, janvier, deux), null, "la ligne et la parole paient toutes les deux");
    assert.equal(ecritureDeLaLigne(t, janvier, deux), "paiement");
    const janvierRange: ArretDesAchats = { du: "2027-01-01", au: "2027-01-31", arreteLe: jour("2027-02-02"), parLaPiece: true };
    const trois = [...deux, janvierRange];
    const enFevrier = { ...t, ligne: { jour: "2027-02-01", saisiLe: jour("2027-02-03") } };
    assert.equal(ecritureDeLaLigne(enFevrier, fenetreDuDossierEnCours(jour("2027-02-10"), trois), trois), "deja-paye");
    // Toujours à payer : sa ligne de janvier la paie.
    assert.equal(ecritureDeLaLigne({ ...t, moyen: null, regle: null, aPayer: true }, janvier, deux), "paiement");
  });

  await test("Un double tranché : celui qui reste prend le paiement de l'autre, sans toucher au dossier où il était dû", () => {
    const maintenant = jour("2027-01-20");
    const a = { fige: false, peutAttendre: true, maintenant };
    const due = ticket({ dateAchat: "2026-12-10", aPayer: true });
    const parCarte = ticket({ dateAchat: "2026-12-15", moyen: "carte" });
    assert.deepEqual(paiementQuiPasse(due, parCarte, { ...a, fige: true }), { moyen: "carte", aPayer: false, regle: { jour: "2026-12-15", saisiLe: maintenant } });
    assert.deepEqual(paiementQuiPasse(due, { ...parCarte, dateAchat: "2026-12-01" }, a)?.regle?.jour, "2026-12-10", "payée avant sa date, la base la refuserait");
    assert.equal(paiementQuiPasse(due, due, a), null);
    const muet = ticket({ dateAchat: "2026-12-10" });
    assert.deepEqual(paiementQuiPasse(muet, parCarte, a), { moyen: "carte", aPayer: false, regle: null });
    assert.deepEqual(paiementQuiPasse(muet, due, a), { moyen: null, aPayer: true, regle: null });
    assert.equal(paiementQuiPasse(muet, due, { ...a, peutAttendre: false }), null);
    assert.equal(paiementQuiPasse(muet, parCarte, { ...a, fige: true }), null);
    assert.equal(paiementQuiPasse(parCarte, muet, a), null);
  });

  await test("FEC d'une facture d'un dossier d'avant dite payée : 401 contre le compte de son moyen, sans charge", () => {
    const paie = achat({ ref: "A 002", libelle: "Payé en espèces, achat du 10/12/2026", cle: "fournisseurs", compte: "401", ht: 12000, tva: 0, compteTva: null, achat: false, sansLigne: { paiement: "caisse", apport: 2000 }, piecePayee: { dejaEcrit: false } });
    const e = fec([paie]);
    assert.ok(ecrituresEquilibrees(e).ok);
    assert.equal(solde(e, "401"), 12000);
    assert.equal(solde(e, "530"), -10000);
    assert.equal(solde(e, "108"), -2000);
    assert.equal(solde(e, "601"), 0);
    assert.ok(e.every((x) => x.lettre === ""), "lettré sans l'achat, qui est dans un autre dossier");
  });

  await test("FEC d'un ticket seul payé par carte : achat au 401, puis 401 contre 512, lettrés, équilibrés", () => {
    const e = fec([achat({ sansLigne: { paiement: "banque", apport: 0 } })]);
    assert.ok(ecrituresEquilibrees(e).ok);
    assert.deepEqual([...new Set(e.map((x) => x.journal))], ["HA", "BQ"]);
    assert.equal(solde(e, "601"), 10000);
    assert.equal(solde(e, "44566"), 2000);
    assert.equal(solde(e, "401"), 0);
    assert.equal(solde(e, "512"), -12000);
    const fournisseur = e.filter((x) => x.compte === "401");
    assert.ok(fournisseur.every((x) => x.lettre !== "" && x.lettre === fournisseur[0]!.lettre), "l'achat et son paiement se lettrent ensemble");
  });

  await test("Payé en espèces, il sort de la caisse au journal de caisse", () => {
    const e = fec([achat({ libelle: "Payé en espèces", sansLigne: { paiement: "caisse", apport: 0 } })]);
    assert.ok(ecrituresEquilibrees(e).ok);
    assert.equal(solde(e, "530"), -12000);
    assert.equal(solde(e, "512"), 0);
    assert.ok(e.some((x) => x.journal === "CA"));
  });

  await test("La part que la caisse n'avait pas est un apport : en opérations diverses, au compte de l'exploitant, lettrée avec l'achat", () => {
    const e = fec([achat({ libelle: "Payé en espèces", sansLigne: { paiement: "caisse", apport: 2000 } })]);
    assert.ok(ecrituresEquilibrees(e).ok);
    assert.equal(solde(e, "530"), -10000);
    assert.equal(solde(e, "108"), -2000);
    assert.equal(solde(e, "401"), 0);
    assert.deepEqual([...new Set(e.filter((x) => x.compte === "108").map((x) => x.journal))], ["OD"]);
    const fournisseur = e.filter((x) => x.compte === "401");
    assert.equal(fournisseur.length, 3);
    assert.ok(fournisseur.every((x) => x.lettre !== "" && x.lettre === fournisseur[0]!.lettre), "l'achat, sa caisse et son apport ne se lettrent pas ensemble");
  });

  await test("Sans rien en caisse, tout l'achat est un apport, et la caisse n'écrit rien", () => {
    const e = fec([achat({ libelle: "Payé en espèces", sansLigne: { paiement: "caisse", apport: 12000 } })]);
    assert.ok(ecrituresEquilibrees(e).ok);
    assert.equal(solde(e, "108"), -12000);
    assert.equal(solde(e, "401"), 0);
    assert.ok(!e.some((x) => x.compte === "530" || x.journal === "CA"), "une caisse vide paie encore");
  });

  await test("Rien de dit : la dette au fournisseur reste ouverte, et rien ne la lettre", () => {
    const e = fec([achat({ libelle: "Paiement non dit", sansLigne: { paiement: null, apport: 0 } })]);
    assert.ok(ecrituresEquilibrees(e).ok);
    assert.equal(solde(e, "401"), -12000);
    assert.ok(e.every((x) => x.journal === "HA" && x.lettre === ""));
  });

  await test("Une ligne qui paie un ticket d'un autre dossier solde le fournisseur, ou n'écrit rien s'il est déjà payé", () => {
    const paie = achat({ ref: "A 002", jour: "2026-12-16", libelle: "CB LEROY MERLIN", cle: "fournisseurs", compte: "401", ht: 12000, tva: 0, compteTva: null, achat: false, piecePayee: { dejaEcrit: false } });
    const e = fec([paie]);
    assert.ok(ecrituresEquilibrees(e).ok);
    assert.equal(solde(e, "401"), 12000);
    assert.equal(solde(e, "512"), -12000);
    assert.equal(solde(e, "601"), 0, "la charge n'est pas écrite une seconde fois");
    assert.equal(fec([{ ...paie, piecePayee: { dejaEcrit: true } }]).length, 0);
  });

  await test("Excel : le ticket seul est à l'onglet Achats et pas à l'onglet Banque ; la ligne qui paie, l'inverse", () => {
    const seul = achat({ sansLigne: { paiement: "banque", apport: 0 } });
    const paie = achat({ ref: "A 002", jour: "2026-12-16", libelle: "CB LEROY MERLIN", cle: "fournisseurs", compte: "401", ht: 12000, tva: 0, compteTva: null, achat: false, piecePayee: { dejaEcrit: false } });
    const lignes = [seul, paie];
    const feuilles = feuillesDuDossier({ ventes: [], facturesDAcompte: [], piecesDesAcomptes: new Map(), lignes, corrections: [], ecritures: fec(lignes), comptes: { ...COMPTES, tvaImmobilisations: "44562" }, compteDesVentes: "706", pageDe: {} });
    const onglet = (nom: string) => feuilles.find((f) => f.nom === nom)!.lignes.slice(1, -1).map((r) => (r[0] as { v: string }).v);
    assert.deepEqual(onglet("Achats"), ["A 001"]);
    assert.deepEqual(onglet("Banque").length, 1);
    assert.deepEqual(feuilles.map((f) => f.nom), ["Ventes", "Achats", "Banque", "Comptes"]);
    // Dite payée sans sa ligne : ni un achat, ni une ligne de banque.
    const dite = { ...paie, ref: "A 003", libelle: "Payé par virement, achat du 10/12/2026", sansLigne: { paiement: "banque" as const, apport: 0 } };
    const avec = feuillesDuDossier({ ventes: [], facturesDAcompte: [], piecesDesAcomptes: new Map(), lignes: [seul, dite], corrections: [], ecritures: fec([seul, dite]), comptes: { ...COMPTES, tvaImmobilisations: "44562" }, compteDesVentes: "706", pageDe: {} });
    assert.deepEqual(avec.map((f) => f.nom), ["Ventes", "Achats", "Banque", "Factures payées", "Comptes"]);
    assert.deepEqual(avec.map((f) => f.lignes.length), [2, 3, 2, 3, avec[4]!.lignes.length]);
  });

  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
