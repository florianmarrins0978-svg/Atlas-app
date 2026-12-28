import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { composerFacturePdf, type FacturePdfData } from "../src/server/pdf/facture-pdf";
import { bandesDeLaPage, morceauxDuTexte } from "../src/lib/surligner-le-papier";
import { regrouperParPiece, surlignageDeLaPiece } from "../src/lib/tva-par-taux";
import { ALLURE_PAR_DEFAUT, TYPOGRAPHIES } from "../src/lib/allure-documents";

// LA FACTURE OUVERTE DEPUIS « TVA COLLECTÉE », SES LIGNES DE TVA SURLIGNÉES.
//
// Sa demande du 26 décembre 2026 : *« ça ouvre du coup la facture avec la
// ligne surlignée de ce qui correspond à l'encaissé et à la TVA »*. Ces cas
// tiennent la règle sans navigateur, sur le VRAI papier : la facture est
// composée par le générateur de l'appli, son texte lu par pdf.js par la
// fonction même de la visionneuse (`bandesDeLaPage`). Si le papier changeait un libellé
// sans que la page qui surligne le suive, c'est ici que ça rougit.
// La suite navigateur `test-tva-collectee-par-facture-e2e.ts` regarde l'écran.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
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

/** La terrasse de Roux : 400 € à 20 % et 563,03 € à 5,5 %, 1 074 € TTC. */
const TERRASSE: FacturePdfData = {
  numeroCommercial: "F2026-000003",
  dateEmission: "2026-12-21",
  dateEcheance: "2027-01-20",
  numeroDevis: "D2026-000003",
  entrepriseNom: "Atelier d'essai",
  entrepriseAdresse: "1 rue de l'Essai, 75000 Paris",
  entrepriseSiret: "000 000 000 00000",
  clientNom: "M. Roux",
  clientAdresse: "2 rue de l'Essai, 75000 Paris",
  devise: "EUR",
  tauxTva: "20.00",
  totalHt: "963.03",
  totalTva: "110.97",
  totalTtc: "1074.00",
  lignes: [
    { libelle: "Pose de la terrasse", quantite: "1", prixUnitaire: "400.00", montant: "400.00", tauxTva: "20.00" },
    { libelle: "Isolation par l'extérieur", quantite: "1", prixUnitaire: "563.03", montant: "563.03", tauxTva: "5.50" },
  ],
};

async function lirePage(pdf: Uint8Array) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const standardFontDataUrl = `${pathToFileURL(path.resolve("node_modules/pdfjs-dist/standard_fonts")).href}/`;
  const doc = await pdfjs.getDocument({ data: pdf.slice(), standardFontDataUrl }).promise;
  return doc.getPage(1);
}

const categories = [
  { taux: "20.00", ht: "400.00", tva: "80.00" },
  { taux: "5.50", ht: "563.03", tva: "30.97" },
];
// Un règlement à proportion : il se répartit sur les taux de la facture.
const reglement = (ttc: string, tva: string, poids: readonly { taux: string; ht: string; tva: string }[] = categories) => ({
  factureId: "f",
  numeroCommercial: "F2026-000003",
  motif: "paiement" as const,
  dateEmission: "2026-12-21",
  totalTtc: ttc,
  totalTva: tva,
  repartition: { poids },
});

