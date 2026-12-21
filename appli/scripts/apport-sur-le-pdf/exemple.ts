// Les trois PDF de la planche « L'apport sur le PDF »
// (`appli/soignee/sans-banque-suite.html`), composés par le VRAI chemin du
// dossier (`composerDossierComptable`) sur un compte fictif. Son « 1 oui » du
// 21 décembre 2026 : le PDF doit dire l'apport que le FEC écrit au 108.
// Un ticket de 380,00 € payé en espèces quand la caisse n'avait que 362,00 € :
// le FEC écrit 362,00 € au 530 et 18,00 € d'apport (`fec-import.ts`). Le PDF
// d'aujourd'hui ne dit que « Payé en espèces ».
//   aujourdhui : la ligne telle que le lot la compose ;
//   a          : la ligne le dit, « dont 18,00 € d'apport personnel » ;
//   b          : la ligne le dit, et l'apport a aussi sa ligne à la page du 108,
//                là où vont déjà les virements qu'il fait de sa poche.
// Dans a et b, le bandeau de la première page ne parle plus des « lignes de la
// banque » d'un dossier qui n'en a aucune : seul ce texte est réécrit sur la
// page composée, dans la police et la couleur du bandeau (le reste est le PDF
// tel quel). Rien n'est écrit dans la base. Usage :
//   npx tsx appli/scripts/apport-sur-le-pdf/exemple.ts <dossier de sortie>
// puis `pdftoppm -r 110 -png <dossier>/<variante>.pdf <dossier>/<variante>`.
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { charte } from "../../../src/lib/chartes";
import { composerDossierComptable, type LignePourLeDossier } from "../../../src/server/pdf/dossier-comptable-pdf";
import type { RangDuRegistre } from "../../../src/lib/dossier-du-comptable";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });

const base = { tvaNonLue: false, tiers: null, pieceDate: null, achat: true, facture: null, justificatif: "ticket" as const, pieceEnMots: "Ticket", ticketPerdu: false, motif: null, ecart: { genre: "inconnu" as const } };
const ticket = (fournisseur: string, date: string, totalTtc: string, tva: string) => ({ genre: "ticket" as const, fournisseur, facture: false, date, totalTtc, tva, photo: null, photoNette: null, lignes: null });
const l = (x: Partial<LignePourLeDossier> & { ref: string; jour: string; libelle: string; ttc: number }): LignePourLeDossier =>
  ({ sens: "sortie", ht: x.ttc, tva: 0, cle: "aClasser", compte: "471", compteTva: null, piece: null, ...base, ...x }) as LignePourLeDossier;

const quincaillerie = ticket("Quincaillerie Martin", "2026-12-10", "380.00", "63.33");
const lignes = (variante: "aujourdhui" | "a" | "b"): LignePourLeDossier[] => [
  l({ ref: "A 001", jour: "2026-12-04", libelle: "Payé par carte", ttc: 5400, ht: 4500, tva: 900, cle: "materiaux", compte: "601", compteTva: "44566", tiers: "Bricomarché", pieceDate: "2026-12-04", sansLigne: { paiement: "banque", apport: 0 }, piece: ticket("Bricomarché", "2026-12-04", "54.00", "9.00") }),
  l({
    ref: "A 002",
    jour: "2026-12-10",
    libelle: variante === "aujourdhui" ? "Payé en espèces" : "Payé en espèces, dont un apport personnel de 18,00 €",
    ttc: 38000,
    ht: 31667,
    tva: 6333,
    cle: "materiaux",
    compte: "601",
    compteTva: "44566",
    tiers: "Quincaillerie Martin",
    pieceDate: "2026-12-10",
    sansLigne: { paiement: "caisse", apport: 1800 },
    piece: quincaillerie,
  }),
  l({ ref: "A 003", jour: "2026-12-08", libelle: "Payé par carte", ttc: 6240, ht: 5200, tva: 1040, cle: "carburant", compte: "6061", compteTva: "44566", tiers: "TotalEnergies", pieceDate: "2026-12-08", sansLigne: { paiement: "banque", apport: 0 }, piece: ticket("TotalEnergies", "2026-12-08", "62.40", "10.40") }),
  // B : la part payée de sa poche, à la page de l'apport, avec sa pièce.
  ...(variante === "b"
    ? [l({ ref: "A 002", jour: "2026-12-10", libelle: "Payé de sa poche, la caisse n'avait que 362,00 €", sens: "entree", ttc: 1800, cle: "apport", compte: "108", achat: false, tiers: "Quincaillerie Martin", sansLigne: { paiement: "caisse", apport: 0 }, piece: quincaillerie })]
    : []),
];
// La vente du mois, payée en espèces : la caisse qu'il avait.
const ventes: RangDuRegistre[] = [
  { numero: "F2026-000012", genre: "facture", facture: "F2026-000012", date: "2026-12-02", client: "Mme Durand", chantier: "Taille de haie", parTaux: [{ taux: "10.00", ht: 32909, tva: 3291 }], ht: 32909, tva: 3291, ttc: 36200, payeeLe: "2026-12-02", enPartie: false, reste: 0 },
];
const comptes = { clients: "411", fournisseurs: "401", banque: "512", caisse: "530", ventes: "706", tvaCollectee: "44571", tvaEnAttente: "44574", tvaDeductible: "44566", tvaImmobilisations: "44562", tvaAutoliquidee: "4452", chequesAEncaisser: "5112", cartesAEncaisser: "5115", aClasser: "471", apport: "108" };

