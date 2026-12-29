import assert from "node:assert/strict";
import {
  ACCES_COMPTABLES_MAX,
  DUREE_DU_COOKIE_COMPTABLE_S,
  adresseDeConnexion,
  clientsTrouves,
  courrielDInvitation,
  courrielDuCodeComptable,
  estFormeDuDossier,
  etatDeLaPersonne,
  lireLInvitation,
  periodeDuDossier,
  porteDuComptable,
  rangsDuDossierEnCours,
  situationDeLaRangee,
  situationDesAcces,
  situationDuClient,
  situationDuDossierEnCours,
  nomDeLExercice,
  situationDeLExercice,
  exercicesDuClient,
  dossiersDeLExercice,
  exerciceChoisi,
  pieceDuRang,
  piecesTrouvees,
  piecesTrouveesEnMots,
  rangsCherches,
  type LigneEnCours,
  adresseDuDossierArrete,
} from "../src/lib/acces-comptable";
import { factureQuiNommeLAcompte, motDeLaPiece, nomChezLeComptable, origineDeLAcompte, titreDeLaPiece, titreDeLEntree } from "../src/lib/pour-mon-comptable";
import { jourIso } from "../src/lib/jour";
import type { RangDuRegistre } from "../src/lib/dossier-du-comptable";

// L'accès permanent du comptable : les règles, sans base (`src/lib/acces-comptable.ts`).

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

test("l'adresse de connexion se lit en minuscules, une saisie qui n'en est pas une ne rend rien", () => {
  assert.equal(adresseDeConnexion("  C.Martin@Cabinet.FR "), "c.martin@cabinet.fr");
  assert.equal(adresseDeConnexion("c.martin"), null);
  assert.equal(adresseDeConnexion("a b@c.fr"), null);
  assert.equal(adresseDeConnexion(42), null);
  assert.equal(adresseDeConnexion(undefined), null);
});

test("l'invitation : le nom se resserre, et chaque refus a sa phrase", () => {
  assert.deepEqual(lireLInvitation({ email: "Paul@Cabinet.fr", nom: "  Paul   Lemoine " }, []), { ok: true, valeur: { email: "paul@cabinet.fr", nom: "Paul Lemoine" } });
  assert.deepEqual(lireLInvitation({ email: "paul", nom: "Paul" }, []), { ok: false, raison: "Cette adresse e-mail ne semble pas complète." });
  assert.deepEqual(lireLInvitation({ email: "paul@cabinet.fr", nom: " " }, []), { ok: false, raison: "Son nom manque." });
  assert.deepEqual(lireLInvitation({ email: "paul@cabinet.fr", nom: "x".repeat(121) }, []), { ok: false, raison: "Ce nom est trop long." });
  assert.deepEqual(lireLInvitation({ email: "PAUL@cabinet.fr", nom: "Paul" }, ["paul@cabinet.fr"]), { ok: false, raison: "Cette personne est déjà invitée." });
});

test("trois personnes au plus", () => {
  assert.equal(ACCES_COMPTABLES_MAX, 3);
  const trois = ["a@c.fr", "b@c.fr", "d@c.fr"];
  assert.equal(lireLInvitation({ email: "e@c.fr", nom: "E" }, trois.slice(0, 2)).ok, true);
  assert.deepEqual(lireLInvitation({ email: "e@c.fr", nom: "E" }, trois), { ok: false, raison: "Trois personnes ont déjà accès. Retirez-en une d’abord." });
});

test("la ligne sous le titre suit les personnes", () => {
  const invitee = { premiereConnexion: null };
  const entree = { premiereConnexion: new Date("2026-12-10T10:00:00Z") };
  assert.equal(situationDesAcces([]), "Aucun accès pour l’instant.");
  assert.equal(situationDesAcces([invitee]), "En attente de sa première connexion.");
  assert.equal(situationDesAcces([entree, invitee]), "Une personne a accès.");
  assert.equal(situationDesAcces([entree, entree]), "2 personnes ont accès.");
});

test("la ligne de la porte dit qui a accès", () => {
  const claire = { nom: "Claire Martin", premiereConnexion: new Date() };
  const paul = { nom: "Paul Lemoine", premiereConnexion: null };
  assert.equal(porteDuComptable([]), "Aucun accès");
  assert.equal(porteDuComptable([paul]), "Invitation envoyée");
  assert.equal(porteDuComptable([claire, paul]), "Claire Martin a accès");
  assert.equal(porteDuComptable([claire, { ...paul, premiereConnexion: new Date() }]), "2 personnes ont accès");
});

test("l'étiquette d'une personne : ambre en attente, verte une fois entrée", () => {
  const inviteLe = new Date("2026-12-08T10:00:00Z");
  assert.deepEqual(etatDeLaPersonne({ inviteLe, premiereConnexion: null }, jourIso), { ton: "ambre", texte: "Invitation envoyée le 8 décembre", ouvert: false });
  assert.deepEqual(etatDeLaPersonne({ inviteLe, premiereConnexion: new Date("2026-12-01T10:00:00Z") }, jourIso), { ton: "vert", texte: "Accès ouvert le 1ᵉʳ décembre", ouvert: true });
});

