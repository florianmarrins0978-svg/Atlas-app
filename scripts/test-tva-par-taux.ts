import assert from "node:assert/strict";
import Decimal from "decimal.js";
import {
  categoriesDeLAvoir,
  categoriesDeLaFacture,
  recapParTaux,
  regrouperParPiece,
  retirerLesAvoirs,
  surlignageDeLaPiece,
  tauxLisible,
  ventilerParTaux,
  type CategoriePiece,
  type LigneDUnePiece,
} from "../src/lib/tva-par-taux";
import { entreesDuReleve } from "../src/lib/exigibilite-tva";

// **« Il faudrait savoir c'est une TVA à combien »** — le patron, le
// 25 septembre 2026, sur la planche `appli/tva-collectee-a-la-calculette.html`.
//
// Ce que cette suite tient : une ligne du relevé découpée par taux ne change
// JAMAIS la TVA due. La somme des parts retombe au centime sur l'entrée, et
// chaque part se vérifie à la calculette à son propre taux. Le relevé portait
// jusqu'ici la MOYENNE d'une facture mixte (TVA ÷ HT de la facture entière),
// un taux qui n'existe pas.

const somme = (xs: readonly string[]) => xs.reduce((a, x) => a.plus(new Decimal(x)), new Decimal(0)).toFixed(2);
let n = 0;
const cas = (nom: string, f: () => void) => {
  f();
  n++;
  console.log(`  ✓ ${nom}`);
};

// Une facture de jardin qui mêle 10 % (plantes) et 20 % (main d'œuvre).
const lignesMixtes = [
  { montant: "400.00", tauxTva: "20.00" },
  { montant: "100.00", tauxTva: "10.00" },
];
const mixte = categoriesDeLaFacture(lignesMixtes, "20.00", null);

cas("une facture à un seul taux rend une seule part, identique à l'entrée", () => {
  const cats = categoriesDeLaFacture([{ montant: "465.00", tauxTva: null }], "20.00", null);
  assert.deepEqual(ventilerParTaux({ tva: "93.00", ttc: "558.00" }, cats), [
    { taux: "20.00", tva: "93.00", ttc: "558.00" },
  ]);
});

cas("une facture mixte émise entière rend exactement ses deux catégories", () => {
  // 400 à 20 % : 80 de TVA, 480 TTC ; 100 à 10 % : 10 de TVA, 110 TTC.
  const parts = ventilerParTaux({ tva: "90.00", ttc: "590.00" }, mixte);
  assert.deepEqual(parts, [
    { taux: "20.00", tva: "80.00", ttc: "480.00" },
    { taux: "10.00", tva: "10.00", ttc: "110.00" },
  ]);
});

cas("la moyenne n'apparaît jamais : chaque part porte un taux de la facture", () => {
  const parts = ventilerParTaux({ tva: "90.00", ttc: "590.00" }, mixte);
  // TVA ÷ HT de la facture entière : 90 ÷ 500 = 18 %, le taux que l'ancien relevé affichait.
  assert.ok(parts.every((p) => p.taux === "20.00" || p.taux === "10.00"));
});

cas("un acompte sur une facture mixte : les parts retombent au centime, et se vérifient à leur taux", () => {
  const facture = { dateEmission: "2026-09-01", totalHt: "500.00", totalTva: "90.00", totalTtc: "590.00", avoirs: [] };
  const entrees = entreesDuReleve(
    facture,
    [
      { date: "2026-09-05", montant: "296.00" },
      { date: "2026-09-20", montant: "294.00" },
    ],
    "encaissements",
    { methode: "proportion", categories: mixte }
  );
  let tvaTotale = new Decimal(0);
  for (const e of entrees) {
    const parts = ventilerParTaux(e, mixte);
    assert.equal(somme(parts.map((p) => p.ttc)), new Decimal(e.ttc).toFixed(2), "le montant se perd en route");
    assert.equal(somme(parts.map((p) => p.tva)), new Decimal(e.tva).toFixed(2), "la TVA se perd en route");
    for (const p of parts) {
      const attendue = new Decimal(p.ttc).times(new Decimal(p.taux!)).dividedBy(new Decimal(p.taux!).plus(100));
      assert.ok(
        attendue.minus(new Decimal(p.tva)).abs().lessThanOrEqualTo("0.02"),
        `À ${p.taux} %, ${p.ttc} € devraient porter ${attendue.toFixed(2)} € de TVA, la page dit ${p.tva}`
      );
    }
    tvaTotale = tvaTotale.plus(somme(parts.map((p) => p.tva)));
  }
  assert.equal(tvaTotale.toFixed(2), "90.00");
});

