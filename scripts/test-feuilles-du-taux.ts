/**
 * Les feuilles de la TVA et de la remise — leurs règles, sans base ni écran.
 * Et, depuis le 27 décembre 2026, celles d'un fournisseur : la hausse de tous
 * ses prix et le prix d'une ligne ou d'une étiquette
 * (`appli/soignee/prix-du-fournisseur.html`).
 *
 * Nées sur le devis le 1er novembre 2026 (`appli/soignee/chantier.html?ecran=devis`),
 * reprises par la facture le 4 novembre (`appli/soignee/facture.html`, page
 * « ts », état « sansdevis », sa réponse « oui »). Deux écrans, une seule
 * lecture : ce que la feuille accepte ou refuse, et ce qu'elle montre avant
 * d'appliquer, se décident ici, et le chiffre montré est celui qui sera posé.
 */
import assert from "node:assert/strict";
import {
  apercuDeLaHausse,
  apercuDeLaRemise,
  apresLaHausse,
  lireUneHausse,
  lireUnPrix,
  lirePrixEtTva,
  TTC_SANS_TVA,
  lireUneRemise,
  lireUneTva,
} from "../src/lib/feuilles-du-taux";
import { lireUnMontantTape } from "../src/lib/import-tarifs";
import { TVA_A_CHOISIR } from "../src/lib/prix-achat";

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

// Les montants portent une espace fine et une insécable : on les ramène à l'espace.
const lisible = (t: string) => t.replace(/[  ]/g, " ");

console.log("Les feuilles de la TVA et de la remise");

cas("un taux tapé à la française se lit, à deux décimales", () => {
  assert.deepEqual(lireUneTva("8,5", ["20.00"], "ce devis"), { valeur: "8.50" });
  assert.deepEqual(lireUneTva("0", ["20.00"], "cette facture"), { valeur: "0.00" });
});

cas("ce qui n'est pas un taux se refuse avec ses mots", () => {
  const lu = lireUneTva("dix", ["20.00"], "cette facture");
  assert.ok("refus" in lu && lu.refus.length > 0, "aucun refus écrit");
});

cas("une TVA déjà ouverte se refuse, et la phrase nomme la pièce", () => {
  assert.deepEqual(lireUneTva("20", ["20.00", "10.00"], "ce devis"), { refus: "Une TVA à 20 % est déjà sur ce devis." });
  assert.deepEqual(lireUneTva("10", ["20.00", "10.00"], "cette facture"), {
    refus: "Une TVA à 10 % est déjà sur cette facture.",
  });
});

cas("zéro n'est pas une remise ; un pourcentage tapé se lit", () => {
  assert.ok("refus" in lireUneRemise("0"));
  assert.ok("refus" in lireUneRemise(""));
  assert.deepEqual(lireUneRemise("12"), { valeur: "12" });
  assert.deepEqual(lireUneRemise("7,5"), { valeur: "7.5" });
});

cas("la remise montre ce qu'elle retire, avec les totaux de la pièce", () => {
  const apercu = apercuDeLaRemise(
    [
      { montant: "450.00", tauxTva: null },
      { montant: "180.00", tauxTva: null },
      { montant: "240.00", tauxTva: null },
    ],
    "20.00",
    "5"
  );
  assert.deepEqual(
    { calcul: lisible(apercu.calcul), montant: lisible(apercu.montant), dessous: lisible(apercu.dessous ?? "") },
    { calcul: "5 % de 870,00 € HT", montant: "− 43,50 €", dessous: "Total HT après remise : 826,50 €" }
  );
});

cas("ce qui ne reçoit pas la remise ne se compte pas dans ce qu'elle retire", () => {
  // Un travail en plus d'une facture n'a jamais été remisé (sa « A » du
  // 7 octobre 2026) : l'aperçu suit la règle des totaux, pas une seconde.
  const apercu = apercuDeLaRemise(
    [
      { montant: "1000.00", tauxTva: null, supplement: false },
      { montant: "200.00", tauxTva: null, supplement: true },
    ],
    "20.00",
    "10"
  );
  assert.equal(lisible(apercu.montant), "− 100,00 €");
  assert.equal(lisible(apercu.dessous ?? ""), "Total HT après remise : 1 100,00 €");
});

console.log("\nLes feuilles des prix d'un fournisseur");

cas("la hausse se lit comme celle du devis : une décimale, de 0,1 à 100 ; zéro ou vide ne font rien", () => {
  assert.deepEqual(lireUneHausse("5"), { valeur: "5" });
  assert.deepEqual(lireUneHausse("7,5"), { valeur: "7.5" });
  assert.deepEqual(lireUneHausse(" 10 "), { valeur: "10" });
  // La règle du devis (`lireTauxDeHausse`) et sa phrase : la case porte déjà son « % ».
  const refus = { refus: "Entre 0,1 et 100 %." };
  for (const t of ["", "0", "0,0", "101", "-5", "5,55", "abc", "10 %"]) assert.deepEqual(lireUneHausse(t), refus, `« ${t} »`);
});