test("l'invitation ne porte aucun lien qui ouvre : la porte, et le code", () => {
  const c = courrielDInvitation({ entreprise: "Eden Nature", adresse: "https://cause.fr/comptable/connexion?email=c%40x.fr" });
  assert.equal(c.objet, "Eden Nature vous donne accès à ses dossiers sur Cause");
  assert.ok(c.texte.includes("https://cause.fr/comptable/connexion"));
  assert.ok(!/[—–·]/.test(c.texte + c.objet), "ni tiret ni point médian dans un texte qu'il lit");
  // Sa capture du 14 décembre : le lien remplit déjà son adresse sur la page.
  assert.ok(!/Tapez/.test(c.texte), "rien à taper : le lien porte déjà son adresse");
});

test("un deux-points ou un point d'interrogation ne passe jamais seul à la ligne (sa capture du 14 décembre)", () => {
  const courriels = [
    courrielDInvitation({ entreprise: "Eden Nature", adresse: "https://cause.fr/comptable/connexion?email=c%40x.fr" }),
    courrielDuCodeComptable("123456"),
  ];
  for (const c of courriels) {
    const tout = `${c.objet}\n${c.texte}`;
    assert.ok(!/ [:?!;]/.test(tout), `une espace ordinaire avant la ponctuation se coupe : ${JSON.stringify(tout.match(/.{0,12} [:?!;]/)?.[0])}`);
  }
});

test("trois formes se téléchargent, pas une de plus", () => {
  assert.ok(estFormeDuDossier("pdf") && estFormeDuDossier("excel") && estFormeDuDossier("fec"));
  assert.equal(estFormeDuDossier("zip"), false);
  assert.equal(estFormeDuDossier("../pdf"), false);
});

test("le cookie du comptable dure ce qu'un navigateur garde de plus long : 400 jours", () => {
  assert.equal(DUREE_DU_COOKIE_COMPTABLE_S, 400 * 86_400);
});

test("le nom d'un dossier, comme dans Mes dossiers justifiés", () => {
  assert.equal(periodeDuDossier({ du: "2026-11-01", au: "2026-11-30" }), "Du 1ᵉʳ novembre 2026 au 30 novembre 2026");
});

test("la ligne d'un client dit combien de dossiers, et jusqu'où va le dernier", () => {
  assert.equal(situationDuClient({ dossiers: 0, dernierAu: null }), "Aucun dossier arrêté pour l’instant.");
  assert.equal(situationDuClient({ dossiers: 1, dernierAu: "2026-11-30" }), "Un dossier, le dernier jusqu’au 30 novembre 2026.");
  assert.equal(situationDuClient({ dossiers: 4, dernierAu: "2026-12-01" }), "4 dossiers, le dernier jusqu’au 1ᵉʳ décembre 2026.");
});

test("la recherche d'un client ignore les accents et les capitales, et une saisie vide rend tout", () => {
  const clients = [{ entreprise: "Élagage Durand" }, { entreprise: "Atelier Démo" }, { entreprise: "Paysages du Val" }];
  assert.deepEqual(clientsTrouves(clients, "elag").map((c) => c.entreprise), ["Élagage Durand"]);
  assert.deepEqual(clientsTrouves(clients, "  DEMO ").map((c) => c.entreprise), ["Atelier Démo"]);
  assert.equal(clientsTrouves(clients, "").length, 3);
  assert.equal(clientsTrouves(clients, "plombier").length, 0);
});

// ─── Le dossier en cours, chez le comptable (lot B1) ─────────────────────────

const ligne = (x: Partial<LigneEnCours>): LigneEnCours => ({
  id: x.libelle ?? "l",
  jour: "2026-12-03",
  montant: "12.50",
  sens: "sortie",
  libelle: "CB",
  contrepartie: null,
  justification: null,
  motif: null,
  ticket: null,
  factureRecue: null,
  pieceJointe: null,
  factureEmise: null,
  acompteRecu: null,
  aJustifier: false,
  piece: false,
  origine: "banque",
  achatDAilleurs: null,
  ...x,
});
const vente = (x: Partial<RangDuRegistre>): RangDuRegistre => ({
  numero: "2026-0041",
  genre: "facture",
  facture: "2026-0041",
  date: "2026-12-02",
  client: "Mme Durand",
  chantier: null,
  categorie: null,
  parTaux: [],
  acomptes: [],
  tvaDueALEmission: 0,
  ht: 15000,
  tva: 3000,
  ttc: 18000,
  payeeLe: null,
  enPartie: false,
  reste: 18000,
  ...x,
});

