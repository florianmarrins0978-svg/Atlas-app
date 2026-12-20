// Les acomptes du devis — sa demande du 12 septembre 2026, la B choisie sur
// planche (`appli/l-acompte-sur-le-devis.html`).
//
// CE QUE CETTE SUITE TIENT, ET QUI SE CASSERAIT SANS ELLE :
//
//   · LES TAUX SONT CUMULÉS — *« oui je veux des taux cumulés »*. « 50 » à
//     mi-parcours veut dire la moitié du devis réglée à ce moment-là, et ce qui
//     tombe ce jour-là est la différence avec l'acompte d'avant ;
//   · LE RESTE N'EST JAMAIS NÉGATIF. Son essai du soir — 30, 50, 75 lus comme
//     des parts — rendait −1 564,20 € sur un devis qui partait chez un client ;
//   · SES VALEURS D'OFFICE : les Réglages, puis 50, puis 75 ;
//   · LA FIN DU CHANTIER N'EST PAS UN ACOMPTE — *« le 3ᵉ n'est pas en fin de
//     chantier, c'est le solde »* ;
//   · UNE SEULE RÈGLE pour l'écran, le dépôt et le PDF : les phrases des notes
//     disent le cumul en clair, sans le tiret qu'il a fait retirer.

import assert from "node:assert/strict";
import {
  MOMENTS_ACOMPTE,
  acompteDOffice,
  acompteDemandeSonMot,
  acompteSuivantPropose,
  echeancierDevis,
  libelleLigneAcompte,
  modeDeReglement,
  phrasesAcomptes,
  momentEcritLu,
  phrasesAcomptesDuDevis,
  tauxCumuleValide,
  tauxCumulesBornes,
} from "../src/lib/acomptes-devis";
import { lignesConditionsDevis, lireConditions } from "../src/lib/conditions-documents";
import { enEuros } from "../src/lib/euros";

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

/** Le devis de la planche : 2 370 € HT, TVA 20 %, 2 844,00 € TTC. */
const TTC = "2844.00";

console.log("=== Les acomptes du devis tombent-ils juste ? ===\n");

cas("30 → 50 → 75 sur 2 844 € : 853,20 · 568,80 · 711,00, et il reste 711,00", () => {
  const e = echeancierDevis(
    [{ rang: 1, tauxCumule: "30" }, { rang: 2, tauxCumule: "50" }, { rang: 3, tauxCumule: "75" }],
    TTC
  );
  assert.deepEqual(e.lignes.map((l) => l.montant), ["853.20", "568.80", "711.00"]);
  assert.equal(e.reste, "711.00");
  assert.equal(e.libelleReste, "Reste à régler après acomptes");
});

cas("les acomptes plus le reste font EXACTEMENT le TTC, centimes compris", () => {
  // 1 044,00 € TTC à 33 % : les centimes résiduels ne se perdent pas.
  const e = echeancierDevis([{ rang: 1, tauxCumule: "33" }, { rang: 2, tauxCumule: "66" }], "1044.00");
  const somme = e.lignes.reduce((t, l) => t + Number(l.montant), 0) + Number(e.reste);
  assert.equal(somme.toFixed(2), "1044.00");
});

cas("un seul acompte : le libellé du reste est au singulier", () => {
  const e = echeancierDevis([{ rang: 1, tauxCumule: "30" }], TTC);
  assert.equal(e.lignes[0].montant, "853.20");
  assert.equal(e.reste, "1990.80");
  assert.equal(e.libelleReste, "Reste à régler après acompte");
});

cas("sans acompte : aucune ligne, tout le TTC en reste", () => {
  const e = echeancierDevis([], TTC);
  assert.equal(e.lignes.length, 0);
  assert.equal(e.reste, TTC);
});

// ── La borne : jamais sous le précédent, jamais au-dessus de 100 ────────────

cas("son essai du soir (30/50/75 tapés comme des parts) ne rend plus un reste négatif", () => {
  // Lus cumulés, ces trois-là sont valides tels quels ; mais 30/50/40 ne l'est pas.
  const e = echeancierDevis(
    [{ rang: 1, tauxCumule: "30" }, { rang: 2, tauxCumule: "50" }, { rang: 3, tauxCumule: "40" }],
    TTC
  );
  assert.equal(e.lignes[2].tauxCumule, "50", "le 3ᵉ remonte au cumul d'avant");
  assert.equal(e.lignes[2].montant, "0.00");
  assert.ok(Number(e.reste) >= 0, `reste négatif : ${e.reste}`);
});