cas("un avoir sur la ligne à 10 % : le reste ne se déclare plus qu'à 20 %", () => {
  const avoir = categoriesDeLAvoir({ totalTva: "10.00", lignes: [{ totalHt: "100.00", tauxTva: "10.00" }] });
  assert.deepEqual(avoir, [{ taux: "10.00", ht: "100.00", tva: "10.00" }]);
  const net = retirerLesAvoirs(mixte, [avoir]);
  assert.deepEqual(net, [{ taux: "20.00", ht: "400.00", tva: "80.00" }]);
  assert.deepEqual(ventilerParTaux({ tva: "80.00", ttc: "480.00" }, net), [
    { taux: "20.00", tva: "80.00", ttc: "480.00" },
  ]);
});

cas("un avoir total se répartit sur ses taux et retombe sur ce qu'il retire", () => {
  const avoir = categoriesDeLAvoir({
    totalTva: "90.00",
    lignes: [
      { totalHt: "400.00", tauxTva: "20.00" },
      { totalHt: "100.00", tauxTva: "10.00" },
    ],
  });
  assert.equal(somme(avoir.map((c) => c.tva)), "90.00");
  assert.deepEqual(retirerLesAvoirs(mixte, [avoir]), []);
  // Aux débits, la ligne de l'avoir est NÉGATIVE : les parts le restent.
  const parts = ventilerParTaux({ tva: "-90.00", ttc: "-590.00" }, avoir);
  assert.equal(somme(parts.map((p) => p.tva)), "-90.00");
  assert.ok(parts.every((p) => new Decimal(p.ttc).isNegative()));
});

cas("une remise se répartit comme sur le papier de la facture", () => {
  const cats = categoriesDeLaFacture(lignesMixtes, "20.00", "10");
  assert.deepEqual(cats, [
    { taux: "20.00", ht: "360.00", tva: "72.00" },
    { taux: "10.00", ht: "90.00", tva: "9.00" },
  ]);
});

cas("sans catégorie lisible, le taux reste nul : il ne se devine pas", () => {
  assert.deepEqual(ventilerParTaux({ tva: "12.00", ttc: "72.00" }, []), [{ taux: null, tva: "12.00", ttc: "72.00" }]);
});

cas("le récapitulatif : du plus fort taux au plus faible, « sans taux » en dernier, montant manquant dit", () => {
  const recap = recapParTaux([
    { taux: "10.00", tva: "49.09", ttc: "540.00" },
    { taux: null, tva: "60.00", ttc: null },
    { taux: "20.00", tva: "15.40", ttc: "92.40" },
    { taux: "20", tva: "29.60", ttc: "177.60" },
  ]);
  assert.deepEqual(recap, [
    { taux: "20.00", tva: "45.00", ttc: "270.00", montantManquant: false },
    { taux: "10.00", tva: "49.09", ttc: "540.00", montantManquant: false },
    { taux: null, tva: "60.00", ttc: "0.00", montantManquant: true },
  ]);
});

cas("le taux s'écrit comme il se dit", () => {
  assert.equal(tauxLisible("20.00"), "20 %");
  assert.equal(tauxLisible("5.50"), "5,5 %");
});