test("le mot de la pièce : la justification d'abord, la facture de Cause ensuite", () => {
  assert.equal(motDeLaPiece(ligne({ justification: "ticket", ticket: { fournisseur: "LEROY", facture: false } })), "Ticket");
  // La facture d'un fournisseur entrée aux achats (migration 0248) garde son nom.
  assert.equal(titreDeLaPiece(ligne({ justification: "ticket", ticket: { fournisseur: "Pépinière des Coteaux", facture: true } })), "Facture Pépinière des Coteaux");
  // Un ticket effacé ne se nomme plus « Ticket ».
  assert.equal(motDeLaPiece(ligne({ justification: "ticket" })), "Aucune pièce");
  assert.equal(motDeLaPiece(ligne({ justification: "facture_hors_atlas", pieceJointe: {} })), "Facture du fournisseur");
  assert.equal(motDeLaPiece(ligne({ sens: "entree", justification: "facture_hors_atlas", pieceJointe: {} })), "Facture faite hors de Cause");
  assert.equal(motDeLaPiece(ligne({ sens: "entree", factureEmise: { numero: "2026-0041" } })), "Facture 2026-0041");
  assert.equal(motDeLaPiece(ligne({ justification: "ticket_perdu" })), "Ticket perdu");
  // Sa réponse du 23 décembre 2026 : sa facture d'acompte faite, l'acompte se nomme par elle.
  assert.equal(motDeLaPiece(ligne({ sens: "entree", acompteRecu: { devis: "D-2026-018", piece: "D-2026-018", facture: null } })), "Acompte du devis n° D-2026-018");
  assert.equal(motDeLaPiece(ligne({ sens: "entree", acompteRecu: { devis: "D-2026-018", piece: "D-2026-018", facture: "F2026-000001" } })), "Facture d'acompte F2026-000001");
  // Sans devis (sa « La A » du 28 décembre 2026, migration 0274), sa pièce est
  // sa facture d'acompte, née avec lui : jamais « Acompte du devis n° null ».
  const sansDevis = { devis: null, piece: "F2026-000003", facture: null };
  assert.equal(motDeLaPiece(ligne({ sens: "entree", acompteRecu: sansDevis })), "Facture d'acompte F2026-000003");
  assert.equal(origineDeLAcompte(sansDevis), "émise par Cause");
});

test("une ligne de banque ouvre la facture, ou la facture d'acompte, qu'elle paie ; sa pièce jointe passe avant", () => {
  const r = rangsDuDossierEnCours({
    lignes: [
      ligne({ id: "l-fac", sens: "entree", factureEmise: { numero: "2026-0041" } }),
      ligne({ id: "l-aco", sens: "entree", acompteRecu: { devis: "D-2026-018", piece: "D-2026-018", facture: "F2026-000001" } }),
      ligne({ id: "l-dev", sens: "entree", acompteRecu: { devis: "D-2026-019", piece: "D-2026-019", facture: null } }),
      ligne({ id: "l-sans-devis", sens: "entree", acompteRecu: { devis: null, piece: "F2026-000003", facture: null } }),
      ligne({ id: "l-jointe", sens: "entree", piece: true, factureEmise: { numero: "2026-0042" } }),
      // La justification d'abord, comme son mot : la facture ne s'ouvre pas à sa place.
      ligne({ id: "l-motif", sens: "entree", justification: "motif", motif: "pret", factureEmise: { numero: "2026-0043" } }),
    ],
    ventes: [], facturesDAcompte: [], ventesDAvant: [], annulations: [],
  });
  assert.deepEqual(r.banque.map((b) => [b.cle, b.ouvre]), [["l-fac", "facture-2026-0041"], ["l-aco", "acompte-F2026-000001"], ["l-dev", null], ["l-sans-devis", "acompte-F2026-000003"], ["l-jointe", "l-jointe"], ["l-motif", null]]);
  assert.deepEqual(pieceDuRang(r, "acompte-F2026-000001"), { genre: "acompte", numero: "F2026-000001" });
  assert.equal(r.banque[1]!.situation.endsWith("facture d'acompte F2026-000001."), true, r.banque[1]!.situation);
});

test("une facture d'acompte faite après l'arrêt du dossier de sa ligne ne la renomme pas", () => {
  const faite = { numero: "F2026-000001", creeeLe: new Date("2026-12-10T10:00:00Z") };
  assert.equal(factureQuiNommeLAcompte(faite, null), "F2026-000001", "en cours, la ligne ne prend pas sa facture d'acompte");
  assert.equal(factureQuiNommeLAcompte(faite, new Date("2026-12-10T10:00:00Z")), "F2026-000001");
  assert.equal(factureQuiNommeLAcompte(faite, new Date("2026-12-09T18:00:00Z")), null, "faite après l'arrêt, elle renomme la ligne rangée");
  assert.equal(factureQuiNommeLAcompte(null, null), null);
});

test("le titre d'une entrée : sa banque la nomme, un ticket entré seul se nomme par sa pièce", () => {
  // Le libellé d'un ticket seul dit comment il a été payé : trois tickets non dits s'appelaient tous « Paiement non dit ».
  assert.equal(titreDeLEntree(ligne({ origine: "ticket", libelle: "Paiement non dit", contrepartie: "Cedeo", justification: "ticket", ticket: { fournisseur: "Cedeo", facture: false } })), "Ticket Cedeo");
  assert.equal(titreDeLEntree(ligne({ origine: "ticket", libelle: "Paiement non dit", justification: "ticket_perdu" })), "Ticket perdu");
  assert.equal(titreDeLEntree(ligne({ libelle: "CB LEROY 03/12", justification: "ticket", ticket: { fournisseur: "Leroy Merlin", facture: false } })), "CB LEROY 03/12");
  // Une ligne de banque sans texte prend le nom de qui l'a reçue, faute de mieux : rien d'inventé.
  assert.equal(titreDeLEntree(ligne({ libelle: "", contrepartie: "SARL DURAND" })), "SARL DURAND");
  assert.equal(titreDeLEntree(ligne({ libelle: "", contrepartie: null })), "");
});