async function main() {
  const { pdf } = await composerFacturePdf(TERRASSE);
  const page = await lirePage(pdf);

  await test("soldée : trois rangées surlignées, les deux TVA et le Total TTC, au bas de la page", async () => {
    const [piece] = regrouperParPiece([reglement("1074.00", "110.97")]);
    const { libelles } = surlignageDeLaPiece(piece!, TERRASSE.totalTtc, "Encaissé en décembre");
    const bandes = await bandesDeLaPage(page, libelles);
    assert.deepEqual(
      bandes.map((b) => b.libelle).sort(),
      ["TVA 20 %", "TVA 5,5 %", "Total TTC"].sort(),
      `le papier ne porte pas les rangées attendues : ${bandes.map((b) => b.libelle).join(", ")}`
    );
    for (const b of bandes) {
      assert.ok(b.haut > 30 && b.haut < 95, `« ${b.libelle} » surligné à ${b.haut.toFixed(1)} % de la hauteur`);
      assert.ok(b.gauche > 40 && b.gauche + b.largeur <= 100, `« ${b.libelle} » déborde de la page`);
    }
  });

  await test("une bande couvre son montant, posé à droite de son libellé", async () => {
    const [bande] = await bandesDeLaPage(page, ["TVA 20 %"]);
    assert.ok(bande, "« TVA 20 % » n'est pas sur le papier");
    // La place du montant se lit ici à part, pour juger la bande d'ailleurs.
    const morceaux = morceauxDuTexte((await page.getTextContent()).items);
    const v = page.getViewport({ scale: 1 });
    const taille = { largeur: v.width, hauteur: v.height };
    const montant = morceaux.find((m) => /80,00/.test(m.texte) && Math.abs(m.y - (taille.hauteur - (bande.haut / 100) * taille.hauteur)) < 20);
    assert.ok(montant, "le montant de la TVA à 20 % manque sur sa rangée");
    const finDuMontant = ((montant.x + montant.largeur) / taille.largeur) * 100;
    assert.ok(bande.gauche + bande.largeur >= finDuMontant, "la bande s'arrête avant la fin du montant");
  });

  await test("les bandes ne se chevauchent pas : chaque rangée a la sienne", async () => {
    const bandes = (await bandesDeLaPage(page, ["TVA 20 %", "TVA 5,5 %", "Total TTC"])).sort((a, b) => a.haut - b.haut);
    for (let i = 1; i < bandes.length; i++) {
      assert.ok(bandes[i - 1]!.haut + bandes[i - 1]!.hauteur <= bandes[i]!.haut + 0.01, `« ${bandes[i - 1]!.libelle} » mord sur « ${bandes[i]!.libelle} »`);
    }
  });

  await test("payée en partie : les TVA seules, le Total TTC reste blanc", async () => {
    const [piece] = regrouperParPiece([reglement("529.35", "54.70")]);
    const { libelles } = surlignageDeLaPiece(piece!, TERRASSE.totalTtc, "Encaissé en décembre");
    assert.deepEqual((await bandesDeLaPage(page, libelles)).map((b) => b.libelle).sort(), ["TVA 20 %", "TVA 5,5 %"].sort());
  });

  await test("autoliquidée : pas de rangée de TVA sur le papier, et le total s'appelle « Total à payer »", async () => {
    const { pdf: autre } = await composerFacturePdf({
      ...TERRASSE,
      autoliquidation: true,
      totalTva: "0.00",
      totalTtc: "963.03",
      lignes: TERRASSE.lignes.map((l) => ({ ...l, tauxTva: "0.00" })),
      tauxTva: "0.00",
    });
    const lu = await lirePage(autre);
    const [piece] = regrouperParPiece([reglement("963.03", "0.00", [{ taux: "0.00", ht: "963.03", tva: "0.00" }])]);
    const { libelles } = surlignageDeLaPiece(piece!, "963.03", "Encaissé en décembre");
    assert.deepEqual((await bandesDeLaPage(lu, libelles)).map((b) => b.libelle), ["Total à payer"]);
  });

  // Une police embarquée peut couper un libellé en plusieurs morceaux de
  // texte : le surligné s'éteindrait pour qui l'a choisie, et pour lui seul.
  await test(`chaque typographie proposée garde ses trois rangées (${TYPOGRAPHIES.length})`, async () => {
    const perdues: string[] = [];
    for (const t of TYPOGRAPHIES) {
      const { pdf: autre } = await composerFacturePdf(TERRASSE, { allure: { ...ALLURE_PAR_DEFAUT, typographie: t.clef } });
      const trouvees = (await bandesDeLaPage(await lirePage(autre), ["TVA 20 %", "TVA 5,5 %", "Total TTC"])).map((b) => b.libelle).sort();
      if (trouvees.join("|") !== ["TVA 20 %", "TVA 5,5 %", "Total TTC"].sort().join("|")) perdues.push(`${t.nom} : ${trouvees.join(", ") || "rien"}`);
    }
    assert.deepEqual(perdues, [], `des typographies perdent leurs rangées :\n   ${perdues.join("\n   ")}`);
  });

  console.log(`\n${passed} réussis, ${failed} échoués`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