cas("un 2ᵉ monté à 120 est ramené à 100 et emporte le 3ᵉ", () => {
  assert.deepEqual(
    tauxCumulesBornes([{ rang: 1, tauxCumule: "30" }, { rang: 2, tauxCumule: "120" }, { rang: 3, tauxCumule: "75" }]),
    ["30", "100", "100"]
  );
  const e = echeancierDevis([{ rang: 1, tauxCumule: "30" }, { rang: 2, tauxCumule: "120" }], TTC);
  assert.equal(e.reste, "0.00");
});

cas("la borne lit les rangs, pas l'ordre du tableau", () => {
  assert.deepEqual(tauxCumulesBornes([{ rang: 2, tauxCumule: "50" }, { rang: 1, tauxCumule: "30" }]), ["30", "50"]);
});

cas("un taux illisible n'est pas un taux ; « 7,5 » l'est ; 150 devient 100", () => {
  assert.equal(tauxCumuleValide("abc"), null);
  assert.equal(tauxCumuleValide(""), null);
  assert.equal(tauxCumuleValide("-5"), null);
  assert.equal(tauxCumuleValide("7,5"), "7.5");
  assert.equal(tauxCumuleValide("150"), "100");
});

// ── Ce qui naît avec le devis, et ce que « + Ajouter » propose ──────────────

cas("d'office : le taux des Réglages ; rien sans réglage, rien à 0", () => {
  assert.deepEqual(acompteDOffice("30.00"), { rang: 1, tauxCumule: "30" });
  assert.equal(acompteDOffice(null), null);
  assert.equal(acompteDOffice("0"), null);
});

cas("« + Ajouter un acompte » : 50 puis 75, cumulés — ses valeurs d'office", () => {
  const un = [{ rang: 1, tauxCumule: "30" }];
  assert.deepEqual(acompteSuivantPropose(un, "30"), { rang: 2, tauxCumule: "50" });
  const deux = [...un, { rang: 2, tauxCumule: "50" }];
  assert.deepEqual(acompteSuivantPropose(deux, "30"), { rang: 3, tauxCumule: "75" });
});

cas("le premier vient des Réglages quand il n'y en a aucun ; 30 sans réglage", () => {
  assert.deepEqual(acompteSuivantPropose([], "40"), { rang: 1, tauxCumule: "40" });
  assert.deepEqual(acompteSuivantPropose([], null), { rang: 1, tauxCumule: "30" });
});

cas("jamais sous le cumul d'avant : un 1er à 60 fait proposer 60, pas 50", () => {
  assert.deepEqual(acompteSuivantPropose([{ rang: 1, tauxCumule: "60" }], "60"), { rang: 2, tauxCumule: "60" });
});

// Sa réponse du 20 décembre 2026 sur la planche « Terminés et le quatrième » :
// *« La B »*, son mot à lui pour l'acompte d'après le troisième, et *« aucune
// limite d'acompte »* (19 décembre).
const TROIS = [
  { rang: 1, tauxCumule: "30" },
  { rang: 2, tauxCumule: "50" },
  { rang: 3, tauxCumule: "75" },
];
const FENETRES = "à la pose des fenêtres";

cas("après trois, un quatrième se propose : à mi-chemin de 100, au 5 du dessus", () => {
  assert.deepEqual(acompteSuivantPropose(TROIS, "30"), { rang: 4, tauxCumule: "90" });
  const quatre = [...TROIS, { rang: 4, tauxCumule: "90", moment: FENETRES }];
  assert.deepEqual(acompteSuivantPropose(quatre, "30"), { rang: 5, tauxCumule: "95" });
  assert.deepEqual(acompteSuivantPropose([...quatre, { rang: 5, tauxCumule: "95", moment: "au carrelage" }], "30"), {
    rang: 6,
    tauxCumule: "100",
  });
});

cas("seul l'acompte d'après le troisième demande son mot", () => {
  assert.deepEqual([1, 2, 3, 4, 9].map(acompteDemandeSonMot), [false, false, false, true, true]);
});

cas("plus rien à proposer : un devis déjà à 100 %", () => {
  assert.equal(acompteSuivantPropose([{ rang: 1, tauxCumule: "100" }], "30"), null);
});