// Son choix B du 22 décembre 2026 (planche sans-banque-quatre-choix, « Chez ta comptable ») :
// sous « Paiement », le ticket entré seul dit sa pièce ET comment il a été payé.
test("chez son comptable, un ticket entré seul se nomme par sa pièce et son paiement", () => {
  assert.equal(nomChezLeComptable(ligne({ origine: "ticket", libelle: "Payé par carte", contrepartie: "Point P", justification: "ticket", ticket: { fournisseur: "Point P", facture: false } })), "Ticket Point P, payé par carte");
  assert.equal(nomChezLeComptable(ligne({ origine: "ticket", libelle: "Paiement non dit", justification: "ticket", ticket: { fournisseur: "Quincaillerie Moreau", facture: false } })), "Ticket Quincaillerie Moreau, paiement non dit");
  assert.equal(nomChezLeComptable(ligne({ origine: "ticket", libelle: "Payé à la banque le 03/12", justification: "ticket", ticket: { fournisseur: "Cedeo", facture: true } })), "Facture Cedeo, payée à la banque le 03/12");
  assert.equal(nomChezLeComptable(ligne({ origine: "ticket", libelle: "Pas encore payé", justification: "ticket", ticket: { fournisseur: "Cedeo", facture: true } })), "Facture Cedeo, pas encore payée");
  // Une ligne de banque garde son texte : il dit déjà le paiement.
  assert.equal(nomChezLeComptable(ligne({ libelle: "CB LEROY 03/12", justification: "ticket", ticket: { fournisseur: "Leroy Merlin", facture: false } })), "CB LEROY 03/12");
  assert.equal(nomChezLeComptable(ligne({ libelle: "", contrepartie: "SARL DURAND" })), "SARL DURAND");
});

test("les trois rangées : ventes du registre, achats justifiés, toutes les lignes de la banque", () => {
  const r = rangsDuDossierEnCours({
    lignes: [
      ligne({ libelle: "CB LEROY", montant: "48.11", justification: "ticket", ticket: { fournisseur: "LEROY MERLIN", facture: false } }),
      ligne({ libelle: "CB POSTE", aJustifier: true }),
      ligne({ libelle: "VIR DURAND", sens: "entree", montant: "180.00", factureEmise: { numero: "2026-0041" } }),
    ],
    ventes: [vente({}), vente({ numero: "AV-2026-0003", genre: "avoir", date: "2026-12-04", ttc: -2400 })],
    facturesDAcompte: [], ventesDAvant: [],
    annulations: [],
  });
  assert.deepEqual(
    r.ventes.map((v) => [v.nom, v.situation, v.montant]),
    [
      ["Facture n\u00b0\u00a02026-0041", "Le 2 décembre, Mme Durand.", "180,00\u00a0€"],
      ["Avoir n\u00b0\u00a0AV-2026-0003", "Le 4 décembre, Mme Durand.", "\u221224,00\u00a0€"],
    ]
  );
  assert.deepEqual(r.achats.map((a) => [a.nom, a.situation, a.montant]), [["Ticket LEROY MERLIN", "Le 3 décembre.", "\u221248,11\u00a0€"]]);
  assert.deepEqual(
    r.banque.map((b) => [b.nom, b.situation, b.montant, b.sansPiece]),
    [
      ["CB LEROY", "Le 3 décembre, ticket LEROY MERLIN.", "\u221248,11\u00a0€", false],
      ["CB POSTE", "Le 3 décembre, sans pièce.", "\u221212,50\u00a0€", true],
      ["VIR DURAND", "Le 3 décembre, facture 2026-0041.", "+180,00\u00a0€", false],
    ]
  );
});

// Sa règle du 20 décembre 2026 : le dossier se remplit sans banque.
test("sans banque : le ticket entré seul est un achat et pas une ligne de banque ; la ligne qui paie un achat d'avant, l'inverse ; la facture d'avant payée dit quand", () => {
  const r = rangsDuDossierEnCours({
    lignes: [
      ligne({ id: "t-seul", origine: "ticket", libelle: "Payé par carte", jour: "2026-12-05", montant: "36.00", justification: "ticket", ticket: { fournisseur: "POINT P", facture: false }, piece: true }),
      ligne({ id: "l-paie", libelle: "CB POINT P", jour: "2026-12-04", montant: "120.00", justification: "ticket", ticket: { fournisseur: "POINT P", facture: false }, achatDAilleurs: "paye" }),
      ligne({ id: "t-payee", origine: "ticket", libelle: "Payé par virement, achat du 10/11/2026", jour: "2026-12-08", montant: "480.00", justification: "ticket", ticket: { fournisseur: "KILOUTOU", facture: true }, piece: true, achatDAilleurs: "paye" }),
    ],
    ventes: [],
    facturesDAcompte: [], ventesDAvant: [vente({ numero: "2026-0030", date: "2026-11-20", payeeLe: "2026-12-06" }), vente({ numero: "2026-0031", date: "2026-11-25", payeeLe: "2026-12-07", enPartie: true })],
    annulations: [],
  });
  assert.deepEqual(r.achats.map((a) => [a.cle, a.nom, a.situation, a.montant]), [
    ["t-seul", "Ticket POINT P, payé par carte", "Le 5 décembre.", "\u221236,00\u00a0€"],
    ["t-payee", "Facture KILOUTOU, payée par virement, achat du 10/11/2026", "Le 8 décembre.", "\u2212480,00\u00a0€"],
  ]);
  assert.deepEqual(r.banque.map((b) => b.cle), ["l-paie"]);
  assert.deepEqual(
    r.ventes.map((v) => [v.situation, v.ouvre]),
    [
      ["Le 20 novembre, Mme Durand, payée le 6 décembre.", "facture-2026-0030"],
      ["Le 25 novembre, Mme Durand, payée en partie le 7 décembre.", "facture-2026-0031"],
    ]
  );
  assert.equal(situationDeLaRangee("achats", r.achats), "2 pièces.");
});

