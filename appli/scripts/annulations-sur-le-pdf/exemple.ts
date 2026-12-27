// Les quatre PDF de la planche « Les annulations sur le PDF »
// (`appli/soignee/annulations-sur-le-pdf.html`), sur un compte fictif. Son
// choix du 15 décembre 2026 : un règlement retiré après l'arrêt d'un dossier
// s'annule au suivant (`ARCHITECTURE.md` §752). Le FEC le porte, pas le PDF.
// L'exemple est celui de `scripts/test-tva-au-paiement-e2e.ts`, « LA CROIX APRÈS
// L'ARRÊT » : 600,00 € par chèque, rangés en novembre, retirés en décembre.
//   aujourdhui : le PDF de décembre d'avant son choix, sans annulation ;
//   a          : le même appel, avec une ligne de plus, au 5112. La page naît
//                d'elle-même : le PDF n'en a pas pour ce compte sans elle ;
//   b          : a, et « Les annulations » au sommaire ;
//   c          : SON CHOIX, codé le 22 décembre 2026 : un tableau dans le
//                registre des ventes, et sa ligne au sommaire. C'est le vrai code.
// b demande un sommaire que le code n'a pas : il est composé par une COPIE du
// même fichier, où l'ajout de `AJOUTS_DE_B` est posé. Un repère disparu du code
// lève, au lieu de rendre un PDF sans l'ajout.
// Rien n'est écrit dans la base ni dans `src/`. Les écritures du FEC, tirées de
// la vraie `ecrituresDuDossier`, s'affichent pour comparer. Usage :
//   npx tsx appli/scripts/annulations-sur-le-pdf/exemple.ts <dossier de sortie>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { composerDossierComptable, type DonneesDossier, type LignePourLeDossier } from "../../../src/server/pdf/dossier-comptable-pdf";
import type { RangDuRegistre } from "../../../src/lib/dossier-du-comptable";
import { annulationsAuRegistre } from "../../../src/lib/annulations-au-registre";
import { ecrituresDuDossier } from "../../../src/lib/fec-import";
import type { Correction } from "../../../src/lib/ecritures-correctives";
import { l, ticket } from "../_lignes-du-dossier-fictif";

const S = resolve(process.argv[2]!);
mkdirSync(S, { recursive: true });
const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

const paiement = { numero: "F2026-000047", client: "M. Petit", categorie: null, tvaDue: 20000, paiement: { moyen: "virement" as const, montant: 120000, cle: "banque" as const } };
const lignes: LignePourLeDossier[] = [
  l({ ref: "F2026-000047", jour: "2026-12-11", libelle: "VIR SEPA M PETIT", sens: "entree", ttc: 120000, ht: 120000, cle: "clients", compte: "411", achat: false, tiers: "M. Petit", facture: paiement, justificatif: "facture-emise", pieceEnMots: "Facture F2026-000047", piece: { genre: "facture-emise", numero: "F2026-000047" } }),
  l({ ref: "A 001", jour: "2026-12-04", libelle: "CB BRICOMARCHE", ttc: 5400, ht: 4500, tva: 900, cle: "materiaux", compte: "601", compteTva: "44566", tiers: "Bricomarché", pieceDate: "2026-12-04", piece: ticket("Bricomarché", "2026-12-04", "54.00", "9.00") }),
  l({ ref: "A 002", jour: "2026-12-08", libelle: "CB TOTALENERGIES", ttc: 6240, ht: 5200, tva: 1040, cle: "carburant", compte: "6061", compteTva: "44566", tiers: "TotalEnergies", pieceDate: "2026-12-08", piece: ticket("TotalEnergies", "2026-12-08", "62.40", "10.40") }),
];
const periode: RangDuRegistre[] = [
  { numero: "F2026-000047", genre: "facture", facture: "F2026-000047", date: "2026-12-07", client: "M. Petit", chantier: "Taille de haie", categorie: null, parTaux: [{ taux: "20.00", ht: 100000, tva: 20000 }], ht: 100000, tva: 20000, ttc: 120000, acomptes: [], tvaDueALEmission: 0, payeeLe: "2026-12-11", enPartie: false, reste: 0 },
];
/** L'annulation, telle que le dossier de décembre la reçoit (`correctionsDuDossier`). La facture de Mme Durand : 1 800,00 €, de novembre. */
const annulation: Correction = {
  reglementId: "r1",
  jour: "2026-12-09",
  saisieLe: new Date("2026-12-09T17:00:00Z"),
  facture: "F2026-000041",
  client: "Mme Durand",
  moyen: "cheque",
  numero: null,
  compte: "chequesAEncaisser",
  reprise: null,
  montant: 60000,
  tva: 10000,
  categorie: null,
  acompteHt: null,
  surSonDevis: false,
  jourDOrigine: "2026-11-18",
  saisieDOrigine: new Date("2026-11-18T17:00:00Z"),
  virementId: null,
};
/**
 * La ligne de A. `piecePayee` l'écarte des « Dépenses » de la première page
 * (`estUneDepense`) : une sortie du 5112 n'est pas une dépense. `sansLigne`
 * nomme la colonne « Paiement » : aucune ligne de banque ne la porte.
 */