// ─── UNE LIGNE PAR FACTURE — sa planche A du 26 décembre 2026 ────────────────
//
// *« c'est hyper brouillon »* : la facture de Roux, payée en trois fois sur
// deux taux, prenait six rangées. Ses chiffres sont ceux du cas posé pour la
// planche (`appli/scripts/tva-collectee-par-facture/poser-le-cas.mjs`) : 400 €
// à 20 % et 563,03 € à 5,5 %, 1 074 € TTC, 110,97 € de TVA.
const terrasse: CategoriePiece[] = [
  { taux: "20.00", ht: "400.00", tva: "80.00" },
  { taux: "5.50", ht: "563.03", tva: "30.97" },
];
const reglement = (date: string, ttc: string, tva: string, numero = "F2026-000003") => ({
  factureId: `id-${numero}`,
  numeroCommercial: numero,
  motif: "paiement" as const,
  dateEmission: date,
  totalTtc: ttc,
  totalTva: tva,
});
// Des lignes du relevé qui se répartissent au prorata de ces poids, comme un
// règlement à proportion (`entreesDuReleve`, `repartition`).
const pese = <L extends Omit<LigneDUnePiece, "repartition">>(ls: readonly L[], poids: (l: L) => readonly CategoriePiece[]) =>
  ls.map((l) => ({ ...l, repartition: { poids: poids(l) } }));
// La TVA de chaque règlement comme `entreesDuReleve` la compte : au prorata
// du TTC, et le dernier porte le reliquat.
const roux = [reglement("2026-12-23", "44.65", "4.61"), reglement("2026-12-23", "500.00", "51.66"), reglement("2026-12-21", "529.35", "54.70")];

cas("une facture payée en trois fois fait UNE pièce, au total de ses règlements", () => {
  const pieces = regrouperParPiece(pese(roux, () => terrasse));
  assert.equal(pieces.length, 1);
  assert.equal(pieces[0]!.lignes.length, 3);
  assert.equal(pieces[0]!.totalTtc, "1074.00");
  assert.equal(pieces[0]!.totalTva, "110.97");
  // Ses jours, du premier au dernier règlement, quel que soit l'ordre du relevé.
  assert.deepEqual([pieces[0]!.premierJour, pieces[0]!.dernierJour], ["2026-12-21", "2026-12-23"]);
});

cas("soldée dans la période, la pièce retombe au centime sur les taux que la facture imprime", () => {
  const [piece] = regrouperParPiece(pese(roux, () => terrasse));
  assert.deepEqual(piece!.parts, [
    { taux: "20.00", tva: "80.00", ttc: "480.00" },
    { taux: "5.50", tva: "30.97", ttc: "594.00" },
  ]);
});

cas("les parts d'une pièce font toujours son total, au centime", () => {
  const [piece] = regrouperParPiece(pese(roux.slice(0, 2), () => terrasse));
  assert.equal(somme(piece!.parts.map((p) => p.ttc)), piece!.totalTtc);
  assert.equal(somme(piece!.parts.map((p) => p.tva)), piece!.totalTva);
});

cas("chaque ligne pèse son propre montant : un petit écart ne compte pas comme la facture entière", () => {
  // Un règlement de 100 € au taux plein, et un écart de 10 € tout à 5,5 %.
  const lignes = [reglement("2026-12-20", "100.00", "16.67"), { ...reglement("2026-12-20", "10.55", "0.55"), motif: "emission" as const }];
  const cats = (l: (typeof lignes)[number]): CategoriePiece[] =>
    l.motif === "emission" ? [{ taux: "5.50", ht: "10.00", tva: "0.55" }] : [{ taux: "20.00", ht: "500.00", tva: "100.00" }];
  const [piece] = regrouperParPiece(pese(lignes, cats));
  assert.deepEqual(piece!.parts, [
    { taux: "20.00", tva: "16.67", ttc: "100.00" },
    { taux: "5.50", tva: "0.55", ttc: "10.55" },
  ]);
});

