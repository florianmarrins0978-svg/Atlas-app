// Le dossier d'exemple de la planche de l'aperçu, en TROIS fichiers, par le
// même chemin que `arreterLeDossier` : le PDF (`composerDossierComptable`),
// l'Excel (`feuillesDuDossier`) et le FEC (`ecrituresDuDossier`,
// `texteDuFec`). Sa remarque du 1er décembre 2026 : *« ils sont où les autres
// documents, le FEC et le PDF ? Il y en avait 3. Et ils ont pas tous la même
// tête. »* Rien n'est écrit dans la base. Usage :
//   npx tsx appli/scripts/apercu-du-dossier/exemple.ts <dossier de sortie>
// puis `pdftoppm -r 110 -png <dossier>/dossier.pdf <dossier>/page`.
import { writeFileSync, mkdirSync } from "node:fs";
import { composerDossierComptable, type LignePourLeDossier } from "../../../src/server/pdf/dossier-comptable-pdf";
import { ecrituresDuDossier, nomDuFec, texteDuFec } from "../../../src/lib/fec-import";
import { feuillesDuDossier, nomDeLExcel } from "../../../src/lib/excel-du-dossier";
import { encaisseDuDossier, type RangDuRegistre } from "../../../src/lib/dossier-du-comptable";
import type { CleCompta } from "../../../src/lib/categories-comptables";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });

const base = { tvaNonLue: false, tiers: null, pieceDate: null, achat: false, facture: null, justificatif: "ticket" as const, pieceEnMots: "Ticket", ticketPerdu: false, motif: null, ecart: { genre: "juste" as const } };
const ticket = (fournisseur: string, date: string, totalTtc: string, tva: string) => ({ genre: "ticket" as const, fournisseur, facture: false, date, totalTtc, tva, photo: null, photoNette: null, lignes: null });
const l = (x: Partial<LignePourLeDossier> & { ref: string; jour: string; libelle: string; ttc: number }): LignePourLeDossier =>
  ({ sens: "sortie", ht: x.ttc, tva: 0, cle: "aClasser", compte: "471", compteTva: null, piece: null, ...base, ...x }) as LignePourLeDossier;
const lignes = [
  l({ ref: "A 201", jour: "2026-11-03", libelle: "CB TOTALENERGIES MANTES", ttc: 6240, ht: 5200, tva: 1040, cle: "carburant", compte: "6061", compteTva: "44566", piece: ticket("TotalEnergies", "2026-11-03", "62.40", "10.40") }),
  l({ ref: "A 202", jour: "2026-11-12", libelle: "CB ESSO BUCHELAY", ttc: 5810, ht: 4842, tva: 968, cle: "carburant", compte: "6061", compteTva: "44566", piece: ticket("Esso", "2026-11-12", "58.10", "9.68") }),
  l({ ref: "A 203", jour: "2026-11-07", libelle: "CB POINT P MANTES", ttc: 18600, ht: 15500, tva: 3100, cle: "materiaux", compte: "601", compteTva: "44566", piece: ticket("Point P", "2026-11-07", "186.00", "31.00") }),
  l({ ref: "A 204", jour: "2026-11-20", libelle: "PRLV MAAF ASSURANCES", ttc: 4250, cle: "assurances", compte: "616", justificatif: "motif", pieceEnMots: "Par sa nature : une assurance" }),
];
// Une facture du mois, pas encore payée : elle remplit l'onglet Ventes et le journal VT.
const ventes: RangDuRegistre[] = [
  { numero: "F2026-000041", genre: "facture", facture: "F2026-000041", date: "2026-11-18", client: "Mme Lefèvre", chantier: "Taille de haie", parTaux: [{ taux: "10.00", ht: 48000, tva: 4800 }], ht: 48000, tva: 4800, ttc: 52800, acomptes: [], tvaDueALEmission: 0, payeeLe: null, enPartie: false, reste: 52800 },
];
const comptes = { clients: "411", acomptesRecus: "4191", fournisseurs: "401", banque: "512", caisse: "531", ventes: "706", tvaCollectee: "44571", tvaEnAttente: "44574", tvaDeductible: "44566", tvaImmobilisations: "44562", tvaAutoliquidee: "4452", chequesAEncaisser: "5112", cartesAEncaisser: "5115", aClasser: "471", apport: "108" };
const du = "2026-11-01";
const au = "2026-11-30";

void (async () => {
const { pdf, pageDe } = await composerDossierComptable({
  entreprise: { nom: "Eden Nature", siret: null, adresse: "10 rue Denfert Rochereau, 78200 Mantes-la-Jolie" },
  banque: "Banque reliée",
  du,
  au,
  rangeLe: au,
  gardeJusquAu: "2036-11-30",
  lignes,
  ventes: { periode: ventes, avant: [] },
  facturesDAcompte: [],
  piecesDesAcomptes: new Map(),
  annulations: [],
  comptes,
  exigibilite: "encaissements",
  franchise: false,
  enAttente: 0,
  encaisse: encaisseDuDossier([], lignes, []),
});
const ecritures = ecrituresDuDossier({ du, au, exigibilite: "encaissements", franchise: false, comptes, ventes, lignes, reglements: [], corrections: [], facturesDAcompte: new Map() });
const compteDe = (cle: CleCompta) => lignes.find((x) => x.cle === cle)?.compte ?? "";
const feuilles = feuillesDuDossier({ ventes, facturesDAcompte: [], piecesDesAcomptes: new Map(), lignes, ecritures, comptes, compteDesVentes: comptes.ventes, pageDe, compteDe });
const fec = nomDuFec(null, du, au);

writeFileSync(`${S}/dossier.pdf`, pdf);
writeFileSync(`${S}/fec.txt`, texteDuFec(ecritures));
writeFileSync(`${S}/excel.json`, JSON.stringify({ nom: nomDeLExcel(fec), feuilles }));
writeFileSync(`${S}/noms.json`, JSON.stringify({ fec, excel: nomDeLExcel(fec) }));
})();
