import assert from "node:assert/strict";
import { fichiersDuDossierArrete, fichiersDuZip, nomDuZip, type LigneDuZip } from "../src/lib/zip-du-dossier";
import { nomDuFec } from "../src/lib/fec-import";
import { nomFichierSauvegarde } from "../src/lib/nom-sauvegarde";

// Un dossier arrêté en un .zip, chez la comptable : ce qu'il emporte, rangé
// où, sous quel nom (`src/lib/zip-du-dossier.ts`). Sa planche du 8 décembre
// (`appli/soignee/comptable-acces.html`) en est la référence.

let passed = 0;
let failed = 0;
function test(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (e) {
    console.log(`❌ ${nom}\n   ${e instanceof Error ? e.message : String(e)}`);
    failed++;
  }
}

const NOVEMBRE = { du: "2026-11-01", au: "2026-11-30", fichierCle: "dossiers/pdf-1.pdf", excelCle: "dossiers/excel-1.xlsx", fecCle: "dossiers/fec-1.txt" };
const SIRET = "13302703700018";

const ligne = (x: Partial<LigneDuZip>): LigneDuZip => ({
  sens: "sortie",
  justification: null,
  motif: null,
  ticket: null,
  factureRecue: null,
  pieceJointe: null,
  factureEmise: null,
  acompteRecu: null,
  jour: "2026-11-03",
  libelle: "",
  contrepartie: null,
  cle: "tickets/x.jpg",
  achatDAilleurs: null,
  ...x,
});

test("un mois entier se nomme comme sur sa planche, un dossier de quelques jours par ses jours", () => {
  assert.equal(nomDuZip("Eden Nature", NOVEMBRE), "Eden Nature, novembre 2026.zip");
  assert.equal(nomDuZip("Eden Nature", { du: "2026-11-01", au: "2026-11-15" }), "Eden Nature, du 2026-11-01 au 2026-11-15.zip");
  assert.equal(nomDuZip("Eden Nature", { du: "2026-08-01", au: "2026-08-31" }), "Eden Nature, août 2026.zip");
  // Un « / » dans le nom ferait un dossier de plus à l'extraction.
  assert.equal(nomDuZip("Dupont / Martin", NOVEMBRE), "Dupont Martin, novembre 2026.zip");
  assert.equal(nomDuZip("", NOVEMBRE), "Dossier, novembre 2026.zip");
});

test("les trois fichiers d'un dossier arrêté gardent les noms qu'ils portaient seuls", () => {
  const f = fichiersDuDossierArrete(NOVEMBRE, SIRET);
  assert.deepEqual(f.pdf, { cle: NOVEMBRE.fichierCle, nom: "Dossier justifié du 2026-11-01 au 2026-11-30.pdf" });
  assert.deepEqual(f.fec, { cle: NOVEMBRE.fecCle, nom: "133027037_import_FEC_2026-11.txt" });
  assert.deepEqual(f.excel, { cle: NOVEMBRE.excelCle, nom: "Dossier 2026-11.xlsx" });
  // La règle du mois entier est la même pour le FEC et pour le .zip.
  assert.equal(nomDuFec(SIRET, "2026-11-01", "2026-11-15"), "133027037_import_FEC_2026-11-01_2026-11-15.txt");
  assert.equal(nomDuFec(SIRET, "2026-02-01", "2026-02-28"), "133027037_import_FEC_2026-02.txt");
});

test("rangé dans les dossiers de l'écran, chaque pièce sous le nom de sa planche", () => {
  const chemins = fichiersDuZip({
    ventes: [
      { genre: "facture", numero: "2026-0012", cle: "factures/f12.pdf" },
      { genre: "acompte", numero: "2026-0013", cle: "factures-d-acompte/f13.pdf" },
      { genre: "avoir", numero: "2026-0003", cle: "avoirs/a3.pdf" },
    ],
    lignes: [
      ligne({ justification: "ticket", ticket: { fournisseur: "Leroy Merlin", facture: false }, libelle: "CB LEROY MERLIN", cle: "tickets/t1.JPG" }),
      ligne({ jour: "2026-11-05", justification: "facture", factureRecue: { societe: "Point P" }, cle: "factures-recues/p.pdf" }),
      ligne({ jour: "2026-11-06", justification: "ticket", ticket: { fournisseur: "Pépinière des Coteaux", facture: true }, cle: "tickets/pepiniere.pdf" }),
      ligne({ jour: "2026-11-07", justification: "facture_hors_atlas", pieceJointe: {}, libelle: "PRLV CHÂTEAU D'EAU", cle: "pieces/c.pdf" }),
      ligne({ sens: "entree", jour: "2026-11-09", justification: "facture_hors_atlas", pieceJointe: {}, contrepartie: "Mme Bérénice Roux", cle: "pieces/r.pdf" }),
    ],
    dossier: NOVEMBRE,
    siret: SIRET,
  }).map((f) => f.chemin);
  assert.deepEqual(chemins, [
    "Ventes/facture-2026-0012.pdf",
    "Ventes/facture-d-acompte-2026-0013.pdf",
    "Ventes/avoir-2026-0003.pdf",
    "Ventes/facture-hors-cause-2026-11-09-mme-berenice-roux.pdf",
    "Achats et frais/ticket-2026-11-03-leroy-merlin.jpg",
    "Achats et frais/facture-recue-2026-11-05-point-p.pdf",
    "Achats et frais/facture-recue-2026-11-06-pepiniere-des-coteaux.pdf",
    "Achats et frais/facture-recue-2026-11-07-prlv-chateau-d-eau.pdf",
    "Banque/Dossier justifié du 2026-11-01 au 2026-11-30.pdf",
    "Pour votre logiciel/Dossier 2026-11.xlsx",
    "Pour votre logiciel/133027037_import_FEC_2026-11.txt",
  ]);
});