test("la ligne sous chaque rangée compte ce qu'elle porte, au singulier comme au pluriel", () => {
  const r = rangsDuDossierEnCours({ lignes: [ligne({ libelle: "A", aJustifier: true }), ligne({ libelle: "B" })], ventes: [vente({}), vente({ numero: "2026-0042" }), vente({ numero: "AV-1", genre: "avoir", ttc: -100 })], facturesDAcompte: [], ventesDAvant: [], annulations: [] });
  assert.equal(situationDeLaRangee("ventes", r.ventes), "2 factures, 1 avoir.");
  assert.equal(situationDeLaRangee("achats", r.achats), "Aucune pièce pour l\u2019instant.");
  assert.equal(situationDeLaRangee("banque", r.banque), "2 lignes, 1 sans pièce.");
  assert.equal(situationDeLaRangee("banque", r.banque.slice(1)), "1 ligne, justifiée.");
  assert.equal(situationDeLaRangee("banque", []), "Aucune ligne pour l\u2019instant.");
});

// Son choix du 22 décembre 2026 (`appli/soignee/annulations-chez-la-comptable.html`, A).
test("un règlement annulé se lit sous les factures, se compte à part, et ouvre SA facture", () => {
  const annulation = { cle: "r1-1", facture: "2026-0030", jour: "2026-12-22", client: "Mme Durand", nom: "Acompte par chèque", origine: "dossier de novembre", montant: 60000, reste: 120000 };
  const r = rangsDuDossierEnCours({ lignes: [], ventes: [vente({})], facturesDAcompte: [], ventesDAvant: [], annulations: [annulation] });
  assert.deepEqual(r.ventes.at(-1), {
    cle: "annulation-r1-1",
    jour: "2026-12-22",
    nom: "Acompte par chèque annulé",
    situation: "Le 22 décembre, Mme Durand. Dossier de novembre, reste dû 1\u00a0200,00\u00a0€.",
    montant: "\u2212600,00\u00a0€",
    sansPiece: false,
    ouvre: "facture-2026-0030",
  });
  assert.equal(situationDeLaRangee("ventes", r.ventes), "1 facture, 1 annulation.");
  assert.equal(situationDeLaRangee("ventes", r.ventes.slice(1)), "1 annulation.");
  assert.deepEqual(pieceDuRang(r, "facture-2026-0030"), { genre: "facture", numero: "2026-0030" });
  assert.equal(piecesTrouvees(rangsCherches(r), "600,00").length, 1, "la recherche de l'exercice ne trouve pas l'annulation par son montant");
  for (const q of ["2026-0030", "0030"]) assert.deepEqual(piecesTrouvees(rangsCherches(r), q).map((x) => x.cle), ["annulation-r1-1"], `« ${q} » ne trouve pas l'annulation par sa facture`);
});

// Trouvé en fusionnant ce lot avec celui des acomptes : un acompte qu'aucune
// facture n'avait repris s'annule sous son devis, sans facture à ouvrir.
test("un acompte annulé sous son devis ne dit chez le cabinet ni reste dû ni facture à ouvrir", () => {
  const annulation = { cle: "a1-1", facture: "D-2026-018", jour: "2026-12-22", client: "Mme Durand", nom: "Acompte par chèque", origine: "dossier de novembre", montant: 60000, reste: null };
  const rang = rangsDuDossierEnCours({ lignes: [], ventes: [], facturesDAcompte: [], ventesDAvant: [], annulations: [annulation] }).ventes[0]!;
  assert.equal(rang.situation, "Le 22 décembre, Mme Durand. Dossier de novembre.");
  assert.equal(rang.ouvre, null);
});

