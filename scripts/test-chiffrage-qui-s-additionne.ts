import assert from "node:assert/strict";
import Decimal from "decimal.js";
import { calculerChiffrage, calculerVariantes } from "../src/server/chiffrage/moteur";
import { totauxAvecReduction } from "../src/lib/reduction-devis";

/**
 * LE CHIFFRAGE PROPOSÉ S'ADDITIONNE COMME LE DEVIS QU'IL PRÉPARE.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **Vague 2 des doublons, 17 décembre 2026** (`docs/doublons-et-rustines.md`,
 * cas 1). Le moteur arrondissait chaque montant de son côté, à partir des
 * valeurs exactes : 1,5 jour à 150,08 €, marge 12,5 %, donnait un HT de
 * 292,64 € et une TVA de 58,53 €, soit 351,17 €, pour un TTC annoncé de
 * 351,16 €. Et le sous-total plus la marge ne tombaient pas non plus sur le
 * HT. Un chiffrage sur trois et demi ne s'additionnait pas.
 *
 * La TVA et le TTC d'un HT ont une seule règle, celle du devis
 * (`totauxAvecReduction`) : le chiffrage la lit, il ne la recopie plus.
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

function chiffrage(jours: number | null, cout: string, marge: string, opts: { taux?: string; chef?: boolean; ouvriers?: number } = {}) {
  return calculerChiffrage({
    joursEstimes: jours,
    nombreOuvriers: jours === null ? null : opts.ouvriers ?? 1,
    aUnChefEquipe: opts.chef ?? false,
    parametres: {
      coutJournalierOuvrier: cout,
      coutJournalierChefEquipe: "212.35",
      coutDeplacement: "35.00",
      margeCiblePourcent: marge,
      tauxTvaDefaut: opts.taux ?? "20.00",
    },
  });
}

function sAdditionne(r: ReturnType<typeof calculerChiffrage>): string | null {
  const st = new Decimal(r.coutMainOeuvre).plus(r.coutMateriel).plus(r.coutDeplacement).plus(r.autresCouts);
  if (!st.equals(r.sousTotal)) return `coûts ${st.toFixed(2)} ≠ sous-total ${r.sousTotal}`;
  if (!new Decimal(r.sousTotal).plus(r.marge).equals(r.prixConseille)) {
    return `sous-total ${r.sousTotal} + marge ${r.marge} ≠ HT ${r.prixConseille}`;
  }
  if (!new Decimal(r.prixConseille).plus(r.tva).equals(r.prixTtc)) {
    return `HT ${r.prixConseille} + TVA ${r.tva} ≠ TTC ${r.prixTtc}`;
  }
  return null;
}

console.log("=== Le chiffrage proposé s'additionne ===\n");

cas("1,5 jour à 150,08 €, marge 12,5 % : 292,64 + 58,53 = 351,17 €", () => {
  const r = chiffrage(1.5, "150.08", "12.50");
  assert.equal(r.prixConseille, "292.64");
  assert.equal(r.tva, "58.53");
  assert.equal(r.prixTtc, "351.17");
});

cas("le sous-total plus la marge tombent sur le HT (0,25 jour à 100,74 €, marge 20 %)", () => {
  const r = chiffrage(0.25, "100.74", "20.00");
  assert.equal(sAdditionne(r), null);
  assert.equal(r.sousTotal, "60.19");
  assert.equal(r.marge, "12.04");
  assert.equal(r.prixConseille, "72.23");
});

cas("la TVA et le TTC sont ceux que le devis écrirait pour ce HT", () => {
  for (const taux of ["20.00", "10.00", "5.50", "0.00"]) {
    const r = chiffrage(1.5, "150.08", "12.50", { taux });
    const devis = totauxAvecReduction([{ montant: r.prixConseille }], taux);
    assert.equal(r.tva, devis.totalTva, `TVA à ${taux} %`);
    assert.equal(r.prixTtc, devis.totalTtc, `TTC à ${taux} %`);
  }
});

cas("une marge négative (la variante prudente d'une marge de 3 %) s'additionne aussi", () => {
  const { variantes } = calculerVariantes({
    joursEstimes: 0.25,
    nombreOuvriers: 1,
    aUnChefEquipe: false,
    parametres: {
      coutJournalierOuvrier: "100.74",
      coutJournalierChefEquipe: "0",
      coutDeplacement: "35.00",
      margeCiblePourcent: "3.00",
      tauxTvaDefaut: "20.00",
    },
  });
  assert.equal(variantes.prudent.margePourcent, "-2.00");
  assert.equal(sAdditionne(variantes.prudent), null);
});

cas("durée inconnue : la main-d'œuvre reste à 0 et le reste s'additionne", () => {
  const r = chiffrage(null, "150.08", "12.50");
  assert.equal(r.coutMainOeuvre, "0.00");
  assert.equal(sAdditionne(r), null);
});

cas("une grande équipe sur un long chantier (400 jours, 6 ouvriers, un chef)", () => {
  const r = chiffrage(400.5, "187.33", "17.25", { chef: true, ouvriers: 6 });
  assert.equal(sAdditionne(r), null);
});

cas("aucun écart sur 64 960 chiffrages (quart de jour à 10 jours, 100 à 250 €, quatre marges)", () => {
  let ecarts = 0;
  let premier: string | null = null;
  for (let j = 1; j <= 40; j++) {
    for (let c = 100; c <= 250; c += 0.37) {
      for (const marge of ["12.50", "20.00", "7.33", "-2.00"]) {
        const cout = new Decimal(c).toDecimalPlaces(2).toFixed(2);
        const ecart = sAdditionne(chiffrage(j / 4, cout, marge));
        if (ecart) {
          ecarts++;
          premier ??= `${j / 4} j à ${cout} €, marge ${marge} % : ${ecart}`;
        }
      }
    }
  }
  assert.equal(ecarts, 0, `${ecarts} chiffrages ne s'additionnent pas ; le premier : ${premier}`);
});

console.log(echecs === 0 ? "\nTout est vert." : `\n${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
