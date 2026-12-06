/* =======================================================================
   Le papier d'une pièce en franchise : aucune TVA n'y apparaît.

   **Sa A du 6 décembre 2026**, corrigée par la recherche
   (`docs/franchise-tva-ce-que-dit-la-loi.md`) : « les bénéficiaires de la
   franchise ne peuvent faire apparaître la TVA sur les factures » (BOFiP,
   BOI-TVA-DECLA-40-10-20, § 53), et une TVA écrite est DUE (§ 60). Le papier
   d'avant imprimait « TVA % » à 0 et « TOTAL TTC » dans les colonnes, une
   ligne « TVA 0 % » sous le total, et « Total TTC ».

   Ce contrôle tient, sans base :
     1. devis, facture et contrat en franchise : ni colonne de TVA, ni « TTC »
        nulle part, « Total HT » et la phrase de la loi gardés ;
     2. la facture d'une entreprise assujettie, et celle d'une sous-traitance,
        INCHANGÉES : le contrôle sait rougir dans les deux sens.

   L'avoir prend la même réponse (`sousFranchise`) et les mêmes options ; sa
   fabrique ne rend pas de trace, il a été regardé en image.
   ======================================================================= */
import assert from "node:assert/strict";
import { composerDevisPdf, type DevisPdfData } from "../src/server/pdf/devis-pdf";
import { composerFacturePdf, type FacturePdfData } from "../src/server/pdf/facture-pdf";
import { composerContratPdf, type DonneesContratPdf } from "../src/server/pdf/contrat-pdf";
import type { TraceDocument } from "../src/server/pdf/document-commun";

const PIECE = {
  numeroCommercial: "2026-0012",
  numeroVersion: 1,
  statut: "envoye",
  dateEmission: "2026-12-06",
  validiteJours: 30,
  entrepriseNom: "Eden Nature",
  entrepriseAdresse: "10 rue des Artisans, 78200 Buchelay",
  entrepriseSiret: "123 456 789 00012",
  entrepriseTelephone: "06 00 00 00 00",
  entrepriseEmail: "contact@exemple.fr",
  entrepriseIban: null,
  clientNom: "Mme Durand",
  clientAdresse: "3 allée des Lilas, 78711 Mantes-la-Ville",
  clientTelephone: null,
  adresseChantier: "3 allée des Lilas, 78711 Mantes-la-Ville",
  conditionsPaiement: null,
  devise: "EUR",
  regimeTva: "franchise",
  tauxTva: "0.00",
  totalHt: "792.00",
  totalTva: "0.00",
  totalTtc: "792.00",
  mainDoeuvreHt: "300.00",
  lignes: [
    { libelle: "Taille de haie", quantite: "42", unite: "ml", prixUnitaire: "9.50", montant: "399.00", tauxTva: "0.00" },
    { libelle: "Évacuation des déchets verts", quantite: "1", unite: "forfait", prixUnitaire: "393.00", montant: "393.00", tauxTva: "0.00" },
  ],
};
const FACTURE = { ...PIECE, numeroCommercial: "F2026-0008", statut: "emise", dateEcheance: "2027-01-05" };
const MENTION = "TVA non applicable, art. 293 B du CGI.";

const tout = (trace: TraceDocument) => trace.textes.map((t) => t.contenu).join(" ");
const enTete = (trace: TraceDocument, contenu: string) => trace.textes.find((t) => t.contenu.replace(/\s/g, "") === contenu.replace(/\s/g, ""));