// Son choix A du 23 décembre 2026 (`appli/soignee/factures-d-acompte-au-dossier.html`).
test("une facture d'acompte se range à son numéro parmi les factures, se compte à part, et s'ouvre comme elles", () => {
  const acompte = { numero: "F2026-000001", date: "2026-11-20", creeeLe: new Date("2026-11-20T10:00:00Z"), client: "SARL Bâtir Ouest", devis: "D-2026-004", travaux: null, paiementId: "p1", payeLe: "2026-11-20", parTaux: [{ taux: "20.00", ht: 90000, tva: 18000 }], ht: 90000, tva: 18000, ttc: 108000, dAbordLePlusHaut: false };
  const r = rangsDuDossierEnCours({ lignes: [], ventes: [vente({ numero: "F2026-000002", date: "2026-11-25" }), vente({ numero: "F2026-000000", date: "2026-11-02" })], facturesDAcompte: [acompte], ventesDAvant: [], annulations: [] });
  assert.deepEqual(r.ventes.map((x) => x.cle), ["facture-F2026-000000", "acompte-F2026-000001", "facture-F2026-000002"], "la facture d'acompte n'est pas à son rang dans la suite des numéros");
  const rang = r.ventes[1]!;
  assert.equal(rang.nom, "Facture d'acompte n\u00b0\u00a0F2026-000001");
  assert.equal(rang.montant, "1\u00a0080,00\u00a0€");
  assert.equal(rang.situation, "Le 20 novembre, SARL Bâtir Ouest. Devis D-2026-004.");
  assert.equal(situationDeLaRangee("ventes", r.ventes), "2 factures, 1 facture d'acompte.");
  assert.deepEqual(pieceDuRang(r, "acompte-F2026-000001"), { genre: "acompte", numero: "F2026-000001" });
  assert.equal(pieceDuRang(r, "acompte-F2026-000009"), null, "une facture d'acompte hors du dossier s'ouvre");
  assert.deepEqual(piecesTrouvees(rangsCherches(r), "D-2026-004").map((x) => x.cle), ["acompte-F2026-000001"], "la recherche ne trouve pas la facture d'acompte par son devis");
  assert.deepEqual(piecesTrouvees(rangsCherches(r), "000001").map((x) => x.cle), ["acompte-F2026-000001"], "la recherche ne trouve pas la facture d'acompte par la fin de son numéro");
});

test("sans devis, la facture d'acompte se dit par ses travaux chez sa comptable", () => {
  const acompte = { numero: "F2026-000003", date: "2026-11-20", creeeLe: new Date("2026-11-20T10:00:00Z"), client: "Mme Garnier", devis: null, travaux: "Terrasse Garnier", paiementId: "p3", payeLe: "2026-11-20", parTaux: [{ taux: "10.00", ht: 50000, tva: 5000 }, { taux: "20.00", ht: 12500, tva: 2500 }], ht: 62500, tva: 7500, ttc: 70000, dAbordLePlusHaut: false };
  const r = rangsDuDossierEnCours({ lignes: [], ventes: [], facturesDAcompte: [acompte], ventesDAvant: [], annulations: [] });
  assert.equal(r.ventes[0]?.situation, "Le 20 novembre, Mme Garnier. Terrasse Garnier.");
  assert.deepEqual(pieceDuRang(r, "acompte-F2026-000003"), { genre: "acompte", numero: "F2026-000003" });
});

test("« En cours » dit depuis quand ; arrêté le jour même, il n'a encore rien", () => {
  assert.equal(situationDuDossierEnCours({ du: "2026-12-01", au: "2026-12-15" }), "Depuis le 1ᵉʳ décembre 2026.");
  assert.equal(situationDuDossierEnCours({ du: "2026-12-16", au: "2026-12-15" }), "Prochain dossier à partir du 16 décembre 2026.");
});

// Le rangement par exercice (planche `appli/soignee/comptable-acces.html`,
// validée le 8 décembre 2026) : le client, l'exercice, puis ses dossiers.
test("un exercice se nomme comme chez le comptable, et la ligne dit quand il se clôt", () => {
  assert.equal(nomDeLExercice(2026, 12), "2026");
  assert.equal(nomDeLExercice(2027, 3), "2026-2027");
  assert.equal(situationDeLExercice({ forme: "SARL", moisFin: 3 }), "SARL, exercice clos le 31 mars.");
  assert.equal(situationDeLExercice({ forme: null, moisFin: 12 }), "Exercice clos le 31 décembre.");
  assert.equal(situationDeLExercice({ forme: "  ", moisFin: 6 }), "Exercice clos le 30 juin.");
});

test("les exercices d'un client, le plus récent d'abord, et ses dossiers rangés dans le leur", () => {
  const dossiers = [
    { du: "2026-04-01", au: "2026-06-30" },
    { du: "2025-12-01", au: "2026-01-15" }, // arrêté avant le 15 décembre 2026 : à cheval
    { du: "2025-01-01", au: "2025-11-30" },
  ];
  assert.deepEqual(exercicesDuClient({ dossiers, enCours: { du: "2026-07-01", au: "2026-12-15" }, moisFin: 12 }), [2026, 2025]);
  // Le dossier en cours peut ouvrir un exercice qu'aucun arrêt n'a encore touché.
  assert.deepEqual(exercicesDuClient({ dossiers, enCours: { du: "2027-01-01", au: "2027-01-03" }, moisFin: 12 }), [2027, 2026, 2025]);
  assert.deepEqual(exercicesDuClient({ dossiers: [], enCours: null, moisFin: 12 }), []);
  // Un dossier à cheval se range dans les DEUX exercices qu'il touche : il manquerait à l'un sinon.
  assert.deepEqual(dossiersDeLExercice(dossiers, 2026, 12).map((d) => d.du), ["2026-04-01", "2025-12-01"]);
  assert.deepEqual(dossiersDeLExercice(dossiers, 2025, 12).map((d) => d.du), ["2025-12-01", "2025-01-01"]);
  // Une société close au 31 mars : avril 2026 ouvre l'exercice 2027.
  assert.deepEqual(exercicesDuClient({ dossiers, enCours: null, moisFin: 3 }), [2027, 2026, 2025]);
});