cas("l'aperçu de la hausse montre le premier prix et dit combien suivent", () => {
  const prix = [
    { nom: "Arrosoir", prixHt: "8.90" },
    { nom: "Lavande", prixHt: "14.90" },
  ];
  const a = apercuDeLaHausse(prix, "5");
  assert.equal(lisible(a?.calcul ?? ""), "Arrosoir, 8,90 € devient");
  assert.equal(lisible(a?.montant ?? ""), "9,35 €");
  assert.equal(a?.dessous, "Et ainsi de ses 2 prix, au centime le plus proche.");
  assert.equal(apercuDeLaHausse(prix.slice(0, 1), "5")?.dessous, "Au centime le plus proche.");
  assert.equal(apercuDeLaHausse([], "5"), null);
});

cas("le prix montré pendant « Annuler » est celui que le serveur écrira : au centime, l'ancien barré, la source", () => {
  const p = { id: "x", nom: "Étiquette", prixHt: "0.33", prixAvant: "0.30", prixTtc: null, source: "Tapé le 01/12/2026" };
  assert.deepEqual(apresLaHausse(p, "5", "2026-12-27"), {
    id: "x",
    nom: "Étiquette",
    prixHt: "0.35",
    prixAvant: "0.33",
    prixTtc: null,
    source: "Augmenté de 5 % le 27/12/2026",
  });
  // Le TTC d'une étiquette (migration 0281) ne tient plus après la hausse, ni à l'écran ni en base.
  assert.equal(apresLaHausse({ ...p, prixHt: "32.64", prixTtc: "35.90" }, "5", "2026-12-27").prixTtc, null);
  assert.equal(apresLaHausse(p, "7.5", "2026-12-27").source, "Augmenté de 7,5 % le 27/12/2026");
  // 0,1 % d'un prix de 1 € ne bouge pas au centime : rien à barrer.
  assert.equal(apresLaHausse({ ...p, prixHt: "1.00" }, "0.1", "2026-12-27").prixAvant, null);
});

cas("le prix d'une ligne ou d'une étiquette se lit par la règle de l'ajout, et refuse de même", () => {
  assert.deepEqual(lireUnPrix("8,90 €"), { valeur: "8.90" });
  assert.deepEqual(lireUnPrix("1 234,5"), { valeur: "1234.50" });
  assert.deepEqual(lireUnPrix(""), { refus: "Tapez son prix hors taxes." });
  for (const t of ["-5", "0", "abc"]) {
    const regle = lireUnMontantTape(t, "un prix");
    assert.ok(!regle.ok || regle.montant === null, `« ${t} » accepté par la règle de l'ajout`);
    assert.deepEqual(lireUnPrix(t), { refus: !regle.ok ? regle.raison : "Tapez son prix hors taxes." }, `« ${t} »`);
  }
});

cas("ce qu'une feuille de prix envoie : un hors taxes tapé, ou le TTC d'une étiquette ramené à sa TVA, jamais sans elle", () => {
  assert.deepEqual(lirePrixEtTva({ ht: "32,64" }, "10"), { prixHt: "32.64", prixTtc: null, tauxTva: "10.00" });
  assert.deepEqual(lirePrixEtTva({ ht: "24" }, null), { prixHt: "24.00", prixTtc: null, tauxTva: null });
  assert.deepEqual(lirePrixEtTva({ ttc: "35.90" }, "10.00"), { prixHt: "32.64", prixTtc: "35.90", tauxTva: "10.00" });
  assert.deepEqual(lirePrixEtTva({ ttc: "10,50" }, "10"), { prixHt: "9.55", prixTtc: "10.50", tauxTva: "10.00" });
  assert.deepEqual(lirePrixEtTva({ ttc: "35.90" }, "0"), { prixHt: "35.90", prixTtc: "35.90", tauxTva: "0.00" });
  assert.deepEqual(lirePrixEtTva({ ttc: "35.90" }, null), { refus: TTC_SANS_TVA });
  assert.deepEqual(lirePrixEtTva({ ttc: "35.90" }, "7"), { refus: TVA_A_CHOISIR });
  assert.deepEqual(lirePrixEtTva({ ttc: "" }, "10"), { refus: "Tapez son prix hors taxes." });
  assert.deepEqual(lirePrixEtTva({ ht: "-5" }, "10"), lireUnPrix("-5"));
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} Les feuilles de la TVA et de la remise — ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
