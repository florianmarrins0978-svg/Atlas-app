import assert from "node:assert/strict";
import Decimal from "decimal.js";
import { chiffreCanonique, chiffreLisible } from "../src/lib/chiffre-saisi";
import { montantLu } from "../src/lib/import-tarifs";
import { nombreDeLigneLu } from "../src/lib/montant-ecrivable";
import { montantDeLaLigne } from "../src/lib/montant-de-ligne";
import { normaliser } from "../src/app/chantiers/[id]/devis-complet/ChampsDuDevis";

/**
 * UN NOMBRE TAPÉ AU DOIGT : UNE SEULE LECTURE.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **Vague 2 des doublons, 17 décembre 2026** (`docs/doublons-et-rustines.md`,
 * cas 3). « 1 234,56 » tapé dans le prix d'une ligne du devis complet devenait
 * 0 : la lecture des chiffres (`chiffreCanonique`) ne connaissait pas l'espace
 * des milliers, quand celle des montants (`montantLu`) le lisait, chacune avec
 * sa propre façon de nettoyer le texte. Et chacune laissait passer ce que
 * l'autre refusait : « 1e3 » valait 1 000 pour l'une, « 12 50 » 1 250 € pour
 * l'autre.
 *
 * Désormais `chiffreCanonique` est LA lecture d'un nombre écrit à la
 * française, et `montantLu` n'y ajoute que ce qui fait un montant (positif,
 * au centime, sous le plafond d'une colonne).
 *
 * Ni base, ni réseau, ni navigateur.
 */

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

const INSECABLE = "\u00a0";
const FINE = "\u202f";

console.log("=== Un nombre tapé : une seule lecture ===\n");

cas("l'espace des milliers se lit, qu'il vienne du clavier, d'Excel ou du téléphone", () => {
  assert.equal(chiffreCanonique("1 234,56"), "1234.56");
  assert.equal(chiffreCanonique(`1${INSECABLE}234,56`), "1234.56");
  assert.equal(chiffreCanonique(`1${FINE}234,56`), "1234.56");
  assert.equal(chiffreCanonique("1 000 000"), "1000000");
  assert.equal(chiffreCanonique("-1 234,50"), "-1234.5");
});

cas("le point des milliers se lit quand la virgule des centimes suit, et seulement alors", () => {
  assert.equal(chiffreCanonique("1.234,56"), "1234.56");
  // Seul, le point reste celui des décimales : 0,125 m³, pas cent vingt-cinq.
  assert.equal(chiffreCanonique("0.125"), "0.125");
  assert.equal(chiffreCanonique("1.250"), "1.25");
});

cas("l'euro et le HT ou le TTC autour du nombre ne le changent pas", () => {
  assert.equal(chiffreCanonique("8 €"), "8");
  assert.equal(chiffreCanonique("8€"), "8");
  assert.equal(chiffreCanonique("400,00 €HT"), "400");
  assert.equal(chiffreCanonique("400,00 € TTC"), "400");
  assert.equal(chiffreCanonique("EUR 12,50"), "12.5");
});

cas("ce qui n'est pas un nombre écrit par quelqu'un se refuse, au lieu de coller des chiffres", () => {
  for (const texte of ["1e3", "0x10", "12/03", "12 50", "12€50", "1 23", "Infinity", "douze", "1,000,5", "20 %", "45,90 (2 articles)", "", "   ", "€"]) {
    assert.equal(chiffreCanonique(texte), null, `« ${texte} »`);
  }
});

cas("ce qui se lisait déjà se lit pareil", () => {
  assert.equal(chiffreCanonique("2,50"), "2.5");
  assert.equal(chiffreCanonique("2.5"), "2.5");
  assert.equal(chiffreCanonique(" 12 "), "12");
  assert.equal(chiffreCanonique("0"), "0");
  assert.equal(chiffreCanonique("-12,50"), "-12.5");
  assert.equal(chiffreCanonique(",5"), "0.5");
  assert.equal(chiffreCanonique("5,"), "5");
  assert.equal(chiffreCanonique("1,005"), "1.005");
  assert.equal(chiffreCanonique(12.5), "12.5");
  assert.equal(chiffreCanonique(null), null);
});

cas("un chiffre lu se relit tel quel (aucune notation scientifique en sortie)", () => {
  assert.equal(chiffreCanonique("0,00000001"), "0.00000001");
  assert.equal(chiffreCanonique(chiffreCanonique("0,00000001")), "0.00000001");
  assert.equal(chiffreLisible("1234.56"), "1234,56");
});