cas("le quatrième porte son mot : sa ligne, le mode de règlement, son montant", () => {
  const e = echeancierDevis([...TROIS, { rang: 4, tauxCumule: "90", moment: FENETRES }], TTC);
  assert.equal(e.lignes[3].moment, FENETRES);
  assert.equal(libelleLigneAcompte(e.lignes[3]), "Acompte à la pose des fenêtres 90 %");
  const phrases = phrasesAcomptes(e);
  assert.equal(
    phrases[0],
    "Mode de règlement : 30 % à la signature, 50 % à mi-parcours, 75 % à l'avancement, 90 % à la pose des fenêtres, solde à réception de la facture."
  );
  assert.ok(phrases.includes(`Montant à régler à la pose des fenêtres : ${enEuros("426.60")}`), phrases.join(" | "));
});

cas("un acompte d'avant retiré, son mot remonte avec lui ; les trois premiers suivent leur rang", () => {
  const e = echeancierDevis(
    [
      { rang: 1, tauxCumule: "30" },
      { rang: 2, tauxCumule: "75" },
      { rang: 3, tauxCumule: "90", moment: FENETRES },
    ],
    TTC
  );
  assert.deepEqual(
    e.lignes.map((l) => l.moment),
    ["à la signature", "à mi-parcours", FENETRES]
  );
});

cas("son mot se lit : espaces resserrés, jamais vide, 60 signes au plus", () => {
  assert.equal(momentEcritLu("  à la pose   des fenêtres "), FENETRES);
  assert.equal(momentEcritLu("   "), null);
  assert.equal(momentEcritLu(""), null);
  assert.equal(momentEcritLu(null), null);
  assert.equal(momentEcritLu("x".repeat(60)), "x".repeat(60));
  assert.equal(momentEcritLu("x".repeat(61)), null);
});

// ── Les mots : sur l'écran, sur le papier, dans les notes ───────────────────

cas("la fin du chantier n'est pas un moment d'acompte", () => {
  assert.deepEqual([...MOMENTS_ACOMPTE], ["à la signature", "à mi-parcours", "à l'avancement"]);
});

cas("les libellés des totaux disent le cumul dès le deuxième", () => {
  const e = echeancierDevis([{ rang: 1, tauxCumule: "30" }, { rang: 2, tauxCumule: "50" }], TTC);
  assert.equal(libelleLigneAcompte(e.lignes[0]), "Acompte 30 % à la signature");
  assert.equal(libelleLigneAcompte(e.lignes[1]), "Acompte à mi-parcours 50 %");
});

// La B de sa planche « Remise, main d'œuvre, conditions », choisie le
// 14 septembre 2026 : le mode en une phrase, un montant par acompte, le solde.
cas("les phrases des notes : mode de règlement, montants à régler, solde — la B", () => {
  const e = echeancierDevis([{ rang: 1, tauxCumule: "30" }, { rang: 2, tauxCumule: "50" }], TTC);
  const phrases = phrasesAcomptes(e);
  // Les euros s'écrivent par `enEuros` — l'espace avant « € » est la sienne.
  assert.deepEqual(phrases, [
    "Mode de règlement : 30 % à la signature, 50 % à mi-parcours, solde à réception de la facture.",
    `Montant à régler à la signature : ${enEuros("853.20")}`,
    `Montant à régler à mi-parcours : ${enEuros("568.80")}`,
    `Solde restant à régler : ${enEuros("1422.00")}`,
  ]);
  for (const p of phrases) assert.ok(!p.includes("—"), `un tiret dans « ${p} »`);
});

cas("réglé à 100 % : ni « solde à réception », ni ligne de solde", () => {
  const e = echeancierDevis([{ rang: 1, tauxCumule: "100" }], TTC);
  assert.deepEqual(phrasesAcomptes(e), [
    "Mode de règlement : 100 % à la signature.",
    `Montant à régler à la signature : ${enEuros("2844.00")}`,
  ]);
});

cas("les acomptes posés remplacent la phrase du réglage dans les notes", () => {
  const c = lireConditions({ acomptePourcent: "30" });
  const lignes = lignesConditionsDevis(c, "2844.00", ["Mode de règlement : 40 % à la signature, solde à réception de la facture."]);
  assert.equal(lignes.filter((l) => l.startsWith("Mode de règlement")).length, 1);
  assert.ok(lignes[0].includes("40 %"), "c'est l'acompte POSÉ qui s'imprime, pas le réglage");
});

cas("ligne retirée : la phrase du réglage part aussi — sa décision du 7 octobre 2026", () => {
  // *« si je décide de pas en mettre ça doit disparaître des notes et
  // conditions »* : aucun acompte n'est une mention obligatoire. Garder la
  // phrase faisait signer au client un acompte que l'écran disait retiré.
  const c = lireConditions({ acomptePourcent: "30" });
  const lignes = lignesConditionsDevis(c, "2844.00", []);
  assert.ok(!lignes.some((l) => /Mode de règlement|à la signature|Solde restant/.test(l)), `un acompte retiré s'imprime encore : ${lignes.join(" | ")}`);
});

