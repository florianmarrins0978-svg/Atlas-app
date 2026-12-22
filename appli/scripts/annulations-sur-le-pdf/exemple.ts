// Les quatre PDF de la planche « Les annulations sur le PDF »
// (`appli/soignee/annulations-sur-le-pdf.html`), sur un compte fictif. Son
// choix du 15 décembre 2026 : un règlement retiré après l'arrêt d'un dossier
// s'annule au suivant (`ARCHITECTURE.md` §752). Le FEC le porte, pas le PDF.
// L'exemple est celui de `scripts/test-tva-au-paiement-e2e.ts`, « LA CROIX APRÈS
// L'ARRÊT » : 600,00 € par chèque, rangés en novembre, retirés en décembre.
//   aujourdhui : le PDF de décembre, composé par `composerDossierComptable` ;
//   a          : le même appel, avec une ligne de plus, au 5112. La page naît
//                d'elle-même : le PDF n'en a pas pour ce compte aujourd'hui ;
//   b          : a, et « Les annulations » au sommaire ;
//   c          : ni ligne ni page au 5112 : un tableau dans le registre des
//                ventes, et la même ligne au sommaire.
// b et c demandent un sommaire et un registre que le code n'a pas : ils sont
// composés par une COPIE du même fichier, où seuls les ajouts de `AJOUTS` sont
// posés. Un repère disparu du code lève, au lieu de rendre un PDF sans l'ajout.
// Rien n'est écrit dans la base ni dans `src/`. Les écritures du FEC, tirées de
// la vraie `ecrituresDuDossier`, s'affichent pour comparer. Usage :
//   npx tsx appli/scripts/annulations-sur-le-pdf/exemple.ts <dossier de sortie>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { composerDossierComptable, type DonneesDossier, type LignePourLeDossier } from "../../../src/server/pdf/dossier-comptable-pdf";
import type { RangDuRegistre } from "../../../src/lib/dossier-du-comptable";
import { ecrituresDuDossier } from "../../../src/lib/fec-import";
import type { Correction } from "../../../src/lib/ecritures-correctives";

const S = resolve(process.argv[2]!);
mkdirSync(S, { recursive: true });
const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

const base = { tvaNonLue: false, tiers: null, pieceDate: null, achat: true, facture: null, justificatif: "ticket" as const, pieceEnMots: "Ticket", ticketPerdu: false, motif: null, ecart: { genre: "inconnu" as const } };
const ticket = (fournisseur: string, date: string, totalTtc: string, tva: string) => ({ genre: "ticket" as const, fournisseur, facture: false, date, totalTtc, tva, photo: null, photoNette: null, lignes: null });
const l = (x: Partial<LignePourLeDossier> & { ref: string; jour: string; libelle: string; ttc: number }): LignePourLeDossier =>
  ({ sens: "sortie", ht: x.ttc, tva: 0, cle: "aClasser", compte: "471", compteTva: null, piece: null, ...base, ...x }) as LignePourLeDossier;