// Depuis le 19 décembre 2026, l'écran envoie ce qui est tapé et le dépôt le lit
// (`nombreDeLigne`, par `nombreDeLigneLu`) : une lecture à l'écran écrivait
// « 12/03 » à 0 € sans un mot (`docs/lot-petits-defauts.md`).
cas("« 1 234,56 » tapé dans le prix d'une ligne du devis complet ne devient plus 0", () => {
  assert.equal(nombreDeLigneLu(normaliser("1 234,56", "0")), "1234.56");
  assert.equal(nombreDeLigneLu(normaliser(`1${INSECABLE}234,56`, "0")), "1234.56");
  assert.equal(normaliser("", "1"), "1");
  assert.equal(nombreDeLigneLu(normaliser("12/03", "0")), null, "ce qui ne se lit pas se refuse, au lieu de valoir 0");
});

cas("un montant se lit par la lecture des chiffres, puis se borne et s'arrondit au centime", () => {
  const entrees = [
    "0", "", "1 234,56", `1${INSECABLE}234,56`, "1.234,56", "8 €", "400,00 €HT", "1,005", "2,675", "-12,50",
    "12/03", "1e3", "0x10", "12 50", "12€50", "20 %", ",50", "99 999 999,99", "100 000 000", "250000000", "0,004",
  ];
  for (const texte of entrees) {
    const lu = chiffreCanonique(texte);
    const attendu =
      lu === null ? null
      : new Decimal(lu).toDecimalPlaces(2).lessThanOrEqualTo(0) || new Decimal(lu).toDecimalPlaces(2).greaterThanOrEqualTo("100000000") ? null
      : new Decimal(lu).toDecimalPlaces(2).toFixed(2);
    assert.equal(montantLu(texte), attendu, `« ${texte} » : la lecture des chiffres dit ${lu}`);
  }
  assert.equal(montantLu("1,005"), "1.01");
  assert.equal(montantLu("99 999 999,99"), "99999999.99");
  assert.equal(montantLu("12 50"), null);
});

cas("le HT, le TTC et l'euro se lisent avant comme après le nombre, dans n'importe quel ordre", () => {
  // Trouvé par la relecture de la vague 2 : la lecture des tarifs les retirait
  // où qu'ils soient, celle-ci seulement « € » devant et « € HT » derrière.
  // « HT 400 » ou « 400 HT € » d'un tableau de fournisseur n'étaient plus lus.
  assert.equal(chiffreCanonique("HT 400"), "400");
  assert.equal(chiffreCanonique("TTC 1 250,00"), "1250");
  assert.equal(chiffreCanonique("400 HT €"), "400");
  assert.equal(chiffreCanonique("€ HT 12,50"), "12.5");
  assert.equal(montantLu("400 HT €"), "400.00");
  // Seulement AUTOUR : au milieu, ce n'est plus un nombre écrit.
  assert.equal(chiffreCanonique("12€50"), null);
  assert.equal(chiffreCanonique("12 HT 50"), null);
  assert.equal(chiffreCanonique("HT"), null);
});

cas("le contrôle d'une ligne de devis lit le nombre comme le calcul de son montant", () => {
  // Trouvé par la relecture de la vague 2 : le contrôle lisait par `Number()`,
  // le montant par `chiffreCanonique`. « 1e3 » passait le contrôle, s'écrivait
  // 1 000 € en prix unitaire, et le montant de la ligne se calculait 0,00 €.
  for (const texte of ["1e3", "0x10", "Infinity", "12 50", "12/03", "-5", "", "douze"]) {
    assert.equal(nombreDeLigneLu(texte), null, `« ${texte} » passe le contrôle d'une ligne`);
  }
  for (const texte of ["0", "0,125", "1 234,56", "1.234,56", "8 €", "1250", "99 999 999,99"]) {
    const lu = nombreDeLigneLu(texte);
    assert.equal(lu, chiffreCanonique(texte), `« ${texte} » : le contrôle ne rend pas ce que la lecture lit`);
    assert.equal(montantDeLaLigne("1", texte), new Decimal(lu ?? "NaN").toDecimalPlaces(2).toFixed(2), `« ${texte} » : contrôle et montant ne lisent pas le même nombre`);
  }
});

console.log(echecs === 0 ? "\nTout est vert." : `\n${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