cas("un avoir, un acompte sur devis et une autre facture restent des pièces à part, dans l'ordre du relevé", () => {
  const lignes = [
    reglement("2026-12-17", "479.00", "70.00", "F2026-000002"),
    { ...reglement("2026-12-16", "-110.00", "-10.00", "A2026-000001"), motif: "avoir" as const },
    { factureId: null, numeroCommercial: "D2026-000004", motif: "acompte" as const, dateEmission: "2026-12-15", totalTtc: "120.00", totalTva: "20.00" },
    { factureId: null, numeroCommercial: "D2026-000004", motif: "acompte" as const, dateEmission: "2026-12-10", totalTtc: "120.00", totalTva: "20.00" },
    reglement("2026-12-09", "300.00", "35.00", "F2026-000002"),
  ];
  const cats = (l: (typeof lignes)[number]): CategoriePiece[] =>
    l.motif === "avoir" ? [{ taux: "10.00", ht: "100.00", tva: "10.00" }] : [{ taux: "20.00", ht: "100.00", tva: "20.00" }];
  const pieces = regrouperParPiece(pese(lignes, cats));
  assert.deepEqual(
    pieces.map((p) => [p.lignes[0].numeroCommercial, p.lignes.length]),
    [["F2026-000002", 2], ["A2026-000001", 1], ["D2026-000004", 2]]
  );
  // Trois clés distinctes : l'écran les prend pour ses rangées.
  assert.deepEqual(pieces.map((p) => p.cle), ["facture|id-F2026-000002", "avoir|A2026-000001", "acompte|D2026-000004"]);
  // L'avoir compte en moins, à SON taux : un poids négatif ne le rend pas « non noté ».
  assert.deepEqual(pieces[1]!.parts, [{ taux: "10.00", tva: "-10.00", ttc: "-110.00" }]);
});

cas("une ligne sans taux lisible reste « non noté », à côté des taux des autres", () => {
  const lignes = [reglement("2026-12-20", "120.00", "20.00"), reglement("2026-12-19", "60.00", "10.00")];
  const [piece] = regrouperParPiece(pese(lignes, (l) => (l.totalTtc === "60.00" ? [] : [{ taux: "20.00", ht: "100.00", tva: "20.00" }])));
  assert.deepEqual(piece!.parts, [
    { taux: "20.00", tva: "20.00", ttc: "120.00" },
    { taux: null, tva: "10.00", ttc: "60.00" },
  ]);
});

cas("soldée : la facture surligne ses lignes de TVA et son total, sans note", () => {
  const [piece] = regrouperParPiece(pese(roux, () => terrasse));
  assert.deepEqual(surlignageDeLaPiece(piece!, "1074.00", "Encaissé en décembre"), {
    libelles: ["TVA 20 %", "TVA 5,5 %", "Total TTC", "Total à payer"],
    note: null,
  });
});

cas("payée en partie : ses lignes de TVA seules, et la note dit ce qui est entré sur quoi", () => {
  const [piece] = regrouperParPiece(pese(roux.slice(2), () => terrasse));
  const s = surlignageDeLaPiece(piece!, "1074.00", "Encaissé en décembre");
  assert.deepEqual(s.libelles, ["TVA 20 %", "TVA 5,5 %"]);
  assert.equal(s.note?.replace(/[\s\u00a0\u202f]/g, " "), "Encaissé en décembre : 529,35 € sur 1 074,00 €");
});

cas("une part sans TVA (autoliquidée) ne cherche pas de rangée que le papier n'imprime pas", () => {
  const [piece] = regrouperParPiece(pese([reglement("2026-12-20", "500.00", "0.00")], () => [{ taux: "20.00", ht: "500.00", tva: "0.00" }]));
  assert.deepEqual(surlignageDeLaPiece(piece!, "500.00", "Encaissé en décembre").libelles, ["Total TTC", "Total à payer"]);
});

console.log(`\n✅ ${n} cas : la TVA par taux retombe toujours sur le relevé.`);