const paiement = { numero: "F2026-000047", client: "M. Petit", tvaDue: 20000, paiement: { moyen: "virement" as const, montant: 120000, cle: "banque" as const } };
const lignes: LignePourLeDossier[] = [
  l({ ref: "F2026-000047", jour: "2026-12-11", libelle: "VIR SEPA M PETIT", sens: "entree", ttc: 120000, ht: 120000, cle: "clients", compte: "411", achat: false, tiers: "M. Petit", facture: paiement, justificatif: "facture-emise", pieceEnMots: "Facture F2026-000047", piece: { genre: "facture-emise", numero: "F2026-000047" } }),
  l({ ref: "A 001", jour: "2026-12-04", libelle: "CB BRICOMARCHE", ttc: 5400, ht: 4500, tva: 900, cle: "materiaux", compte: "601", compteTva: "44566", tiers: "Bricomarché", pieceDate: "2026-12-04", piece: ticket("Bricomarché", "2026-12-04", "54.00", "9.00") }),
  l({ ref: "A 002", jour: "2026-12-08", libelle: "CB TOTALENERGIES", ttc: 6240, ht: 5200, tva: 1040, cle: "carburant", compte: "6061", compteTva: "44566", tiers: "TotalEnergies", pieceDate: "2026-12-08", piece: ticket("TotalEnergies", "2026-12-08", "62.40", "10.40") }),
];
const periode: RangDuRegistre[] = [
  { numero: "F2026-000047", genre: "facture", facture: "F2026-000047", date: "2026-12-07", client: "M. Petit", chantier: "Taille de haie", parTaux: [{ taux: "20.00", ht: 100000, tva: 20000 }], ht: 100000, tva: 20000, ttc: 120000, payeeLe: "2026-12-11", enPartie: false, reste: 0 },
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
const comptes = { clients: "411", fournisseurs: "401", banque: "512", caisse: "530", ventes: "706", tvaCollectee: "44571", tvaEnAttente: "44574", tvaDeductible: "44566", tvaImmobilisations: "44562", tvaAutoliquidee: "4452", chequesAEncaisser: "5112", cartesAEncaisser: "5115", aClasser: "471", apport: "108" };
const donnees: DonneesDossier = {
  entreprise: { nom: "Atelier Démo", siret: null, adresse: "1 rue de l'Essai, 75000 Paris" },
  banque: "Banque Démo",
  du: "2026-12-01",
  au: "2026-12-31",
  rangeLe: "2026-12-31",
  gardeJusquAu: "2036-12-31",
  lignes,
  ventes: { periode, avant: [] },
  comptes,
  exigibilite: "encaissements",
  franchise: false,
  enAttente: 0,
  encaisse: 120000,
};

/** Ce que b et c ajoutent au code, chacun posé juste avant un repère qui n'y est qu'une fois. */
const AU_SOMMAIRE = (page: string): [string, string] => [
  `    ...(perdus.length > 0 ? [{ cle: "perdus" as const`,
  `    { cle: "${page}" as const, compte: "", nom: "Les annulations", pastille: null, pieces: "1", total: "-600,00 €", teinte: SORTIE },\n`,
];
const AU_REGISTRE: [string, string] = [
  `  const fin = enLignes([{ t: "Chaque facture se retrouve sous son numéro`,
  `  flux.y -= 6;
  tableau(
    c, flux, suite, "Les annulations",
    [
      { titre: "N°", x: MARGE, aDroite: false },
      { titre: "Retiré le", x: xDate, aDroite: false },
      { titre: "Client, paiement", x: xClient + 34, aDroite: false },
      { titre: "Compte", x: xPayee - 74, aDroite: true },
      { titre: "Montant", x: xPayee, aDroite: true },
      { titre: "Reste dû", x: xReste, aDroite: true },
    ],
    [null],
    () => 28,
    (_r, pg, yb) => {
      ecrire(pg, "F2026-000041", MARGE, yb, p.gras, corpsQuiTient("F2026-000041", p.gras, 8.5, 6, 64), ENCRE, 64);
      ecrire(pg, "09/12/2026", xDate, yb, p.sans, 8.5, ENCRE, 54);
      ecrire(pg, "Mme Durand", xClient + 34, yb, p.gras, 8.5, ENCRE, 200);
      ecrire(pg, "Acompte par chèque, dossier de novembre", xClient + 34, yb - 11, p.sans, 8, ENCRE, 200);
      ecrireADroite(pg, "5112", xPayee - 74, yb, p.sans, 8.5);
      ecrireADroite(pg, "-600,00 €", xPayee, yb, p.gras, 8.5, SORTIE);
      ecrireADroite(pg, "1 800,00 €", xReste, yb, p.gras, 8.5, SORTIE);
    }
  );
`,
];
/** La ligne du sommaire mène à une page que le code connaît déjà : celle du 5112 (b), ou le registre (c). */
const AJOUTS = {
  b: [AU_SOMMAIRE("chequesAEncaisser")],
  // Le sommaire met « Registre des ventes » en gras par sa clé : la ligne des annulations, qui la partage ici, ne l'est pas.
  c: [AU_SOMMAIRE("ventes"), AU_REGISTRE, [`s.cle === "ventes" ? p.gras`, `s.compte !== "" && `] as [string, string]],
};

async function copieAvec(variante: "b" | "c"): Promise<typeof composerDossierComptable> {
  let source = readFileSync(`${RACINE}/src/server/pdf/dossier-comptable-pdf.ts`, "utf8")
    .replace(/from "@\//g, `from "${RACINE}/src/`)
    .replace(`from "../logger"`, `from "${RACINE}/src/server/logger"`)
    .replace(`from "./image-du-pdf"`, `from "${RACINE}/src/server/pdf/image-du-pdf"`)
    .replace(`from "pdf-lib"`, `from "${RACINE}/node_modules/pdf-lib/cjs/index.js"`);
  for (const [repere, ajout] of AJOUTS[variante]) {
    if (source.split(repere).length !== 2) throw new Error(`Le repère « ${repere.trim()} » n'est plus une fois et une seule dans le code du PDF.`);
    source = source.replace(repere, () => `${ajout}${repere}`);
  }
  const chemin = `${S}/copie-${variante}.ts`;
  writeFileSync(chemin, source);
  return (await import(pathToFileURL(chemin).href)).composerDossierComptable;
}

void (async () => {
  const avec = { ...donnees, lignes: [...lignes, ligneAnnulee] };
  const sorties = {
    aujourdhui: await composerDossierComptable(donnees),
    a: await composerDossierComptable(avec),
    b: await (await copieAvec("b"))(avec),
    c: await (await copieAvec("c"))(donnees),
  };
  for (const [nom, { pdf }] of Object.entries(sorties)) writeFileSync(`${S}/${nom}.pdf`, pdf);
  const ecritures = ecrituresDuDossier({ du: donnees.du, au: donnees.au, exigibilite: "encaissements", franchise: false, comptes, ventes: periode, lignes, reglements: [], corrections: [{ ...annulation, apport: 0 }] });
  for (const e of ecritures.filter((x) => x.piece === annulation.facture)) console.log(`FEC ${e.journal} ${e.date} ${e.compte} débit ${e.debit / 100} crédit ${e.credit / 100} ${e.lib}`);
})();