void (async () => {
  for (const variante of ["aujourdhui", "a", "b"] as const) {
    const { pdf } = await composerDossierComptable({
      entreprise: { nom: "Atelier Démo", siret: null, adresse: "1 rue de l'Essai, 75000 Paris" },
      banque: null,
      du: "2026-12-01",
      au: "2026-12-31",
      // L'aperçu d'un dossier en cours : composé ce jour, gardé dix ans.
      rangeLe: "2026-12-21",
      gardeJusquAu: "2036-12-31",
      lignes: lignes(variante),
      ventes: { periode: ventes, avant: [] },
      comptes,
      exigibilite: "encaissements",
      franchise: false,
      enAttente: 0,
      // La vente de 362,00 € payée en espèces, seul encaissement du mois.
      encaisse: 36200,
    });
    writeFileSync(`${S}/${variante}.pdf`, variante === "aujourdhui" ? pdf : await bandeauSansBanque(pdf, `${S}/${variante}.pdf`));
  }
})();

/** Le bandeau proposé, posé à la place exacte de l'ancien texte (lu par `pdftotext -bbox`). */
async function bandeauSansBanque(pdf: Uint8Array, chemin: string): Promise<Uint8Array> {
  writeFileSync(chemin, pdf);
  const boites = execFileSync("pdftotext", ["-f", "1", "-l", "1", "-bbox", chemin, "-"], { encoding: "utf8" });
  const mots = [...boites.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)].map((m) => ({ x0: +m[1]!, y0: +m[2]!, x1: +m[3]!, y1: +m[4]!, t: m[5]! }));
  const debut = mots.findIndex((m, i) => m.t === "Chaque" && mots[i + 2]?.t === "de" && mots[i + 4]?.t === "banque");
  if (debut < 0) throw new Error("Le bandeau « Chaque ligne de la banque » est introuvable sur la première page.");
  const fin = mots.findIndex((m, i) => i > debut && m.t === "perdu.");
  const [a, z] = [mots[debut]!, mots[fin]!];
  const doc = await PDFDocument.load(pdf);
  const page = doc.getPage(0);
  const H = page.getHeight();
  const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  page.drawRectangle({ x: a.x0 - 1, y: H - z.y1 - 2, width: z.x1 - a.x0 + 2, height: z.y1 - a.y0 + 4, color: hex(charte("origine").jetons.carteVertFond) });
  // Le texte du bandeau : Helvetica gras, 11 points, l'encre verte du bandeau (`dossier-comptable-pdf.ts`).
  page.drawText("Chaque achat a son justificatif. Aucune banque n'est reliée.", { x: a.x0, y: H - z.y1 + 2.6, size: 11, font: await doc.embedFont(StandardFonts.HelveticaBold), color: hex("#2f4a26") });
  return doc.save();
}