const ligneAnnulee = l({
  ref: "F2026-000041",
  jour: annulation.jour,
  libelle: "Mme Durand, acompte retiré après le dossier de novembre",
  ttc: annulation.montant,
  cle: "chequesAEncaisser",
  compte: "5112",
  achat: false,
  tiers: "Mme Durand",
  justificatif: "facture-emise",
  piece: { genre: "facture-emise", numero: "F2026-000041" },
  piecePayee: { dejaEcrit: false },
  sansLigne: { paiement: null, apport: 0 },
});
const comptes = { clients: "411", acomptesRecus: "4191", fournisseurs: "401", banque: "512", caisse: "530", ventes: "706", tvaCollectee: "44571", tvaEnAttente: "44574", tvaDeductible: "44566", tvaImmobilisations: "44562", tvaAutoliquidee: "4452", chequesAEncaisser: "5112", cartesAEncaisser: "5115", aClasser: "471", apport: "108" };
const donnees: DonneesDossier = {
  entreprise: { nom: "Atelier Démo", siret: null, adresse: "1 rue de l'Essai, 75000 Paris" },
  banque: "Banque Démo",
  du: "2026-12-01",
  au: "2026-12-31",
  rangeLe: "2026-12-31",
  gardeJusquAu: "2036-12-31",
  lignes,
  ventes: { periode, avant: [] },
  facturesDAcompte: [],
  piecesDesAcomptes: new Map(),
  annulations: [],
  corrections: [],
  comptes,
  exigibilite: "encaissements",
  regime: "encaissements",
  franchise: false,
  enAttente: 0,
  encaisse: 120000,
};

/** Ce que b ajoute au code, juste avant un repère qui n'y est qu'une fois : sa ligne du sommaire mène à la page du 5112. */
const AJOUTS_DE_B: [string, string][] = [
  [
    `    ...(perdus.length > 0 ? [{ cle: "perdus" as const`,
    `    { cle: "chequesAEncaisser" as const, compte: "", nom: "Les annulations", pastille: null, pieces: "1", total: "-600,00 €", teinte: SORTIE },\n`,
  ],
];

async function copieAvecLeSommaire(): Promise<typeof composerDossierComptable> {
  let source = readFileSync(`${RACINE}/src/server/pdf/dossier-comptable-pdf.ts`, "utf8")
    .replace(/from "@\//g, `from "${RACINE}/src/`)
    .replace(`from "../logger"`, `from "${RACINE}/src/server/logger"`)
    .replace(`from "./image-du-pdf"`, `from "${RACINE}/src/server/pdf/image-du-pdf"`)
    .replace(`from "pdf-lib"`, `from "${RACINE}/node_modules/pdf-lib/cjs/index.js"`);
  for (const [repere, ajout] of AJOUTS_DE_B) {
    if (source.split(repere).length !== 2) throw new Error(`Le repère « ${repere.trim()} » n'est plus une fois et une seule dans le code du PDF.`);
    source = source.replace(repere, () => `${ajout}${repere}`);
  }
  const chemin = `${S}/copie-b.ts`;
  writeFileSync(chemin, source);
  return (await import(pathToFileURL(chemin).href)).composerDossierComptable;
}

/** C, son choix du 22 décembre 2026, telle que le code la compose depuis. */
const auRegistre = annulationsAuRegistre({
  annulations: [{ ...annulation, apport: 0 }],
  factures: [{ numero: "F2026-000041", date: "2026-11-16", client: "Mme Durand", chantier: null, parTaux: [], ht: 150000, tva: 30000, ttc: 180000, emiseLe: null, categorie: null, avoirs: [], paiements: [] }],
  fenetre: { du: donnees.du, au: donnees.au, debut: "2026-11-01", apres: new Date("2026-11-30T20:00:00Z"), jusqua: new Date("2026-12-31T20:00:00Z") },
  arrets: [{ du: "2026-11-01", au: "2026-11-30", arreteLe: new Date("2026-11-30T20:00:00Z") }],
  noms: new Map([[annulation.reglementId, "Acompte"]]),
  compte: (cle) => comptes[cle],
});

void (async () => {
  const avec = { ...donnees, lignes: [...lignes, ligneAnnulee] };
  const sorties = {
    aujourdhui: await composerDossierComptable(donnees),
    a: await composerDossierComptable(avec),
    b: await (await copieAvecLeSommaire())(avec),
    c: await composerDossierComptable({ ...donnees, annulations: auRegistre }),
  };
  for (const [nom, { pdf }] of Object.entries(sorties)) writeFileSync(`${S}/${nom}.pdf`, pdf);
  const ecritures = ecrituresDuDossier({ du: donnees.du, au: donnees.au, exigibilite: "encaissements", franchise: false, comptes, ventes: periode, lignes, reglements: [], corrections: [{ ...annulation, apport: 0 }], rectifications: [], facturesDAcompte: new Map() });
  for (const e of ecritures.filter((x) => x.piece === annulation.facture)) console.log(`FEC ${e.journal} ${e.date} ${e.compte} débit ${e.debit / 100} crédit ${e.credit / 100} ${e.lib}`);
})();