// ─── Ouvrir une pièce depuis le dossier en cours (lot B) ─────────────────────

test("chaque rang dit ce qu'il ouvre : la vente par son numéro, la ligne par elle-même, rien sans pièce", () => {
  const r = rangsDuDossierEnCours({
    lignes: [
      ligne({ id: "l-ticket", justification: "ticket", ticket: { fournisseur: "LEROY MERLIN", facture: false }, piece: true }),
      // Une facture reçue en tableur se range aux achats, mais n'a rien à montrer.
      ligne({ id: "l-tableur", justification: "facture", factureRecue: { societe: "POINT P" } }),
      ligne({ id: "l-sans", aJustifier: true }),
      ligne({ id: "l-vir", sens: "entree", montant: "180.00", factureEmise: { numero: "2026-0041" } }),
    ],
    ventes: [vente({}), vente({ numero: "AV-2026-0003", genre: "avoir", ttc: -2400 })],
    facturesDAcompte: [], ventesDAvant: [],
    annulations: [],
  });
  assert.deepEqual(r.ventes.map((v) => v.ouvre), ["facture-2026-0041", "avoir-AV-2026-0003"]);
  assert.deepEqual(r.achats.map((a) => [a.cle, a.ouvre]), [["l-ticket", "l-ticket"], ["l-tableur", null]]);
  // Le virement d'un client s'ouvre sur la facture qu'il paie.
  assert.deepEqual(r.banque.map((b) => b.ouvre), ["l-ticket", null, null, "facture-2026-0041"]);
});

test("seul un rang de la liste s'ouvre, et il dit où est sa pièce", () => {
  const rangs = rangsDuDossierEnCours({
    lignes: [
      ligne({ id: "6f1c2a90-1111-4c4c-8a8a-000000000001", justification: "ticket", ticket: { fournisseur: "LEROY", facture: false }, piece: true }),
      ligne({ id: "6f1c2a90-1111-4c4c-8a8a-000000000002", aJustifier: true }),
      ligne({ id: "6f1c2a90-1111-4c4c-8a8a-000000000003", sens: "entree", factureEmise: { numero: "2025-0099" } }),
    ],
    ventes: [vente({}), vente({ numero: "AV-1", genre: "avoir", ttc: -100 })],
    facturesDAcompte: [], ventesDAvant: [],
    annulations: [],
  });
  assert.deepEqual(pieceDuRang(rangs, "6f1c2a90-1111-4c4c-8a8a-000000000001"), { ligne: "6f1c2a90-1111-4c4c-8a8a-000000000001" });
  assert.deepEqual(pieceDuRang(rangs, "facture-2026-0041"), { genre: "facture", numero: "2026-0041" });
  assert.deepEqual(pieceDuRang(rangs, "avoir-AV-1"), { genre: "avoir", numero: "AV-1" });
  // Une facture d'avant le dossier, que le virement paie : elle s'ouvre par lui.
  assert.deepEqual(pieceDuRang(rangs, "facture-2025-0099"), { genre: "facture", numero: "2025-0099" });
  // Une ligne sans pièce, une facture d'ailleurs, un identifiant inventé : rien.
  assert.equal(pieceDuRang(rangs, "6f1c2a90-1111-4c4c-8a8a-000000000002"), null);
  assert.equal(pieceDuRang(rangs, "facture-2026-0099"), null);
  assert.equal(pieceDuRang(rangs, "avoir-2026-0041"), null);
  assert.equal(pieceDuRang(rangs, ""), null);
});

test("l'exercice choisi vient de l'adresse s'il est le sien, sinon c'est le plus récent", () => {
  assert.equal(exerciceChoisi("2025", [2026, 2025]), 2025);
  assert.equal(exerciceChoisi(undefined, [2026, 2025]), 2026);
  assert.equal(exerciceChoisi("2019", [2026, 2025]), 2026);
  assert.equal(exerciceChoisi("2025x", [2026, 2025]), 2026);
  assert.equal(exerciceChoisi("2025", []), null);
});

// La revue du 20 décembre 2026 : « Fermer », depuis la vérification d'un
// dossier de l'exercice passé, ramenait à l'exercice du jour, où sa carte
// n'est pas : elle tombait en haut d'un autre exercice.
test("un dossier arrêté s'ouvre dans SON exercice, sur sa carte", () => {
  assert.equal(adresseDuDossierArrete("acc", { id: "d1", au: "2025-12-31" }, 12), "/comptable/clients/acc?exercice=2025#dossier-d1");
  assert.equal(adresseDuDossierArrete("acc", { id: "d2", au: "2026-03-31" }, 3), "/comptable/clients/acc?exercice=2026#dossier-d2");
  assert.equal(adresseDuDossierArrete("acc", { id: "d3", au: "2026-04-30" }, 3), "/comptable/clients/acc?exercice=2027#dossier-d3");
});

// ─── Chercher une pièce sur l'exercice (lot B) ───────────────────────────────
// Sa planche du 8 décembre : « un numéro de facture, un nom, un montant
// (« 1250 » trouve 1 250,00 €). C'est par le montant qu'un comptable cherche
// une pièce. »