test("chaque fichier part avec la clé d'où il se lit, et une vente sans PDF se dit absente", () => {
  const fichiers = fichiersDuZip({
    ventes: [{ genre: "facture", numero: "2026-0012", cle: null }],
    lignes: [ligne({ justification: "ticket", ticket: { fournisseur: "Leroy Merlin", facture: false }, cle: "tickets/t1.jpg" })],
    dossier: NOVEMBRE,
    siret: SIRET,
  });
  assert.deepEqual(fichiers.slice(0, 3), [
    { chemin: "Ventes/facture-2026-0012.pdf", cle: null },
    { chemin: "Achats et frais/ticket-2026-11-03-leroy-merlin.jpg", cle: "tickets/t1.jpg" },
    { chemin: "Banque/Dossier justifié du 2026-11-01 au 2026-11-30.pdf", cle: NOVEMBRE.fichierCle },
  ]);
});

// Un achat d'un dossier d'avant, payé dans celui-ci : *« il faut remettre le
// justificatif et la facture à côté pour qu'on sache ce que c'est »* (sa
// demande du 23 décembre 2026). Déjà payé dans un dossier d'avant, sa ligne ne
// fait que le rapprocher : rien à remettre.
test("le paiement d'un achat d'un dossier d'avant en remet la pièce, sous le nom de ce qu'il est", () => {
  const chemins = fichiersDuZip({
    ventes: [],
    lignes: [
      ligne({ justification: "ticket", ticket: { fournisseur: "Leroy Merlin", facture: false }, cle: "tickets/novembre.jpg", achatDAilleurs: "paye" }),
      ligne({ justification: "ticket", ticket: { fournisseur: "Point P", facture: true }, cle: "tickets/point-p.pdf", achatDAilleurs: "paye" }),
      ligne({ justification: "ticket", ticket: { fournisseur: "Kiloutou", facture: true }, cle: "tickets/kiloutou.pdf", achatDAilleurs: "deja-paye" }),
      ligne({ jour: "2026-11-04", justification: "ticket", ticket: { fournisseur: "Cedeo", facture: false }, cle: "tickets/cedeo.jpg" }),
    ],
    dossier: NOVEMBRE,
    siret: SIRET,
  }).map((f) => f.chemin);
  assert.deepEqual(chemins.filter((c) => c.startsWith("Achats")), ["Achats et frais/ticket-paye-2026-11-03-leroy-merlin.jpg", "Achats et frais/facture-payee-2026-11-03-point-p.pdf", "Achats et frais/ticket-2026-11-04-cedeo.jpg"]);
});

test("deux tickets du même jour chez le même fournisseur ne s'écrasent pas, la casse comptant pour rien", () => {
  const ticket = (cle: string, fournisseur: string) => ligne({ justification: "ticket", ticket: { fournisseur, facture: false }, cle });
  const chemins = fichiersDuZip({ ventes: [], lignes: [ticket("t/1.jpg", "LEROY MERLIN"), ticket("t/2.jpg", "Leroy Merlin"), ticket("t/3.jpg", "leroy merlin")], dossier: NOVEMBRE, siret: SIRET }).map((f) => f.chemin);
  assert.deepEqual(chemins.slice(0, 3), ["Achats et frais/ticket-2026-11-03-leroy-merlin.jpg", "Achats et frais/ticket-2026-11-03-leroy-merlin (2).jpg", "Achats et frais/ticket-2026-11-03-leroy-merlin (3).jpg"]);
});

test("une pièce sans nom de tiers garde son genre et son jour, sans tiret pendu", () => {
  const [f] = fichiersDuZip({ ventes: [], lignes: [ligne({ justification: "ticket", ticket: { fournisseur: "", facture: false }, cle: "t/1.png" })], dossier: NOVEMBRE, siret: SIRET });
  assert.equal(f!.chemin, "Achats et frais/ticket-2026-11-03.png");
  const [g] = fichiersDuZip({ ventes: [], lignes: [ligne({ justification: "ticket", ticket: { fournisseur: "Établissements Quincaillerie Mantoisien Fils", facture: false }, cle: "t/2.jpg" })], dossier: NOVEMBRE, siret: SIRET });
  // Coupé à quarante caractères, il tombe sur le tiret d'avant « fils ».
  assert.equal(g!.chemin, "Achats et frais/ticket-2026-11-03-etablissements-quincaillerie-mantoisien.jpg");
});

test("un dossier rangé avant le 24 novembre 2026 n'emporte que son PDF", () => {
  const chemins = fichiersDuZip({ ventes: [], lignes: [], dossier: { ...NOVEMBRE, excelCle: null, fecCle: null }, siret: SIRET }).map((f) => f.chemin);
  assert.deepEqual(chemins, ["Banque/Dossier justifié du 2026-11-01 au 2026-11-30.pdf"]);
});

test("la sauvegarde du patron garde son nom", () => {
  const quand = new Date("2026-12-15T10:00:00Z");
  assert.equal(nomFichierSauvegarde("Eden Nature", quand), "cause-eden-nature-2026-12-15.zip");
  assert.equal(nomFichierSauvegarde("Cause", quand), "cause-2026-12-15.zip");
  assert.equal(nomFichierSauvegarde("!!!", quand), "cause-entreprise-2026-12-15.zip");
});

console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
if (failed) process.exit(1);