cas("sans échéancier (aperçu des Réglages, devis parti d'avant), la phrase du réglage reste", () => {
  const c = lireConditions({ acomptePourcent: "30" });
  const lignes = lignesConditionsDevis(c, "2844.00");
  assert.equal(lignes[0], "Mode de règlement : 30 % à la signature, solde à réception de la facture.");
  assert.equal(lignes[1], `Montant à régler à la signature : ${enEuros("853.20")}`);
  assert.equal(lignes[2], `Solde restant à régler : ${enEuros("1990.80")}`);
});

// **Un acompte, un seul calcul** (16 décembre 2026). La phrase du réglage
// recalculait l'acompte en nombres à virgule : sur 1 024,35 € à 30 %, le PDF
// imprimait 307,30 € quand l'échéancier et la ligne des totaux disaient
// 307,31 €. Mesuré : 6 040 écarts sur 705 534 couples total et taux.
cas("la phrase du réglage dit le même acompte que l'échéancier, au centime", () => {
  for (const [ttc, taux] of [["1024.35", "30"], ["1024.09", "50"], ["2844.00", "30"], ["0.07", "50"], ["99999.99", "33.33"]] as const) {
    const lignes = lignesConditionsDevis(lireConditions({ acomptePourcent: taux }), ttc);
    const e = echeancierDevis([{ rang: 1, tauxCumule: taux }], ttc);
    assert.equal(lignes[1], `Montant à régler à la signature : ${enEuros(e.lignes[0].montant)}`, `${taux} % de ${ttc}`);
    assert.equal(lignes[2], `Solde restant à régler : ${enEuros(e.reste)}`, `${taux} % de ${ttc}`);
  }
});

// **Une seule rédaction de l'acompte** (16 décembre 2026, sa décision : « on
// garde à la signature »). La phrase du réglage avait la sienne : « à la
// commande » quand l'échéancier disait « à la signature », « 33.33 % » quand il
// disait « 33,33 % », et un solde à 0,00 € réclamé sur un devis réglé à 100 %.
cas("la phrase du réglage est celle de l'échéancier, mot pour mot", () => {
  for (const [ttc, taux] of [["2844.00", "30"], ["99999.99", "33.33"], ["2844.00", "100"], ["0.00", "30"]] as const) {
    const lignes = lignesConditionsDevis(lireConditions({ acomptePourcent: taux }), ttc);
    const attendu = phrasesAcomptes(echeancierDevis([{ rang: 1, tauxCumule: taux }], ttc));
    assert.deepEqual(lignes.slice(0, attendu.length), attendu, `${taux} % de ${ttc}`);
  }
  const cent = lignesConditionsDevis(lireConditions({ acomptePourcent: "100" }), "2844.00");
  assert.ok(!cent.some((l) => /solde/i.test(l)), `un solde réclamé sur un devis réglé à 100 % : ${cent.join(" | ")}`);
});

// L'aperçu des Réglages ne connaît pas le total : le mode seul, sans montant,
// et le solde se lit sur le TAUX. Lu sur un reste de 0,00 €, il disparaissait.
cas("sans total, le mode seul, et le solde dit tant que l'acompte n'est pas à 100 %", () => {
  assert.deepEqual(lignesConditionsDevis(lireConditions({ acomptePourcent: "30" })), [
    "Mode de règlement : 30 % à la signature, solde à réception de la facture.",
  ]);
  assert.deepEqual(lignesConditionsDevis(lireConditions({ acomptePourcent: "100" })), [
    "Mode de règlement : 100 % à la signature.",
  ]);
  assert.equal(
    modeDeReglement(echeancierDevis([{ rang: 1, tauxCumule: "30" }], "0")),
    "Mode de règlement : 30 % à la signature, solde à réception de la facture."
  );
});

cas("un devis parti sans acompte posé garde ce que le client a reçu", () => {
  assert.equal(phrasesAcomptesDuDevis("envoye", [], "2844.00"), undefined);
  assert.deepEqual(phrasesAcomptesDuDevis("brouillon", [], "2844.00"), []);
  assert.equal(phrasesAcomptesDuDevis("envoye", [{ rang: 1, tauxCumule: "40" }], "2844.00")?.[0],
    "Mode de règlement : 40 % à la signature, solde à réception de la facture.");
});

console.log("");
if (echecs) {
  console.log(`${echecs} ÉCHEC(S).`);
  process.exit(1);
}
console.log("Tout est au vert.");