let echecs = 0;
async function cas(nom: string, f: () => Promise<void>) {
  try {
    await f();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

function sansAucuneTva(trace: TraceDocument, quoi: string) {
  const texte = tout(trace);
  assert.ok(!enTete(trace, "TVA %"), `${quoi} : la colonne « TVA % » est imprimée`);
  assert.ok(!/TTC/.test(texte), `${quoi} : « TTC » est imprimé, or aucune taxe n'est comprise : ${texte.slice(0, 300)}`);
  assert.ok(!/TVA\s+0\s*%/.test(texte), `${quoi} : une ligne « TVA 0 % » est imprimée`);
  assert.ok(enTete(trace, "TOTAL HT"), `${quoi} : la colonne « TOTAL HT » a disparu`);
  assert.ok(enTete(trace, "P.U. HT"), `${quoi} : la colonne « P.U. HT » a disparu`);
  const prix = enTete(trace, "P.U. HT")!;
  const total = enTete(trace, "TOTAL HT")!;
  assert.ok(total.x > prix.x, `${quoi} : « TOTAL HT » n'est plus à droite du prix`);
}

async function main() {
  console.log("Le papier d'une pièce en franchise");

  await cas("la facture : ni colonne de TVA, ni « TTC », Total HT et la phrase de la loi", async () => {
    const { trace } = await composerFacturePdf(FACTURE as unknown as FacturePdfData);
    sansAucuneTva(trace, "facture");
    const texte = tout(trace);
    assert.ok(texte.includes("Total à payer"), "le total ne s'appelle pas « Total à payer »");
    assert.ok(texte.includes("Total HT"), "la ligne « Total HT » a disparu");
    assert.ok(texte.replace(/\s+/g, " ").includes(MENTION), "la phrase de la loi manque");
    assert.ok(texte.includes("main d’œuvre :"), "la main d'œuvre n'est plus donnée sans « TTC »");
  });

  await cas("le devis : la même chose", async () => {
    const { trace } = await composerDevisPdf(PIECE as unknown as DevisPdfData);
    sansAucuneTva(trace, "devis");
    const texte = tout(trace);
    assert.ok(texte.includes("Total à payer"), "le total ne s'appelle pas « Total à payer »");
    assert.ok(texte.replace(/\s+/g, " ").includes(MENTION), "la phrase de la loi manque");
  });

  await cas("le contrat : la même chose, mensualités comprises", async () => {
    const { trace } = await composerContratPdf({
      ...PIECE,
      statut: "envoye",
      dateDuDocument: "2026-12-06",
      reconduit: true,
      facturation: "mois",
      periode: { debut: "2027-03-01", dureeMois: 12 },
      prestations: [{ libelle: "Tonte et ébarbage", famille: null, mois: [4, 5, 6, 7, 8, 9, 10], foisParMois: 2, prixPassageHt: "45.00" }],
    } as unknown as DonneesContratPdf);
    sansAucuneTva(trace, "contrat");
    const texte = tout(trace).replace(/\s+/g, " ");
    assert.ok(texte.includes("Total du contrat"), "le total ne s'appelle pas « Total du contrat »");
    assert.ok(texte.includes(MENTION), "la phrase de la loi manque");
  });

  await cas("une entreprise assujettie : ses colonnes et son « Total TTC », inchangés", async () => {
    const { trace } = await composerFacturePdf({
      ...FACTURE,
      regimeTva: "assujettie",
      tauxTva: "10.00",
      totalTva: "79.20",
      totalTtc: "871.20",
      lignes: PIECE.lignes.map((l) => ({ ...l, tauxTva: "10.00" })),
    } as unknown as FacturePdfData);
    assert.ok(enTete(trace, "TVA %"), "la colonne « TVA % » a disparu");
    assert.ok(enTete(trace, "TOTAL TTC"), "la colonne « TOTAL TTC » a disparu");
    const texte = tout(trace);
    assert.ok(texte.includes("Total TTC"), "le « Total TTC » a disparu");
    assert.ok(!texte.includes("TVA non applicable"), "la phrase de la franchise est imprimée");
  });

  await cas("la sous-traitance : ses colonnes gardées, « Total à payer », sa mention", async () => {
    const { trace } = await composerFacturePdf({
      ...FACTURE,
      regimeTva: "assujettie",
      autoliquidation: true,
    } as unknown as FacturePdfData);
    assert.ok(enTete(trace, "TVA %"), "la colonne « TVA % » a disparu d'une sous-traitance");
    const texte = tout(trace);
    assert.ok(texte.includes("Total à payer"), "le total d'une sous-traitance a changé de nom");
    assert.ok(!texte.includes("TVA non applicable"), "une sous-traitance porte la phrase de la franchise");
  });

  if (echecs > 0) {
    console.log(`\n${echecs} cas en échec`);
    process.exit(1);
  }
  console.log("\nTout est vert.");
}
main();