const DE_L_EXERCICE = (() => {
  const r = rangsDuDossierEnCours({
    lignes: [
      ligne({ id: "l-leroy", jour: "2026-11-14", libelle: "CB LEROY MERLIN", montant: "48.11", justification: "ticket", ticket: { fournisseur: "LEROY MERLIN", facture: false }, piece: true }),
      ligne({ id: "l-pointp", jour: "2026-12-05", libelle: "CB 0412 MANTES", montant: "1250.00", justification: "facture", factureRecue: { societe: "POINT P" } }),
      ligne({ id: "l-gros", jour: "2026-10-02", libelle: "VIR ÉLAGAGE", sens: "entree", montant: "12500.00" }),
      ligne({ id: "l-petit", jour: "2026-09-20", libelle: "CB PEAGE", montant: "125.00" }),
      // Sa règle du 20 décembre 2026 : sans banque, le ticket entre quand même au dossier.
      ligne({ id: "t-brico", origine: "ticket", jour: "2026-12-03", libelle: "Payé par carte", montant: "36.00", justification: "ticket", ticket: { fournisseur: "BRICO DEPOT", facture: false }, piece: true }),
    ],
    ventes: [vente({ numero: "2026-0012", date: "2026-12-01", client: "Mme Durand", ttc: 125040 })],
    facturesDAcompte: [], ventesDAvant: [],
    annulations: [],
  });
  return rangsCherches(r);
})();
const noms = (saisie: string) => piecesTrouvees(DE_L_EXERCICE, saisie).map((p) => p.nom);

test("un ticket entré sans banque se trouve, et chaque entrée ne sort qu'une fois", () => {
  // Son choix B du 22 décembre 2026 : chez elle, la pièce et comment elle a été payée.
  assert.deepEqual(noms("brico"), ["Ticket BRICO DEPOT, payé par carte"]);
  assert.deepEqual(noms("36"), ["Ticket BRICO DEPOT, payé par carte"]);
  // Le ticket Leroy est payé par sa ligne : il sort par elle, pas une seconde fois par les achats.
  assert.deepEqual(noms("leroy"), ["CB LEROY MERLIN"]);
  const cles = DE_L_EXERCICE.map((p) => p.cle);
  assert.equal(new Set(cles).size, cles.length);
});

test("« 1250 » trouve 1 250,00 €, et ni 12 500 € ni 125 €", () => {
  assert.deepEqual(noms("1250"), ["CB 0412 MANTES", "Facture n\u00b0\u00a02026-0012"]);
  assert.deepEqual(noms("1 250,00 €"), ["CB 0412 MANTES"]);
  assert.deepEqual(noms("1250.0"), ["CB 0412 MANTES"]);
  assert.deepEqual(noms("1250,4"), ["Facture n\u00b0\u00a02026-0012"]);
  // La revue du 20 décembre 2026 : le point des milliers, comme partout où il tape un chiffre (`chiffre-saisi.ts`).
  assert.deepEqual(noms("1.250,00"), ["CB 0412 MANTES"]);
  assert.deepEqual(noms("1\u202f250,4 \u20ac"), ["Facture n\u00b0\u00a02026-0012"]);
});

test("un montant se cherche sans son signe, une dépense comme une rentrée", () => {
  assert.deepEqual(noms("48,11"), ["CB LEROY MERLIN"]);
  assert.deepEqual(noms("\u221248,1"), ["CB LEROY MERLIN"]);
  assert.deepEqual(noms("12500"), ["VIR ÉLAGAGE"]);
});

test("un numéro de facture se trouve en entier ou par sa fin", () => {
  assert.deepEqual(noms("2026-0012"), ["Facture n\u00b0\u00a02026-0012"]);
  assert.deepEqual(noms("0012"), ["Facture n\u00b0\u00a02026-0012"]);
});

test("un nom se trouve dans la ligne ou dans sa pièce, sans accents ni capitales", () => {
  assert.deepEqual(noms("leroy"), ["CB LEROY MERLIN"]);
  assert.deepEqual(noms("  Élagage "), ["VIR ÉLAGAGE"]);
  // Le libellé de la banque ne dit pas Point P : sa pièce, si.
  assert.deepEqual(noms("point p"), ["CB 0412 MANTES"]);
  assert.deepEqual(noms("durand"), ["Facture n\u00b0\u00a02026-0012"]);
  assert.deepEqual(noms("plombier"), []);
});

test("les plus récentes d'abord, et rien tant qu'elle n'a rien écrit", () => {
  assert.deepEqual(noms("cb"), ["CB 0412 MANTES", "CB LEROY MERLIN", "CB PEAGE"]);
  assert.deepEqual(noms(""), []);
  assert.deepEqual(noms("   "), []);
});

test("le titre compte ce qu'elle a trouvé, et dit quand il en montre moins", () => {
  assert.equal(piecesTrouveesEnMots(0), "Rien sur cet exercice");
  assert.equal(piecesTrouveesEnMots(1), "1 pièce trouvée");
  assert.equal(piecesTrouveesEnMots(30), "30 pièces trouvées");
  assert.equal(piecesTrouveesEnMots(48), "48 pièces trouvées, les 30 plus récentes");
});

console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
if (failed) process.exit(1);
